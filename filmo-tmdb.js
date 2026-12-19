// Fiche d'une personne : « Ses autres dramas », retrouvés sur TMDB.
// On cherche la personne sur TMDB (son identifiant est gardé dans « personnes »),
// on liste ses séries coréennes, et on peut en ajouter une à sa liste ou à ses vus
// en un geste : le drama est créé dans le catalogue et relié à sa fiche.
import { state, setState, esc, isLoggedIn, showToast, sb, render } from './main.js';
import { getTmdbApiKey, demanderCleTmdbSiAbsente, chargerDetailsTmdb, chargerDetailsFilmTmdb, synchroniserCastingDrama, castingSelectionDepuisTexteTmdb, ajouterAVoirDepuisCatalogue, markAsWatched, rechargerApresCorrectionPersonne } from './catalogue.js';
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
export async function idTmdb(nom, role) {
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
    // Séries et films en une fois ; on ne garde que les productions coréennes.
    const credits = await tmdb(`/person/${id}/combined_credits`, { language: "en-US" });
    const jeu = role === "acteur" || role === "actrice";
    const brut = jeu
      ? (credits.cast || []).filter((c) => !/\b(self|himself|herself|host|narrator|cameo)\b/i.test(c.character || ""))
      : (credits.crew || []).filter((c) => (ROLES_EQUIPE[role] || []).includes(c.job));
    const vus = new Set();
    const liste = brut
      .filter((c) => c.media_type === "tv" ? (c.origin_country || []).includes("KR") : c.media_type === "movie" && c.original_language === "ko" && !c.video)
      .filter((c) => !(c.genre_ids || []).some((g) => GENRES_EXCLUS.has(g) || (c.media_type === "movie" && g === 99)))
      .filter((c) => { const k = `${c.media_type}${c.id}`; return vus.has(k) ? false : vus.add(k); })
      .map((c) => {
        const film = c.media_type === "movie";
        const date = film ? c.release_date : c.first_air_date;
        return {
          tvId: c.id, type: film ? "film" : "serie", titre: film ? c.title : c.name, titreOriginal: (film ? c.original_title : c.original_name) || "",
          annee: date ? Number(date.slice(0, 4)) : null, affiche: c.poster_path ? `${IMG}${c.poster_path}` : null,
          personnage: jeu ? c.character || "" : c.job, episodes: c.episode_count || null, popularite: c.popularity || 0,
          // Rôle principal : parmi les premiers crédités d'un film, ou présent dans au moins 6 épisodes d'une série.
          bientot: !date || date > new Date().toISOString().slice(0, 10),
          principal: !jeu || !date || date > new Date().toISOString().slice(0, 10) || (film ? (c.order ?? 99) <= 4 : (c.episode_count || 0) >= 6),
        };
      })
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
export function duCatalogue(titre, x = null) {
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
async function dramaDuCatalogue(tvId, nom, role, ordre, typeTmdb = null) {
  const k = cle(nom, role);
  const x = ((state.autresDramas || {})[k]?.liste || []).find((y) => y.tvId === tvId && (!typeTmdb || y.type === typeTmdb));
  let d = x ? duCatalogue(x.titre, x) : null;
  if (!d) {
    const details = x && x.type === "film" ? await chargerDetailsFilmTmdb(tvId) : await chargerDetailsTmdb(tvId);
    if (!details || !details.titre) throw new Error("Détails TMDB introuvables");
    d = duCatalogue(details.titre);
    if (!d) {
      const { data, error } = await sb.from("dramas").insert([{
        titre: details.titre, titre_kr: details.titre_kr || null, annee: details.annee || null,
        episodes: details.episodes || null, poster_url: details.poster_url || null,
        type: details.type === "film" ? "film" : "serie", duree: details.duree || null, synopsis: details.synopsis || null,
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

// Crée (si besoin) un film du catalogue à partir de TMDB et le relie aux personnes données.
export async function importerFilmTmdb(movieId, titre, titreOriginal, annee, liens = []) {
  let d = duCatalogue(titre, { titreOriginal, annee });
  if (!d) {
    const details = await chargerDetailsFilmTmdb(movieId);
    if (!details || !details.titre) throw new Error("Détails TMDB introuvables");
    d = duCatalogue(details.titre, { titreOriginal: details.titre_kr, annee: details.annee });
    if (!d) {
      const { data, error } = await sb.from("dramas").insert([{
        titre: details.titre, titre_kr: details.titre_kr || null, annee: details.annee || null, poster_url: details.poster_url || null,
        type: "film", duree: details.duree || null, synopsis: details.synopsis || null,
      }]).select().single();
      if (error) throw error;
      try { await synchroniserCastingDrama(data.id, castingSelectionDepuisTexteTmdb(details)); } catch (e) { console.warn("Casting", e); }
      d = data;
    }
  }
  for (const { nom, role } of liens) {
    const p = personne(nom, role);
    if (!p) continue;
    const { data: l } = await sb.from("drama_personnes").select("id").eq("drama_id", d.id).eq("personne_id", p.id);
    if (!l || !l.length) await sb.from("drama_personnes").insert([{ drama_id: d.id, personne_id: p.id, role, ordre: 9, principal: true }]);
  }
  return d;
}

export function attachAutresDramasListeners() {
  document.querySelectorAll("[data-pf-seconds]").forEach((b) => b.addEventListener("click", () => setState({ pfSeconds: [...(state.pfSeconds || []), b.dataset.pfSeconds] })));
  document.querySelectorAll("[data-pf-tout]").forEach((b) => b.addEventListener("click", () => setState({ pfTout: state.pfTout === b.dataset.pfTout ? null : b.dataset.pfTout })));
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
      const d = await dramaDuCatalogue(Number(b.dataset.tv), n.join("|"), role, undefined, b.dataset.type || null);
      if (b.dataset.autreAjout === "avoir") await ajouterAVoirDepuisCatalogue(d.id);
      else { setState({ personModal: null, modalStack: [] }); await markAsWatched(d, { noter: true }); }
    } catch (err) {
      console.error(err);
      showToast("Ajout impossible : vérifie ta connexion, puis réessaie.");
      b.disabled = false; b.textContent = avant;
    }
  }));
}


// ---------- Fiche personne : 2 sections (Tu l'as vu dans / À découvrir), chacune en rangées Séries et Films ----------
// Chaque rangée défile de côté : la fiche garde la même hauteur, qu'il y ait 5 ou 80 titres.
const MAX_RANGEE = 12;
// Tes valeurs sûres, toutes catégories : les personnes que tu as vues au moins 2 fois et notées 8,5 ou plus en moyenne.
function mesValeursSures() {
  const acc = new Map();
  (state.mesEntries || []).forEach((e) => {
    const n = Number(e.note);
    if (!e.note || Number.isNaN(n)) return;
    (e.personnes_liees || []).forEach((l) => { const c = acc.get(l.nom) || { s: 0, n: 0 }; c.s += n; c.n++; acc.set(l.nom, c); });
  });
  return new Set([...acc].filter(([, c]) => c.n >= 2 && c.s / c.n >= 8.5).map(([nom]) => nom));
}
// Ce qu'en pensent tes amies : la première qui l'a noté, et combien d'autres.
function pastilleAmies(d) {
  if (!d) return "";
  const suivis = new Set((state.abonnements || []).filter((a) => a.follower_id === state.session?.user?.id).map((a) => a.followed_id));
  const notes = (state.notesMembres || []).filter((n) => n.drama_id === d.id && suivis.has(n.user_id) && n.note !== null && n.note !== undefined && n.note !== "");
  if (!notes.length) return "";
  const pseudo = (state.membres || []).find((m) => m.id === notes[0].user_id)?.pseudo || "Une amie";
  return `<span class="pr-amies">${esc(pseudo)} · ${esc(String(notes[0].note).replace(/\.0$/, ""))}${notes.length > 1 ? ` <i>+${notes.length - 1}</i>` : ""}</span>`;
}

function carteTitre({ d, x, statut, k, avec, bientot }) {
  const titre = d ? d.titre : x.titre;
  const affiche = d?.poster_url || x?.affiche;
  const annee = d?.annee || x?.annee;
  const detail = x?.personnage && !/^\s*$/.test(x.personnage) ? x.personnage : (d && d.type === "film" && d.duree ? `${Math.floor(d.duree / 60)} h ${String(d.duree % 60).padStart(2, "0")}` : "");
  const sceau = statut?.cle === "vu" ? `<span class="pr-sceau">${statut.note ? esc(String(statut.note).replace(/\.0$/, "")) : "✓"}</span>`
    : statut?.cle === "encours" ? `<span class="pr-badge encours">${esc(statut.libelle)}</span>`
    : statut?.cle === "avoir" ? `<span class="pr-badge">📌 À voir</span>`
    : bientot ? `<span class="pr-badge bientot">Bientôt${annee && annee > new Date().getFullYear() - 0 ? ` · ${esc(annee)}` : ""}</span>` : "";
  const ajout = !statut?.cle && x ? `<button type="button" class="pr-ajout" data-autre-ajout="avoir" data-tv="${x.tvId}" data-type="${x.type}" data-k="${esc(k)}" aria-label="Ajouter ${esc(titre)} à voir">+</button>` : "";
  return `<div class="pr-carte">
    <${d ? `button type="button" data-drama-titre="${esc(d.titre)}"` : "span"} class="pr-aff">${affiche ? `<img src="${esc(affiche)}" alt="" loading="lazy">` : `<span class="pr-vide"></span>`}${sceau}</${d ? "button" : "span"}>${ajout}
    <b>${esc(titre)}</b><small>${[annee, detail].filter(Boolean).map(esc).join(" · ")}</small>
    ${pastilleAmies(d)}${avec ? `<span class="pr-avec">avec ${esc(avec)} ★</span>` : ""}
  </div>`;
}
function rangee(id, libelle, items, k) {
  if (!items.length) return "";
  const tout = state.pfTout === id;
  // Seconds rôles regroupés au bout de la rangée, dépliables d'un geste.
  const seconds = items.filter((it) => it.principal === false);
  const avecSeconds = (state.pfSeconds || []).includes(id);
  const montres = seconds.length && !avecSeconds && !tout ? items.filter((it) => it.principal !== false) : items;
  const visibles = tout ? montres : montres.slice(0, MAX_RANGEE);
  const carteSeconds = seconds.length && !avecSeconds && !tout ? `<button type="button" class="pr-seconds" data-pf-seconds="${esc(id)}"><b>+ ${seconds.length}</b><span>second${seconds.length > 1 ? "s" : ""} rôle${seconds.length > 1 ? "s" : ""}</span></button>` : "";
  return `<div class="pr-rangee">
    <div class="pr-rangee-t"><b>${libelle}</b><span>${items.length}</span>${items.length > MAX_RANGEE || tout ? `<button type="button" class="pr-tout" data-pf-tout="${esc(id)}">${tout ? "Réduire" : `Tout voir (${items.length}) ›`}</button>` : ""}</div>
    <div class="${tout ? "pr-grille" : "pr-ruban"}">${visibles.map((it) => carteTitre({ ...it, k })).join("")}${carteSeconds}</div>
  </div>`;
}
export function rangeesPersonneHtml(nom, role, films) {
  const k = cle(nom, role);
  const etat = (state.autresDramas || {})[k];
  if (!etat) setTimeout(() => chargerAutresDramas(nom, role), 0);
  const estFilm = (d) => d && d.type === "film";
  const valeurs = mesValeursSures();
  const anneeCourante = new Date().getFullYear();
  const avecQui = (d) => d ? ((d.personnes_liees || []).find((l) => l.nom !== nom && valeurs.has(l.nom)) || {}).nom || "" : "";
  const vus = films.filter((f) => f.statut.cle === "vu" || f.statut.cle === "encours").map((f) => ({ d: f.d, statut: f.statut, principal: f.principal }));
  const dansCatalogue = new Set(films.map((f) => f.d.id));
  const aDecouvrir = films.filter((f) => !(f.statut.cle === "vu" || f.statut.cle === "encours")).map((f) => ({ d: f.d, statut: f.statut, principal: f.principal, avec: avecQui(f.d), bientot: Number(f.d.annee) > anneeCourante }));
  ((etat && etat.liste) || []).forEach((x) => {
    const d = duCatalogue(x.titre, x);
    if (d && dansCatalogue.has(d.id)) return;
    if (d) { const st = monStatutDrama(d); if (st.cle === "vu" || st.cle === "encours") vus.push({ d, statut: st, principal: x.principal }); else aDecouvrir.push({ d, statut: st, x, principal: x.principal, avec: avecQui(d), bientot: x.bientot }); dansCatalogue.add(d.id); return; }
    const dansListe = (state.aVoir || []).some((a) => norm(a.titre) === norm(x.titre));
    aDecouvrir.push({ x: { ...x }, statut: dansListe ? { cle: "avoir" } : { cle: "" }, d: null, typeTmdb: x.type, principal: x.principal, bientot: x.bientot });
  });
  const typeDe = (it) => (it.d ? (estFilm(it.d) ? "film" : "serie") : it.x.type);
  // À découvrir : bientôt d'abord, puis ce qui est dans ta liste, puis le plus récent.
  const tri = (a, b) => (b.bientot ? 1 : 0) - (a.bientot ? 1 : 0) || (a.statut.cle === "avoir" ? 0 : 1) - (b.statut.cle === "avoir" ? 0 : 1) || ((b.d?.annee || b.x?.annee || 0) - (a.d?.annee || a.x?.annee || 0));
  // Tu l'as vu dans : tes mieux notés d'abord.
  const triVus = (a, b) => (Number(b.statut.note) || 0) - (Number(a.statut.note) || 0) || ((b.d?.annee || 0) - (a.d?.annee || 0));
  const vusS = vus.filter((it) => typeDe(it) === "serie").sort(triVus), vusF = vus.filter((it) => typeDe(it) === "film").sort(triVus);
  const decS = aDecouvrir.filter((it) => typeDe(it) === "serie").sort(tri), decF = aDecouvrir.filter((it) => typeDe(it) === "film").sort(tri);
  const charge = !etat || etat.etat === "chargement";
  const cleManquante = etat && etat.etat === "cle";
  return `<section class="pr-section">
      <p class="modal-section-h">Tu l'as vu dans</p>
      ${vusS.length || vusF.length ? rangee(`${k}|vu|s`, "Séries", vusS, k) + rangee(`${k}|vu|f`, "Films", vusF, k) : `<p class="tr-note">Pas encore vu dans ton carnet.</p>`}
    </section>
    <section class="pr-section">
      <p class="modal-section-h">À découvrir ${charge ? `<small class="pf-source">recherche sur TMDB…</small>` : `<small class="pf-source">via TMDB</small>`}</p>
      ${rangee(`${k}|dec|s`, "Séries", decS, k)}${rangee(`${k}|dec|f`, "Films", decF, k)}
      ${cleManquante ? `<button type="button" class="ghost-btn pf-autres-cle" data-autres-cle="${esc(k)}">🔎 Retrouver tous ses titres</button>` : ""}
      ${!charge && !cleManquante && !decS.length && !decF.length ? `<p class="tr-note">Tu as vu tout ce qu'on connaît de cette personne.</p>` : ""}
    </section>`;
}
