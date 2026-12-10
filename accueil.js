// Accueil : une raison d'ouvrir l'appli chaque jour — le drama du soir, tes amies, des idées, le quiz et un souvenir.
// Tes dramas eux-mêmes vivent dans ton Carnet ; ici, rien n'est répété.
import { state, setState, esc, isLoggedIn, computeTrends, fmtNote } from './main.js';
import { surpriseMe, ajouterAVoirDepuisCatalogue } from './catalogue.js';
import { cetteSemaineHtml } from './carnet-plus.js';
import { progressionsAmiesHtml } from './ensemble.js';
import { suggestionsAVoir } from './tendances-plus.js';
const normTitre = (t) => String(t || "").trim().toLowerCase();
import { idsSuivis } from './communaute.js';
import { diffusionHtml } from './diffusion.js';
import { journalCarteHtml } from './impressions.js';
import { ouvrirRechercheGlobale } from './recherche.js';
import { serieDeJours } from './jeux.js';

const CLE_BULLE = "kdrama_nav_accueil_vu";

function salutation() {
  const h = new Date().getHours();
  return h < 5 || h >= 18 ? "Bonsoir" : "Bonjour";
}

function bulleNouveauHtml() {
  let vu = false; try { vu = !!localStorage.getItem(CLE_BULLE); } catch (e) { vu = true; }
  if (vu) return "";
  return `<div class="accueil-bulle" role="status">
    <p><b>Nouveau :</b> ce qui bouge aujourd'hui est ici, dans <b>Accueil</b>. Tes dramas vus, à voir, tes tendances et tes avis sont rangés dans <b>Carnet</b>, en bas à droite.</p>
    <button type="button" class="ghost-btn" data-accueil-bulle>J'ai compris</button>
  </div>`;
}

