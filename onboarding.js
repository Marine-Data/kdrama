import { marquerNouveautesVues } from './nouveautes.js';
// Accueil en trois écrans, affiché une seule fois à la première visite.
// Maquette validée : branche de prunier (écran 1), nœud maedeup en séparateur (écran 2).
import { render } from "./main.js";

const CLE_VU = "kdrama_accueil_vu";
let etape = 0;

export function accueilDejaVu() {
  try { return localStorage.getItem(CLE_VU) === "1"; } catch (e) { return false; }
}

function marquerVu() {
  try { localStorage.setItem(CLE_VU, "1"); } catch (e) { /* ignoré : l'accueil réapparaîtra */ }
}

function terminer() {
  marquerVu();
  marquerNouveautesVues(); // une nouvelle venue n'a pas besoin du « Quoi de neuf »
  etape = 0;
  render();
}

const POINTS = `
  <li><strong>Accueil</strong><span>Tes dramas en cours et ce qui sort cette semaine</span></li>
  <li><strong>Carnet</strong><span>Tes dramas vus, à voir, tes tendances et tes avis</span></li>
  <li><strong>Communauté</strong><span>Suis tes amies et leurs avis</span></li>
  <li><strong>Jeux et classements</strong><span>Quiz, tierlists, OST</span></li>`;

const ECRANS = [
  () => `
    <img class="onb-branche" src="./images/branche-oiseau.svg" alt="" aria-hidden="true">
    <h1 class="onb-titre">Bienvenue dans ton carnet</h1>
    <p class="onb-texte">Garde une trace de tous tes k-dramas : ce que tu as vu, ce que tu veux voir, et ce que tu adores.</p>
    <img class="onb-scene" src="./images/balancoire.svg" alt="" aria-hidden="true">
    <div class="onb-actions">
      <button type="button" class="onb-btn" data-onb="suivant">Continuer</button>
      <button type="button" class="onb-passer" data-onb="passer">Passer</button>
    </div>`,
  () => `
    <img class="onb-separateur" src="./images/maedeup.svg" alt="" aria-hidden="true">
    <h1 class="onb-titre">Tout au même endroit</h1>
    <ul class="onb-points">${POINTS}</ul>
    <div class="onb-actions">
      <button type="button" class="onb-btn" data-onb="suivant">Suivant</button>
    </div>`,
  () => `
    <h1 class="onb-titre">Ajoute ton premier drama</h1>
    <p class="onb-texte">Cherche un titre dans le catalogue, ou utilise le sceau + en bas de l'écran pour en ajouter un toi-même.</p>
    <div class="onb-actions">
      <button type="button" class="onb-btn" data-onb="commencer">Commencer</button>
      <button type="button" class="onb-passer" data-onb="passer">Plus tard</button>
    </div>`,
];

export function renderAccueil(root) {
  const indicateurs = ECRANS.map((_, i) =>
    `<span class="onb-point ${i === etape ? "actif" : ""}"></span>`).join("");
  root.innerHTML = `
    <section class="onboarding" aria-label="Bienvenue">
      <div class="onb-indicateurs" aria-hidden="true">${indicateurs}</div>
      ${ECRANS[etape]()}
    </section>`;
  root.querySelectorAll("[data-onb]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.onb;
      if (action === "suivant") { etape = Math.min(etape + 1, ECRANS.length - 1); render(); }
      else terminer();
    });
  });
}

export function etapeAccueil() { return etape; }
