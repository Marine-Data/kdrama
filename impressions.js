import { estErreurReseau, mettreEnAttente } from './hors-ligne.js';
import { avatarMedaillonHtml, miniRouleauHtml } from './casting.js';
// Impressions : quelques mots écrits pendant qu'on regarde un drama, rattachés à l'épisode.
// Partagées avec les membres (fil, ♡, 💬) ou gardées pour soi ; floutées pour qui n'en est pas encore là.
import { state, setState, esc, sb, isLoggedIn, currentUserId, showToast, showToastAction, render, FLOWER_MOTIF_SVG } from './main.js';
import { boutonModeration } from './moderation.js';

const MAX = 280;
// Qui peut lire un mot : modifiable à tout moment, mot par mot ou pour tout le journal d'un drama.
export const AUDIENCES = [
  { v: "tous", ico: "🌍", court: "Tout le monde", long: "Tous les membres de l'appli" },
  { v: "abonnes", ico: "👭", court: "Mes abonnées", long: "Seulement les personnes qui me suivent" },
  { v: "moi", ico: "🔒", court: "Moi seule", long: "Rien que pour moi" },
];
export const audienceDe = (i) => (i && AUDIENCES.some((a) => a.v === i.audience) ? i.audience : i?.prive ? "moi" : "tous");
const audienceCommune = (liste) => { const v = new Set(liste.map(audienceDe)); return v.size === 1 ? [...v][0] : ""; };
const infoAudience = (v) => AUDIENCES.find((a) => a.v === v) || AUDIENCES[0];
function selectAudienceHtml(attr, id, valeur, libelle) {
  return `<label class="audience-choix" title="Qui peut lire ce mot ?"><span class="sr-only">${esc(libelle)}</span>
    <select ${attr}="${esc(id)}" aria-label="${esc(libelle)}">${valeur ? "" : `<option value="" selected disabled>Mélangé</option>`}${AUDIENCES.map((a) => `<option value="${a.v}" ${a.v === valeur ? "selected" : ""}>${a.ico} ${a.court}</option>`).join("")}</select></label>`;
}
const norm = (t) => String(t || "").trim().toLowerCase();

// ---------- brouillons ----------
// Le texte en cours d'écriture est gardé sur le téléphone, par drama, jusqu'à ce qu'il soit publié.
// Si la connexion lâche, rien n'est perdu : on le retrouve en rouvrant « Un mot ? ».
const CLE_BROUILLONS = "kdrama_brouillons_impressions";
function lireBrouillons() { try { return JSON.parse(localStorage.getItem(CLE_BROUILLONS) || "{}") || {}; } catch (e) { return {}; } }
function ecrireBrouillons(b) { try { localStorage.setItem(CLE_BROUILLONS, JSON.stringify(b)); } catch (e) { /* stockage indisponible */ } }
export function brouillon(aVoirId) { return lireBrouillons()[aVoirId] || null; }
function garderBrouillon(c) {
  if (!c || c.editId) return;
  const b = lireBrouillons();
  if ((c.texte || "").trim()) b[c.aVoirId] = { episode: c.episode ?? null, texte: c.texte, audience: c.audience || "tous", spoiler: !!c.spoiler };
  else delete b[c.aVoirId];
  ecrireBrouillons(b);
}
function effacerBrouillon(aVoirId) { const b = lireBrouillons(); delete b[aVoirId]; ecrireBrouillons(b); }

// ---------- données ----------
export async function chargerImpressions() {
  if (!isLoggedIn()) return;
  const [imp, likes, comments] = await Promise.all([
    sb.from("impressions").select("*, profils!impressions_user_id_fkey(pseudo, avatar_url), a_voir!impressions_a_voir_id_fkey(id, titre, poster_url)").order("created_at", { ascending: false }).limit(300),
    sb.from("impression_likes").select("impression_id, user_id"),
    sb.from("impression_comments").select("id, impression_id"),
  ]);
  state.impressions = imp.error ? [] : imp.data || [];
  state.impressionLikes = likes.error ? [] : likes.data || [];
  state.impressionComments = comments.error ? [] : comments.data || [];
}

export const mesImpressions = (aVoirId) => (state.impressions || [])
  .filter((i) => i.user_id === currentUserId() && i.a_voir_id === aVoirId)
  .sort((a, b) => (a.episode ?? 0) - (b.episode ?? 0) || String(a.created_at).localeCompare(String(b.created_at)));

export const mesImpressionsParTitre = (titre) => (state.impressions || [])
  .filter((i) => i.user_id === currentUserId() && norm(i.a_voir?.titre) === norm(titre))
  .sort((a, b) => (a.episode ?? 0) - (b.episode ?? 0));

