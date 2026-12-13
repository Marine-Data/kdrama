// Fiche d'une personne : « Ses autres dramas », retrouvés sur TMDB.
// On cherche la personne sur TMDB (son identifiant est gardé dans « personnes »),
// on liste ses séries coréennes, et on peut en ajouter une à sa liste ou à ses vus
// en un geste : le drama est créé dans le catalogue et relié à sa fiche.
import { state, setState, esc, isLoggedIn, showToast, sb, render } from './main.js';
import { getTmdbApiKey, demanderCleTmdbSiAbsente, chargerDetailsTmdb, synchroniserCastingDrama, castingSelectionDepuisTexteTmdb, ajouterAVoirDepuisCatalogue, markAsWatched, rechargerApresCorrectionPersonne } from './catalogue.js';
import { tmdb, monStatutDrama } from './casting.js';

const IMG = "https://image.tmdb.org/t/p/w185";
const norm = (t) => String(t || "").trim().toLowerCase();
const GENRES_EXCLUS = new Set([10767, 10764, 10763]); // talk-shows, téléréalité, actualités
const ROLES_EQUIPE = { scenariste: ["Writer", "Screenplay", "Story", "Novel"], realisateur: ["Director"] };

function personne(nom, role) {
  return (state.people || []).find((p) => p.nom === nom && p.role === role) || null;
}
const cle = (nom, role) => `${role}|${nom}`;

// Identifiant TMDB : celui de la fiche, sinon une recherche par nom (gardée pour la suite).
async function idTmdb(nom, role) {
  const p = personne(nom, role);
  if (p && p.tmdb_id) return p.tmdb_id;
  const res = await tmdb("/search/person", { query: nom, language: "en-US" });
  const metier = role === "acteur" || role === "actrice" ? "Acting" : role === "realisateur" ? "Directing" : "Writing";
  const candidats = (res.results || []).filter((r) => (r.known_for || []).some((k) => k.origin_country?.includes("KR") || k.original_language === "ko"));
  const choisi = candidats.find((r) => r.known_for_department === metier) || candidats[0] || null;
  if (!choisi) return null;
  if (p && isLoggedIn()) {
    const { error } = await sb.from("personnes").update({ tmdb_id: choisi.id }).eq("id", p.id);
    if (!error) p.tmdb_id = choisi.id;
  }
  return choisi.id;
}

export async function chargerAutresDramas(nom, role) {
  const k = cle(nom, role);
  const deja = (state.autresDramas || {})[k];
  if (deja && deja.etat !== "erreur") return;
  if (!getTmdbApiKey()) { state.autresDramas = { ...(state.autresDramas || {}), [k]: { etat: "cle" } }; return; }
  state.autresDramas = { ...(state.autresDramas || {}), [k]: { etat: "chargement" } };
  try {
    const id = await idTmdb(nom, role);
    if (!id) { state.autresDramas[k] = { etat: "ok", liste: [], tmdbId: null }; render(); return; }
    const credits = await tmdb(`/person/${id}/tv_credits`, { language: "en-US" });
    const jeu = role === "acteur" || role === "actrice";
    const brut = jeu
      ? (credits.cast || []).filter((c) => !/\b(self|himself|herself|host|narrator)\b/i.test(c.character || ""))
      : (credits.crew || []).filter((c) => (ROLES_EQUIPE[role] || []).includes(c.job));
    const vus = new Set();
    const liste = brut
      .filter((c) => (c.origin_country || []).includes("KR") && !(c.genre_ids || []).some((g) => GENRES_EXCLUS.has(g)))
      .filter((c) => (vus.has(c.id) ? false : vus.add(c.id)))
      .map((c) => ({
        tvId: c.id, titre: c.name, titreOriginal: c.original_name || "", annee: c.first_air_date ? Number(c.first_air_date.slice(0, 4)) : null,
        affiche: c.poster_path ? `${IMG}${c.poster_path}` : null, personnage: jeu ? c.character || "" : c.job,
        episodes: c.episode_count || null, popularite: c.popularity || 0,
      }))
      .sort((a, b) => (b.annee || 0) - (a.annee || 0) || b.popularite - a.popularite);
    state.autresDramas[k] = { etat: "ok", liste, tmdbId: id };
    // Ses dramas déjà présents dans le catalogue mais pas encore reliés à sa fiche : on les relie,
    // pour qu'ils comptent dans « Ses dramas » et dans tes chiffres.
    await relierDramasDuCatalogue(nom, role, liste);
  } catch (e) {
    console.error("Autres dramas TMDB", e);
    state.autresDramas[k] = { etat: "erreur" };
  }
  render();
}

