// Impressions : quelques mots écrits pendant qu'on regarde un drama, rattachés à l'épisode.
// Partagées avec les membres (fil, ♡, 💬) ou gardées pour soi ; floutées pour qui n'en est pas encore là.
import { state, setState, esc, sb, isLoggedIn, currentUserId, showToast, render, FLOWER_MOTIF_SVG } from './main.js';
import { boutonModeration } from './moderation.js';

const MAX = 280;
const norm = (t) => String(t || "").trim().toLowerCase();

// ---------- données ----------
export async function chargerImpressions() {
  if (!isLoggedIn()) return;
  const [imp, likes, comments] = await Promise.all([
    sb.from("impressions").select("*, profils!impressions_user_id_fkey(pseudo, avatar_url), a_voir!impressions_a_voir_id_fkey(id, titre, poster_url)").order("created_at", { ascending: false }).limit(300),
    sb.from("impression_likes").select("impression_id, user_id"),
    sb.from("impression_comments").select("id, impression_id"),
  ]);
  state.impressions = imp.error ? [] : imp.data || [];
  state.impressionLikes = likes.error ? [] : likes.data || [];
  state.impressionComments = comments.error ? [] : comments.data || [];
}

export const mesImpressions = (aVoirId) => (state.impressions || [])
  .filter((i) => i.user_id === currentUserId() && i.a_voir_id === aVoirId)
  .sort((a, b) => (a.episode ?? 0) - (b.episode ?? 0) || String(a.created_at).localeCompare(String(b.created_at)));

export const mesImpressionsParTitre = (titre) => (state.impressions || [])
  .filter((i) => i.user_id === currentUserId() && norm(i.a_voir?.titre) === norm(titre))
  .sort((a, b) => (a.episode ?? 0) - (b.episode ?? 0));

// ---------- anti-spoiler ----------
// Floutée si je n'ai pas vu ce drama, qu'il est dans ma liste à voir, et que je n'en suis pas encore à cet épisode.
export function estSpoiler(i) {
  if (i.user_id === currentUserId() || !i.episode) return false;
  if ((state.spoilersReveles || []).includes(i.id)) return false;
  const titre = norm(i.a_voir?.titre);
  if ((state.mesEntries || []).some((e) => norm(e.titre) === titre)) return false;
  const moi = (state.aVoir || []).find((a) => a.id === i.a_voir_id || norm(a.titre) === titre);
  if (!moi) return false;
  return (moi.episode_en_cours || 0) < i.episode;
}

// ---------- rendu ----------
const likeCount = (id) => (state.impressionLikes || []).filter((l) => l.impression_id === id).length;
const aLike = (id) => (state.impressionLikes || []).some((l) => l.impression_id === id && l.user_id === currentUserId());
const commentCount = (id) => (state.impressionComments || []).filter((c) => c.impression_id === id).length;

function texteHtml(i) {
  if (estSpoiler(i)) {
    return `<button class="impression-spoiler" data-reveler-spoiler="${esc(i.id)}">
      <span class="impression-floue">${esc(i.contenu)}</span>
      <span class="impression-alerte">⚠️ Spoiler ép. ${esc(i.episode)} — toucher pour lire</span>
    </button>`;
  }
  return `<p class="impression-texte">${esc(i.contenu)}</p>`;
}

