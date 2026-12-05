// Vraie scène 3D (WebGL / Three.js) pour l'intro et la fin du récap :
// des lanternes éclairées de l'intérieur s'élèvent au-dessus d'un lac de nuit, avec halo (bloom),
// reflets sur l'eau, montagnes dans la brume et caméra qui monte doucement.
// Une seule scène est gardée en vie et déplacée d'un écran à l'autre ; si WebGL manque, le décor CSS reste.
import * as THREE from './vendor/three/three.module.min.js';
import { EffectComposer } from './vendor/three/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/three/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/three/postprocessing/OutputPass.js';

let moteur = null;

function creerMoteur() {
  const canvas = document.createElement("canvas");
  canvas.className = "rv-3d-canvas";
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
  catch (e) { return null; }
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x16224a, 0.018);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 400);
  camera.position.set(0, 2.2, 14);

  // ciel en dégradé + étoiles
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { haut: { value: new THREE.Color(0x0b1430) }, bas: { value: new THREE.Color(0x2d4174) } },
    vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "uniform vec3 haut; uniform vec3 bas; varying vec3 p; void main(){ float h = smoothstep(-0.05, 0.6, p.y); gl_FragColor = vec4(mix(bas, haut, h), 1.); }",
  }));
  scene.add(ciel);
  const etoilesG = new THREE.BufferGeometry(), pos = [];
  for (let i = 0; i < 700; i++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * 0.9 + 0.12; pos.push(Math.cos(th) * Math.cos(ph) * 180, Math.sin(ph) * 180, Math.sin(th) * Math.cos(ph) * 180); }
  etoilesG.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const etoiles = new THREE.Points(etoilesG, new THREE.PointsMaterial({ color: 0xf6ecd3, size: 0.9, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.85 }));
  scene.add(etoiles);
  // lune
  const lune = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshBasicMaterial({ color: 0xfff4dc, fog: false }));
  lune.position.set(34, 40, -120); scene.add(lune);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false,
    vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying vec2 u; void main(){ float d = distance(u, vec2(.5)); gl_FragColor = vec4(1., .95, .85, smoothstep(.5, 0., d) * .35); }" }));
  halo.position.copy(lune.position).add(new THREE.Vector3(0, 0, -1)); scene.add(halo);

  // montagnes en couches dans la brume
  const montagne = (largeur, hauteur, pics, couleur, z, x0 = 0) => {
    const s = new THREE.Shape(); s.moveTo(-largeur / 2, 0);
    for (let i = 0; i <= pics; i++) { const x = -largeur / 2 + (i / pics) * largeur; const y = hauteur * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + z))) * (i % 2 ? 0.7 : 1); s.lineTo(x, y); }
    s.lineTo(largeur / 2, 0); s.lineTo(-largeur / 2, 0);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: couleur }));
    m.position.set(x0, -0.2, z); scene.add(m);
  };
  montagne(260, 26, 9, 0x2b3d6c, -110); montagne(200, 17, 11, 0x22335d, -70, 20); montagne(150, 10, 13, 0x1a2849, -40, -10);

  // lac : surface sombre et brillante qui reflète les lanternes
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), new THREE.MeshStandardMaterial({ color: 0x101c3c, roughness: 0.22, metalness: 0.9 }));
  eau.rotation.x = -Math.PI / 2; eau.position.y = -0.2; scene.add(eau);
  scene.add(new THREE.AmbientLight(0x6f84c0, 0.35));
  const lumLune = new THREE.DirectionalLight(0xdfe6ff, 0.5); lumLune.position.set(30, 40, -60); scene.add(lumLune);

  // lanterne : corps galbé (tour), côtes, chapeaux laqués, pompon
  const profil = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; profil.push(new THREE.Vector2(0.18 + 0.42 * Math.sin(Math.PI * t) ** 0.8, t * 1.25)); }
  const geoCorps = new THREE.LatheGeometry(profil, 24);
  const matCorps = new THREE.MeshStandardMaterial({ color: 0xffc078, emissive: 0xff9233, emissiveIntensity: 1.45, roughness: 0.6, transparent: true, opacity: 0.97 });
  const matCote = new THREE.MeshBasicMaterial({ color: 0x8a3a1e });
  const geoCap = new THREE.CylinderGeometry(0.22, 0.26, 0.1, 20), matCap = new THREE.MeshStandardMaterial({ color: 0x4a1f18, roughness: 0.5 });
  const geoPompon = new THREE.ConeGeometry(0.05, 0.32, 8), matPompon = new THREE.MeshBasicMaterial({ color: 0xb8433a });
  const lanterne = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geoCorps, matCorps));
    for (let k = 0; k < 8; k++) {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.008, 4, 32, Math.PI), matCote);
      c.scale.set(1, 1.05, 1); c.position.y = 0.62; c.rotation.set(0, (k / 8) * Math.PI * 2, Math.PI / 2); g.add(c);
    }
    const h = new THREE.Mesh(geoCap, matCap); h.position.y = 1.28; g.add(h);
    const b = new THREE.Mesh(geoCap, matCap); b.position.y = -0.03; g.add(b);
    const p = new THREE.Mesh(geoPompon, matPompon); p.position.y = -0.3; p.rotation.x = Math.PI; g.add(p);
    return g;
  };
  const lanternes = [];
  const replacer = (l, init) => {
    const loin = Math.random();
    l.userData = { v: 0.35 + Math.random() * 0.5, phase: Math.random() * 6.28, rot: (Math.random() - 0.5) * 0.4 };
    l.position.set((Math.random() - 0.5) * (18 + loin * 50), init ? Math.random() * 22 - 2 : -3 - Math.random() * 4, 6 - loin * 70);
    const e = 0.55 + Math.random() * 0.5; l.scale.setScalar(e);
  };
  for (let i = 0; i < 46; i++) { const l = lanterne(); replacer(l, true); scene.add(l); lanternes.push(l); }
  // la lanterne principale, proche
  const heros = lanterne(); heros.scale.setScalar(.9); heros.position.set(1.4, -0.6, 3); heros.userData = { v: 0.22, phase: 0, rot: 0.25, heros: true }; scene.add(heros); lanternes.push(heros);
  // quelques lumières réelles qui suivent les lanternes proches (reflets dorés sur l'eau)
  const lumieres = Array.from({ length: 4 }, () => { const pl = new THREE.PointLight(0xffa64d, 4, 12, 2); scene.add(pl); return pl; });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.9, 0.5, 0.42);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const horloge = new THREE.Clock();
  let mode = "intro", actif = false, dernierTaille = "";
  const boucle = () => {
    if (!actif) return;
    requestAnimationFrame(boucle);
    if (!canvas.isConnected || document.hidden) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (`${w}x${h}` !== dernierTaille && w && h) { dernierTaille = `${w}x${h}`; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    const dt = Math.min(0.05, horloge.getDelta()), t = horloge.elapsedTime;
    lanternes.forEach((l) => {
      const u = l.userData;
      l.position.y += u.v * dt * (mode === "fin" ? 1.25 : 1);
      l.position.x += Math.sin(t * 0.4 + u.phase) * dt * 0.15;
      l.rotation.y += u.rot * dt; l.rotation.z = Math.sin(t * 0.8 + u.phase) * 0.05;
      if (u.heros) { if (l.position.y > 7) l.position.y = -1.5; } else if (l.position.y > 26) replacer(l, false);
    });
    // les lumières suivent les quatre lanternes les plus proches de la caméra
    lanternes.slice().sort((a, b) => b.position.z - a.position.z).slice(0, 4).forEach((l, k) => { lumieres[k].position.copy(l.position).add(new THREE.Vector3(0, 0.6 * l.scale.y, 0)); });
    camera.position.y = 2.2 + Math.sin(t * 0.08) * 0.6 + (mode === "fin" ? 1.5 : 0);
    camera.position.x = Math.sin(t * 0.05) * 1.2;
    camera.lookAt(0, mode === "fin" ? 6 : 4, -20);
    composer.render();
  };
  return {
    canvas,
    afficher(conteneur, m) {
      mode = m;
      if (canvas.parentNode !== conteneur) conteneur.appendChild(canvas);
      if (!actif) { actif = true; horloge.getDelta(); boucle(); }
    },
    arreter() { actif = false; },
  };
}

// Appelé après chaque rendu du récap.
export function monterScene3d() {
  const hote = document.querySelector("[data-recap-3d]");
  if (!hote) { if (moteur) moteur.arreter(); return; }
  if (moteur === null) moteur = creerMoteur() || false;
  if (!moteur) return;
  moteur.afficher(hote, hote.dataset.recap3d);
  hote.closest(".bilan-ecran")?.classList.add("rv-3d-actif");
}
