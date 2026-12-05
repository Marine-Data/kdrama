// Récap de l'année en vidéo (format story 9:16, ~12 s) pour Instagram, WhatsApp…
// La vidéo est dessinée image par image sur un canvas puis enregistrée avec MediaRecorder.
import { state, fmtNote, showToast } from './main.js';
import { nomAffiche } from './casting.js';
import { musiqueVideo } from './son.js';

const W = 1080, H = 1920, FPS = 30, DUREE = 12.5;

function chargerImage(src) {
  return new Promise((ok) => {
    if (!src) { ok(null); return; }
    const im = new Image(); im.crossOrigin = "anonymous";
    const fin = setTimeout(() => ok(null), 4000);
    im.onload = () => { clearTimeout(fin); ok(im); }; im.onerror = () => { clearTimeout(fin); ok(null); };
    im.src = src;
  });
}
// courbes d'animation
const lim = (x) => Math.max(0, Math.min(1, x));
const sortie = (x) => 1 - Math.pow(1 - lim(x), 3);
const ressort = (x) => { x = lim(x); return x === 1 ? 1 : 1 - Math.pow(2, -10 * x) * Math.cos(x * 10.5); };
const entre = (t, a, d = .6) => sortie((t - a) / d);

function formatVideo() {
  const types = ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || null;
}
const webcodecs = () => typeof window.VideoEncoder === "function" && typeof window.VideoFrame === "function";
export const videoPossible = () => webcodecs() || !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && formatVideo());

