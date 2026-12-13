// Fusionner deux fiches d'un même drama (ex. « Life Gives You Tangerines » et
// « When Life Gives You Tangerines »). On choisit le doublon, puis le titre à garder :
// visionnages, notes, avis, casting et discussions passent sur la fiche gardée.
import { state, setState, esc, showToast, sb, loadData } from './main.js';

const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9가-힣]+/g, " ").trim();
const mots = (t) => new Set(norm(t).split(" ").filter((m) => m.length > 2 && !["the", "les", "une", "you", "and"].includes(m)));

// Les fiches qui ressemblent le plus à celle-ci : titres proches, même année de préférence.
function candidats(d, q) {
  const base = mots(d.titre);
  const requete = norm(q);
  return (state.entries || [])
    .filter((x) => x.id !== d.id)
    .map((x) => {
      const m = mots(x.titre);
      const communs = [...base].filter((w) => m.has(w)).length;
      let score = communs / Math.max(1, Math.min(base.size, m.size));
      if (norm(x.titre).includes(norm(d.titre)) || norm(d.titre).includes(norm(x.titre))) score += 1;
      if (d.annee && x.annee && Number(d.annee) === Number(x.annee)) score += .5;
      if (requete) score = norm(`${x.titre} ${x.titre_kr || ""}`).includes(requete) ? score + 2 : -1;
      return { x, score };
    })
    .filter((c) => c.score >= (requete ? 0 : .6))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((c) => c.x);
}

export function ouvrirFusionDrama(dramaId) {
  setState({ fusionDrama: { id: dramaId, q: "", choisi: null, garder: dramaId, enCours: false } });
}

function mini(x) {
  return `${x.poster_url ? `<img src="${esc(x.poster_url)}" alt="" class="fd-aff">` : `<span class="fd-aff vide"></span>`}
    <span class="fd-txt"><b>${esc(x.titre)}</b><small>${[x.annee, x.titre_kr].filter(Boolean).map(esc).join(" · ")}</small></span>`;
}

export function renderFusionDrama() {
  const f = state.fusionDrama;
  if (!f) return "";
  const d = (state.entries || []).find((x) => x.id === f.id);
  if (!d) return "";
  const autre = f.choisi ? (state.entries || []).find((x) => x.id === f.choisi) : null;
  const liste = candidats(d, f.q);
  return `<div class="modal-overlay" id="fusionDramaOverlay">
    <div class="modal-sheet fd-sheet">
      <div class="modal-handle"></div>
      <div class="modal-header"><div style="flex:1"><h3>Fusionner un doublon</h3></div><button class="icon-btn" id="fusionDramaFermer" aria-label="Fermer">✕</button></div>
      <div class="modal-body">
        ${!autre ? `
          <p class="tr-note">Quelle autre fiche est le même drama que <b>${esc(d.titre)}</b> ?</p>
          <input id="fusionDramaQ" value="${esc(f.q)}" placeholder="Chercher une autre fiche…" class="fd-q">
          <div class="fd-liste">${liste.length ? liste.map((x) => `<button type="button" class="fd-ligne" data-fusion-choisir="${esc(x.id)}">${mini(x)}<span class="fd-fleche">›</span></button>`).join("") : `<p class="tr-note">Aucune fiche proche. Cherche-la par son titre.</p>`}</div>
        ` : `
          <p class="tr-note">Quel titre garder ? L'autre fiche disparaît : tout ce qu'elle contient (vus, notes, avis, casting, discussions) passe sur celle que tu gardes.</p>
          <div class="fd-choix">
            ${[d, autre].map((x) => `<button type="button" class="fd-ligne ${f.garder === x.id ? "on" : ""}" data-fusion-garder="${esc(x.id)}">${mini(x)}<span class="fd-radio">${f.garder === x.id ? "●" : "○"}</span></button>`).join("")}
          </div>
          <div class="sheet-footer" style="padding:14px 0 0;border-top:none">
            <button class="ghost-btn" id="fusionDramaRetour">‹ Autre fiche</button>
            <button class="primary-btn" id="fusionDramaOk">${f.enCours ? "Fusion…" : "Fusionner"}</button>
          </div>`}
      </div>
    </div>
  </div>`;
}

export function attachFusionDramaListeners() {
  const f = state.fusionDrama;
  if (!f) return;
  const fermer = () => setState({ fusionDrama: null });
  document.getElementById("fusionDramaFermer")?.addEventListener("click", fermer);
  document.getElementById("fusionDramaOverlay")?.addEventListener("click", (e) => { if (e.target.id === "fusionDramaOverlay") fermer(); });
  const q = document.getElementById("fusionDramaQ");
  q?.addEventListener("input", () => {
    const pos = q.selectionStart;
    setState({ fusionDrama: { ...state.fusionDrama, q: q.value } });
    const n = document.getElementById("fusionDramaQ"); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
  });
  document.querySelectorAll("[data-fusion-choisir]").forEach((b) => b.addEventListener("click", () => setState({ fusionDrama: { ...f, choisi: b.dataset.fusionChoisir } })));
  document.querySelectorAll("[data-fusion-garder]").forEach((b) => b.addEventListener("click", () => setState({ fusionDrama: { ...f, garder: b.dataset.fusionGarder } })));
  document.getElementById("fusionDramaRetour")?.addEventListener("click", () => setState({ fusionDrama: { ...f, choisi: null, garder: f.id } }));
  document.getElementById("fusionDramaOk")?.addEventListener("click", async () => {
    if (f.enCours || !f.choisi) return;
    const cible = f.garder;
    const source = cible === f.id ? f.choisi : f.id;
    setState({ fusionDrama: { ...f, enCours: true } });
    const { error } = await sb.rpc("kdrama_fusionner_dramas", { source, cible });
    if (error) {
      console.error(error);
      showToast(String(error.message || "").includes("administrateurs") ? "La fusion est réservée aux administratrices." : "La fusion n'a pas pu se faire. Réessaie dans un instant.");
      setState({ fusionDrama: { ...f, enCours: false } });
      return;
    }
    await loadData();
    const garde = (state.entries || []).find((x) => x.id === cible);
    setState({ fusionDrama: null, dramaModal: garde ? garde.titre : null, modalStack: [] });
    showToast("Fiches fusionnées : tout est rassemblé sur une seule.");
  });
}