// ---------- anti-spoiler ----------
// Floutée si je n'ai pas vu ce drama, qu'il est dans ma liste à voir, et que je n'en suis pas encore à cet épisode.
export function estSpoiler(i) {
  if (i.user_id === currentUserId()) return false;
  if ((state.spoilersReveles || []).includes(i.id)) return false;
  if (i.spoiler) return true;
  if (!i.episode) return false;
  const titre = norm(i.a_voir?.titre);
  if ((state.mesEntries || []).some((e) => norm(e.titre) === titre)) return false;
  const moi = (state.aVoir || []).find((a) => a.id === i.a_voir_id || norm(a.titre) === titre);
  if (!moi) return false;
  return (moi.episode_en_cours || 0) < i.episode;
}

// ---------- rendu ----------
const likeCount = (id) => (state.impressionLikes || []).filter((l) => l.impression_id === id).length;
const aLike = (id) => (state.impressionLikes || []).some((l) => l.impression_id === id && l.user_id === currentUserId());
const commentCount = (id) => (state.impressionComments || []).filter((c) => c.impression_id === id).length;

function texteHtml(i) {
  if (estSpoiler(i)) {
    return `<button class="impression-spoiler" data-reveler-spoiler="${esc(i.id)}">
      <span class="impression-floue">${esc(i.contenu)}</span>
      <span class="impression-alerte">⚠️ Spoiler${i.episode ? ` ép. ${esc(i.episode)}` : ""}${i.spoiler ? " signalé par son autrice" : ""} — toucher pour lire</span>
    </button>`;
  }
  return `<p class="impression-texte">${esc(i.contenu)}</p>`;
}

export function impressionCardHtml(i) {
  const d = i.a_voir || {};
  const pseudo = i.profils ? i.profils.pseudo : "Utilisateur supprimé";
  const liked = aLike(i.id);
  return `<article class="drama-card fil-carte" style="cursor:default;">
    <div class="card-row" style="align-items:flex-start;">
      ${avatarMedaillonHtml(i.profils, i.user_id)}
      <div class="card-main">
        <p class="tr-person-name" style="cursor:pointer;" data-open-profil="${esc(i.user_id)}">${esc(pseudo)}</p>
        <p class="cast" style="margin-top:1px;">${i.episode ? `en est à l'ép. ${esc(i.episode)} de` : "regarde"} <b style="color:var(--blue-deep);">${esc(d.titre || "un drama")}</b></p>
      </div>
      ${miniRouleauHtml(d, { episode: i.episode })}
    </div>
    ${texteHtml(i)}
    <div class="card-actions" style="margin-top:8px;">
      <button class="text-btn" data-toggle-like-impression="${esc(i.id)}" data-owner-id="${esc(i.user_id)}" data-titre="${esc(d.titre || "un drama")}" style="${liked ? "color:var(--seal); font-weight:600;" : ""}">${liked ? "♥" : "♡"} ${likeCount(i.id) || ""}</button>
      <button class="text-btn" data-open-comments-impression="${esc(i.id)}" data-owner-id="${esc(i.user_id)}" data-titre="${esc(d.titre || "un drama")}">💬 ${commentCount(i.id) || ""}</button>
      ${i.spoiler && i.user_id === currentUserId() ? `<span class="impression-marque-spoiler" title="Flouté pour les autres">⚠️ spoiler</span>` : ""}
      ${i.user_id === currentUserId() && !String(i.id).startsWith("attente-") ? selectAudienceHtml("data-audience-impression", i.id, audienceDe(i), "Qui peut lire ce mot ?") : boutonModeration("impression", i.id, i.user_id, i.contenu)}
    </div>
  </article>`;
}

// Frise des épisodes, boutons et journal sur la carte d'un drama en cours.
// Chaque case = un épisode : pleine s'il a un commentaire, entourée pour l'épisode en cours.
// Toucher une case vide pour écrire un souvenir, une case pleine pour le relire ou le corriger.
export function journalHtml(a) {
  const liste = mesImpressions(a.id);
  const ouvert = (state.journauxOuverts || []).includes(a.id);
  const actuel = Number(a.episode_en_cours) || 0;
  const parEp = new Map();
  liste.forEach((i) => { if (i.episode) parEp.set(Number(i.episode), [...(parEp.get(Number(i.episode)) || []), i]); });
  const n = Math.max(actuel, ...[...parEp.keys(), 0]);
  const brouillonEnCours = brouillon(a.id);
  const actuelVide = actuel > 0 && !parEp.has(actuel);
  const libelle = brouillonEnCours ? "📝 Reprendre ton brouillon" : actuelVide ? `✍️ Un mot sur l'ép. ${esc(actuel)} ?` : "✍️ Un mot ?";
  return `${n ? `<div class="frise" role="group" aria-label="Mon journal, épisode par épisode">
      ${Array.from({ length: n }, (_, k) => {
        const ep = k + 1;
        const plein = parEp.has(ep);
        const apercu = plein ? parEp.get(ep).map((i) => i.contenu).join(" · ") : "";
        return `<button type="button" class="frise-ep ${plein ? "plein" : ""} ${ep === actuel ? "actuel" : ""}" data-frise="${esc(a.id)}:${ep}"
          aria-label="Épisode ${ep}${plein ? ` : ${esc(apercu)}` : ", pas encore de commentaire"}" title="${plein ? esc(apercu) : `Épisode ${ep}`}">${ep}</button>`;
      }).join("")}
    </div>` : ""}
    <div class="impression-outils">
      <button class="text-btn" data-ecrire-impression="${esc(a.id)}" style="font-weight:700; color:var(--blue-deep);">${libelle}</button>
      ${liste.length ? `<button class="text-btn" data-journal="${esc(a.id)}">📓 Mon journal (${liste.length}) ${ouvert ? "▴" : "▾"}</button>` : ""}
    </div>
    ${ouvert ? `<div class="journal-audience">Tout ce journal : ${selectAudienceHtml("data-audience-journal", a.id, audienceCommune(liste), "Qui peut lire tout ce journal ?")}</div>
    <ul class="journal">${liste.map((i) => `<li>
      <span class="journal-ep">${i.episode ? `Ép. ${esc(i.episode)}` : "—"}</span>
      <span class="journal-texte">${esc(i.contenu)} <span class="journal-audience-ico" title="${esc(infoAudience(audienceDe(i)).long)}">${infoAudience(audienceDe(i)).ico}</span>${i.spoiler ? ` <span class="journal-audience-ico" title="Marqué spoiler">⚠️</span>` : ""}</span>
      <button class="text-btn" data-modifier-impression="${esc(i.id)}" aria-label="Modifier">✏️</button>
    </li>`).join("")}</ul>` : ""}`;
}