export function impressionCardHtml(i) {
  const d = i.a_voir || {};
  const pseudo = i.profils ? i.profils.pseudo : "Utilisateur supprimé";
  const liked = aLike(i.id);
  return `<article class="drama-card fil-carte" style="cursor:default;">
    <div class="card-row" style="align-items:flex-start;">
      ${i.profils && i.profils.avatar_url
        ? `<img src="${esc(i.profils.avatar_url)}" class="tr-person-avatar fil-avatar" data-open-profil="${esc(i.user_id)}">`
        : `<div class="stamp mini motif-flower fil-avatar" data-open-profil="${esc(i.user_id)}">${FLOWER_MOTIF_SVG}</div>`}
      <div class="card-main">
        <p class="tr-person-name" style="cursor:pointer;" data-open-profil="${esc(i.user_id)}">${esc(pseudo)}</p>
        <p class="cast" style="margin-top:1px;">${i.episode ? `en est à l'ép. ${esc(i.episode)} de` : "regarde"} <b style="color:var(--blue-deep);">${esc(d.titre || "un drama")}</b></p>
      </div>
      ${d.poster_url ? `<img src="${esc(d.poster_url)}" class="impression-affiche" alt="">` : ""}
    </div>
    ${texteHtml(i)}
    <div class="card-actions" style="margin-top:8px;">
      <button class="text-btn" data-toggle-like-impression="${esc(i.id)}" data-owner-id="${esc(i.user_id)}" data-titre="${esc(d.titre || "un drama")}" style="${liked ? "color:var(--seal); font-weight:600;" : ""}">${liked ? "♥" : "♡"} ${likeCount(i.id) || ""}</button>
      <button class="text-btn" data-open-comments-impression="${esc(i.id)}" data-owner-id="${esc(i.user_id)}" data-titre="${esc(d.titre || "un drama")}">💬 ${commentCount(i.id) || ""}</button>
      ${boutonModeration("impression", i.id, i.user_id, i.contenu)}
    </div>
  </article>`;
}

// Boutons et journal sur la carte d'un drama en cours.
export function journalHtml(a) {
  const liste = mesImpressions(a.id);
  const ouvert = (state.journauxOuverts || []).includes(a.id);
  return `<div class="impression-outils">
      <button class="text-btn" data-ecrire-impression="${esc(a.id)}" style="font-weight:700; color:var(--blue-deep);">✍️ Un mot ?</button>
      ${liste.length ? `<button class="text-btn" data-journal="${esc(a.id)}">📓 Mon journal (${liste.length}) ${ouvert ? "▴" : "▾"}</button>` : ""}
    </div>
    ${ouvert ? `<ul class="journal">${liste.map((i) => `<li>
      <span class="journal-ep">${i.episode ? `Ép. ${esc(i.episode)}` : "—"}</span>
      <span class="journal-texte">${esc(i.contenu)}${i.prive ? " 🔒" : ""}</span>
      <button class="text-btn danger" data-supprimer-impression="${esc(i.id)}" aria-label="Supprimer">🗑</button>
    </li>`).join("")}</ul>` : ""}`;
}

// Rappel dans le formulaire de note, une fois le drama terminé.
export function rappelImpressionsHtml(titre) {
  const liste = mesImpressionsParTitre(titre);
  if (!liste.length) return "";
  return `<div class="rappel-impressions">
    <p class="profil-mini-titre">📓 Tes impressions pendant le visionnage</p>
    <ul class="journal">${liste.map((i) => `<li><span class="journal-ep">${i.episode ? `Ép. ${esc(i.episode)}` : "—"}</span><span class="journal-texte">${esc(i.contenu)}</span></li>`).join("")}</ul>
  </div>`;
}

export function renderImpressionComposer() {
  const c = state.impressionComposer;
  if (!c) return "";
  return `<div class="modal-overlay" id="impressionOverlay">
    <div class="modal-sheet impression-sheet">
      <div class="impression-entete"><h3>Un mot sur ${esc(c.titre)}</h3><button class="icon-btn" id="impressionFermer">✕</button></div>
      <label class="impression-ep">Épisode <input id="impression-episode" type="number" inputmode="numeric" min="0" value="${esc(c.episode ?? "")}"></label>
      <textarea id="impression-texte" maxlength="${MAX}" rows="4" placeholder="Ce que tu ressens, sans trop en dire…">${esc(c.texte || "")}</textarea>
      <div class="impression-bas">
        <label class="impression-prive"><input type="checkbox" id="impression-prive" ${c.prive ? "checked" : ""}> 🔒 Rien que pour moi</label>
        <span id="impression-compteur">${(c.texte || "").length}/${MAX}</span>
      </div>
      <button class="primary-btn" id="impressionPublier" style="width:100%;">Publier</button>
    </div>
  </div>`;
}

export function renderBulleImpression() {
  const b = state.bulleImpression;
  if (!b) return "";
  return `<div class="bulle-impression">
    <button class="bulle-impression-ouvrir" data-ecrire-impression="${esc(b.aVoirId)}">✍️ Un mot sur l'épisode ${esc(b.episode)} ?</button>
    <button class="bulle-impression-fermer" id="bulleImpressionFermer" aria-label="Fermer">✕</button>
  </div>`;
}

// Petite bulle proposée juste après « +1 épisode » ; disparaît seule.
let minuteurBulle = null;
export function proposerImpression(a) {
  clearTimeout(minuteurBulle);
  state.bulleImpression = { aVoirId: a.id, episode: a.episode_en_cours, titre: a.titre };
  minuteurBulle = setTimeout(() => { if (state.bulleImpression?.aVoirId === a.id) setState({ bulleImpression: null }); }, 7000);
}

// ---------- actions ----------
export function ouvrirComposer(aVoirId) {
  const a = (state.aVoir || []).find((x) => String(x.id) === String(aVoirId));
  if (!a) return;
  clearTimeout(minuteurBulle);
  setState({ bulleImpression: null, impressionComposer: { aVoirId: a.id, titre: a.titre, episode: a.episode_en_cours ?? null, texte: "", prive: false } });
  setTimeout(() => document.getElementById("impression-texte")?.focus(), 50);
}

async function publier() {
  const c = state.impressionComposer;
  const texte = (c?.texte || "").trim();
  if (!texte) { showToast("Écris quelques mots avant de publier."); return; }
  const episode = c.episode === "" || c.episode === null || c.episode === undefined ? null : Number(c.episode);
  try {
    const { data, error } = await sb.from("impressions")
      .insert([{ user_id: currentUserId(), a_voir_id: c.aVoirId, episode, contenu: texte.slice(0, MAX), prive: !!c.prive }])
      .select("*, profils!impressions_user_id_fkey(pseudo, avatar_url), a_voir!impressions_a_voir_id_fkey(id, titre, poster_url)").single();
    if (error) throw error;
    state.impressions = [data, ...(state.impressions || [])];
    setState({ impressionComposer: null });
    showToast(c.prive ? "Impression gardée dans ton journal 🔒" : "Impression partagée avec tes amies ✍️");
  } catch (e) {
    console.error(e);
    showToast("Publication impossible : vérifie ta connexion, puis réessaie.");
  }
}

async function supprimer(id) {
  try {
    const { error } = await sb.from("impressions").delete().eq("id", id).eq("user_id", currentUserId());
    if (error) throw error;
    state.impressions = (state.impressions || []).filter((i) => i.id !== id);
    render();
  } catch (e) {
    console.error(e);
    showToast("Suppression impossible : vérifie ta connexion, puis réessaie.");
  }
}

async function basculerLike(id, ownerId, titre) {
  const uid = currentUserId();
  try {
    if (aLike(id)) {
      const { error } = await sb.from("impression_likes").delete().eq("impression_id", id).eq("user_id", uid);
      if (error) throw error;
      state.impressionLikes = state.impressionLikes.filter((l) => !(l.impression_id === id && l.user_id === uid));
    } else {
      const { error } = await sb.from("impression_likes").insert([{ impression_id: id, user_id: uid }]);
      if (error) throw error;
      state.impressionLikes = [...(state.impressionLikes || []), { impression_id: id, user_id: uid }];
      if (ownerId && ownerId !== uid) {
        await sb.from("notifications_interactions").insert([{ to_user_id: ownerId, from_user_id: uid, interaction_type: "like", target_kind: "impression", target_id: id, titre }]);
      }
    }
    render();
  } catch (e) {
    console.error(e);
    showToast("Action impossible : vérifie ta connexion, puis réessaie.");
  }
}

export function attachImpressionListeners(ouvrirCommentaires) {
  const sur = (sel, fn) => document.querySelectorAll(sel).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); fn(b); }));
  sur("[data-ecrire-impression]", (b) => ouvrirComposer(b.dataset.ecrireImpression));
  sur("[data-journal]", (b) => {
    const o = state.journauxOuverts || [];
    const id = b.dataset.journal;
    setState({ journauxOuverts: o.includes(id) ? o.filter((x) => x !== id) : [...o, id] });
  });
  sur("[data-supprimer-impression]", (b) => supprimer(b.dataset.supprimerImpression));
  sur("[data-reveler-spoiler]", (b) => setState({ spoilersReveles: [...(state.spoilersReveles || []), b.dataset.revelerSpoiler] }));
  sur("[data-toggle-like-impression]", (b) => basculerLike(b.dataset.toggleLikeImpression, b.dataset.ownerId, b.dataset.titre));
  sur("[data-open-comments-impression]", (b) => ouvrirCommentaires("impression", b.dataset.openCommentsImpression, b.dataset.titre, b.dataset.ownerId));
  document.getElementById("bulleImpressionFermer")?.addEventListener("click", () => setState({ bulleImpression: null }));

  const overlay = document.getElementById("impressionOverlay");
  if (!overlay) return;
  const fermer = () => setState({ impressionComposer: null });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) fermer(); });
  document.getElementById("impressionFermer")?.addEventListener("click", fermer);
  const texte = document.getElementById("impression-texte");
  texte?.addEventListener("input", () => {
    state.impressionComposer.texte = texte.value;
    const compteur = document.getElementById("impression-compteur");
    if (compteur) compteur.textContent = `${texte.value.length}/${MAX}`;
  });
  document.getElementById("impression-episode")?.addEventListener("input", (e) => { state.impressionComposer.episode = e.target.value; });
  document.getElementById("impression-prive")?.addEventListener("change", (e) => { state.impressionComposer.prive = e.target.checked; });
  document.getElementById("impressionPublier")?.addEventListener("click", publier);
}
