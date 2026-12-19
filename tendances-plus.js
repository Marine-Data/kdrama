// Tendances utiles : que regarder ensuite, l'évolution de tes goûts, ton année en saisons, face à une amie.
import { state, setState, esc, isLoggedIn, currentUserId, fmtNote, splitPeople, computeTrends, findPersonPhoto } from './main.js';
import { idsSuivis } from './communaute.js';
import { quatreSaisonsHtml } from './ambiances.js';
import { avatarMedaillonHtml, PRUNIER_SVG } from './casting.js';

const normTitre = (t) => String(t || "").trim().toLowerCase();
const num = (n) => (n === null || n === undefined || n === "" ? null : Number(n));
const ROLES = { acteur: "acteur", actrice: "actrice", scenariste: "scénariste", realisateur: "réalisateur" };
const personnesDe = (d) => [
  ...splitPeople(d.acteur).map((n) => [n, "acteur"]), ...splitPeople(d.actrice).map((n) => [n, "actrice"]),
  ...splitPeople(d.scenariste).map((n) => [n, "scenariste"]), ...splitPeople(d.realisateur).map((n) => [n, "realisateur"]),
];

// ================= 1. Que regarder ensuite ? =================
// Valeurs sûres : les personnes que tu notes haut. On cherche leurs dramas dans ta liste à voir et dans le catalogue.
function valeursSures(trends) {
  if (!trends) return new Map();
  const sures = trends.peopleProfiles.filter((p) => p.avg_note !== null && p.avg_note >= 8 && (p.count >= 2 || p.avg_note >= 9));
  return new Map(sures.map((p) => [`${p.name}||${p.role}`, p]));
}
export function suggestionsAVoir(trends) {
  const sures = valeursSures(trends);
  if (!sures.size) return [];
  const vus = new Set((state.mesEntries || []).map((e) => normTitre(e.titre)));
  const enCours = new Set((state.aVoir || []).filter((a) => a.episode_en_cours !== null && a.episode_en_cours !== undefined).map((a) => normTitre(a.titre)));
  const envies = new Map((state.aVoir || []).map((a) => [normTitre(a.titre), a]));
  const candidats = new Map();
  [...(state.aVoir || []), ...(state.entries || [])].forEach((d) => {
    const cle = normTitre(d.titre);
    if (!cle || vus.has(cle) || enCours.has(cle) || candidats.has(cle)) return;
    const raisons = personnesDe(d).map(([n, r]) => sures.get(`${n}||${r}`)).filter(Boolean);
    if (!raisons.length) return;
    const score = raisons.reduce((s, p) => s + p.avg_note * Math.min(p.count, 4), 0) + (envies.has(cle) ? 6 : 0);
    const catalogue = (state.entries || []).find((e) => normTitre(e.titre) === cle);
    candidats.set(cle, { titre: d.titre, envie: envies.get(cle) || null, dramaId: catalogue?.id || null, raisons, score });
  });
  return [...candidats.values()].sort((a, b) => b.score - a.score).slice(0, 3);
}
export function queRegarderHtml(trends) {
  const s = suggestionsAVoir(trends);
  if (!s.length) return "";
  const raison = (c) => {
    const p = c.raisons.sort((a, b) => b.avg_note - a.avg_note)[0];
    return `${esc(p.name)} (${ROLES[p.role] || p.role}) : ${esc(fmtNote(Math.round(p.avg_note * 10) / 10))} de moyenne chez toi sur ${p.count} drama${p.count > 1 ? "s" : ""}`;
  };
  const action = (c) => c.envie
    ? `<button class="ghost-btn tp-action" data-commencer-id="${esc(c.envie.id)}">▶ Je commence</button>`
    : c.dramaId ? `<button class="ghost-btn tp-action" data-fiche-avoir="${esc(c.dramaId)}">+ À voir</button>` : "";
  const [premier, ...autres] = s;
  // La raison principale en une phrase, au-dessus des rouleaux.
  const cle = premier.raisons.slice().sort((a, b) => b.avg_note - a.avg_note)[0];
  const parceQue = `Parce que tu aimes ${esc(cle.name)} (${esc(fmtNote(Math.round(cle.avg_note * 10) / 10))} sur ${cle.count} drama${cle.count > 1 ? "s" : ""})`;
  const rouleau = (c) => {
    const d = (state.entries || []).find((e) => e.id === c.dramaId) || c.envie || {};
    const affiche = d.poster_url || (c.envie && c.envie.poster_url) || null;
    return `<div class="tp-rouleau-bloc">
      <button type="button" class="tp-rouleau" ${c.dramaId ? `data-drama-titre="${esc(c.titre)}"` : ""} aria-label="${esc(c.titre)}">
        <span class="tp-baton"></span>
        <span class="tp-toile">${affiche ? `<img src="${esc(affiche)}" alt="" loading="lazy">` : PRUNIER_SVG}</span>
        <span class="tp-baton bas"><i></i><i></i></span>
      </button>
      <p class="tp-rouleau-titre">${esc(c.titre)}</p>
      ${c.envie ? `<span class="tp-badge">dans ta liste</span>` : ""}
    </div>`;
  };
  return `<section id="tp-suite" class="tr-section tp-suite tp-papier">
    <span class="tp-branche" aria-hidden="true"></span>
    <p class="profil-mini-titre">Que regarder ensuite ?</p>
    <p class="tp-parce-que">${parceQue}</p>
    <div class="tp-rouleaux-riches">${s.map(rouleau).join("")}</div>
    <div class="tp-premier">
      <p class="tp-titre" ${premier.dramaId ? `data-drama-titre="${esc(premier.titre)}"` : ""}>${esc(premier.titre)}${premier.envie ? ` <span class="tp-badge">dans ta liste</span>` : ""}</p>
      <p class="tp-raison">${raison(premier)}</p>
      ${action(premier)}
    </div>
    ${autres.map((c) => `<div class="tp-autre"><div><p class="tp-titre-petit" ${c.dramaId ? `data-drama-titre="${esc(c.titre)}"` : ""}>${esc(c.titre)}</p><p class="tp-raison">${raison(c)}</p></div>${action(c)}</div>`).join("")}
  </section>`;
}

