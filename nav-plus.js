// Navigation facilitée :
//  - pastilles sur la barre du bas (nouveautés du fil, quiz du jour pas encore joué, notifications) ;
//  - sommaire collant en haut des Tendances ;
//  - glisser à gauche / à droite pour passer d'une fiche drama à la suivante ;
//  - appui long sur une carte pour les actions rapides.
import { state, setState, esc, isLoggedIn, currentUserId } from './main.js';
import { idsSuivis } from './communaute.js';
import { shareDrama } from './catalogue.js';

const memeTitre = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// ---------- pastilles ----------
const CLE_FIL = "kdrama_fil_vu_le";
const lire = (cle) => { try { return localStorage.getItem(cle); } catch (e) { return null; } };
export function marquerFilVu() { try { localStorage.setItem(CLE_FIL, new Date().toISOString()); } catch (e) { /* tant pis */ } }
export function nouveautesFil() {
  if (!isLoggedIn()) return 0;
  const depuis = lire(CLE_FIL);
  if (!depuis) return 0;
  const suivis = idsSuivis(); const moi = currentUserId();
  const recent = (x) => x && x.created_at && x.created_at > depuis && x.user_id !== moi && suivis.has(x.user_id);
  return (state.activitesVisionnages || []).filter(recent).length
    + (state.impressions || []).filter((i) => !i.prive && recent(i)).length;
}
export const quizAFaire = () => isLoggedIn() && !state.quizScoreDuJour;

// ---------- sommaire des Tendances ----------
const ANCRES = [
  ["tr-haut", "Pour toi"], ["tp-suite", "À regarder"], ["tp-evolution", "Tes goûts"], ["tp-humeurs", "Humeurs"],
  ["tp-saisons", "Saisons"], ["tp-face", "Amies"], ["tr-explorer", "Tout explorer"],
];
export function sommaireTendancesHtml(html) {
  const presentes = ANCRES.filter(([id]) => id === "tr-haut" || id === "tr-explorer" || html.includes(`id="${id}"`));
  if (presentes.length < 3) return "";
  return `<nav class="tr-sommaire" aria-label="Sommaire des tendances">${presentes
    .map(([id, nom]) => `<button type="button" data-ancre="${id}">${nom}</button>`).join("")}</nav>`;
}

