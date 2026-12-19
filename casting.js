// Casting d'une fiche : noms en alphabet latin, choix de qui apparaît (rôles principaux et seconds rôles), photos.
// La distribution vient de TMDB, dans l'ordre du générique ; on touche une personne pour l'ajouter à la fiche.
import { state, setState, esc, sb, showToast, render, loadData, FLOWER_MOTIF_SVG } from './main.js';
import { getTmdbApiKey, demanderCleTmdbSiAbsente, synchroniserCastingDrama, castingSelectionDepuisDrama } from './catalogue.js';

// Photo absente : une branche de prunier sur un rond de papier hanji (direction artistique).
export const PRUNIER_SVG = `<svg viewBox="0 0 34 34" aria-hidden="true" class="prunier-photo"><circle cx="17" cy="17" r="17" fill="#f7f1e3"/><path d="M6 26 C12 22 16 18 20 11 M14 19 C17 19 20 20 23 22" stroke="#9a7552" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="20.5" cy="10.5" r="2.3" fill="#f3c1c0"/><circle cx="23.5" cy="22" r="2.1" fill="#e07a96"/><circle cx="11" cy="22.5" r="1.7" fill="#f3c1c0"/></svg>`;

// La lumière du soir (bandes rose, pêche et or) derrière les portraits.
export const LUMIERE_SOIR_SVG = `<svg class="lumiere-soir" viewBox="0 0 390 200" preserveAspectRatio="none" aria-hidden="true"><rect width="390" height="200" fill="#f6d98c"/><rect width="390" height="56" fill="#e9b8c4"/><rect y="56" width="390" height="42" fill="#f3c1c0"/><rect y="98" width="390" height="38" fill="#f5b48e"/><circle cx="195" cy="200" r="52" fill="#fbe7b0" opacity=".85"/></svg>`;

