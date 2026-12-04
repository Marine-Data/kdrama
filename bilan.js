// « Ton année en k-dramas » : un récit plein écran en quelques écrans, à partager en image.
// Proposé en décembre et en janvier (pour l'année qui se termine ou vient de se terminer).
import { state, setState, esc, isLoggedIn, currentUserId, fmtNote, showToast } from './main.js';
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
export function calculerBilan(annee) {
  const vus = (state.mesEntries || []).filter((e) => e.date_visionnage && new Date(e.date_visionnage).getFullYear() === annee);
  if (!vus.length) return null;
  const heures = Math.round(vus.reduce((s, e) => s + (Number(e.episodes) || 0) * (Number(e.duree) || 0), 0) / 60);
  const episodes = vus.reduce((s, e) => s + (Number(e.episodes) || 0), 0);
  const prefere = vus.slice().sort((a, b) => (Number(b.note) || 0) - (Number(a.note) || 0) || (b.chef_doeuvre - a.chef_doeuvre))[0];
  const compte = (role) => {
    const c = new Map();
    vus.forEach((d) => (d.personnes_liees || []).filter((p) => p.role === role && p.principal !== false).forEach((p) => c.set(p.nom, (c.get(p.nom) || 0) + 1)));
    const [nom, n] = [...c.entries()].sort((a, b) => b[1] - a[1])[0] || [];
    if (!nom) return null;
    const p = (state.people || []).find((x) => x.nom === nom && x.role === role);
    return { nom, n, photo: p?.photo_url || null };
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
  return { annee, nb: vus.length, liste, tousVisages, duos, heures, episodes, prefere, actrice: compte("actrice"), acteur: compte("acteur"), moisRecord, nbMois: parMois[moisRecord], saison, humeur, mots, ame };
}

function ecrans(b) {
  const e = [];
  e.push({ fond: "nuit", sur: `Ton année ${b.annee}`, titre: "en k-dramas", texte: "Allume les lanternes : voici ce que tu as vécu cette année." });
  e.push({ fond: "couchant", grand: String(b.nb), titre: `drama${b.nb > 1 ? "s" : ""} terminé${b.nb > 1 ? "s" : ""}`, texte: b.heures ? `${b.heures} heures, ${b.episodes} épisodes. De quoi faire le tour de Séoul à pied… plusieurs fois.` : `${b.episodes} épisodes au total.` });
  e.push({ fond: "papier", sur: `Tes ${b.nb} drama${b.nb > 1 ? "s" : ""} de ${b.annee}`, grille: b.liste });
  if (b.prefere) e.push({ fond: "papier", sur: "Ton drama de l'année", titre: b.prefere.titre, image: b.prefere.poster_url, sceau: b.prefere.note ? fmtNote(Number(b.prefere.note)) : null, texte: b.prefere.chef_doeuvre ? "Un chef-d'œuvre, rien de moins." : "" });
  // Les visages : seulement s'ils reviennent dans au moins deux dramas de l'année.
  if ((b.actrice && b.actrice.n >= 2) || (b.acteur && b.acteur.n >= 2)) e.push({ fond: "rose", sur: "Les visages de ton année", duo: [b.actrice, b.acteur].filter((x) => x && x.n >= 2) });
  if (b.tousVisages.length) e.push({ fond: "rose", sur: "Tous les visages de ton année", visages: b.tousVisages.slice(0, 16), reste: Math.max(0, b.tousVisages.length - 16) });
  if (b.duos.length) e.push({ fond: "rose", sur: "Les duos de ton année", duos: b.duos.slice(0, 6) });
  if (b.ame) e.push({ fond: "nuit", sur: "Ton âme sœur de dramas", titre: b.ame.pseudo, grandPetit: `${b.ame.accord} %`, texte: `d'accord sur ${b.ame.n} dramas que vous avez notés toutes les deux.` });
  e.push({ fond: "couchant", sur: `${b.annee}, c'était ton année`, titre: "À l'année prochaine", texte: "Partage ton récap à tes amies, et allume d'autres lanternes en " + (b.annee + 1) + ".", fin: true });
  return e;
}

// ---------- rendu ----------
export function banniereBilanHtml() {
  const annee = anneeDuBilan();
  if (!annee || !isLoggedIn()) return "";
  const b = calculerBilan(annee);
  if (!b) return "";
  return `<button type="button" class="bilan-banniere" data-bilan-ouvrir="1">
    <span class="bilan-banniere-lanternes" aria-hidden="true"><i></i><i></i><i></i></span>
    <span><b>Ton année ${annee} en k-dramas</b><small>${b.nb} drama${b.nb > 1 ? "s" : ""}, ton drama de l'année, tes visages… Regarde ton récap ›</small></span>
  </button>`;
}
export function renderBilan() {
  const r = state.bilan;
  if (!r) return "";
  const b = calculerBilan(r.annee);
  if (!b) return "";
  const liste = ecrans(b);
  const i = Math.min(r.i || 0, liste.length - 1);
  const e = liste[i];
  return `<div class="bilan-ecran bilan-${e.fond}" id="bilanEcran" role="dialog" aria-label="Ton année ${b.annee} en k-dramas, écran ${i + 1} sur ${liste.length}">
    <div class="bilan-progres">${liste.map((_, k) => `<span class="${k < i ? "fait" : k === i ? "actif" : ""}"></span>`).join("")}</div>
    <button class="bilan-fermer" data-bilan-fermer="1" aria-label="Fermer">✕</button>
    <div class="bilan-decor" aria-hidden="true"></div>
    <div class="bilan-contenu">
      ${e.sur ? `<p class="bilan-sur">${esc(e.sur)}</p>` : ""}
      ${e.grand ? `<p class="bilan-grand">${esc(e.grand)}</p>` : ""}
      ${e.image ? `<div class="bilan-rouleau"><img src="${esc(e.image)}" alt="">${e.sceau ? `<span class="bilan-sceau">${esc(e.sceau)}</span>` : ""}</div>` : ""}
      ${e.grille ? `<div class="bilan-grille">${e.grille.slice(0, 12).map((d) => `<div class="bilan-mini">
        <span class="bilan-mini-rouleau"><span class="bilan-mini-titre">${esc(d.titre)}</span>${d.poster_url ? `<img src="${esc(d.poster_url)}" alt="" onerror="this.remove()">` : ""}${d.note !== null && d.note !== undefined && d.note !== "" ? `<i class="bilan-mini-sceau">${esc(fmtNote(Number(d.note)))}</i>` : ""}</span>
        <small>${esc(d.titre)}</small></div>`).join("")}</div>${e.grille.length > 12 ? `<p class="bilan-texte">et ${e.grille.length - 12} autres…</p>` : ""}` : ""}
      ${e.visages ? `<div class="bilan-visages">${e.visages.map((p) => `<div class="bilan-visage">
        <span class="bilan-medaillon petit ${p.role}"><span class="bilan-prunier">${PRUNIER_SVG}</span>${p.photo ? `<img src="${esc(p.photo)}" alt="" onerror="this.remove()">` : ""}${p.n > 1 ? `<i>${p.n}</i>` : ""}</span>
        <b>${esc(nomAffiche(p.nom))}</b><small>${esc(p.titres[0])}</small></div>`).join("")}</div>${e.reste ? `<p class="bilan-texte">et ${e.reste} autres visages</p>` : ""}` : ""}
      ${e.duos ? `<div class="bilan-duos">${e.duos.map((x, k) => `<div class="bilan-couple ${k === 0 ? "prefere" : ""}">
        ${k === 0 ? `<p class="bilan-couple-etiquette">Ton duo préféré</p>` : ""}
        <div class="bilan-couple-visages">
          <span class="bilan-medaillon petit actrice"><span class="bilan-prunier">${PRUNIER_SVG}</span>${x.elle.photo ? `<img src="${esc(x.elle.photo)}" alt="" onerror="this.remove()">` : ""}</span>
          <span class="bilan-noeud" aria-hidden="true"><svg viewBox="0 0 24 30"><path d="M12 4 c-5 -1 -6 5 -2 6 c-4 2 -2 7 2 5 c4 2 6 -3 2 -5 c4 -1 3 -7 -2 -6 z" fill="#d96585"/><path d="M12 15 v6 M10 21 h4 l1 8 h-6 z" fill="#d96585" stroke="#d96585"/></svg></span>
          <span class="bilan-medaillon petit acteur"><span class="bilan-prunier">${PRUNIER_SVG}</span>${x.lui.photo ? `<img src="${esc(x.lui.photo)}" alt="" onerror="this.remove()">` : ""}</span>
        </div>
        <b>${esc(nomAffiche(x.elle.nom))} & ${esc(nomAffiche(x.lui.nom))}</b>
        <small>${esc(x.titre)}${x.note !== null && x.note !== undefined && x.note !== "" ? ` · ${esc(fmtNote(Number(x.note)))}` : ""}</small>
      </div>`).join("")}</div>` : ""}
      ${e.duo ? `<div class="bilan-duo">${e.duo.map((p) => `<div><span class="bilan-medaillon">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : ""}</span><b>${esc(nomAffiche(p.nom))}</b><small>${p.n} drama${p.n > 1 ? "s" : ""}</small></div>`).join("")}</div>` : ""}
      ${e.titre ? `<h2 class="bilan-titre">${esc(e.titre)}</h2>` : ""}
      ${e.grandPetit ? `<p class="bilan-grand petit">${esc(e.grandPetit)}</p>` : ""}
      ${e.texte ? `<p class="bilan-texte">${esc(e.texte)}</p>` : ""}
      ${e.fin ? `<button class="primary-btn bilan-partager" data-bilan-partager="1">Partager mon récap</button>` : `<button class="bilan-partager-petit" data-bilan-partager="1">Partager cet écran</button>`}
    </div>
    <button class="bilan-zone prec" data-bilan-aller="-1" aria-label="Écran précédent" ${i === 0 ? "disabled" : ""}></button>
    <button class="bilan-zone suiv" data-bilan-aller="1" aria-label="Écran suivant" ${i === liste.length - 1 ? "disabled" : ""}></button>
  </div>`;
}

// ---------- image à partager ----------
const FONDS = { nuit: ["#14213d", "#2b3f6e"], couchant: ["#f3d9a8", "#b9785a"], papier: ["#fdf6ea", "#f4e6cf"], rose: ["#fbe9ea", "#f4c3cd"], neige: ["#eef2f7", "#c8d1df"], pluie: ["#e3efe9", "#9fc7bb"] };
async function imageEcran() {
  const el = document.getElementById("bilanEcran");
  if (!el) return null;
  const W = 1080, H = 1920;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const fond = [...el.classList].find((k) => k.startsWith("bilan-") && FONDS[k.slice(6)])?.slice(6) || "papier";
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, FONDS[fond][0]); g.addColorStop(1, FONDS[fond][1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const clair = fond === "nuit";
  if (clair) { for (let k = 0; k < 60; k++) { ctx.fillStyle = `rgba(243,234,216,${Math.random() * 0.8})`; ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H * 0.6, Math.random() * 2.5, 0, Math.PI * 2); ctx.fill(); } }
  [[220, 260], [540, 200], [860, 280]].forEach(([x, y]) => {
    const h = ctx.createRadialGradient(x, y + 50, 4, x, y + 50, 120); h.addColorStop(0, "rgba(255,227,163,.55)"); h.addColorStop(1, "rgba(255,227,163,0)");
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y + 50, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e9a54a"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 34, y, 68, 96, 28) : ctx.rect(x - 34, y, 68, 96); ctx.fill();
    ctx.fillStyle = "#5a2d10"; ctx.fillRect(x - 24, y - 8, 48, 12); ctx.fillRect(x - 24, y + 92, 48, 12);
  });
  const couleur = clair ? "#f6ecd3" : "#2b3a55";
  ctx.textAlign = "center";
  let y = 620;
  const texte = (t, police, col, pas) => {
    ctx.font = police; ctx.fillStyle = col;
    const mots = String(t).split(/\s+/); let l = "";
    mots.forEach((m) => { const essai = l ? `${l} ${m}` : m; if (ctx.measureText(essai).width > W - 200 && l) { ctx.fillText(l, W / 2, y); y += pas; l = m; } else l = essai; });
    if (l) { ctx.fillText(l, W / 2, y); y += pas; }
  };
  const q = (s) => el.querySelector(s)?.textContent?.trim();
  if (q(".bilan-sur")) texte(q(".bilan-sur").toUpperCase(), "700 44px Inter, sans-serif", clair ? "#c9d3e6" : "#8a5a3b", 70);
  const img = el.querySelector(".bilan-rouleau img, .bilan-medaillon img");
  if (img && img.complete && img.naturalWidth) {
    try { const w = 420, h = img.classList && el.querySelector(".bilan-rouleau") ? 600 : 420; ctx.drawImage(img, W / 2 - w / 2, y, w, h); y += h + 60; } catch (err) { /* image non partageable */ }
  }
  const grilleImgs = [...el.querySelectorAll(".bilan-grille img, .bilan-visages img")].filter((i) => i.complete && i.naturalWidth);
  const couples = [...el.querySelectorAll(".bilan-couple")];
  if (couples.length) {
    couples.slice(0, 6).forEach((c, k) => {
      const yy = y + k * 190, r = 62;
      [...c.querySelectorAll(".bilan-medaillon")].forEach((m, j) => {
        const cx = W / 2 - 300 + j * 150, cy = yy + r;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = "#f7f1e3"; ctx.fill(); ctx.clip();
        const im = m.querySelector("img");
        if (im && im.complete && im.naturalWidth) { try { const s2 = Math.max(2 * r / im.naturalWidth, 2 * r / im.naturalHeight); ctx.drawImage(im, cx - im.naturalWidth * s2 / 2, cy - im.naturalHeight * s2 / 2, im.naturalWidth * s2, im.naturalHeight * s2); } catch (err) { /* rien */ } }
        ctx.restore();
        ctx.strokeStyle = j ? "#6fb8b0" : "#d96585"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.textAlign = "left"; ctx.fillStyle = couleur; ctx.font = "700 38px Inter, sans-serif";
      ctx.fillText((c.querySelector("b")?.textContent || "").slice(0, 30), W / 2 - 60, yy + 58);
      ctx.fillStyle = clair ? "#dfe5f1" : "#5b6c8a"; ctx.font = "500 32px Inter, sans-serif";
      ctx.fillText((c.querySelector("small")?.textContent || "").slice(0, 34), W / 2 - 60, yy + 104);
    });
    ctx.textAlign = "center";
    y += Math.min(couples.length, 6) * 190 + 20;
  }
  const cases = [...el.querySelectorAll(".bilan-mini, .bilan-visage")];
  if (cases.length) {
    const rond = !!el.querySelector(".bilan-visages");
    const cols = rond ? 4 : 3, w = rond ? 190 : 250, h = rond ? 190 : 350, gap = 34;
    const x0 = (W - (cols * w + (cols - 1) * gap)) / 2;
    cases.slice(0, 16).forEach((c, k) => {
      const x = x0 + (k % cols) * (w + gap), yy = y + Math.floor(k / cols) * (h + 110);
      const im = c.querySelector("img");
      ctx.save(); ctx.beginPath();
      if (rond) ctx.arc(x + w / 2, yy + h / 2, w / 2, 0, Math.PI * 2); else ctx.rect(x, yy, w, h);
      ctx.fillStyle = "#f7f1e3"; ctx.fill(); ctx.clip();
      if (im && grilleImgs.includes(im)) { try { const r = Math.max(w / im.naturalWidth, h / im.naturalHeight); ctx.drawImage(im, x + (w - im.naturalWidth * r) / 2, yy + (h - im.naturalHeight * r) / 2, im.naturalWidth * r, im.naturalHeight * r); } catch (err) { /* image non partageable */ } }
      ctx.restore();
      ctx.fillStyle = couleur; ctx.font = "600 30px Inter, sans-serif"; ctx.textAlign = "center";
      const nom = (c.querySelector("b, small")?.textContent || "").slice(0, 18);
      ctx.fillText(nom, x + w / 2, yy + h + 44);
    });
    y += Math.ceil(Math.min(cases.length, 16) / cols) * (h + 110);
  }
  if (q(".bilan-grand:not(.petit)")) texte(q(".bilan-grand:not(.petit)"), "800 260px Inter, sans-serif", couleur, 240);
  if (q(".bilan-titre")) texte(q(".bilan-titre"), "800 96px Inter, sans-serif", couleur, 110);
  if (el.querySelector(".bilan-duo")) el.querySelectorAll(".bilan-duo b").forEach((b) => texte(b.textContent, "800 80px Inter, sans-serif", couleur, 100));
  if (q(".bilan-grand.petit")) texte(q(".bilan-grand.petit"), "800 160px Inter, sans-serif", "#e3b94f", 170);
  if (q(".bilan-texte")) { y += 20; texte(q(".bilan-texte"), "500 46px Inter, sans-serif", clair ? "#dfe5f1" : "#5b6c8a", 64); }
  ctx.font = "700 40px Inter, sans-serif"; ctx.fillStyle = "#d96585"; ctx.fillText(`${state.profil?.pseudo || ""} · KDRAMAtic`, W / 2, H - 120);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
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
  if (installe) return; installe = true;
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-bilan-ouvrir]")) { setState({ bilan: { annee: anneeDuBilan(), i: 0 } }); return; }
    if (!state.bilan) return;
    if (e.target.closest("[data-bilan-fermer]")) { setState({ bilan: null }); return; }
    if (e.target.closest("[data-bilan-partager]")) { partager(); return; }
    const aller = e.target.closest("[data-bilan-aller]");
    if (aller) setState({ bilan: { ...state.bilan, i: Math.max(0, (state.bilan.i || 0) + Number(aller.dataset.bilanAller)) } });
  });
  document.addEventListener("keydown", (e) => {
    if (!state.bilan) return;
    if (e.key === "ArrowRight") setState({ bilan: { ...state.bilan, i: (state.bilan.i || 0) + 1 } });
    if (e.key === "ArrowLeft") setState({ bilan: { ...state.bilan, i: Math.max(0, (state.bilan.i || 0) - 1) } });
    if (e.key === "Escape") setState({ bilan: null });
  });
}