async function relierDramasDuCatalogue(nom, role, liste) {
  const p = personne(nom, role);
  if (!p || !isLoggedIn()) return;
  const lies = new Set((state.entries || []).filter((d) => (d.personnes_liees || []).some((l) => l.nom === nom && l.role === role)).map((d) => d.id));
  const aRelier = liste.map((x) => ({ x, d: duCatalogue(x.titre, x) })).filter(({ d }) => d && !lies.has(d.id));
  if (!aRelier.length) return;
  const jeu = role === "acteur" || role === "actrice";
  const lignes = [];
  for (const { x, d } of aRelier) {
    // Rôle principal si TMDB le crédite parmi les 6 premiers de la série.
    let principal = !jeu;
    let ordre = 9;
    if (jeu) {
      try {
        const c = await tmdb(`/tv/${x.tvId}/aggregate_credits`, { language: "en-US" });
        const moi = (c.cast || []).find((y) => y.id === (state.autresDramas[cle(nom, role)]?.tmdbId));
        if (moi && typeof moi.order === "number") { ordre = moi.order; principal = moi.order < 6; }
      } catch (e) { /* on garde « second rôle » par défaut */ }
    }
    lignes.push({ drama_id: d.id, personne_id: p.id, role, ordre, principal });
  }
  const { error } = await sb.from("drama_personnes").insert(lignes);
  if (error) { console.warn("Liens drama_personnes", error); return; }
  await rechargerApresCorrectionPersonne();
}

// Le drama du catalogue qui correspond (même titre), s'il existe.
// On reconnaît aussi un drama par son titre coréen, ou par un titre proche la même année
// (« Life Gives You Tangerines » / « When Life Gives You Tangerines »), pour ne pas créer de doublon.
function duCatalogue(titre, x = null) {
  const liste = state.entries || [];
  const exact = liste.find((d) => norm(d.titre) === norm(titre));
  if (exact || !x) return exact || null;
  const parCoreen = x.titreOriginal ? liste.find((d) => d.titre_kr && norm(d.titre_kr) === norm(x.titreOriginal)) : null;
  if (parCoreen) return parCoreen;
  const t = norm(titre);
  return liste.find((d) => x.annee && Number(d.annee) === Number(x.annee) && t.length > 6 && norm(d.titre).length > 6 && (t.includes(norm(d.titre)) || norm(d.titre).includes(t))) || null;
}

export function autresDramasHtml(nom, role, films) {
  const k = cle(nom, role);
  const etat = (state.autresDramas || {})[k];
  const titre = `<p class="modal-section-h">Ses autres dramas <small class="pf-source">via TMDB</small></p>`;
  if (!etat) { setTimeout(() => chargerAutresDramas(nom, role), 0); return `${titre}<p class="tr-note">Recherche de ses autres dramas…</p>`; }
  if (etat.etat === "cle") return `${titre}<button type="button" class="ghost-btn pf-autres-cle" data-autres-cle="${esc(k)}">🔎 Retrouver ses autres dramas</button>`;
  if (etat.etat === "chargement") return `${titre}<p class="tr-note">Recherche de ses autres dramas…</p>`;
  if (etat.etat === "erreur") return `${titre}<p class="tr-note">TMDB ne répond pas. <button type="button" class="text-btn" data-autres-reessayer="${esc(k)}">Réessayer</button></p>`;
  const dejaIci = new Set((films || []).map((f) => f.d.id));
  const autres = etat.liste.filter((x) => { const d = duCatalogue(x.titre, x); return !(d && dejaIci.has(d.id)); });
  if (!autres.length) return `${titre}<p class="tr-note">Tous ses dramas coréens connus sont déjà là.</p>`;
  return `${titre}<div class="pf-grille pf-autres">${autres.map((x) => {
    const d = duCatalogue(x.titre, x);
    const statut = d ? monStatutDrama(d) : { cle: "" };
    const ouvrir = d ? `data-drama-titre="${esc(d.titre)}"` : "";
    const actions = statut.cle === "vu" ? `<span class="pf-autre-etat">✓ Vu${statut.note ? ` · ${esc(statut.note)}` : ""}</span>`
      : statut.cle === "encours" ? `<span class="pf-autre-etat">${esc(statut.libelle)}</span>`
      : `<span class="pf-autre-actions">
          ${statut.cle === "avoir" ? `<span class="pf-autre-etat">📌 À voir</span>` : `<button type="button" class="pf-autre-btn" data-autre-ajout="avoir" data-tv="${x.tvId}" data-k="${esc(k)}">+ À voir</button>`}
          <button type="button" class="pf-autre-btn" data-autre-ajout="vu" data-tv="${x.tvId}" data-k="${esc(k)}">✓ Vu</button>
        </span>`;
    return `<div class="pf-drama pf-autre ${statut.cle ? `st-${statut.cle}` : ""}">
      <${d ? "button type=\"button\"" : "span"} class="pf-rouleau" ${ouvrir}>
        ${x.affiche || d?.poster_url ? `<img src="${esc(d?.poster_url || x.affiche)}" alt="" loading="lazy">` : `<span class="pf-sans-affiche"></span>`}
      </${d ? "button" : "span"}>
      <b>${esc(x.titre)}</b>
      <small>${[x.annee, x.personnage].filter(Boolean).map(esc).join(" · ")}</small>
      ${actions}
    </div>`;
  }).join("")}</div>`;
}

