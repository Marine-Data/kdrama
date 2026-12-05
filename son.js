// Sons du récap, entièrement synthétisés (aucun fichier, aucun droit d'auteur) :
//  - un gayageum (cordes pincées, algorithme de Karplus-Strong) sur une gamme pentatonique coréenne ;
//  - des effets : tampon, volet, souffle des lanternes, page qui tourne ;
//  - une musique pour la vidéo, rendue hors temps réel.
const CLE = "kdrama_recap_son";
export const sonActif = () => { try { return localStorage.getItem(CLE) !== "non"; } catch (e) { return true; } };
export const basculerSon = () => { const v = !sonActif(); try { localStorage.setItem(CLE, v ? "oui" : "non"); } catch (e) { /* rien */ } if (!v) arreterAmbiance(); return v; };

let ctx = null;
function audio() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// gamme pentatonique (mode « pyeongjo ») : ré mi sol la do
const GAMME = [146.83, 164.81, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];

// corde pincée : Karplus-Strong calculé dans un tampon
const cachePince = new Map();
function corde(ac, freq, duree = 2.6, eclat = .5) {
  const cle = `${ac.sampleRate}-${freq.toFixed(2)}-${duree}-${eclat}`;
  if (cachePince.has(cle)) return cachePince.get(cle);
  const sr = ac.sampleRate, n = Math.floor(sr * duree), periode = Math.max(2, Math.round(sr / freq));
  const buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0), ligne = new Float32Array(periode);
  for (let i = 0; i < periode; i++) ligne[i] = (Math.random() * 2 - 1) * (1 - eclat * (i / periode));
  let p = 0, prec = 0;
  for (let i = 0; i < n; i++) {
    const v = ligne[p], suiv = ligne[(p + 1) % periode];
    // amortissement doux, et un léger vibrato de corde de soie
    ligne[p] = (v + suiv) * .4985;
    d[i] = v * .9 + prec * .1; prec = v; p = (p + 1) % periode;
  }
  // attaque du plectre
  for (let i = 0; i < Math.min(n, 220); i++) d[i] *= i / 220;
  cachePince.set(cle, buf);
  return buf;
}
function jouerCorde(ac, sortie, freq, quand, vol = .35, pan = 0) {
  const s = ac.createBufferSource(); s.buffer = corde(ac, freq);
  const g = ac.createGain(); g.gain.value = vol;
  const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 3600;
  const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
  s.connect(f); f.connect(g);
  if (pn) { pn.pan.value = pan; g.connect(pn); pn.connect(sortie); } else g.connect(sortie);
  // « nonghyeon » : la note glisse légèrement, comme quand on appuie sur la corde
  s.playbackRate.setValueAtTime(1, quand); s.playbackRate.linearRampToValueAtTime(1.012, quand + .35); s.playbackRate.linearRampToValueAtTime(1, quand + .9);
  s.start(quand);
}
function bruit(ac, duree) {
  const b = ac.createBuffer(1, Math.floor(ac.sampleRate * duree), ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function reverb(ac) {
  const n = Math.floor(ac.sampleRate * 2.4), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
  const cv = ac.createConvolver(); cv.buffer = b; return cv;
}

// ---------- effets ----------
function sortieEffets(ac) {
  const g = ac.createGain(); g.gain.value = .8; g.connect(ac.destination); return g;
}
export function effet(nom) {
  if (!sonActif()) return;
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime + .01, out = sortieEffets(ac);
  if (nom === "tampon") {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + .18);
    g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g); g.connect(out); o.start(t); o.stop(t + .3);
    const s = ac.createBufferSource(); s.buffer = bruit(ac, .06); const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800; const g2 = ac.createGain(); g2.gain.value = .35; s.connect(f); f.connect(g2); g2.connect(out); s.start(t);
  } else if (nom === "volet") {
    const s = ac.createBufferSource(); s.buffer = bruit(ac, .05); const f = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 2500; const g = ac.createGain(); g.gain.setValueAtTime(.4, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); s.connect(f); f.connect(g); g.connect(out); s.start(t);
  } else if (nom === "souffle" || nom === "page") {
    const d = nom === "page" ? .45 : 1.4;
    const s = ac.createBufferSource(); s.buffer = bruit(ac, d); const f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = .8;
    f.frequency.setValueAtTime(nom === "page" ? 900 : 400, t); f.frequency.linearRampToValueAtTime(nom === "page" ? 2600 : 1200, t + d * .6);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(nom === "page" ? .16 : .12, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(f); f.connect(g); g.connect(out); s.start(t);
  } else if (nom === "note") {
    jouerCorde(ac, out, GAMME[5 + Math.floor(Math.random() * 4)], t, .25, (Math.random() - .5) * .6);
  } else if (nom === "accord") {
    [0, 2, 4].forEach((k, i) => jouerCorde(ac, out, GAMME[3 + k], t + i * .09, .22, (i - 1) * .4));
  }
}

// ---------- instruments de la « fusion gugak » (OST de k-drama moderne) ----------
// Tous fonctionnent aussi bien en temps réel qu'hors temps réel : (contexte, sortie, instant, …).
const BPM = 104, NOIRE = 60 / BPM, DOUBLE = NOIRE / 4;
const RE = 73.42; // ré grave
// grille d'accords (ré mineur pentatonique) : Rém, Sib, Fa, Do — une mesure chacun
const ACCORDS = [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 15], [-2, 2, 5, 10]];
const demi = (n) => Math.pow(2, n / 12);