// ================= Noms en alphabet latin =================
const HANGUL = /[가-힣]/;
export const estHangul = (t) => HANGUL.test(String(t || ""));
const LATIN = /^[A-Za-zÀ-ÿĀ-žŌōŪū' .\-]+$/;

const INITIALES = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const VOYELLES = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const FINALES = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
// Graphies d'usage des noms de famille (celles des génériques), plutôt que la transcription stricte.
const NOMS_FAMILLE = {
  남궁: "Namgoong", 선우: "Sunwoo", 제갈: "Jegal", 황보: "Hwangbo", 독고: "Dokgo", 사공: "Sagong",
  김: "Kim", 이: "Lee", 박: "Park", 최: "Choi", 정: "Jung", 강: "Kang", 조: "Cho", 윤: "Yoon", 장: "Jang", 임: "Lim", 한: "Han",
  오: "Oh", 서: "Seo", 신: "Shin", 권: "Kwon", 황: "Hwang", 안: "Ahn", 송: "Song", 류: "Ryu", 유: "Yoo", 홍: "Hong", 전: "Jeon",
  고: "Go", 문: "Moon", 양: "Yang", 손: "Son", 배: "Bae", 백: "Baek", 허: "Heo", 남: "Nam", 심: "Shim", 노: "Noh", 하: "Ha",
  곽: "Kwak", 성: "Sung", 차: "Cha", 주: "Joo", 우: "Woo", 구: "Koo", 민: "Min", 진: "Jin", 나: "Na", 지: "Ji", 엄: "Uhm",
  변: "Byun", 채: "Chae", 원: "Won", 천: "Chun", 방: "Bang", 공: "Gong", 현: "Hyun", 함: "Ham", 염: "Yeom", 여: "Yeo", 추: "Choo",
  도: "Do", 소: "So", 석: "Seok", 선: "Sun", 설: "Seol", 마: "Ma", 길: "Gil", 연: "Yeon", 표: "Pyo", 명: "Myung", 기: "Ki",
  반: "Ban", 왕: "Wang", 금: "Geum", 옥: "Ok", 육: "Yook", 인: "In", 맹: "Maeng", 제: "Je", 모: "Mo", 탁: "Tak", 국: "Kook",
  은: "Eun", 편: "Pyeon", 용: "Yong", 예: "Ye", 경: "Kyung", 봉: "Bong", 태: "Tae", 목: "Mok", 형: "Hyung", 두: "Doo", 감: "Kam",
  빈: "Bin", 동: "Dong", 호: "Ho", 범: "Beom", 승: "Seung", 상: "Sang", 시: "Si", 단: "Dan", 위: "Wi", 가: "Ga", 부: "Boo",
};

function syllabe(c) {
  const code = c.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return c;
  return INITIALES[Math.floor(code / 588)] + VOYELLES[Math.floor((code % 588) / 28)] + FINALES[code % 28];
}
const majuscule = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const translitterer = (mot) => [...mot].map(syllabe).join("");

// Translittération de secours (romanisation révisée), pour un nom resté en hangul : « 김수현 » → « Kim Su-hyeon ».
export function romaniser(nom) {
  const t = String(nom || "").trim();
  if (!estHangul(t)) return t;
  return t.split(/\s+/).map((bloc, i, tous) => {
    if (!estHangul(bloc)) return bloc;
    const syl = [...bloc];
    // Un nom complet sans espace : 1 ou 2 syllabes de nom de famille, puis le prénom.
    if (tous.length === 1 && syl.length >= 2 && syl.length <= 4) {
      const deux = syl.slice(0, 2).join("");
      // Nom de famille en deux syllabes : sûr pour 남궁, 선우, 제갈 ; pour les autres, seulement sur un nom de 4 syllabes.
      const double = NOMS_FAMILLE[deux] && (syl.length === 4 || (syl.length === 3 && ["남궁", "선우", "제갈"].includes(deux)));
      const famille = double ? deux : syl[0];
      const prenom = syl.slice(famille.length);
      return `${NOMS_FAMILLE[famille] || majuscule(translitterer(famille))} ${majuscule(prenom.map(syllabe).join("-"))}`;
    }
    return majuscule(syl.map(syllabe).join(i === 0 && NOMS_FAMILLE[bloc] ? "" : "-"));
  }).join(" ");
}

// Nom à afficher : tel quel s'il est déjà en alphabet latin, translittéré sinon.
export const nomAffiche = (nom) => (estHangul(nom) ? romaniser(nom) : String(nom || ""));

// ================= TMDB =================
const TMDB = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p/w185";
export async function tmdb(chemin, params = {}) {
  const q = new URLSearchParams({ api_key: getTmdbApiKey(), ...params });
  const res = await fetch(`${TMDB}${chemin}?${q}`);
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return res.json();
}

// Nom latin d'une personne TMDB : son nom s'il est déjà latin, sinon un de ses autres noms en alphabet latin.
const cacheNoms = new Map();
export async function nomLatinTmdb(id, nom) {
  if (nom && !estHangul(nom)) return nom;
  if (cacheNoms.has(id)) return cacheNoms.get(id);
  let latin = null;
  try {
    const p = await tmdb(`/person/${id}`, { language: "en-US" });
    if (p.name && !estHangul(p.name)) latin = p.name;
    else latin = (p.also_known_as || []).find((n) => LATIN.test(n.trim()) && n.trim().includes(" ")) || null;
  } catch (e) { /* hors ligne : translittération */ }
  const resultat = (latin || romaniser(nom)).trim();
  cacheNoms.set(id, resultat);
  return resultat;
}

// Retrouve la série TMDB d'une fiche (titre, en préférant la bonne année).
export async function trouverSerie(d) {
  const r = await tmdb("/search/tv", { query: d.titre, language: "fr-FR" });
  const liste = r.results || [];
  const coreennes = liste.filter((s) => (s.origin_country || []).includes("KR") || s.original_language === "ko");
  const candidates = coreennes.length ? coreennes : liste;
  const memeAnnee = d.annee ? candidates.find((s) => String(s.first_air_date || "").startsWith(String(d.annee))) : null;
  return memeAnnee || candidates[0] || null;
}

// Distribution dans l'ordre du générique (les rôles principaux d'abord), noms en alphabet latin.
export async function distributionTmdb(tvId, max = 24) {
  const credits = await tmdb(`/tv/${tvId}/aggregate_credits`, { language: "fr-FR" });
  const cast = (credits.cast || []).slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999)).slice(0, max);
  return Promise.all(cast.map(async (c) => ({
    tmdbId: c.id,
    nom: await nomLatinTmdb(c.id, c.name),
    nomOrigine: c.original_name || c.name,
    genre: c.gender === 1 ? "actrice" : "acteur",
    personnage: (c.roles || [])[0]?.character || "",
    episodes: c.total_episode_count || (c.roles || [])[0]?.episode_count || null,
    photo: c.profile_path ? `${IMG}${c.profile_path}` : null,
  })));
}

