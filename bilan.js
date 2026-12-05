// « Ton année en k-dramas » : un récit plein écran en quelques écrans, à partager en image.
// Proposé en décembre et en janvier (pour l'année qui se termine ou vient de se terminer).
import { ouvrirAllumer } from './allumer.js';
import { state, setState, esc, isLoggedIn, currentUserId, fmtNote, showToast } from './main.js';
import { transitionEncre } from './encre.js';
import { effet, demarrerAmbiance, arreterAmbiance, sonActif, basculerSon } from './son.js';
import { idsSuivis } from './communaute.js';
import { comparerAvecAmie } from './tendances-plus.js';
import { nomAffiche, PRUNIER_SVG } from './casting.js';

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const SAISONS = [["hiver", [11, 0, 1]], ["printemps", [2, 3, 4]], ["été", [5, 6, 7]], ["automne", [8, 9, 10]]];

export function anneeDuBilan(maintenant = new Date()) {
  const m = maintenant.getMonth();
  if (m === 11) return maintenant.getFullYear();
  if (m === 0) return maintenant.getFullYear() - 1;
  return null;
}
// « Depuis ton tout premier drama » : les liens sur tout ce qu'elle a regardé, pas seulement l'année.
// Les scénaristes et réalisateurs qui reviennent (au moins 3 dramas), et les visages les mieux notés et les plus fidèles.
export function calculerToujours(entrees = state.mesEntries || []) {
  const parNom = new Map();
  entrees.forEach((d) => {
    const vus = new Set();
    (d.personnes_liees || []).filter((p) => p.principal !== false && p.nom).forEach((p) => {
      const cle = `${p.role}|${p.nom}`; if (vus.has(cle)) return; vus.add(cle);
      const x = parNom.get(cle) || { nom: p.nom, role: p.role, n: 0, notes: [], titres: [], photo: null };
      x.n += 1; x.titres.push(d);
      if (aNote(d.note)) x.notes.push(Number(d.note));
      x.photo = x.photo || p.photo_url || (state.people || []).find((q) => q.nom === p.nom)?.photo_url || null;
      parNom.set(cle, x);
    });
  });
  const liste = [...parNom.values()].map((x) => ({ ...x, moy: x.notes.length ? x.notes.reduce((a, b) => a + b, 0) / x.notes.length : null,
    titres: x.titres.slice().sort((a, b) => (Number(b.note) || 0) - (Number(a.note) || 0)) }));
  const role = (...r) => liste.filter((x) => r.includes(x.role) && x.n >= 3);
  const parMoy = (a, b) => (b.moy ?? -1) - (a.moy ?? -1) || b.n - a.n;
  const parN = (a, b) => b.n - a.n || (b.moy ?? -1) - (a.moy ?? -1);
  const plumes = role("scenariste").sort(parMoy).slice(0, 2);
  const realisateur = role("realisateur").sort(parN)[0] || null;
  const mieuxNote = (r) => role(r).filter((x) => x.notes.length >= 2).sort(parMoy)[0] || null;
  const coeur = [mieuxNote("actrice"), mieuxNote("acteur")].filter(Boolean);
  const fidele = role("acteur", "actrice").sort(parN)[0] || null;
  if (!plumes.length && !realisateur && !coeur.length) return null;
  const fideleSeul = fidele && !coeur.some((c) => c.nom === fidele.nom) ? fidele : null;
  // Une fiche par personne, avec tous ses dramas vus.
  const coulisses = [...plumes.map((x, k) => ({ ...x, etiquette: k ? "Ton autre plume" : "Ta plume de cœur", metier: "scénariste" })),
    ...(realisateur ? [{ ...realisateur, etiquette: "Le réalisateur qui revient le plus", metier: "réalisation" }] : [])];
  const visages = [...coeur.map((x) => ({ ...x, etiquette: x.role === "acteur" ? "L'acteur le mieux noté" : "L'actrice la mieux notée", metier: x.role })),
    ...(fideleSeul ? [{ ...fideleSeul, etiquette: fideleSeul.role === "acteur" ? "Celui qui revient le plus" : "Celle qui revient le plus", metier: fideleSeul.role }] : [])];
  return { plumes, realisateur, coeur, fidele: fideleSeul, coulisses, visages, nb: entrees.length };
}
const cleChoix = (a) => `kdrama_recap_drama_${a}`;
function choixDramaAnnee(a) { try { return localStorage.getItem(cleChoix(a)); } catch (e) { return null; } }
function choisirDramaAnnee(a, id) { try { localStorage.setItem(cleChoix(a), String(id)); } catch (e) { /* rien */ } }
export function calculerBilan(annee) {
  const vus = (state.mesEntries || []).filter((e) => e.date_visionnage && new Date(e.date_visionnage).getFullYear() === annee);
  if (!vus.length) return null;
  const heures = Math.round(vus.reduce((s, e) => s + (Number(e.episodes) || 0) * (Number(e.duree) || 0), 0) / 60);
  const episodes = vus.reduce((s, e) => s + (Number(e.episodes) || 0), 0);
  // Un seul classement pour tout le récap : la note, puis le coup de cœur, puis le plus récent.
  const aUneNote = (e) => e.note !== null && e.note !== undefined && e.note !== "";
  const classement = vus.slice().sort((a, b) => (Number(b.note) || 0) - (Number(a.note) || 0) || (Number(!!b.chef_doeuvre) - Number(!!a.chef_doeuvre)) || String(b.date_visionnage).localeCompare(String(a.date_visionnage)));
  // Ex aequo en tête (même note, même coup de cœur) : c'est elle qui choisit son drama de l'année.
  const tete = classement[0];
  const exaequo = tete ? classement.filter((d) => Number(d.note) === Number(tete.note) && !!d.chef_doeuvre === !!tete.chef_doeuvre) : [];
  const choix = choixDramaAnnee(annee);
  const k = exaequo.length > 1 ? classement.findIndex((d) => String(d.id) === choix && exaequo.includes(d)) : -1;
  if (k > 0) classement.unshift(...classement.splice(k, 1));
  const prefere = classement[0];
  const notes = classement.filter(aUneNote);
  const top3 = notes.slice(0, 3);
  const flops = notes.length >= 4 ? notes.slice(3).reverse().slice(0, 3) : [];
  const compte = (role) => {
    const c = new Map();
    vus.forEach((d) => (d.personnes_liees || []).filter((p) => p.role === role && p.principal !== false).forEach((p) => c.set(p.nom, (c.get(p.nom) || 0) + 1)));
    const [nom, n] = [...c.entries()].sort((a, b) => b[1] - a[1])[0] || [];
    if (!nom) return null;
    const p = (state.people || []).find((x) => x.nom === nom && x.role === role);
    // ses dramas de l'année, du mieux noté au moins bien noté
    const titres = classement.filter((d) => (d.personnes_liees || []).some((q) => q.role === role && q.nom === nom && q.principal !== false));
    return { nom, n, photo: p?.photo_url || null, titres };
  };
  const parMois = Array.from({ length: 12 }, () => 0);
  vus.forEach((e) => { parMois[new Date(e.date_visionnage).getMonth()] += 1; });
  // À égalité, le mois le plus récent.
  const moisRecord = parMois.lastIndexOf(Math.max(...parMois));
  const saison = SAISONS.map(([nom, mois]) => [nom, mois.reduce((s, m) => s + parMois[m], 0)]).sort((a, b) => b[1] - a[1])[0];
  const humeurs = new Map();
  vus.forEach((e) => (e.humeurs || []).forEach((h) => humeurs.set(h, (humeurs.get(h) || 0) + 1)));
  const humeur = [...humeurs.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const moi = currentUserId();
  const mots = (state.impressions || []).filter((i) => i.user_id === moi && i.created_at && new Date(i.created_at).getFullYear() === annee).length;
  let ame = null;
  if (isLoggedIn()) {
    const suivis = idsSuivis();
    (state.membres || []).filter((m) => suivis.has(m.id)).forEach((m) => {
      const c = comparerAvecAmie(state.mesEntries || [], m.id);
      if (c && c.accord !== null && c.nbAccord >= 2 && (!ame || c.accord > ame.accord)) ame = { pseudo: m.pseudo, accord: c.accord, n: c.nbAccord };
    });
  }
  // Tous les visages de l'année (premiers rôles), les plus présents d'abord, puis ceux des dramas les mieux notés.
  const visages = new Map();
  vus.slice().sort((a, b) => (Number(b.note) || 0) - (Number(a.note) || 0)).forEach((d) => (d.personnes_liees || [])
    .filter((p) => (p.role === "acteur" || p.role === "actrice") && p.principal !== false).forEach((p) => {
      const v = visages.get(p.nom) || { nom: p.nom, role: p.role, photo: null, n: 0, titres: [] };
      v.n += 1; v.titres.push(d.titre);
      v.photo = v.photo || p.photo_url || (state.people || []).find((x) => x.nom === p.nom)?.photo_url || null;
      visages.set(p.nom, v);
    }));
  const tousVisages = [...visages.values()].sort((a, b) => b.n - a.n);
  // Les duos à l'écran : l'actrice et l'acteur principaux de chaque drama, les mieux notés d'abord.
  const photoDe = (p) => p.photo_url || (state.people || []).find((x) => x.nom === p.nom)?.photo_url || null;
  const duos = vus.slice().sort((a, b) => (Number(b.note) || 0) - (Number(a.note) || 0)).map((d) => {
    const prem = (role) => (d.personnes_liees || []).filter((p) => p.role === role && p.principal !== false).sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99))[0];
    const elle = prem("actrice"), lui = prem("acteur");
    return elle && lui ? { titre: d.titre, note: d.note, elle: { nom: elle.nom, photo: photoDe(elle) }, lui: { nom: lui.nom, photo: photoDe(lui) } } : null;
  }).filter(Boolean);
  const liste = vus.slice().sort((a, b) => String(a.date_visionnage).localeCompare(String(b.date_visionnage)));
  return { annee, exaequo: exaequo.length > 1 ? exaequo : [], toujours: calculerToujours(), nb: vus.length, liste, classement, top3, flops, tousVisages, duos, heures, episodes, prefere, actrice: compte("actrice"), acteur: compte("acteur"), moisRecord, nbMois: parMois[moisRecord], saison, humeur, mots, ame };
}

