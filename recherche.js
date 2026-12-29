// Recherche unique, depuis la loupe de la barre du bas : dramas, actrices et acteurs, amies, et tes propres mots.
// Les résultats se mettent à jour sans reconstruire l'écran (le champ garde le focus).
//  - tolère les fautes et les variantes de romanisation (Namgung / Namgoong, Yi / Lee, Jun-ki / Joon-gi…) ;
//  - écran de départ quand le champ est vide (récentes, tes visages, ce que regardent tes amies, ta liste à voir) ;
//  - résultats parlants (ton statut, la moyenne de tes amies, deux dramas connus pour une personne) ;
//  - filtres en un toucher ; deux noms ensemble ; jamais de cul-de-sac.
import { state, setState, esc, sb, currentUserId, isLoggedIn, FLOWER_MOTIF_SVG, fmtNote, showToast } from './main.js';
import { ajouterAVoirDepuisCatalogue, nomPlateforme, regarderAEpisode, getTmdbApiKey, openNew, appliquerResultatTmdb } from './catalogue.js';
import { nomAffiche, PRUNIER_SVG } from './casting.js';
import { openProfilPublic } from './social.js';
import { idsSuivis } from './communaute.js';
import { ouvrirAjoutRapide } from './ux.js';

const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9가-힣]+/g, "");
const mots = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9가-힣]+/).filter(Boolean);
const memeTitre = (a, b) => norm(a) === norm(b);
const ROLES = { acteur: "Acteur", actrice: "Actrice", realisateur: "Réalisation", scenariste: "Scénario" };
let minuteur = null;
let amies = [];
let amiesQ = "";

// ---------- romanisation : une forme commune pour comparer ----------
const NOMS = {
  yi: "lee", rhee: "lee", ri: "lee", i: "lee", lee: "lee", pak: "park", bak: "park", choe: "choi", jeong: "jung", chung: "jung", cheong: "jung",
  gang: "kang", cho: "jo", sin: "shin", yun: "yoon", im: "lim", suh: "seo", gwon: "kwon", an: "ahn", chang: "jang", ryu: "yoo", yu: "yoo",
  you: "yoo", namgung: "namgoong", gim: "kim", hong: "hong", ko: "go", oh: "o",
};
function canonMot(m, premier) {
  let w = m;
  if (premier && NOMS[w]) w = NOMS[w];
  return w.replace(/oo/g, "u").replace(/eo/g, "o").replace(/ae/g, "e").replace(/ee/g, "i").replace(/ch/g, "j").replace(/sh/g, "s")
    .replace(/wh/g, "h").replace(/k/g, "g").replace(/p/g, "b").replace(/t/g, "d").replace(/r/g, "l").replace(/(.)\1+/g, "$1");
}
const canon = (t) => mots(t).map((m, i, l) => canonMot(m, i === 0 || l.length <= 3)).join(" ");
// Distance d'édition minimale entre q et un morceau de t (algorithme de Sellers).
function distanceDansTexte(q, t) {
  let prec = new Array(q.length + 1).fill(0).map((_, i) => i);
  let mini = prec[q.length];
  for (let j = 1; j <= t.length; j++) {
    const cour = [0];
    for (let i = 1; i <= q.length; i++) {
      cour[i] = Math.min(prec[i] + 1, cour[i - 1] + 1, prec[i - 1] + (q[i - 1] === t[j - 1] ? 0 : 1));
    }
    mini = Math.min(mini, cour[q.length]);
    prec = cour;
  }
  return mini;
}
// Score de pertinence d'un texte pour une requête (0 = pas trouvé).
export function score(requete, texte) {
  const qn = norm(requete), tn = norm(texte);
  if (qn.length < 2 || !tn) return 0;
  if (tn === qn) return 120;
  if (tn.startsWith(qn)) return 100;
  if (mots(texte).some((m) => m.startsWith(mots(requete)[0] || qn)) && tn.includes(qn)) return 85;
  // Requête très courte : seulement en début de mot (« my » ne doit pas trouver « Lim Yoon-ah »).
  if (qn.length <= 3) return mots(texte).some((m) => m.startsWith(qn)) ? 75 : 0;
  if (tn.includes(qn)) return 70;
  const qc = canon(requete).replace(/ /g, ""), tc = canon(texte).replace(/ /g, "");
  if (qc.length >= 2 && tc.startsWith(qc)) return 65;
  if (qc.length >= 3 && tc.includes(qc)) return 55;
  if (qc.length < 4) return 0;
  const tolerance = qc.length >= 8 ? 2 : 1;
  const d = distanceDansTexte(qc, tc);
  return d <= tolerance ? 40 - d * 8 : 0;
}

// ---------- ce que je sais d'un drama ----------
function statutDrama(d) {
  const envie = (state.aVoir || []).find((a) => memeTitre(a.titre, d.titre));
  // En cours d'abord : vaut aussi quand on revoit un drama déjà vu.
  if (envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined) return { cle: "encours", html: `<span class="rg-statut encours">ép. ${esc(envie.episode_en_cours)}${envie.episodes_total ? `/${esc(envie.episodes_total)}` : ""}</span>` };
  const vu = (state.mesEntries || []).find((e) => e.id === d.id);
  if (vu) return { cle: "vu", html: `<span class="rg-statut vu">vu${vu.note ? ` · ${esc(fmtNote(Number(vu.note)))}` : ""}</span>` };
  if (envie) return { cle: "avoir", html: `<span class="rg-statut avoir">à voir</span>` };
  return { cle: "pasvu", html: "" };
}
function moyenneAmies(d) {
  if (!isLoggedIn()) return "";
  const suivis = idsSuivis();
  const n = (state.notesMembres || []).filter((x) => x.drama_id === d.id && suivis.has(x.user_id) && x.note !== null && x.note !== undefined && Number(x.note) > 0).map((x) => Number(x.note));
  if (!n.length) return "";
  return `amies ${esc(fmtNote(Math.round((n.reduce((s, x) => s + x, 0) / n.length) * 10) / 10))}${n.length > 1 ? ` (${n.length})` : ""}`;
}
const personnesDuDrama = (d) => (d.personnes_liees || []).map((p) => p.nom)
  .concat([d.acteur, d.actrice].join(",").split(",").map((x) => x.trim())).filter(Boolean);
