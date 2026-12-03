// Quiz : photo et affiche floutée, « en savoir plus » après la réponse,
// questions bonus tirées de mon carnet, série de jours en lanternes.
import { state, esc, sb, isLoggedIn, currentUserId, LANTERNE_SVG } from './main.js';
import { nomAffiche } from './casting.js';

const memeTitre = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const melanger = (l) => { const t = l.slice(); for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };

// ---------- image de la question ----------
// « Qui est-ce ? » : grande photo en médaillon. « Quel drama ? » : l'affiche floutée tant qu'on n'a pas répondu.
export function imageQuestionHtml(q, revelee) {
  if (!q.image_url) return "";
  if (q.categorie === "photo") return `<div class="quiz-image-photo"><img src="${esc(q.image_url)}" alt=""></div>`;
  if (q.categorie === "affiche") return `<div class="quiz-image-affiche ${revelee ? "revelee" : ""}"><img src="${esc(q.image_url)}" alt=""></div>`;
  return "";
}

// ---------- après la réponse ----------
// La bonne réponse devient une porte : sa fiche (actrice, acteur ou drama) s'ouvre d'un toucher.
export function apresReponseHtml(q) {
  const bonne = [q.choix1, q.choix2, q.choix3, q.choix4][q.bonne_reponse - 1];
  if (!bonne) return "";
  const p = (state.people || []).find((x) => (x.role === "acteur" || x.role === "actrice") && (x.nom === bonne || nomAffiche(x.nom) === bonne));
  if (p) return `<button type="button" class="quiz-en-savoir" data-person-name="${esc(p.nom)}" data-person-role="${esc(p.role)}">Découvrir ${esc(nomAffiche(p.nom))} et ses dramas ›</button>`;
  const d = (state.entries || []).find((e) => memeTitre(e.titre, bonne));
  if (d) return `<button type="button" class="quiz-en-savoir" data-drama-titre="${esc(d.titre)}">Voir la fiche de ${esc(d.titre)} ›</button>`;
  return "";
}

// ---------- questions bonus de mon carnet ----------
// Deux questions sur des dramas que j'ai vus, une découverte d'un drama que je n'ai pas encore vu.
// Elles ne comptent pas pour le classement (chacune a les siennes).
function principauxDe(d) {
  return (d.personnes_liees || []).filter((l) => (l.role === "acteur" || l.role === "actrice") && l.principal !== false && !/[가-힣]/.test(l.nom));
}
function mauvaisesReponses(role, exclure, annee) {
  const exclus = new Set(exclure);
  const candidats = (state.people || []).filter((p) => p.role === role && !exclus.has(p.nom) && !/[가-힣]/.test(p.nom));
  return melanger(candidats).slice(0, 3).map((p) => p.nom);
}
function questionCasting(d, texte) {
  const principaux = principauxDe(d);
  if (!principaux.length) return null;
  const bonne = melanger(principaux)[0];
  const mauvaises = mauvaisesReponses(bonne.role, (d.personnes_liees || []).map((l) => l.nom), d.annee);
  if (mauvaises.length < 3) return null;
  const choix = melanger([bonne.nom, ...mauvaises]);
  const qui = bonne.role === "actrice" ? "quelle actrice" : "quel acteur";
  return { texte: texte(qui), choix1: choix[0], choix2: choix[1], choix3: choix[2], choix4: choix[3], bonne_reponse: choix.indexOf(bonne.nom) + 1, categorie: "carnet" };
}
export function questionsDeMonCarnet() {
  if (!isLoggedIn()) return [];
  const vus = new Set((state.mesEntries || []).map((e) => e.id));
  const catalogue = (state.entries || []).filter((d) => !d.est_emission && principauxDe(d).length);
  const mesDramas = melanger(catalogue.filter((d) => vus.has(d.id)));
  const decouvertes = melanger(catalogue.filter((d) => !vus.has(d.id) && !(state.aVoir || []).some((a) => memeTitre(a.titre, d.titre))));
  const questions = [];
  for (const d of mesDramas) {
    if (questions.length >= 2) break;
    const q = questionCasting(d, (qui) => `Ton carnet : dans "${d.titre}", que tu as vu, ${qui} joue ?`);
    if (q) questions.push(q);
  }
  for (const d of decouvertes) {
    const q = questionCasting(d, (qui) => `Découverte : ${qui} joue dans "${d.titre}" ?`);
    if (q) { questions.push(q); break; }
  }
  return questions.map((q, i) => ({ ...q, id: `carnet-${new Date().toISOString().slice(0, 10)}-${i}`, _local: true, _carnet: true }));
}

// ---------- série de jours en lanternes ----------
// Jours consécutifs joués jusqu'à aujourd'hui (ou hier, si on n'a pas encore joué aujourd'hui).
function serieDepuis(dates) {
  const jours = new Set(dates);
  const iso = (d) => d.toISOString().slice(0, 10);
  const d = new Date();
  if (!jours.has(iso(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (jours.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export async function chargerSeries(userIds) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  const depuis = new Date(); depuis.setDate(depuis.getDate() - 60);
  try {
    const { data } = await sb.from("scores_quiz").select("user_id, date_quiz").in("user_id", ids).gte("date_quiz", depuis.toISOString().slice(0, 10));
    const parUser = {};
    (data || []).forEach((s) => { (parUser[s.user_id] = parUser[s.user_id] || []).push(s.date_quiz); });
    state.seriesQuiz = { ...(state.seriesQuiz || {}), ...Object.fromEntries(ids.map((id) => [id, serieDepuis(parUser[id] || [])])) };
  } catch (e) { /* la série s'affichera à la prochaine ouverture */ }
}
export const serieDe = (userId) => (state.seriesQuiz || {})[userId] || 0;

// Sept lanternes : allumées pour chaque jour de la série (au-delà de 7, le chiffre le dit).
export function lanternesSerieHtml(n) {
  const allumees = Math.min(n, 7);
  return `<div class="quiz-serie" aria-label="Série de ${n} jour${n > 1 ? "s" : ""}">
    <div class="quiz-lanternes">${Array.from({ length: 7 }, (_, i) => `<span class="quiz-lanterne ${i < allumees ? "allumee" : ""}">${LANTERNE_SVG}</span>`).join("")}</div>
    <p class="quiz-serie-texte">${n === 0 ? "Joue aujourd'hui pour allumer ta première lanterne." : `<b>${n} jour${n > 1 ? "s" : ""}</b> d'affilée${n >= 7 ? " : toutes tes lanternes brillent !" : ""}`}</p>
  </div>`;
}
export function petiteSerieHtml(userId) {
  const n = serieDe(userId);
  return n >= 2 ? `<span class="quiz-mini-serie" title="${n} jours d'affilée"><span class="quiz-lanterne allumee">${LANTERNE_SVG}</span>${n}</span>` : "";
}