// ---------- clavier du téléphone ----------
// Le clavier réduit la zone visible : on cache la barre du bas et on remonte la zone d'écriture
// (texte + bouton ➤) juste au-dessus du clavier, aussi longtemps qu'on écrit.
function zoneEcriture() { return document.querySelector(".jc-ecrire"); }
function recaler() {
  const z = zoneEcriture();
  const vv = window.visualViewport;
  if (!z || !vv) return;
  const clavier = window.innerHeight - vv.height > 120;
  document.documentElement.classList.toggle("clavier-ouvert", clavier && document.activeElement?.closest?.(".jc-ecrire") != null);
  const r = z.getBoundingClientRect();
  const basVisible = vv.offsetTop + vv.height - 12;
  const hautVisible = vv.offsetTop + 70;
  if (r.bottom > basVisible) window.scrollBy({ top: Math.min(r.bottom - basVisible, r.top - hautVisible), behavior: "smooth" });
  else if (r.top < hautVisible) window.scrollBy({ top: r.top - hautVisible, behavior: "smooth" });
}
let suiviClavier = false;
function garderAuDessusDuClavier(t) {
  // Le clavier s'ouvre en plusieurs temps : on recale à chaque étape.
  [60, 250, 500].forEach((d) => setTimeout(recaler, d));
  if (suiviClavier || !window.visualViewport) return;
  suiviClavier = true;
  window.visualViewport.addEventListener("resize", () => { if (zoneEcriture() && document.activeElement?.closest?.(".jc-ecrire")) recaler(); else document.documentElement.classList.remove("clavier-ouvert"); });
  document.addEventListener("focusout", () => setTimeout(() => { if (!document.activeElement?.closest?.(".jc-ecrire")) document.documentElement.classList.remove("clavier-ouvert"); }, 100));
}

// ---------- journal sur la carte du soir (Accueil) ----------
// Ruban d'épisodes visuel + réaction en un geste + écriture sur place, sans fenêtre par-dessus.
export const REACTIONS = [
  ["😭", "ému"], ["🥰", "craquant"], ["😱", "choc"], ["😂", "drôle"], ["😡", "rage"], ["🔥", "intense"], ["😴", "bof"],
];
const EMOJI_DEBUT = /^(\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*)/u;
const emojiDe = (texte) => (String(texte || "").trim().match(EMOJI_DEBUT) || [])[1] || "";
const CLE_AUDIENCE = "kdrama_audience_impression";
function audienceParDefaut() { try { const v = localStorage.getItem(CLE_AUDIENCE); return AUDIENCES.some((a) => a.v === v) ? v : "tous"; } catch (e) { return "tous"; } }
function retenirAudience(v) { try { localStorage.setItem(CLE_AUDIENCE, v); } catch (e) { /* stockage indisponible */ } }