function dramasDe(nom) {
  const vus = new Set((state.mesEntries || []).map((e) => e.id));
  return (state.entries || []).filter((d) => personnesDuDrama(d).includes(nom))
    .sort((a, b) => (vus.has(b.id) - vus.has(a.id)) || ((b.annee || 0) - (a.annee || 0)));
}

// ---------- filtres ----------
const FILTRES = [
  ["statut", "vu", "Vus"], ["statut", "avoir", "À voir"], ["statut", "pasvu", "Pas encore vus"],
  ["decennie", "2000", "2000s"], ["decennie", "2010", "2010s"], ["decennie", "2020", "2020s"], ["note", "8", "Note 8+"],
  ["idol", "1", "🎤 Avec idols"],
];
const filtres = () => (state.rechercheGlobale && state.rechercheGlobale.filtres) || {};
const filtresActifs = () => Object.values(filtres()).some(Boolean);
// Noms (acteur/actrice) marqués "idol / chanteur·se" sur leur fiche
// "personnes" (table), pour le filtre "🎤 Avec des idols".
function nomsIdoles() {
  return new Set((state.people || []).filter((p) => p.est_idole_ou_chanteur).map((p) => p.nom));
}
function passeFiltres(d) {
  const f = filtres();
  if (f.statut && statutDrama(d).cle !== f.statut) return false;
  if (f.decennie && !(d.annee >= Number(f.decennie) && d.annee < Number(f.decennie) + 10)) return false;
  if (f.note) {
    const vu = (state.mesEntries || []).find((e) => e.id === d.id);
    if (!vu || !(Number(vu.note) >= Number(f.note))) return false;
  }
  if (f.idol) {
    const noms = nomsIdoles();
    if (!personnesDuDrama(d).some((n) => noms.has(n))) return false;
  }
  return true;
}
function filtresHtml() {
  const f = filtres();
  return FILTRES.map(([cle, val, nom]) => `<button type="button" class="rg-filtre ${f[cle] === val ? "actif" : ""}" data-rg-filtre="${cle}:${val}" aria-pressed="${f[cle] === val}">${nom}</button>`).join("")
    + (filtresActifs() ? `<button type="button" class="rg-filtre rg-filtre-effacer" data-rg-sans-filtre="1">✕ Effacer</button>` : "");
}