// ================= Sélecteur =================
const norm = (t) => String(t || "").trim().toLowerCase();

// Personne déjà connue dans l'application pour ce membre de la distribution (même id TMDB, nom latin ou nom en hangul).
function personneConnue(c) {
  const memeRole = (state.people || []).filter((p) => p.role === c.genre);
  return memeRole.find((p) => p.tmdb_id && p.tmdb_id === c.tmdbId)
    || memeRole.find((p) => norm(p.nom) === norm(c.nom))
    || memeRole.find((p) => norm(p.nom) === norm(c.nomOrigine));
}

// Ouvre le sélecteur. `cible` : "fiche" (enregistre directement sur la fiche) ou "brouillon" (formulaire d'ajout).
export async function ouvrirChoixCasting(d, cible = "fiche") {
  if (!demanderCleTmdbSiAbsente()) return;
  setState({ choixCasting: { dramaId: d.id || null, titre: d.titre, cible, chargement: true, cast: [], choix: {} } });
  try {
    const serie = d.tmdbId ? { id: d.tmdbId } : await trouverSerie(d);
    if (!serie) throw new Error("introuvable");
    const cast = await distributionTmdb(serie.id);
    // Présélection : ce qui est déjà sur la fiche ; sinon le premier acteur et la première actrice du générique.
    const liens = cible === "fiche" ? (d.personnes_liees || []) : [];
    const selection = cible === "brouillon" ? state.draft?.castingSelection || {} : null;
    const choix = {};
    cast.forEach((c) => {
      const p = personneConnue(c);
      const lien = p ? liens.find((l) => l.id === p.id && l.role === c.genre) : null;
      const dansBrouillon = selection ? (selection[c.genre] || []).find((x) => (p && x.id === p.id) || norm(x.nom) === norm(c.nom) || norm(x.nom) === norm(c.nomOrigine)) : null;
      if (lien) choix[c.tmdbId] = lien.principal === false ? "second" : "principal";
      else if (dansBrouillon) choix[c.tmdbId] = dansBrouillon.principal === false ? "second" : "principal";
    });
    if (!Object.keys(choix).length) {
      ["acteur", "actrice"].forEach((g) => { const c = cast.find((x) => x.genre === g); if (c) choix[c.tmdbId] = "principal"; });
    }
    if (state.choixCasting) setState({ choixCasting: { ...state.choixCasting, chargement: false, cast, choix } });
  } catch (e) {
    console.error(e);
    if (state.choixCasting) setState({ choixCasting: { ...state.choixCasting, chargement: false, erreur: true } });
  }
}