function composerSurPlaceHtml(c) {
  const aud = c.audience || "tous";
  return `<div class="jc-ecrire" role="group" aria-label="Écrire sur l'épisode">
    <div class="jc-ecrire-haut">
      <label class="jc-ep">Ép. <input id="impression-episode" type="number" inputmode="numeric" min="0" value="${esc(c.episode ?? "")}" aria-label="Épisode"></label>
      <span class="jc-ecrire-titre">${c.editId ? "Ton mot" : "Ton ressenti"}</span>
      <button type="button" class="jc-fermer" id="impressionFermer" aria-label="Fermer">✕</button>
    </div>
    ${c.echec ? `<p class="impression-echec">⚠️ Pas publié : ta connexion a coupé. Ton texte est gardé, tu peux réessayer.</p>` : ""}
    <textarea id="impression-texte" maxlength="${MAX}" rows="2" placeholder="Un mot, une scène, une réplique… sans trop en dire">${esc(c.texte || "")}</textarea>
    <div class="jc-outils">
      <div class="jc-audience" role="radiogroup" aria-label="Qui peut lire ce mot ?">
        ${AUDIENCES.map((x) => `<button type="button" role="radio" aria-checked="${aud === x.v}" class="${aud === x.v ? "actif" : ""}" data-composer-audience="${x.v}" title="${esc(x.long)}" aria-label="${esc(x.court)}">${x.ico}</button>`).join("")}
      </div>
      <button type="button" class="jc-spoiler ${c.spoiler ? "actif" : ""}" id="jcSpoiler" aria-pressed="${c.spoiler ? "true" : "false"}" title="Flouter ce mot pour les autres">⚠️ Spoiler</button>
      <span id="impression-compteur" class="jc-compteur">${(c.texte || "").length}/${MAX}</span>
      <button type="button" class="jc-envoyer" id="impressionPublier" aria-label="${c.editId ? "Enregistrer" : "Publier"}">${c.editId ? "✓" : "➤"}</button>
    </div>
    <p class="jc-aide">${esc(infoAudience(aud).long)}${c.spoiler ? " · flouté pour les autres" : ""}</p>
    ${c.editId ? `<button class="text-btn danger jc-suppr" id="impressionSupprimer">🗑 Supprimer ce mot</button>` : ""}
  </div>`;
}

export function journalCarteHtml(a) {
  const liste = mesImpressions(a.id);
  const actuel = Number(a.episode_en_cours) || 0;
  const total = Number(a.episodes_total) || 0;
  const parEp = new Map();
  liste.forEach((i) => { if (i.episode) parEp.set(Number(i.episode), [...(parEp.get(Number(i.episode)) || []), i]); });
  const n = Math.max(total, actuel, ...[...parEp.keys(), 0]);
  const c = state.impressionComposer;
  const ouvert = c && c.inline && String(c.aVoirId) === String(a.id);
  const epCible = ouvert ? Number(c.episode) || actuel : actuel;
  const motActuel = parEp.get(actuel);
  const perles = Array.from({ length: n }, (_, k) => {
    const ep = k + 1;
    const mots = parEp.get(ep);
    const futur = ep > actuel && !mots;
    const emo = mots ? emojiDe(mots[mots.length - 1].contenu) : "";
    const apercu = mots ? mots.map((i) => i.contenu).join(" · ") : "";
    return `<button type="button" class="jc-perle ${mots ? "pleine" : ""} ${ep === actuel ? "actuelle" : ""} ${futur ? "future" : ""} ${ouvert && ep === epCible ? "choisie" : ""}"
      ${futur ? "disabled" : `data-frise="${esc(a.id)}:${ep}" data-inline="1"`} aria-label="Épisode ${ep}${mots ? ` : ${esc(apercu)}` : futur ? ", pas encore vu" : ", écrire un mot"}">
      <span class="jc-perle-rond">${emo ? esc(emo) : mots ? "✓" : ep}</span>${emo || mots ? `<small>${ep}</small>` : ""}</button>`;
  }).join("");
  const reactions = `<div class="jc-reactions" role="group" aria-label="Ton ressenti sur l'épisode ${esc(epCible)}">
      ${REACTIONS.map(([e, l]) => `<button type="button" class="jc-reaction" data-reaction="${esc(a.id)}" data-emoji="${e}" aria-label="${l}"><span>${e}</span><small>${l}</small></button>`).join("")}
    </div>`;
  const invite = motActuel && !ouvert
    ? `<p class="jc-invite">Ép. ${esc(actuel)} : <span class="jc-dernier">${esc(motActuel[motActuel.length - 1].contenu)}</span></p>`
    : `<p class="jc-invite">${ouvert ? "" : `Ép. ${esc(actuel)} : ton ressenti ?`}</p>`;
  const nb = liste.length;
  const journalOuvert = (state.journauxOuverts || []).includes(a.id);
  return `<div class="jc" data-jc="${esc(a.id)}">
    ${n ? `<div class="jc-ruban" role="group" aria-label="Ton journal, épisode par épisode">${perles}</div>` : ""}
    ${invite}
    ${(!motActuel || ouvert) ? reactions : ""}
    ${ouvert ? composerSurPlaceHtml(c) : `<div class="jc-liens">
      <button type="button" class="text-btn" data-frise="${esc(a.id)}:${actuel}" data-inline="1">✍️ ${motActuel ? "Ajouter un mot" : "Écrire plus"}</button>
      ${nb ? `<button type="button" class="text-btn" data-journal="${esc(a.id)}">📓 Mon journal (${nb}) ${journalOuvert ? "▴" : "▾"}</button>` : ""}
    </div>`}
    ${journalOuvert && !ouvert ? `<div class="journal-audience">Tout ce journal : ${selectAudienceHtml("data-audience-journal", a.id, audienceCommune(liste), "Qui peut lire tout ce journal ?")}</div>
    <ul class="journal">${liste.map((i) => `<li>
      <span class="journal-ep">${i.episode ? `Ép. ${esc(i.episode)}` : "—"}</span>
      <span class="journal-texte">${esc(i.contenu)} <span class="journal-audience-ico" title="${esc(infoAudience(audienceDe(i)).long)}">${infoAudience(audienceDe(i)).ico}</span>${i.spoiler ? ` <span class="journal-audience-ico" title="Marqué spoiler">⚠️</span>` : ""}</span>
      <button class="text-btn" data-modifier-impression="${esc(i.id)}" data-inline="1" aria-label="Modifier">✏️</button>
    </li>`).join("")}</ul>` : ""}
  </div>`;
}

