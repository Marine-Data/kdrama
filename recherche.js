// Recherche unique, depuis la loupe de la barre du bas : dramas, actrices et acteurs, amies.
// Les résultats se mettent à jour sans reconstruire l'écran (le champ garde le focus).
import { state, setState, esc, sb, currentUserId, isLoggedIn, FLOWER_MOTIF_SVG } from './main.js';
import { nomAffiche, PRUNIER_SVG } from './casting.js';
import { openProfilPublic } from './social.js';

const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9가-힣]+/g, "");
const ROLES = { acteur: "Acteur", actrice: "Actrice", realisateur: "Réalisation", scenariste: "Scénario" };
let minuteur = null;
let amies = [];
let amiesQ = "";

export function ouvrirRechercheGlobale() {
  amies = []; amiesQ = "";
  setState({ rechercheGlobale: { q: "" } });
  setTimeout(() => document.getElementById("rgInput")?.focus(), 60);
}

function resultatsHtml(q) {
  const t = norm(q);
  if (t.length < 2) return `<p class="tr-note">Un titre, une actrice, un acteur, une amie… au moins deux lettres.</p>`;
  const dramas = (state.entries || []).filter((d) => norm(d.titre).includes(t) || norm(d.titre_kr).includes(t)).slice(0, 6);
  const vus = new Set();
  const personnes = (state.people || []).filter((p) => {
    if (!ROLES[p.role] || !(norm(p.nom).includes(t) || norm(nomAffiche(p.nom)).includes(t))) return false;
    const k = `${p.role}|${p.nom}`;
    if (vus.has(k)) return false;
    vus.add(k); return true;
  }).slice(0, 8);
  const blocs = [];
  if (dramas.length) blocs.push(`<p class="rg-titre">Dramas</p>${dramas.map((d) => `
    <button type="button" class="rg-ligne" data-rg-drama="${esc(d.titre)}">
      ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" class="rg-affiche" loading="lazy">` : `<span class="rg-affiche motif-flower">${FLOWER_MOTIF_SVG}</span>`}
      <span class="rg-texte"><b>${esc(d.titre)}</b><small>${[d.annee, d.episodes ? `${d.episodes} ép.` : null].filter(Boolean).map(esc).join(" · ")}</small></span>
    </button>`).join("")}`);
  if (personnes.length) blocs.push(`<p class="rg-titre">Actrices, acteurs, équipe</p>${personnes.map((p) => `
    <button type="button" class="rg-ligne" data-rg-personne="${esc(p.nom)}" data-rg-role="${esc(p.role)}">
      ${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="" class="rg-visage" loading="lazy">` : `<span class="rg-visage">${PRUNIER_SVG}</span>`}
      <span class="rg-texte"><b>${esc(nomAffiche(p.nom))}</b><small>${ROLES[p.role]}</small></span>
    </button>`).join("")}`);
  if (isLoggedIn()) {
    const liste = amiesQ === q ? amies : [];
    if (liste.length) blocs.push(`<p class="rg-titre">Amies</p>${liste.map((a) => `
      <button type="button" class="rg-ligne" data-rg-amie="${esc(a.id)}">
        ${a.avatar_url ? `<img src="${esc(a.avatar_url)}" alt="" class="rg-visage" loading="lazy">` : `<span class="rg-visage motif-flower">${FLOWER_MOTIF_SVG}</span>`}
        <span class="rg-texte"><b>${esc(a.pseudo)}</b><small>Voir son profil</small></span>
      </button>`).join("")}`);
  }
  return blocs.join("") || `<p class="tr-note">Rien trouvé pour « ${esc(q)} ».</p>`;
}

function majResultats() {
  const zone = document.getElementById("rgResultats");
  if (!zone || !state.rechercheGlobale) return;
  zone.innerHTML = resultatsHtml(state.rechercheGlobale.q);
  brancherResultats();
}

async function chercherAmies(q) {
  if (!isLoggedIn() || norm(q).length < 2) return;
  try {
    const { data } = await sb.from("profils").select("id, pseudo, avatar_url")
      .ilike("pseudo", `%${q.trim()}%`).neq("id", currentUserId()).limit(6);
    if (state.rechercheGlobale && state.rechercheGlobale.q === q) { amies = data || []; amiesQ = q; majResultats(); }
  } catch (e) { /* hors ligne : on garde les résultats locaux */ }
}

export function renderRechercheGlobale() {
  const r = state.rechercheGlobale;
  if (!r) return "";
  return `<div class="modal-overlay" id="rechercheGlobaleOverlay">
    <div class="modal-sheet rg-sheet" id="rechercheGlobaleSheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>Chercher</h3></div>
        <button class="icon-btn" id="rechercheGlobaleClose" aria-label="Fermer">✕</button>
      </div>
      <div class="modal-body">
        <div class="search-box"><span aria-hidden="true">🔍</span>
          <input id="rgInput" type="search" value="${esc(r.q)}" placeholder="Titre, actrice, acteur, amie…" autocomplete="off" aria-label="Chercher">
        </div>
        <div id="rgResultats" class="rg-resultats">${resultatsHtml(r.q)}</div>
      </div>
    </div>
  </div>`;
}

function brancherResultats() {
  document.querySelectorAll("[data-rg-drama]").forEach((b) => b.addEventListener("click", () =>
    setState({ rechercheGlobale: null, dramaModal: b.dataset.rgDrama, personModal: null, modalStack: [] })));
  document.querySelectorAll("[data-rg-personne]").forEach((b) => b.addEventListener("click", () =>
    setState({ rechercheGlobale: null, personModal: { nom: b.dataset.rgPersonne, role: b.dataset.rgRole }, dramaModal: null, modalStack: [] })));
  document.querySelectorAll("[data-rg-amie]").forEach((b) => b.addEventListener("click", () => {
    state.rechercheGlobale = null;
    openProfilPublic(b.dataset.rgAmie);
  }));
}

export function attachRechercheGlobaleListeners() {
  document.getElementById("rechercheGlobaleBtn")?.addEventListener("click", ouvrirRechercheGlobale);
  const overlay = document.getElementById("rechercheGlobaleOverlay");
  if (!overlay) return;
  const fermer = () => setState({ rechercheGlobale: null });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) fermer(); });
  document.getElementById("rechercheGlobaleClose")?.addEventListener("click", fermer);
  document.getElementById("rgInput")?.addEventListener("input", (e) => {
    state.rechercheGlobale.q = e.target.value;
    majResultats();
    clearTimeout(minuteur);
    const q = e.target.value;
    minuteur = setTimeout(() => chercherAmies(q), 350);
  });
  brancherResultats();
}
