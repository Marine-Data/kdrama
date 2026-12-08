// Carnet augmenté :
//  - notation en fleurs de prunier (glisser le doigt, demi-points) et étiquettes d'humeur ;
//  - « Cette semaine » : les nouveaux épisodes de tes dramas en cours, jour par jour ;
//  - carte image d'un avis, prête pour une story ;
//  - importer une liste existante (un titre par ligne) ;
//  - mode soir (ambiance nuit aux lanternes).
import { state, setState, esc, sb, isLoggedIn, currentUserId, showToast, fmtNote, loadData } from './main.js';
import { score } from './recherche.js';
import { ajouterAVoirDepuisCatalogue } from './catalogue.js';

const memeTitre = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// ================= 1. Notation en fleurs =================
const FLEUR = (i) => `<svg viewBox="-12 -12 24 24" aria-hidden="true" class="fleur-svg">
  <defs><clipPath id="moitie-${i}"><rect x="-12" y="-12" width="12" height="24"/></clipPath></defs>
  <g class="fleur-vide">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-5.4" rx="4.4" ry="5.6" transform="rotate(${a})"/>`).join("")}<circle r="2.2"/></g>
  <g class="fleur-pleine">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-5.4" rx="4.4" ry="5.6" transform="rotate(${a})"/>`).join("")}<circle r="2.2" class="coeur"/></g>
  <g class="fleur-moitie" clip-path="url(#moitie-${i})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-5.4" rx="4.4" ry="5.6" transform="rotate(${a})"/>`).join("")}<circle r="2.2" class="coeur"/></g>
</svg>`;
// cible : id du champ de note existant (il reste la source de vérité ; on le met à jour et on déclenche « input »).
export function fleursHtml(cible, valeur) {
  const v = Number(valeur) || 0;
  return `<div class="fleurs-note" role="slider" tabindex="0" aria-label="Ta note" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${v}" aria-valuetext="${fmtNote(v)} sur 10" data-fleurs-cible="${esc(cible)}">
    ${Array.from({ length: 10 }, (_, i) => `<span class="fleur ${v >= i + 1 ? "pleine" : v >= i + 0.5 ? "moitie" : ""}">${FLEUR(`${cible}-${i}`)}</span>`).join("")}
    <b class="fleurs-valeur">${v ? fmtNote(v) : "–"}</b>
  </div>`;
}
function majFleurs(widget, v) {
  widget.querySelectorAll(".fleur").forEach((f, i) => { f.classList.toggle("pleine", v >= i + 1); f.classList.toggle("moitie", v < i + 1 && v >= i + 0.5); });
  widget.setAttribute("aria-valuenow", v); widget.setAttribute("aria-valuetext", `${fmtNote(v)} sur 10`);
  const b = widget.querySelector(".fleurs-valeur"); if (b) b.textContent = v ? fmtNote(v) : "–";
  const champ = document.getElementById(widget.dataset.fleursCible);
  if (champ) { champ.value = v; champ.dispatchEvent(new Event("input", { bubbles: true })); }
}
function valeurDepuisPosition(widget, x) {
  const fleurs = widget.querySelectorAll(".fleur");
  const debut = fleurs[0].getBoundingClientRect().left, fin = fleurs[fleurs.length - 1].getBoundingClientRect().right;
  const r = Math.min(1, Math.max(0, (x - debut) / (fin - debut)));
  return Math.max(0.5, Math.ceil(r * 20) / 2);
}

export const HUMEURS = ["émouvant", "drôle", "tendu", "romantique", "j'ai pleuré", "réconfortant", "mystérieux", "épique"];
// ou : "draft" (formulaire complet) ou "rapide" (ajout rapide)
export function humeursHtml(choisies, ou) {
  const set = new Set(choisies || []);
  return `<div class="humeurs" role="group" aria-label="Humeurs de ce drama">
    <span class="humeurs-titre">Ce drama était…</span>
    ${HUMEURS.map((h) => `<button type="button" class="humeur ${set.has(h) ? "actif" : ""}" data-humeur="${esc(h)}" data-humeur-ou="${ou}" aria-pressed="${set.has(h)}">${esc(h)}</button>`).join("")}
  </div>`;
}

