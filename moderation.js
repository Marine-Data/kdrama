// Signaler, bloquer, modérer.
// Bloquer : la personne ne peut plus me suivre, me suggérer, me notifier ni commenter mes contenus (règles de la base),
// et je ne vois plus ce qu'elle publie. Signaler : l'administration reçoit le contenu et le motif.
import { state, setState, esc, sb, isLoggedIn, currentUserId, showToast, render } from './main.js';

const MOTIFS = ["Harcèlement ou insulte", "Contenu inapproprié", "Spoiler non signalé", "Faux compte ou usurpation", "Autre"];
const LIBELLES = {
  profil: "un profil", avis: "un avis", impression: "une impression", tierlist: "une tierlist",
};
const libelle = (kind) => LIBELLES[kind] || "un commentaire";

// ---------- données ----------
export async function chargerModeration() {
  if (!isLoggedIn()) return;
  const [blocs, admin] = await Promise.all([
    sb.from("blocages").select("bloque_id"),
    sb.rpc("kdrama_est_admin"),
  ]);
  state.blocages = blocs.error ? [] : (blocs.data || []).map((b) => b.bloque_id);
  state.estAdmin = !admin.error && admin.data === true;
  if (state.estAdmin) await Promise.all([chargerSignalements(), import('./avis.js').then((m) => m.chargerAvisRecus())]);
}

async function chargerSignalements() {
  const { data, error } = await sb.from("signalements").select("*").eq("traite", false).order("created_at", { ascending: false });
  state.signalements = error ? [] : data || [];
}

export const estBloque = (userId) => (state.blocages || []).includes(userId);

// ---------- bouton ⋯ ----------
export function boutonModeration(kind, id, userId, extrait = "") {
  if (!isLoggedIn() || !userId || userId === currentUserId()) return "";
  const charge = encodeURIComponent(JSON.stringify({ kind, id, userId, extrait: String(extrait || "").slice(0, 300) }));
  return `<button class="btn-moderation" data-moderation="${charge}" aria-label="Plus d'options">⋯</button>`;
}

const pseudoDe = (id) => (state.membres || []).find((m) => m.id === id)?.pseudo || "cette personne";

export function renderMenuModeration() {
  const m = state.menuModeration;
  if (!m) return "";
  const pseudo = esc(pseudoDe(m.userId));
  const corps = m.etape === "motif"
    ? `<p class="tr-note" style="margin:0 0 8px;">Pourquoi signales-tu ${libelle(m.kind)} ? Seule l'administration voit ton signalement ; la personne concernée n'est pas prévenue.</p>
       ${MOTIFS.map((motif) => `<button class="menu-moderation-option" data-motif="${esc(motif)}">${esc(motif)}</button>`).join("")}`
    : `<button class="menu-moderation-option" id="modSignaler">🚩 Signaler ${m.kind === "profil" ? `le profil de ${pseudo}` : libelle(m.kind)}</button>
       ${estBloque(m.userId)
         ? `<button class="menu-moderation-option" id="modDebloquer">✅ Débloquer ${pseudo}</button>`
         : `<button class="menu-moderation-option danger" id="modBloquer">🚫 Bloquer ${pseudo}</button>
            <p class="tr-note" style="margin:4px 0 0;">${pseudo} ne pourra plus te suivre, te commenter ni te suggérer de dramas, et tu ne verras plus ses publications. Cette personne n'en est pas prévenue.</p>`}`;
  return `<div class="modal-overlay" id="modOverlay" style="z-index:95;">
    <div class="modal-sheet menu-moderation">
      ${corps}
      <button class="text-btn" id="modAnnuler" style="margin-top:6px;">Annuler</button>
    </div>
  </div>`;
}

async function signaler(motif) {
  const m = state.menuModeration;
  try {
    const { error } = await sb.from("signalements").insert([{
      auteur_id: currentUserId(), cible_kind: m.kind, cible_id: m.id, cible_user_id: m.userId, extrait: m.extrait || null, motif,
    }]);
    if (error) throw error;
    setState({ menuModeration: null });
    showToast("Merci, c'est signalé. L'administration va regarder.");
  } catch (e) {
    console.error(e);
    showToast("Signalement impossible : vérifie ta connexion, puis réessaie.");
  }
}