// Rappel dans le formulaire de note, une fois le drama terminé.
export function rappelImpressionsHtml(titre) {
  const liste = mesImpressionsParTitre(titre);
  if (!liste.length) return "";
  return `<div class="rappel-impressions">
    <p class="profil-mini-titre">📓 Tes impressions pendant le visionnage</p>
    <ul class="journal">${liste.map((i) => `<li><span class="journal-ep">${i.episode ? `Ép. ${esc(i.episode)}` : "—"}</span><span class="journal-texte">${esc(i.contenu)}</span></li>`).join("")}</ul>
  </div>`;
}

export function renderImpressionComposer() {
  const c = state.impressionComposer;
  if (!c || c.inline) return "";
  return `<div class="modal-overlay" id="impressionOverlay">
    <div class="modal-sheet impression-sheet">
      <div class="impression-entete"><h3>${c.editId ? "Modifier ton mot sur" : "Un mot sur"} ${esc(c.titre)}</h3><button class="icon-btn" id="impressionFermer">✕</button></div>
      ${c.echec ? `<p class="impression-echec">⚠️ Pas publié : ta connexion a coupé. Ton texte est gardé sur ce téléphone, tu peux réessayer.</p>` : ""}
      <label class="impression-ep">Épisode <input id="impression-episode" type="number" inputmode="numeric" min="0" value="${esc(c.episode ?? "")}"></label>
      <textarea id="impression-texte" maxlength="${MAX}" rows="4" placeholder="Ce que tu ressens, sans trop en dire…">${esc(c.texte || "")}</textarea>
      <div class="impression-bas">
        <span class="impression-audience-titre">Qui peut le lire ?</span>
        <span id="impression-compteur">${(c.texte || "").length}/${MAX}</span>
      </div>
      <div class="impression-audience" role="radiogroup" aria-label="Qui peut lire ce mot ?">
        ${AUDIENCES.map((a) => `<button type="button" role="radio" aria-checked="${(c.audience || "tous") === a.v}" class="${(c.audience || "tous") === a.v ? "actif" : ""}" data-composer-audience="${a.v}" title="${esc(a.long)}">${a.ico} ${a.court}</button>`).join("")}
      </div>
      <p class="impression-audience-aide">${esc(infoAudience(c.audience || "tous").long)} · modifiable à tout moment</p>
      <label class="impression-spoiler-coche"><input type="checkbox" id="impression-spoiler" ${c.spoiler ? "checked" : ""}> <span>⚠️ <b>Spoiler</b> : flouter ce mot pour les autres, elles toucheront pour le lire</span></label>
      <button class="primary-btn" id="impressionPublier" style="width:100%;">${c.editId ? "Enregistrer" : c.echec ? "Réessayer" : "Publier"}</button>
      ${c.editId ? `<button class="text-btn danger" id="impressionSupprimer" style="align-self:center;">🗑 Supprimer ce mot</button>` : ""}
    </div>
  </div>`;
}

export function renderBulleImpression() {
  const b = state.bulleImpression;
  if (!b || state.activeTab === "accueil") return "";
  return `<div class="bulle-impression">
    <button class="bulle-impression-ouvrir" data-ecrire-impression="${esc(b.aVoirId)}">✍️ Un mot sur l'épisode ${esc(b.episode)} ?</button>
    <button class="bulle-impression-fermer" id="bulleImpressionFermer" aria-label="Fermer">✕</button>
  </div>`;
}