const CLE_ACTIVITE_EC = "kdrama_en_cours_activite";
function enCours() {
  let act = {}; try { act = JSON.parse(localStorage.getItem(CLE_ACTIVITE_EC) || "{}") || {}; } catch (e) { act = {}; }
  return (state.aVoir || []).filter((a) => a.episode_en_cours !== null && a.episode_en_cours !== undefined)
    .sort((x, y) => (act[y.id] || 0) - (act[x.id] || 0));
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

// Ce mois-ci : combien de dramas vus et leur moyenne.
function ceMoisCi() {
  const d = new Date(); const cle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const vus = (state.mesEntries || []).filter((e) => (e.date_visionnage || "").startsWith(cle));
  if (!vus.length) return "";
  const notes = vus.map((e) => Number(e.note)).filter((n) => !Number.isNaN(n) && n > 0);
  const moy = notes.length ? fmtNote(Math.round((notes.reduce((x, y) => x + y, 0) / notes.length) * 10) / 10) : "";
  return `<p class="ac-mois">Ce mois-ci<br><b class="ac-mois-n">${vus.length}</b> vu${vus.length > 1 ? "s" : ""}${moy ? ` · <b>${esc(moy)}</b>` : ""}</p>`;
}

function affiche(a, cls) {
  return a.poster_url ? `<img src="${esc(a.poster_url)}" alt="" class="${cls}" loading="lazy">` : `<span class="${cls} vide" aria-hidden="true"></span>`;
}

// La carte du soir : ton drama du moment en grand, l'action du jour en un geste.
function carteDuSoirHtml(liste) {
  if (!liste.length) {
    return `<section class="ac-soir ac-soir-vide" aria-label="Rien en cours">
      <p class="ac-etiquette">CE SOIR</p>
      <p class="ac-soir-vide-titre">Rien en cours. Qu'est-ce qui te tente ?</p>
      <button type="button" class="ac-chercher" data-accueil-chercher><span aria-hidden="true">🔍</span> Chercher un drama, une actrice…</button>
      <div class="ac-soir-boutons">
        <button type="button" class="ghost-btn" data-tab="avoir">Piocher dans À voir</button>
        ${(state.aVoir || []).length ? `<button type="button" class="ghost-btn" data-accueil-surprise>🎲 Surprends-moi</button>` : ""}
      </div>
    </section>`;
  }
  const [a, ...autres] = liste;
  const pct = a.episodes_total ? Math.min(100, Math.round((a.episode_en_cours / a.episodes_total) * 100)) : null;
  const plus = progressionsAmiesHtml(a);
  return `<section class="ac-soir" aria-label="À regarder ce soir">
    <div class="ac-soir-haut">
      <button type="button" class="ac-soir-affiche" data-drama-titre="${esc(a.titre)}" aria-label="Ouvrir la fiche de ${esc(a.titre)}">${affiche(a, "ac-soir-img")}<span class="ac-ce-soir">CE SOIR</span></button>
      <div class="ac-soir-info">
        <p class="ac-etiquette">À REGARDER</p>
        <button type="button" class="ac-soir-titre" data-drama-titre="${esc(a.titre)}">${esc(a.titre)}</button>
        <button type="button" class="ac-soir-ep" data-en-cours-total="${esc(a.id)}">Épisode ${esc(a.episode_en_cours)}${a.episodes_total ? ` sur ${esc(a.episodes_total)}` : " · combien d'épisodes ?"}</button>
        ${pct !== null ? `<div class="ac-barre"><span style="width:${pct}%"></span></div>` : ""}
        ${diffusionHtml(a)}
        <div class="ac-soir-actions">
          <button type="button" class="primary-btn" data-episode-suivant="${esc(a.id)}">+1 épisode</button>
          <button type="button" class="ghost-btn" data-terminer-id="${esc(a.id)}">Fini ✓</button>
        </div>
      </div>
    </div>
    ${journalCarteHtml(a)}
    ${autres.map((x) => `<div class="ac-soir-autre">
      <button type="button" class="ac-autre-ouvrir" data-drama-titre="${esc(x.titre)}">${affiche(x, "ac-autre-img")}<span>Et aussi <b>${esc(x.titre)}</b> · ép. ${esc(x.episode_en_cours)}${x.episodes_total ? ` / ${esc(x.episodes_total)}` : ""}</span></button>
      <button type="button" class="ghost-btn ac-autre-plus" data-ecrire-impression="${esc(x.id)}" aria-label="Un mot sur ${esc(x.titre)}">✍️</button>
      <button type="button" class="ghost-btn ac-autre-plus" data-episode-suivant="${esc(x.id)}" aria-label="+1 épisode de ${esc(x.titre)}">+1</button>
    </div>`).join("")}
    <details class="ac-soir-plus"><summary>Tes amies et réglages</summary>
      ${plus}
      <button type="button" class="text-btn en-cours-erreur" data-pas-ce-drama="${esc(a.id)}">↺ Ce n'est pas ce drama ?</button>
    </details>
  </section>`;
}

function quand(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const h = Math.round(ms / 3600000);
  if (h < 1) return "à l'instant";
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return j === 1 ? "hier" : `il y a ${j} jours`;
}

// Chez tes amies : les dernières activités, chacune avec l'affiche du drama et ce que tu peux en faire.
// Les « veut voir » d'une même amie sont regroupés en une ligne, pour laisser la place au reste.
function chezTesAmiesHtml() {
  const suivis = idsSuivis();
  const catalogue = (titre) => (state.entries || []).find((e) => normTitre(e.titre) === normTitre(titre));
  const mesEnCours = new Set(enCours().map((a) => normTitre(a.titre)));
  const avisCle = new Set((state.avis || []).map((a) => `${a.user_id}|${a.drama_id}`));
  const brut = [
    ...(state.activitesVisionnages || []).filter((v) => suivis.has(v.user_id) && v.dramas && !avisCle.has(`${v.user_id}|${v.drama_id}`))
      .map((v) => ({ type: "vu", date: v.created_at, uid: v.user_id, profil: v.profils, titre: v.dramas.titre, poster: v.dramas.poster_url,
        texte: `a fini <b>${esc(v.dramas.titre)}</b>`, note: v.chef_doeuvre ? "★" : v.note !== null && v.note !== undefined && v.note !== "" ? fmtNote(Number(v.note)) : "" })),
    ...(state.avis || []).filter((a) => suivis.has(a.user_id) && a.dramas)
      .map((a) => ({ type: "avis", date: a.created_at, uid: a.user_id, profil: a.profils, titre: a.dramas.titre, poster: a.dramas.poster_url, texte: `💬 a écrit un avis sur <b>${esc(a.dramas.titre)}</b>` })),
    ...(state.activitesAVoir || []).filter((m) => suivis.has(m.user_id) && m.a_voir)
      .map((m) => {
        const commence = m.episode_en_cours !== null && m.episode_en_cours !== undefined;
        const commeToi = commence && mesEnCours.has(normTitre(m.a_voir.titre));
        return { type: commence ? "commence" : "envie", date: m.created_at, uid: m.user_id, profil: m.profils, titre: m.a_voir.titre, poster: m.a_voir.poster_url,
          texte: commence ? `▶ a commencé <b>${esc(m.a_voir.titre)}</b>${commeToi ? ", comme toi" : ""}` : `veut voir <b>${esc(m.a_voir.titre)}</b>` };
      }),
  ].filter((x) => x.date).sort((x, y) => new Date(y.date) - new Date(x.date));
  // Regroupe les envies d'une même amie.
  const lignes = [];
  const envies = new Map();
  brut.forEach((x) => {
    if (x.type !== "envie") { lignes.push(x); return; }
    if (envies.has(x.uid)) { envies.get(x.uid).items.push(x); return; }
    const g = { ...x, items: [x] };
    envies.set(x.uid, g); lignes.push(g);
  });
  const acts = lignes.slice(0, 3);
  if (!acts.length) return "";
  const mini = (titre, poster) => { const img = poster || catalogue(titre)?.poster_url; return img ? `<img src="${esc(img)}" alt="" class="ac-mini" loading="lazy">` : `<span class="ac-mini vide"></span>`; };
  // Ce que je peux faire de ce drama : ma note si je l'ai vu, sinon l'ajouter à ma liste.
  const action = (titre) => {
    const d = catalogue(titre);
    const vu = (state.mesEntries || []).find((e) => normTitre(e.titre) === normTitre(titre));
    if (vu) return vu.note || vu.chef_doeuvre ? `<span class="ac-moi" title="Ta note">ta note <b>${vu.chef_doeuvre ? "★" : esc(fmtNote(Number(vu.note)))}</b></span>` : `<span class="ac-moi">vu ✓</span>`;
    if ((state.aVoir || []).some((a) => normTitre(a.titre) === normTitre(titre))) return `<span class="ac-moi">dans ta liste</span>`;
    return d ? `<button type="button" class="ac-ajout" data-ac-avoir="${esc(d.id)}" aria-label="Ajouter ${esc(titre)} à ta liste à voir">+ À voir</button>` : "";
  };
  return `<section class="tr-section ac-amies">
    <h2 class="tr-title ac-titre-ligne">Chez tes amies <button type="button" class="ac-lien" data-main-nav="communaute">Voir le fil ›</button></h2>
    ${acts.map((x) => {
      const pseudo = x.profil?.pseudo || "Une amie";
      const av = x.profil?.avatar_url ? `<img src="${esc(x.profil.avatar_url)}" alt="" class="ac-av">` : `<span class="ac-av vide">${esc(pseudo.charAt(0).toUpperCase())}</span>`;
      if (x.items && x.items.length > 1) {
        const titres = x.items.map((i) => i.titre);
        return `<div class="ac-amie">
          <button type="button" class="ac-amie-ouvrir" data-open-profil="${esc(x.uid)}">${av}
            <span class="ac-amie-txt"><span><b>${esc(pseudo)}</b> veut voir ${titres.length} dramas</span><small>${esc(titres.slice(0, 2).join(", "))}${titres.length > 2 ? "…" : ""} · ${esc(quand(x.date))}</small></span></button>
          <span class="ac-pile">${x.items.slice(0, 3).map((i) => `<button type="button" class="ac-pile-aff" data-drama-titre="${esc(i.titre)}" aria-label="${esc(i.titre)}">${mini(i.titre, i.poster)}</button>`).join("")}</span>
        </div>`;
      }
      return `<div class="ac-amie">
        <button type="button" class="ac-amie-ouvrir" data-drama-titre="${esc(x.titre)}">${av}
          <span class="ac-amie-txt"><span><b>${esc(pseudo)}</b> ${x.texte}</span><small>${esc(quand(x.date))}${x.note ? ` · sa note <b class="ac-sa-note">${esc(x.note)}</b>` : ""}</small></span></button>
        <span class="ac-cote">${mini(x.titre, x.poster)}${action(x.titre)}</span>
      </div>`;
    }).join("")}
  </section>`;
}

// Pour toi : 3 affiches choisies d'après les personnes que tu notes le mieux.
function pourToiHtml() {
  const trends = computeTrends(state.mesEntries || []);
  if (!trends || !trends.records) return "";
  const s = suggestionsAVoir(trends);
  if (!s.length) return "";
  const meilleure = (c) => c.raisons.slice().sort((x, y) => y.avg_note - x.avg_note)[0];
  const noms = [...new Set(s.map((c) => meilleure(c).name))].slice(0, 2);
  const carte = (c) => {
    const d = (state.entries || []).find((e) => e.id === c.dramaId) || c.envie || {};
    const img = d.poster_url || c.envie?.poster_url;
    const bouton = c.envie
      ? `<span class="ac-pt-badge">dans ta liste</span>`
      : c.dramaId ? `<button type="button" class="ac-pt-plus" data-fiche-avoir="${esc(c.dramaId)}" aria-label="Ajouter ${esc(c.titre)} à À voir">+</button>` : "";
    return `<div class="ac-pt">
      <div class="ac-pt-aff"><button type="button" class="ac-pt-ouvrir" data-drama-titre="${esc(c.titre)}" aria-label="${esc(c.titre)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="ac-pt-vide"></span>`}</button>${bouton}</div>
      <b>${esc(c.titre)}</b><small>${esc(meilleure(c).name)}</small>
    </div>`;
  };
  return `<section class="tr-section ac-pourtoi" id="tp-suite">
    <h2 class="tr-title ac-titre-ligne">Pour toi <button type="button" class="ac-lien" data-tab="avoir">Tout voir ›</button></h2>
    <p class="ac-pt-raison">Parce que tu aimes ${noms.map(esc).join(" et ")}</p>
    <div class="ac-pt-ligne">${s.map(carte).join("")}</div>
  </section>`;
}

// Deux tuiles qui changent chaque jour : le quiz, et un souvenir de ton carnet.
function tuilesHtml() {
  const fait = !!state.quizScoreDuJour;
  const serie = serieDeJours();
  const quiz = `<div class="ac-tuile">
    <p class="ac-tuile-et">QUIZ DU JOUR</p>
    <b>${fait ? `Fait : ${esc(state.quizScoreDuJour.bonnes_reponses)}/${esc(state.quizScoreDuJour.total_questions)}` : "5 questions"}${serie ? ` · série ${serie} 🔥` : ""}</b>
    <button type="button" class="${fait ? "ghost-btn" : "primary-btn"}" data-tab="quiz">${fait ? "Voir" : "Jouer"}</button>
  </div>`;
  // Il y a un an (à deux semaines près) : un drama que tu finissais.
  const auj = new Date(); const cible = new Date(auj); cible.setFullYear(auj.getFullYear() - 1);
  const proches = (state.mesEntries || []).filter((e) => e.date_visionnage && /^\d{4}-\d{2}-\d{2}/.test(e.date_visionnage))
    .map((e) => ({ e, ecart: Math.abs(new Date(`${e.date_visionnage.slice(0, 10)}T12:00:00`) - cible) }))
    .filter((x) => x.ecart <= 14 * 86400000).sort((x, y) => x.ecart - y.ecart);
  const souvenir = proches[0]?.e;
  const tuile2 = souvenir ? `<button type="button" class="ac-tuile ac-tuile-or" data-drama-titre="${esc(souvenir.titre)}">
      <p class="ac-tuile-et">IL Y A UN AN</p><b>Tu finissais ${esc(souvenir.titre)}</b>
      <span>${souvenir.note ? `Ta note : ${esc(fmtNote(Number(souvenir.note)))} · ` : ""}le revoir ?</span></button>`
    : `<button type="button" class="ac-tuile ac-tuile-or" data-tab="tendances">
      <p class="ac-tuile-et">TON CARNET</p><b>${(state.mesEntries || []).length} dramas vus</b><span>Voir tes tendances ›</span></button>`;
  return `<div class="ac-tuiles">${quiz}${tuile2}</div>`;
}

export function renderAccueilView() {
  if (!isLoggedIn()) {
    return `<div class="trends-wrap accueil"><div class="empty-state scene-lanterne">
      <p>Bienvenue dans ton carnet de k-dramas : note ce que tu regardes, suis tes épisodes et partage avec tes amies.</p>
      <button class="primary-btn" id="goToAuthBtn">Se connecter / S'inscrire</button>
      <button class="ghost-btn" data-tab="liste" style="margin-top:8px;">Parcourir le catalogue</button>
    </div></div>`;
  }
  const liste = enCours();
  const pseudo = state.profil?.pseudo ? ` ${esc(state.profil.pseudo)}` : "";
  const d = new Date();
  return `<div class="trends-wrap accueil">
    ${bulleNouveauHtml()}
    <header class="accueil-salut"><div><p class="ac-date">${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}</p><h2>${salutation()}${pseudo}</h2></div>${ceMoisCi()}</header>
    ${carteDuSoirHtml(liste)}
    ${liste.length ? cetteSemaineHtml() : ""}
    ${chezTesAmiesHtml()}
    ${pourToiHtml()}
    ${tuilesHtml()}
  </div>`;
}

export function attachAccueilListeners() {
  document.querySelectorAll("[data-accueil-bulle]").forEach((b) => b.addEventListener("click", () => {
    try { localStorage.setItem(CLE_BULLE, "1"); } catch (e) { /* tant pis */ }
    setState({});
  }));
  document.querySelectorAll("[data-ac-avoir]").forEach((b) => b.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (b.disabled) return;
    b.disabled = true; b.textContent = "…";
    await ajouterAVoirDepuisCatalogue(b.dataset.acAvoir);
  }));
  document.querySelectorAll("[data-accueil-chercher]").forEach((b) => b.addEventListener("click", ouvrirRechercheGlobale));
  document.querySelectorAll("[data-accueil-surprise]").forEach((b) => b.addEventListener("click", () => {
    setState({ activeTab: "avoir" });
    setTimeout(surpriseMe, 0);
  }));
}