export function renderChoixCasting() {
  const c = state.choixCasting;
  if (!c) return "";
  const n = Object.keys(c.choix || {}).length;
  const carte = (p) => {
    const etat = c.choix[p.tmdbId];
    return `<div class="cc-carte ${etat ? `choisi ${etat}` : ""}">
      <button type="button" class="cc-choisir" data-cc-basculer="${esc(p.tmdbId)}" aria-pressed="${!!etat}">
        ${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : `<span class="cc-sans-photo">${PRUNIER_SVG}</span>`}
        ${etat ? `<span class="cc-coche">✓</span>` : ""}
        <b class="cc-nom">${esc(p.nom)}</b>
        ${p.personnage ? `<span class="cc-perso">${esc(p.personnage)}</span>` : ""}
        ${p.episodes ? `<span class="cc-ep">${esc(p.episodes)} ép.</span>` : ""}
      </button>
      ${etat ? `<button type="button" class="cc-role" data-cc-role="${esc(p.tmdbId)}">${etat === "principal" ? "★ Principal" : "Second rôle"}</button>` : ""}
    </div>`;
  };
  return `<div class="modal-overlay" id="ccOverlay">
    <div class="modal-sheet cc-sheet">
      <div class="impression-entete"><h3>Qui joue dans ${esc(c.titre)} ?</h3><button class="icon-btn" id="ccFermer">✕</button></div>
      <p class="tr-note">Touche les personnes à mettre sur la fiche. Sous chaque photo choisie, touche « ★ Principal » ou « Second rôle » pour changer.</p>
      ${c.chargement ? `<p class="tr-note">Chargement de la distribution…</p>`
        : c.erreur ? `<p class="tr-note">Distribution introuvable sur TMDB pour ce titre. Vérifie le titre de la fiche, ou ta connexion.</p>`
        : `<div class="cc-grille">${c.cast.map(carte).join("")}</div>`}
      <button class="primary-btn" id="ccEnregistrer" style="width:100%;" ${c.chargement || c.erreur ? "disabled" : ""}>Enregistrer le casting${n ? ` (${n})` : ""}</button>
    </div>
  </div>`;
}

// Retrouve ou prépare la personne de la base pour un membre de la distribution.
// Une personne enregistrée avec son nom en hangul est renommée avec son nom latin (et reçoit sa photo).
async function personnePour(c) {
  const p = personneConnue(c);
  if (p) {
    const maj = {};
    if (estHangul(p.nom) && !estHangul(c.nom) && !(state.people || []).some((x) => x.role === c.genre && norm(x.nom) === norm(c.nom))) maj.nom = c.nom;
    if (!p.photo_url && c.photo) maj.photo_url = c.photo;
    if (!p.tmdb_id) maj.tmdb_id = c.tmdbId;
    if (Object.keys(maj).length) {
      const { error } = await sb.from("personnes").update(maj).eq("id", p.id);
      if (!error) Object.assign(p, maj);
    }
    return { id: p.id, nom: p.nom };
  }
  const { data, error } = await sb.from("personnes")
    .upsert({ nom: c.nom, role: c.genre, photo_url: c.photo, tmdb_id: c.tmdbId }, { onConflict: "nom,role" })
    .select().single();
  if (error) throw error;
  state.people = [...(state.people || []), data];
  return { id: data.id, nom: data.nom };
}

async function enregistrer() {
  const c = state.choixCasting;
  if (!c || c.chargement) return;
  const bouton = document.getElementById("ccEnregistrer");
  if (bouton) { bouton.disabled = true; bouton.textContent = "Enregistrement…"; }
  try {
    const choisis = c.cast.filter((p) => c.choix[p.tmdbId]);
    const nouveau = { acteur: [], actrice: [] };
    // Ordre de la fiche : les rôles principaux d'abord, puis les seconds rôles, chacun dans l'ordre du générique.
    for (const etat of ["principal", "second"]) {
      for (const p of choisis.filter((x) => c.choix[x.tmdbId] === etat)) {
        const pers = await personnePour(p);
        nouveau[p.genre].push({ ...pers, principal: etat === "principal" });
      }
    }
    if (c.cible === "brouillon") {
      setState({ draft: { ...state.draft, castingSelection: { ...state.draft.castingSelection, ...nouveau } }, choixCasting: null });
      showToast(`Casting choisi (${choisis.length}) : il sera enregistré avec la fiche.`);
      return;
    }
    const d = (state.entries || []).find((e) => e.id === c.dramaId);
    const actuel = castingSelectionDepuisDrama(d || {});
    // On garde les personnes déjà sur la fiche qui ne sont pas dans la distribution TMDB (ajoutées à la main).
    const dansTmdb = new Set(c.cast.map((p) => personneConnue(p)?.id).filter(Boolean));
    ["acteur", "actrice"].forEach((r) => {
      (actuel[r] || []).filter((x) => x.id && !dansTmdb.has(x.id) && !nouveau[r].some((y) => y.id === x.id))
        .forEach((x) => nouveau[r].push({ ...x, principal: x.principal !== false }));
    });
    await synchroniserCastingDrama(c.dramaId, { ...actuel, ...nouveau });
    setState({ choixCasting: null });
    await loadData();
    showToast("Casting de la fiche mis à jour ✓");
  } catch (e) {
    console.error(e);
    showToast("Enregistrement impossible : vérifie ta connexion, puis réessaie.");
    if (bouton) { bouton.disabled = false; bouton.textContent = "Enregistrer le casting"; }
  }
}

