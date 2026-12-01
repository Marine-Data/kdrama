// Communauté : fil d'activité (abonnements ou tout le monde, dramas vus, regroupements,
// classement de la semaine) et onglet « Amies » (en ce moment, suggestions par accord des goûts).
import { state, setState, esc, sb, isLoggedIn, currentUserId, fmtNote, FLOWER_MOTIF_SVG, BADGE_CHEF } from './main.js';
import {
  avisCardHtml, aVoirActiviteCardHtml, tierlistActiviteCardHtml, cadeauActiviteCardHtml,
  hasLikedVisionnage, getVisionnageLikeCount, getVisionnageCommentCount, isFollowing,
} from './social.js';
import { stampHtml } from './catalogue.js';
import { chargerImpressions, impressionCardHtml } from './impressions.js';
import { chargerModeration, estBloque } from './moderation.js';
import { EVENTAIL_MINI } from './icones.js';

const SEMAINE_MS = 7 * 24 * 3600 * 1000;
const GROUPE_MS = 12 * 3600 * 1000;

// ---------- données ----------
async function lire(requete, cle, defaut = []) {
  try {
    const { data, error } = await requete;
    if (error) throw error;
    state[cle] = data || defaut;
  } catch (e) {
    console.error(`Erreur chargement ${cle}`, e);
    state[cle] = defaut;
  }
}

export async function chargerFilEnrichi() {
  if (!isLoggedIn()) return;
  const depuis = new Date(Date.now() - SEMAINE_MS);
  const reactions = { likesVisionnage: [], commentsVisionnage: [], likesAVoir: [], commentsAVoir: [] };
  await Promise.all([
    chargerImpressions(),
    chargerModeration(),
    lire(sb.from("mes_visionnages")
      .select("id, user_id, drama_id, note, chef_doeuvre, created_at, profils(pseudo, avatar_url), dramas(titre, titre_kr, poster_url, annee)")
      .order("created_at", { ascending: false }).limit(200), "activitesVisionnages"),
    lire(sb.from("mes_visionnages").select("id, user_id, drama_id, note, chef_doeuvre, created_at").limit(10000), "notesMembres"),
    lire(sb.from("drama_comments").select("id, drama_id, user_id, created_at").limit(10000), "dramaComments"),
    lire(sb.from("mes_a_voir").select("user_id, a_voir_id, episode_en_cours, episodes_total").not("episode_en_cours", "is", null).limit(5000), "progressionsAmies"),
    lire(sb.from("reactions").select("id, user_id, cible_kind, cible_id, reaction").limit(10000), "reactions"),
    lire(sb.from("profils").select("id, pseudo, avatar_url").limit(1000), "membres"),
    lire(sb.from("avis_comments").select("id, avis_id"), "avisComments"),
    lire(sb.from("scores_quiz").select("user_id, score_total, date_quiz").gte("date_quiz", depuis.toISOString().slice(0, 10)), "scoresQuizSemaine"),
    lire(sb.from("scores_ost").select("user_id, score, date_partie").gte("date_partie", depuis.toISOString()), "scoresOstSemaine"),
    ...[
      ["mes_visionnages_likes", "visionnage_id, user_id", "likesVisionnage"],
      ["mes_visionnages_comments", "id, visionnage_id", "commentsVisionnage"],
      ["mes_a_voir_likes", "mes_a_voir_id, user_id", "likesAVoir"],
      ["mes_a_voir_comments", "id, mes_a_voir_id", "commentsAVoir"],
    ].map(async ([table, cols, cle]) => {
      const { data, error } = await sb.from(table).select(cols);
      if (!error) reactions[cle] = data || [];
    }),
  ]);
  state.reactionsFil = reactions;
}

// ---------- fil ----------
const auteur = (e) => e.type === "cadeau" ? e.data.user_id : e.data.user_id;

function entreesBrutes() {
  const avisParCle = new Set((state.avis || []).map((a) => `${a.user_id}|${a.drama_id}`));
  return [
    ...(state.avis || []).map((a) => ({ type: "avis", date: a.created_at, data: a })),
    ...(state.activitesAVoir || []).map((m) => ({ type: "a_voir", date: m.created_at, data: m })),
    ...(state.tierlists || []).filter((t) => t.est_publique).map((t) => ({ type: "tierlist", date: t.created_at, data: t })),
    ...(state.activitesCadeaux || []).map((c) => ({ type: "cadeau", date: c.created_at, data: c })),
    ...(state.impressions || []).filter((i) => !i.prive).map((i) => ({ type: "impression", date: i.created_at, data: i })),
    // Un drama vu qui a déjà un avis écrit n'apparaît qu'une fois : par son avis.
    ...(state.activitesVisionnages || []).filter((v) => v.dramas && !avisParCle.has(`${v.user_id}|${v.drama_id}`))
      .map((v) => ({ type: "visionnage", date: v.created_at, data: v })),
  ].sort((x, y) => new Date(y.date) - new Date(x.date));
}