export async function creerVideoRecap(b, surProgres = () => {}) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  let ctx = c.getContext("2d");
  const c2 = document.createElement("canvas"); c2.width = W; c2.height = H; const ctx2 = c2.getContext("2d");
  try { await document.fonts.load("40px 'Press Start 2P'"); await document.fonts.load("800 40px Inter"); } catch (e) { /* police de secours */ }
  const p0 = b.duos[0];
  const [affiche, elle, lui] = await Promise.all([chargerImage(b.prefere?.poster_url), chargerImage(p0?.elle.photo), chargerImage(p0?.lui.photo)]);
  const tj = b.toujours, visTj = tj ? tj.visages : [], persTj = tj ? [...tj.coulisses, ...tj.visages] : [];
  const imgsTj = await Promise.all(visTj.map((x) => chargerImage(x.photo)));
  const carrousel = (b.classement || []).slice(0, 10);
  const imgs = new Map(await Promise.all([...new Set([...carrousel, ...(b.top3 || []), ...(b.flops || []), ...persTj.flatMap((x) => x.titres.slice(0, 6))])].map(async (d) => [d, await chargerImage(d.poster_url)])));
  // affiche en rouleau : image, barres de bois, sceau de note
  const rouleau = (d, cx, cy, w, alpha = 1, gris = 0) => {
    const h = w * 1.4, im = imgs.get(d); ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy);
    ctx.shadowColor = "rgba(40,25,15,.35)"; ctx.shadowBlur = w * .2; ctx.shadowOffsetY = w * .1; ctx.fillStyle = "#efe2c4"; ctx.fillRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10); ctx.shadowColor = "transparent";
    if (im) { ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip(); if (gris) ctx.filter = `grayscale(${gris}) brightness(.92)`; const sc = Math.max(w / im.width, h / im.height); ctx.drawImage(im, -im.width * sc / 2, -im.height * sc / 2, im.width * sc, im.height * sc); ctx.restore(); }
    else { ctx.fillStyle = "#6b4a3a"; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.round(w / 9)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.fillText(String(d.titre).slice(0, 14), 0, h / 2 - 20); }
    ctx.fillStyle = "#6b4430"; ctx.fillRect(-w / 2 - 6, -h / 2 - w * .07, w + 12, w * .07); ctx.fillRect(-w / 2 - 6, h / 2, w + 12, w * .07);
    if (d.note !== null && d.note !== undefined && d.note !== "") { const t2 = w * .26; ctx.translate(w / 2 - t2 * .25, h / 2 - t2 * .15); ctx.rotate(-.12); ctx.fillStyle = "#b8433a"; ctx.fillRect(-t2 / 2, -t2 / 2, t2, t2); ctx.fillStyle = "#fff8e6"; ctx.font = `${Math.round(t2 * .36)}px 'Press Start 2P', monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(fmtNote(Number(d.note)), 0, 2); }
    ctx.restore();
  };
  const pseudo = state.profil?.pseudo || "";

  // ---------- éléments ----------
  const fond = (h, b2) => { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, h); g.addColorStop(1, b2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  const etoiles = (t) => { for (let k = 0; k < 90; k++) { const a = .25 + .75 * Math.abs(Math.sin(t * 1.3 + k)); ctx.fillStyle = `rgba(246,236,211,${(a * .8).toFixed(2)})`; ctx.beginPath(); ctx.arc((k * 197) % W, (k * 113) % 1100 + 30, 1.4 + (k % 3), 0, 7); ctx.fill(); } };
  const lune = (x, y, r, t) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * .08); ctx.globalCompositeOperation = "screen";
    for (let k = 0; k < 28; k++) { ctx.rotate(Math.PI * 2 / 28); const g = ctx.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, "rgba(246,236,211,.16)"); g.addColorStop(1, "rgba(246,236,211,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(40, 900); ctx.lineTo(-40, 900); ctx.fill(); }
    ctx.restore();
    const h = ctx.createRadialGradient(x, y, r, x, y, r * 4); h.addColorStop(0, "rgba(246,236,211,.25)"); h.addColorStop(1, "rgba(246,236,211,0)"); ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
    ctx.fillStyle = "#f6ecd3"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  };
  // lanterne : corps éclairé + côtes qui défilent (illusion de rotation)
  const lanterne = (x, y, w, t, alpha = 1) => {
    const h = w * 1.25; ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
    const halo = ctx.createRadialGradient(0, 0, w * .2, 0, 0, w * 1.6); halo.addColorStop(0, "rgba(255,200,110,.5)"); halo.addColorStop(1, "rgba(255,170,70,0)"); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, w * 1.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); const g = ctx.createRadialGradient(-w * .08, -h * .05, 2, 0, 0, w * .62); g.addColorStop(0, "#fff3d0"); g.addColorStop(.3, "#ffd48a"); g.addColorStop(.65, "#f3a447"); g.addColorStop(.9, "#c9622b"); g.addColorStop(1, "#8e3a1e"); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = "rgba(120,40,18,.5)"; ctx.lineWidth = Math.max(1.5, w / 40);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + t * 1.2; if (Math.cos(a) < 0) continue; const xx = Math.sin(a) * w / 2; ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(xx) + .1, h / 2, 0, xx > 0 ? -Math.PI / 2 : Math.PI / 2, xx > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = "#4a1f18"; ctx.fillRect(-w * .32, -h / 2 - h * .06, w * .64, h * .11); ctx.fillRect(-w * .32, h / 2 - h * .05, w * .64, h * .11);
    ctx.strokeStyle = "#d9b866"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -h / 2 - h * .06); ctx.lineTo(0, -h / 2 - h * .25); ctx.stroke();
    ctx.rotate(Math.sin(t * 2) * .06); ctx.fillStyle = "#b8433a"; ctx.beginPath(); ctx.moveTo(-w * .04, h / 2 + h * .06); ctx.lineTo(w * .04, h / 2 + h * .06); ctx.lineTo(w * .07, h / 2 + h * .34); ctx.lineTo(-w * .07, h / 2 + h * .34); ctx.fill();
    ctx.restore();
  };
  const envol = (t, n, graine) => { for (let k = 0; k < n; k++) { const prof = ((k * 37 + graine) % 10) / 10, w = 40 + prof * 90, vit = 90 + prof * 140; const y = H + 200 - ((t * vit + k * 260) % (H + 500)); const x = ((k * 211 + graine * 7) % (W - 120)) + 60 + Math.sin(t + k) * 20; lanterne(x, y, w, t + k, .35 + prof * .65); } };
  const texte = (t, x, y, police, coul, a = 1, align = "center") => { ctx.save(); ctx.globalAlpha = a; ctx.font = police; ctx.fillStyle = coul; ctx.textAlign = align; ctx.fillText(t, x, y); ctx.restore(); };
  const etiquette = (t, y, coul, a = 1) => { ctx.save(); ctx.globalAlpha = a; ctx.font = "700 38px Inter, sans-serif"; ctx.fillStyle = coul; ctx.textAlign = "center"; if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "9px"; ctx.fillText(t.toUpperCase(), W / 2, y); ctx.restore(); };
  // lettres qui se lèvent, en or si demandé
  const lettres = (txt, y, taille, police, t, debut, or = false, coul = "#f6ecd3") => {
    ctx.save(); ctx.font = `${police.replace("TAILLE", taille)}`; ctx.textAlign = "left";
    const largeur = ctx.measureText(txt).width; let x = W / 2 - largeur / 2;
    const grad = ctx.createLinearGradient(x, 0, x + largeur, 0); const dec = (t * .25) % 1;
    [["#9c7a2e", 0], ["#e9cf86", .2], ["#fff4cf", .3], ["#d9b866", .42], ["#a8842e", .6], ["#f3dc9a", .78], ["#b08a36", 1]].forEach(([c2, o]) => grad.addColorStop((o + dec) % 1, c2));
    [...txt].forEach((ch, k) => { const p = entre(t, debut + k * .05, .5); const w = ctx.measureText(ch).width; ctx.save(); ctx.globalAlpha = p; ctx.translate(x, y + (1 - p) * 60); ctx.scale(1, .3 + .7 * p); if (or) { ctx.fillStyle = "rgba(90,60,20,.6)"; ctx.fillText(ch, 3, 4); } ctx.fillStyle = or ? grad : coul; ctx.fillText(ch, 0, 0); ctx.restore(); x += w; });
    ctx.restore();
  };
  const volet = (x, y, w, h, ch, p, coulFond, coulTexte, taille) => {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(1, Math.max(.02, Math.abs(Math.cos((1 - ressort(p)) * Math.PI / 2)))); ctx.globalAlpha = lim(p * 3);
    // tranche du bloc : il a de l'épaisseur
    ctx.shadowColor = "rgba(74,46,31,.35)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 30; ctx.fillStyle = "rgba(90,58,38,.55)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2 + 6, -h / 2 + 16, w, h, 14) : ctx.rect(-w / 2 + 6, -h / 2 + 16, w, h); ctx.fill(); ctx.shadowColor = "transparent";
    for (let e = 14; e > 0; e -= 2) { ctx.fillStyle = `rgba(${coulTexte === "#c8463b" ? "180,150,110" : "20,60,50"},${(.5 - e * .02).toFixed(2)})`; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2 + e * .4, -h / 2 + e, w, h, 14) : ctx.rect(-w / 2 + e * .4, -h / 2 + e, w, h); ctx.fill(); }
    ctx.fillStyle = coulFond; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, 14) : ctx.rect(-w / 2, -h / 2, w, h); ctx.fill();
    const lu = ctx.createLinearGradient(0, -h / 2, 0, h / 2); lu.addColorStop(0, "rgba(255,255,255,.35)"); lu.addColorStop(.5, "rgba(255,255,255,0)"); lu.addColorStop(1, "rgba(0,0,0,.08)"); ctx.fillStyle = lu; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, 14) : ctx.rect(-w / 2, -h / 2, w, h); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(-w / 2, -2, w, 4);
    ctx.font = `${taille}px 'Press Start 2P', monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let k = 7; k > 0; k--) { ctx.fillStyle = coulTexte === "#c8463b" ? `rgb(${114 + k * 6},${37 + k},${32 + k})` : "#10302a"; ctx.fillText(ch, k * 1.5, k * 1.5 + 6); }
    ctx.fillStyle = coulTexte; ctx.fillText(ch, 0, 6); ctx.restore();
  };
  const medaillon = (cx, cy, r, im, teinte, p) => {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.max(.02, Math.abs(Math.cos((1 - sortie(p)) * Math.PI))), 1); ctx.globalAlpha = lim(p * 2);
    // tranche dorée : une vraie pièce, avec son ombre portée
    ctx.save(); ctx.shadowColor = "rgba(40,25,10,.4)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 34; ctx.fillStyle = "#8d6b2a"; ctx.beginPath(); ctx.arc(0, 16, r + 23, 0, 7); ctx.fill(); ctx.restore();
    for (let e = 16; e > 0; e -= 2) { ctx.fillStyle = e > 8 ? "#a47e33" : "#c9a24a"; ctx.beginPath(); ctx.arc(0, e, r + 23, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#fffaf0"; ctx.beginPath(); ctx.arc(0, 0, r + 23, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = teinte; ctx.fill(); ctx.save(); ctx.clip();
    if (im) { const s = Math.max(2 * r / im.width, 2 * r / im.height); ctx.drawImage(im, -im.width * s / 2, -r * 1.15, im.width * s, im.height * s); }
    const ref = ctx.createLinearGradient(-r, -r, r, r); ref.addColorStop(0, "rgba(255,255,255,.28)"); ref.addColorStop(.45, "rgba(255,255,255,0)"); ref.addColorStop(1, "rgba(0,0,0,.18)"); ctx.fillStyle = ref; ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
    [[r + 6, "#fffaf0", 7], [r + 10, "#c9a24a", 4], [r + 18, "#fffaf0", 9], [r + 23, "#c9a24a", 3]].forEach(([rr, cc, lw]) => { ctx.strokeStyle = cc; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.stroke(); });
    ctx.restore();
  };
  const cachet = (x, y, p) => { if (p <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(-.14); const s = 1 + (1 - ressort(p)) * .8; ctx.scale(s, s); ctx.globalAlpha = lim(p * 3);
    ctx.fillStyle = "#b8433a"; ctx.fillRect(-100, -100, 200, 200); ctx.strokeStyle = "#fff3e0"; ctx.lineWidth = 5; ctx.strokeRect(-86, -86, 172, 172);
    ctx.fillStyle = "#fff3e0"; ctx.textAlign = "center"; ctx.font = "24px 'Press Start 2P', monospace"; ctx.fillText("KDRAMA", 0, -30); ctx.fillText("TIC", 0, 8); ctx.font = "32px 'Press Start 2P', monospace"; ctx.fillText(String(b.annee), 0, 60); ctx.restore(); };
  const feuillesOr = (t) => { for (let k = 0; k < 26; k++) { const y = ((t * (160 + k % 5 * 40) + k * 170) % (H + 100)) - 50, x = (k * 97) % W + Math.sin(t * 2 + k) * 40; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + k); ctx.scale(1, Math.cos(t * 5 + k)); const g = ctx.createLinearGradient(-12, -8, 12, 8); g.addColorStop(0, "#fff4cf"); g.addColorStop(.5, "#d9b866"); g.addColorStop(1, "#9c7a2e"); ctx.fillStyle = g; ctx.fillRect(-12, -8, 24, 16); ctx.restore(); } };
  const petales = (t) => { for (let k = 0; k < 22; k++) { const prof = (k % 5) / 5, y = ((t * (120 + prof * 160) + k * 140) % (H + 100)) - 50, x = (k * 131) % W - t * 30 * (1 + prof); ctx.save(); ctx.translate((x + W) % W, y); ctx.rotate(t * 2 + k); ctx.scale(1, Math.cos(t * 3 + k)); ctx.globalAlpha = .5 + prof * .5; ctx.fillStyle = "#f2b6c4"; ctx.beginPath(); ctx.ellipse(0, 0, 14 + prof * 14, 9 + prof * 8, 0, 0, 7); ctx.fill(); ctx.restore(); } };
  const signature = (sombre) => {
    const coul = sombre ? "rgba(246,236,211,.7)" : "rgba(58,42,32,.55)";
    ctx.save(); ctx.strokeStyle = coul; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W / 2 - 140, 1572); ctx.lineTo(W / 2 - 22, 1572); ctx.moveTo(W / 2 + 22, 1572); ctx.lineTo(W / 2 + 140, 1572); ctx.stroke();
    ctx.translate(W / 2, 1572); ctx.rotate(Math.PI / 4); ctx.fillStyle = coul; ctx.fillRect(-6, -6, 12, 12); ctx.restore();
    texte(`${pseudo ? pseudo + "  ·  " : ""}KDRAMAtic  ·  ${b.annee}`, W / 2, 1626, "600 30px Inter, sans-serif", coul);
  };

  // ---------- scènes ----------
  // Mise en page commune : titre de scène à la même hauteur, tout le contenu important dans la zone sûre
  // d'une story Instagram (ni sous le nom en haut, ni sous la barre de réponse en bas).
  const Y_TITRE = 360;
  // ---------- scène « une personne » : typo cinétique, impact, rayons, éventail d'affiches en 3D ----------
  const pilule = (txt, x, y, police, fondC, texteC, a = 1, dx = 0) => { if (a <= 0) return; ctx.save(); ctx.globalAlpha = lim(a); ctx.font = police; if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "5px"; const w = ctx.measureText(txt).width + 64, h = 66;
    ctx.translate(x + dx, y); ctx.fillStyle = fondC; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, 33) : ctx.rect(-w / 2, -h / 2, w, h); ctx.fill();
    ctx.fillStyle = texteC; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, 3, 3); if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0px"; ctx.restore(); };
  const PALETTES = { "scénariste": { a: "#fff2dc", b: "#f2b36d", vif: "#e4572e", encre: "#2a1a10", sticker: "#1f2a44" },
    "réalisation": { a: "#e6fbf4", b: "#7fcdb8", vif: "#127a63", encre: "#0f2f27", sticker: "#e4572e" },
    actrice: { a: "#fff0f4", b: "#f39ab3", vif: "#d6336c", encre: "#3a1022", sticker: "#1f2a44" },
    acteur: { a: "#e9f3ff", b: "#86b4ec", vif: "#2d5fd3", encre: "#0f1d3d", sticker: "#e4572e" } };
  const personneScene = (x) => {
    const af = x.titres.slice(0, 6), n = af.length, acteur = x.metier === "acteur" || x.metier === "actrice", P = PALETTES[x.metier] || PALETTES.acteur;
    const photo = acteur ? imgsTj[visTj.indexOf(x)] : null, nom = nomAffiche(x.nom), mots = nom.split(" ");
    const T_IMPACT = .32, w = n <= 2 ? 320 : n <= 3 ? 290 : n <= 4 ? 240 : 205, R = (w * .78) / Math.sin(.17), base = 1010;
    return { d: 3, tacs: [.08, T_IMPACT, ...af.map((_, k) => 1 + k * .1)], f: (t) => {
      // secousse à l'impact
      const sec = Math.max(0, 1 - (t - T_IMPACT) / .35) * (t > T_IMPACT ? 1 : 0); ctx.save(); ctx.translate(Math.sin(t * 90) * 14 * sec, Math.cos(t * 77) * 10 * sec);
      fond(P.a, P.b);
      // halos qui dérivent
      [[.25, .3, 420, P.vif], [.8, .62, 520, "#ffffff"], [.3, .85, 380, P.b]].forEach(([fx, fy, r, c], k) => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, c + "55"); g.addColorStop(1, c + "00"); ctx.save(); ctx.translate(W * fx + Math.sin(t * .8 + k) * 60, H * fy + Math.cos(t * .6 + k) * 50); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore(); });
      // rayons qui tournent derrière la tête
      const pr = sortie((t - .15) / .5); if (pr > 0) { ctx.save(); ctx.translate(W / 2, 560); ctx.rotate(t * .35); ctx.globalAlpha = .22 * pr; ctx.fillStyle = "#ffffff";
        for (let k = 0; k < 18; k++) { ctx.rotate(Math.PI * 2 / 18); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-70 * pr, 900); ctx.lineTo(70 * pr, 900); ctx.fill(); } ctx.restore(); }
      // trame de points
      ctx.save(); ctx.globalAlpha = .12; ctx.fillStyle = P.encre; for (let yy = 0; yy < 360; yy += 22) for (let xx = (yy / 22) % 2 ? 11 : 0; xx < W; xx += 22) { const r = 2.6 * (1 - yy / 360); if (r > .3) { ctx.beginPath(); ctx.arc(xx, H - 360 + yy * 0 + (360 - yy), r, 0, 7); ctx.fill(); } } ctx.restore();
      // volet diagonal d'entrée
      if (t < .45) { const p = sortie(t / .45); ctx.save(); ctx.fillStyle = P.vif; ctx.beginPath(); const xo = -W * .4 + p * W * 2.2; ctx.moveTo(xo, 0); ctx.lineTo(xo + 500, 0); ctx.lineTo(xo + 500 - 700, H); ctx.lineTo(xo - 700, H); ctx.fill(); ctx.restore(); }
      // onde de choc
      for (const dt of [0, .12]) { const q = (t - T_IMPACT - dt) / .7; if (q > 0 && q < 1) { ctx.save(); ctx.strokeStyle = dt ? P.vif : "#ffffff"; ctx.globalAlpha = (1 - q) * .9; ctx.lineWidth = 18 * (1 - q) + 2; ctx.beginPath(); ctx.arc(W / 2, 560, 170 + sortie(q) * 330, 0, 7); ctx.stroke(); ctx.restore(); } }
      // tête : photo ou sceau, qui frappe
      const pt = (t - .05) / (T_IMPACT - .05);
      if (pt > 0) { ctx.save(); ctx.translate(W / 2, 560); const sc = pt < 1 ? 2.4 - 1.4 * sortie(pt) : 1 + .06 * Math.sin((t - T_IMPACT) * 14) * Math.max(0, 1 - (t - T_IMPACT) * 2); ctx.scale(sc, sc); ctx.globalAlpha = lim(pt * 2);
        if (acteur) { ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 26; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 168, 0, 7); ctx.fill(); ctx.shadowColor = "transparent";
          ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 156, 0, 7); ctx.clip(); ctx.fillStyle = x.role === "acteur" ? "#cfe0f7" : "#f8d3de"; ctx.fillRect(-160, -160, 320, 320);
          if (photo) { const s2 = Math.max(312 / photo.width, 312 / photo.height); ctx.drawImage(photo, -photo.width * s2 / 2, -156 * 1.12, photo.width * s2, photo.height * s2); }
          else { ctx.fillStyle = P.vif; ctx.font = "800 150px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(nom.charAt(0), 0, 10); }
          ctx.restore(); ctx.strokeStyle = P.vif; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, 162, 0, 7); ctx.stroke(); }
        else { ctx.rotate(-.1); ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 26; ctx.fillStyle = P.vif; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-150, -150, 300, 300, 26) : ctx.rect(-150, -150, 300, 300); ctx.fill(); ctx.shadowColor = "transparent";
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 8; ctx.strokeRect(-126, -126, 252, 252); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "800 104px 'Noto Sans KR', sans-serif"; ctx.fillText(x.metier === "scénariste" ? "작가" : "감독", 0, -12);
          ctx.font = "24px 'Press Start 2P', monospace"; ctx.fillText(x.metier === "scénariste" ? "PLUME" : "CAMÉRA", 0, 84); }
        ctx.restore(); }
      // pastille du nombre de dramas, qui compte
      const pc = (t - .55) / .5; if (pc > 0) { ctx.save(); ctx.translate(W / 2 + 190, 420); ctx.rotate(.18 - (1 - ressort(pc)) * .6); const sc = ressort(pc); ctx.scale(sc, sc);
        ctx.fillStyle = P.sticker; ctx.beginPath(); for (let k = 0; k < 24; k++) { const a2 = k / 24 * Math.PI * 2, rr = k % 2 ? 78 : 92; ctx.lineTo(Math.cos(a2) * rr, Math.sin(a2) * rr); } ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "56px 'Press Start 2P', monospace"; ctx.fillText(String(Math.max(1, Math.round(x.n * sortie(pc)))), 0, -6); ctx.font = "800 20px Inter, sans-serif"; ctx.fillText("DRAMAS", 0, 44); ctx.restore(); }
      // étiquettes en pilules
      pilule("DEPUIS MON 1ER DRAMA", W / 2, Y_TITRE - 70, "800 28px Inter, sans-serif", P.encre, "#fff", entre(t, .05, .4), (1 - entre(t, .05, .5)) * -300);
      pilule(x.etiquette.toUpperCase(), W / 2, Y_TITRE + 6, "800 30px Inter, sans-serif", "#fff", P.vif, entre(t, .15, .4), (1 - entre(t, .15, .5)) * 300);
      // nom : mots qui montent derrière une ligne, avec deux échos en contour
      const taille = nom.length > 16 ? 92 : nom.length > 11 ? 112 : nom.length > 6 ? 140 : 200; ctx.save(); ctx.font = `900 ${taille}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      const yNom = 870, pn = sortie((t - .4) / .55);
      ctx.save(); ctx.beginPath(); ctx.rect(0, yNom - taille * 1.05, W, taille * 1.35); ctx.clip();
      [[2, .18], [1, .35]].forEach(([k, al]) => { ctx.globalAlpha = al * pn; ctx.strokeStyle = P.vif; ctx.lineWidth = 3; ctx.strokeText(nom, W / 2, yNom + k * 16 + (1 - pn) * taille * 1.3); });
      ctx.globalAlpha = 1; ctx.fillStyle = P.encre; ctx.fillText(nom, W / 2, yNom + (1 - pn) * taille * 1.3); ctx.restore();
      // soulignement qui file
      const pl = sortie((t - .7) / .4); if (pl > 0) { const lw = Math.min(ctx.measureText(nom).width, W - 160) * pl; ctx.fillStyle = P.vif; ctx.fillRect(W / 2 - lw / 2, yNom + 26, lw, 10); }
      ctx.restore();
      texte(`${x.metier}${x.moy !== null ? `  ·  ma moyenne ${fmtNote(Math.round(x.moy * 10) / 10)}/10` : ""}`, W / 2, yNom + 90, "700 36px Inter, sans-serif", P.encre, entre(t, .8));
      // éventail d'affiches qui se retournent en 3D
      af.map((d, k) => ({ d, k, a: (k - (n - 1) / 2) * .17 })).sort((p, q) => Math.abs(q.a) - Math.abs(p.a)).forEach(({ d, k, a }) => {
        const p = (t - 1 - k * .1) / .55; if (p <= 0) return; const e = ressort(p), flot = Math.sin(t * 2.2 + k) * 8;
        const cx = W / 2 + Math.sin(a) * R, cy = base + w * .7 + (1 - Math.cos(a)) * R + (1 - sortie(p)) * 260 + flot;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(a * e); ctx.transform(Math.max(.02, Math.abs(Math.cos((1 - lim(p * 1.4)) * Math.PI / 2))), 0, (1 - lim(p)) * .4, 1, 0, 0);
        rouleau(d, 0, 0, w, lim(p * 3));
        const h = w * 1.4, gx = -w + ((t * .6 + k * .17) % 1.4) * w * 2.2; ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip(); const g = ctx.createLinearGradient(gx, -h / 2, gx + w * .6, h / 2); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, "rgba(255,255,255,.4)"); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
        ctx.restore(); });
      ctx.restore();
    } };
  };
  const scenes = [
    { d: 2.8, f: (t) => { fond("#121c38", "#2b3f6e"); etoiles(t); lune(820, 420, 60, t); envol(t, 9, 3);
      etiquette("Mon année", 560, "#c9d3e6", entre(t, .1)); lettres(String(b.annee), 760, 130, "TAILLEpx 'Press Start 2P', monospace", t, .3, true);
      lettres("en k-dramas", 900, 84, "800 TAILLEpx Inter, sans-serif", t, .7); lanterne(W / 2, 1220 - Math.sin(t * 2) * 14, 190, t); } },
    { d: 2.6, tacs: [.35, .5], f: (t) => { fond("#fbeed6", "#e7b082"); feuillesOr(t); etiquette("Mon année en chiffres", Y_TITRE, "#8a5a3b", entre(t, 0));
      const nb = String(b.nb).padStart(2, "0"); [...nb].forEach((ch, k) => volet(W / 2 - 250 + k * 270, 560, 230, 310, ch, (t - .15 - k * .15) / .7, "#fbf3e2", "#c8463b", 150));
      texte(`drama${b.nb > 1 ? "s" : ""} terminé${b.nb > 1 ? "s" : ""}`, W / 2, 1000, "800 70px Inter, sans-serif", "#3a2318", entre(t, .6));
      const ep = String(Math.round(b.episodes * sortie((t - .8) / 1.2))); [...ep.padStart(String(b.episodes).length, " ")].forEach((ch, k, l) => { if (ch !== " ") volet(W / 2 - l.length * 55 + k * 110, 1110, 96, 130, ch, (t - .8 - k * .08) / .5, "#1f4a41", "#e3f2ee", 52); });
      texte("épisodes regardés", W / 2, 1320, "600 48px Inter, sans-serif", "#3a2318", entre(t, 1.1)); } },
    { d: 3.2, f: (t) => { fond("#f6efe0", "#e4d6ba"); etiquette(`Mes ${b.nb} dramas de ${b.annee}`, Y_TITRE, "#5a4632", entre(t, 0));
      const pr = ctx.createLinearGradient(0, 420, 0, 1500); pr.addColorStop(0, "rgba(255,240,200,.55)"); pr.addColorStop(1, "rgba(255,240,200,0)"); ctx.fillStyle = pr; ctx.beginPath(); ctx.moveTo(W / 2 - 50, 420); ctx.lineTo(W / 2 + 50, 420); ctx.lineTo(W / 2 + 420, 1500); ctx.lineTo(W / 2 - 420, 1500); ctx.fill();
      const sol = ctx.createRadialGradient(W / 2, 1270, 20, W / 2, 1270, 480); sol.addColorStop(0, "rgba(201,162,74,.28)"); sol.addColorStop(1, "rgba(201,162,74,0)"); ctx.fillStyle = sol; ctx.beginPath(); ctx.ellipse(W / 2, 1270, 480, 90, 0, 0, 7); ctx.fill();
      // vrai manège en 3D : ellipse vue d'au-dessus, les affiches tournent sur elles-mêmes, ombres au sol
      const n = carrousel.length || 1, R = 400, rot = -t * .8 + .4, entree = sortie(t / .9);
      carrousel.map((d, k) => { const a = rot + k * Math.PI * 2 / n; return { d, a, x: Math.sin(a) * R * entree, z: Math.cos(a) }; }).sort((p, q) => p.z - q.z).forEach(({ d, a, x, z }) => {
        const prof = (z + 1) / 2, sc = .5 + .5 * prof, w = 290 * sc, y = 900 - (1 - prof) * 170;
        ctx.save(); ctx.globalAlpha = .25 + .35 * prof; ctx.fillStyle = "rgba(74,46,31,.55)"; ctx.beginPath(); ctx.ellipse(W / 2 + x, y + w * .78, w * .55, w * .1, 0, 0, 7); ctx.fill(); ctx.restore();
        ctx.save(); ctx.translate(W / 2 + x, y); ctx.transform(Math.max(.25, Math.abs(Math.cos(a))), Math.sin(a) * -.12, 0, 1, 0, 0); if (prof < .5) ctx.filter = `blur(${((.5 - prof) * 6).toFixed(1)}px)`;
        rouleau(d, 0, 0, w, (.3 + .7 * prof) * entree); ctx.restore(); });
      texte("DRAMA DE L'ANNÉE", W / 2, 1360, "800 32px Inter, sans-serif", "#b8433a", entre(t, .8)); if (b.prefere) texte(b.prefere.titre, W / 2, 1450, "800 68px Inter, sans-serif", "#3a2a20", entre(t, 1)); } },
    { d: 3, tacs: [1.15], f: (t) => { fond("#fdf1f1", "#f1c3cd"); petales(t); if (!b.prefere) return; etiquette("Mon drama de l'année", Y_TITRE, "#8a3a52", entre(t, 0));
      const aw = 560, ah = 790, ang = Math.sin(t * 1.4) * .12, p = sortie(t / .8);
      ctx.save(); ctx.translate(W / 2, 420 + ah / 2); ctx.globalAlpha = p; ctx.transform(Math.cos(ang), Math.sin(ang) * .15, 0, 1, 0, 0); ctx.scale(.85 + .15 * p, .85 + .15 * p);
      ctx.shadowColor = "rgba(74,35,51,.35)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 30; ctx.fillStyle = "#efe2c4"; ctx.fillRect(-aw / 2 - 8, -ah / 2 - 8, aw + 16, ah + 16); ctx.shadowColor = "transparent";
      if (affiche) { ctx.save(); ctx.beginPath(); ctx.rect(-aw / 2, -ah / 2, aw, ah); ctx.clip(); const s = Math.max(aw / affiche.width, ah / affiche.height); ctx.drawImage(affiche, -affiche.width * s / 2, -affiche.height * s / 2, affiche.width * s, affiche.height * s);
        const x = -aw + ((t * .45) % 1) * aw * 3; const g = ctx.createLinearGradient(x, -ah / 2, x + 260, ah / 2); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.fillRect(-aw / 2, -ah / 2, aw, ah); ctx.restore(); }
      else { ctx.fillStyle = "#6b4a3a"; ctx.fillRect(-aw / 2, -ah / 2, aw, ah); }
      ctx.fillStyle = "#6b4430"; ctx.fillRect(-aw / 2 - 8, -ah / 2 - 26, aw + 16, 20); ctx.fillRect(-aw / 2 - 8, ah / 2 + 6, aw + 16, 20); ctx.restore();
      lettres(b.prefere.titre, 1400, b.prefere.titre.length > 18 ? 64 : 84, "800 TAILLEpx Inter, sans-serif", t, .6, false, "#4a2333");
      if (b.prefere.note) { const p = (t - 1.1) / .5; if (p > 0) { ctx.save(); ctx.translate(W / 2 + 270, 1160); ctx.rotate(-.12); const sc = 1 + (1 - ressort(p)) * .8; ctx.scale(sc, sc); ctx.globalAlpha = lim(p * 3);
        ctx.fillStyle = "#b8433a"; ctx.fillRect(-80, -80, 160, 160); ctx.strokeStyle = "#fff3e0"; ctx.lineWidth = 5; ctx.strokeRect(-68, -68, 136, 136);
        ctx.fillStyle = "#fff3e0"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "54px 'Press Start 2P', monospace"; ctx.fillText(fmtNote(Number(b.prefere.note)), 0, 6); ctx.restore(); } }
      if (b.prefere.chef_doeuvre) texte("Un chef-d'œuvre, rien de moins.", W / 2, 1480, "italic 500 46px Inter, sans-serif", "#4a2333", entre(t, 1.4)); } },
    ...(b.top3 && b.top3.length >= 3 ? [{ d: 3, tacs: [.75, 1, 1.25], f: (t) => { fond("#fbeed6", "#e7b082"); feuillesOr(t * .7); etiquette("Mon top 3", Y_TITRE, "#8a5a3b", entre(t, 0));
      [[1, -330, 260, ["#e7ecf4", "#aab6c8"]], [0, 0, 380, ["#f3d98c", "#c9a24a"]], [2, 330, 190, ["#ecc49b", "#b97a4a"]]].forEach(([k, dx, hb, [c1, c2]], ordre) => {
        const p = ressort((t - .2 - ordre * .25) / .9), x = W / 2 + dx, base = 1460, y0 = base - hb * lim(p);
        const g = ctx.createLinearGradient(0, y0, 0, base); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(x - 150, y0, 300, base - y0);
        // volume : dessus en perspective et flanc dans l'ombre
        ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(x - 150, y0); ctx.lineTo(x - 110, y0 - 44); ctx.lineTo(x + 190, y0 - 44); ctx.lineTo(x + 150, y0); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fill();
        ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(x + 150, y0); ctx.lineTo(x + 190, y0 - 44); ctx.lineTo(x + 190, base - 44); ctx.lineTo(x + 150, base); ctx.fill(); ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fillRect(x - 150, y0, 300, 6); if (k === 0) { ctx.save(); ctx.shadowColor = "rgba(227,192,106,.7)"; ctx.shadowBlur = 50; ctx.fillStyle = "rgba(255,240,200,.15)"; ctx.fillRect(x - 150, y0, 300, base - y0); ctx.restore(); }
        ctx.fillStyle = "#5a3a26"; ctx.font = "80px 'Press Start 2P', monospace"; ctx.textAlign = "center"; ctx.globalAlpha = lim(p); ctx.fillText(String(k + 1), x, y0 + Math.min(hb, base - y0) / 2 + 40); ctx.globalAlpha = 1;
        const pa = sortie((t - .7 - ordre * .25) / .6); if (pa > 0) rouleau(b.top3[k], x, y0 - 230 - (1 - pa) * 120, k === 0 ? 290 : 240, pa);
      }); } }] : []),
    ...(b.flops && b.flops.length ? [{ d: 2.6, f: (t) => { fond("#e6ecf4", "#b9c6d8");
      ctx.strokeStyle = "rgba(60,80,110,.45)"; ctx.lineWidth = 2.5; for (let k = 0; k < 70; k++) { const x = (k * 157) % (W + 200) - (t * 260) % 200, y = ((t * 1400 + k * 271) % (H + 200)) - 100; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 14, y + 70); ctx.stroke(); }
      etiquette(b.flops.length > 1 ? `Mes ${b.flops.length} flops` : "Mon flop", Y_TITRE, "#2b3a52", entre(t, 0));
      const fl = ctx.createRadialGradient(W / 2, 1220, 20, W / 2, 1220, 520); fl.addColorStop(0, "rgba(120,140,170,.45)"); fl.addColorStop(1, "rgba(120,140,170,0)"); ctx.fillStyle = fl; ctx.beginPath(); ctx.ellipse(W / 2, 1220, 520, 80, 0, 0, 7); ctx.fill();
      for (let k = 0; k < 4; k++) { const q = ((t * .7 + k * .25) % 1); ctx.strokeStyle = `rgba(255,255,255,${(.5 * (1 - q)).toFixed(2)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(W / 2 + [-260, 120, 300, -60][k], 1220 + [-10, 20, -15, 10][k], 20 + q * 120, (20 + q * 120) * .18, 0, 0, 7); ctx.stroke(); }
      b.flops.map((d, k) => ({ d, k })).sort((p, q) => (p.k === 1) - (q.k === 1)).forEach(({ d, k }) => { const p = ressort((t - .2 - k * .2) / .9), n = b.flops.length, x = W / 2 + (k - (n - 1) / 2) * 300, avant = n === 3 && k === 1, w = avant ? 300 : 250;
        ctx.save(); ctx.globalAlpha = .35 * lim(p); ctx.fillStyle = "rgba(40,55,80,.6)"; ctx.beginPath(); ctx.ellipse(x, 1200, w * .5, 26, 0, 0, 7); ctx.fill(); ctx.restore();
        ctx.save(); ctx.translate(x, (avant ? 930 : 880) - (1 - p) * 300); ctx.transform(1, [-.06, 0, .06][k] || 0, 0, 1, 0, 0); ctx.rotate([-.12, .04, -.05][k] * lim(p)); ctx.globalAlpha = lim(p * 2); rouleau(d, 0, 0, w, 1, .6); ctx.restore(); });
      texte("Pas pour moi cette fois… ☔", W / 2, 1360, "600 52px Inter, sans-serif", "#2b3a52", entre(t, 1)); } }] : []),
    { d: 2.8, f: (t) => { fond("#fdf1f1", "#f1c3cd"); petales(t * .6); if (!p0) return; etiquette("Mon duo préféré", Y_TITRE, "#b8433a", entre(t, 0));
      const aura = ctx.createRadialGradient(W / 2, 760, 20, W / 2, 760, 520); aura.addColorStop(0, `rgba(255,236,200,${(.7 + .2 * Math.sin(t * 3)).toFixed(2)})`); aura.addColorStop(1, "rgba(242,182,196,0)"); ctx.fillStyle = aura; ctx.fillRect(0, 300, W, 900);
      medaillon(W / 2 - 220, 760, 175, elle, "#f6d5dc", (t - .1) / .9); medaillon(W / 2 + 220, 760, 175, lui, "#cfe8e1", (t - .35) / .9);
      lettres(`${nomAffiche(p0.elle.nom)} & ${nomAffiche(p0.lui.nom)}`, 1100, 66, "800 TAILLEpx Inter, sans-serif", t, .6, false, "#4a2333");
      texte(`${p0.titre}${p0.note ? ` · ${fmtNote(Number(p0.note))}` : ""}`, W / 2, 1180, "500 46px Inter, sans-serif", "#6b4a5a", entre(t, 1.3)); } },
    // Depuis le tout premier drama : une scène par personne, son nom et ses affiches qui surgissent.
    ...persTj.map((x) => personneScene(x)),
    { d: 1.7, tacs: [.7], f: (t) => { fond("#121c38", "#2b3f6e"); etoiles(t + 9); lune(820, 420, 60, t + 3); envol(t + 4, 16, 9);
      lettres("À l'année prochaine", 900, 86, "800 TAILLEpx Inter, sans-serif", t, .05, true); texte(`${b.nb} dramas · ${b.episodes} épisodes`, W / 2, 1010, "600 50px Inter, sans-serif", "#dfe5f1", entre(t, .4)); cachet(W / 2, 1300, (t - .6) / .5); } },
  ];
  const total = scenes.reduce((s, x) => s + x.d, 0);
  const reperes = []; scenes.reduce((debut, sc) => { (sc.tacs || []).forEach((q) => reperes.push(debut + q)); return debut + sc.d; }, 0);
  const dessiner = (temps) => {
    let reste = temps, k = 0;
    while (k < scenes.length - 1 && reste > scenes[k].d) { reste -= scenes[k].d; k++; }
    // caméra : lente avancée et léger travelling sur chaque scène
    const camera = (c, sc, tt) => { const p = tt / sc.d, z = 1 + .05 * p; c.translate(W / 2 + Math.sin(tt * .7) * 10, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2); };
    ctx.save(); camera(ctx, scenes[k], reste); scenes[k].f(reste); ctx.restore();
    // premier plan flou qui défile plus vite que le décor : la profondeur
    if (k > 0 && k < scenes.length - 1) { ctx.save(); for (let j = 0; j < 6; j++) { const x = ((j * 389 + reste * (60 + j * 25)) % (W + 400)) - 200, y = (j * 617) % H, r = 70 + (j % 3) * 60;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${(.1 + (j % 2) * .06).toFixed(2)})`); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } ctx.restore(); }
    // fondu enchaîné : les 0,4 dernières secondes, la scène suivante apparaît par-dessus
    const fin = scenes[k].d - reste;
    if (fin < .4 && k < scenes.length - 1) {
      const principal = ctx; ctx = ctx2; ctx.save(); ctx.clearRect(0, 0, W, H); camera(ctx, scenes[k + 1], 0); scenes[k + 1].f(0); ctx.restore(); ctx = principal;
      ctx.save(); ctx.globalAlpha = sortie((.4 - fin) / .4); ctx.drawImage(c2, 0, 0); ctx.restore();
    }
    const v = ctx.createRadialGradient(W / 2, H * .45, W * .55, W / 2, H * .45, H * .75); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.28)"); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    signature(k === 0 || k === scenes.length - 1);
  };

  // ---------- encodage ----------
  const nbImages = Math.ceil((total + .3) * FPS);
  // 1. WebCodecs : chaque image a son horodatage exact, la vidéo est parfaite même si le téléphone est lent.
  if (webcodecs()) {
    const config = { codec: "avc1.640028", width: W, height: H, bitrate: 6_000_000, framerate: FPS };
    let ok = false;
    try { ok = (await VideoEncoder.isConfigSupported(config)).supported; } catch (e) { ok = false; }
    if (ok) {
      const { Muxer, ArrayBufferTarget } = await import('./vendor/mp4-muxer.mjs');
      // musique de gayageum synthétisée, encodée en AAC si le navigateur sait le faire
      // AAC en priorité (le plus compatible), Opus sinon
      let configAudio = null, codecMux = null, musique = null;
      try {
        if (typeof window.AudioEncoder === "function") {
          for (const [codec, mux] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) {
            const cfg = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 };
            if ((await AudioEncoder.isConfigSupported(cfg)).supported) { configAudio = cfg; codecMux = mux; break; }
          }
          if (configAudio) { const debuts = []; scenes.reduce((d, sc) => { debuts.push(d); return d + sc.d; }, 0); musique = await musiqueVideo(total + .3, reperes, debuts); }
        }
      } catch (e) { musique = null; }
      const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: W, height: H }, ...(musique ? { audio: { codec: codecMux, sampleRate: 48000, numberOfChannels: 2 } } : {}), fastStart: "in-memory", firstTimestampBehavior: "offset" });
      if (musique) {
        const aenc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => console.warn("audio", e) });
        aenc.configure(configAudio);
        const n = musique.length, g = musique.getChannelData(0), dr = musique.getChannelData(1), BLOC = 1024;
        for (let i = 0; i < n; i += BLOC) {
          const k = Math.min(BLOC, n - i), donnees = new Float32Array(k * 2);
          donnees.set(g.subarray(i, i + k), 0); donnees.set(dr.subarray(i, i + k), k);
          const ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / 48000), data: donnees });
          aenc.encode(ad); ad.close();
        }
        await aenc.flush(); aenc.close();
      }
      let erreur = null;
      const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { erreur = e; } });
      enc.configure(config);
      for (let i = 0; i < nbImages; i++) {
        dessiner(Math.min(i / FPS, total));
        const image = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
        enc.encode(image, { keyFrame: i % (FPS * 2) === 0 });
        image.close();
        if (erreur) throw erreur;
        surProgres(i / nbImages);
        while (enc.encodeQueueSize > 4) await new Promise((t) => setTimeout(t, 0));
        if (i % 6 === 0) await new Promise((t) => setTimeout(t, 0));
      }
      await enc.flush(); enc.close();
      muxer.finalize();
      return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), ext: "mp4" };
    }
  }
  // 2. Sinon, MediaRecorder (enregistrement en temps réel).
  const type = formatVideo();
  if (!type) throw new Error("format");
  dessiner(0);
  const flux = c.captureStream(FPS);
  const morceaux = [];
  const rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  rec.ondataavailable = (e) => { if (e.data && e.data.size) morceaux.push(e.data); };
  const fini = new Promise((ok) => { rec.onstop = ok; });
  rec.start(250);
  const debut = performance.now();
  await new Promise((ok) => {
    const pas = () => {
      const t = (performance.now() - debut) / 1000;
      dessiner(Math.min(t, total));
      surProgres(Math.min(1, t / total));
      if (t >= total + .3) ok(); else requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  });
  rec.stop();
  await fini;
  flux.getTracks().forEach((tr) => tr.stop());
  const mime = type.split(";")[0];
  return { blob: new Blob(morceaux, { type: mime }), ext: mime.includes("mp4") ? "mp4" : "webm" };
}

export async function partagerVideoRecap(b) {
  if (!videoPossible()) { showToast("Ton navigateur ne sait pas créer de vidéo — partage plutôt l'image."); return; }
  const fond = document.createElement("div");
  fond.className = "rv-video-attente";
  fond.style.cssText = "position:fixed;inset:0;z-index:900;display:flex;align-items:center;justify-content:center;background:rgba(10,16,34,.78);padding:16px;box-sizing:border-box";
  fond.innerHTML = `<div style="width:min(300px,100%);padding:22px;border-radius:16px;text-align:center;color:#f6ecd3;background:radial-gradient(120% 80% at 50% 0%,#2b3f6e,#121c38)"><p style="margin:0 0 14px;font-weight:700">🎬 Création de ta vidéo…</p><span style="display:block;height:8px;border-radius:4px;background:rgba(246,236,211,.15);overflow:hidden"><i style="display:block;width:0;height:100%;background:linear-gradient(90deg,#d9b866,#f0a840)"></i></span><small style="display:block;margin-top:10px;font-size:12px;color:#c9d3e6">Quelques secondes, garde l'appli ouverte.</small></div>`;
  document.body.appendChild(fond);
  let url = null;
  const fermer = () => { fond.remove(); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); };
  try {
    const { blob, ext } = await creerVideoRecap(b, (p) => { const i = fond.querySelector("i"); if (i) i.style.width = `${Math.round(p * 100)}%`; });
    const f = new File([blob], `mon-annee-kdrama-${b.annee}.${ext}`, { type: blob.type });
    url = URL.createObjectURL(blob);
    const peutPartager = !!(navigator.canShare && navigator.canShare({ files: [f] }));
    // Le partage doit partir d'un toucher : après l'encodage, on propose donc un bouton.
    fond.innerHTML = `<div style="width:min(320px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:20px;border-radius:16px;text-align:center;color:#f6ecd3;background:radial-gradient(120% 80% at 50% 0%,#2b3f6e,#121c38)"><p style="margin:0 0 12px;font-weight:700">Ta vidéo est prête ✨</p><video src="${url}" autoplay loop muted playsinline style="display:block;width:132px;height:235px;max-width:46%;object-fit:cover;margin:0 auto 12px;border-radius:10px;box-shadow:0 8px 20px rgba(0,0,0,.4)"></video>
      <div class="rv-video-actions" style="display:flex;flex-direction:column;gap:10px;margin-top:6px">
        ${peutPartager ? `<button class="primary-btn" data-v-partager="1">📤 Partager (Instagram, WhatsApp…)</button>` : ""}
        <button class="${peutPartager ? "ghost-btn" : "primary-btn"}" data-v-enregistrer="1">📥 Enregistrer la vidéo</button>
        <button class="text-btn" data-v-fermer="1" style="color:#c9d3e6">Fermer</button>
      </div>
      <small style="display:block;margin-top:10px;font-size:12px;color:#c9d3e6">Sur Instagram : ouvre ta story puis choisis la vidéo dans ta galerie si elle n'apparaît pas directement.</small></div>`;
    fond.addEventListener("click", async (e) => {
      if (e.target.closest("[data-v-fermer]") || e.target === fond) { fermer(); return; }
      if (e.target.closest("[data-v-enregistrer]")) {
        const a = document.createElement("a"); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
        showToast("Vidéo enregistrée 📥 — ajoute-la à ta story Instagram");
        return;
      }
      if (e.target.closest("[data-v-partager]")) {
        try { await navigator.share({ files: [f] }); fermer(); }
        catch (err) { if (err && err.name !== "AbortError") showToast("Le partage n'a pas marché : enregistre la vidéo puis publie-la depuis ta galerie."); }
      }
    });
  } catch (e) {
    console.error(e); fermer();
    showToast("Impossible de créer la vidéo.");
  }
}