export function attachChoixCastingListeners() {
  const overlay = document.getElementById("ccOverlay");
  if (!overlay) return;
  const fermer = () => setState({ choixCasting: null });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) fermer(); });
  document.getElementById("ccFermer")?.addEventListener("click", fermer);
  document.getElementById("ccEnregistrer")?.addEventListener("click", enregistrer);
  overlay.querySelectorAll("[data-cc-basculer]").forEach((b) => b.addEventListener("click", () => {
    const c = state.choixCasting; const id = Number(b.dataset.ccBasculer);
    const choix = { ...c.choix };
    if (choix[id]) delete choix[id];
    else {
      // Premier choisi de son genre = rôle principal ; les suivants = seconds rôles.
      const p = c.cast.find((x) => x.tmdbId === id);
      const dejaPrincipal = c.cast.some((x) => x.genre === p.genre && choix[x.tmdbId] === "principal");
      choix[id] = dejaPrincipal ? "second" : "principal";
    }
    setState({ choixCasting: { ...c, choix } });
  }));
  overlay.querySelectorAll("[data-cc-role]").forEach((b) => b.addEventListener("click", () => {
    const c = state.choixCasting; const id = Number(b.dataset.ccRole);
    setState({ choixCasting: { ...c, choix: { ...c.choix, [id]: c.choix[id] === "principal" ? "second" : "principal" } } });
  }));
}

// ================= Affichage sur la fiche =================
const photoHtml = (p, classe) => (p.photo_url
  ? `<img src="${esc(p.photo_url)}" alt="" class="${classe}" loading="lazy">`
  : `<span class="${classe} sans-photo">${PRUNIER_SVG}</span>`);

// Casting de la fiche : rôles principaux en grand, seconds rôles en dessous. Toucher une personne ouvre sa fiche.
export function castingFicheHtml(d) {
  const liens = (d.personnes_liees || []).filter((l) => l.role === "acteur" || l.role === "actrice")
    .sort((a, b) => a.ordre - b.ordre);
  if (!liens.length) return "";
  const principaux = liens.filter((l) => l.principal !== false);
  const seconds = liens.filter((l) => l.principal === false);
  const personne = (l, classe) => `<button type="button" class="${classe}" data-stop-propagation="1" data-person-name="${esc(l.nom)}" data-person-role="${esc(l.role)}">
      ${photoHtml(l, `${classe}-photo`)}
      <span class="${classe}-nom">${esc(nomAffiche(l.nom))}</span>
      ${classe === "cf-principal" ? `<span class="${classe}-role">${l.role === "actrice" ? "Actrice principale" : "Acteur principal"}</span>` : ""}
    </button>`;
  return `<div class="cf-principaux-scene">${LUMIERE_SOIR_SVG}<div class="cf-principaux">${principaux.map((l) => personne(l, "cf-principal")).join("")}</div></div>
    ${seconds.length ? `<p class="cf-sous-titre">Seconds rôles</p><div class="cf-seconds fil-de-soie">${seconds.map((l) => personne(l, "cf-second")).join("")}</div>` : ""}`;
}

// ================= Visages sur les cartes =================
// Rôles principaux d'une fiche : le premier acteur et la première actrice (ou deux du même genre à défaut).
export function principauxDe(d) {
  const liens = (d.personnes_liees || []).filter((l) => (l.role === "acteur" || l.role === "actrice") && l.principal !== false)
    .sort((a, b) => a.ordre - b.ordre);
  const h = liens.find((l) => l.role === "acteur");
  const f = liens.find((l) => l.role === "actrice");
  const duo = [h, f].filter(Boolean);
  return duo.length === 2 ? duo : liens.slice(0, 2);
}

