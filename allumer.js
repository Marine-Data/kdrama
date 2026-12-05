// « Allume ton récap » : pour les membres qui n'ont encore aucun drama vu dans l'année.
// Au lieu d'ajouter les dramas un par un, on touche les affiches de ceux qu'on a vus, on donne un ressenti
// en un geste, et les lanternes s'allument à mesure que le récap se débloque. Puis on ouvre le récap.
import { state, setState, esc, sb, currentUserId, showToast, loadData } from './main.js';
import { anneeDuBilan } from './bilan.js';

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const RESSENTIS = [
  { note: 10, ico: "💖", nom: "Coup de cœur" },
  { note: 8, ico: "😊", nom: "Aimé" },
  { note: 5, ico: "😐", nom: "Bof" },
  { note: 3, ico: "👎", nom: "Pas pour moi" },
];
// Ce que chaque palier débloque dans le récap.
const PALIERS = [
  { n: 1, titre: "Ton drama de l'année", ico: "🏆" },
  { n: 3, titre: "Ton top 3", ico: "🥇" },
  { n: 5, titre: "Tes visages et tes plumes", ico: "✨" },
];

export function ouvrirAllumer() {
  setState({ allumer: { q: "", choix: {}, envoi: false } });
}

function candidats(q) {
  const deja = new Set((state.mesEntries || []).map((e) => e.id));
  const liste = (state.entries || []).filter((d) => !deja.has(d.id) && !d.est_emission);
  const t = q.trim().toLowerCase();
  if (t.length >= 2) return liste.filter((d) => [d.titre, d.titre_fr, d.titre_kr].some((x) => String(x || "").toLowerCase().includes(t))).slice(0, 30);
  // Sans recherche : les plus récents d'abord, puis les mieux notés par la communauté, avec affiche.
  return liste.filter((d) => d.poster_url)
    .sort((a, b) => (Number(b.annee) || 0) - (Number(a.annee) || 0) || (Number(b.note) || 0) - (Number(a.note) || 0))
    .slice(0, 24);
}

export function renderAllumer() {
  const a = state.allumer;
  if (!a) return "";
  const annee = anneeDuBilan() || new Date().getFullYear();
  const n = Object.keys(a.choix).length;
  const prochain = PALIERS.find((p) => n < p.n);
  const liste = candidats(a.q);
  const choisis = Object.keys(a.choix).map((id) => (state.entries || []).find((d) => String(d.id) === id)).filter(Boolean);
  // Les dramas choisis qui ne sont plus dans la liste (après une recherche) restent visibles en tête ; les autres gardent leur place.
  const ids = new Set(liste.map((d) => String(d.id)));
  const affiches = [...choisis.filter((d) => !ids.has(String(d.id))), ...liste];
  return `<div class="modal-overlay al-overlay" id="alOverlay">
    <div class="modal-sheet al-sheet" role="dialog" aria-label="Allume ton récap ${annee}">
      <button class="al-fermer" type="button" data-al-fermer aria-label="Fermer">✕</button>
      <header class="al-tete">
        <div class="al-lanternes" aria-hidden="true">${PALIERS.map((p) => `<span class="al-lanterne${n >= p.n ? " allumee" : ""}"><i></i></span>`).join("")}</div>
        <p class="al-annee">Récap ${annee}</p>
        <h3 class="al-titre">Allume ton année<br>en k-dramas</h3>
        <p class="al-sous">${n === 0 ? "Touche les affiches des dramas que tu as vus cette année." : prochain ? `Encore ${prochain.n - n} pour débloquer <b>${prochain.titre.toLowerCase()}</b>` : "Ton récap est complet. Prête pour le grand écran ?"}</p>
        <div class="al-paliers">${PALIERS.map((p) => `<span class="al-palier${n >= p.n ? " ok" : ""}"><b>${n >= p.n ? p.ico : "🔒"}</b>${p.titre}</span>`).join("")}</div>
      </header>
      <div class="al-recherche"><span aria-hidden="true">🔍</span><input id="alRecherche" type="search" placeholder="Un drama qui n'est pas là ? Cherche-le" value="${esc(a.q)}" autocomplete="off"></div>
      <div class="al-grille">${affiches.length ? affiches.map((d) => {
        const note = a.choix[String(d.id)];
        const choisi = note !== undefined;
        return `<div class="al-carte${choisi ? " choisie" : ""}">
          <button type="button" class="al-affiche" data-al-basculer="${esc(d.id)}" aria-pressed="${choisi}" aria-label="${esc(d.titre)}${choisi ? ", vu" : ""}">
            ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" loading="lazy">` : `<span class="al-sans">${esc(d.titre)}</span>`}
            <span class="al-coche" aria-hidden="true">✓</span>
          </button>
          <span class="al-nom">${esc(d.titre)}</span>
          ${choisi ? `<span class="al-ressentis" role="radiogroup" aria-label="Ton ressenti sur ${esc(d.titre)}">${RESSENTIS.map((r) => `<button type="button" role="radio" aria-checked="${note === r.note}" class="${note === r.note ? "actif" : ""}" data-al-note="${esc(d.id)}" data-note="${r.note}" title="${r.nom}">${r.ico}</button>`).join("")}</span>` : ""}
        </div>`;
      }).join("") : `<p class="al-vide">Aucun drama trouvé. <button type="button" class="text-btn" data-al-formulaire>Ajoute-le avec le formulaire complet</button></p>`}</div>
      <footer class="al-pied">
        <button type="button" class="al-go" data-al-valider ${n === 0 || a.envoi ? "disabled" : ""}>${a.envoi ? "Allumage…" : n === 0 ? "Choisis au moins un drama" : `Allumer mon récap · ${n} drama${n > 1 ? "s" : ""}`}</button>
      </footer>
    </div>
  </div>`;
}