// ---------- lignes de résultat ----------
// Met en évidence la partie du texte qui correspond à la frappe (insensible
// aux accents et à la casse). Pas de surlignage pour une correspondance
// approximative (faute, variante de romanisation) : rien d'exact à montrer.
function surligner(texte) {
  const t = String(texte || "");
  const q = String((state.rechercheGlobale && state.rechercheGlobale.q) || "").trim();
  if (norm(q).length < 2) return esc(t);
  const plat = (x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const tp = plat(t), qp = plat(q);
  const i = tp.length === t.length ? tp.indexOf(qp) : -1;
  if (i < 0) return esc(t);
  return `${esc(t.slice(0, i))}<span class="rg-correspond">${esc(t.slice(i, i + qp.length))}</span>${esc(t.slice(i + qp.length))}`;
}
function ligneDrama(d) {
  const st = statutDrama(d);
  const amiesTxt = moyenneAmies(d);
  const ligne = `<button type="button" class="rg-ligne" data-rg-drama="${esc(d.titre)}">
      ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" class="rg-affiche" loading="lazy">` : `<span class="rg-affiche motif-flower">${FLOWER_MOTIF_SVG}</span>`}
      <span class="rg-texte"><b>${surligner(d.titre)}</b><small>${[d.annee, d.episodes ? `${d.episodes} ép.` : null, amiesTxt || null].filter(Boolean).map((x) => (x === amiesTxt ? x : esc(x))).join(" · ")}</small></span>
      ${st.html}
    </button>`;
  // Actions directes, sans ouvrir la fiche : je le regarde (ou le revois), et l'ajout à À voir.
  if (!isLoggedIn() || st.cle === "encours") return ligne;
  const regarder = d.type === "film"
    ? (st.cle === "vu" ? "" : `<button type="button" class="rg-ajout-avoir rg-regarder" data-fiche-vu="${esc(d.id)}" aria-label="J'ai vu ${esc(d.titre)}">✓ Vu</button>`)
    : `<button type="button" class="rg-ajout-avoir rg-regarder" data-rg-regarder="${esc(d.id)}" aria-label="${st.cle === "vu" ? "Je revois" : "Je regarde"} ${esc(d.titre)}">▶ ${st.cle === "vu" ? "Je revois" : "Je regarde"}</button>`;
  const avoir = st.cle === "pasvu" ? `<button type="button" class="rg-ajout-avoir" data-rg-avoir="${esc(d.id)}" aria-label="Ajouter ${esc(d.titre)} à ma liste à voir">+ À voir</button>` : "";
  return `<div class="rg-ligne-groupe">${ligne}<span class="rg-actions">${regarder}${avoir}</span></div>`;
}
function lignePersonne(p) {
  const connus = dramasDe(p.nom).slice(0, 2).map((d) => d.titre);
  return `<button type="button" class="rg-ligne" data-rg-personne="${esc(p.nom)}" data-rg-role="${esc(p.role)}">
      ${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="" class="rg-visage" loading="lazy">` : `<span class="rg-visage">${PRUNIER_SVG}</span>`}
      <span class="rg-texte"><b>${surligner(nomAffiche(p.nom))}</b><small>${[ROLES[p.role], connus.join(", ")].filter(Boolean).map(esc).join(" · ")}</small></span>
    </button>`;
}
function bloc(titre, cle, lignes, max = 6) {
  if (!lignes.length) return "";
  const tout = state.rechercheGlobale && state.rechercheGlobale.tout === cle;
  const visibles = tout ? lignes : lignes.slice(0, max);
  return `<p class="rg-titre">${titre}</p>${visibles.join("")}${lignes.length > max && !tout ? `<button type="button" class="rg-voir-tout" data-rg-tout="${cle}">Voir les ${lignes.length} résultats ›</button>` : ""}`;
}

// ---------- personnes uniques ----------
function personnesUniques() {
  const vus = new Set();
  return (state.people || []).filter((p) => {
    if (!ROLES[p.role]) return false;
    const k = `${p.role}|${p.nom}`;
    if (vus.has(k)) return false;
    vus.add(k); return true;
  });
}
function meilleurePersonne(texte) {
  let best = null, bestScore = 0;
  for (const p of personnesUniques()) {
    if (p.role !== "acteur" && p.role !== "actrice") continue;
    const s = Math.max(score(texte, p.nom), score(texte, nomAffiche(p.nom)));
    if (s > bestScore) { best = p; bestScore = s; }
  }
  return bestScore >= 55 ? best : null;
}
// « Song Kang Kim Yoo-jung » : on essaie chaque coupure en deux noms.
function deuxNoms(q) {
  const m = mots(q);
  if (m.length < 3) return null;
  for (let i = 1; i < m.length; i++) {
    const a = meilleurePersonne(m.slice(0, i).join(" ")), b = meilleurePersonne(m.slice(i).join(" "));
    if (a && b && a.nom !== b.nom) {
      const communs = (state.entries || []).filter((d) => { const l = personnesDuDrama(d); return l.includes(a.nom) && l.includes(b.nom); });
      return { a, b, communs };
    }
  }
  return null;
}

// ---------- dans tes mots ----------
function dansTesMots(q) {
  const qn = norm(q);
  if (qn.length < 3 || !isLoggedIn()) return [];
  const moi = currentUserId();
  const extrait = (texte) => {
    const t = String(texte || "");
    const i = t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").indexOf(String(q).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""));
    if (i < 0) return esc(t.slice(0, 90)) + (t.length > 90 ? "…" : "");
    const debut = Math.max(0, i - 30), fin = Math.min(t.length, i + q.trim().length + 50);
    return `${debut > 0 ? "…" : ""}${esc(t.slice(debut, i))}<mark>${esc(t.slice(i, i + q.trim().length))}</mark>${esc(t.slice(i + q.trim().length, fin))}${fin < t.length ? "…" : ""}`;
  };
  const res = [];
  (state.impressions || []).filter((i) => i.user_id === moi && norm(i.contenu).includes(qn)).forEach((i) =>
    res.push({ titre: i.a_voir?.titre || "", quoi: i.episode ? `ép. ${i.episode}` : "impression", texte: extrait(i.contenu) }));
  (state.avis || []).filter((a) => a.user_id === moi && norm(a.commentaire).includes(qn)).forEach((a) => {
    const d = (state.entries || []).find((x) => x.id === a.drama_id);
    res.push({ titre: d ? d.titre : "", quoi: "avis", texte: extrait(a.commentaire) });
  });
  return res.filter((r) => r.titre).slice(0, 8);
}

// ---------- écran de départ ----------
// « Récemment consultés » : les fiches ouvertes depuis la recherche (pas le
// texte tapé), pour y revenir en un geste.
const CLE_CONSULTES = "kdrama_recherche_consultes";
const consultes = () => { try { return JSON.parse(localStorage.getItem(CLE_CONSULTES) || "[]"); } catch (e) { return []; } };
const cleConsulte = (x) => `${x.type}|${x.titre || x.nom || x.id}|${x.role || ""}`;
function memoriserConsulte(item) {
  try { localStorage.setItem(CLE_CONSULTES, JSON.stringify([item, ...consultes().filter((x) => cleConsulte(x) !== cleConsulte(item))].slice(0, 10))); } catch (e) { /* tant pis */ }
}
function consultesHtml() {
  const items = consultes().map((x) => {
    if (x.type === "drama") {
      const d = (state.entries || []).find((e) => e.titre === x.titre);
      if (!d) return "";
      return `<button type="button" class="rg-visage-btn rg-consulte" data-rg-drama="${esc(d.titre)}">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" class="rg-consulte-affiche" loading="lazy">` : `<span class="rg-consulte-affiche motif-flower">${FLOWER_MOTIF_SVG}</span>`}<span>${esc(d.titre)}</span></button>`;
    }
    if (x.type === "personne") {
      const p = personnesUniques().find((pp) => pp.nom === x.nom && pp.role === x.role);
      if (!p) return "";
      return `<button type="button" class="rg-visage-btn" data-rg-personne="${esc(p.nom)}" data-rg-role="${esc(p.role)}">
        ${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="" class="rg-visage" loading="lazy">` : `<span class="rg-visage">${PRUNIER_SVG}</span>`}<span>${esc(nomAffiche(p.nom))}</span></button>`;
    }
    if (x.type === "amie" && isLoggedIn()) {
      return `<button type="button" class="rg-visage-btn" data-rg-amie="${esc(x.id)}" data-rg-pseudo="${esc(x.pseudo || "")}" data-rg-avatar="${esc(x.avatar || "")}">
        ${x.avatar ? `<img src="${esc(x.avatar)}" alt="" class="rg-visage" loading="lazy">` : `<span class="rg-visage motif-flower">${FLOWER_MOTIF_SVG}</span>`}<span>${esc(x.pseudo || "Amie")}</span></button>`;
    }
    return "";
  }).filter(Boolean);
  if (!items.length) return "";
  return `<div class="rg-entete-bloc"><p class="rg-titre">Récemment consultés</p><button type="button" class="text-btn" data-rg-effacer="1">Effacer</button></div>
    <div class="rg-visages">${items.join("")}</div>`;
}
function mesVisages() {
  const compte = new Map();
  (state.mesEntries || []).forEach((d) => (d.personnes_liees || []).filter((p) => (p.role === "acteur" || p.role === "actrice") && p.principal !== false)
    .forEach((p) => compte.set(p.nom, (compte.get(p.nom) || 0) + 1)));
  const parNom = new Map(personnesUniques().map((p) => [p.nom, p]));
  return [...compte.entries()].sort((a, b) => b[1] - a[1]).map(([nom]) => parNom.get(nom)).filter(Boolean).slice(0, 8);
}
function accueilHtml() {
  const blocs = [];
  const vus = consultesHtml();
  if (vus) blocs.push(vus);
  const visages = mesVisages();
  if (visages.length) blocs.push(`<p class="rg-titre">Tes visages</p><div class="rg-visages">${visages.map((p) => `<button type="button" class="rg-visage-btn" data-rg-personne="${esc(p.nom)}" data-rg-role="${esc(p.role)}">
      ${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="" class="rg-visage" loading="lazy">` : `<span class="rg-visage">${PRUNIER_SVG}</span>`}<span>${esc(nomAffiche(p.nom))}</span></button>`).join("")}</div>`);
  if (isLoggedIn()) {
    const suivis = idsSuivis();
    const titres = new Map((state.aVoirCatalogue || []).map((a) => [a.id, a.titre]));
    const enCours = [...new Set((state.progressionsAmies || []).filter((p) => suivis.has(p.user_id)).map((p) => titres.get(p.a_voir_id)).filter(Boolean))];
    const dramas = enCours.map((t) => (state.entries || []).find((d) => memeTitre(d.titre, t))).filter(Boolean).slice(0, 4);
    if (dramas.length) blocs.push(`<p class="rg-titre">Tes amies regardent</p>${dramas.map(ligneDrama).join("")}`);
    const avoir = (state.aVoir || []).map((a) => (state.entries || []).find((d) => memeTitre(d.titre, a.titre))).filter(Boolean).slice(0, 4);
    if (avoir.length) blocs.push(`<p class="rg-titre">Ta liste à voir</p>${avoir.map(ligneDrama).join("")}`);
  }
  if (!blocs.length) {
    // Écran vide (compte tout neuf) : des suggestions concrètes plutôt
    // qu'une phrase d'aide, pour donner un premier geste à faire. Le
    // motif fleur (sceau déjà utilisé en en-tête de l'app) réchauffe
    // ce premier contact plutôt qu'une icône générique.
    blocs.push(`<div class="rg-debut-motif">${FLOWER_MOTIF_SVG}</div><p class="rg-titre" style="text-align:center;">Idées pour commencer</p><div class="rg-puces" style="justify-content:center;">${[
      ["decennie", "2020", "2020s"], ["note", "8", "Note 8+"], ["idol", "1", "Avec idols"], ["statut", "avoir", "À voir"],
    ].map(([cle, val, nom]) => `<button type="button" class="rg-puce" data-rg-filtre="${cle}:${val}">${nom}</button>`).join("")}</div>`);
  }
  // Astuce discrète (toujours visible) : la recherche à deux noms n'est
  // sinon pas devinable — « Song Kang Kim Yoo-jung » → leurs dramas ensemble.
  blocs.push(`<p class="tr-note rg-astuce">Tape deux noms d'acteurs à la suite pour voir leurs dramas en commun.</p>`);
  return blocs.join("");
}

// ---------- résultats ----------
function resultatsHtml(q) {
  const t = norm(q);
  if (t.length < 2) {
    if (!filtresActifs()) return accueilHtml();
    const liste = (state.entries || []).filter(passeFiltres).sort((a, b) => (b.annee || 0) - (a.annee || 0));
    return bloc(`Dramas · ${liste.length}`, "dramas", liste.map(ligneDrama), 12) || `<p class="tr-note">Aucun drama avec ces filtres.</p><button type="button" class="ghost-btn" data-rg-sans-filtre="1">Effacer les filtres</button>`;
  }
  const dramas = (state.entries || []).map((d) => ({ d, s: Math.max(score(q, d.titre), score(q, d.titre_kr), score(q, d.titre_fr)) }))
    .filter((x) => x.s > 0 && passeFiltres(x.d)).sort((a, b) => b.s - a.s || (b.d.annee || 0) - (a.d.annee || 0)).map((x) => x.d);
  const personnes = filtresActifs() ? [] : personnesUniques().map((p) => ({ p, s: Math.max(score(q, p.nom), score(q, nomAffiche(p.nom))) }))
    .filter((x) => x.s > 0).sort((a, b) => b.s - a.s || ((a.p.role === "acteur" || a.p.role === "actrice") ? -1 : 1)).map((x) => x.p);
  const duo = filtresActifs() ? null : deuxNoms(q);
  const blocs = [];
  // Une humeur (« émouvant », « j'ai pleuré »…) : tes dramas étiquetés ainsi.
  if (isLoggedIn() && !filtresActifs()) {
    const humeurs = [...new Set((state.mesEntries || []).flatMap((e) => e.humeurs || []))].filter((h) => score(q, h) >= 70);
    humeurs.forEach((h) => blocs.push(bloc(`Tes dramas « ${esc(h)} »`, `humeur-${h}`, (state.mesEntries || []).filter((e) => (e.humeurs || []).includes(h)).map(ligneDrama))));
  }
  if (duo) blocs.push(`<p class="rg-titre">${esc(nomAffiche(duo.a.nom))} et ${esc(nomAffiche(duo.b.nom))} ensemble</p>${duo.communs.length
    ? duo.communs.map(ligneDrama).join("") : `<p class="tr-note rg-note">Pas encore de drama en commun dans le catalogue.</p>`}`);
  // « viki », « netflix »… : les dramas qui ont un lien vers cette plateforme.
  const parPlateforme = new Map();
  (state.entries || []).forEach((d) => (Array.isArray(d.liens_plateformes) ? d.liens_plateformes : []).forEach((l) => {
    const nom = nomPlateforme(l);
    if (!parPlateforme.has(nom)) parPlateforme.set(nom, new Set());
    parPlateforme.get(nom).add(d);
  }));
  parPlateforme.forEach((liste, nom) => {
    if (score(q, nom) < 85) return;
    const ds = [...liste].filter(passeFiltres).sort((a, b) => (b.annee || 0) - (a.annee || 0));
    blocs.push(bloc(`Sur ${esc(nom)} · ${ds.length}`, `plateforme-${nom}`, ds.map(ligneDrama)));
  });
  blocs.push(bloc(`Dramas${dramas.length ? ` · ${dramas.length}` : ""}`, "dramas", dramas.map(ligneDrama)));
  blocs.push(bloc(`Actrices, acteurs, équipe${personnes.length ? ` · ${personnes.length}` : ""}`, "personnes", personnes.map(lignePersonne)));
  if (isLoggedIn() && !filtresActifs()) {
    const liste = amiesQ === q ? amies : [];
    if (liste.length) blocs.push(`<p class="rg-titre">Amies</p>${liste.map((a) => `
      <button type="button" class="rg-ligne" data-rg-amie="${esc(a.id)}">
        ${a.avatar_url ? `<img src="${esc(a.avatar_url)}" alt="" class="rg-visage" loading="lazy">` : `<span class="rg-visage motif-flower">${FLOWER_MOTIF_SVG}</span>`}
        <span class="rg-texte"><b>${esc(a.pseudo)}</b><small>Voir son profil</small></span>
      </button>`).join("")}`);
    const tesMots = dansTesMots(q);
    if (tesMots.length) blocs.push(`<p class="rg-titre">Dans tes mots</p>${tesMots.map((m) => `
      <button type="button" class="rg-ligne rg-mot" data-rg-drama="${esc(m.titre)}">
        <span class="rg-texte"><b>${esc(m.titre)} <em>· ${esc(m.quoi)}</em></b><small class="rg-extrait">« ${m.texte} »</small></span>
      </button>`).join("")}`);
  }
  const html = blocs.join("");
  if (html) return html;
  // Jamais de cul-de-sac : on propose d'ajouter le drama ou de chercher en ligne.
  const proche = filtresActifs() ? null : leven(q);
  return `<div class="rg-rien">
    ${proche ? `<p class="rg-suggestion">Tu voulais dire <button type="button" class="rg-suggestion-btn" data-rg-recente="${esc(proche)}">${esc(proche)}</button> ?</p>` : ""}
    <p class="tr-note">Pas dans le catalogue pour « ${esc(q)} »${filtresActifs() ? " avec ces filtres" : ""}.</p>
    ${filtresActifs() ? `<button type="button" class="ghost-btn" data-rg-sans-filtre="1">Chercher sans les filtres</button>` : ""}
    ${isLoggedIn() && !filtresActifs() ? tmdbHtml(q) : ""}
    ${isLoggedIn() ? `<button type="button" class="${tmdbTrouves(q).length ? "ghost-btn" : "primary-btn"}" data-rg-ajouter="${esc(q)}">➕ Ajouter « ${esc(q)} » à la main</button>` : ""}
    <a class="ghost-btn rg-en-ligne" href="https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}" target="_blank" rel="noopener">🌐 Chercher « ${esc(q)} » en ligne</a>
  </div>`;
}

// ---- Pas dans le catalogue : on cherche tout de suite sur TMDB ----
// Un toucher sur l'affiche ouvre le formulaire déjà rempli (titre, affiche, épisodes,
// casting) : il ne reste qu'à choisir Vu / Je regarde / À voir et enregistrer.
const cacheTmdb = new Map();
let tmdbEnCours = null;
function tmdbTrouves(q) { return cacheTmdb.get(norm(q)) || []; }
function tmdbHtml(q) {
  if (!getTmdbApiKey() || norm(q).length < 2) return "";
  const cle = norm(q);
  if (!cacheTmdb.has(cle)) { chercherTmdb(q); return `<p class="tr-note rg-tmdb-attente">Recherche en ligne…</p>`; }
  const res = cacheTmdb.get(cle);
  if (!res.length) return "";
  return `<p class="rg-titre">Pas encore dans le catalogue · touche pour l'ajouter</p>
    <div class="rg-tmdb">${res.map((r) => `
      <button type="button" class="rg-tmdb-carte" data-rg-tmdb="${r.id}" data-rg-tmdb-type="${r.type}">
        ${r.poster ? `<img src="https://image.tmdb.org/t/p/w154${esc(r.poster)}" alt="" loading="lazy">` : `<span class="rg-tmdb-vide">🎬</span>`}
        <b>${esc(r.titre)}</b><small>${esc([r.annee, r.type === "film" ? "film" : ""].filter(Boolean).join(" · "))}</small>
      </button>`).join("")}</div>`;
}
async function chercherTmdb(q) {
  const cle = norm(q);
  if (tmdbEnCours === cle) return;
  tmdbEnCours = cle;
  await new Promise((r) => setTimeout(r, 350)); // on attend la fin de la frappe
  if (!state.rechercheGlobale || norm(state.rechercheGlobale.q) !== cle) { if (tmdbEnCours === cle) tmdbEnCours = null; return; }
  try {
    const k = getTmdbApiKey();
    const base = `https://api.themoviedb.org/3/search`;
    const [tv, mv] = await Promise.all([
      fetch(`${base}/tv?api_key=${k}&query=${encodeURIComponent(q.trim())}&language=en-US`).then((r) => r.json()),
      fetch(`${base}/movie?api_key=${k}&query=${encodeURIComponent(q.trim())}&language=en-US`).then((r) => r.json()),
    ]);
    const deja = new Set((state.entries || []).map((e) => norm(e.titre)));
    const res = [
      ...(tv.results || []).map((r) => ({ id: r.id, type: "serie", titre: r.name, original: r.original_name, lang: r.original_language, annee: (r.first_air_date || "").slice(0, 4), poster: r.poster_path, pop: r.popularity || 0 })),
      ...(mv.results || []).map((r) => ({ id: r.id, type: "film", titre: r.title, original: r.original_title, lang: r.original_language, annee: (r.release_date || "").slice(0, 4), poster: r.poster_path, pop: r.popularity || 0 })),
    ].filter((r) => r.titre && !deja.has(norm(r.titre)))
      // Les titres coréens d'abord, puis les plus connus.
      .sort((a, b) => (b.lang === "ko") - (a.lang === "ko") || b.pop - a.pop)
      .slice(0, 6);
    cacheTmdb.set(cle, res);
  } catch (e) {
    console.warn("TMDB", e);
    cacheTmdb.set(cle, []);
  }
  if (tmdbEnCours === cle) tmdbEnCours = null;
  if (state.rechercheGlobale && norm(state.rechercheGlobale.q) === cle) majResultats();
}

// « Tu voulais dire… ? » : quand rien ne correspond, le titre ou le nom le
// plus proche, avec une tolérance plus large que la recherche elle-même
// (1 lettre sur un mot court, jusqu'à ~40 % sur un mot plus long), comparé mot par mot et en entier.
function leven(q) {
  const qc = canon(q).replace(/ /g, "");
  if (qc.length < 4) return null;
  const distance = (a, b) => {
    let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cour = [i];
      for (let j = 1; j <= b.length; j++) cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prec = cour;
    }
    return prec[b.length];
  };
  const candidats = [
    ...(state.entries || []).flatMap((d) => [d.titre, d.titre_fr].filter(Boolean)),
    ...personnesUniques().map((p) => nomAffiche(p.nom)),
  ];
  let meilleur = null, meilleureDist = Infinity;
  for (const c of new Set(candidats)) {
    const entier = canon(c).replace(/ /g, "");
    // En entier, ou contre une suite de mots de même longueur que la requête.
    const motsC = canon(c).split(" ");
    const nbMots = Math.max(1, canon(q).split(" ").length);
    let d = distance(qc, entier);
    for (let i = 0; i + nbMots <= motsC.length; i++) {
      const morceau = motsC.slice(i, i + nbMots).join("");
      if (Math.abs(morceau.length - qc.length) <= 2) d = Math.min(d, distance(qc, morceau));
    }
    if (d < meilleureDist) { meilleureDist = d; meilleur = c; }
  }
  return meilleur && meilleureDist <= (qc.length < 6 ? 1 : Math.floor(qc.length * 0.4)) ? meilleur : null;
}

