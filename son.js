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

// ---------- ambiance pendant le récap : quelques notes éparses ----------
let minuteur = null;
export function demarrerAmbiance() {
  if (!sonActif() || minuteur) return;
  const ac = audio(); if (!ac) return;
  const out = ac.createGain(); out.gain.value = .5; const rv = reverb(ac); const sec = ac.createGain(); sec.gain.value = .35;
  out.connect(ac.destination); out.connect(rv); rv.connect(sec); sec.connect(ac.destination);
  let pas = 0;
  const motif = [4, 6, 7, 6, 4, 3, 2, 3];
  const jouer = () => {
    if (!sonActif()) { arreterAmbiance(); return; }
    const t = ac.currentTime + .05;
    jouerCorde(ac, out, GAMME[motif[pas % motif.length]], t, .18, Math.sin(pas) * .5);
    if (pas % 4 === 0) jouerCorde(ac, out, GAMME[0], t, .12, 0);
    pas++;
  };
  jouer(); minuteur = setInterval(jouer, 1300);
}
export function arreterAmbiance() { if (minuteur) { clearInterval(minuteur); minuteur = null; } }

// ---------- musique de la vidéo (rendue hors temps réel) ----------
export async function musiqueVideo(duree, reperes = []) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) return null;
  const sr = 48000, ac = new OAC(2, Math.ceil(sr * duree), sr);
  const maitre = ac.createGain(); maitre.gain.value = .9;
  const comp = ac.createDynamicsCompressor(); maitre.connect(comp); comp.connect(ac.destination);
  const rv = reverb(ac), sec = ac.createGain(); sec.gain.value = .4; rv.connect(sec); sec.connect(maitre);
  const cordes = ac.createGain(); cordes.gain.value = .55; cordes.connect(maitre); cordes.connect(rv);
  // nappe douce (bourdon de ré et la), qui monte puis s'éteint
  [GAMME[0] / 2, GAMME[3] / 2, GAMME[0]].forEach((f, k) => {
    const o = ac.createOscillator(); o.type = k === 2 ? "triangle" : "sine"; o.frequency.value = f;
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700;
    const g = ac.createGain(); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(k === 2 ? .025 : .06, 2.5); g.gain.setValueAtTime(k === 2 ? .025 : .06, duree - 2.5); g.gain.linearRampToValueAtTime(0, duree);
    o.connect(lp); lp.connect(g); g.connect(maitre); g.connect(rv); o.start(0); o.stop(duree);
  });
  // mélodie de gayageum : phrases pentatoniques, tempo lent
  const phrases = [[4, 5, 7, 5, 4, 2], [3, 4, 6, 7, 6, 4], [7, 8, 7, 5, 4, 5], [4, 3, 2, 3, 4, 7]];
  const temps = .48; let t = .4, k = 0;
  while (t < duree - 1.5) {
    const ph = phrases[k % phrases.length];
    ph.forEach((n, i) => { if (t + i * temps < duree - 1.2) jouerCorde(ac, cordes, GAMME[n], t + i * temps + (i % 2 ? .03 : 0), i === 0 ? .5 : .36, Math.sin(k + i) * .4); });
    jouerCorde(ac, cordes, GAMME[0], t, .3, -.2);
    t += ph.length * temps + temps; k++;
  }
  // accord final
  [0, 2, 4, 7].forEach((n, i) => jouerCorde(ac, cordes, GAMME[n], duree - 1.6 + i * .08, .4, (i - 1.5) * .3));
  // petits « tac » sur les temps forts (tampon, volets…)
  reperes.forEach((q) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(130, q); o.frequency.exponentialRampToValueAtTime(50, q + .18);
    g.gain.setValueAtTime(.5, q); g.gain.exponentialRampToValueAtTime(.001, q + .22); o.connect(g); g.connect(maitre); o.start(q); o.stop(q + .25);
  });
  return ac.startRendering();
}
