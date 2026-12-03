// Entre amies : zéro spoiler, réactions rapides, regarder ensemble, invitations, récap du mois.
import { state, setState, esc, sb, isLoggedIn, currentUserId, showToast, render, fmtNote } from './main.js';
import { idsSuivis } from './communaute.js';
import { cachetHtml } from './ambiances.js';

const normTitre = (t) => String(t || "").trim().toLowerCase();
const pseudoDe = (id) => (state.membres || []).find((m) => m.id === id)?.pseudo || "Une amie";

// ================= Où j'en suis d'un drama =================
// fini : je l'ai noté comme vu ; episode : l'épisode atteint s'il est en cours (null sinon).
export function maProgression(dramaId, titre) {
  const vu = (state.mesEntries || []).some((e) => e.id === dramaId || (titre && normTitre(e.titre) === normTitre(titre)));
  if (vu) return { fini: true, episode: null };
  const envie = (state.aVoir || []).find((a) => titre && normTitre(a.titre) === normTitre(titre));
  const ep = envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined ? Number(envie.episode_en_cours) : null;
  return { fini: false, episode: ep };
}

// ================= Zéro spoiler =================
// Un message d'une amie est masqué si elle était plus avancée que moi quand elle l'a écrit.
export function estSpoilerPourMoi(message, moi) {
  if (message.user_id === currentUserId() || moi.fini) return false;
  if ((state.messagesReveles || new Set()).has(message.id)) return false;
  const monEp = moi.episode || 0;
  if (message.fini) return true;
  return message.episode !== null && message.episode !== undefined && Number(message.episode) > monEp;
}
export function etiquetteAvancement(message) {
  if (message.fini) return "a fini";
  if (message.episode !== null && message.episode !== undefined) return `ép. ${message.episode}`;
  return "";
}

