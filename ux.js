// Confort d'usage : premier pas guidé, ajout rapide depuis le catalogue, notifications groupées et cliquables.
import { fleursHtml, humeursHtml } from './carnet-plus.js';
import { state, setState, esc, sb, isLoggedIn, currentUserId, showToast, render, fmtNote, getNombreVus, loadData, FLOWER_MOTIF_SVG } from './main.js';
import { estBloque } from './moderation.js';
import { relancesAmies, relancesNonLues, marquerRelancesVues } from './communaute.js';
import { celebrerChefDoeuvre } from './eventail.js';
import { EVENTAIL_MINI } from './icones.js';
import { regarderAEpisode, ajouterAVoirDepuisCatalogue, remplacerDrama } from './catalogue.js';

const CLE_ONBOARDING = "kdrama_premier_pas_fait";
const norm = (t) => String(t || "").trim().toLowerCase();
const lireDrapeau = () => { try { return localStorage.getItem(CLE_ONBOARDING) === "1"; } catch { return false; } };
const poserDrapeau = () => { try { localStorage.setItem(CLE_ONBOARDING, "1"); } catch { /* stockage indisponible */ } };
const aujourdhui = () => new Date().toISOString().slice(0, 10);

// ================= 1. Premier pas guidé =================
export function doitProposerPremierPas() {
  return isLoggedIn() && !state.loading && state.profil && (state.mesEntries || []).length === 0
    && !state.premierPasFerme && !lireDrapeau();
}

function populaires() {
  return (state.entries || []).filter((e) => e.poster_url)
    .sort((a, b) => getNombreVus(b.id) - getNombreVus(a.id) || (Number(b.annee) || 0) - (Number(a.annee) || 0))
    .slice(0, 24);
}