function kick(ac, out, t, v = 1) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine";
  o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
  g.gain.setValueAtTime(.95 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .32);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + .35);
}
const cacheBruit = new WeakMap();
function bruitCtx(ac) { if (!cacheBruit.has(ac)) cacheBruit.set(ac, bruit(ac, 1)); return cacheBruit.get(ac); }
// « deok » du janggu : peau claquée (bruit filtré + tonalité)
function janggu(ac, out, t, v = 1) {
  const s = ac.createBufferSource(); s.buffer = bruitCtx(ac); const f = ac.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2100; f.Q.value = .9;
  const g = ac.createGain(); g.gain.setValueAtTime(.55 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5, .2);
  const o = ac.createOscillator(), g2 = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(190, t + .08);
  g2.gain.setValueAtTime(.32 * v, t); g2.gain.exponentialRampToValueAtTime(.001, t + .12); o.connect(g2); g2.connect(out); o.start(t); o.stop(t + .14);
}
function shaker(ac, out, t, v = 1) {
  const s = ac.createBufferSource(); s.buffer = bruitCtx(ac); const f = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7000;
  const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13 * v, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + .06);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5, .08);
}
function basse(ac, out, t, freq, d, v = 1) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
  o.type = "sawtooth"; o2.type = "sine"; o.frequency.value = freq; o2.frequency.value = freq / 2;
  lp.type = "lowpass"; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(220, t + d); lp.Q.value = 4;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.32 * v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + d + .02); o2.stop(t + d + .02);
}
// nappe d'accord qui « respire » avec la grosse caisse (effet sidechain)
function nappe(ac, out, t, d, notes, v = 1, pompe = true) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500; lp.connect(g); g.connect(out);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05 * v, t + .08);
  if (pompe) for (let k = 0; k < Math.round(d / NOIRE); k++) { const q = t + k * NOIRE; g.gain.setValueAtTime(.012 * v, q + .01); g.gain.linearRampToValueAtTime(.05 * v, q + NOIRE * .7); }
  g.gain.linearRampToValueAtTime(.0001, t + d);
  notes.forEach((n) => [-6, 6].forEach((det) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = RE * 4 * demi(n); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + d + .05); }));
}
// montée (bruit filtré qui s'ouvre) avant un temps fort
function montee(ac, out, t, d) {
  const s = ac.createBufferSource(); s.buffer = bruit(ac, d); const f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
  f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + d);
  const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + d * .95); g.gain.linearRampToValueAtTime(0, t + d);
  s.connect(f); f.connect(g); g.connect(out); s.start(t);
}
// impact : grosse caisse profonde + cymbale douce
function impact(ac, out, t, v = 1) {
  kick(ac, out, t, 1.1 * v);
  const s = ac.createBufferSource(); s.buffer = bruitCtx(ac); const f = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 4500;
  const g = ac.createGain(); g.gain.setValueAtTime(.2 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.2);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, 0, 1);
}
// une mesure complète de groove, à partir de l'instant t ; « niveau » : 0 calme, 1 léger, 2 plein
const RIFFS = [[7, null, 9, 7, null, 5, 7, null, 10, null, 9, 7, 5, null, 4, 5], [4, null, 5, 7, null, 7, 9, null, 7, 5, null, 4, 5, null, 7, null]];
function mesure(ac, bus, t, k, niveau) {
  const acc = ACCORDS[k % 4], racine = acc[0];
  if (niveau >= 1) {
    nappe(ac, bus.nappe, t, NOIRE * 4, acc.slice(1), niveau === 2 ? 1 : .7, niveau === 2);
    for (let i = 0; i < 16; i++) { const q = t + i * DOUBLE + (i % 2 ? DOUBLE * .12 : 0); shaker(ac, bus.batterie, q, i % 4 === 0 ? 1 : .6); }
    janggu(ac, bus.batterie, t + NOIRE, niveau === 2 ? 1 : .6); janggu(ac, bus.batterie, t + NOIRE * 3, niveau === 2 ? 1 : .6);
  }
  if (niveau === 2) {
    [0, 2.5, 2].forEach((b) => kick(ac, bus.batterie, t + b * NOIRE, b === 2 ? .8 : 1)); kick(ac, bus.batterie, t + 3.5 * NOIRE, .7);
    janggu(ac, bus.batterie, t + NOIRE * 3.75, .45);
    [0, .75, 1.5, 2, 2.75, 3.5].forEach((b, i) => basse(ac, bus.basse, t + b * NOIRE, RE * demi(racine + (i === 4 ? 12 : 0)), NOIRE * .6));
  }
  // gayageum : riff syncopé en doubles croches
  const riff = RIFFS[k % 2];
  riff.forEach((n, i) => { if (n === null) return; if (niveau < 2 && i % 2) return; jouerCorde(ac, bus.cordes, GAMME[n % GAMME.length] * (n >= GAMME.length ? 2 : 1), t + i * DOUBLE, i % 4 === 0 ? .42 : .3, Math.sin(i) * .5); });
  jouerCorde(ac, bus.cordes, GAMME[0] * demi(racine), t, .32, -.2);
}
function bus(ac, dest, volume = 1) {
  const maitre = ac.createGain(); maitre.gain.value = .7 * volume;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; maitre.connect(comp);
  // limiteur final : pas de saturation sur les impacts
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .1;
  comp.connect(lim); lim.connect(dest);
  const rv = reverb(ac), sec = ac.createGain(); sec.gain.value = .28; rv.connect(sec); sec.connect(maitre);
  const mk = (v, r = 0) => { const g = ac.createGain(); g.gain.value = v; g.connect(maitre); if (r) { const s2 = ac.createGain(); s2.gain.value = r; g.connect(s2); s2.connect(rv); } return g; };
  return { maitre, batterie: mk(.8, .1), basse: mk(.75), nappe: mk(.7, .5), cordes: mk(.6, .6), fx: mk(.9, .3) };
}