// ================= Réactions rapides =================
export const REACTIONS = [
  { cle: "pleure", emoji: "😭", libelle: "J'ai pleuré" },
  { cle: "coeur", emoji: "💗", libelle: "Coup de cœur" },
  { cle: "desaccord", emoji: "🙅", libelle: "Pas d'accord" },
];
export function reactionsHtml(kind, cibleId, { compact = false, lecture = false } = {}) {
  if (!isLoggedIn() || !cibleId) return "";
  const uid = currentUserId();
  const toutes = (state.reactions || []).filter((r) => r.cible_kind === kind && r.cible_id === cibleId);
  // Sur mes propres messages : seulement les réactions reçues, sans boutons.
  if (lecture) {
    const recues = REACTIONS.map((r) => ({ r, liste: toutes.filter((x) => x.reaction === r.cle) })).filter((x) => x.liste.length);
    if (!recues.length) return "";
    return `<span class="reactions compact lecture">${recues.map(({ r, liste }) => `<span class="reaction" title="${r.libelle} : ${esc(liste.map((x) => pseudoDe(x.user_id)).join(", "))}">${r.emoji}<b>${liste.length}</b></span>`).join("")}</span>`;
  }
  return `<span class="reactions ${compact ? "compact" : ""}">${REACTIONS.map((r) => {
    const liste = toutes.filter((x) => x.reaction === r.cle);
    const mienne = liste.some((x) => x.user_id === uid);
    const qui = liste.map((x) => (x.user_id === uid ? "toi" : pseudoDe(x.user_id))).join(", ");
    return `<button type="button" class="reaction ${mienne ? "mienne" : ""}" data-reagir="${kind}|${esc(cibleId)}|${r.cle}" aria-pressed="${mienne}" aria-label="${r.libelle}${qui ? ` : ${esc(qui)}` : ""}" title="${r.libelle}${qui ? ` : ${esc(qui)}` : ""}">${r.emoji}${liste.length ? `<b>${liste.length}</b>` : ""}</button>`;
  }).join("")}</span>`;
}
async function basculerReaction(kind, cibleId, cle) {
  if (!isLoggedIn()) { showToast("Connecte-toi pour réagir."); return; }
  const uid = currentUserId();
  const existante = (state.reactions || []).find((r) => r.user_id === uid && r.cible_kind === kind && r.cible_id === cibleId && r.reaction === cle);
  try {
    if (existante) {
      state.reactions = state.reactions.filter((r) => r !== existante);
      render();
      const { error } = await sb.from("reactions").delete().eq("id", existante.id);
      if (error) throw error;
    } else {
      const { data, error } = await sb.from("reactions").insert([{ user_id: uid, cible_kind: kind, cible_id: cibleId, reaction: cle }]).select().single();
      if (error) throw error;
      state.reactions = [...(state.reactions || []), data];
      render();
    }
  } catch (e) {
    console.error("Erreur réaction", e);
    showToast("Réaction impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ================= Regarder ensemble : progression des amies =================
// Sur la carte « En cours » : où en sont les amies suivies qui regardent le même drama.
export function progressionsAmiesHtml(envie) {
  if (!isLoggedIn()) return "";
  const suivis = idsSuivis();
  const titres = new Map((state.aVoirCatalogue || []).map((a) => [a.id, a.titre]));
  const amies = (state.progressionsAmies || []).filter((p) => suivis.has(p.user_id)
    && (p.a_voir_id === envie.id || normTitre(titres.get(p.a_voir_id)) === normTitre(envie.titre)));
  const finies = (state.notesMembres || []).filter((n) => suivis.has(n.user_id)
    && (state.entries || []).some((d) => d.id === n.drama_id && normTitre(d.titre) === normTitre(envie.titre)));
  if (!amies.length && !finies.length) return "";
  const moi = envie.episode_en_cours || 0;
  const lignes = [
    ...amies.map((p) => {
      const ep = p.episode_en_cours || 0;
      const ecart = ep > moi ? "devant toi" : ep < moi ? "derrière toi" : "au même épisode";
      return `<span class="ensemble-amie"><b>${esc(pseudoDe(p.user_id))}</b> ép. ${esc(ep)} · ${ecart}</span>`;
    }),
    ...finies.filter((n) => !amies.some((p) => p.user_id === n.user_id)).map((n) => `<span class="ensemble-amie"><b>${esc(pseudoDe(n.user_id))}</b> l'a fini${n.note !== null && n.note !== undefined ? ` · ${esc(fmtNote(n.note))}` : ""}</span>`),
  ];
  return `<div class="ensemble-progressions"><span class="ensemble-titre">👭 Avec tes amies</span>${lignes.join("")}</div>`;
}

// ================= Invitations =================
const CLE_INVITATION = "kdrama_invitation";
// À l'ouverture : garde l'invitation reçue par lien (?invite=…) et nettoie l'adresse.
export function lireInvitationDepuisURL() {
  try {
    const params = new URLSearchParams(location.search);
    const inviteur = params.get("invite");
    if (!inviteur || !/^[0-9a-f-]{36}$/i.test(inviteur)) return;
    localStorage.setItem(CLE_INVITATION, inviteur);
    params.delete("invite");
    const reste = params.toString();
    history.replaceState(null, "", location.pathname + (reste ? `?${reste}` : "") + location.hash);
  } catch (e) { /* ignoré */ }
}
// Une fois connectée : abonnement mutuel avec la personne qui a invité.
export async function appliquerInvitation() {
  let inviteur = null;
  try { inviteur = localStorage.getItem(CLE_INVITATION); } catch (e) { return; }
  if (!inviteur || !isLoggedIn()) return;
  try { localStorage.removeItem(CLE_INVITATION); } catch (e) { /* ignoré */ }
  if (inviteur === currentUserId()) return;
  try {
    const { data, error } = await sb.rpc("kdrama_accepter_invitation", { inviteur });
    if (error) throw error;
    if (data) {
      const { data: profil } = await sb.from("profils").select("pseudo").eq("id", inviteur).single();
      showToast(`Vous vous suivez maintenant, ${profil?.pseudo || "ton amie"} et toi 💗`, 5000);
    }
  } catch (e) {
    console.error("Erreur invitation", e);
  }
}
export function lienInvitation() {
  const base = location.origin + location.pathname.replace(/index\.html$/, "");
  return isLoggedIn() ? `${base}?invite=${currentUserId()}` : base;
}

// ================= Récap du mois =================
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
// Pendant la première semaine du mois, on montre le mois qui vient de finir.
export function moisDuRecap(maintenant = new Date()) {
  const d = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1);
  if (maintenant.getDate() <= 7) d.setMonth(d.getMonth() - 1);
  return { annee: d.getFullYear(), mois: d.getMonth(), nom: MOIS[d.getMonth()] };
}
export function calculerRecap({ annee, mois }) {
  const dansLeMois = (v) => { if (!v) return false; const d = new Date(v); return d.getFullYear() === annee && d.getMonth() === mois; };
  const finis = (state.mesEntries || []).filter((e) => dansLeMois(e.date_visionnage));
  const minutes = finis.reduce((s, e) => s + (Number(e.episodes) || 0) * (Number(e.duree) || 0), 0);
  const compte = new Map();
  finis.forEach((e) => [e.acteur, e.actrice].join(",").split(",").map((n) => n.trim()).filter(Boolean)
    .forEach((n) => compte.set(n, (compte.get(n) || 0) + 1)));
  const acteur = [...compte.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const uid = currentUserId();
  const parDrama = new Map();
  (state.dramaComments || []).filter((c) => dansLeMois(c.created_at) && c.user_id === uid)
    .forEach((c) => parDrama.set(c.drama_id, (parDrama.get(c.drama_id) || 0) + 1));
  const plusDiscute = [...parDrama.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const dramaDiscute = plusDiscute ? (state.entries || []).find((d) => d.id === plusDiscute[0]) : null;
  const notes = finis.map((e) => Number(e.note)).filter((n) => !Number.isNaN(n) && n > 0);
  const prefere = finis.slice().sort((a, b) => (Number(b.note) || 0) - (Number(a.note) || 0))[0] || null;
  return {
    finis, heures: Math.round(minutes / 60), acteur: acteur ? { nom: acteur[0], nb: acteur[1] } : null,
    discute: dramaDiscute ? { titre: dramaDiscute.titre, nb: plusDiscute[1] } : null,
    moyenne: notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null, prefere,
  };
}
export function boutonRecapHtml() {
  if (!isLoggedIn()) return "";
  const m = moisDuRecap();
  return `<button type="button" class="recap-ouvrir" data-recap-ouvrir="1">📅 Mon récap de ${m.nom}</button>`;
}
export function renderRecap() {
  if (!state.recapOuvert) return "";
  const m = moisDuRecap();
  const r = calculerRecap(m);
  const vide = r.finis.length === 0;
  return `<div class="modal-overlay" id="recapOverlay" data-recap-fermer="1">
    <div class="modal-sheet recap-sheet" role="dialog" aria-label="Mon récap de ${m.nom}">
      <div class="recap-haut">
        <img src="./images/branche-oiseau.svg" alt="" aria-hidden="true" class="recap-branche">
        <p class="recap-surtitre">Mon mois en k-dramas</p>
        <h3>${m.nom.charAt(0).toUpperCase() + m.nom.slice(1)} ${m.annee}</h3>
        <button class="icon-btn recap-fermer" data-recap-fermer="1" aria-label="Fermer">✕</button>
      </div>
      <div class="modal-body recap-corps recap-lettre">
        ${vide ? `<p class="recap-vide">Aucun drama terminé en ${m.nom}. Le prochain récap t'attend !</p>` : `
        <p class="recap-salut">Chères amies,</p>
        <div class="recap-grille">
          <div class="recap-case"><span class="v">${r.finis.length}</span><span class="l">drama${r.finis.length > 1 ? "s" : ""} terminé${r.finis.length > 1 ? "s" : ""}</span></div>
          <div class="recap-case"><span class="v">${r.heures}</span><span class="l">heure${r.heures > 1 ? "s" : ""} de visionnage</span></div>
        </div>
        ${r.prefere ? `<p class="recap-ligne"><span>Ton préféré</span><b>${esc(r.prefere.titre)}${r.prefere.note ? ` · ${esc(fmtNote(Number(r.prefere.note)))}` : ""}</b></p>` : ""}
        ${r.acteur ? `<p class="recap-ligne"><span>Ton acteur ou actrice du mois</span><b>${esc(r.acteur.nom)}${r.acteur.nb > 1 ? ` · ${r.acteur.nb} dramas` : ""}</b></p>` : ""}
        ${r.discute ? `<p class="recap-ligne"><span>Le drama dont tu as le plus parlé</span><b>${esc(r.discute.titre)} · ${r.discute.nb} message${r.discute.nb > 1 ? "s" : ""}</b></p>` : ""}
        ${r.moyenne !== null ? `<p class="recap-ligne"><span>Ta note moyenne</span><b>${esc(fmtNote(Math.round(r.moyenne * 10) / 10))}</b></p>` : ""}
        <p class="recap-liste">${r.finis.map((e) => esc(e.titre)).join(" · ")}</p>
        <div class="recap-signature"><span>${esc((state.profil && state.profil.pseudo) || "")}</span>${cachetHtml(state.profil && state.profil.pseudo)}</div>
        <button type="button" class="primary-btn recap-partager" data-recap-partager="1">Partager mon récap</button>`}
      </div>
    </div>
  </div>`;
}
async function partagerRecap() {
  const m = moisDuRecap();
  const r = calculerRecap(m);
  const lignes = [
    `Mon mois de ${m.nom} en k-dramas 📺`,
    `${r.finis.length} drama${r.finis.length > 1 ? "s" : ""} terminé${r.finis.length > 1 ? "s" : ""}, ${r.heures} h de visionnage`,
    r.prefere ? `Mon préféré : ${r.prefere.titre}` : "",
    r.acteur ? `Mon acteur ou actrice du mois : ${r.acteur.nom}` : "",
    r.discute ? `Le drama dont j'ai le plus parlé : ${r.discute.titre}` : "",
  ].filter(Boolean);
  const url = lienInvitation();
  if (navigator.share) {
    try { await navigator.share({ title: "Mon récap KDRAMAtic", text: lignes.join("\n"), url }); } catch (e) { /* partage annulé */ }
    return;
  }
  try { await navigator.clipboard.writeText(`${lignes.join("\n")}\n${url}`); showToast("Récap copié !"); } catch (e) { showToast("Partage impossible sur cet appareil."); }
}

// ================= Écouteurs (délégués, posés une seule fois) =================
let installe = false;
export function installerEcouteursEnsemble() {
  if (installe) return;
  installe = true;
  document.addEventListener("click", (e) => {
    const reagir = e.target.closest("[data-reagir]");
    if (reagir) {
      e.stopPropagation();
      const [kind, id, cle] = reagir.dataset.reagir.split("|");
      basculerReaction(kind, id, cle);
      return;
    }
    const reveler = e.target.closest("[data-reveler-message]");
    if (reveler) {
      e.stopPropagation();
      state.messagesReveles = new Set([...(state.messagesReveles || []), reveler.dataset.revelerMessage]);
      render();
      return;
    }
    if (e.target.closest("[data-recap-ouvrir]")) { setState({ recapOuvert: true }); return; }
    if (e.target.closest("[data-recap-partager]")) { partagerRecap(); return; }
    const fermer = e.target.closest("[data-recap-fermer]");
    if (fermer && (fermer.id !== "recapOverlay" || e.target === fermer)) setState({ recapOuvert: false });
  }, true);
}