export function idsSuivis() {
  const uid = currentUserId();
  return new Set((state.abonnements || []).filter((a) => a.follower_id === uid).map((a) => a.followed_id));
}

// ---------- conversations : derniers messages vus, par drama (sur ce téléphone) ----------
const CLE_CONVERSATIONS_VUES = "kdrama_conversations_vues";
function conversationsVues() {
  try { return JSON.parse(localStorage.getItem(CLE_CONVERSATIONS_VUES) || "{}") || {}; } catch (e) { return {}; }
}
export function marquerConversationVue(dramaId) {
  try { const v = conversationsVues(); v[dramaId] = Date.now(); localStorage.setItem(CLE_CONVERSATIONS_VUES, JSON.stringify(v)); } catch (e) { /* ignoré */ }
}
// Messages des amies arrivés depuis ma dernière ouverture de la conversation.
export function nouveauxMessagesConversation(dramaId) {
  const uid = currentUserId(); const suivis = idsSuivis();
  const vu = conversationsVues()[dramaId] || 0;
  return (state.dramaComments || []).filter((c) => c.drama_id === dramaId && c.user_id !== uid && suivis.has(c.user_id)
    && new Date(c.created_at).getTime() > vu).length;
}

// ---------- relances : une amie vient de terminer un drama que j'ai vu ----------
const CLE_RELANCES_VUES = "kdrama_relances_vues_le";
const RELANCE_MS = 14 * 24 * 3600 * 1000;
function relancesVuesLe() {
  try { return Number(localStorage.getItem(CLE_RELANCES_VUES) || 0); } catch (e) { return 0; }
}
export function relancesAmies() {
  if (!isLoggedIn()) return [];
  const uid = currentUserId();
  const suivis = idsSuivis();
  const mes = new Map((state.mesEntries || []).map((e) => [e.id, e]));
  const limite = Date.now() - RELANCE_MS;
  return (state.notesMembres || [])
    .filter((n) => n.user_id !== uid && suivis.has(n.user_id) && mes.has(n.drama_id) && !estBloque(n.user_id)
      && n.created_at && new Date(n.created_at).getTime() > limite)
    .map((n) => ({ id: `relance-${n.id}`, date: n.created_at, n, moi: mes.get(n.drama_id) }));
}
export function relancesNonLues() {
  const vu = relancesVuesLe();
  return relancesAmies().filter((r) => new Date(r.date).getTime() > vu);
}
export function marquerRelancesVues() {
  try { localStorage.setItem(CLE_RELANCES_VUES, String(Date.now())); } catch (e) { /* ignoré */ }
}

// Regroupe les ajouts « à voir » et les dramas vus d'une même personne, à la suite, sur 12 heures.
export function regrouper(entrees) {
  const sortie = [];
  for (const e of entrees) {
    const prec = sortie[sortie.length - 1];
    const groupable = e.type === "a_voir" || e.type === "visionnage";
    if (groupable && prec && prec.type === "groupe" && prec.sousType === e.type && prec.user === auteur(e)
        && new Date(prec.items[0].date) - new Date(e.date) <= GROUPE_MS) {
      prec.items.push(e);
    } else if (groupable && prec && prec.type === e.type && auteur(prec) === auteur(e)
        && new Date(prec.date) - new Date(e.date) <= GROUPE_MS) {
      sortie[sortie.length - 1] = { type: "groupe", sousType: e.type, user: auteur(e), date: prec.date, items: [prec, e] };
    } else {
      sortie.push(e);
    }
  }
  return sortie;
}

export function entreesDuFil() {
  const mode = state.filMode === "tous" ? "tous" : "abonnements";
  let entrees = entreesBrutes().filter((e) => !estBloque(auteur(e)));
  if (mode === "abonnements") {
    const suivis = idsSuivis();
    suivis.add(currentUserId());
    entrees = entrees.filter((e) => suivis.has(auteur(e)));
  }
  return regrouper(entrees);
}

function avatarHtml(profil, userId) {
  return profil && profil.avatar_url
    ? `<img src="${esc(profil.avatar_url)}" class="tr-person-avatar fil-avatar" data-open-profil="${esc(userId)}">`
    : `<div class="stamp mini motif-flower fil-avatar" data-open-profil="${esc(userId)}">${FLOWER_MOTIF_SVG}</div>`;
}