// ---------- ambiance pendant le récap : le même groove, plus discret, joué en direct ----------
let minuteur = null, ambiance = null;
export function demarrerAmbiance() {
  if (!sonActif() || minuteur) return;
  const ac = audio(); if (!ac) return;
  ambiance = bus(ac, ac.destination, .55);
  let k = 0, prochaine = ac.currentTime + .1;
  const planifier = () => {
    if (!sonActif()) { arreterAmbiance(); return; }
    while (prochaine < ac.currentTime + .6) { mesure(ac, ambiance, prochaine, k, k < 2 ? 1 : 2); prochaine += NOIRE * 4; k++; }
  };
  planifier(); minuteur = setInterval(planifier, 200);
}
export function arreterAmbiance() {
  if (minuteur) { clearInterval(minuteur); minuteur = null; }
  if (ambiance && ctx) { const g = ambiance.maitre.gain; g.setTargetAtTime(0, ctx.currentTime, .15); ambiance = null; }
}

// ---------- musique de la vidéo (rendue hors temps réel, calée sur les scènes) ----------
export async function musiqueVideo(duree, reperes = [], scenes = []) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) return null;
  const sr = 48000, ac = new OAC(2, Math.ceil(sr * duree), sr);
  const b = bus(ac, ac.destination);
  const drop = scenes[1] || 2.8; // le beat part avec la 2e scène
  // intro : nappe + gayageum seul, puis montée vers le drop
  nappe(ac, b.nappe, 0, drop, ACCORDS[0].slice(1), .8, false);
  for (let i = 0; i < 8; i++) if (i * NOIRE * .5 < drop - .3) jouerCorde(ac, b.cordes, GAMME[[4, 5, 7, 9, 7, 5, 4, 7][i]], .3 + i * NOIRE * .5, .35, Math.sin(i) * .5);
  montee(ac, b.fx, Math.max(0, drop - 1.4), 1.4);
  // groove plein jusqu'au dernier passage, avec une montée et un impact à chaque changement de scène
  const fin = duree - 1.9;
  let t = drop, k = 0;
  while (t < fin - .05) { mesure(ac, b, t, k, 2); t += NOIRE * 4; k++; }
  scenes.slice(1).forEach((q) => { impact(ac, b.fx, q, q === drop ? 1.2 : .7); if (q > drop + 1) montee(ac, b.fx, q - .7, .7); });
  // fin : on coupe le beat, accord final et grand impact
  montee(ac, b.fx, fin - .9, .9);
  impact(ac, b.fx, fin, 1.2);
  nappe(ac, b.nappe, fin, duree - fin, [3, 7, 10, 14], 1, false);
  [0, 2, 4, 7, 9].forEach((n, i) => jouerCorde(ac, b.cordes, GAMME[n], fin + i * .07, .45, (i - 2) * .3));
  // « tac » de tampon
  reperes.forEach((q) => janggu(ac, b.batterie, q, 1.2));
  return ac.startRendering();
}