function ecrans(b) {
  const e = [];
  e.push({ type: "intro", fond: "nuit", sur: "Ton année", annee: b.annee, titre: "en k-dramas", texte: "Allume les lanternes : voici ce que tu as vécu cette année." });
  e.push({ type: "chiffres", fond: "ocre", sur: "Ton année en chiffres", nb: b.nb, episodes: b.episodes, heures: b.heures });
  e.push({ type: "grille", fond: "papier", sur: `Tes ${b.nb} drama${b.nb > 1 ? "s" : ""} de ${b.annee}`, grille: b.classement });
  if (b.prefere) e.push({ type: "drama", fond: "prunier", sur: "Ton drama de l'année", drama: b.prefere, titre: b.prefere.titre, texte: b.prefere.chef_doeuvre ? "Un chef-d'œuvre, rien de moins." : "", exaequo: b.exaequo });
  if (b.top3.length >= 3) e.push({ type: "podium", fond: "ocre", sur: "Ton top 3", podium: b.top3 });
  if (b.flops.length) e.push({ type: "flops", fond: "pluie", sur: `Te${b.flops.length > 1 ? `s ${b.flops.length}` : "on"} flop${b.flops.length > 1 ? "s" : ""}`, flops: b.flops });
  // Les visages : seulement s'ils reviennent dans au moins deux dramas de l'année.
  if ((b.actrice && b.actrice.n >= 2) || (b.acteur && b.acteur.n >= 2)) e.push({ type: "visages-annee", fond: "jade", sur: "Les visages de ton année", duo: [b.actrice, b.acteur].filter((x) => x && x.n >= 2) });
  if (b.tousVisages.length) e.push({ type: "visages", fond: "papier", sur: "Tous les visages de ton année", visages: b.tousVisages.slice(0, 16), reste: Math.max(0, b.tousVisages.length - 16) });
  if (b.duos.length) e.push({ type: "duos", fond: "prunier", sur: "Les duos de ton année", duos: b.duos.slice(0, 5) });
  // Depuis le tout premier drama : un écran par personne, son nom en grand et les affiches de ses dramas qui surgissent.
  const fondPersonne = { "scénariste": "pop-plume", "réalisation": "pop-camera", actrice: "pop-actrice", acteur: "pop-acteur" };
  [...(b.toujours?.coulisses || []), ...(b.toujours?.visages || [])].forEach((x) => e.push({ type: "personne", fond: fondPersonne[x.metier] || "papier", sur: "Depuis ton tout premier drama", p: x }));
  if (b.ame) e.push({ type: "ame", fond: "jade", sur: "Ton âme sœur de dramas", ame: b.ame, titre: b.ame.pseudo, texte: `d'accord sur ${b.ame.n} dramas que vous avez notés toutes les deux.` });
  e.push({ type: "fin", fond: "nuit", sur: `${b.annee}, c'était ton année`, titre: "À l'année prochaine", texte: "Partage ton récap à tes amies, et allume d'autres lanternes en " + (b.annee + 1) + ".", fin: true });
  return e;
}