function majResultats() {
  const zone = document.getElementById("rgResultats");
  if (!zone || !state.rechercheGlobale) return;
  zone.innerHTML = resultatsHtml(state.rechercheGlobale.q);
  const f = document.getElementById("rgFiltres");
  if (f) f.innerHTML = filtresHtml();
}

async function chercherAmies(q) {
  if (!isLoggedIn() || norm(q).length < 2) return;
  try {
    const { data } = await sb.from("profils").select("id, pseudo, avatar_url")
      .ilike("pseudo", `%${q.trim()}%`).neq("id", currentUserId()).limit(6);
    if (state.rechercheGlobale && state.rechercheGlobale.q === q) { amies = data || []; amiesQ = q; majResultats(); }
  } catch (e) { /* hors ligne : on garde les résultats locaux */ }
}

export function ouvrirRechercheGlobale() {
  amies = []; amiesQ = "";
  setState({ rechercheGlobale: { q: "", filtres: {}, tout: null } });
  setTimeout(() => document.getElementById("rgInput")?.focus(), 60);
}

export function renderRechercheGlobale() {
  const r = state.rechercheGlobale;
  if (!r) return "";
  return `<div class="modal-overlay" id="rechercheGlobaleOverlay">
    <div class="modal-sheet rg-sheet" id="rechercheGlobaleSheet">
      <div class="modal-handle"></div>
      <div class="modal-header">
        <div style="flex:1;"><h3>Chercher</h3></div>
        <button class="icon-btn" id="rechercheGlobaleClose" aria-label="Fermer">✕</button>
      </div>
      <div class="modal-body">
        <div class="search-box"><span aria-hidden="true">🔍</span>
          <input id="rgInput" type="search" value="${esc(r.q)}" placeholder="Titre, actrice, acteur, amie, un mot…" autocomplete="off" enterkeyhint="search" aria-label="Chercher">
          ${r.q ? `<button class="clear-q" id="rgClearInput" aria-label="Effacer la recherche">✕</button>` : ""}
        </div>
        <div id="rgFiltres" class="rg-filtres" role="group" aria-label="Filtres">${filtresHtml()}</div>
        <div id="rgResultats" class="rg-resultats" aria-live="polite">${resultatsHtml(r.q)}</div>
      </div>
    </div>
  </div>`;
}