// Petite bulle proposée juste après « +1 épisode » ; disparaît seule.
let minuteurBulle = null;
export function proposerImpression(a) {
  clearTimeout(minuteurBulle);
  state.bulleImpression = { aVoirId: a.id, episode: a.episode_en_cours, titre: a.titre };
  minuteurBulle = setTimeout(() => { if (state.bulleImpression?.aVoirId === a.id) setState({ bulleImpression: null }); }, 10000);
}

// ---------- actions ----------
// Ouvre la fenêtre d'écriture. Avec `episode`, pour cet épisode précis ; avec `editId`, pour corriger un mot déjà publié.
export function ouvrirComposer(aVoirId, { episode, editId, inline = false, prefixe = "" } = {}) {
  const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
  if (!a) return;
  clearTimeout(minuteurBulle);
  let c;
  const existant = editId ? (state.impressions || []).find((i) => i.id === editId && i.user_id === currentUserId()) : null;
  if (existant) {
    c = { aVoirId: a.id, titre: a.titre, editId: existant.id, episode: existant.episode, texte: existant.contenu, audience: audienceDe(existant), spoiler: !!existant.spoiler };
  } else {
    const b = brouillon(a.id);
    const ep = episode ?? (b ? b.episode : a.episode_en_cours ?? null);
    c = { aVoirId: a.id, titre: a.titre, episode: ep, texte: b ? b.texte : "", audience: b ? (b.audience || (b.prive ? "moi" : "tous")) : audienceParDefaut(), spoiler: b ? !!b.spoiler : false };
  }
  if (prefixe) c.texte = `${prefixe} ${String(c.texte || "").replace(EMOJI_DEBUT, "").trim()}`.trimEnd() + " ";
  c.inline = inline;
  setState({ bulleImpression: null, impressionComposer: c });
  setTimeout(() => {
    const t = document.getElementById("impression-texte");
    if (!t) return;
    t.focus();
    t.setSelectionRange(t.value.length, t.value.length);
    if (inline) garderAuDessusDuClavier(t);
  }, 50);
}

// Case de la frise : dernier mot de l'épisode s'il y en a un, sinon un nouveau mot pour cet épisode.
function ouvrirEpisode(aVoirId, ep, inline = false) {
  const mots = mesImpressions(aVoirId).filter((i) => Number(i.episode) === ep);
  const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
  // Sur la carte, l'épisode en cours déjà commenté : on ajoute un nouveau mot plutôt que d'écraser.
  if (mots.length && !(inline && a && Number(a.episode_en_cours) === ep && state.impressionComposer?.ajout)) ouvrirComposer(aVoirId, { editId: mots[mots.length - 1].id, inline });
  else ouvrirComposer(aVoirId, { episode: ep, inline });
}

const SELECT_IMPRESSION = "*, profils!impressions_user_id_fkey(pseudo, avatar_url), a_voir!impressions_a_voir_id_fkey(id, titre, poster_url)";

let publicationEnCours = false;
async function publier() {
  const c = state.impressionComposer;
  const texte = (c?.texte || "").trim();
  if (!texte) { showToast("Écris quelques mots avant de publier."); return; }
  if (publicationEnCours) return;
  publicationEnCours = true;
  garderBrouillon(c);
  const episode = c.episode === "" || c.episode === null || c.episode === undefined ? null : Number(c.episode);
  const bouton = document.getElementById("impressionPublier");
  if (bouton) { bouton.disabled = true; bouton.textContent = "Envoi…"; }
  try {
    const audience = c.audience || "tous";
    const champs = { episode, contenu: texte.slice(0, MAX), audience, prive: audience === "moi", spoiler: !!c.spoiler };
    const requete = c.editId
      ? sb.from("impressions").update(champs).eq("id", c.editId).eq("user_id", currentUserId())
      : sb.from("impressions").insert([{ user_id: currentUserId(), a_voir_id: c.aVoirId, ...champs }]);
    const { data, error } = await requete.select(SELECT_IMPRESSION).single();
    if (error) throw error;
    state.impressions = c.editId
      ? (state.impressions || []).map((i) => (i.id === c.editId ? data : i))
      : [data, ...(state.impressions || [])];
    if (!c.editId) effacerBrouillon(c.aVoirId);
    retenirAudience(audience);
    setState({ impressionComposer: null });
    showToast(c.editId ? "Mot corrigé ✓" : audience === "moi" ? "Impression gardée dans ton journal 🔒" : audience === "abonnes" ? "Impression partagée avec tes abonnées 👭" : "Impression partagée avec tout le monde ✍️");
  } catch (e) {
    console.error(e);
    // Pas de réseau (métro, train…) : le mot est gardé et publié tout seul au retour de la connexion.
    if (!c.editId && estErreurReseau(e)) {
      const ligne = { user_id: currentUserId(), a_voir_id: c.aVoirId, episode, contenu: texte.slice(0, MAX), audience: c.audience || "tous", prive: c.audience === "moi", spoiler: !!c.spoiler };
      mettreEnAttente({ type: "impression", ligne });
      const a = (state.aVoir || []).find((x) => String(x.id) === String(c.aVoirId));
      state.impressions = [{ ...ligne, id: `attente-${Date.now()}`, created_at: new Date().toISOString(), a_voir: a ? { id: a.id, titre: a.titre, poster_url: a.poster_url } : null }, ...(state.impressions || [])];
      effacerBrouillon(c.aVoirId);
      setState({ impressionComposer: null });
      showToast("Pas de réseau : ton mot est gardé et sera publié dès le retour de la connexion.");
      return;
    }
    // Fenêtre ouverte : le message et le bouton « Réessayer » y sont déjà, pas de toast qui les cacherait.
    if (state.impressionComposer) setState({ impressionComposer: { ...state.impressionComposer, echec: true } });
    else showToastAction("Pas publié : ton texte est gardé.", "Réessayer", publier, 10000);
  } finally {
    publicationEnCours = false;
  }
}