// ================= 2. Cette semaine =================
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
export function cetteSemaineHtml() {
  if (!isLoggedIn()) return "";
  const enCours = (state.aVoir || []).filter((a) => a.episode_en_cours !== null && a.episode_en_cours !== undefined);
  if (!enCours.length) return "";
  const diff = state.diffusions || {};
  const auj = new Date(); auj.setHours(12, 0, 0, 0);
  const jours = Array.from({ length: 7 }, (_, i) => { const d = new Date(auj); d.setDate(d.getDate() + i); return d; });
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const evts = [];
  enCours.forEach((a) => {
    const d = (state.entries || []).find((e) => memeTitre(e.titre, a.titre));
    const r = d && diff[d.id];
    if (!r) return;
    if (r.prochain_ep_date) evts.push({ date: r.prochain_ep_date, titre: a.titre, ep: r.prochain_ep, futur: true });
    if (r.dernier_ep_date && r.dernier_ep_date >= iso(new Date(auj.getTime() - 6 * 86400000)) && r.dernier_ep_date <= iso(auj) && Number(r.dernier_ep) > Number(a.episode_en_cours)) {
      evts.push({ date: iso(auj), titre: a.titre, ep: r.dernier_ep, dispo: true });
    }
  });
  if (!evts.length) return "";
  return `<section class="semaine" aria-label="Cette semaine">
    <p class="profil-mini-titre">Cette semaine</p>
    <div class="semaine-jours">${jours.map((d, i) => {
      const du = evts.filter((e) => e.date === iso(d));
      return `<div class="semaine-jour ${i === 0 ? "aujourdhui" : ""} ${du.length ? "plein" : ""}">
        <span class="semaine-nom">${i === 0 ? "auj." : JOURS_COURTS[d.getDay()]}</span><span class="semaine-num">${d.getDate()}</span>
        ${du.length ? `<span class="semaine-lanterne" aria-hidden="true"></span>` : ""}
      </div>`;
    }).join("")}</div>
    <div class="semaine-liste">${evts.filter((e) => jours.some((d) => iso(d) === e.date)).sort((a, b) => a.date.localeCompare(b.date)).map((e) => {
      const d = new Date(`${e.date}T12:00:00`);
      const quand = e.dispo ? "Disponible" : iso(d) === iso(auj) ? "Aujourd'hui" : `${JOURS_COURTS[d.getDay()]} ${d.getDate()}`;
      return `<p class="semaine-ligne" data-drama-titre="${esc(e.titre)}"><b>${esc(quand)}</b><span>${esc(e.titre)}${e.ep ? ` · ép. ${esc(e.ep)}` : ""}</span></p>`;
    }).join("")}</div>
  </section>`;
}