export function renderPremierPas() {
  if (!doitProposerPremierPas()) return "";
  const choix = state.premierPasChoix || {};
  const n = Object.keys(choix).length;
  return `<div class="premier-pas">
    <div class="premier-pas-haut">
      <h2>Bienvenue ${esc(state.profil.pseudo || "")} ✨</h2>
      <p>Touche les dramas que tu as déjà vus, puis donne-leur des étoiles. Ton carnet, tes tendances et tes suggestions d'amies se rempliront tout seuls.</p>
    </div>
    <div class="premier-pas-grille">
      ${populaires().map((d) => {
        const pris = d.id in choix;
        const etoiles = choix[d.id] ? Math.round(choix[d.id] / 2) : 0;
        return `<div class="premier-pas-carte ${pris ? "choisi" : ""}">
          <button class="premier-pas-affiche" data-pp-choisir="${esc(d.id)}" aria-pressed="${pris}">
            <img src="${esc(d.poster_url)}" alt="">
            ${pris ? `<span class="premier-pas-coche">✓</span>` : ""}
            <span class="premier-pas-titre">${esc(d.titre)}</span>
          </button>
          ${pris ? `<div class="premier-pas-etoiles">${[1, 2, 3, 4, 5].map((s) => `<button data-pp-etoile="${esc(d.id)}:${s}" aria-label="${s} étoile${s > 1 ? "s" : ""}">${s <= etoiles ? "★" : "☆"}</button>`).join("")}</div>` : ""}
        </div>`;
      }).join("")}
    </div>
    <div class="premier-pas-bas">
      <button class="text-btn" id="ppPasser">Passer</button>
      <button class="primary-btn" id="ppValider" ${n ? "" : "disabled"}>${n ? `C'est parti (${n})` : "Choisis au moins un drama"}</button>
    </div>
  </div>`;
}

async function validerPremierPas() {
  const choix = state.premierPasChoix || {};
  const lignes = Object.entries(choix).map(([drama_id, note]) => ({ user_id: currentUserId(), drama_id, note: note || null }));
  if (!lignes.length) return;
  try {
    const { error } = await sb.from("mes_visionnages").upsert(lignes, { onConflict: "user_id,drama_id" });
    if (error) throw error;
    poserDrapeau();
    state.premierPasFerme = true;
    await loadData();
    setState({ activeTab: "tendances" });
    showToast(`${lignes.length} drama${lignes.length > 1 ? "s" : ""} ajouté${lignes.length > 1 ? "s" : ""} à ton carnet 🎉`);
  } catch (e) {
    console.error(e);
    showToast("Enregistrement impossible, réessaie.");
  }
}

// ================= 2. Ajout rapide =================
export function ouvrirAjoutRapide({ choisi = null, mode = "vu", remplace = null, episode = 1 } = {}) {
  setState({ ajoutRapide: { q: "", choisi, note: 8, chef: false, mode, episode, remplace } });
  setTimeout(() => document.getElementById("ar-recherche")?.focus(), 50);
}

// Pour reconnaître le bon drama du premier coup : année, épisodes, deux noms du casting.
function detailsDrama(e) {
  const casting = [e.actrice, e.acteur].filter(Boolean).join(", ").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 2);
  return [e.annee, e.episodes ? `${e.episodes} ép.` : null, casting.join(", ") || null].filter(Boolean).map((x) => esc(x)).join(" · ");
}

// Titres qui se ressemblent assez pour se tromper (même mot marquant, ou l'un contient l'autre).
const MOTS_COURANTS = new Set(["the", "my", "your", "our", "and", "with", "from", "love", "lovely", "story", "dear", "king", "queen", "mister", "miss", "de", "du", "des", "le", "la", "les", "mon", "ma", "mes"]);
const motsMarquants = (t) => norm(t).split(/[^a-z0-9à-ÿ가-힣]+/).filter((m) => m.length >= 4 && !MOTS_COURANTS.has(m));
export function titresProches(d, liste = state.entries || []) {
  const t = norm(d.titre);
  const mots = new Set(motsMarquants(d.titre));
  return liste.filter((e) => e.id !== d.id && norm(e.titre) !== t && (
    (t.length >= 4 && (norm(e.titre).includes(t) || t.includes(norm(e.titre)))) ||
    motsMarquants(e.titre).some((m) => mots.has(m))
  ));
}

function resultatsHtml(q) {
  const t = norm(q);
  if (t.length < 2) return `<p class="tr-note">Tape au moins deux lettres du titre.</p>`;
  const remplacer = state.ajoutRapide?.mode === "remplacer";
  const vus = new Set((state.mesEntries || []).map((e) => e.id));
  const trouves = (state.entries || []).filter((e) => norm(e.titre).includes(t) || norm(e.titre_kr).includes(t)).slice(0, 8);
  if (!trouves.length) return `<p class="tr-note">Pas dans le catalogue commun.</p>`;
  return trouves.map((e) => {
    const proches = titresProches(e, trouves);
    const bloque = vus.has(e.id) && !remplacer;
    return `<button class="ar-resultat" data-ar-choisir="${esc(e.id)}" ${bloque ? "disabled" : ""}>
    ${e.poster_url ? `<img src="${esc(e.poster_url)}" alt="">` : `<span class="ar-vide motif-flower">${FLOWER_MOTIF_SVG}</span>`}
    <span class="ar-infos"><b>${esc(e.titre)}</b><small>${detailsDrama(e)}</small>${proches.length ? `<small class="ar-proche">⚠️ Titre proche d'un autre</small>` : ""}${bloque ? `<small>Déjà dans ta liste</small>` : ""}</span>
  </button>`;
  }).join("");
}

// Avant d'ajouter : si un autre drama a un titre qui ressemble, on le montre pour éviter la confusion.
function confusionHtml(d) {
  const proches = titresProches(d).slice(0, 3);
  if (!proches.length) return "";
  return `<div class="ar-confusion">
    <p>⚠️ À ne pas confondre avec :</p>
    ${proches.map((e) => `<button type="button" class="ar-resultat" data-ar-choisir="${esc(e.id)}">
      ${e.poster_url ? `<img src="${esc(e.poster_url)}" alt="">` : `<span class="ar-vide motif-flower">${FLOWER_MOTIF_SVG}</span>`}
      <span class="ar-infos"><b>${esc(e.titre)}</b><small>${detailsDrama(e)}</small><small class="ar-proche">C'est plutôt celui-ci ? Toucher pour le choisir</small></span>
    </button>`).join("")}
  </div>`;
}

export function renderAjoutRapide() {
  const a = state.ajoutRapide;
  if (!a) return "";
  const d = a.choisi ? (state.entries || []).find((e) => e.id === a.choisi) : null;
  const remplace = a.mode === "remplacer" ? (state.aVoir || []).find((x) => String(x.id) === String(a.remplace)) : null;
  const titre = remplace ? `Quel est le bon drama ?` : "Ajouter un drama";
  return `<div class="modal-overlay" id="arOverlay">
    <div class="modal-sheet ar-sheet${d ? "" : " ar-sheet-recherche"}">
      <div class="impression-entete"><h3>${titre}</h3><button class="icon-btn" id="arFermer">✕</button></div>
      ${remplace && !d ? `<p class="tr-note">Cherche la série que tu regardes vraiment. Elle prendra la place de <b>${esc(remplace.titre)}</b>, avec ton épisode et tous tes mots.</p>` : ""}
      ${d ? `
        <div class="ar-choisi">
          ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="">` : ""}
          <div><b>${esc(d.titre)}</b><br><span class="ar-details">${detailsDrama(d)}</span><br><button class="text-btn" id="arChanger" style="padding:0;">Changer</button></div>
        </div>
        ${confusionHtml(d)}
        ${remplace ? `
        <div class="ar-episode">
          <span>Je suis à l'épisode</span>
          <div class="ar-compteur">
            <button type="button" class="ar-pas" id="arMoins" aria-label="Épisode précédent" ${a.episode <= 1 ? "disabled" : ""}>–</button>
            <b id="ar-episode-valeur">${esc(a.episode)}</b>
            <button type="button" class="ar-pas" id="arPlus" aria-label="Épisode suivant" ${d.episodes && a.episode >= d.episodes ? "disabled" : ""}>+</button>
          </div>
          ${d.episodes ? `<span class="ar-total">sur ${esc(d.episodes)}</span>` : ""}
        </div>
        <button class="primary-btn" id="arRemplacer" style="width:100%;">Remplacer ${esc(remplace.titre)} par ${esc(d.titre)}</button>
        ` : `
        <div class="ar-modes" role="radiogroup" aria-label="Où en es-tu ?">
          ${[["regarde", "▶ Je le regarde"], ["vu", "✓ Je l'ai vu"], ["avoir", "📌 À voir"]].map(([m, l]) =>
            `<button type="button" class="ar-mode ${(a.mode || "vu") === m ? "actif" : ""}" role="radio" aria-checked="${(a.mode || "vu") === m}" data-ar-mode="${m}">${l}</button>`).join("")}
        </div>
        ${(a.mode || "vu") === "regarde" ? `
        <div class="ar-episode">
          <span>Je suis à l'épisode</span>
          <div class="ar-compteur">
            <button type="button" class="ar-pas" id="arMoins" aria-label="Épisode précédent" ${a.episode <= 1 ? "disabled" : ""}>–</button>
            <b id="ar-episode-valeur">${esc(a.episode)}</b>
            <button type="button" class="ar-pas" id="arPlus" aria-label="Épisode suivant" ${d.episodes && a.episode >= d.episodes ? "disabled" : ""}>+</button>
          </div>
          ${d.episodes ? `<span class="ar-total">sur ${esc(d.episodes)}</span>` : ""}
        </div>
        <button class="primary-btn" id="arRegarder" style="width:100%;">Ajouter à « En cours »</button>`
        : (a.mode || "vu") === "avoir" ? `
        <button class="primary-btn" id="arAVoir" style="width:100%;">Ajouter à ma liste à voir</button>`
        : `
        <div class="ar-note"><span>Ta note : <b id="ar-note-valeur">${esc(fmtNote(a.note))}</b>/10</span>
          <input id="ar-note" type="range" min="0" max="10" step="0.5" value="${esc(a.note)}" aria-label="Ta note sur 10">
        </div>
        ${fleursHtml("ar-note", a.note)}
        ${humeursHtml(a.humeurs, "rapide")}
        <label class="impression-prive"><input type="checkbox" id="ar-chef" ${a.chef ? "checked" : ""}> ${EVENTAIL_MINI} Chef-d'œuvre</label>
        <button class="primary-btn" id="arAjouter" style="width:100%;">Ajouter à ma liste</button>`}
        `}
      ` : `
        <div class="search-box"><span>🔍</span><input id="ar-recherche" placeholder="Titre du drama…" value="${esc(a.q)}" autocomplete="off"></div>
        <div id="ar-resultats" class="ar-resultats">${resultatsHtml(a.q)}</div>
        ${remplace ? "" : `<button class="text-btn" id="arComplet" style="font-weight:600;">Pas dans le catalogue ? Formulaire complet →</button>
        <button class="text-btn" data-import-ouvrir="1">📥 Tu as déjà une liste ? Importe-la d'un coup</button>`}
      `}
    </div>
  </div>`;
}