// ================= 4. L'évolution de tes goûts =================
export function evolutionGouts(entries, maintenant = new Date()) {
  const dates = entries.filter((e) => e.date_visionnage);
  if (dates.length < 6) return [];
  const limite = new Date(maintenant); limite.setMonth(limite.getMonth() - 6);
  const recents = dates.filter((e) => new Date(e.date_visionnage) >= limite);
  const anciens = dates.filter((e) => new Date(e.date_visionnage) < limite);
  if (recents.length < 3 || anciens.length < 3) return [];
  const moy = (l, f) => { const v = l.map(f).filter((x) => x !== null && !Number.isNaN(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const phrases = [];
  const nR = moy(recents, (e) => num(e.note)), nA = moy(anciens, (e) => num(e.note));
  if (nR !== null && nA !== null && Math.abs(nR - nA) >= 0.5) {
    phrases.push(nR < nA
      ? `Tes notes sont plus sévères depuis six mois : ${fmtNote(Math.round(nR * 10) / 10)} de moyenne, contre ${fmtNote(Math.round(nA * 10) / 10)} avant.`
      : `Tu es plus généreuse depuis six mois : ${fmtNote(Math.round(nR * 10) / 10)} de moyenne, contre ${fmtNote(Math.round(nA * 10) / 10)} avant.`);
  }
  const eR = moy(recents, (e) => num(e.episodes)), eA = moy(anciens, (e) => num(e.episodes));
  if (eR !== null && eA !== null && Math.abs(eR - eA) >= 3) {
    phrases.push(eR < eA ? `Tes formats raccourcissent : ${Math.round(eR)} épisodes en moyenne ces derniers mois, contre ${Math.round(eA)} avant.`
      : `Tu choisis des dramas plus longs : ${Math.round(eR)} épisodes en moyenne ces derniers mois, contre ${Math.round(eA)} avant.`);
  }
  const aR = moy(recents, (e) => num(e.annee)), aA = moy(anciens, (e) => num(e.annee));
  if (aR !== null && aA !== null && Math.abs(aR - aA) >= 3) {
    phrases.push(aR < aA ? "Tu remontes le temps : tu regardes davantage de dramas plus anciens qu'avant." : "Tu te tournes vers des dramas plus récents qu'avant.");
  }
  const compte = new Map();
  recents.forEach((e) => personnesDe(e).filter(([, r]) => r === "acteur" || r === "actrice").forEach(([n]) => compte.set(n, (compte.get(n) || 0) + 1)));
  const fidele = [...compte.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1])[0];
  if (fidele) phrases.push(`${fidele[0]} revient souvent ces derniers mois : ${fidele[1]} dramas.`);
  return phrases.slice(0, 3);
}
export function evolutionHtml(entries) {
  const p = evolutionGouts(entries);
  if (!p.length) return "";
  return `<section id="tp-evolution" class="tr-section tp-evolution">
    <p class="profil-mini-titre">Tes goûts évoluent</p>
    ${p.map((t) => `<p class="tp-evolution-ligne">${esc(t)}</p>`).join("")}
  </section>`;
}

// ================= 2. Ton année en saisons =================
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const saisonDe = (m) => (m === 11 || m <= 1 ? "prunier" : m <= 4 ? "cerisier" : m <= 7 ? "lotus" : "erable");
function anneeSaisonsHtml(entries) {
  const datees = entries.filter((e) => e.date_visionnage);
  if (!datees.length) return "";
  const annees = [...new Set(datees.map((e) => new Date(e.date_visionnage).getFullYear()))].sort((a, b) => b - a);
  const annee = annees.includes(state.saisonsAnnee) ? state.saisonsAnnee : annees[0];
  const parMois = Array.from({ length: 12 }, () => []);
  datees.filter((e) => new Date(e.date_visionnage).getFullYear() === annee).forEach((e) => parMois[new Date(e.date_visionnage).getMonth()].push(e));
  const max = Math.max(1, ...parMois.map((l) => l.length));
  const ouvert = Number.isInteger(state.saisonsMois) ? state.saisonsMois : null;
  const riche = parMois.reduce((best, l, i) => (l.length > (parMois[best]?.length || 0) ? i : best), 0);
  const cases = parMois.map((l, i) => {
    const notes = l.map((e) => num(e.note)).filter((n) => n !== null);
    const moyenne = notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null;
    const intensite = l.length ? 0.25 + 0.75 * (l.length / max) : 0;
    return `<button type="button" class="saison-case ${l.length ? "pleine" : ""} ${ouvert === i ? "ouverte" : ""}" data-saison-mois="${i}" style="--intensite:${intensite.toFixed(2)}" aria-label="${MOIS[i]} : ${l.length} drama${l.length > 1 ? "s" : ""}${moyenne !== null ? `, ${fmtNote(Math.round(moyenne * 10) / 10)} de moyenne` : ""}" ${l.length ? "" : "disabled"}>
      <img src="./images/saison-${saisonDe(i)}.svg" alt="" class="saison-motif">
      <span class="saison-mois">${MOIS_COURTS[i]}</span>
      <span class="saison-nb">${l.length || ""}</span>
    </button>`;
  }).join("");
  const detail = ouvert !== null && parMois[ouvert].length ? `<div class="saison-detail"><p class="saison-detail-titre">${MOIS[ouvert]} ${annee}</p>${parMois[ouvert]
    .map((e) => `<p class="saison-detail-ligne" data-drama-titre="${esc(e.titre)}"><span>${esc(e.titre)}</span><b>${num(e.note) !== null ? esc(fmtNote(num(e.note))) : "vu"}</b></p>`).join("")}</div>` : "";
  return `<section id="tp-saisons" class="tr-section tp-saisons">
    <div class="saisons-entete">
      <p class="profil-mini-titre">Ton année en saisons</p>
      ${annees.length > 1 ? `<div class="saisons-annees">${annees.map((a) => `<button type="button" class="${a === annee ? "active" : ""}" data-saisons-annee="${a}">${a}</button>`).join("")}</div>` : ""}
    </div>
    ${quatreSaisonsHtml(datees.filter((e) => new Date(e.date_visionnage).getFullYear() === annee))}
    <div class="saisons-grille">${cases}</div>
    ${parMois[riche].length ? `<p class="tr-note" style="margin:10px 0 0;">Ton mois le plus riche : <b>${MOIS[riche]}</b>, ${parMois[riche].length} drama${parMois[riche].length > 1 ? "s" : ""}. Touche un mois pour voir ses titres.</p>` : ""}
    ${detail}
  </section>`;
}

// ================= 3. Face à une amie =================
function entreesAmie(amieId) {
  const parId = new Map((state.entries || []).map((d) => [d.id, d]));
  return (state.notesMembres || []).filter((n) => n.user_id === amieId && parId.has(n.drama_id))
    .map((n) => ({ ...parId.get(n.drama_id), note: n.note, chef_doeuvre: n.chef_doeuvre }));
}
export function comparerAvecAmie(mesEntreesToutes, amieId) {
  // On compare séries avec séries, films avec films, selon le carnet ouvert.
  const memeCarnet = (e) => (e.type === "film") === (state.carnetType === "film");
  const mesEntrees = (mesEntreesToutes || []).filter(memeCarnet);
  const siennes = entreesAmie(amieId).filter(memeCarnet);
  if (!siennes.length) return null;
  const moy = (l) => { const v = l.map((e) => num(e.note)).filter((x) => x !== null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const ep = (l) => { const v = l.map((e) => num(e.episodes)).filter((x) => x); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const mesSures = valeursSures(computeTrends(mesEntrees));
  const sesSures = valeursSures(computeTrends(siennes));
  const communes = [...mesSures.keys()].filter((k) => sesSures.has(k)).map((k) => mesSures.get(k));
  const mesTitres = new Set(mesEntrees.map((e) => e.id));
  // Accord de goûts : sur les dramas notés par les deux, 100 % = mêmes notes, 0 % = 10 points d'écart en moyenne.
  const mesNotes = new Map(mesEntrees.map((e) => [e.id, num(e.note)]));
  const ecarts = siennes.map((e) => [mesNotes.get(e.id), num(e.note)]).filter(([a, b]) => a !== null && a !== undefined && b !== null).map(([a, b]) => Math.abs(a - b));
  const accord = ecarts.length ? Math.max(0, Math.round(100 - (ecarts.reduce((s, x) => s + x, 0) / ecarts.length) * 10)) : null;
  return { accord, nbAccord: ecarts.length, moi: moy(mesEntrees), elle: moy(siennes), mesEp: ep(mesEntrees), sesEp: ep(siennes), communes, nbElle: siennes.length, communs: siennes.filter((e) => mesTitres.has(e.id)).length };
}
// Écart moyen entre tes notes et celles de tes amies, sur les dramas notés par les deux.
export function ecartAvecAmies(mesEntrees) {
  const suivis = idsSuivis();
  const mesNotes = new Map((mesEntrees || []).map((e) => [e.id, num(e.note)]));
  const ecarts = []; const amies = new Set();
  (state.notesMembres || []).forEach((n) => {
    if (!suivis.has(n.user_id)) return;
    const a = mesNotes.get(n.drama_id), b = num(n.note);
    if (a === null || a === undefined || b === null) return;
    ecarts.push(a - b); amies.add(n.user_id);
  });
  if (ecarts.length < 3) return null;
  return { ecart: ecarts.reduce((s, x) => s + x, 0) / ecarts.length, nb: ecarts.length, nbAmies: amies.size };
}
// Deux éventails coréens, le tien (prunier) et le sien (bambou) : plus vous êtes d'accord, plus ils se recouvrent.
function eventailsHtml(c, choisie) {
  const accord = c.accord;
  const ecart = accord === null ? 180 : Math.round(170 - (accord / 100) * 150);
  return `<div class="tp-eventails" style="--ecart:${ecart}px" aria-label="${accord === null ? "Pas encore de drama noté en commun" : `${accord} % d'accord`}">
      <span class="tp-ev-ombre" aria-hidden="true"></span>
      <img class="tp-ev tp-ev-moi" src="./images/eventail-prunier.svg" alt="">
      <img class="tp-ev tp-ev-elle" src="./images/eventail-bambou.svg" alt="">
      ${accord === null ? "" : `<span class="tp-ev-pourcent">${accord} %</span>`}
      <span class="tp-vis-moi">${avatarMedaillonHtml(state.profil, currentUserId())}<span>Toi</span></span>
      <span class="tp-vis-elle">${avatarMedaillonHtml(choisie, choisie.id)}<span>${esc(choisie.pseudo)}</span></span>
    </div>
    <p class="tp-jauge-txt">${accord === null ? "Notez un même drama pour que vos éventails se rejoignent" : `Vos éventails se recouvrent à ${accord} % · d'accord sur ${c.nbAccord} drama${c.nbAccord > 1 ? "s" : ""}`}</p>
`;
}
export function faceAmieHtml(entries) {
  if (!isLoggedIn()) return "";
  const suivis = idsSuivis();
  const amies = (state.membres || []).filter((m) => suivis.has(m.id) && (state.notesMembres || []).some((n) => n.user_id === m.id));
  if (!amies.length) return "";
  const choisie = amies.find((a) => a.id === state.compareAmieId) || null;
  const c = choisie ? comparerAvecAmie(entries, choisie.id) : null;
  const f = (n) => (n === null ? "–" : esc(fmtNote(Math.round(n * 10) / 10)));
  const severite = c && c.moi !== null && c.elle !== null
    ? Math.abs(c.moi - c.elle) < 0.3 ? "Vous notez pareil." : c.moi < c.elle ? "Tu es la plus sévère des deux." : `${esc(choisie.pseudo)} est la plus sévère des deux.` : "";
  const formats = c && c.mesEp && c.sesEp
    ? Math.abs(c.mesEp - c.sesEp) < 3 ? "Vous aimez les mêmes longueurs de dramas." : c.mesEp < c.sesEp ? `${esc(choisie.pseudo)} préfère les dramas plus longs (${Math.round(c.sesEp)} épisodes en moyenne, ${Math.round(c.mesEp)} pour toi).` : `Tu préfères les dramas plus longs (${Math.round(c.mesEp)} épisodes en moyenne, ${Math.round(c.sesEp)} pour ${esc(choisie.pseudo)}).` : "";
  return `<section id="tp-face" class="tr-section tp-face tp-papier">
    <p class="profil-mini-titre">Face à une amie</p>
    <div class="tp-amies">${amies.map((a) => `<button type="button" class="${choisie && a.id === choisie.id ? "active" : ""}" data-compare-amie="${esc(a.id)}">${esc(a.pseudo)}</button>`).join("")}</div>
    ${!choisie ? `<p class="tr-note" style="margin:8px 0 0;">Choisis une amie pour comparer vos tendances.</p>` : !c ? "" : `
    ${eventailsHtml(c, choisie)}
    <div class="tp-duel">
      <div class="tp-duel-case"><span class="l">Toi</span><span class="v">${f(c.moi)}</span><span class="l">de moyenne</span></div>
      <div class="tp-duel-case"><span class="l">${esc(choisie.pseudo)}</span><span class="v">${f(c.elle)}</span><span class="l">de moyenne</span></div>
    </div>
    ${severite ? `<p class="tp-face-ligne">${severite}</p>` : ""}
    ${formats ? `<p class="tp-face-ligne">${formats}</p>` : ""}
    <p class="tp-face-ligne">${c.communs} drama${c.communs > 1 ? "s" : ""} en commun sur les ${c.nbElle} qu'elle a notés.</p>
    ${c.communes.length ? `<p class="tp-face-ligne">Vos valeurs sûres en commun :</p><div class="vd-acteurs">${c.communes.slice(0, 6).map((p) => `<button type="button" class="vd-acteur vd-acteur-lien" data-person-name="${esc(p.name)}" data-person-role="${esc(p.role)}" aria-label="Voir la fiche de ${esc(p.name)}">${findPersonPhoto(p.name, p.role) ? `<img src="${esc(findPersonPhoto(p.name, p.role))}" alt="">` : ""}${esc(p.name)} ›</button>`).join("")}</div>` : `<p class="tp-face-ligne">Pas encore de valeur sûre en commun.</p>`}`}
  </section>`;
}

// ================= Tes humeurs =================
export function humeursTendancesHtml(entries) {
  const par = new Map();
  entries.forEach((e) => (e.humeurs || []).forEach((h) => { if (!par.has(h)) par.set(h, []); par.get(h).push(e); }));
  if (!par.size) return "";
  const lignes = [...par.entries()].sort((a, b) => b[1].length - a[1].length);
  return `<section id="tp-humeurs" class="tr-section tp-humeurs">
    <p class="profil-mini-titre">Tes humeurs</p>
    ${lignes.map(([h, l]) => `<div class="tp-humeur-ligne">
      <p><span class="humeur actif">${esc(h)}</span> <small>${l.length} drama${l.length > 1 ? "s" : ""}</small></p>
      <div class="tp-humeur-affiches">${l.slice(0, 6).map((d) => `<button type="button" class="tp-humeur-affiche" data-drama-titre="${esc(d.titre)}" aria-label="${esc(d.titre)}">${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" loading="lazy">` : `<span>${esc(d.titre)}</span>`}</button>`).join("")}</div>
    </div>`).join("")}
  </section>`;
}

// ================= Assemblage =================
export function tendancesPlusHtml(trends, entries, { sansSaisons = false } = {}) {
  if (!isLoggedIn()) return "";
  return queRegarderHtml(trends) + evolutionHtml(entries) + humeursTendancesHtml(entries) + (sansSaisons ? "" : anneeSaisonsHtml(entries)) + faceAmieHtml(entries);
}

let installe = false;
export function installerEcouteursTendances() {
  if (installe) return;
  installe = true;
  document.addEventListener("click", (e) => {
    const mois = e.target.closest("[data-saison-mois]");
    if (mois) { const i = Number(mois.dataset.saisonMois); setState({ saisonsMois: state.saisonsMois === i ? null : i }); return; }
    const annee = e.target.closest("[data-saisons-annee]");
    if (annee) { setState({ saisonsAnnee: Number(annee.dataset.saisonsAnnee), saisonsMois: null }); return; }
    const amie = e.target.closest("[data-compare-amie]");
    if (amie) { setState({ compareAmieId: state.compareAmieId === amie.dataset.compareAmie ? null : amie.dataset.compareAmie }); }
  });
}