// ---------- éléments graphiques ----------
// Coin de papier façon dancheong (jade, rouge, or).
const COIN = `<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M1 29 V1 H29" fill="none" stroke="#2f7466" stroke-width="2.4"/><path d="M5 29 V5 H29" fill="none" stroke="#b8433a" stroke-width="1.2"/><path d="M8 29 V8 H29" fill="none" stroke="#c9a24a" stroke-width=".8"/><circle cx="8" cy="8" r="4.2" fill="#b8433a"/><circle cx="8" cy="8" r="2" fill="#c9a24a"/><path d="M14 8 h6 M8 14 v6" stroke="#2f7466" stroke-width="1.4"/></svg>`;
const coins = () => ["hg", "hd", "bg", "bd"].map((p) => `<span class="rc-coin ${p}">${COIN}</span>`).join("");
// Nœud maedeup avec son gland qui se balance.
const NOEUD = `<svg class="rc-noeud" viewBox="0 0 34 72" aria-hidden="true"><path d="M17 0 v6" stroke="#b8433a" stroke-width="2"/><g fill="none" stroke="#b8433a" stroke-width="2.4"><path d="M17 8 c-10 -2 -14 8 -6 11 c-9 3 -6 14 3 10 c2 -1 3 -2 3 -2 c0 0 1 1 3 2 c9 4 12 -7 3 -10 c8 -3 4 -13 -6 -11 z"/><circle cx="17" cy="19" r="3.2" fill="#e3b94f" stroke="#b8433a"/></g><g class="rc-gland"><path d="M17 31 v6" stroke="#b8433a" stroke-width="2"/><rect x="13" y="37" width="8" height="5" rx="1.5" fill="#c9a24a"/><path d="M13 42 h8 l3 26 h-14 z" fill="#b8433a"/><path d="M14 46 l-1 21 M17 46 v22 M20 46 l1 21" stroke="#8e2f28" stroke-width=".7"/></g></svg>`;
const NOEUD_PETIT = `<svg class="rc-noeud-petit" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 0 c-4 0 -5 4 -2 5 c-3 1 -1 5 2 4 c3 1 5 -3 2 -4 c3 -1 2 -5 -2 -5z" fill="#b8433a"/></svg>`;
const CACHET = (annee) => `<span class="rc-cachet" aria-hidden="true"><b>KDRAMA</b><b>TIC</b><b>${annee}</b></span>`;
const aNote = (n) => n !== null && n !== undefined && n !== "";
// Médaillon : fin double cercle doré, teinte rose (actrice) ou jade (acteur).
function medaillon(p, role, taille, classe = "") {
  return `<span class="rc-med ${role === "acteur" ? "lui" : "elle"} ${classe}" style="--t:${taille}px"><span class="bilan-prunier">${PRUNIER_SVG}</span>${p && p.photo ? `<img src="${esc(p.photo)}" alt="" onerror="this.remove()">` : ""}</span>`;
}
function initiale(nom, role, taille, classe = "") {
  return `<span class="rc-med ${role} ${classe}" style="--t:${taille}px"><span class="rc-initiale">${esc(String(nom || "?").trim().charAt(0).toUpperCase())}</span></span>`;
}
// Affiche en rouleau, avec le sceau de la note.
function rouleau(d, grand = false) {
  return `<span class="rc-rouleau ${grand ? "grand" : ""}"><span class="rc-rouleau-titre">${esc(d.titre)}</span>${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" onerror="this.remove()">` : ""}${aNote(d.note) ? `<i class="rc-sceau">${esc(fmtNote(Number(d.note)))}</i>` : ""}</span>`;
}
// ---------- relief : lanternes 3D, lettres cinétiques, lumière ----------
function lanterne3d(w, t = 9, style = "") {
  const h = Math.round(w * 1.25);
  return `<span class="rv-lt" style="--w:${w}px;--h:${h}px;--t:${t}s;${style}" aria-hidden="true"><span class="rv-lt-fil"></span><span class="rv-lt-corps"></span><span class="rv-lt-cotes">${Array.from({ length: 12 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</span><span class="rv-lt-cap h"></span><span class="rv-lt-cap b"></span><span class="rv-lt-gland"></span></span>`;
}
const lettres = (txt, cls = "") => [...String(txt)].map((c, k) => `<span class="rv-l ${cls}" style="--i:${k}">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("");
function bokeh(n, graine) {
  let x = graine * 7919 + 13; const a = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  return Array.from({ length: n }, () => `<span class="rv-bokeh" style="left:${(a() * 100).toFixed(1)}%;top:${(8 + a() * 80).toFixed(1)}%;--s:${Math.round(10 + a() * 36)}px;--d:${(9 + a() * 8).toFixed(1)}s;--bx:${Math.round((a() - .5) * 30)}px;animation-delay:${(-a() * 10).toFixed(1)}s"></span>`).join("");
}
function envol(n, graine) {
  let x = graine * 4243 + 7; const a = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  return `<div class="rv-scene">${Array.from({ length: n }, () => {
    const z = [-420, -300, -200, -120, -40, 0, 40][Math.floor(a() * 7)], w = [16, 20, 24, 28, 34][Math.floor(a() * 5)];
    return `<span class="rv-envol" style="left:${(a() * 92).toFixed(1)}%;--d:${(11 + a() * 9).toFixed(1)}s;--dx:${Math.round((a() - .5) * 60)}px;--z:${z}px;animation-delay:${(-a() * 18).toFixed(1)}s;filter:blur(${Math.max(0, -z / 160).toFixed(1)}px);opacity:${Math.min(1, 1 + z / 700).toFixed(2)}">${lanterne3d(w, 6 + w / 8)}</span>`;
  }).join("")}</div>`;
}
const feuillesOr = (n) => Array.from({ length: n }, (_, k) => `<span class="rv-feuille" style="left:${(k * 37) % 96 + 2}%;--d:${7 + (k % 5)}s;--fx:${((k % 5) - 2) * 24}px;animation-delay:${(-k * .9).toFixed(1)}s"></span>`).join("");
const eclats = () => [[12, 14, .2], [75, 25, 1.1], [30, 68, 1.7], [88, 78, .7], [50, 8, 2.1]].map(([x, y, d]) => `<span class="rv-eclat" style="left:${x}%;top:${y}%;animation-delay:${d}s"></span>`).join("");
const RAYONS = `<span class="rv-rayons-pivot"><span class="rv-rayons"></span></span>`;

// Apparition échelonnée.
let ordre = 0;
const ent = (cls = "") => `class="rc-in ${cls}" style="--d:${(ordre++ * 0.14).toFixed(2)}s"`;

function lanternes(n, graine) {
  let x = graine * 9301 + 49297, h = "";
  const alea = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  for (let k = 0; k < n; k++) {
    const gauche = alea() < 0.5, pos = gauche ? 3 + alea() * 9 : 88 + alea() * 9;
    h += `<span class="rc-lanterne" style="left:${pos.toFixed(1)}%;--e:${(0.7 + alea() * 0.5).toFixed(2)};animation-delay:${(-alea() * 12).toFixed(1)}s"></span>`;
  }
  return h;
}
function petales(n) {
  return Array.from({ length: n }, (_, k) => `<span class="rc-petale" style="left:${(8 + (k * 37) % 90)}%;animation-delay:${(-(k * 1.3) % 9).toFixed(1)}s;--r:${(k * 47) % 360}deg"></span>`).join("");
}
const DECORS = {
  nuit: () => `<span class="rc-ciel" aria-hidden="true"></span><span class="rc-lune" aria-hidden="true"></span><img class="rc-bas" src="images/recap-nuit.svg" alt="">`,
  ocre: () => `<img class="rc-bas" src="images/recap-hanok.svg" alt="">`,
  papier: () => `<img class="rc-bas" src="images/recap-encre.svg" alt="">`,
  jade: () => `<img class="rc-bas" src="images/recap-bambou.svg" alt="">`,
};

// ---------- rendu ----------
export function banniereBilanHtml({ accueil = false } = {}) {
  const annee = anneeDuBilan();
  if (!annee || !isLoggedIn()) return "";
  const b = calculerBilan(annee);
  // Sur l'accueil, même sans drama vu cette année : une invitation qui donne envie, et qui ouvre l'ajout d'un drama.
  if (!b) return accueil ? `<button type="button" class="bilan-banniere accueil" data-bilan-debloquer="1">
    <span class="bilan-banniere-lanternes" aria-hidden="true"><i></i><i></i><i></i></span>
    <span><b>Ton année ${annee} en k-dramas</b><small>Ton récap t'attend. Touche les affiches de tes dramas pour l'allumer ›</small></span>
  </button>` : "";
  setTimeout(() => chargerGsap(), 1500);
  return `<button type="button" class="bilan-banniere${accueil ? " accueil" : ""}" data-bilan-ouvrir="1">
    <span class="bilan-banniere-lanternes" aria-hidden="true"><i></i><i></i><i></i></span>
    <span><b>Ton année ${annee} en k-dramas</b><small>${b.nb} drama${b.nb > 1 ? "s" : ""}, ton drama de l'année, tes visages… Regarde ton récap ›</small></span>
  </button>`;
}
// Les animations d'entrée ne se jouent qu'à l'arrivée sur un écran, pas à chaque nouveau rendu de l'appli.
let dernierEcran = null;
// Passage d'un écran à l'autre : fondu glissé (View Transitions) quand le navigateur sait le faire.
let cible = null;
const ENCRES = { nuit: ["#16224a", "#0a1130"], ocre: ["#f3d9a8", "#b9785a"], papier: ["#ece0c8", "#8a7a62"], prunier: ["#f6d3da", "#c9566f"], jade: ["#cfe8e0", "#2f7466"], pluie: ["#cfd8e5", "#3c5070"] };
let dernierPoint = null, derniereCible = null;
function allerA(i, sens) {
  // Plusieurs touchers rapides s'additionnent même si la transition précédente n'est pas finie.
  if (cible !== null && state.bilan && cible !== state.bilan.i) i = Math.max(0, cible + sens);
  cible = i;
  derniereCible = i;
  // Si d'autres touchers arrivent pendant l'encre, on va toujours au dernier écran demandé.
  const changer = () => { cible = null; const v = derniereCible; if (state.bilan && v !== null && state.bilan.i !== v) setState({ bilan: { ...state.bilan, i: v } }); };
  const b = state.bilan && calculerBilan(state.bilan.annee);
  const liste = b ? ecrans(b) : [];
  const suivant = liste[Math.min(i, liste.length - 1)];
  if (!suivant || i === state.bilan.i) { changer(); return; }
  effet("page");
  // Une goutte d'encre de la couleur de l'écran suivant s'étale depuis le doigt.
  transitionEncre(ENCRES[suivant.fond] || ENCRES.papier, changer, dernierPoint);
}

// ---------- après chaque rendu : 3D, sons, chorégraphie ----------
let gsapPret = null;
const chargerGsap = () => gsapPret || (gsapPret = new Promise((ok) => {
  if (window.gsap) { ok(window.gsap); return; }
  const sc = document.createElement("script"); sc.src = "vendor/gsap.min.js"; sc.onload = () => ok(window.gsap || null); sc.onerror = () => ok(null); document.head.appendChild(sc);
}));
const tempo = (ms, f) => setTimeout(() => { if (state.bilan) f(); }, ms);
function sonsEcran(type, b) {
  if (type === "intro") { demarrerAmbiance(); effet("souffle"); }
  else if (type === "chiffres") { [200, 320, 900, 980, 1060].forEach((ms) => tempo(ms, () => effet("volet"))); }
  else if (type === "drama") { tempo(300, () => effet("note")); tempo(1400, () => effet("tampon")); }
  else if (type === "podium") { [300, 550, 800].forEach((ms) => tempo(ms, () => effet("volet"))); tempo(1100, () => effet("accord")); }
  else if (type === "flops") { tempo(300, () => effet("souffle")); }
  else if (type === "personne") { tempo(250, () => effet("accord")); [700, 820, 940, 1060, 1180, 1300].forEach((ms) => tempo(ms, () => effet("volet"))); }
  else if (type === "duos" || type === "visages-annee" || type === "ame") { tempo(250, () => effet("accord")); }
  else if (type === "fin") { effet("souffle"); tempo(1100, () => effet("tampon")); }
  else tempo(200, () => effet("note"));
}
function choregraphier(el, g) {
  el.classList.add("rv-gsap");
  const tl = g.timeline({ defaults: { ease: "expo.out" } });
  const sur = el.querySelector(".rc-haut .bilan-sur");
  if (sur) tl.from(sur, { y: -14, opacity: 0, duration: .6 });
  const lettres = el.querySelectorAll(".rv-l");
  if (lettres.length) tl.from(lettres, { yPercent: 110, rotateX: -80, opacity: 0, duration: .75, stagger: .035, ease: "back.out(1.8)" }, "-=.35");
  const heros = el.querySelectorAll(".rv-volet, .rv-incline-cadre, .rv-carrousel-zone, .rv-marche, .rv-flop, .rv-piece, .rv-orbite-scene, .rc-papier, .rc-duo-annee > div");
  if (heros.length) tl.from(heros, { scale: .84, y: 34, opacity: 0, duration: 1, stagger: .12, ease: "back.out(1.5)", clearProps: "scale,y" }, lettres.length ? "-=.55" : "-=.3");
  const pops = el.querySelectorAll(".rv-pop");
  if (pops.length) tl.from(pops, { scale: 0, rotation: (k) => (k % 2 ? 28 : -28), y: 60, opacity: 0, duration: .8, stagger: .11, ease: "back.out(2.4)" }, "-=.5");
  const reste = [...el.querySelectorAll(".rc-in")].filter((x) => !x.classList.contains("rc-bouton") && !x.closest(".rc-haut"));
  if (reste.length) tl.from(reste, { y: 16, opacity: 0, duration: .6, stagger: .07 }, "-=.6");
  const bouton = el.querySelector(".rc-bouton");
  if (bouton) tl.from(bouton, { y: 24, opacity: 0, duration: .55, ease: "back.out(1.4)" }, "-=.3");
}
function apresRendu(e, deja) {
  const el = document.getElementById("bilanEcran");
  if (!el || !state.bilan) return;
  // vraie 3D sur l'intro et la fin (chargée seulement quand il faut)
  if (el.querySelector("[data-recap-3d]") || window.__recap3d) {
    import('./recap-3d.js').then((m) => { window.__recap3d = true; m.monterScene3d(); }).catch(() => {});
  }
  if (deja) return;
  sonsEcran(e.type);
  const reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // GSAP déjà chargé : chorégraphie complète ; sinon on garde les entrées CSS pour cet écran et on le précharge.
  if (!reduit && window.gsap) choregraphier(el, window.gsap); else chargerGsap();
}

// Une fois par an, à l'ouverture : « Ton récap est prêt ».
const cleInvitation = (a) => `kdrama_recap_propose_${a}`;
export function renderInvitationBilan() {
  if (state.bilan || !state.invitationBilan) return "";
  const a = state.invitationBilan;
  return `<div class="modal-overlay rv-invit-fond" data-bilan-invit-fermer="1">
    <div class="modal-sheet rv-invit" role="dialog" aria-label="Ton récap ${a} est prêt">
      <div class="rv-invit-scene" aria-hidden="true">${RAYONS}${lanterne3d(64, 9)}</div>
      <p class="rv-invit-sur">Ton récap est prêt</p>
      <h2 class="rv-invit-titre rv-or">${lettres(`Ton année ${a}`)}</h2>
      <p class="rv-invit-texte">Tes dramas, tes visages, tes duos et ton âme sœur de dramas, en lanternes et en relief.</p>
      <button class="primary-btn" data-bilan-ouvrir="1">🏮 Voir mon récap</button>
      <button class="text-btn" data-bilan-invit-fermer="1">Plus tard</button>
    </div></div>`;
}
export function proposerBilan() {
  const a = anneeDuBilan();
  if (!a || !isLoggedIn() || state.bilan) return;
  try { if (localStorage.getItem(cleInvitation(a))) return; } catch (e) { return; }
  if (!calculerBilan(a)) return;
  setState({ invitationBilan: a });
}
const vuInvitation = () => { try { localStorage.setItem(cleInvitation(state.invitationBilan || anneeDuBilan()), "1"); } catch (e) { /* rien */ } };

export function renderBilan() {
  const r = state.bilan;
  if (!r) { dernierEcran = null; return ""; }
  const b = calculerBilan(r.annee);
  if (!b) return "";
  const liste = ecrans(b);
  const i = Math.min(r.i || 0, liste.length - 1);
  const e = liste[i];
  ordre = 0;
  const cle = `${b.annee}-${i}`, deja = cle === dernierEcran;
  dernierEcran = cle;
  requestAnimationFrame(() => apresRendu(e, deja));
  const sur = `<p ${ent("bilan-sur")}>${esc(e.sur)}</p>`;
  let milieu = "";
  if (e.type === "intro") {
    milieu = `<p class="rc-pix rc-annee rv-cin rv-or">${lettres(e.annee)}</p><h2 class="bilan-titre rv-cin">${lettres(e.titre)}</h2>
      <div class="rv-lanterne-centre">${lanterne3d(72, 10)}</div><p ${ent("bilan-texte rv-voile")}>${esc(e.texte)}</p>`;
  } else if (e.type === "chiffres") {
    const nb = String(e.nb).padStart(2, "0");
    milieu = `<div class="rv-volets" aria-label="${e.nb} dramas">${[...nb].map((c, k) => `<span class="rv-volet" style="--i:${k}"><b class="rc-pix rv-relief">${c}</b></span>`).join("")}</div>
      <p ${ent("rc-chiffres-nom")}>drama${e.nb > 1 ? "s" : ""} terminé${e.nb > 1 ? "s" : ""}</p>
      <div class="rv-volets petits" aria-label="${e.episodes} épisodes">${[...String(e.episodes)].map((c, k) => `<span class="rv-volet jade" style="--i:${k + 3}"><b class="rc-pix">${c}</b></span>`).join("")}</div>
      <p ${ent("rc-chiffres-sous")}>épisodes regardés${e.heures ? `, soit ${e.heures} heures` : ""}</p>
      <p ${ent("rc-chiffres-note")}>De quoi faire le tour de Séoul à pied… plusieurs fois.</p>`;
  } else if (e.type === "grille") {
    const liste = e.grille.slice(0, 12);
    const pas = 360 / liste.length, rayon = Math.round(Math.max(150, liste.length * 19));
    milieu = `<div class="rv-projecteur" aria-hidden="true"></div>
      <div class="rv-carrousel-zone" data-carrousel="1"><div class="rv-sol"></div><div class="rv-carrousel" style="--r:${rayon}px">${liste.map((d, k) => `<span class="rv-face" style="--a:${(k * pas).toFixed(1)}deg">${rouleau(d)}</span>`).join("")}</div></div>
      <p ${ent("rc-etiquette centre")}>Drama de l'année</p><h2 ${ent("bilan-titre")}>${esc(b.prefere.titre)}</h2><p ${ent("rv-aide")}>Glisse pour faire tourner le carrousel</p>`;
  } else if (e.type === "drama") {
    milieu = `<div class="rv-incline-cadre"><div class="rv-incline">${rouleau(e.drama, true)}<span class="rv-reflet"></span>${eclats()}</div>${e.drama.chef_doeuvre ? `<span class="rv-sceau-rond">CHEF-<br>D'ŒUVRE<br><b>${b.annee}</b></span>` : ""}<span class="rv-ombre-sol"></span></div>
      <h2 class="bilan-titre rv-cin">${lettres(e.titre)}</h2>${e.texte ? `<p ${ent("bilan-texte rc-italique")}>${esc(e.texte)}</p>` : ""}
      ${e.exaequo.length > 1 ? `<div class="rc-exaequo" data-partage-ignorer><p>Ex aequo à ${esc(fmtNote(Number(e.drama.note)))}/10 : choisis ton drama de l'année</p>
        <div class="rc-exaequo-choix">${e.exaequo.map((d) => `<button type="button" class="${String(d.id) === String(e.drama.id) ? "actif" : ""}" data-bilan-choisir="${esc(d.id)}" aria-pressed="${String(d.id) === String(e.drama.id)}" aria-label="${esc(d.titre)}">${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="">` : `<span>${esc(d.titre)}</span>`}</button>`).join("")}</div></div>` : ""}`;
  } else if (e.type === "podium") {
    const [p1, p2, p3] = e.podium;
    const marche = (d, rang, hauteur) => `<div class="rv-marche r${rang}" style="--h:${hauteur}px;--i:${3 - rang}">
        <span class="rv-marche-affiche">${rouleau(d)}</span>
        <span class="rv-marche-bloc"><span class="rv-marche-dessus"></span><b class="rc-pix">${rang}</b></span>
        <small>${esc(d.titre)}</small></div>`;
    milieu = `<div class="rv-podium">${marche(p2, 2, 92)}${marche(p1, 1, 132)}${marche(p3, 3, 66)}</div>
      <p ${ent("bilan-texte")}>Tes trois coups de cœur de l'année.</p>`;
  } else if (e.type === "flops") {
    milieu = `<div class="rv-flops">${e.flops.map((d, k) => `<div class="rv-flop" style="--i:${k};--r:${[-8, 4, -3][k]}deg">${rouleau(d)}<small>${esc(d.titre)}</small></div>`).join("")}</div>
      <p ${ent("bilan-texte")}>Pas pour toi cette fois… on passe à autre chose ☔</p>`;
  } else if (e.type === "visages-annee") {
    milieu = `<div class="rc-duo-annee rv-duo${e.duo.length > 1 ? " deux" : ""}"><span class="rv-aura"></span>${e.duo.map((p, k) => `<div><span class="rv-piece rv-spec" style="--i:${k}">${medaillon(p, p === b.acteur ? "acteur" : "actrice", e.duo.length > 1 ? 96 : 116)}</span><b>${esc(nomAffiche(p.nom))}</b><small>${p.n} drama${p.n > 1 ? "s" : ""}</small>
        <span class="rc-visage-affiches">${(p.titres || []).slice(0, 4).map((d, j) => `<span class="rv-pop" style="--i:${j + k * 2};--r:${[-6, 5, -3, 4][j]}deg">${rouleau(d)}<small>${esc(d.titre)}</small></span>`).join("")}</span></div>`).join("")}</div>`;
  } else if (e.type === "visages") {
    milieu = `<div class="rc-papier rc-visages">${coins()}<div class="rc-visages-grille">${e.visages.map((p) => `<div ${ent("rc-visage")}>${medaillon(p, p.role, 58)}${p.n > 1 ? `<i class="rc-fois">${p.n}</i>` : ""}<b>${esc(nomAffiche(p.nom))}</b><small>${esc(p.titres[0])}</small></div>`).join("")}</div>${e.reste ? `<p class="rc-reste">et ${e.reste} autres visages</p>` : ""}</div>`;
  } else if (e.type === "duos") {
    const [p0, ...autres] = e.duos;
    milieu = `<p ${ent("rc-etiquette centre")}>Ton duo préféré</p>
      <div class="rc-scene rv-duo"><span class="rv-aura"></span><span class="rv-piece rv-spec" style="--i:0">${medaillon(p0.elle, "actrice", 100)}</span>${NOEUD}<span class="rv-piece rv-spec" style="--i:1">${medaillon(p0.lui, "acteur", 100)}</span></div>
      <p class="rc-duo-noms rv-cin">${lettres(`${nomAffiche(p0.elle.nom)} & ${nomAffiche(p0.lui.nom)}`)}</p>
      <p ${ent("rc-duo-titre")}>${esc(p0.titre)}${aNote(p0.note) ? ` · <b class="rc-pix">${esc(fmtNote(Number(p0.note)))}</b>` : ""}</p>
      ${autres.length ? `<div class="rv-duos-liste">${autres.map((x) => `<div ${ent("rv-couple")}><span class="rv-couple-visages">${medaillon(x.elle, "actrice", 28)}${medaillon(x.lui, "acteur", 28)}</span><span class="rv-couple-texte"><b>${esc(nomAffiche(x.elle.nom))} &amp; ${esc(nomAffiche(x.lui.nom))}</b><small>${esc(x.titre)}</small></span>${aNote(x.note) ? `<b class="rc-pix rv-couple-note">${esc(fmtNote(Number(x.note)))}</b>` : ""}</div>`).join("")}</div>` : ""}`;
  } else if (e.type === "personne") {
    const x = e.p, acteur = x.metier === "acteur" || x.metier === "actrice", affiches = x.titres.slice(0, 6), n = affiches.length;
    const moy = x.moy !== null ? `${fmtNote(Math.round(x.moy * 10) / 10)}/10` : "";
    const nom = nomAffiche(x.nom);
    const tete = acteur
      ? `<span class="pp-photo">${x.photo ? `<img src="${esc(x.photo)}" alt="" onerror="this.remove()">` : ""}<i>${esc(nom.charAt(0))}</i></span>`
      : `<span class="pp-sceau" aria-hidden="true"><b>${x.metier === "scénariste" ? "작가" : "감독"}</b><small>${x.metier === "scénariste" ? "PLUME" : "CAMÉRA"}</small></span>`;
    const pas = n <= 3 ? 13 : n === 4 ? 10 : 7.5;
    milieu = `<div class="pp">
      <p class="pp-pilule">${esc(x.etiquette)}</p>
      <div class="pp-tete${n > 3 ? " compact" : ""}"><span class="pp-rayons" aria-hidden="true"></span><span class="pp-onde" aria-hidden="true"></span><span class="pp-onde b" aria-hidden="true"></span>${tete}
        <span class="pp-sticker"><b class="rc-pix">${x.n}</b><small>dramas</small></span></div>
      <h2 class="pp-nom${nom.length > 14 ? " long" : ""}"><span class="pp-echo" aria-hidden="true">${esc(nom)}</span><span class="pp-echo e2" aria-hidden="true">${esc(nom)}</span><span class="pp-plein">${esc(nom)}</span></h2>
      <p class="pp-sous">${esc(x.metier)}${moy ? ` · ma moyenne <b class="rc-pix">${moy}</b>` : ""}</p>
      <div class="pp-eventail n${n}">${affiches.map((d, k) => `<span class="pp-carte" style="--a:${((k - (n - 1) / 2) * pas).toFixed(1)}deg;--i:${k}"><span class="pp-carte-in">${rouleau(d)}<small class="pp-titre">${esc(d.titre)}</small><span class="pp-reflet"></span></span></span>`).join("")}</div>
      ${x.titres.length > n ? `<p class="rc-reste">et ${x.titres.length - n} autre${x.titres.length - n > 1 ? "s" : ""}</p>` : ""}
    </div>`;
  } else if (e.type === "ame") {
    milieu = `<div class="rv-orbite-scene"><span class="rv-anneau grand"></span><span class="rv-anneau"></span>
        <div class="rv-orbite"><span class="rv-orbiteur a">${lanterne3d(34, 6)}</span><span class="rv-orbiteur b">${lanterne3d(34, 7)}</span></div>
        <p class="rc-pix rv-relief jade">${esc(e.ame.accord)}<span class="rv-pourcent">%</span></p></div>
      <p ${ent("rc-etiquette centre jade")}>D'accord avec</p><h2 class="bilan-titre rv-cin">${lettres(e.titre)}</h2><p ${ent("bilan-texte")}>sur les ${esc(e.ame.n)} dramas que vous avez notés toutes les deux.</p>`;
  } else if (e.type === "fin") {
    milieu = `<div class="rv-voile-bloc"><h2 class="bilan-titre rv-cin rv-or">${lettres(e.titre)}</h2><p ${ent("bilan-texte")}>${esc(e.texte)}</p></div>${CACHET(b.annee)}`;
  }
  const bouton = e.fin ? `<span class="rv-fin-boutons"><button class="primary-btn bilan-partager" data-bilan-video="1">🎬 Partager en vidéo</button><button class="bilan-partager-petit" data-bilan-partager="1">Partager en image</button></span>` : `<button class="bilan-partager-petit" data-bilan-partager="1">Partager cet écran</button>`;
  let decor = "";
  if (e.fond === "nuit") decor = DECORS.nuit() + RAYONS + bokeh(e.type === "fin" ? 10 : 9, e.type === "fin" ? 77 : 11) + envol(e.type === "fin" ? 16 : 5, e.type === "fin" ? 7 : 1);
  else if (e.fond === "prunier") decor = `<img class="rc-bas rc-branche ${e.type === "duos" ? "droite" : ""}" src="images/${e.type === "duos" ? "recap-prunier-2" : "recap-prunier"}.svg" alt="">${petales(e.type === "duos" ? 7 : 12)}${e.type === "drama" ? `<span class="rv-bokeh-rose">${bokeh(7, 41)}</span>` : ""}`;
  else if (e.fond === "ocre") decor = DECORS.ocre() + feuillesOr(16);
  else if (e.fond === "pluie") decor = `<span class="rv-pluie">${Array.from({ length: 40 }, (_, k) => `<i style="left:${(k * 37) % 100}%;--d:${(.6 + (k % 5) * .12).toFixed(2)}s;animation-delay:${(-(k % 9) * .13).toFixed(2)}s;opacity:${(.25 + (k % 4) * .15).toFixed(2)}"></i>`).join("")}</span><img class="rc-bas" src="images/recap-encre.svg" alt="">`;
  else decor = DECORS[e.fond] ? DECORS[e.fond]() : "";
  return `<div class="bilan-ecran rc-${e.fond} rc-type-${e.type}${deja ? " rc-deja" : ""}" id="bilanEcran" data-type="${e.type}" role="dialog" aria-label="Ton année ${b.annee} en k-dramas, écran ${i + 1} sur ${liste.length}">
    <span class="rc-grain" aria-hidden="true"></span><span class="rv-vignette" aria-hidden="true"></span>
    <div class="rc-decor" aria-hidden="true">${decor}</div>
    <div class="bilan-progres">${liste.map((_, k) => `<span class="${k < i ? "fait" : k === i ? "actif" : ""}"></span>`).join("")}</div>
    <button class="bilan-fermer" data-bilan-fermer="1" aria-label="Fermer">✕</button>
    <button class="rv-son" data-bilan-son="1" aria-label="${sonActif() ? "Couper le son" : "Activer le son"}">${sonActif() ? "🔊" : "🔇"}</button>
    ${e.type === "intro" || e.type === "fin" ? `<div class="rv-3d" data-recap-3d="${e.type}" aria-hidden="true"></div>` : ""}
    <div class="rc-haut">${sur}</div>
    <div class="bilan-contenu">${milieu}<span ${ent("rc-bouton")}>${bouton}</span></div>
    <button class="bilan-zone prec" data-bilan-aller="-1" aria-label="Écran précédent" ${i === 0 ? "disabled" : ""}></button>
    <button class="bilan-zone suiv" data-bilan-aller="1" aria-label="Écran suivant" ${i === liste.length - 1 ? "disabled" : ""}></button>
  </div>`;
}

// ---------- image à partager (format story 9:16) ----------
const PALETTES = { pluie: ["#e6ecf4", "#b9c6d8"], nuit: ["#121c38", "#2b3f6e"], ocre: ["#fbeed6", "#e7b082"], papier: ["#f6efe0", "#ece0c8"], prunier: ["#fdf1f1", "#f1c3cd"], jade: ["#eef7f3", "#b4d9cd"] };
const ENCRE = { pluie: "#2b3a52", nuit: "#f6ecd3", ocre: "#3a2318", papier: "#3a2a20", prunier: "#4a2333", jade: "#1f4a41" };
const DECOR_IMG = { pluie: "images/recap-encre.svg", nuit: "images/recap-nuit.svg", ocre: "images/recap-hanok.svg", papier: "images/recap-encre.svg", jade: "images/recap-bambou.svg", prunier: "images/recap-prunier-2.svg" };
function chargerImage(src) {
  return new Promise((ok) => {
    if (!src) { ok(null); return; }
    const im = new Image(); im.crossOrigin = "anonymous";
    const fin = setTimeout(() => ok(null), 3000);
    im.onload = () => { clearTimeout(fin); ok(im); }; im.onerror = () => { clearTimeout(fin); ok(null); };
    im.src = src;
  });
}
async function dessinerStory(e, b, resume) {
  const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  try { await document.fonts.load("40px 'Press Start 2P'"); } catch (err) { /* police de secours */ }
  const fond = resume ? "prunier" : e.fond, encre = ENCRE[fond];
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, PALETTES[fond][0]); g.addColorStop(1, PALETTES[fond][1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (fond === "nuit") { for (let k = 0; k < 70; k++) { ctx.fillStyle = `rgba(246,236,211,${(0.2 + (k % 5) * 0.15).toFixed(2)})`; ctx.beginPath(); ctx.arc((k * 197) % W, (k * 113) % 800 + 40, 1.5 + (k % 3), 0, Math.PI * 2); ctx.fill(); } }
  const decor = await chargerImage(DECOR_IMG[fond]);
  if (decor) {
    { const h = W * decor.height / decor.width; ctx.drawImage(decor, 0, H - h, W, h); }
  }
  // lanternes
  if (fond === "nuit") [[120, 520], [960, 380], [90, 1100], [990, 900], [180, 260]].forEach(([x, y]) => {
    const h = ctx.createRadialGradient(x, y, 4, x, y, 70); h.addColorStop(0, "rgba(246,196,92,.45)"); h.addColorStop(1, "rgba(246,196,92,0)");
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, 70, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f0a840"; ctx.beginPath(); ctx.moveTo(x - 22, y - 28); ctx.lineTo(x + 22, y - 28); ctx.lineTo(x + 30, y + 28); ctx.lineTo(x - 30, y + 28); ctx.fill();
    ctx.fillStyle = "#b8433a"; ctx.fillRect(x - 22, y - 32, 44, 10); ctx.fillRect(x - 30, y + 26, 60, 6);
  });
  const centre = (t, police, col, y) => { ctx.font = police; ctx.fillStyle = col; ctx.textAlign = "center"; ctx.fillText(t, W / 2, y); };
  const lignes = (t, police, col, y, pas, larg = W - 260) => {
    ctx.font = police; ctx.fillStyle = col; ctx.textAlign = "center";
    let l = ""; String(t).split(/\s+/).forEach((m) => { const e2 = l ? `${l} ${m}` : m; if (ctx.measureText(e2).width > larg && l) { ctx.fillText(l, W / 2, y); y += pas; l = m; } else l = e2; });
    if (l) { ctx.fillText(l, W / 2, y); y += pas; }
    return y;
  };
  const papier = (x, y, w, h) => {
    ctx.save(); ctx.shadowColor = "rgba(74,46,31,.22)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
    ctx.fillStyle = "#f8f0dd"; ctx.fillRect(x, y, w, h); ctx.restore();
    [[x + 18, y + 18, 1, 1], [x + w - 18, y + 18, -1, 1], [x + 18, y + h - 18, 1, -1], [x + w - 18, y + h - 18, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      [["#2f7466", 6, 0], ["#b8433a", 3, 12], ["#c9a24a", 2, 21]].forEach(([col, lw, o]) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx + sx * o, cy + sy * 84); ctx.lineTo(cx + sx * o, cy + sy * o); ctx.lineTo(cx + sx * 84, cy + sy * o); ctx.stroke(); });
      ctx.fillStyle = "#b8433a"; ctx.beginPath(); ctx.arc(cx + sx * 21, cy + sy * 21, 11, 0, Math.PI * 2); ctx.fill();
    });
  };
  const medaillonC = async (cx, cy, r, photo, role, lettre) => {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = role === "lui" ? "#cfe8e1" : "#f6d5dc"; ctx.fill(); ctx.clip();
    const im = await chargerImage(photo);
    if (im) { const s2 = Math.max(2 * r / im.width, 2 * r / im.height); ctx.drawImage(im, cx - im.width * s2 / 2, cy - im.height * s2 * 0.35, im.width * s2, im.height * s2); }
    else if (lettre) { ctx.fillStyle = role === "lui" ? "#2f7466" : "#a8475f"; ctx.font = `700 ${Math.round(r * 0.9)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(lettre, cx, cy + 4); ctx.textBaseline = "alphabetic"; }
    ctx.restore();
    [[r + 5, "#fffaf0", 5], [r + 8, "#c9a24a", 3], [r + 15, "#fffaf0", 8], [r + 19, "#c9a24a", 2.5]].forEach(([rr, col, lw]) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); });
  };
  const affiche = async (x, y, w, h, d) => {
    ctx.save(); ctx.shadowColor = "rgba(74,46,31,.25)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    ctx.fillStyle = "#efe2c4"; ctx.fillRect(x - 5, y - 5, w + 10, h + 10); ctx.restore();
    const im = await chargerImage(d.poster_url);
    if (im) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const s2 = Math.max(w / im.width, h / im.height); ctx.drawImage(im, x + (w - im.width * s2) / 2, y + (h - im.height * s2) / 2, im.width * s2, im.height * s2); ctx.restore(); }
    else { ctx.fillStyle = "#6b4a3a"; ctx.fillRect(x, y, w, h); ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.round(w / 9)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.fillText(String(d.titre).slice(0, 16), x + w / 2, y + h - 20); }
    ctx.fillStyle = "#6b4430"; ctx.fillRect(x, y - 12, w, 12); ctx.fillRect(x, y + h, w, 12);
    if (aNote(d.note)) { const t = Math.round(w / 4); ctx.save(); ctx.translate(x + w - t * 0.3, y + h - t * 0.2); ctx.rotate(-0.12); ctx.fillStyle = "#b8433a"; ctx.fillRect(-t / 2, -t / 2, t, t); ctx.fillStyle = "#fff8e6"; ctx.font = `${Math.round(t * 0.34)}px 'Press Start 2P', monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(fmtNote(Number(d.note)), 0, 2); ctx.restore(); ctx.textBaseline = "alphabetic"; }
  };
  const etiquette = (t, y, col = encre) => { ctx.font = "700 36px Inter, sans-serif"; ctx.fillStyle = col; ctx.textAlign = "center"; if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "8px"; ctx.fillText(t.toUpperCase(), W / 2, y); if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0px"; };
  const p0 = b.duos[0];
  if (resume) {
    etiquette(`Mon année ${b.annee} en k-dramas`, 200);
    papier(130, 480, 820, p0 ? 1000 : 560);
    let y = 600;
    if (p0) {
      etiquette("Mon duo préféré", y, "#b8433a"); y += 200;
      await medaillonC(W / 2 - 150, y, 115, p0.elle.photo, "elle"); await medaillonC(W / 2 + 150, y, 115, p0.lui.photo, "lui");
      y += 230; centre(`${nomAffiche(p0.elle.nom)} & ${nomAffiche(p0.lui.nom)}`, "800 50px Inter, sans-serif", "#3a2a20", y);
      y += 60; centre(`${p0.titre}${aNote(p0.note) ? ` · ${fmtNote(Number(p0.note))}` : ""}`, "500 36px Inter, sans-serif", "#6b5a4a", y);
      y += 70;
    }
    if (b.prefere) { centre("Mon drama de l'année", "700 30px Inter, sans-serif", "#b8433a", y); y += 56; centre(b.prefere.titre, "800 46px Inter, sans-serif", "#3a2a20", y); y += 60; }
    ctx.fillStyle = "#c9a24a"; ctx.fillRect(W / 2 - 160, y, 320, 3); y += 80;
    centre(`${b.nb} dramas · ${b.episodes} épisodes`, "700 42px Inter, sans-serif", "#3a2a20", y);
  } else {
    etiquette(e.sur, 230);
    if (e.type === "intro") { centre(String(e.annee), "110px 'Press Start 2P', monospace", "#e3c06a", 640); centre(e.titre, "800 76px Inter, sans-serif", encre, 780); lignes(e.texte, "500 44px Inter, sans-serif", encre, 1000, 64); }
    else if (e.type === "chiffres") { papier(160, 500, 760, 900); centre(String(e.nb), "220px 'Press Start 2P', monospace", "#b8433a", 860); centre(`drama${e.nb > 1 ? "s" : ""} terminé${e.nb > 1 ? "s" : ""}`, "800 56px Inter, sans-serif", "#3a2318", 980); ctx.fillStyle = "#c9a24a"; ctx.fillRect(W / 2 - 160, 1040, 320, 3); centre(String(e.episodes), "80px 'Press Start 2P', monospace", "#2f7466", 1180); centre("épisodes regardés", "600 40px Inter, sans-serif", "#3a2318", 1250); }
    else if (e.type === "grille") {
      const l = e.grille.slice().sort((x, y) => (Number(y.note) || 0) - (Number(x.note) || 0));
      papier(90, 380, 900, l.length > 5 ? 1120 : 780);
      etiquette("Drama de l'année", 470, "#b8433a");
      await affiche(150, 530, 380, 530, l[0]);
      for (let k = 1; k < Math.min(l.length, 11); k++) {
        const w = 170, h = 238;
        const [x, y] = k <= 4 ? [580 + ((k - 1) % 2) * 200, 530 + Math.floor((k - 1) / 2) * 290] : [150 + ((k - 5) % 4) * 200, 1130 + Math.floor((k - 5) / 4) * 290];
        if (y + h < 1600) await affiche(x, y, w, h, l[k]);
      }
    } else if (e.type === "drama") { await affiche(W / 2 - 250, 400, 500, 700, e.drama); centre(e.titre, "800 72px Inter, sans-serif", encre, 1250); if (e.texte) centre(e.texte, "italic 500 42px Inter, sans-serif", encre, 1330); }
    else if (e.type === "podium") {
      const pos = [[W / 2 - 300, 1, 2], [W / 2, 0, 1], [W / 2 + 300, 2, 3]];
      for (const [cx, k, rang] of pos) { const d = e.podium[k]; const hb = [340, 250, 180][rang - 1]; const y0 = 1500 - hb;
        ctx.fillStyle = ["#e3c06a", "#c9d3e6", "#d9a070"][rang - 1]; ctx.fillRect(cx - 130, y0, 260, hb); ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(cx - 130, y0, 260, 14);
        ctx.fillStyle = "#5a3a26"; ctx.font = "70px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.fillText(String(rang), cx, y0 + hb / 2 + 35);
        await affiche(cx - 110, y0 - 340, 220, 308, d); }
    } else if (e.type === "flops") {
      for (const [k, d] of e.flops.entries()) { ctx.save(); ctx.filter = "grayscale(.6)"; await affiche(120 + k * 300, 620 + (k % 2) * 80, 240, 336, d); ctx.restore(); }
      lignes("Pas pour toi cette fois… on passe à autre chose", "500 42px Inter, sans-serif", encre, 1260, 60);
    }
    else if (e.type === "visages-annee") { for (const [k, p] of e.duo.entries()) { const cx = e.duo.length > 1 ? W / 2 + (k ? 210 : -210) : W / 2; await medaillonC(cx, 700, 150, p.photo, p === b.acteur ? "lui" : "elle"); const af = (p.titres || []).slice(0, e.duo.length > 1 ? 2 : 4), w = e.duo.length > 1 ? 170 : 190; for (const [j, d] of af.entries()) await affiche(cx + (j - (af.length - 1) / 2) * (w + 20) - w / 2, 1180, w, w * 1.4, d); ctx.textAlign = "center"; } e.duo.forEach((p, k) => { const cx = e.duo.length > 1 ? W / 2 + (k ? 210 : -210) : W / 2; ctx.fillStyle = encre; ctx.font = "800 46px Inter, sans-serif"; ctx.fillText(nomAffiche(p.nom), cx, 960); ctx.font = "500 36px Inter, sans-serif"; ctx.fillText(`${p.n} dramas`, cx, 1020); }); }
    else if (e.type === "visages") { papier(70, 360, 940, 1300); for (const [k, p] of e.visages.slice(0, 16).entries()) { const cx = 200 + (k % 4) * 227, cy = 500 + Math.floor(k / 4) * 290; await medaillonC(cx, cy, 72, p.photo, p.role === "acteur" ? "lui" : "elle"); ctx.fillStyle = "#3a2a20"; ctx.font = "700 28px Inter, sans-serif"; ctx.textAlign = "center"; ctx.fillText(nomAffiche(p.nom).slice(0, 16), cx, cy + 130); } }
    else if (e.type === "duos") {
      papier(90, 380, 900, 1240); etiquette("Ton duo préféré", 480, "#b8433a");
      await medaillonC(W / 2 - 150, 680, 115, p0.elle.photo, "elle"); await medaillonC(W / 2 + 150, 680, 115, p0.lui.photo, "lui");
      centre(`${nomAffiche(p0.elle.nom)} & ${nomAffiche(p0.lui.nom)}`, "800 50px Inter, sans-serif", "#3a2a20", 910);
      centre(`${p0.titre}${aNote(p0.note) ? ` · ${fmtNote(Number(p0.note))}` : ""}`, "500 36px Inter, sans-serif", "#6b5a4a", 966);
      for (const [k, x] of e.duos.slice(1, 5).entries()) { const cx = k % 2 ? 760 : 320, cy = 1110 + Math.floor(k / 2) * 250; await medaillonC(cx - 62, cy, 50, x.elle.photo, "elle"); await medaillonC(cx + 62, cy, 50, x.lui.photo, "lui"); ctx.fillStyle = "#3a2a20"; ctx.font = "700 28px Inter, sans-serif"; ctx.textAlign = "center"; ctx.fillText(`${nomAffiche(x.elle.nom)} & ${nomAffiche(x.lui.nom)}`.slice(0, 32), cx, cy + 110); }
    } else if (e.type === "personne") {
      const x = e.p, acteur = x.metier === "acteur" || x.metier === "actrice", m = x.moy !== null ? ` · ${fmtNote(Math.round(x.moy * 10) / 10)}/10` : "";
      etiquette(x.etiquette, 400, "#b8433a");
      if (acteur) await medaillonC(W / 2, 600, 150, x.photo, x.role === "acteur" ? "lui" : "elle");
      else { ctx.save(); ctx.translate(W / 2, 600); ctx.rotate(-.08); ctx.fillStyle = "#b8433a"; ctx.fillRect(-120, -120, 240, 240); ctx.strokeStyle = "#fff3e0"; ctx.lineWidth = 6; ctx.strokeRect(-104, -104, 208, 208); ctx.fillStyle = "#fff3e0"; ctx.textAlign = "center"; ctx.font = "800 84px 'Noto Sans KR', sans-serif"; ctx.fillText(x.metier === "scénariste" ? "작가" : "감독", 0, 30); ctx.restore(); }
      centre(nomAffiche(x.nom), "800 84px Inter, sans-serif", encre, 880); centre(`${x.metier} · ${x.n} dramas vus${m}`, "500 38px Inter, sans-serif", encre, 945);
      const af = x.titres.slice(0, 6), par = af.length <= 3 ? af.length : Math.ceil(af.length / 2), w = af.length <= 3 ? 270 : 200, h = w * 1.4;
      for (const [k, d] of af.entries()) { const ligne = Math.floor(k / par), col = k % par, n = Math.min(par, af.length - ligne * par); await affiche(W / 2 + (col - (n - 1) / 2) * (w + 30) - w / 2, 1010 + ligne * (h + 40), w, h, d); }
    } else if (e.type === "ame") { await medaillonC(W / 2 - 170, 760, 140, null, "elle", String(state.profil?.pseudo || "?").charAt(0).toUpperCase()); await medaillonC(W / 2 + 170, 760, 140, null, "lui", String(e.ame.pseudo).charAt(0).toUpperCase()); centre(e.titre, "800 70px Inter, sans-serif", encre, 1040); centre(`${e.ame.accord} %`, "96px 'Press Start 2P', monospace", "#2f7466", 1200); lignes(e.texte, "500 40px Inter, sans-serif", encre, 1300, 58); }
    else if (e.type === "fin") { centre(e.titre, "800 80px Inter, sans-serif", encre, 820); lignes(e.texte, "500 42px Inter, sans-serif", encre, 920, 62); }
  }
  // cachet + signature
  ctx.save(); ctx.translate(W - 150, H - 170); ctx.rotate(-0.14); ctx.fillStyle = "#b8433a"; ctx.fillRect(-95, -95, 190, 190);
  ctx.strokeStyle = "#fff3e0"; ctx.lineWidth = 4; ctx.strokeRect(-82, -82, 164, 164); ctx.fillStyle = "#fff3e0"; ctx.textAlign = "center";
  ctx.font = "22px 'Press Start 2P', monospace"; ctx.fillText("KDRAMA", 0, -30); ctx.fillText("TIC", 0, 8); ctx.font = "30px 'Press Start 2P', monospace"; ctx.fillText(String(b.annee), 0, 58); ctx.restore();
  ctx.textAlign = "left"; ctx.font = "600 32px Inter, sans-serif"; ctx.fillStyle = fond === "nuit" ? "rgba(246,236,211,.7)" : "rgba(58,42,32,.6)";
  ctx.fillText(`${state.profil?.pseudo ? state.profil.pseudo + " · " : ""}KDRAMAtic · récap ${b.annee}`, 70, H - 90);
  return new Promise((ok) => { try { c.toBlob(ok, "image/png"); } catch (err) { ok(null); } });
}
async function imageEcran() {
  const r = state.bilan; if (!r) return null;
  const b = calculerBilan(r.annee); if (!b) return null;
  const liste = ecrans(b), e = liste[Math.min(r.i || 0, liste.length - 1)];
  return dessinerStory(e, b, e.type === "fin");
}
async function partager() {
  try {
    const blob = await imageEcran();
    if (!blob) return;
    const f = new File([blob], `mon-annee-kdrama.png`, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: "Mon année en k-dramas" });
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); showToast("Image enregistrée 📥"); }
  } catch (e) { if (e && e.name !== "AbortError") showToast("Impossible de créer l'image."); }
}