// Petits visages ronds avec le nom, sur la carte d'un drama. Toucher un visage ouvre la fiche de la personne.
export function visagesCarteHtml(d) {
  const p = principauxDe(d);
  if (!p.length) return "";
  return `<div class="carte-visages" data-stop-propagation="1">${p.map((l) => `
    <button type="button" class="carte-visage medaillon-principal" data-person-name="${esc(l.nom)}" data-person-role="${esc(l.role)}">
      ${l.photo_url ? `<img src="${esc(l.photo_url)}" alt="" loading="lazy">` : `<span class="carte-visage-vide">${PRUNIER_SVG}</span>`}
      <span>${esc(nomAffiche(l.nom))}</span>
    </button>`).join("")}</div>`;
}

// ================= Fiche d'une personne =================
const memeTitreFiche = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// Mon lien avec un drama : vu (avec ma note), en cours, à voir, ou rien.
export function monStatutDrama(d) {
  const vu = (state.mesEntries || []).find((e) => e.id === d.id || memeTitreFiche(e.titre, d.titre));
  if (vu) return { cle: "vu", libelle: "✓ Vu", note: vu.note };
  const envie = (state.aVoir || []).find((a) => memeTitreFiche(a.titre, d.titre));
  if (envie && envie.episode_en_cours !== null && envie.episode_en_cours !== undefined) return { cle: "encours", libelle: `▶ Ép. ${envie.episode_en_cours}` };
  if (envie) return { cle: "avoir", libelle: "📌 À voir" };
  return { cle: "", libelle: "" };
}

// Les dramas du catalogue où apparaît cette personne, avec son rôle (principal / second rôle) et mon statut.
export function filmographie(nom, role) {
  const vus = new Set();
  const out = [];
  (state.entries || []).forEach((d) => {
    const lien = (d.personnes_liees || []).find((l) => l.nom === nom && l.role === role);
    if (!lien || vus.has(d.id)) return;
    vus.add(d.id);
    out.push({ d, principal: lien.principal !== false, statut: monStatutDrama(d) });
  });
  // Les miens d'abord (vus, en cours, à voir), puis les plus récents.
  const rang = { vu: 0, encours: 1, avoir: 2, "": 3 };
  return out.sort((a, b) => rang[a.statut.cle] - rang[b.statut.cle] || (Number(b.d.annee) || 0) - (Number(a.d.annee) || 0));
}

// Chiffres en clair : combien de ses dramas j'ai vus, ma note moyenne, combien sont dans ma liste.
export function chiffresPersonneHtml(films) {
  const vus = films.filter((f) => f.statut.cle === "vu");
  const notes = vus.map((f) => Number(f.statut.note)).filter((n) => !Number.isNaN(n) && n > 0);
  const moyenne = notes.length ? (notes.reduce((s, n) => s + n, 0) / notes.length) : null;
  const aVoir = films.filter((f) => f.statut.cle === "avoir" || f.statut.cle === "encours").length;
  const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));
  return `<div class="pf-chiffres">
    <div><b>${films.length}</b><span>titre${films.length > 1 ? "s" : ""} ici</span></div>
    <div><b>${vus.length}</b><span>vu${vus.length > 1 ? "s" : ""} par toi</span></div>
    <div><b>${moyenne === null ? "—" : fmt(moyenne)}</b><span>ta note moyenne</span></div>
    <div><b>${aVoir}</b><span>dans ta liste</span></div>
  </div>`;
}

// Sceau de mon statut sur l'affiche : rond bleu = vu (avec ma note), carré céladon = en cours (avec l'épisode),
// petite étiquette de papier = à voir.
function sceauStatutHtml(statut) {
  if (statut.cle === "vu") return `<span class="pf-sceau sceau-vu" aria-label="Vu${statut.note ? `, ta note ${esc(statut.note)}` : ""}">✓${statut.note ? ` ${esc(statut.note)}` : ""}</span>`;
  if (statut.cle === "encours") return `<span class="pf-sceau sceau-encours" aria-label="${esc(statut.libelle)}">${esc(statut.libelle.replace("Ép. ", ""))}</span>`;
  if (statut.cle === "avoir") return `<span class="pf-etiquette">À voir</span>`;
  return "";
}

