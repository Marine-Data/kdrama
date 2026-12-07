// Bouton / geste « retour » du téléphone.
// L'appli est une seule page : sans aide, « retour » quitte l'appli. Ici, chaque fenêtre ouverte
// (fiche, formulaire, conversation…) et chaque changement d'onglet ajoute une étape à l'historique
// du navigateur. « Retour » ferme alors la fenêtre du dessus, puis revient à l'onglet précédent,
// et ne quitte l'appli que depuis l'écran d'accueil.
import { state, setState } from './main.js';

const SELECTEUR_FENETRES = ".modal-overlay, .sheet-overlay, .trends-nav-overlay";
const MAX_ONGLETS = 20;

let profondeur = 0;          // étapes que l'appli a ajoutées à l'historique
let ongletsPrecedents = [];  // onglets à retrouver avec « retour »
let ongletCourant = null;
let retourEnCours = false;   // vrai pendant qu'on traite un « retour »
let ignorer = 0;             // « retours » déclenchés par l'appli elle-même, à ne pas traiter

const fenetresOuvertes = () => [...document.querySelectorAll(SELECTEUR_FENETRES)];

// Ferme la fenêtre du dessus comme le ferait la personne : bouton « ← » s'il y en a un
// (fiches empilées), sinon le bouton de fermeture, sinon un toucher sur le fond.
function fermerFenetreDuDessus() {
  const fenetres = fenetresOuvertes();
  const haut = fenetres[fenetres.length - 1];
  if (!haut) return false;
  const bouton = haut.querySelector('[id$="Back"]')
    || haut.querySelector('[id$="Close"], [id$="Fermer"], [id$="fermer"], [id$="Cancel"], [id$="Annuler"], button[aria-label="Fermer"], button[aria-label="Retour"]');
  if (bouton) bouton.click();
  else haut.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  return true;
}

// Appelée après chaque affichage : aligne l'historique du navigateur sur ce qui est ouvert.
export function suivreNavigation() {
  ouvrirLienPartage();
  // Onglets : un nouvel onglet choisi par la personne devient une étape.
  if (ongletCourant === null) ongletCourant = state.activeTab;
  else if (state.activeTab !== ongletCourant) {
    if (!retourEnCours) {
      ongletsPrecedents.push(ongletCourant);
      if (ongletsPrecedents.length > MAX_ONGLETS) ongletsPrecedents.shift();
    }
    ongletCourant = state.activeTab;
  }

  const cible = fenetresOuvertes().length + ongletsPrecedents.length;
  if (cible > profondeur) {
    for (let i = profondeur; i < cible; i++) history.pushState({ kdrama: i + 1 }, "");
    profondeur = cible;
  } else if (cible < profondeur && !retourEnCours) {
    // Une fenêtre fermée avec son bouton : on retire aussi son étape, sans rien fermer d'autre.
    const n = profondeur - cible;
    ignorer += 1;
    profondeur = cible;
    history.go(-n);
  }
}

export function installerNavigation() {
  // Fermer une fenêtre retire son étape de l'historique (history.go) : sans
  // ceci, le navigateur restaurait alors une ancienne position de défilement
  // enregistrée pour cette étape, et la page sautait sous la fenêtre fermée.
  // L'appli gère elle-même le défilement (setState, position par onglet).
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) { /* ignoré */ }
  window.addEventListener("popstate", () => {
    if (ignorer > 0) { ignorer -= 1; return; }
    profondeur = Math.max(0, profondeur - 1);
    retourEnCours = true;
    try {
      if (!fermerFenetreDuDessus() && ongletsPrecedents.length) {
        setState({ activeTab: ongletsPrecedents.pop() });
      }
    } finally {
      retourEnCours = false;
    }
    // Si fermer la fenêtre en a fermé plusieurs (fiches empilées), on réaligne l'historique.
    const cible = fenetresOuvertes().length + ongletsPrecedents.length;
    if (cible < profondeur) {
      const n = profondeur - cible;
      ignorer += 1;
      profondeur = cible;
      history.go(-n);
    } else if (cible > profondeur) {
      // La fenêtre a refusé de se fermer (ex. une confirmation) : on remet l'étape.
      for (let i = profondeur; i < cible; i++) history.pushState({ kdrama: i + 1 }, "");
      profondeur = cible;
    }
  });
}

