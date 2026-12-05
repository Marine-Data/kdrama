// Transition « goutte d'encre » : une tache de lavis s'étale depuis le doigt, couvre l'écran
// de la couleur du suivant, l'écran change dessous, puis l'encre se dilue et s'efface.
let enCours = false;

function bruitage(n, graine) {
  let x = graine * 9301 + 49297;
  const a = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  return Array.from({ length: n }, () => ({ f: 2 + Math.floor(a() * 9), amp: .03 + a() * .09, ph: a() * 6.28, v: .5 + a() * 1.5 }));
}

function tache(ctx, cx, cy, R, harmos, t, couleur, alpha) {
  ctx.beginPath();
  for (let i = 0; i <= 96; i++) {
    const th = (i / 96) * Math.PI * 2;
    let r = 1; harmos.forEach((h) => { r += h.amp * Math.sin(h.f * th + h.ph + t * h.v); });
    const x = cx + Math.cos(th) * R * r, y = cy + Math.sin(th) * R * r;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.globalAlpha = alpha; ctx.fillStyle = couleur; ctx.fill();
}

export function transitionEncre(couleurs, changer, depart = null) {
  const reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (enCours || reduit) { changer(); return; }
  enCours = true;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight;
  const c = document.createElement("canvas");
  c.width = W * dpr; c.height = H * dpr;
  c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:950;pointer-events:none";
  document.body.appendChild(c);
  const ctx = c.getContext("2d"); ctx.scale(dpr, dpr);
  const cx = depart ? depart.x : W * .72, cy = depart ? depart.y : H * .5;
  const Rmax = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.25;
  const h1 = bruitage(7, Math.random() * 1000), h2 = bruitage(9, Math.random() * 1000), h3 = bruitage(5, Math.random() * 1000);
  const gouttes = Array.from({ length: 9 }, () => ({ a: Math.random() * 6.28, d: .5 + Math.random() * .5, r: 3 + Math.random() * 9 }));
  const [fond, encre] = couleurs;
  const T_COUVRE = 460, T_DILUE = 520, debut = performance.now();
  let change = false;
  const pas = (maintenant) => {
    const t = Math.max(0, maintenant - debut);
    ctx.clearRect(0, 0, W, H);
    if (t < T_COUVRE) {
      const p = t / T_COUVRE, e = 1 - Math.pow(1 - p, 3), R = Rmax * e, s = t / 1000;
      // auréoles de lavis, de la plus diluée à la plus chargée
      ctx.save(); ctx.shadowColor = encre; ctx.shadowBlur = 24;
      tache(ctx, cx, cy, R * 1.08, h3, s, encre, .18);
      tache(ctx, cx, cy, R, h1, s, fond, .96);
      ctx.restore();
      tache(ctx, cx, cy, R * .55, h2, s, encre, .12 * (1 - p));
      gouttes.forEach((g) => { const dd = R * (1.05 + g.d * .25); ctx.globalAlpha = .7 * (1 - p); ctx.fillStyle = encre; ctx.beginPath(); ctx.arc(cx + Math.cos(g.a) * dd, cy + Math.sin(g.a) * dd, Math.max(.1, g.r * e), 0, 7); ctx.fill(); });
      ctx.globalAlpha = 1;
    } else {
      if (!change) { change = true; changer(); }
      const p = Math.min(1, (t - T_COUVRE) / T_DILUE), s = t / 1000;
      // l'encre se dilue : elle s'éclaircit et se rétracte en laissant des marbrures
      ctx.save(); ctx.shadowColor = encre; ctx.shadowBlur = 30 * (1 - p);
      tache(ctx, cx, cy, Rmax * (1 - .25 * p), h1, s, fond, (1 - p) * .96);
      ctx.restore();
      tache(ctx, cx + 40 * p, cy - 30 * p, Rmax * .35 * (1 - p), h2, s, encre, .1 * (1 - p));
      ctx.globalAlpha = 1;
      if (p >= 1) { c.remove(); enCours = false; return; }
    }
    requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
