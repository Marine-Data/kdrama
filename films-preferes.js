// « Les films de tes acteurs préférés » : on part des acteurs et actrices que tu as le plus
// vus ou le mieux notés, on cherche leurs films coréens sur TMDB, et tu ajoutes ceux qui te tentent.
// Rien n'est ajouté tout seul : seuls les films que tu choisis entrent dans le catalogue et ta liste.
import { state, setState, esc, showToast, isLoggedIn } from './main.js';
import { getTmdbApiKey, demanderCleTmdbSiAbsente, ajouterAVoirDepuisCatalogue, rechargerApresCorrectionPersonne } from './catalogue.js';
import { tmdb } from './casting.js';
import { idTmdb, duCatalogue, importerFilmTmdb } from './filmo-tmdb.js';

const IMG = "https://image.tmdb.org/t/p/w185";
const norm = (t) => String(t || "").trim().toLowerCase();

// Tes préférés : vus au moins 2 fois (le plus souvent d'abord) ou très bien notés, 15 au plus.
export function acteursPreferes() {
  const acc = new Map();
  (state.mesEntries || []).forEach((e) => (e.personnes_liees || []).forEach((l) => {
    if (l.role !== "acteur" && l.role !== "actrice") return;
    const k = `${l.role}|${l.nom}`;
    const c = acc.get(k) || { nom: l.nom, role: l.role, photo: l.photo_url || null, n: 0, s: 0, nn: 0 };
    c.n++; const note = Number(e.note); if (e.note && !Number.isNaN(note)) { c.s += note; c.nn++; }
    acc.set(k, c);
  }));
  return [...acc.values()]
    .map((c) => ({ ...c, moy: c.nn ? c.s / c.nn : 0 }))
    .filter((c) => c.n >= 2 && (c.moy >= 7 || c.n >= 3))
    .sort((a, b) => b.n - a.n || b.moy - a.moy)
    .slice(0, 15);
}

export function ouvrirFilmsPreferes() {
  if (!isLoggedIn()) return;
  const liste = acteursPreferes();
  setState({ filmsPreferes: { etape: "choix", choisis: liste.map((a) => `${a.role}|${a.nom}`), resultats: [], ajoutes: [] } });
}

async function chercher() {
  if (!demanderCleTmdbSiAbsente()) return;
  const f = state.filmsPreferes;
  const acteurs = acteursPreferes().filter((a) => f.choisis.includes(`${a.role}|${a.nom}`));
  setState({ filmsPreferes: { ...f, etape: "recherche", fait: 0, total: acteurs.length } });
  const parFilm = new Map();
  let fait = 0;
  for (const a of acteurs) {
    try {
      const id = await idTmdb(a.nom, a.role);
      if (id) {
        const c = await tmdb(`/person/${id}/movie_credits`, { language: "en-US" });
        (c.cast || [])
          .filter((m) => m.original_language === "ko" && !m.video && !(m.genre_ids || []).includes(99) && (m.order ?? 99) <= 4 && !/\b(self|himself|herself|cameo)\b/i.test(m.character || ""))
          .forEach((m) => {
            const r = parFilm.get(m.id) || { id: m.id, titre: m.title, titreOriginal: m.original_title, annee: m.release_date ? Number(m.release_date.slice(0, 4)) : null, affiche: m.poster_path ? `${IMG}${m.poster_path}` : null, popularite: m.popularity || 0, avec: [] };
            r.avec.push({ nom: a.nom, role: a.role });
            parFilm.set(m.id, r);
          });
      }
    } catch (e) { console.warn("Films de", a.nom, e); }
    fait++;
    setState({ filmsPreferes: { ...state.filmsPreferes, fait } });
  }
  // On écarte ce qui est déjà dans ton carnet (vu ou à voir).
  const dejaVus = new Set((state.mesEntries || []).map((e) => norm(e.titre)));
  const dejaListe = new Set((state.aVoir || []).map((e) => norm(e.titre)));
  const resultats = [...parFilm.values()]
    .filter((r) => { const d = duCatalogue(r.titre, r); const t = norm(d ? d.titre : r.titre); return !dejaVus.has(t) && !dejaListe.has(t); })
    .sort((a, b) => b.avec.length - a.avec.length || b.popularite - a.popularite);
  setState({ filmsPreferes: { ...state.filmsPreferes, etape: "resultats", resultats } });
}

async function ajouter(ids, mode) {
  const f = state.filmsPreferes;
  const choix = f.resultats.filter((r) => ids.includes(r.id));
  setState({ filmsPreferes: { ...f, enCours: ids } });
  let ok = 0;
  for (const r of choix) {
    try {
      const d = await importerFilmTmdb(r.id, r.titre, r.titreOriginal, r.annee, r.avec);
      if (mode === "avoir") await ajouterAVoirDepuisCatalogue(d.id);
      ok++;
      state.filmsPreferes.ajoutes = [...(state.filmsPreferes.ajoutes || []), r.id];
    } catch (e) { console.error("Ajout film", r.titre, e); }
  }
  await rechargerApresCorrectionPersonne();
  setState({ filmsPreferes: { ...state.filmsPreferes, enCours: [] } });
  if (mode === "vu" && choix[0]) {
    const d = duCatalogue(choix[0].titre, choix[0]);
    if (d) setState({ filmsPreferes: null, ajoutRapide: { q: "", choisi: d.id, note: 8, chef: false } });
    return;
  }
  showToast(ok > 1 ? `${ok} films ajoutés à tes films à voir` : ok ? "Film ajouté à tes films à voir" : "Ajout impossible : vérifie ta connexion.");
}