async function valider() {
  const a = state.allumer;
  const ids = Object.keys(a.choix);
  if (!ids.length || a.envoi) return;
  setState({ allumer: { ...a, envoi: true } });
  try {
    const lignes = ids.map((id) => ({ user_id: currentUserId(), drama_id: id, note: a.choix[id], chef_doeuvre: a.choix[id] === 10, date_visionnage: aujourdhui(), humeurs: [] }));
    const { error } = await sb.from("mes_visionnages").upsert(lignes, { onConflict: "user_id,drama_id" });
    if (error) throw error;
    await loadData();
    const annee = anneeDuBilan();
    setState({ allumer: null, activeTab: "liste", ...(annee ? { bilan: { annee, i: 0 } } : {}) });
    if (!annee) showToast(`${ids.length} drama${ids.length > 1 ? "s" : ""} ajouté${ids.length > 1 ? "s" : ""} ✓`);
  } catch (e) {
    console.error(e);
    setState({ allumer: { ...state.allumer, envoi: false } });
    showToast("Ajout impossible : vérifie ta connexion, puis réessaie.");
  }
}

// Met à jour sans perdre l'endroit où l'on en est dans la grille.
function maj(allumer) {
  const feuille = document.querySelector(".al-sheet"), haut = feuille ? feuille.scrollTop : 0;
  setState({ allumer });
  const nouvelle = document.querySelector(".al-sheet");
  if (nouvelle) nouvelle.scrollTop = haut;
}
let installe = false;
export function installerAllumer() {
  if (installe) return; installe = true;
  document.addEventListener("click", (e) => {
    const a = state.allumer;
    if (!a) return;
    if (e.target.id === "alOverlay" || e.target.closest("[data-al-fermer]")) { setState({ allumer: null }); return; }
    const bascule = e.target.closest("[data-al-basculer]");
    if (bascule) {
      const id = bascule.dataset.alBasculer, choix = { ...a.choix };
      if (id in choix) delete choix[id]; else choix[id] = 8;
      maj({ ...a, choix }); return;
    }
    const n = e.target.closest("[data-al-note]");
    if (n) { maj({ ...a, choix: { ...a.choix, [n.dataset.alNote]: Number(n.dataset.note) } }); return; }
    if (e.target.closest("[data-al-valider]")) { valider(); return; }
    if (e.target.closest("[data-al-formulaire]")) { setState({ allumer: null }); setTimeout(() => document.getElementById("openNewBtn")?.click(), 50); }
  });
  let minuteur = null;
  document.addEventListener("input", (e) => {
    if (e.target.id !== "alRecherche" || !state.allumer) return;
    state.allumer.q = e.target.value;
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      setState({ allumer: { ...state.allumer } });
      const champ = document.getElementById("alRecherche");
      if (champ) { champ.focus(); champ.setSelectionRange(champ.value.length, champ.value.length); }
    }, 220);
  });
}