async function ajouterRapide() {
  const a = state.ajoutRapide;
  const d = (state.entries || []).find((e) => e.id === a.choisi);
  if (!d) return;
  try {
    const { error } = await sb.from("mes_visionnages").upsert({
      user_id: currentUserId(), drama_id: d.id, note: Number(a.note), chef_doeuvre: !!a.chef, date_visionnage: aujourdhui(), humeurs: a.humeurs || [],
    }, { onConflict: "user_id,drama_id" });
    if (error) throw error;
    const etaitChef = [...(state.mesEntries || []), ...(state.entries || [])].some((e) => e.id === d.id && e.chef_doeuvre);
    state.ajoutRapide = null;
    await loadData();
    showToast(`${d.titre} ajouté à ta liste ✓`);
    if (a.chef && !etaitChef) celebrerChefDoeuvre(d.titre);
  } catch (e) {
    console.error(e);
    showToast("Ajout impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ================= 4. Notifications groupées =================
const LIEUX = {
  visionnage: "ton visionnage de", a_voir: "ton envie", tendances: "tes tendances", valeurs_sures: "ta sélection « valeurs sûres »",
  avis: "ton avis sur", tierlist: "ta tierlist", cadeau: "ton cadeau", quiz: "ta partie de quiz", ost: "ta partie d'OST Challenge",
  impression: "ton impression sur", drama: "la conversation sur",
};

export function notificationsGroupees() {
  const nonLues = state.notifNonLuesAuMoment || new Set();
  const items = [];
  const groupes = new Map();
  for (const n of (state.notifInteractionsData || []).filter((x) => !estBloque(x.from_user_id))) {
    if (n.interaction_type === "creation") {
      items.push({ date: n.created_at, nouveau: nonLues.has(n.id), type: "creation", n });
      continue;
    }
    const cle = `${n.interaction_type}|${n.target_kind}|${n.target_id}`;
    let g = groupes.get(cle);
    if (!g) {
      g = { date: n.created_at, nouveau: false, type: "interaction", action: n.interaction_type, kind: n.target_kind, target: n.target_id, titre: n.titre, auteurs: [], apercu: n.contenu_apercu };
      groupes.set(cle, g);
      items.push(g);
    }
    if (nonLues.has(n.id)) g.nouveau = true;
    if (!g.auteurs.some((a) => a.id === n.from_user_id)) g.auteurs.push({ id: n.from_user_id, profil: n.profil_auteur });
  }
  for (const n of (state.notifAbonnementsData || []).filter((x) => !estBloque(x.follower_id))) items.push({ date: n.created_at, nouveau: nonLues.has(n.id), type: "abonnement", n });
  for (const s of (state.notifSuggestionsData || []).filter((x) => !estBloque(x.from_user_id))) items.push({ date: s.created_at, nouveau: nonLues.has(s.id), type: "suggestion", s });
  for (const r of relancesAmies()) items.push({ date: r.date, nouveau: nonLues.has(r.id), type: "relance", r });
  return items.sort((a, b) => new Date(b.date) - new Date(a.date));
}

function avatar(profil) {
  return profil && profil.avatar_url
    ? `<img src="${esc(profil.avatar_url)}" class="tr-person-avatar notif-avatar" alt="">`
    : `<div class="stamp mini motif-flower notif-avatar">${FLOWER_MOTIF_SVG}</div>`;
}
const qui = (auteurs) => {
  const nom = (a) => esc(a.profil?.pseudo || "Quelqu'un");
  if (auteurs.length === 1) return `<b>${nom(auteurs[0])}</b>`;
  return `<b>${nom(auteurs[0])}</b> et ${auteurs.length - 1} autre${auteurs.length > 2 ? "s" : ""}`;
};

function itemHtml(it) {
  if (it.type === "interaction") {
    const verbe = it.kind === "drama" && it.action !== "like" ? (it.auteurs.length > 1 ? "ont écrit dans" : "a écrit dans") : it.action === "like" ? (it.auteurs.length > 1 ? "ont aimé" : "a aimé") : (it.auteurs.length > 1 ? "ont commenté" : "a commenté");
    const cible = it.kind === "tierlist" ? `data-view-tierlist="${esc(it.target)}"` : `data-notif-ouvrir="${esc(it.kind)}|${esc(it.target)}|${esc(it.titre || "")}"`;
    return `<button class="notif-item ${it.nouveau ? "nouveau" : ""}" ${cible}>
      ${avatar(it.auteurs[0].profil, it.auteurs[0].id)}
      <span class="notif-texte">${it.action === "like" ? "♥" : "💬"} ${qui(it.auteurs)} ${verbe} ${LIEUX[it.kind] || "ton contenu"}${it.titre ? ` <b>${esc(it.titre)}</b>` : ""}
        ${it.action === "comment" && it.apercu ? `<i>« ${esc(it.apercu)} »</i>` : ""}</span>
    </button>`;
  }
  if (it.type === "relance") {
    const { n, moi } = it.r;
    const membre = (state.membres || []).find((m) => m.id === n.user_id);
    const pseudo = membre?.pseudo || "Une amie";
    const note = (v) => (v === null || v === undefined || v === "" ? null : fmtNote(v));
    const notes = [note(n.note) ? `${esc(pseudo)} : ${esc(note(n.note))}` : "", note(moi.note) ? `toi : ${esc(note(moi.note))}` : ""].filter(Boolean).join(", ");
    return `<button class="notif-item ${it.nouveau ? "nouveau" : ""}" data-notif-ouvrir="drama|${esc(n.drama_id)}|${esc(moi.titre || "")}">
      ${avatar(membre, n.user_id)}<span class="notif-texte">🎬 <b>${esc(pseudo)}</b> vient de finir <b>${esc(moi.titre || "un drama")}</b>, que tu as vu aussi${notes ? ` (${notes})` : ""}. Vous en parlez ?</span>
    </button>`;
  }
  if (it.type === "creation") {
    const p = it.n.profil_auteur;
    return `<button class="notif-item ${it.nouveau ? "nouveau" : ""}" data-view-tierlist="${esc(it.n.target_id)}">
      ${avatar(p, it.n.from_user_id)}<span class="notif-texte">▦ <b>${esc(p?.pseudo || "Quelqu'un")}</b> a créé la tierlist <b>${esc(it.n.titre || "")}</b></span>
    </button>`;
  }
  if (it.type === "abonnement") {
    const p = it.n.profil_follower;
    return `<button class="notif-item ${it.nouveau ? "nouveau" : ""}" data-open-profil="${esc(it.n.follower_id)}">
      ${avatar(p, it.n.follower_id)}<span class="notif-texte">🌱 <b>${esc(p?.pseudo || "Quelqu'un")}</b> s'est abonné·e à toi</span>
    </button>`;
  }
  const s = it.s;
  return `<div class="notif-item ${it.nouveau ? "nouveau" : ""}">
    ${s.a_voir?.poster_url ? `<img src="${esc(s.a_voir.poster_url)}" class="notif-affiche" alt="">` : `<div class="stamp mini motif-flower notif-avatar">${FLOWER_MOTIF_SVG}</div>`}
    ${s.ensemble ? `<span class="notif-texte">👭 <b>${esc(s.profil_expediteur?.pseudo || "Quelqu'un")}</b> te propose de regarder <b>${esc(s.a_voir?.titre || "un titre supprimé")}</b> ensemble
      ${s.a_voir ? `<button class="text-btn" data-ajouter-depuis-suggestion="${esc(s.id)}" style="padding:4px 0 0; display:block; font-weight:700;">▶ On le commence !</button>` : ""}</span>`
    : `<span class="notif-texte">🎁 <b>${esc(s.profil_expediteur?.pseudo || "Quelqu'un")}</b> te suggère <b>${esc(s.a_voir?.titre || "un titre supprimé")}</b>
      ${s.a_voir ? `<button class="text-btn" data-ajouter-depuis-suggestion="${esc(s.id)}" style="padding:4px 0 0; display:block;">➕ Ajouter à ma liste à voir</button>` : ""}</span>`}
  </div>`;
}

export function renderNotifications() {
  if (!state.notifSuggestionsOpen) return "";
  const items = notificationsGroupees();
  const nouveaux = items.filter((i) => i.nouveau);
  const anciens = items.filter((i) => !i.nouveau);
  return `<div class="modal-overlay" id="notifSuggestionsOverlay">
    <div class="modal-sheet" id="notifSuggestionsSheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>Notifications</h3></div>
        <button class="icon-btn" id="notifSuggestionsClose">✕</button>
      </div>
      <div class="modal-body">
        ${!items.length ? `<p class="tr-note">Aucune notification pour l'instant.</p>` : ""}
        ${nouveaux.length ? `<p class="profil-mini-titre">Nouveau</p>${nouveaux.map(itemHtml).join("")}` : ""}
        ${anciens.length ? `<p class="profil-mini-titre" style="margin-top:14px;">Plus tôt</p>${anciens.map(itemHtml).join("")}` : ""}
      </div>
    </div>
  </div>`;
}

// Photographie des notifications non lues au moment d'ouvrir la cloche (elles sont marquées lues aussitôt).
export function memoriserNonLues() {
  const ids = [
    ...(state.notifInteractionsData || []).filter((n) => !n.vue).map((n) => n.id),
    ...(state.notifAbonnementsData || []).filter((n) => !n.vue).map((n) => n.id),
    ...(state.notifSuggestionsData || []).filter((n) => !n.vue).map((n) => n.id),
    ...relancesNonLues().map((r) => r.id),
  ];
  state.notifNonLuesAuMoment = new Set(ids);
  marquerRelancesVues();
}

// ================= 3. Bouton + discret au défilement =================
let dernierY = 0;
export function suivreDefilement() {
  const y = window.scrollY;
  const cache = y > dernierY + 8 && y > 120 ? true : y < dernierY - 8 ? false : state.fabCache;
  dernierY = y;
  if (cache !== state.fabCache) {
    state.fabCache = cache;
    document.querySelector(".fab-add-btn")?.classList.toggle("fab-cache", !!cache);
  }
}

// ================= écouteurs =================
export function attachUxListeners(ouvrirCommentaires, ouvrirFormulaireComplet) {
  const sur = (sel, fn) => document.querySelectorAll(sel).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); fn(b, e); }));
  // premier pas
  sur("[data-pp-choisir]", (b) => {
    const choix = { ...(state.premierPasChoix || {}) };
    const id = b.dataset.ppChoisir;
    if (id in choix) delete choix[id]; else choix[id] = null;
    setState({ premierPasChoix: choix });
  });
  sur("[data-pp-etoile]", (b) => {
    const [id, s] = b.dataset.ppEtoile.split(":");
    setState({ premierPasChoix: { ...(state.premierPasChoix || {}), [id]: Number(s) * 2 } });
  });
  document.getElementById("ppPasser")?.addEventListener("click", () => { poserDrapeau(); setState({ premierPasFerme: true }); });
  document.getElementById("ppValider")?.addEventListener("click", validerPremierPas);

  // ajout rapide
  const fermerAR = () => setState({ ajoutRapide: null });
  document.getElementById("arFermer")?.addEventListener("click", fermerAR);
  const overlay = document.getElementById("arOverlay");
  overlay?.addEventListener("click", (e) => { if (e.target === overlay) fermerAR(); });
  const champ = document.getElementById("ar-recherche");
  champ?.addEventListener("input", () => {
    state.ajoutRapide.q = champ.value;
    const zone = document.getElementById("ar-resultats");
    if (zone) { zone.innerHTML = resultatsHtml(champ.value); brancherResultats(); }
  });
  const brancherResultats = () => document.querySelectorAll("[data-ar-choisir]").forEach((b) => b.addEventListener("click", () => {
    setState({ ajoutRapide: { ...state.ajoutRapide, choisi: b.dataset.arChoisir } });
  }));
  brancherResultats();
  document.getElementById("arChanger")?.addEventListener("click", () => setState({ ajoutRapide: { ...state.ajoutRapide, choisi: null } }));
  const note = document.getElementById("ar-note");
  note?.addEventListener("input", () => {
    state.ajoutRapide.note = Number(note.value);
    const v = document.getElementById("ar-note-valeur");
    if (v) v.textContent = fmtNote(Number(note.value));
  });
  document.getElementById("ar-chef")?.addEventListener("change", (e) => { state.ajoutRapide.chef = e.target.checked; });
  document.getElementById("arAjouter")?.addEventListener("click", ajouterRapide);
  document.querySelectorAll("[data-ar-mode]").forEach((b) => b.addEventListener("click", () => setState({ ajoutRapide: { ...state.ajoutRapide, mode: b.dataset.arMode } })));
  const pas = (delta) => {
    const ar = state.ajoutRapide; const d = (state.entries || []).find((e) => e.id === ar.choisi);
    const max = d?.episodes || 999;
    setState({ ajoutRapide: { ...ar, episode: Math.min(max, Math.max(1, (ar.episode || 1) + delta)) } });
  };
  document.getElementById("arMoins")?.addEventListener("click", () => pas(-1));
  document.getElementById("arPlus")?.addEventListener("click", () => pas(1));
  document.getElementById("arRemplacer")?.addEventListener("click", async (ev) => {
    const ar = state.ajoutRapide;
    const bouton = ev.currentTarget;
    bouton.disabled = true;
    if (await remplacerDrama(ar.remplace, ar.choisi, ar.episode)) setState({ ajoutRapide: null, activeTab: "liste" });
    else bouton.disabled = false;
  });
  document.getElementById("arRegarder")?.addEventListener("click", async () => {
    const ar = state.ajoutRapide;
    if (await regarderAEpisode(ar.choisi, ar.episode)) setState({ ajoutRapide: null, activeTab: "liste" });
  });
  document.getElementById("arAVoir")?.addEventListener("click", async () => {
    const ar = state.ajoutRapide;
    if (await ajouterAVoirDepuisCatalogue(ar.choisi, { silencieux: true })) {
      const d = (state.entries || []).find((e) => e.id === ar.choisi);
      setState({ ajoutRapide: null });
      showToast(`📌 ${d?.titre || "Drama"} ajouté à ta liste à voir.`);
    }
  });
  document.getElementById("arComplet")?.addEventListener("click", () => {
    const titre = state.ajoutRapide?.q || "";
    state.ajoutRapide = null;
    ouvrirFormulaireComplet(titre);
  });

  // notifications : ouvrir le contenu concerné (et refermer la liste)
  document.querySelectorAll("#notifSuggestionsSheet [data-view-tierlist], #notifSuggestionsSheet [data-open-profil]").forEach((b) =>
    b.addEventListener("click", () => { state.notifSuggestionsOpen = false; }));
  sur("[data-notif-ouvrir]", (b) => {
    const [kind, target, ...reste] = b.dataset.notifOuvrir.split("|");
    setState({ notifSuggestionsOpen: false });
    ouvrirCommentaires(kind, target, reste.join("|"), currentUserId());
  });
}