// Crée le drama dans le catalogue s'il n'y est pas, et le relie à la fiche de la personne.
async function dramaDuCatalogue(tvId, nom, role, ordre) {
  const k = cle(nom, role);
  const x = ((state.autresDramas || {})[k]?.liste || []).find((y) => y.tvId === tvId);
  let d = x ? duCatalogue(x.titre, x) : null;
  if (!d) {
    const details = await chargerDetailsTmdb(tvId);
    if (!details || !details.titre) throw new Error("Détails TMDB introuvables");
    d = duCatalogue(details.titre);
    if (!d) {
      const { data, error } = await sb.from("dramas").insert([{
        titre: details.titre, titre_kr: details.titre_kr || null, annee: details.annee || null,
        episodes: details.episodes || null, poster_url: details.poster_url || null,
      }]).select().single();
      if (error) throw error;
      try { await synchroniserCastingDrama(data.id, castingSelectionDepuisTexteTmdb(details)); } catch (e) { console.warn("Casting", e); }
      d = data;
    }
  }
  // Relie le drama à cette personne s'il ne l'est pas encore.
  const p = personne(nom, role);
  if (p) {
    const { data: liens } = await sb.from("drama_personnes").select("id").eq("drama_id", d.id).eq("personne_id", p.id);
    if (!liens || !liens.length) {
      await sb.from("drama_personnes").insert([{ drama_id: d.id, personne_id: p.id, role, ordre: ordre ?? 9, principal: false }]);
    }
  }
  await rechargerApresCorrectionPersonne();
  return (state.entries || []).find((e) => e.id === d.id) || d;
}

export function attachAutresDramasListeners() {
  document.querySelectorAll("[data-autres-cle]").forEach((b) => b.addEventListener("click", () => {
    if (!demanderCleTmdbSiAbsente()) return;
    const [role, ...n] = b.dataset.autresCle.split("|");
    delete state.autresDramas[b.dataset.autresCle];
    chargerAutresDramas(n.join("|"), role);
  }));
  document.querySelectorAll("[data-autres-reessayer]").forEach((b) => b.addEventListener("click", () => {
    const [role, ...n] = b.dataset.autresReessayer.split("|");
    delete state.autresDramas[b.dataset.autresReessayer];
    chargerAutresDramas(n.join("|"), role);
  }));
  document.querySelectorAll("[data-autre-ajout]").forEach((b) => b.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (!isLoggedIn()) { showToast("Connecte-toi pour ajouter un drama."); return; }
    if (b.disabled) return;
    b.disabled = true; const avant = b.textContent; b.textContent = "…";
    const [role, ...n] = b.dataset.k.split("|");
    try {
      const d = await dramaDuCatalogue(Number(b.dataset.tv), n.join("|"), role);
      if (b.dataset.autreAjout === "avoir") await ajouterAVoirDepuisCatalogue(d.id);
      else { setState({ personModal: null, modalStack: [] }); await markAsWatched(d, { noter: true }); }
    } catch (err) {
      console.error(err);
      showToast("Ajout impossible : vérifie ta connexion, puis réessaie.");
      b.disabled = false; b.textContent = avant;
    }
  }));
}
