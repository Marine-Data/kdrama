// Ambiances inspirées de My Dearest, posées sur le fond et la typo de l'appli (maquette validée) :
// montagnes à l'encre (Jeux), saisons (Tendances), nuit aux lanternes (podium), cachet de la lettre (récap).
// Elles s'ajoutent aux écrans existants : rien n'est retiré.
import { esc } from './main.js';

// ---------- Jeux : montagnes à l'encre dans la brume ----------
export function montagnesHtml(salut) {
  return `<div class="amb-montagnes">
    <svg viewBox="0 0 352 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle class="amb-m-halo" cx="290" cy="38" r="30" fill="#f6ecd3" opacity="0"/>
      <circle class="amb-m-astre" cx="290" cy="38" r="15" fill="#e3b94f" opacity=".8"/>
      <g class="amb-m-etoiles" opacity="0" fill="#f6ecd3"><circle cx="40" cy="22" r="1"/><circle cx="96" cy="40" r=".8"/><circle cx="150" cy="16" r="1.1"/><circle cx="238" cy="52" r=".8"/><circle cx="330" cy="70" r="1"/><circle cx="20" cy="56" r=".7"/></g>
      <path class="amb-m-1" d="M0 90 C40 62 70 48 100 72 C130 36 160 26 200 62 C230 46 260 34 300 68 C320 56 340 60 352 66 L352 150 L0 150 Z" fill="#c9d0d4"/>
      <path class="amb-m-2" d="M0 112 C50 86 90 80 130 106 C170 76 210 72 250 104 C290 88 330 90 352 104 L352 150 L0 150 Z" fill="#8d9aa3" opacity=".85"/>
      <g class="amb-brume"><rect class="amb-m-brume" x="-20" y="106" width="400" height="20" rx="10" fill="#f4f6f6" opacity=".75"/></g>
      <path class="amb-m-3" d="M0 134 C60 116 110 120 160 130 C220 112 280 116 352 128 L352 150 L0 150 Z" fill="#3d4a57"/>
      <g class="amb-m-lanternes" opacity="0"><path d="M60 96 h8 l2 10 h-12 z M250 88 h7 l2 9 h-11 z" fill="#f0a840"/><circle cx="64" cy="101" r="9" fill="#f6c45c" opacity=".25"/><circle cx="254" cy="93" r="8" fill="#f6c45c" opacity=".25"/></g>
      <path class="amb-m-oiseaux" d="M200 30 l7 -3 l7 3 M226 22 l6 -3 l6 3" stroke="#3d4a57" stroke-width="1.4" fill="none"/>
    </svg>
    <img class="amb-nuit-img" src="images/nuit-montagnes.svg" alt="" aria-hidden="true">
    ${salut ? `<p class="amb-montagnes-salut">${esc(salut)}</p>` : ""}
  </div>`;
}

// ---------- Tendances : les quatre saisons ----------
const MOTIFS = {
  printemps: `<path d="M150 10 C110 30 90 60 60 70 M110 32 C108 50 116 62 124 70 M88 58 C80 76 82 92 90 104" stroke="#6b4a3a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <g fill="#f2a6b3"><circle cx="60" cy="70" r="7"/><circle cx="124" cy="70" r="6"/><circle cx="90" cy="104" r="6.5"/><circle cx="108" cy="34" r="5"/><circle cx="138" cy="18" r="6"/></g>
    <g fill="#fff6f5"><circle cx="60" cy="70" r="2.2"/><circle cx="124" cy="70" r="2"/><circle cx="90" cy="104" r="2"/></g>`,
  ete: `<g stroke="#6fb8b0" stroke-width="1.6" stroke-linecap="round"><path d="M30 8 l-6 18"/><path d="M60 20 l-6 18"/><path d="M92 4 l-6 18"/><path d="M122 26 l-6 18"/><path d="M44 56 l-6 18"/><path d="M78 48 l-6 18"/><path d="M110 70 l-6 18"/><path d="M140 52 l-6 18"/><path d="M66 92 l-6 18"/><path d="M100 104 l-6 18"/></g>
    <ellipse cx="96" cy="126" rx="22" ry="4" fill="none" stroke="#6fb8b0" stroke-width="1"/>`,
  automne: `<g class="amb-feuille"><path d="M100 20 l6 10 l10 -2 l-5 9 l8 6 l-11 2 l1 11 l-9 -7 l-9 7 l1 -11 l-11 -2 l8 -6 l-5 -9 l10 2 z" fill="#c4512e"/></g>
    <path d="M50 70 c10 -14 26 -14 30 0 c-10 4 -20 4 -30 0 z M65 70 l0 10" fill="#e0a43a" stroke="#a7742a" stroke-width="1"/>
    <path d="M128 86 l4 7 l7 -1 l-3 6 l5 4 l-7 1 l1 7 l-6 -5 l-6 5 l1 -7 l-7 -1 l5 -4 l-3 -6 l7 1 z" fill="#a83c24"/>
    <path d="M96 110 c7 -10 18 -10 21 0 c-7 3 -14 3 -21 0 z" fill="#e6b44a"/>`,
  hiver: `<g fill="#aecbe8"><circle cx="30" cy="16" r="3"/><circle cx="70" cy="30" r="2.4"/><circle cx="110" cy="12" r="3.2"/><circle cx="140" cy="40" r="2.2"/><circle cx="50" cy="60" r="2.8"/><circle cx="92" cy="72" r="3"/><circle cx="128" cy="92" r="2.6"/><circle cx="64" cy="104" r="2.2"/></g>
    <path d="M40 140 l30 -36 l18 18 l22 -30 l40 48 z" fill="#eaf2fb" stroke="#93a6c2" stroke-width="1"/>`,
};
const SAISONS = [
  { cle: "printemps", nom: "Printemps", sous: "Fleurs de pêcher", mois: [2, 3, 4] },
  { cle: "ete", nom: "Été", sous: "Pluie fine", mois: [5, 6, 7] },
  { cle: "automne", nom: "Automne", sous: "Érable et ginkgo", mois: [8, 9, 10] },
  { cle: "hiver", nom: "Hiver", sous: "Première neige", mois: [11, 0, 1] },
];
// entreesAnnee : les dramas vus dans l'année affichée (avec date_visionnage et note).
export function quatreSaisonsHtml(entreesAnnee) {
  const cartes = SAISONS.map((s) => {
    const l = entreesAnnee.filter((e) => s.mois.includes(new Date(e.date_visionnage).getMonth()));
    const prefere = l.slice().sort((a, b) => (Number(b.note) || 0) - (Number(a.note) || 0))[0];
    return `<div class="amb-saison amb-${s.cle} ${l.length ? "" : "vide"}">
      <svg viewBox="0 0 150 140" aria-hidden="true">${MOTIFS[s.cle]}</svg>
      <p class="amb-saison-nom">${s.nom}</p>
      <p class="amb-saison-sous">${s.sous}</p>
      <p class="amb-saison-detail">${l.length ? `${l.length} drama${l.length > 1 ? "s" : ""}${prefere && Number(prefere.note) ? ` · Coup de cœur : <b>${esc(prefere.titre)}</b>` : ""}` : "Pas encore de drama"}</p>
    </div>`;
  }).join("");
  return `<div class="amb-saisons">${cartes}</div>`;
}

