// Hors connexion (métro, train…) : « +1 épisode » et les mots sur un épisode ne sont plus perdus.
// Ils sont gardés sur le téléphone et envoyés tout seuls dès que la connexion revient.
import { sb, showToast, loadData } from './main.js';

const CLE = "kdrama_envois_en_attente";

export const estErreurReseau = (e) =>
  (typeof navigator !== "undefined" && navigator.onLine === false)
  || /failed to fetch|networkerror|network request failed|load failed|fetch/i.test(String(e?.message || e || ""));

function lire() { try { return JSON.parse(localStorage.getItem(CLE) || "[]") || []; } catch (e) { return []; } }
function ecrire(l) { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) { /* stockage indisponible */ } }
export const nbEnAttente = () => lire().length;

// op = { type: "progression", mesAVoirId, champs } ou { type: "impression", ligne }
export function mettreEnAttente(op) {
  const l = lire();
  if (op.type === "progression") {
    // Plusieurs « +1 » d'affilée sur le même drama : on ne garde que le dernier état.
    const deja = l.find((x) => x.type === "progression" && x.mesAVoirId === op.mesAVoirId);
    if (deja) { Object.assign(deja.champs, op.champs); ecrire(l); return; }
  }
  l.push({ ...op, le: new Date().toISOString() });
  ecrire(l);
}

let envoiEnCours = false;
export async function envoyerEnAttente() {
  if (envoiEnCours || navigator.onLine === false) return;
  let l = lire();
  if (!l.length) return;
  envoiEnCours = true;
  let faits = 0;
  try {
    while (l.length) {
      const op = l[0];
      let error = null;
      try {
        if (op.type === "progression") ({ error } = await sb.from("mes_a_voir").update(op.champs).eq("id", op.mesAVoirId));
        else if (op.type === "impression") ({ error } = await sb.from("impressions").insert([op.ligne]));
      } catch (e) { error = e; }
      if (error && estErreurReseau(error)) break;            // toujours pas de réseau : on réessaiera
      if (error) console.error("Envoi en attente refusé, abandonné", op, error);
      else faits++;
      l = l.slice(1);
      ecrire(l);
    }
  } finally {
    envoiEnCours = false;
  }
  if (faits) {
    showToast(`Connexion revenue : ${faits} envoi${faits > 1 ? "s" : ""} fait${faits > 1 ? "s" : ""} ✓`);
    try { await loadData(); } catch (e) { /* la prochaine ouverture rechargera */ }
  }
}

export function installerHorsLigne() {
  window.addEventListener("online", () => setTimeout(envoyerEnAttente, 800));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) envoyerEnAttente(); });
}