// ================= Glisser vers le bas pour fermer une fenêtre =================
// On tire la fenêtre par sa poignée (ou n'importe où quand elle est tout en haut) :
// elle suit le doigt, et se ferme si on l'a descendue assez loin.
const SEUIL_FERMETURE = 110;
let glisse = null;

function fenetreSousLeDoigt(cible) {
  const sheet = cible.closest(".modal-sheet, .sheet");
  if (!sheet || !sheet.closest(SELECTEUR_FENETRES)) return null;
  if (cible.closest("input, textarea, select, [contenteditable], .cc-grille, .pf-collegues, .cf-seconds, .frise")) return null;
  const surPoignee = !!cible.closest(".modal-handle");
  // Le contenu défile à l'intérieur : on ne tire que s'il est déjà tout en haut.
  const defilant = cible.closest(".modal-body, .sheet-body") || sheet;
  if (!surPoignee && (defilant.scrollTop > 0 || sheet.scrollTop > 0)) return null;
  return sheet;
}

export function installerGlisserPourFermer() {
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const sheet = fenetreSousLeDoigt(e.target);
    if (!sheet) return;
    glisse = { sheet, y0: e.touches[0].clientY, x0: e.touches[0].clientX, dy: 0, actif: false };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!glisse) return;
    const dy = e.touches[0].clientY - glisse.y0;
    const dx = Math.abs(e.touches[0].clientX - glisse.x0);
    if (!glisse.actif) {
      if (dy < 8 || dx > dy) { if (dy < -4 || dx > 12) glisse = null; return; }
      glisse.actif = true;
      glisse.sheet.style.transition = "none";
    }
    glisse.dy = Math.max(0, dy);
    glisse.sheet.style.transform = `translateY(${glisse.dy}px)`;
  }, { passive: true });
  document.addEventListener("touchend", () => {
    if (!glisse) return;
    const { sheet, dy, actif } = glisse;
    glisse = null;
    if (!actif) return;
    sheet.style.transition = "transform .18s ease-out";
    if (dy > SEUIL_FERMETURE) {
      sheet.style.transform = "translateY(100%)";
      setTimeout(() => fermerFenetreDuDessus(), 150);
    } else {
      sheet.style.transform = "";
    }
  });
}

// ================= Position dans chaque onglet =================
// Chaque onglet garde sa position : en y revenant, on retrouve l'endroit où on était.
const positions = {};
export function memoriserPositions() {
  let attente = null;
  window.addEventListener("scroll", () => {
    if (attente) return;
    attente = requestAnimationFrame(() => { attente = null; if (!fenetresOuvertes().length) positions[state.activeTab] = window.scrollY; });
  }, { passive: true });
}
export const positionOnglet = (onglet) => positions[onglet] || 0;

// ================= Lien partagé qui ouvre une fiche =================
// …/?drama=<id> ouvre directement la fiche du drama, une fois le catalogue chargé.
let lienATraiter = new URLSearchParams(location.search).get("drama");
export function lienDrama(d) {
  return `${location.origin}${location.pathname}?drama=${encodeURIComponent(d.id)}`;
}
function ouvrirLienPartage() {
  if (!lienATraiter || !(state.entries || []).length) return;
  const d = state.entries.find((e) => String(e.id) === lienATraiter);
  lienATraiter = null;
  const p = new URLSearchParams(location.search);
  p.delete("drama");
  const reste = p.toString();
  history.replaceState(history.state, "", location.pathname + (reste ? `?${reste}` : "") + location.hash);
  if (d) setTimeout(() => setState({ dramaModal: d.titre, personModal: null, modalStack: [] }), 0);
}