export function visionnageCardHtml(v) {
  const drama = v.dramas || {};
  const pseudo = v.profils ? v.profils.pseudo : "Utilisateur supprimé";
  const liked = hasLikedVisionnage(v.id);
  const likeCount = getVisionnageLikeCount(v.id);
  const commentCount = getVisionnageCommentCount(v.id);
  return `<article class="drama-card fil-carte" style="cursor:default;">
    <div class="card-row" style="align-items:flex-start;">
      ${avatarHtml(v.profils, v.user_id)}
      <div class="card-main">
        <p class="tr-person-name" style="cursor:pointer;" data-open-profil="${esc(v.user_id)}">${esc(pseudo)}</p>
        <p class="cast" style="margin-top:1px;">a vu <b data-drama-titre="${esc(drama.titre)}" style="cursor:pointer; color:var(--blue-deep);">${esc(drama.titre || "un drama")}</b>${drama.annee ? ` (${esc(drama.annee)})` : ""}</p>
        ${v.chef_doeuvre ? BADGE_CHEF : ""}
      </div>
      ${v.note !== null && v.note !== undefined ? stampHtml(v.note, true) : ""}
    </div>
    <div class="card-actions" style="margin-top:8px;">
      <button class="text-btn" data-toggle-like-visionnage="${esc(v.id)}" data-owner-id="${esc(v.user_id)}" data-titre="${esc(drama.titre || "un drama")}" style="${liked ? "color:var(--seal); font-weight:600;" : ""}">${liked ? "♥" : "♡"} ${likeCount > 0 ? likeCount : ""}</button>
      <button class="text-btn" data-open-comments-visionnage="${esc(v.id)}" data-owner-id="${esc(v.user_id)}" data-titre="${esc(drama.titre || "un drama")}">💬 ${commentCount > 0 ? commentCount : ""}</button>
    </div>
  </article>`;
}