// Un seul écouteur, posé une fois sur le document (les résultats changent sans re-rendu).
let installe = false;
function installer() {
  if (installe) return; installe = true;
  document.addEventListener("click", (e) => {
    if (!state.rechercheGlobale) return;
    const ajout = e.target.closest("[data-rg-avoir]");
    if (ajout) {
      if (ajout.disabled) return;
      ajout.disabled = true; ajout.textContent = "…";
      const d = (state.entries || []).find((x) => x.id === ajout.dataset.rgAvoir);
      ajouterAVoirDepuisCatalogue(ajout.dataset.rgAvoir, { silencieux: true }).then((ok) => {
        if (ok && d) showToast(`${d.titre} ajouté à ta liste à voir.`);
        majResultats();
      });
      return;
    }
    const vuFilm = e.target.closest("[data-fiche-vu]");
    if (vuFilm) { e.stopPropagation(); setState({ rechercheGlobale: null, ajoutRapide: { q: "", choisi: vuFilm.dataset.ficheVu, note: 8, chef: false } }); return; }
    const regarder = e.target.closest("[data-rg-regarder]");
    if (regarder) {
      if (regarder.disabled) return;
      regarder.disabled = true; regarder.textContent = "…";
      regarderAEpisode(regarder.dataset.rgRegarder, 1).then(() => majResultats());
      return;
    }
    const drama = e.target.closest("[data-rg-drama]");
    if (drama) { memoriserConsulte({ type: "drama", titre: drama.dataset.rgDrama }); setState({ rechercheGlobale: null, retourRecherche: { ...state.rechercheGlobale, defilement: defilementResultats() }, dramaModal: drama.dataset.rgDrama, personModal: null, modalStack: [] }); return; }
    const pers = e.target.closest("[data-rg-personne]");
    if (pers) { memoriserConsulte({ type: "personne", nom: pers.dataset.rgPersonne, role: pers.dataset.rgRole }); setState({ rechercheGlobale: null, retourRecherche: { ...state.rechercheGlobale, defilement: defilementResultats() }, personModal: { nom: pers.dataset.rgPersonne, role: pers.dataset.rgRole }, dramaModal: null, modalStack: [] }); return; }
    const amie = e.target.closest("[data-rg-amie]");
    if (amie) { memoriserConsulte({ type: "amie", id: amie.dataset.rgAmie, pseudo: amie.dataset.rgPseudo || amie.querySelector("b")?.textContent || "", avatar: amie.dataset.rgAvatar || amie.querySelector("img")?.getAttribute("src") || "" }); state.rechercheGlobale = null; openProfilPublic(amie.dataset.rgAmie); return; }
    const filtre = e.target.closest("[data-rg-filtre]");
    if (filtre) {
      const [cle, val] = filtre.dataset.rgFiltre.split(":");
      const f = { ...filtres() };
      f[cle] = f[cle] === val ? null : val;
      // « Note 8+ » ne concerne que les dramas vus : il s'exclut avec « À voir » et « Pas encore vus ».
      if (cle === "note" && f.note && f.statut && f.statut !== "vu") f.statut = null;
      if (cle === "statut" && f.statut && f.statut !== "vu") f.note = null;
      state.rechercheGlobale.filtres = f; state.rechercheGlobale.tout = null;
      majResultats(); remonterEnHaut();
      // Le bouton cliqué vient d'être reconstruit : sans ça, le focus est perdu.
      // Seulement avec souris/trackpad, pour ne pas rouvrir le clavier sur mobile.
      if (pointeurPrecis()) document.getElementById("rgInput")?.focus();
      return;
    }
    const tout = e.target.closest("[data-rg-tout]");
    if (tout) { state.rechercheGlobale.tout = tout.dataset.rgTout; majResultats(); return; }
    const recente = e.target.closest("[data-rg-recente]");
    if (recente) {
      const champ = document.getElementById("rgInput");
      state.rechercheGlobale.q = recente.dataset.rgRecente;
      if (champ) { champ.value = state.rechercheGlobale.q; champ.focus(); }
      majResultats(); remonterEnHaut(); chercherAmies(state.rechercheGlobale.q); return;
    }
    if (e.target.closest("[data-rg-effacer]")) { try { localStorage.removeItem(CLE_CONSULTES); } catch (err) { /* rien */ } majResultats(); return; }
    if (e.target.closest("[data-rg-sans-filtre]")) { state.rechercheGlobale.filtres = {}; state.rechercheGlobale.tout = null; majResultats(); remonterEnHaut(); return; }
    const carteTmdb = e.target.closest("[data-rg-tmdb]");
    if (carteTmdb) {
      const type = carteTmdb.dataset.rgTmdbType === "film" ? "film" : "serie";
      const id = Number(carteTmdb.dataset.rgTmdb);
      setState({ rechercheGlobale: null });
      openNew();
      state.draft.type = type;
      appliquerResultatTmdb(id, "drama");
      return;
    }
    const ajouter = e.target.closest("[data-rg-ajouter]");
    if (ajouter) {
      const titre = ajouter.dataset.rgAjouter;
      setState({ rechercheGlobale: null });
      ouvrirAjoutRapide();
      setTimeout(() => {
        const champ = document.getElementById("ar-recherche");
        if (champ) { champ.value = titre; champ.dispatchEvent(new Event("input", { bubbles: true })); }
      }, 80);
    }
  });
}