let installe = false;
export function installerBilan() {
  // Profondeur : le récap suit le doigt (ou l'inclinaison du téléphone) — le décor glisse à l'opposé du contenu.
  let cx = 0, cy = 0, tx = 0, ty = 0, boucle = null;
  const viser = (x, y) => { tx = Math.max(-1, Math.min(1, x)); ty = Math.max(-1, Math.min(1, y)); if (!boucle) boucle = requestAnimationFrame(suivre); };
  const suivre = () => {
    cx += (tx - cx) * .08; cy += (ty - cy) * .08;
    const el = document.getElementById("bilanEcran");
    if (el) { el.style.setProperty("--rx", cx.toFixed(3)); el.style.setProperty("--ry", cy.toFixed(3)); }
    boucle = Math.abs(tx - cx) + Math.abs(ty - cy) > .002 && el ? requestAnimationFrame(suivre) : null;
  };
  const reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduit) {
    document.addEventListener("pointermove", (e) => { if (state.bilan) viser((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1); }, { passive: true });
    window.addEventListener("deviceorientation", (e) => { if (state.bilan && e.gamma !== null) viser(e.gamma / 25, (e.beta - 45) / 25); }, { passive: true });
  }
  if (installe) return; installe = true;
  document.addEventListener("click", (e) => {
    const choisir = e.target.closest("[data-bilan-choisir]");
    if (choisir && state.bilan) { choisirDramaAnnee(state.bilan.annee, choisir.dataset.bilanChoisir); dernierEcran = null; setState({ bilan: { ...state.bilan } }); return; }
    if (e.target.closest("[data-bilan-debloquer]")) { ouvrirAllumer(); return; }
    if (e.target.closest("[data-bilan-ouvrir]")) { chargerGsap(); vuInvitation(); setState({ bilan: { annee: anneeDuBilan(), i: 0 }, invitationBilan: null }); return; }
    const fermerInvit = e.target.closest("[data-bilan-invit-fermer]");
    if (fermerInvit && state.invitationBilan && (!fermerInvit.classList.contains("modal-overlay") || e.target === fermerInvit)) { vuInvitation(); setState({ invitationBilan: null }); return; }
    if (!state.bilan) return;
    if (e.target.closest("[data-bilan-fermer]")) { arreterAmbiance(); setState({ bilan: null }); return; }
    if (e.target.closest("[data-bilan-partager]")) { partager(); return; }
    if (e.target.closest("[data-bilan-video]")) { const b = calculerBilan(state.bilan.annee); if (b) import('./recap-video.js').then((m) => m.partagerVideoRecap(b)); return; }
    dernierPoint = { x: e.clientX, y: e.clientY };
    const son = e.target.closest("[data-bilan-son]");
    if (son) { const v = basculerSon(); son.textContent = v ? "🔊" : "🔇"; son.setAttribute("aria-label", v ? "Couper le son" : "Activer le son"); if (v) demarrerAmbiance(); return; }
    const aller = e.target.closest("[data-bilan-aller]");
    if (aller) {
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) { /* rien */ } }
      allerA(Math.max(0, (state.bilan.i || 0) + Number(aller.dataset.bilanAller)), Number(aller.dataset.bilanAller));
    }
  });
  // Carrousel : on le fait tourner du doigt.
  let glisse = null;
  document.addEventListener("pointerdown", (e) => {
    const z = e.target.closest("[data-carrousel]");
    if (!z) return;
    const c = z.querySelector(".rv-carrousel");
    const actuel = Number(c.dataset.angle || 0);
    c.style.animation = "none";
    glisse = { x: e.clientX, depart: actuel, c, bouge: false };
    z.setPointerCapture?.(e.pointerId);
  });
  document.addEventListener("pointermove", (e) => {
    if (!glisse) return;
    if (Math.abs(e.clientX - glisse.x) > 6) glisse.bouge = true;
    const a = glisse.depart + (e.clientX - glisse.x) * 0.6;
    glisse.c.dataset.angle = a;
    glisse.c.style.transform = `rotateX(-8deg) rotateY(${a}deg)`;
  });
  // Un simple toucher (sans glisser) sur le carrousel fait passer d'écran, comme ailleurs.
  const lacher = (e) => {
    if (glisse && !glisse.bouge && e.type === "pointerup" && state.bilan) {
      const sens = e.clientX > window.innerWidth * 0.35 ? 1 : -1;
      allerA(Math.max(0, (state.bilan.i || 0) + sens), sens);
    }
    glisse = null;
  };
  document.addEventListener("pointerup", lacher);
  document.addEventListener("pointercancel", lacher);
  // Parallaxe : le décor suit l'inclinaison du téléphone.
  window.addEventListener("deviceorientation", (e) => {
    const el = document.getElementById("bilanEcran");
    if (!el || e.gamma === null) return;
    el.style.setProperty("--px", `${Math.max(-1, Math.min(1, e.gamma / 30)).toFixed(3)}`);
    el.style.setProperty("--py", `${Math.max(-1, Math.min(1, (e.beta - 45) / 30)).toFixed(3)}`);
  });
  document.addEventListener("keydown", (e) => {
    if (!state.bilan) return;
    if (e.key === "ArrowRight") allerA((state.bilan.i || 0) + 1, 1);
    if (e.key === "ArrowLeft") allerA(Math.max(0, (state.bilan.i || 0) - 1), -1);
    if (e.key === "Escape") setState({ bilan: null });
  });
}