// ================= 3. Carte image d'un avis =================
function chargerImage(url) {
  return new Promise((ok) => {
    if (!url) return ok(null);
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => ok(img); img.onerror = () => ok(null);
    img.src = url;
  });
}
function lignes(ctx, texte, largeur) {
  const mots = String(texte || "").split(/\s+/); const res = []; let l = "";
  mots.forEach((m) => { const essai = l ? `${l} ${m}` : m; if (ctx.measureText(essai).width > largeur && l) { res.push(l); l = m; } else l = essai; });
  if (l) res.push(l);
  return res;
}
export async function carteAvisImage(d) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const fond = ctx.createLinearGradient(0, 0, 0, H); fond.addColorStop(0, "#fdf6ea"); fond.addColorStop(1, "#f4e6cf");
  ctx.fillStyle = fond; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2500; i++) { ctx.fillStyle = `rgba(140,110,80,${Math.random() * 0.05})`; ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  // branche de prunier
  ctx.strokeStyle = "#3a2a22"; ctx.lineWidth = 9; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(W, 40); ctx.bezierCurveTo(900, 90, 820, 150, 720, 170); ctx.stroke();
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(860, 110); ctx.bezierCurveTo(850, 160, 870, 190, 900, 210); ctx.stroke();
  [[720, 170, 22, "#e8738f"], [900, 212, 18, "#f4a7b6"], [980, 60, 16, "#e8738f"], [800, 140, 12, "#f7c3cd"]].forEach(([x, y, r, col]) => {
    ctx.fillStyle = col; for (let k = 0; k < 5; k++) { const a = (k * 72 * Math.PI) / 180; ctx.beginPath(); ctx.ellipse(x + Math.sin(a) * r * 0.6, y - Math.cos(a) * r * 0.6, r * 0.5, r * 0.62, a, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#f6d27a"; ctx.beginPath(); ctx.arc(x, y, r * 0.2, 0, Math.PI * 2); ctx.fill();
  });
  // affiche en rouleau
  const img = await chargerImage(d.poster_url);
  const ax = 140, ay = 230, aw = 360, ah = 520;
  ctx.fillStyle = "#8a5a3b"; ctx.fillRect(ax - 24, ay - 22, aw + 48, 22); ctx.fillRect(ax - 24, ay + ah, aw + 48, 22);
  ctx.fillStyle = "#e9dcc3"; ctx.fillRect(ax - 8, ay, aw + 16, ah);
  if (img) { const r = Math.max(aw / img.width, ah / img.height); const w = img.width * r, h = img.height * r; ctx.save(); ctx.beginPath(); ctx.rect(ax, ay, aw, ah); ctx.clip(); ctx.drawImage(img, ax + (aw - w) / 2, ay + (ah - h) / 2, w, h); ctx.restore(); }
  else { ctx.fillStyle = "#f7f1e3"; ctx.fillRect(ax, ay, aw, ah); }
  ctx.strokeStyle = "#d96585"; ctx.lineWidth = 4; [ax + 10, ax + aw - 10].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, ay + ah + 22); ctx.lineTo(x, ay + ah + 60); ctx.stroke(); ctx.fillStyle = "#d96585"; ctx.beginPath(); ctx.arc(x, ay + ah + 66, 9, 0, Math.PI * 2); ctx.fill(); });
  // note en sceau bleu
  if (d.note !== null && d.note !== undefined && d.note !== "") {
    ctx.save(); ctx.translate(760, 470); ctx.rotate(-0.1);
    ctx.fillStyle = "#2b4a7a"; ctx.fillRect(-120, -120, 240, 240);
    ctx.strokeStyle = "#fdf6ea"; ctx.lineWidth = 6; ctx.strokeRect(-98, -98, 196, 196);
    ctx.fillStyle = "#fdf6ea"; ctx.textAlign = "center"; ctx.font = "700 110px Inter, sans-serif"; ctx.fillText(fmtNote(Number(d.note)), 0, 30);
    ctx.font = "600 34px Inter, sans-serif"; ctx.fillText("/ 10", 0, 84); ctx.restore();
  }
  // titre et phrase
  ctx.fillStyle = "#2b3a55"; ctx.textAlign = "left"; ctx.font = "800 72px Inter, sans-serif";
  let y = 880; lignes(ctx, d.titre, W - 280).slice(0, 2).forEach((l) => { ctx.fillText(l, 140, y); y += 84; });
  const phrase = d.phrase;
  if (phrase) {
    ctx.fillStyle = "#5b6c8a"; ctx.font = "italic 500 44px Inter, sans-serif"; y += 10;
    lignes(ctx, `« ${phrase} »`, W - 280).slice(0, 4).forEach((l) => { ctx.fillText(l, 140, y); y += 58; });
  }
  ctx.fillStyle = "#d96585"; ctx.font = "700 36px Inter, sans-serif"; ctx.fillText(`${d.auteur || ""} · KDRAMAtic`, 140, H - 90);
  ctx.fillStyle = "#c4302b"; ctx.fillRect(W - 210, H - 150, 70, 70);
  ctx.strokeStyle = "#fdf6ea"; ctx.lineWidth = 4; ctx.strokeRect(W - 202, H - 142, 54, 54);
  ctx.beginPath(); ctx.moveTo(W - 194, H - 125); ctx.lineTo(W - 156, H - 125); ctx.moveTo(W - 194, H - 108); ctx.lineTo(W - 156, H - 108); ctx.moveTo(W - 175, H - 136); ctx.lineTo(W - 175, H - 96); ctx.stroke();
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}
export async function partagerCarteAvis(d) {
  try {
    const avis = (state.avis || []).find((a) => a.user_id === currentUserId() && a.drama_id === d.id && a.commentaire);
    const imp = (state.impressions || []).filter((i) => i.user_id === currentUserId() && memeTitre(i.a_voir?.titre, d.titre)).slice(-1)[0];
    const blob = await carteAvisImage({ ...d, phrase: avis?.commentaire || imp?.contenu || "", auteur: state.profil?.pseudo || "" });
    const fichier = new File([blob], `${d.titre.replace(/[^\w-]+/g, "-")}-kdramatic.png`, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
      await navigator.share({ files: [fichier], title: d.titre });
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fichier.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast("Image enregistrée 📥");
    }
  } catch (e) { if (e && e.name !== "AbortError") showToast("Impossible de créer l'image."); }
}