export function attachRechercheGlobaleListeners() {
  installer();
  document.getElementById("rechercheGlobaleBtn")?.addEventListener("click", ouvrirRechercheGlobale);
  const overlay = document.getElementById("rechercheGlobaleOverlay");
  if (!overlay) return;
  // Retour d'une fiche : on remet la liste de résultats là où on l'avait laissée.
  if (state.rechercheGlobale && state.rechercheGlobale.defilement) {
    const corps = overlay.querySelector(".modal-body");
    if (corps) corps.scrollTop = state.rechercheGlobale.defilement;
    state.rechercheGlobale.defilement = 0;
  }
  const fermer = () => setState({ rechercheGlobale: null });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) fermer(); });
  // Clavier : Échap ferme (depuis le champ ou un résultat), ↓ entre dans
  // les résultats, ↑/↓ s'y déplacent, Entrée dans le champ ouvre le premier.
  overlay.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); fermer(); return; }
    const champ = document.getElementById("rgInput");
    const items = elementsNavigables();
    if (e.target === champ) {
      if (e.key === "ArrowDown" && items.length) { e.preventDefault(); items[0].focus(); }
      else if (e.key === "Enter") {
        const premier = document.querySelector("#rgResultats .rg-ligne, #rgResultats .rg-suggestion-btn");
        if (premier) { e.preventDefault(); premier.click(); }
      }
      return;
    }
    const i = items.indexOf(e.target);
    if (i < 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); (items[i + 1] || items[i]).focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (i === 0) champ?.focus(); else items[i - 1].focus(); }
  });
  document.getElementById("rechercheGlobaleClose")?.addEventListener("click", fermer);
  // Le clavier mobile se ferme dès qu'on fait défiler les résultats au doigt
  // (touchmove : uniquement un geste réel, jamais un défilement programmé).
  overlay.querySelector(".modal-body")?.addEventListener("touchmove", (e) => {
    const champ = document.getElementById("rgInput");
    if (champ && e.target !== champ && document.activeElement === champ) champ.blur();
  }, { passive: true });
  document.getElementById("rgInput")?.addEventListener("input", (e) => {
    state.rechercheGlobale.q = e.target.value;
    state.rechercheGlobale.tout = null;
    majResultats();
    remonterEnHaut();
    majBoutonEffacer(e.target.value);
    clearTimeout(minuteur);
    const q = e.target.value;
    minuteur = setTimeout(() => chercherAmies(q), 350);
  });
}