async function supprimer(id) {
  try {
    const { error } = await sb.from("impressions").delete().eq("id", id).eq("user_id", currentUserId());
    if (error) throw error;
    state.impressions = (state.impressions || []).filter((i) => i.id !== id);
    state.impressionComposer = null;
    render();
    showToast("Mot supprimé.");
  } catch (e) {
    console.error(e);
    showToast("Suppression impossible : vérifie ta connexion, puis réessaie.");
  }
}

// Change après coup qui peut lire un ou plusieurs mots déjà publiés.
async function changerAudience(ids, audience) {
  if (!ids.length || !AUDIENCES.some((a) => a.v === audience)) return;
  const avant = new Map((state.impressions || []).filter((i) => ids.includes(i.id)).map((i) => [i.id, { audience: i.audience, prive: i.prive }]));
  state.impressions = (state.impressions || []).map((i) => (ids.includes(i.id) ? { ...i, audience, prive: audience === "moi" } : i));
  render();
  try {
    const { error } = await sb.from("impressions").update({ audience, prive: audience === "moi" }).in("id", ids).eq("user_id", currentUserId());
    if (error) throw error;
    const a = infoAudience(audience);
    showToast(`${ids.length > 1 ? `${ids.length} mots` : "Ce mot"} : ${a.ico} ${a.long.charAt(0).toLowerCase() + a.long.slice(1)}`);
  } catch (e) {
    console.error(e);
    state.impressions = (state.impressions || []).map((i) => (avant.has(i.id) ? { ...i, ...avant.get(i.id) } : i));
    render();
    showToast("Changement impossible : vérifie ta connexion, puis réessaie.");
  }
}

async function basculerLike(id, ownerId, titre) {
  const uid = currentUserId();
  try {
    if (aLike(id)) {
      const { error } = await sb.from("impression_likes").delete().eq("impression_id", id).eq("user_id", uid);
      if (error) throw error;
      state.impressionLikes = state.impressionLikes.filter((l) => !(l.impression_id === id && l.user_id === uid));
    } else {
      const { error } = await sb.from("impression_likes").insert([{ impression_id: id, user_id: uid }]);
      if (error) throw error;
      state.impressionLikes = [...(state.impressionLikes || []), { impression_id: id, user_id: uid }];
      if (ownerId && ownerId !== uid) {
        await sb.from("notifications_interactions").insert([{ to_user_id: ownerId, from_user_id: uid, interaction_type: "like", target_kind: "impression", target_id: id, titre }]);
      }
    }
    render();
  } catch (e) {
    console.error(e);
    showToast("Action impossible : vérifie ta connexion, puis réessaie.");
  }
}