// ---------- actions rapides (appui long sur une carte) ----------
export function renderActionsRapides() {
  const r = state.actionsRapides;
  if (!r) return "";
  const d = (state.entries || []).find((e) => String(e.id) === String(r.id)) || (state.mesEntries || []).find((e) => String(e.id) === String(r.id));
  if (!d) return "";
  const vu = (state.mesEntries || []).find((e) => String(e.id) === String(d.id));
  const envie = (state.aVoir || []).find((a) => memeTitre(a.titre, d.titre));
  const enCours = envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined;
  const actions = [];
  if (isLoggedIn()) {
    if (vu) actions.push(`<button class="actr-btn" data-edit-id="${esc(vu.id)}">✏️ Modifier ma note</button>`);
    else if (enCours) actions.push(`<button class="actr-btn" data-episode-suivant="${esc(envie.id)}">➕ +1 épisode <span>ép. ${esc(envie.episode_en_cours)} → ${esc(Number(envie.episode_en_cours) + 1)}</span></button>`,
      `<button class="actr-btn" data-terminer-id="${esc(envie.id)}">✓ Terminé</button>`);
    else if (envie) actions.push(`<button class="actr-btn" data-commencer-id="${esc(envie.id)}">▶ Je commence</button>`, `<button class="actr-btn" data-fiche-vu="${esc(d.id)}">✓ Je l'ai vu</button>`);
    else actions.push(`<button class="actr-btn" data-fiche-avoir="${esc(d.id)}">📌 Ajouter à voir</button>`, `<button class="actr-btn" data-fiche-vu="${esc(d.id)}">✓ Je l'ai vu</button>`);
  }
  actions.push(`<button class="actr-btn" data-ar-partager="${esc(d.id)}">📤 Partager</button>`, `<button class="actr-btn" data-ar-fiche="${esc(d.titre)}">📖 Ouvrir la fiche</button>`);
  return `<div class="modal-overlay actr-overlay" id="actionsRapidesOverlay" data-ar-fermer="1">
    <div class="modal-sheet actr-sheet" role="dialog" aria-label="Actions rapides : ${esc(d.titre)}">
      <div class="modal-handle"></div>
      <div class="actr-entete">${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="">` : ""}<p>${esc(d.titre)}</p></div>
      <div class="actr-liste">${actions.join("")}</div>
      <button class="text-btn actr-annuler" data-ar-fermer="1">Annuler</button>
    </div>
  </div>`;
}

// ---------- fiches voisines (glisser) ----------
// Quand on ouvre une fiche depuis une liste, on garde l'ordre des cartes affichées.
export function memoriserListeFiches() {
  state.ficheListe = [...document.querySelectorAll("[data-card-titre]")].map((c) => c.dataset.cardTitre)
    .filter((t, i, l) => t && l.indexOf(t) === i);
}
export function ficheVoisine(sens) {
  const l = state.ficheListe || [];
  const i = l.indexOf(state.dramaModal);
  if (i < 0) return null;
  return l[i + sens] || null;
}
export function positionFicheHtml() {
  const l = state.ficheListe || [];
  const i = l.indexOf(state.dramaModal);
  if (i < 0 || l.length < 2 || (state.modalStack || []).length) return "";
  const prec = l[i - 1], suiv = l[i + 1];
  return `<div class="fiche-voisines">
    <button type="button" class="fiche-voisine" data-fiche-voisine="-1" ${prec ? "" : "disabled"} aria-label="${prec ? `Fiche précédente : ${esc(prec)}` : "Pas de fiche précédente"}">‹</button>
    <span>${i + 1} / ${l.length}</span>
    <button type="button" class="fiche-voisine" data-fiche-voisine="1" ${suiv ? "" : "disabled"} aria-label="${suiv ? `Fiche suivante : ${esc(suiv)}` : "Pas de fiche suivante"}">›</button>
  </div>`;
}
function allerVoisine(sens) {
  const t = ficheVoisine(sens);
  if (!t) return;
  const sheet = document.getElementById("dramaModalSheet");
  if (sheet) sheet.classList.add(sens > 0 ? "sort-gauche" : "sort-droite");
  setTimeout(() => {
    setState({ dramaModal: t, personModal: null, modalStack: [] });
    const nouvelle = document.getElementById("dramaModalSheet");
    if (nouvelle) { nouvelle.classList.add(sens > 0 ? "entre-droite" : "entre-gauche"); nouvelle.scrollTop = 0; }
  }, 140);
}

// ---------- écouteurs (posés une seule fois) ----------
let installe = false;
export function installerNavPlus() {
  if (installe) return; installe = true;

  // Le sommaire des Tendances reste collé juste sous l'en-tête (dont la hauteur change en défilant).
  const caler = () => {
    const h = document.querySelector(".app-header");
    const bas = h && getComputedStyle(h).position === "sticky" ? Math.max(0, Math.round(h.getBoundingClientRect().bottom)) : 0;
    document.documentElement.style.setProperty("--haut-entete", `${bas}px`);
  };
  window.addEventListener("scroll", caler, { passive: true });
  window.addEventListener("resize", caler);
  new MutationObserver(caler).observe(document.getElementById("app") || document.body, { childList: true });

  document.addEventListener("click", (e) => {
    const ancre = e.target.closest("[data-ancre]");
    if (ancre) {
      const id = ancre.dataset.ancre;
      const cible = id === "tr-haut" ? document.querySelector(".trends-wrap") : document.getElementById(id);
      if (cible) {
        const haut = cible.getBoundingClientRect().top + window.scrollY - 70;
        window.scrollTo({ top: Math.max(0, haut), behavior: "smooth" });
      }
      return;
    }
    const voisine = e.target.closest("[data-fiche-voisine]");
    if (voisine) { allerVoisine(Number(voisine.dataset.ficheVoisine)); return; }
    if (state.actionsRapides) {
      const partager = e.target.closest("[data-ar-partager]");
      if (partager) {
        const d = (state.entries || []).find((x) => String(x.id) === partager.dataset.arPartager);
        setState({ actionsRapides: null });
        if (d) shareDrama(d);
        return;
      }
      const fiche = e.target.closest("[data-ar-fiche]");
      if (fiche) { setState({ actionsRapides: null, dramaModal: fiche.dataset.arFiche, personModal: null, modalStack: [] }); return; }
      const fermer = e.target.closest("[data-ar-fermer]");
      if (fermer && (!fermer.classList.contains("modal-overlay") || e.target === fermer)) { setState({ actionsRapides: null }); return; }
      // Une action de la feuille (déjà branchée par l'appli) : on referme la feuille juste après.
      if (e.target.closest(".actr-btn")) setTimeout(() => { if (state.actionsRapides) setState({ actionsRapides: null }); }, 0);
    }
    // Ouvrir une fiche depuis une carte : on mémorise la liste pour pouvoir glisser d'une fiche à l'autre.
    if (e.target.closest("[data-card-titre]") && !e.target.closest("[data-stop-propagation]")) memoriserListeFiches();
  }, true);

  // Appui long sur une carte (500 ms sans bouger) → actions rapides.
  let minuteur = null, depart = null, carteLongue = null;
  const annuler = () => { clearTimeout(minuteur); minuteur = null; };
  document.addEventListener("pointerdown", (e) => {
    const carte = e.target.closest("[data-card-id]");
    if (!carte || e.target.closest("button, a, input, [data-stop-propagation]")) return;
    depart = { x: e.clientX, y: e.clientY };
    minuteur = setTimeout(() => {
      carteLongue = carte;
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* rien */ } }
      setState({ actionsRapides: { id: carte.dataset.cardId } });
    }, 500);
  });
  document.addEventListener("pointermove", (e) => { if (minuteur && depart && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 10) annuler(); });
  document.addEventListener("pointerup", annuler);
  document.addEventListener("pointercancel", annuler);
  document.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-card-id]")) e.preventDefault(); });
  // Le « clic » qui suit un appui long ne doit pas ouvrir la fiche.
  document.addEventListener("click", (e) => {
    if (carteLongue && e.target.closest("[data-card-id]") === carteLongue) { e.stopPropagation(); e.preventDefault(); }
    carteLongue = null;
  }, true);

  // Glisser à gauche / à droite sur une fiche drama → fiche suivante / précédente.
  let toucher = null;
  document.addEventListener("touchstart", (e) => {
    const sheet = e.target.closest("#dramaModalSheet");
    if (!sheet || e.touches.length !== 1) { toucher = null; return; }
    // Pas dans une rangée qui défile horizontalement (casting, affiches…).
    let el = e.target;
    while (el && el !== sheet) { if (el.scrollWidth > el.clientWidth + 4 && getComputedStyle(el).overflowX !== "visible") { toucher = null; return; } el = el.parentElement; }
    toucher = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!toucher) return;
    const dx = e.changedTouches[0].clientX - toucher.x, dy = e.changedTouches[0].clientY - toucher.y;
    const rapide = Date.now() - toucher.t < 600;
    toucher = null;
    if (rapide && Math.abs(dx) > 70 && Math.abs(dy) < 45) allerVoisine(dx < 0 ? 1 : -1);
  }, { passive: true });
}