export function filmographieHtml(films, role, quoi = "drama") {
  if (!films.length) return `<p class="tr-note">Aucun ${quoi} du catalogue pour l'instant.</p>`;
  const jeu = role === "acteur" || role === "actrice";
  return `<div class="pf-grille">${films.map(({ d, principal, statut }) => `
    <button type="button" class="pf-drama ${statut.cle ? `st-${statut.cle}` : ""}" data-drama-titre="${esc(d.titre)}">
      <span class="pf-rouleau">
        ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" loading="lazy">` : `<span class="pf-sans-affiche motif-flower">${FLOWER_MOTIF_SVG}</span>`}
        ${sceauStatutHtml(statut)}
      </span>
      <b>${esc(d.titre)}</b>
      <small>${[d.annee, d.type === "film" && d.duree ? `${Math.floor(d.duree / 60)} h ${String(d.duree % 60).padStart(2, "0")}` : null, jeu ? (principal ? "Rôle principal" : "Second rôle") : null].filter(Boolean).map(esc).join(" · ")}</small>
    </button>`).join("")}</div>`;
}

// « A travaillé avec » : une rangée de visages.
export function collegues(nom, role, films) {
  const compte = new Map();
  films.forEach(({ d }) => (d.personnes_liees || []).forEach((l) => {
    if (l.nom === nom && l.role === role) return;
    if (l.role !== "acteur" && l.role !== "actrice") return;
    const k = `${l.role}|${l.nom}`;
    const c = compte.get(k) || { ...l, n: 0 };
    c.n++; compte.set(k, c);
  }));
  return [...compte.values()].sort((a, b) => b.n - a.n || (a.principal === false) - (b.principal === false)).slice(0, 14);
}
export function colleguesHtml(liste) {
  if (!liste.length) return `<p class="tr-note">Aucune collaboration recensée.</p>`;
  return `<div class="pf-collegues fil-de-soie">${liste.map((l) => `
    <button type="button" class="pf-collegue" data-person-name="${esc(l.nom)}" data-person-role="${esc(l.role)}">
      ${l.photo_url ? `<img src="${esc(l.photo_url)}" alt="" loading="lazy">` : `<span class="pf-collegue-vide">${PRUNIER_SVG}</span>`}
      <span>${esc(nomAffiche(l.nom))}</span>
      ${l.n > 1 ? `<small>${l.n} dramas</small>` : ""}
    </button>`).join("")}</div>`;
}

// ================= Fil de la communauté =================
// Avatar d'une amie en médaillon (anneau rose) ; branche de prunier s'il n'y a pas de photo.
export function avatarMedaillonHtml(profil, userId) {
  return `<button type="button" class="fil-medaillon" data-open-profil="${esc(userId)}" data-stop-propagation="1" aria-label="Voir le profil${profil && profil.pseudo ? ` de ${esc(profil.pseudo)}` : ""}">
    ${profil && profil.avatar_url ? `<img src="${esc(profil.avatar_url)}" alt="" loading="lazy">` : PRUNIER_SVG}
  </button>`;
}

