// Diffusion des dramas en cours : quand sort le prochain épisode ?
// À l'ouverture, l'appli met à jour les dates (TMDB) des dramas en cours, au plus deux fois par jour.
// Le serveur s'en sert chaque jour pour prévenir les personnes à jour qu'un nouvel épisode est sorti.
import { state, sb, isLoggedIn, esc, render } from './main.js';
import { getTmdbApiKey } from './catalogue.js';
import { tmdb, trouverSerie } from './casting.js';

const DOUZE_HEURES = 12 * 3600 * 1000;
const memeTitre = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const aujourdhui = () => new Date().toISOString().slice(0, 10);

function dramaDe(a) { return (state.entries || []).find((e) => memeTitre(e.titre, a.titre)); }

let enCours = false;
export async function actualiserDiffusions() {
  if (enCours || !isLoggedIn()) return;
  const suivis = (state.aVoir || []).filter((a) => a.episode_en_cours !== null && a.episode_en_cours !== undefined)
    .map((a) => ({ a, d: dramaDe(a) })).filter((x) => x.d);
  if (!suivis.length) return;
  enCours = true;
  try {
    const { data } = await sb.from("drama_diffusion").select("*").in("drama_id", suivis.map((x) => x.d.id));
    const parDrama = Object.fromEntries((data || []).map((r) => [r.drama_id, r]));
    state.diffusions = { ...(state.diffusions || {}), ...parDrama };
    if (getTmdbApiKey()) {
      for (const { d } of suivis) {
        const r = parDrama[d.id];
        if (r && (r.termine || Date.now() - new Date(r.maj).getTime() < DOUZE_HEURES)) continue;
        try {
          const tvId = r?.tmdb_id || (await trouverSerie(d))?.id;
          if (!tvId) continue;
          const s = await tmdb(`/tv/${tvId}`, { language: "fr-FR" });
          const ligne = {
            drama_id: d.id, tmdb_id: tvId,
            dernier_ep: s.last_episode_to_air?.episode_number ?? null, dernier_ep_date: s.last_episode_to_air?.air_date || null,
            prochain_ep: s.next_episode_to_air?.episode_number ?? null, prochain_ep_date: s.next_episode_to_air?.air_date || null,
            termine: ["Ended", "Canceled"].includes(s.status) && !s.next_episode_to_air,
            maj: new Date().toISOString(),
          };
          const { error } = await sb.from("drama_diffusion").upsert(ligne);
          if (!error) state.diffusions[d.id] = ligne;
        } catch (e) { /* TMDB indisponible : on réessaiera à la prochaine ouverture */ }
      }
    }
    render();
  } catch (e) {
    console.error("Diffusions", e);
  } finally {
    enCours = false;
  }
}

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
function quand(dateIso) {
  const d = new Date(`${dateIso}T12:00:00`);
  const ecart = Math.round((d - new Date(`${aujourdhui()}T12:00:00`)) / 86400000);
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "demain";
  if (ecart > 1 && ecart < 7) return JOURS[d.getDay()];
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}

// Sur la carte « En cours » : un nouvel épisode est sorti, ou quand sort le prochain.
export function diffusionHtml(a) {
  const d = dramaDe(a);
  const r = d && (state.diffusions || {})[d.id];
  if (!r || r.termine) return "";
  const today = aujourdhui();
  const dispo = Math.max(
    r.dernier_ep && r.dernier_ep_date && r.dernier_ep_date <= today ? r.dernier_ep : 0,
    r.prochain_ep && r.prochain_ep_date && r.prochain_ep_date <= today ? r.prochain_ep : 0);
  const vu = Number(a.episode_en_cours) || 0;
  if (dispo > vu) return `<p class="diffusion-info nouveau">📺 Ép. ${esc(dispo)} disponible${dispo - vu > 1 ? ` (${dispo - vu} à rattraper)` : ""}</p>`;
  if (r.prochain_ep && r.prochain_ep_date && r.prochain_ep_date > today) return `<p class="diffusion-info">Prochain épisode (${esc(r.prochain_ep)}) : ${esc(quand(r.prochain_ep_date))}</p>`;
  return "";
}
