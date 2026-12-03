// « Quoi de neuf » : trois écrans montrés une seule fois aux personnes qui connaissaient déjà l'appli,
// pour qu'elles découvrent la barre du bas, les visages et rappels, et le nouveau quiz.
// (Les nouvelles venues ont l'accueil habituel : on marque aussi ces nouveautés comme vues pour elles.)
import { state, setState, esc, isLoggedIn, LANTERNE_SVG } from './main.js';
import { ICONE_CARNET, ICONE_COMMUNAUTE, ICONE_JEUX, ICONE_LOUPE } from './icones.js';
import { PRUNIER_SVG } from './casting.js';

const CLE = "kdrama_nouveautes_v1";
const dejaVues = () => { try { return localStorage.getItem(CLE) === "1"; } catch (e) { return true; } };
export function marquerNouveautesVues() { try { localStorage.setItem(CLE, "1"); } catch (e) { /* tant pis */ } }

export function doitMontrerNouveautes() {
  return isLoggedIn() && !state.loading && !dejaVues() && !state.dramaModal && !state.personModal;
}

const ECRANS = [
  {
    titre: "Tout à portée du pouce",
    texte: "Carnet, Communauté, Jeux et une loupe pour tout chercher (dramas, actrices, acteurs, amies) sont maintenant en bas de l'écran. Le geste « retour » du téléphone ferme les fenêtres au lieu de quitter l'appli.",
    visuel: () => `<div class="nv-barre">${[[ICONE_CARNET, "Carnet"], [ICONE_COMMUNAUTE, "Communauté"], [ICONE_LOUPE, "Chercher"], [ICONE_JEUX, "Jeux"]]
      .map(([ico, nom]) => `<span><span class="barre-nav-ico">${ico}</span>${nom}</span>`).join("")}</div>`,
  },
  {
    titre: "Des visages et des rappels",
    texte: "Les actrices et acteurs ont leur photo et leur nom en alphabet latin ; tu choisis qui apparaît dans le casting. Quand un nouvel épisode de ton drama en cours sort, ton téléphone te prévient. Et « +1 épisode » marche même sans réseau.",
    visuel: () => `<div class="nv-visages">
      <span class="nv-medaillon">${PRUNIER_SVG}</span><span class="nv-medaillon">${PRUNIER_SVG}</span>
      <p class="diffusion-info nouveau">📺 Ép. 10 disponible</p></div>`,
  },
  {
    titre: "Un quiz qui se renouvelle",
    texte: "Chaque jour : « Qui est-ce ? » en photo, une affiche floutée à reconnaître, et trois questions bonus tirées de ton carnet. Joue plusieurs jours d'affilée pour allumer tes lanternes.",
    visuel: () => `<div class="quiz-lanternes nv-lanternes">${Array.from({ length: 5 }, (_, i) => `<span class="quiz-lanterne ${i < 3 ? "allumee" : ""}">${LANTERNE_SVG}</span>`).join("")}</div>`,
  },
];

export function renderNouveautes() {
  if (!doitMontrerNouveautes()) return "";
  const i = Math.min(state.nouveautesEtape || 0, ECRANS.length - 1);
  const e = ECRANS[i];
  return `<div class="modal-overlay" id="nouveautesOverlay">
    <div class="modal-sheet nv-sheet" role="dialog" aria-label="Quoi de neuf">
      <div class="modal-handle"></div>
      <div class="nv-points" aria-hidden="true">${ECRANS.map((_, k) => `<span class="${k === i ? "actif" : ""}"></span>`).join("")}</div>
      <p class="nv-surtitre">Quoi de neuf</p>
      <div class="nv-visuel">${e.visuel()}</div>
      <h3 class="nv-titre">${esc(e.titre)}</h3>
      <p class="nv-texte">${esc(e.texte)}</p>
      <div class="nv-actions">
        <button class="primary-btn" id="nouveautesSuivant">${i + 1 < ECRANS.length ? "Suivant" : "C'est parti"}</button>
        ${i + 1 < ECRANS.length ? `<button class="text-btn" id="nouveautesFermer">Passer</button>` : ""}
      </div>
    </div>
  </div>`;
}

export function attachNouveautesListeners() {
  const overlay = document.getElementById("nouveautesOverlay");
  if (!overlay) return;
  const fermer = () => { marquerNouveautesVues(); setState({ nouveautesEtape: 0 }); };
  overlay.addEventListener("click", (ev) => { if (ev.target === overlay) fermer(); });
  document.getElementById("nouveautesFermer")?.addEventListener("click", fermer);
  document.getElementById("nouveautesSuivant")?.addEventListener("click", () => {
    const i = state.nouveautesEtape || 0;
    if (i + 1 >= ECRANS.length) fermer();
    else setState({ nouveautesEtape: i + 1 });
  });
}