// Petite affiche en rouleau suspendu, avec un sceau : note (bleu), épisode (céladon) ou « À voir ».
export function miniRouleauHtml(d, { note = null, episode = null, aVoir = false } = {}) {
  const aNote = note !== null && note !== undefined && note !== "";
  const sceau = aNote ? `<span class="pf-sceau sceau-vu" aria-label="Note ${esc(note)}">${esc(Number(note) % 1 ? Number(note).toFixed(1).replace(".", ",") : Number(note))}</span>`
    : episode ? `<span class="pf-sceau sceau-encours" aria-label="Épisode ${esc(episode)}">${esc(episode)}</span>`
    : aVoir ? `<span class="pf-etiquette">À voir</span>` : "";
  return `<button type="button" class="mini-rouleau" data-drama-titre="${esc(d.titre || "")}" data-stop-propagation="1" aria-label="${esc(d.titre || "Drama")}">
    <span class="pf-rouleau">
      ${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" loading="lazy">` : `<span class="pf-sans-affiche motif-flower">${FLOWER_MOTIF_SVG}</span>`}
      ${sceau}
    </span>
  </button>`;
}

// ================= Tendances =================
// « Tes visages » : l'acteur et l'actrice que tu as le plus suivis, devant la lumière du soir.
export function visagesPreferesHtml(trends, photoDe) {
  const { topActor, topActress } = trends.tasteProfile || {};
  const duo = [topActress, topActor].filter((p) => p && p.count >= 2);
  if (!duo.length) return "";
  const fmt = (n) => (n === null || n === undefined ? "—" : (Number.isInteger(n) ? String(n) : Number(n).toFixed(1).replace(".", ",")));
  return `<section class="tr-section tr-visages">
    <p class="profil-mini-titre">Tes visages</p>
    <div class="cf-principaux-scene">${LUMIERE_SOIR_SVG}<div class="cf-principaux">${duo.map((p) => {
      const photo = photoDe(p.name, p.role);
      return `<button type="button" class="cf-principal" data-person-name="${esc(p.name)}" data-person-role="${esc(p.role)}">
        ${photo ? `<img src="${esc(photo)}" alt="" class="cf-principal-photo" loading="lazy">` : `<span class="cf-principal-photo sans-photo">${PRUNIER_SVG}</span>`}
        <span class="cf-principal-nom">${esc(nomAffiche(p.name))}</span>
        <span class="cf-principal-role">${p.count} dramas · ${fmt(p.avg_note)}/10</span>
      </button>`;
    }).join("")}</div></div>
  </section>`;
}

// ================= Quiz : visages dans les réponses =================
// Une réponse qui est le nom d'une actrice ou d'un acteur du carnet reçoit son médaillon (photo ou prunier).
const cleNom = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9가-힣]/g, "");
let indexPersonnes = null, indexTaille = -1;
function personneParNom(nom) {
  const gens = (state.people || []).filter((p) => p.role === "acteur" || p.role === "actrice");
  if (!indexPersonnes || indexTaille !== gens.length) {
    indexPersonnes = new Map();
    gens.forEach((p) => {
      [cleNom(p.nom), cleNom(nomAffiche(p.nom))].forEach((k) => {
        const deja = indexPersonnes.get(k);
        if (!deja || (!deja.photo_url && p.photo_url)) indexPersonnes.set(k, p);
      });
    });
    indexTaille = gens.length;
  }
  return indexPersonnes.get(cleNom(nom)) || null;
}

export const estPersonneQuiz = (texte) => !!personneParNom(texte);

// avecVisages : la question porte sur des personnes → toutes les réponses ont un médaillon, pour un alignement régulier.
export function reponseQuizHtml(texte, avecVisages = false) {
  const p = personneParNom(texte);
  if (!p && avecVisages) return `<span class="quiz-medaillon">${PRUNIER_SVG}</span><span class="quiz-texte">${esc(texte)}</span>`;
  if (!p) return `<span class="quiz-texte">${esc(texte)}</span>`;
  return `<span class="quiz-medaillon">${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="" loading="lazy">` : PRUNIER_SVG}</span><span class="quiz-texte">${esc(nomAffiche(texte))}</span>`;
}

// L'affiche du drama cité entre guillemets dans la question, en petit rouleau.
export function afficheQuestionHtml(texte) {
  const m = String(texte || "").match(/["«]\s*([^"»]+?)\s*["»]/);
  if (!m) return "";
  const d = (state.entries || []).find((e) => cleNom(e.titre) === cleNom(m[1]));
  return d ? miniRouleauHtml(d) : "";
}

// Petite affiche à côté d'un titre de drama dans une réponse (OST Challenge).
export function reponseDramaHtml(titre) {
  const d = (state.entries || []).find((e) => cleNom(e.titre) === cleNom(titre));
  const affiche = d && d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" loading="lazy">` : `<span class="motif-flower">${FLOWER_MOTIF_SVG}</span>`;
  return `<span class="reponse-affiche">${affiche}</span><span class="quiz-texte">${esc(titre)}</span>`;
}
