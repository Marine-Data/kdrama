// Photos de profil privées.
// Elles sont rangées dans l'espace de stockage privé « kdrama-avatars », lisible seulement par
// les membres connectés. La base garde « prive:<chemin> » dans profils.avatar_url ; les écrans
// l'écrivent tel quel dans <img src>, et ce module le remplace par un lien temporaire signé.
import { sb } from './main.js';

export const BUCKET_AVATARS = 'kdrama-avatars';
const PREFIXE = 'prive:';
const DUREE = 3600; // secondes de validité d'un lien
const VIDE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const liens = new Map(); // chemin -> { url, expire }
const enAttente = new Set();
let minuteur = null;

export function estPrive(valeur) {
  return typeof valeur === 'string' && valeur.startsWith(PREFIXE);
}

export function cheminAvatar(valeur) {
  return estPrive(valeur) ? valeur.slice(PREFIXE.length) : null;
}

export function valeurAvatar(chemin) {
  return PREFIXE + chemin;
}

function lienConnu(chemin) {
  const l = liens.get(chemin);
  return l && l.expire > Date.now() + 60_000 ? l.url : null;
}

function appliquer(img) {
  const chemin = cheminAvatar(img.getAttribute('src'));
  if (!chemin) return;
  img.dataset.avatar = chemin;
  const url = lienConnu(chemin);
  if (url) { img.src = url; return; }
  img.src = VIDE;
  enAttente.add(chemin);
  if (!minuteur) minuteur = setTimeout(signer, 0);
}

async function signer() {
  minuteur = null;
  const chemins = [...enAttente];
  enAttente.clear();
  if (!chemins.length) return;
  const { data, error } = await sb.storage.from(BUCKET_AVATARS).createSignedUrls(chemins, DUREE);
  if (error || !data) return;
  const expire = Date.now() + DUREE * 1000;
  for (const r of data) {
    if (r.signedUrl) liens.set(r.path, { url: r.signedUrl, expire });
  }
  document.querySelectorAll('img[data-avatar]').forEach((img) => {
    const url = lienConnu(img.dataset.avatar);
    if (url && img.src !== url) img.src = url;
  });
}

export function surveillerAvatars(racine = document.body) {
  racine.querySelectorAll(`img[src^="${PREFIXE}"]`).forEach(appliquer);
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes') { appliquer(m.target); continue; }
      m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if (n.tagName === 'IMG') appliquer(n);
        n.querySelectorAll?.(`img[src^="${PREFIXE}"]`).forEach(appliquer);
      });
    }
  }).observe(racine, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
}