// ================= 4. Importer une liste =================
export function ouvrirImport() { setState({ importListe: { texte: "", mode: "vu", lignes: null, envoi: false } }); }
function analyser(texte) {
  return String(texte || "").split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 200).map((brut) => {
    const m = brut.match(/^(.*?)[\s\-–:;,|]+(\d{1,2}(?:[.,]5)?)\s*(?:\/\s*10)?\s*$/);
    let titre = brut, note = null;
    if (m && Number(m[2].replace(",", ".")) <= 10) { titre = m[1].trim(); note = Number(m[2].replace(",", ".")); }
    titre = titre.replace(/^[-•*\d.)\s]+(?=\D)/, "").trim();
    let best = null, bestScore = 0;
    (state.entries || []).forEach((d) => { const s = Math.max(score(titre, d.titre), score(titre, d.titre_kr)); if (s > bestScore) { best = d; bestScore = s; } });
    const drama = bestScore >= 55 ? best : null;
    // Déjà dans mes vus : décoché, pour ne pas écraser ma note et mes humeurs.
    const deja = !!drama && (state.mesEntries || []).some((e) => e.id === drama.id);
    return { brut, titre, note, drama, deja, garder: !!drama && !deja };
  });
}
export function renderImport() {
  const r = state.importListe;
  if (!r) return "";
  const lignesHtml = r.lignes ? r.lignes.map((l, i) => `<label class="imp-ligne ${l.drama ? "" : "absente"}">
      <input type="checkbox" data-imp-garder="${i}" ${l.garder ? "checked" : ""} ${l.drama ? "" : "disabled"}>
      <span class="imp-texte"><b>${esc(l.drama ? l.drama.titre : l.titre)}</b><small>${l.drama ? `${l.deja ? "déjà dans tes vus · " : ""}${l.drama.annee || ""}${l.note !== null ? ` · note ${esc(fmtNote(l.note))}` : ""}${!memeTitre(l.drama.titre, l.titre) ? ` · pour « ${esc(l.titre)} »` : ""}` : "Pas trouvé dans le catalogue"}</small></span>
    </label>`).join("") : "";
  const n = r.lignes ? r.lignes.filter((l) => l.garder && l.drama).length : 0;
  return `<div class="modal-overlay" id="importOverlay" data-imp-fermer="1">
    <div class="modal-sheet imp-sheet" role="dialog" aria-label="Importer ma liste">
      <div class="modal-handle"></div>
      <div class="modal-header"><div style="flex:1;"><h3>Importer ma liste</h3></div><button class="icon-btn" data-imp-fermer="1" aria-label="Fermer">✕</button></div>
      <div class="modal-body">
        ${!r.lignes ? `
          <p class="tr-note" style="margin:0 0 8px;">Colle ta liste : un titre par ligne, avec ta note si tu veux (« My Dearest 9 », « Start-Up - 8,5 »). Ça marche avec une liste copiée depuis MyDramaList ou tes notes.</p>
          <textarea id="impTexte" class="avis-texte" rows="9" placeholder="My Dearest 10&#10;Crash Landing on You 9&#10;Start-Up">${esc(r.texte)}</textarea>
          <div class="imp-mode" role="group" aria-label="Ajouter comme"><button type="button" class="rg-filtre ${r.mode === "vu" ? "actif" : ""}" data-imp-mode="vu">Déjà vus</button><button type="button" class="rg-filtre ${r.mode === "avoir" ? "actif" : ""}" data-imp-mode="avoir">À voir</button></div>
          <button class="primary-btn" id="impAnalyser" style="width:100%; margin-top:10px;">Reconnaître les titres</button>` : `
          <p class="tr-note" style="margin:0 0 8px;">${r.lignes.filter((l) => l.drama).length} titre${r.lignes.filter((l) => l.drama).length > 1 ? "s" : ""} reconnu${r.lignes.filter((l) => l.drama).length > 1 ? "s" : ""} sur ${r.lignes.length}. Décoche ceux qui ne sont pas les bons.</p>
          <div class="imp-liste">${lignesHtml}</div>
          <button class="primary-btn" id="impValider" style="width:100%; margin-top:12px;" ${n && !r.envoi ? "" : "disabled"}>${r.envoi ? "Ajout…" : `Ajouter ${n} drama${n > 1 ? "s" : ""} ${r.mode === "vu" ? "à mes vus" : "à ma liste à voir"}`}</button>
          <button class="text-btn" id="impRetour" style="display:block; margin:8px auto 0;">‹ Modifier ma liste</button>`}
      </div>
    </div>
  </div>`;
}
async function validerImport() {
  const r = state.importListe;
  const choix = r.lignes.filter((l) => l.garder && l.drama);
  if (!choix.length) return;
  setState({ importListe: { ...r, envoi: true } });
  try {
    if (r.mode === "vu") {
      const lignesDb = [...new Map(choix.map((l) => [l.drama.id, { user_id: currentUserId(), drama_id: l.drama.id, note: l.note }])).values()];
      const { error } = await sb.from("mes_visionnages").upsert(lignesDb, { onConflict: "user_id,drama_id" });
      if (error) throw error;
    } else {
      for (const l of choix) await ajouterAVoirDepuisCatalogue(l.drama.id, { silencieux: true });
    }
    await loadData();
    setState({ importListe: null });
    showToast(`${choix.length} drama${choix.length > 1 ? "s" : ""} ajouté${choix.length > 1 ? "s" : ""} 🎉`);
  } catch (e) {
    console.error(e);
    setState({ importListe: { ...state.importListe, envoi: false } });
    showToast("Import impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ================= 5. Mode soir =================
const SOUS_TITRES_KO = {
  "tes visages": "얼굴", "ton résumé": "요약", "ton année en saisons": "사계절", "face à une amie": "친구와", "tout explorer": "탐험",
  "tes coups de cœur": "최애", "ses coups de cœur": "최애", "ton dernier drama": "최근", "son dernier drama": "최근", "vous deux": "우리 둘",
  "aujourd'hui": "오늘", "casting": "출연", "tes amies": "친구", "à regarder": "다음", "tes goûts": "취향", "humeurs": "기분",
};
const CLE_SOIR = "kdrama_mode_soir"; // "auto" | "toujours" | "jamais"
export const reglageSoir = () => { try { return localStorage.getItem(CLE_SOIR) || "jamais"; } catch (e) { return "jamais"; } };
export function appliquerModeSoir() {
  const r = reglageSoir();
  const h = new Date().getHours();
  const sombre = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const soir = r === "toujours" || (r === "auto" && (h >= 20 || h < 7 || sombre));
  document.documentElement.classList.toggle("mode-soir", soir);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", soir ? "#121a30" : "#3f5f96");
}
// Bouton lune/soleil de l'en-tête : bascule tout de suite jour ↔ soir
// (le réglage complet Auto / Toujours / Jamais reste dans « Moi »).
export const estModeSoir = () => document.documentElement.classList.contains("mode-soir");
export function basculerModeSoir() {
  try { localStorage.setItem(CLE_SOIR, estModeSoir() ? "jamais" : "toujours"); } catch (e) { /* rien */ }
  appliquerModeSoir();
}
const ICONE_LUNE = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 14.6A7.6 7.6 0 0 1 9.4 4.5a7.6 7.6 0 1 0 10.1 10.1z"/><path d="M17.2 3.2v2.6M15.9 4.5h2.6"/></svg>`;
const ICONE_SOLEIL = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M5.4 18.6 7 17M17 7l1.6-1.6"/></svg>`;
export function boutonModeSoirHtml() {
  const soir = estModeSoir();
  return `<button type="button" class="icon-btn btn-lune" id="btnModeSoir" style="position:absolute; top:16px; left:16px;" aria-label="${soir ? "Passer en mode jour" : "Passer en mode soir"}" title="${soir ? "Mode jour" : "Mode soir"}">${soir ? ICONE_SOLEIL : ICONE_LUNE}</button>`;
}
export function reglageSoirHtml() {
  const r = reglageSoir();
  return `<div class="soir-reglage"><span>🏮 Mode soir</span><div role="group" aria-label="Mode soir">${[["auto", "Auto"], ["toujours", "Toujours"], ["jamais", "Jamais"]]
    .map(([v, n]) => `<button type="button" class="rg-filtre ${r === v ? "actif" : ""}" data-soir="${v}">${n}</button>`).join("")}</div></div>`;
}

// ================= écouteurs (posés une fois) =================
let installe = false;
export function installerCarnetPlus() {
  if (installe) return; installe = true;
  appliquerModeSoir();
  setInterval(appliquerModeSoir, 5 * 60 * 1000);
  // La nuit, chaque titre de section porte un petit sous-titre coréen.
  const etiqueter = () => {
    document.querySelectorAll(".profil-mini-titre:not([data-ko])").forEach((t) => {
      const k = Object.keys(SOUS_TITRES_KO).find((c) => t.textContent.trim().toLowerCase().startsWith(c));
      t.dataset.ko = k ? SOUS_TITRES_KO[k] : "";
    });
  };
  etiqueter();
  new MutationObserver(etiqueter).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
  window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", appliquerModeSoir);

  // Fleurs : glisser ou toucher
  let actif = null;
  document.addEventListener("pointerdown", (e) => {
    const w = e.target.closest("[data-fleurs-cible]");
    if (!w) return;
    actif = w; w.setPointerCapture?.(e.pointerId);
    majFleurs(w, valeurDepuisPosition(w, e.clientX));
    e.preventDefault();
  });
  document.addEventListener("pointermove", (e) => { if (actif) majFleurs(actif, valeurDepuisPosition(actif, e.clientX)); });
  const fin = () => { actif = null; };
  document.addEventListener("pointerup", fin); document.addEventListener("pointercancel", fin);
  document.addEventListener("keydown", (e) => {
    const w = e.target.closest && e.target.closest("[data-fleurs-cible]");
    if (!w || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    const v = Number(w.getAttribute("aria-valuenow")) || 0;
    majFleurs(w, Math.min(10, Math.max(0.5, v + (["ArrowRight", "ArrowUp"].includes(e.key) ? 0.5 : -0.5))));
    e.preventDefault();
  });

  document.addEventListener("click", async (e) => {
    const h = e.target.closest("[data-humeur]");
    if (h) {
      const ou = h.dataset.humeurOu;
      const cible = ou === "draft" ? state.draft : state.ajoutRapide;
      if (!cible) return;
      const set = new Set(cible.humeurs || []);
      set.has(h.dataset.humeur) ? set.delete(h.dataset.humeur) : set.add(h.dataset.humeur);
      cible.humeurs = [...set];
      h.classList.toggle("actif"); h.setAttribute("aria-pressed", h.classList.contains("actif"));
      return;
    }
    const carte = e.target.closest("[data-carte-image]");
    if (carte) {
      const d = (state.mesEntries || []).find((x) => String(x.id) === carte.dataset.carteImage) || (state.entries || []).find((x) => String(x.id) === carte.dataset.carteImage);
      if (d) { carte.disabled = true; await partagerCarteAvis(d); carte.disabled = false; }
      return;
    }
    const soir = e.target.closest("[data-soir]");
    if (soir) {
      try { localStorage.setItem(CLE_SOIR, soir.dataset.soir); } catch (err) { /* rien */ }
      appliquerModeSoir();
      document.querySelectorAll("[data-soir]").forEach((b) => b.classList.toggle("actif", b.dataset.soir === soir.dataset.soir));
      return;
    }
    if (e.target.closest("[data-import-ouvrir]")) { ouvrirImport(); return; }
    if (!state.importListe) return;
    const mode = e.target.closest("[data-imp-mode]");
    if (mode) { state.importListe.mode = mode.dataset.impMode; document.querySelectorAll("[data-imp-mode]").forEach((b) => b.classList.toggle("actif", b === mode)); return; }
    if (e.target.closest("#impAnalyser")) {
      const texte = document.getElementById("impTexte")?.value || "";
      if (!texte.trim()) return;
      setState({ importListe: { ...state.importListe, texte, lignes: analyser(texte) } });
      return;
    }
    if (e.target.closest("#impRetour")) { setState({ importListe: { ...state.importListe, lignes: null } }); return; }
    if (e.target.closest("#impValider")) { validerImport(); return; }
    const fermer = e.target.closest("[data-imp-fermer]");
    if (fermer && (!fermer.classList.contains("modal-overlay") || e.target === fermer)) setState({ importListe: null });
  });
  document.addEventListener("change", (e) => {
    const g = e.target.closest && e.target.closest("[data-imp-garder]");
    if (!g || !state.importListe || !state.importListe.lignes) return;
    state.importListe.lignes[Number(g.dataset.impGarder)].garder = g.checked;
    const n = state.importListe.lignes.filter((l) => l.garder && l.drama).length;
    const b = document.getElementById("impValider");
    if (b) { b.disabled = !n; b.textContent = `Ajouter ${n} drama${n > 1 ? "s" : ""} ${state.importListe.mode === "vu" ? "à mes vus" : "à ma liste à voir"}`; }
  });
}
