// Accueil : ce qui bouge aujourd'hui — dramas en cours, diffusions de la semaine, récaps, que regarder ensuite.
// Tes dramas eux-mêmes vivent dans ton Carnet ; ici, rien n'est répété.
import { state, setState, esc, isLoggedIn, computeTrends } from './main.js';
import { enCoursHtml } from './catalogue.js';
import { cetteSemaineHtml } from './carnet-plus.js';
import { banniereBilanHtml } from './bilan.js';
import { boutonRecapHtml } from './ensemble.js';
import { queRegarderHtml } from './tendances-plus.js';
import { idsSuivis } from './communaute.js';

const CLE_BULLE = "kdrama_nav_accueil_vu";

function salutation() {
  const h = new Date().getHours();
  return h < 5 || h >= 18 ? "Bonsoir" : "Bonjour";
}

function enCours() {
  return (state.aVoir || []).filter((a) => a.episode_en_cours !== null && a.episode_en_cours !== undefined);
}

// Une ligne sur ce qui t'attend aujourd'hui.
function resumeDuJour(liste) {
  if (!liste.length) return "Rien en cours en ce moment. Et si tu commençais quelque chose ?";
  return `${liste.length} drama${liste.length > 1 ? "s" : ""} en cours`;
}

// Aperçu de tes amies quand tu n'as rien en cours : une seule carte, qui mène à Communauté.
function chezTesAmiesHtml() {
  const suivis = idsSuivis();
  const derniere = (state.activitesVisionnages || []).find((v) => suivis.has(v.user_id) && v.dramas);
  if (!derniere) return "";
  return `<button type="button" class="tr-section accueil-amies" data-main-nav="communaute">
    <span class="accueil-amies-txt"><b>Chez tes amies</b><span>${esc(derniere.profils?.pseudo || "Une amie")} a noté ${esc(derniere.dramas.titre)}${derniere.note ? ` (${esc(derniere.note)})` : ""}</span></span>
    <span aria-hidden="true">›</span></button>`;
}

function bulleNouveauHtml() {
  let vu = false; try { vu = !!localStorage.getItem(CLE_BULLE); } catch (e) { vu = true; }
  if (vu) return "";
  return `<div class="accueil-bulle" role="status">
    <p><b>Nouveau :</b> ce qui bouge aujourd'hui est ici, dans <b>Accueil</b>. Tes dramas vus, à voir, tes tendances et tes avis sont rangés dans <b>Carnet</b>, en bas à droite.</p>
    <button type="button" class="ghost-btn" data-accueil-bulle>J'ai compris</button>
  </div>`;
}

export function renderAccueilView() {
  if (!isLoggedIn()) {
    return `<div class="trends-wrap accueil"><div class="empty-state scene-lanterne">
      <p>Bienvenue dans ton carnet de k-dramas : note ce que tu regardes, suis tes épisodes et partage avec tes amies.</p>
      <button class="primary-btn" id="goToAuthBtn">Se connecter / S'inscrire</button>
      <button class="ghost-btn" data-tab="liste" style="margin-top:8px;">Parcourir le catalogue</button>
    </div></div>`;
  }
  const liste = enCours();
  const pseudo = state.profil?.pseudo ? ` ${esc(state.profil.pseudo)}` : "";
  const trends = computeTrends(state.mesEntries || []);
  const queRegarder = trends && trends.records ? queRegarderHtml(trends).replace(/<p class="profil-mini-titre">([^<]*)<\/p>/, '<h2 class="tr-title">$1</h2>') : "";
  const recaps = `${banniereBilanHtml()}${boutonRecapHtml()}`;
  return `<div class="trends-wrap accueil">
    ${bulleNouveauHtml()}
    <header class="accueil-salut"><h2>${salutation()}${pseudo}</h2><p>${resumeDuJour(liste)}</p></header>
    ${liste.length ? enCoursHtml() : ""}
    ${liste.length ? cetteSemaineHtml() : ""}
    ${!liste.length ? queRegarder : ""}
    ${recaps.trim() ? `<div class="tr-recaps" id="tr-recaps">${recaps}</div>` : ""}
    ${liste.length ? queRegarder : chezTesAmiesHtml()}
    ${!liste.length && !queRegarder ? `<button type="button" class="tr-section accueil-amies" data-tab="avoir">
      <span class="accueil-amies-txt"><b>Choisir un drama à commencer</b><span>Dans tes dramas à voir, ou avec « Surprends-moi »</span></span><span aria-hidden="true">›</span></button>` : ""}
  </div>`;
}

export function attachAccueilListeners() {
  document.querySelectorAll("[data-accueil-bulle]").forEach((b) => b.addEventListener("click", () => {
    try { localStorage.setItem(CLE_BULLE, "1"); } catch (e) { /* tant pis */ }
    setState({});
  }));
}