export function attachImpressionListeners(ouvrirCommentaires) {
  const sur = (sel, fn) => document.querySelectorAll(sel).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); fn(b); }));
  sur("[data-ecrire-impression]", (b) => ouvrirComposer(b.dataset.ecrireImpression));
  sur("[data-journal]", (b) => {
    const o = state.journauxOuverts || [];
    const id = b.dataset.journal;
    setState({ journauxOuverts: o.includes(id) ? o.filter((x) => x !== id) : [...o, id] });
  });
  sur("[data-supprimer-impression]", (b) => supprimer(b.dataset.supprimerImpression));
  sur("[data-modifier-impression]", (b) => {
    const i = (state.impressions || []).find((x) => x.id === b.dataset.modifierImpression);
    if (i) ouvrirComposer(i.a_voir_id, { editId: i.id, inline: !!b.dataset.inline });
  });
  sur("[data-frise]", (b) => {
    const [id, ep] = b.dataset.frise.split(":");
    if (b.closest(".jc-liens")) state.impressionComposer = { ajout: true };
    ouvrirEpisode(id, Number(ep), !!b.dataset.inline);
  });
  // Réaction : un geste ouvre l'écriture sur place, l'émoji déjà posé ; un autre l'échange.
  sur("[data-reaction]", (b) => {
    const c = state.impressionComposer;
    const id = b.dataset.reaction, emo = b.dataset.emoji;
    if (c && c.inline && String(c.aVoirId) === String(id)) {
      c.texte = `${emo} ${String(c.texte || "").replace(EMOJI_DEBUT, "").trim()}`.trimEnd() + " ";
      garderBrouillon(c);
      setState({ impressionComposer: { ...c } });
      setTimeout(() => { const t = document.getElementById("impression-texte"); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); garderAuDessusDuClavier(t); } }, 30);
    } else {
      const a = (state.aVoir || []).find((x) => String(x.id) === String(id));
      ouvrirComposer(id, { episode: a?.episode_en_cours ?? null, inline: true, prefixe: emo });
    }
  });
  // Le ruban se place sur l'épisode en cours.
  document.querySelectorAll(".jc-ruban").forEach((r) => {
    const cible = r.querySelector(".choisie") || r.querySelector(".actuelle");
    if (cible) r.scrollLeft = Math.max(0, cible.offsetLeft - r.offsetLeft - r.clientWidth * 0.6);
  });
  document.querySelectorAll("[data-audience-impression]").forEach((s) => {
    s.addEventListener("click", (e) => e.stopPropagation());
    s.addEventListener("change", () => changerAudience([s.dataset.audienceImpression], s.value));
  });
  document.querySelectorAll("[data-audience-journal]").forEach((s) => {
    s.addEventListener("click", (e) => e.stopPropagation());
    s.addEventListener("change", () => changerAudience(mesImpressions(s.dataset.audienceJournal).map((i) => i.id).filter((id) => !String(id).startsWith("attente-")), s.value));
  });
  sur("[data-reveler-spoiler]", (b) => setState({ spoilersReveles: [...(state.spoilersReveles || []), b.dataset.revelerSpoiler] }));
  sur("[data-toggle-like-impression]", (b) => basculerLike(b.dataset.toggleLikeImpression, b.dataset.ownerId, b.dataset.titre));
  sur("[data-open-comments-impression]", (b) => ouvrirCommentaires("impression", b.dataset.openCommentsImpression, b.dataset.titre, b.dataset.ownerId));
  document.getElementById("bulleImpressionFermer")?.addEventListener("click", () => setState({ bulleImpression: null }));

  const overlay = document.getElementById("impressionOverlay");
  if (!overlay && !document.querySelector(".jc-ecrire")) return;
  const fermer = () => {
    const c = state.impressionComposer;
    garderBrouillon(c);
    setState({ impressionComposer: null });
    if (c && !c.editId && (c.texte || "").trim()) showToast("Brouillon gardé : tu le retrouveras dans « Un mot ? ».");
  };
  overlay?.addEventListener("click", (e) => { if (e.target === overlay) fermer(); });
  document.getElementById("impressionFermer")?.addEventListener("click", fermer);
  const texte = document.getElementById("impression-texte");
  const ajuster = () => { if (texte && texte.closest(".jc-ecrire")) { texte.style.height = "auto"; texte.style.height = `${Math.min(texte.scrollHeight, 160)}px`; } };
  ajuster();
  if (texte && texte.closest(".jc-ecrire")) texte.addEventListener("focus", () => garderAuDessusDuClavier(texte));
  texte?.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); publier(); } });
  document.getElementById("jcSpoiler")?.addEventListener("click", () => {
    state.impressionComposer.spoiler = !state.impressionComposer.spoiler;
    garderBrouillon(state.impressionComposer);
    setState({ impressionComposer: { ...state.impressionComposer } });
  });
  texte?.addEventListener("input", () => {
    ajuster();
    state.impressionComposer.texte = texte.value;
    garderBrouillon(state.impressionComposer);
    const compteur = document.getElementById("impression-compteur");
    if (compteur) compteur.textContent = `${texte.value.length}/${MAX}`;
  });
  document.getElementById("impression-episode")?.addEventListener("input", (e) => { state.impressionComposer.episode = e.target.value; garderBrouillon(state.impressionComposer); });
  document.getElementById("impression-spoiler")?.addEventListener("change", (e) => { state.impressionComposer.spoiler = e.target.checked; garderBrouillon(state.impressionComposer); });
  document.querySelectorAll("[data-composer-audience]").forEach((b) => b.addEventListener("click", () => {
    state.impressionComposer.audience = b.dataset.composerAudience;
    garderBrouillon(state.impressionComposer);
    setState({ impressionComposer: { ...state.impressionComposer } });
  }));
  document.getElementById("impressionPublier")?.addEventListener("click", publier);
  document.getElementById("impressionSupprimer")?.addEventListener("click", () => supprimer(state.impressionComposer.editId));
}