export function renderFilmsPreferes() {
  const f = state.filmsPreferes;
  if (!f) return "";
  let corps = "";
  if (f.etape === "choix") {
    const liste = acteursPreferes();
    corps = liste.length ? `<p class="tr-note">On cherche les films coréens où ils ont un rôle principal. Décoche ceux qui ne t'intéressent pas.</p>
      <div class="fp-acteurs">${liste.map((a) => { const k = `${a.role}|${a.nom}`; const on = f.choisis.includes(k); return `<button type="button" class="fp-acteur ${on ? "on" : ""}" data-fp-acteur="${esc(k)}" aria-pressed="${on}">
        ${a.photo ? `<img src="${esc(a.photo)}" alt="">` : `<span class="fp-init">${esc(a.nom.charAt(0))}</span>`}<span><b>${esc(a.nom)}</b><small>${a.n} vus${a.nn ? ` · ${String(Math.round(a.moy * 10) / 10).replace(".", ",")}` : ""}</small></span><i>${on ? "✓" : ""}</i></button>`; }).join("")}</div>
      <div class="sheet-footer" style="padding:14px 0 0;border-top:none"><button class="primary-btn" id="fpChercher" style="width:100%" ${f.choisis.length ? "" : "disabled"}>Chercher leurs films (${f.choisis.length})</button></div>`
      : `<p class="tr-note">Vois et note au moins deux séries avec un même acteur ou une même actrice : ils apparaîtront ici.</p>`;
  } else if (f.etape === "recherche") {
    corps = `<p class="tr-note">Recherche sur TMDB… ${f.fait || 0} / ${f.total || 0}</p><div class="ac-barre"><span style="width:${f.total ? Math.round(100 * (f.fait || 0) / f.total) : 0}%"></span></div>`;
  } else {
    const restants = f.resultats.filter((r) => !(f.ajoutes || []).includes(r.id));
    corps = f.resultats.length ? `<p class="tr-note">${f.resultats.length > 1 ? `${f.resultats.length} films trouvés` : "1 film trouvé"}, pas encore dans ton carnet.</p>
      ${restants.length > 1 ? `<button class="ghost-btn fp-tout" data-fp-tout>📌 Tout ajouter à mes films à voir (${restants.length})</button>` : ""}
      <div class="fp-films">${f.resultats.map((r) => { const fait = (f.ajoutes || []).includes(r.id); const enCours = (f.enCours || []).includes(r.id); return `<div class="fp-film">
        ${r.affiche ? `<img src="${esc(r.affiche)}" alt="" loading="lazy">` : `<span class="fp-vide"></span>`}
        <div class="fp-film-txt"><b>${esc(r.titre)}</b><small>${[r.annee, `avec ${r.avec.map((a) => a.nom).join(", ")}`].filter(Boolean).map(esc).join(" · ")}</small>
          <span class="fp-actions">${fait ? `<span class="fp-ok">✓ Ajouté</span>` : enCours ? `<span class="fp-ok">…</span>` : `<button class="pf-autre-btn" data-fp-ajout="avoir" data-fp-id="${r.id}">+ À voir</button><button class="pf-autre-btn" data-fp-ajout="vu" data-fp-id="${r.id}">✓ Vu</button>`}</span></div>
      </div>`; }).join("")}</div>`
      : `<p class="tr-note">Aucun nouveau film trouvé : tu as déjà tout dans ton carnet, ou TMDB n'en connaît pas.</p>`;
  }
  return `<div class="modal-overlay" id="fpOverlay"><div class="modal-sheet fp-sheet">
    <div class="modal-handle"></div>
    <div class="modal-header"><div style="flex:1"><h3>Les films de tes préférés</h3></div><button class="icon-btn" id="fpFermer" aria-label="Fermer">✕</button></div>
    <div class="modal-body">${corps}</div></div></div>`;
}

export function attachFilmsPreferesListeners() {
  document.querySelectorAll("[data-films-preferes]").forEach((b) => b.addEventListener("click", ouvrirFilmsPreferes));
  const f = state.filmsPreferes;
  if (!f) return;
  const fermer = () => setState({ filmsPreferes: null });
  document.getElementById("fpFermer")?.addEventListener("click", fermer);
  document.getElementById("fpOverlay")?.addEventListener("click", (e) => { if (e.target.id === "fpOverlay") fermer(); });
  document.querySelectorAll("[data-fp-acteur]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.fpActeur;
    const choisis = f.choisis.includes(k) ? f.choisis.filter((x) => x !== k) : [...f.choisis, k];
    setState({ filmsPreferes: { ...f, choisis } });
  }));
  document.getElementById("fpChercher")?.addEventListener("click", chercher);
  document.querySelectorAll("[data-fp-ajout]").forEach((b) => b.addEventListener("click", () => ajouter([Number(b.dataset.fpId)], b.dataset.fpAjout)));
  document.querySelector("[data-fp-tout]")?.addEventListener("click", () => ajouter(f.resultats.filter((r) => !(f.ajoutes || []).includes(r.id)).map((r) => r.id), "avoir"));
}
