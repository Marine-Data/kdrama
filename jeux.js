// Accueil des jeux : l'état du jour (quiz fait ou non), la série de jours d'affilée,
// la place dans le classement de la semaine entre amies, et l'accès au lecteur de musique.
import { state, esc, sb, isLoggedIn, currentUserId } from './main.js';
import { classementSemaine, idsSuivis } from './communaute.js';
import { montagnesHtml } from './ambiances.js';
import { ICONE_QUIZ, ICONE_OST, ICONE_TIERLIST, ICONE_COLLECTION, ICONE_MUSIQUE } from './icones.js';

const jour = (d) => d.toISOString().slice(0, 10);

export async function chargerMesJoursQuiz() {
  if (!isLoggedIn()) { state.mesJoursQuiz = []; return; }
  const { data, error } = await sb.from("scores_quiz").select("date_quiz").eq("user_id", currentUserId())
    .order("date_quiz", { ascending: false }).limit(400);
  state.mesJoursQuiz = error ? [] : (data || []).map((s) => s.date_quiz);
}

// Nombre de jours d'affilée avec un quiz joué, en comptant aujourd'hui ou, s'il n'est pas encore fait, hier.
export function serieDeJours(jours = state.mesJoursQuiz || [], aujourdhui = new Date()) {
  const faits = new Set(jours);
  const d = new Date(Date.UTC(aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth(), aujourdhui.getUTCDate()));
  if (!faits.has(jour(d))) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (faits.has(jour(d))) { n += 1; d.setUTCDate(d.getUTCDate() - 1); }
  return n;
}

function carteDuJour() {
  if (!isLoggedIn()) return "";
  const score = state.quizScoreDuJour;
  const serie = serieDeJours();
  const cercle = new Set([...idsSuivis(), currentUserId()]);
  const classement = classementSemaine(cercle);
  const moi = classement.find((c) => c.uid === currentUserId());
  return `<section class="jeux-jour">
    <p class="profil-mini-titre">Aujourd'hui</p>
    <div class="jeux-jour-ligne">
      <div class="jeux-jour-bloc">
        <span class="jeux-jour-v">${score ? `${esc(score.bonnes_reponses)}/${esc(score.total_questions)}` : "—"}</span>
        <span class="jeux-jour-l">${score ? "Quiz fait" : "Quiz à faire"}</span>
      </div>
      <div class="jeux-jour-bloc">
        <span class="jeux-jour-v">${serie ? `🔥${serie}` : "0"}</span>
        <span class="jeux-jour-l">${serie > 1 ? "jours d'affilée" : serie === 1 ? "jour d'affilée" : "série à lancer"}</span>
      </div>
      <div class="jeux-jour-bloc">
        <span class="jeux-jour-v">${moi ? `${moi.rang}${moi.rang === 1 ? "re" : "e"}` : "—"}</span>
        <span class="jeux-jour-l">${moi ? `sur ${classement.length} cette semaine` : "pas encore classée"}</span>
      </div>
    </div>
    ${score
      ? `<p class="tr-note" style="margin:10px 0 0;">${serie > 1 ? `Reviens demain pour passer à ${serie + 1} jours 🔥` : "Reviens demain pour lancer ta série 🔥"}</p>`
      : `<button class="primary-btn" data-tab="quiz" style="width:100%; margin-top:12px;">${ICONE_QUIZ} Jouer au quiz du jour${serie ? ` — garde ta série de ${serie} 🔥` : ""}</button>`}
  </section>`;
}

const carte = (attrs, icone, fond, titre, sous) => `<button class="jeu-card" ${attrs}>
  <span class="jeu-card-icon" style="background:${fond};">${icone}</span>
  <span class="jeu-card-info"><span class="jeu-card-titre">${titre}</span><span class="jeu-card-sub">${sous}</span></span>
  <span class="jeu-card-chevron">›</span>
</button>`;

export function renderJeuxAccueil() {
  const score = state.quizScoreDuJour;
  const nbCadeaux = (state.maCollectionActeurs || []).length;
  const pseudo = isLoggedIn() && state.profil && state.profil.pseudo;
  return `<div class="trends-wrap">
    ${montagnesHtml(pseudo ? `Bonjour ${pseudo}` : "")}
    ${carteDuJour()}
    <section class="tr-section" style="display:flex; flex-direction:column; gap:9px;">
      ${carte('data-tab="quiz"', ICONE_QUIZ, "var(--celadon-soft)", "Quiz du jour", score ? `Fait aujourd'hui · ${esc(score.score_total)} pts` : "Pas encore joué aujourd'hui")}
      ${carte('data-tab="ost"', ICONE_OST, "var(--gold-soft)", "OST Challenge", "Reconnais la bande-son")}
      ${carte('data-tab="tierlists"', ICONE_TIERLIST, "var(--seal-soft)", "Tierlists", "Classe tes acteurs préférés")}
      ${isLoggedIn() ? carte('id="ouvrirCollectionBtn"', ICONE_COLLECTION, "var(--paper-sunken)", "Ma collection", `${nbCadeaux} acteur${nbCadeaux === 1 ? "" : "s"} gagné${nbCadeaux === 1 ? "" : "s"}`) : ""}
      ${carte('id="ouvrirLecteurBtn"', ICONE_MUSIQUE, "var(--celadon-soft)", "Lecteur de musique", "Des OST en fond pendant que tu navigues")}
    </section>
  </div>`;
}
