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