function groupeCardHtml(g) {
  const premier = g.items[0].data;
  const pseudo = premier.profils ? premier.profils.pseudo : "Utilisateur supprimé";
  const cle = `${g.sousType}|${g.user}|${g.items[0].date}`;
  const ouvert = (state.filGroupesOuverts || []).includes(cle);
  const titreDe = (e) => (e.type === "a_voir" ? e.data.a_voir : e.data.dramas) || {};
  const verbe = g.sousType === "a_voir" ? `a ajouté ${g.items.length} dramas à sa liste à voir` : `a vu ${g.items.length} dramas`;
  return `<article class="drama-card fil-carte" style="cursor:default;">
    <div class="card-row" style="align-items:flex-start;">
      ${avatarHtml(premier.profils, g.user)}
      <div class="card-main">
        <p class="tr-person-name" style="cursor:pointer;" data-open-profil="${esc(g.user)}">${esc(pseudo)}</p>
        <p class="cast" style="margin-top:1px;">${verbe}</p>
      </div>
    </div>
    <div class="fil-mini-affiches">
      ${g.items.map((e) => {
        const d = titreDe(e);
        const chef = e.type === "visionnage" && e.data.chef_doeuvre;
        return `<button class="fil-mini ${chef ? "est-chef" : ""}" data-drama-titre="${esc(d.titre)}" title="${esc(d.titre)}">
          ${chef ? `<span class="couronne">${EVENTAIL_MINI}</span>` : ""}
          ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="">` : `<span class="fil-mini-vide">${esc((d.titre || "?").slice(0, 14))}</span>`}
          ${e.type === "visionnage" && e.data.note !== null && e.data.note !== undefined ? `<span class="profil-pastille">${esc(fmtNote(e.data.note))}</span>` : ""}
        </button>`;
      }).join("")}
    </div>
    <button class="text-btn fil-deplier" data-fil-groupe="${esc(cle)}">${ouvert ? "Masquer le détail ▴" : "Voir le détail et réagir ▾"}</button>
    ${ouvert ? `<div class="fil-groupe-detail">${g.items.map(carteHtml).join("")}</div>` : ""}
  </article>`;
}

function carteHtml(e) {
  if (e.type === "groupe") return groupeCardHtml(e);
  if (e.type === "avis") return avisCardHtml(e.data);
  if (e.type === "tierlist") return tierlistActiviteCardHtml(e.data);
  if (e.type === "cadeau") return cadeauActiviteCardHtml(e.data);
  if (e.type === "visionnage") return visionnageCardHtml(e.data);
  if (e.type === "impression") return impressionCardHtml(e.data);
  return aVoirActiviteCardHtml(e.data);
}

// Points de la semaine (quiz du jour + OST Challenge) parmi les personnes du fil.
export function classementSemaine(cercle) {
  const points = new Map();
  const ajouter = (uid, pts) => { if (cercle && !cercle.has(uid)) return; points.set(uid, (points.get(uid) || 0) + (Number(pts) || 0)); };
  (state.scoresQuizSemaine || []).forEach((s) => ajouter(s.user_id, s.score_total));
  (state.scoresOstSemaine || []).forEach((s) => ajouter(s.user_id, s.score));
  return [...points.entries()].sort((a, b) => b[1] - a[1]).map(([uid, pts], i) => ({ uid, pts, rang: i + 1 }));
}

function classementHtml(mode) {
  const cercle = mode === "tous" ? null : new Set([...idsSuivis(), currentUserId()]);
  const classement = classementSemaine(cercle);
  if (classement.length < 2) return "";
  const membres = new Map((state.membres || []).map((m) => [m.id, m]));
  const moi = classement.find((c) => c.uid === currentUserId());
  const medailles = ["🥇", "🥈", "🥉"];
  return `<article class="drama-card fil-classement" style="cursor:default;">
    <p class="profil-mini-titre">🏆 Classement de la semaine ${mode === "tous" ? "" : "entre amies"}</p>
    ${classement.slice(0, 3).map((c) => `<div class="fil-classement-ligne ${c.uid === currentUserId() ? "est-moi" : ""}" data-open-profil="${esc(c.uid)}">
      <span>${medailles[c.rang - 1]}</span><span class="fil-classement-nom">${esc(membres.get(c.uid)?.pseudo || "Membre")}</span><span class="fil-classement-pts">${c.pts} pts</span>
    </div>`).join("")}
    ${moi && moi.rang > 3 ? `<p class="tr-note" style="margin:6px 0 0;">Tu es ${moi.rang}e avec ${moi.pts} pts.</p>` : ""}
    ${!moi ? `<p class="tr-note" style="margin:6px 0 0;">Tu n'as pas encore joué cette semaine.</p>` : ""}
    <button class="text-btn" data-tab="quiz" style="margin-top:6px; font-weight:700; color:var(--blue-deep);">🧠 Jouer au quiz du jour</button>
  </article>`;
}

export function renderFilView() {
  if (!isLoggedIn()) {
    return `<div class="trends-wrap"><div class="empty-state">
      <p>Connecte-toi pour voir le fil de la communauté, publier des avis et suivre d'autres fans.</p>
      <button class="primary-btn" id="goToAuthBtn" style="margin-top:6px;">Se connecter / S'inscrire</button>
    </div></div>`;
  }
  const mode = state.filMode === "tous" ? "tous" : "abonnements";
  const entrees = entreesDuFil();
  const neSuitPersonne = idsSuivis().size === 0;
  let corps;
  if (state.chargementSocial && !entrees.length) {
    corps = `<div class="squelette-liste">${'<div class="squelette-carte"><span class="squelette-rond"></span><span class="squelette-lignes"><i></i><i></i></span></div>'.repeat(4)}</div>`;
  } else if (mode === "abonnements" && neSuitPersonne) {
    corps = `<div class="empty-state"><p>Tu ne suis encore personne : ton fil montrera ici l'activité de tes amies.</p>
      <button class="primary-btn" data-tab="abonnements" style="margin-top:6px;">Trouver des amies</button></div>`;
  } else if (!entrees.length) {
    corps = `<div class="empty-state"><p>Aucune activité pour l'instant. Note un drama ou ajoute-en un : ton fil s'animera avec les avis de tes amies.</p></div>`;
  } else {
    corps = entrees.map(carteHtml).join("");
  }
  return `<main class="kt-list" style="padding-top:14px;">
    <div class="profil-segment">
      <button class="${mode === "abonnements" ? "active" : ""}" data-fil-mode="abonnements">Mes abonnements</button>
      <button class="${mode === "tous" ? "active" : ""}" data-fil-mode="tous">Tout le monde</button>
    </div>
    ${classementHtml(mode)}
    ${corps}
  </main>`;
}

// ---------- amies ----------
export function accordAvec(userId) {
  const miennes = new Map((state.mesEntries || []).map((e) => [e.id, e.note === null || e.note === undefined || e.note === "" ? null : Number(e.note)]));
  const siennes = (state.notesMembres || []).filter((n) => n.user_id === userId);
  const communs = siennes.filter((n) => miennes.has(n.drama_id));
  const paires = communs.filter((n) => n.note !== null && miennes.get(n.drama_id) !== null)
    .map((n) => Math.abs(Number(n.note) - miennes.get(n.drama_id)));
  const accord = paires.length >= 3 ? Math.max(0, Math.min(100, Math.round(100 - (paires.reduce((s, x) => s + x, 0) / paires.length) * 10))) : null;
  return { communs: communs.length, accord };
}

export function suggestionsAmies() {
  const uid = currentUserId();
  return (state.membres || [])
    .filter((m) => m.id !== uid && !isFollowing(m.id) && !estBloque(m.id))
    .map((m) => ({ ...m, ...accordAvec(m.id) }))
    .filter((m) => m.communs > 0)
    .sort((a, b) => (b.accord ?? -1) - (a.accord ?? -1) || b.communs - a.communs)
    .slice(0, 5);
}

export function enCeMomentHtml() {
  const suivis = idsSuivis();
  const vus = new Set();
  const derniers = [];
  // D'abord ce qu'elles regardent en ce moment (statut « En cours »), sinon leur dernier drama vu.
  for (const m of state.activitesAVoir || []) {
    if (!suivis.has(m.user_id) || vus.has(m.user_id) || m.episode_en_cours === null || m.episode_en_cours === undefined || !m.a_voir) continue;
    vus.add(m.user_id);
    derniers.push({ user_id: m.user_id, profils: m.profils, dramas: m.a_voir, enCours: `Ép. ${m.episode_en_cours}${m.episodes_total ? `/${m.episodes_total}` : ""}` });
  }
  for (const v of state.activitesVisionnages || []) {
    if (!suivis.has(v.user_id) || vus.has(v.user_id) || !v.dramas || estBloque(v.user_id)) continue;
    vus.add(v.user_id);
    derniers.push(v);
  }
  if (!derniers.length) return "";
  return `<section class="tr-section">
    <h2 class="tr-title">En ce moment chez tes amies</h2>
    <div class="amies-carrousel">
      ${derniers.map((v) => `<button class="amies-carte ${v.chef_doeuvre ? "est-chef" : ""}" data-open-profil="${esc(v.user_id)}">
        ${v.chef_doeuvre ? `<span class="couronne">${EVENTAIL_MINI}</span>` : ""}
        ${v.dramas.poster_url ? `<img src="${esc(v.dramas.poster_url)}" alt="">` : `<span class="fil-mini-vide">${esc(v.dramas.titre)}</span>`}
        <span class="amies-carte-pseudo">${esc(v.profils?.pseudo || "")}</span>
        <span class="amies-carte-titre">${v.enCours ? `▶ ${esc(v.enCours)} · ` : ""}${esc(v.dramas.titre)}</span>
      </button>`).join("")}
    </div>
  </section>`;
}

export function suggestionsHtml() {
  const liste = suggestionsAmies();
  if (!liste.length) return "";
  return `<section class="tr-section">
    <h2 class="tr-title">Suggestions pour toi</h2>
    ${liste.map((m) => `<div class="tr-person-row" style="cursor:default;">
      ${m.avatar_url ? `<img src="${esc(m.avatar_url)}" class="tr-person-avatar" data-open-profil="${esc(m.id)}" style="cursor:pointer;">` : `<span class="tr-rank motif-flower" style="width:24px;height:24px;" data-open-profil="${esc(m.id)}">${FLOWER_MOTIF_SVG}</span>`}
      <div class="tr-person-info" data-open-profil="${esc(m.id)}" style="cursor:pointer;">
        <p class="tr-person-name">${esc(m.pseudo)}</p>
        <p class="tr-person-sub">${m.accord !== null ? `<b>${m.accord} % d'accord</b> · ` : ""}${m.communs} drama${m.communs > 1 ? "s" : ""} en commun</p>
      </div>
      <button class="ghost-btn" style="flex:0; padding:8px 14px;" data-follow-id="${esc(m.id)}">Suivre</button>
    </div>`).join("")}
  </section>`;
}

// ---------- écouteurs ----------
export function attachFilListeners() {
  document.querySelectorAll("[data-fil-mode]").forEach((btn) => {
    btn.addEventListener("click", () => setState({ filMode: btn.dataset.filMode }));
  });
  document.querySelectorAll("[data-fil-groupe]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cle = btn.dataset.filGroupe;
      const ouverts = state.filGroupesOuverts || [];
      setState({ filGroupesOuverts: ouverts.includes(cle) ? ouverts.filter((c) => c !== cle) : [...ouverts, cle] });
    });
  });
}