async function bloquer(oui) {
  const m = state.menuModeration;
  try {
    if (oui) {
      const { error } = await sb.rpc("kdrama_bloquer", { cible: m.userId });
      if (error) throw error;
      state.blocages = [...new Set([...(state.blocages || []), m.userId])];
      state.abonnements = (state.abonnements || []).filter((a) => !((a.follower_id === m.userId && a.followed_id === currentUserId()) || (a.follower_id === currentUserId() && a.followed_id === m.userId)));
    } else {
      const { error } = await sb.from("blocages").delete().eq("bloqueur_id", currentUserId()).eq("bloque_id", m.userId);
      if (error) throw error;
      state.blocages = (state.blocages || []).filter((id) => id !== m.userId);
    }
    const pseudo = pseudoDe(m.userId);
    setState({ menuModeration: null, entryCommentModal: null });
    showToast(oui ? `${pseudo} est bloqué·e.` : `${pseudo} est débloqué·e.`);
  } catch (e) {
    console.error(e);
    showToast("Action impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ---------- écran Signalements (administration) ----------
export function boutonSignalementsAdmin() {
  if (!state.estAdmin) return "";
  const n = new Set((state.signalements || []).map((s) => `${s.cible_kind}|${s.cible_id}`)).size;
  return `<button class="text-btn" id="ouvrirSignalementsBtn" style="font-weight:700; color:var(--seal);">🚩 Signalements${n ? ` (${n})` : ""}</button>`;
}

export function renderSignalements() {
  if (!state.signalementsOuvert) return "";
  const groupes = new Map();
  for (const s of state.signalements || []) {
    const cle = `${s.cible_kind}|${s.cible_id}`;
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(s);
  }
  return `<div class="modal-overlay" id="signalementsOverlay">
    <div class="modal-sheet">
      <div class="modal-header"><div style="flex:1;"><h3>Signalements</h3></div><button class="icon-btn" id="signalementsFermer">✕</button></div>
      <div class="modal-body">
        ${!groupes.size ? `<p class="tr-note">Aucun signalement à traiter.</p>` : [...groupes.values()].map((liste) => {
          const s = liste[0];
          return `<article class="signalement">
            <p class="profil-mini-titre">${esc(libelle(s.cible_kind.replace(/^commentaire:.*/, "commentaire")).replace(/^./, (c) => c.toUpperCase()))} de ${esc(pseudoDe(s.cible_user_id))} · ${liste.length} signalement${liste.length > 1 ? "s" : ""}</p>
            ${s.extrait ? `<blockquote>${esc(s.extrait)}</blockquote>` : ""}
            <p class="tr-note" style="margin:4px 0;">Motifs : ${[...new Set(liste.map((x) => x.motif))].map(esc).join(", ")} — par ${[...new Set(liste.map((x) => pseudoDe(x.auteur_id)))].map(esc).join(", ")}</p>
            <div class="card-actions">
              <button class="text-btn danger" data-moderer="${esc(s.id)}:1">${s.cible_kind === "profil" ? "Effacer bio et photo" : "Retirer le contenu"}</button>
              <button class="text-btn" data-moderer="${esc(s.id)}:0">Classer sans suite</button>
              <button class="text-btn" data-open-profil="${esc(s.cible_user_id)}">Voir le profil</button>
            </div>
          </article>`;
        }).join("")}
      </div>
    </div>
  </div>`;
}

async function moderer(id, retirer) {
  try {
    const { error } = await sb.rpc("kdrama_moderer", { p_signalement: id, p_retirer: retirer });
    if (error) throw error;
    await chargerSignalements();
    render();
    showToast(retirer ? "Contenu retiré." : "Signalement classé.");
  } catch (e) {
    console.error(e);
    showToast("Action impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ---------- écouteurs ----------
export function attachModerationListeners() {
  document.querySelectorAll("[data-moderation]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    setState({ menuModeration: { ...JSON.parse(decodeURIComponent(b.dataset.moderation)), etape: "choix" } });
  }));
  const fermer = () => setState({ menuModeration: null });
  document.getElementById("modAnnuler")?.addEventListener("click", fermer);
  const ov = document.getElementById("modOverlay");
  ov?.addEventListener("click", (e) => { if (e.target === ov) fermer(); });
  document.getElementById("modSignaler")?.addEventListener("click", () => setState({ menuModeration: { ...state.menuModeration, etape: "motif" } }));
  document.querySelectorAll("[data-motif]").forEach((b) => b.addEventListener("click", () => signaler(b.dataset.motif)));
  document.getElementById("modBloquer")?.addEventListener("click", () => bloquer(true));
  document.getElementById("modDebloquer")?.addEventListener("click", () => bloquer(false));

  document.getElementById("ouvrirSignalementsBtn")?.addEventListener("click", async () => { await chargerSignalements(); setState({ signalementsOuvert: true }); });
  document.getElementById("signalementsFermer")?.addEventListener("click", () => setState({ signalementsOuvert: false }));
  document.querySelectorAll("[data-moderer]").forEach((b) => b.addEventListener("click", () => {
    const [id, r] = b.dataset.moderer.split(":");
    moderer(id, r === "1");
  }));
  document.querySelectorAll("#signalementsOverlay [data-open-profil]").forEach((b) => b.addEventListener("click", () => { state.signalementsOuvert = false; }));
}