// Position dans les résultats, pour la retrouver en revenant d'une fiche.
function defilementResultats() {
  const corps = document.querySelector("#rechercheGlobaleSheet .modal-body");
  return corps ? corps.scrollTop : 0;
}
// Une nouvelle recherche (frappe, filtre) repart du haut de la liste.
function remonterEnHaut() {
  const corps = document.querySelector("#rechercheGlobaleSheet .modal-body");
  if (corps) corps.scrollTop = 0;
}
// Souris/trackpad (desktop) : on peut redonner le focus au champ sans
// faire surgir un clavier virtuel.
const pointeurPrecis = () => window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
// Éléments parcourus avec ↑/↓ : lignes de résultats, visages, puces.
function elementsNavigables() {
  return [...document.querySelectorAll("#rgResultats .rg-suggestion-btn, #rgResultats .rg-ligne, #rgResultats .rg-ajout-avoir, #rgResultats .rg-visage-btn, #rgResultats .rg-puce, #rgResultats .rg-voir-tout")];
}

// Affiche/retire le bouton ✕ du champ de recherche sans reconstruire
// tout l'écran (le champ garde le focus pendant la frappe).
function majBoutonEffacer(valeur) {
  const boite = document.querySelector("#rechercheGlobaleSheet .search-box");
  if (!boite) return;
  let bouton = document.getElementById("rgClearInput");
  if (valeur && !bouton) {
    bouton = document.createElement("button");
    bouton.className = "clear-q"; bouton.id = "rgClearInput"; bouton.textContent = "✕";
    bouton.setAttribute("aria-label", "Effacer la recherche");
    bouton.addEventListener("click", () => {
      const champ = document.getElementById("rgInput");
      state.rechercheGlobale.q = "";
      state.rechercheGlobale.tout = null;
      if (champ) { champ.value = ""; champ.focus(); }
      majResultats();
      remonterEnHaut();
      majBoutonEffacer("");
    });
    boite.appendChild(bouton);
  } else if (!valeur && bouton) { bouton.remove(); }
}