// ---------- Classement : la nuit aux lanternes ----------
const LANTERNES_EAU = `<svg class="amb-nuit-fond" viewBox="0 0 354 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g fill="#f3ead8" opacity=".7"><circle cx="30" cy="30" r="1.2"/><circle cx="110" cy="18" r="1"/><circle cx="190" cy="44" r="1.3"/><circle cx="150" cy="80" r=".9"/><circle cx="60" cy="90" r="1.1"/></g>
  <circle cx="300" cy="44" r="18" fill="#f4e6c4"/><circle cx="300" cy="44" r="36" fill="#f4e6c4" opacity=".08"/>
  <rect x="0" y="178" width="354" height="52" fill="#0f1b33"/>
  <g fill="#f4e6c4" opacity=".45"><rect x="284" y="186" width="32" height="2" rx="1"/><rect x="291" y="198" width="18" height="2" rx="1"/></g>
  <g class="amb-flotte"><rect x="26" y="190" width="16" height="20" rx="7" fill="#e3b94f"/><rect x="29" y="187" width="10" height="4" rx="2" fill="#7a3f14"/><ellipse cx="34" cy="220" rx="11" ry="2.5" fill="#e3b94f" opacity=".35"/></g>
  <g class="amb-flotte b"><rect x="168" y="200" width="14" height="18" rx="6" fill="#efb35a"/><rect x="170" y="197" width="10" height="4" rx="2" fill="#7a3f14"/></g>
  <g class="amb-flotte c"><rect x="318" y="192" width="16" height="20" rx="7" fill="#e3b94f"/><rect x="321" y="189" width="10" height="4" rx="2" fill="#7a3f14"/><ellipse cx="326" cy="222" rx="11" ry="2.5" fill="#e3b94f" opacity=".35"/></g>
</svg>`;
// top : [{uid, pts, rang}], membres : Map uid → profil, medaillon(profil, uid) → html.
export function podiumNuitHtml(top, membres, medaillon, moi) {
  if (top.length < 2) return "";
  const ordre = [top[1], top[0], top[2]].filter(Boolean);
  return `<div class="amb-nuit">${LANTERNES_EAU}
    <div class="amb-podium">${ordre.map((c) => {
      const p = membres.get(c.uid);
      return `<div class="amb-marche rang-${c.rang} ${c.uid === moi ? "est-moi" : ""}">
        <span class="amb-podium-medaillon">${medaillon(p, c.uid)}</span>
        <span class="amb-podium-nom">${esc(p?.pseudo || "Membre")}</span>
        <span class="amb-podium-socle">${c.rang}</span>
      </div>`;
    }).join("")}</div>
  </div>`;
}

// ---------- Récap : le cachet de la lettre ----------
export function cachetHtml(pseudo) {
  const initiale = (String(pseudo || "").trim().charAt(0) || "K").toUpperCase();
  return `<svg class="amb-cachet" viewBox="0 0 58 58" role="img" aria-label="Cachet">
    <g transform="rotate(-6 29 29)"><rect x="4" y="4" width="50" height="50" rx="6" fill="#2b4a7a"/>
    <rect x="10" y="10" width="38" height="38" rx="3" fill="none" stroke="#fff" stroke-width="1.5"/>
    <text x="29" y="36" text-anchor="middle" font-size="19" font-weight="700" fill="#fff" font-family="Inter, sans-serif">${esc(initiale)}</text></g>
  </svg>`;
}

// ---------- Écrans vides : boutons qui déclenchent l'action habituelle ----------
let ecoutesVides = false;
export function installerEcransVides() {
  if (ecoutesVides) return; ecoutesVides = true;
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-vide-ajout]")) { document.getElementById("openNewBtn")?.click(); return; }
    if (e.target.closest("[data-vide-tierlist]")) document.getElementById("openNewTierlistBtn")?.click();
  });
}
