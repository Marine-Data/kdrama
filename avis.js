// « Un avis ? » : une amie envoie une remarque sur l'appli. On joint l'écran où elle se trouvait
// (onglet, fiche ouverte) et le type d'appareil, pour comprendre sans avoir à lui redemander.
// L'administration reçoit une notification et lit les avis depuis son profil.
import { state, setState, esc, sb, isLoggedIn, currentUserId, showToast } from './main.js';

const ONGLETS = {
  liste: "Carnet", avoir: "À voir", tendances: "Tendances", communaute: "Fil", abonnements: "Amies",
  jeux: "Jeux", quiz: "Quiz", ost: "OST Challenge", tierlists: "Tierlists", "tierlist-builder": "Création de tierlist", profil: "Profil",
};
function ecranActuel() {
  const base = ONGLETS[state.avisEcran] || state.avisEcran || "Appli";
  return base.slice(0, 80);
}
function appareil() {
  const ua = navigator.userAgent || "";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Autre";
  const nav = /CriOS|Chrome/.test(ua) ? "Chrome" : /FxiOS|Firefox/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : "navigateur";
  const appli = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches ? ", appli installée" : "";
  return `${os}, ${nav}${appli}, ${window.innerWidth}×${window.innerHeight}`.slice(0, 200);
}

export function boutonAvisHtml() {
  if (!isLoggedIn()) return "";
  return `<button class="text-btn" data-avis-ouvrir="1" style="font-weight:600; color:var(--blue-deep);">💬 Un avis sur l'appli ?</button>`;
}
export function boutonAvisRecusHtml() {
  if (!state.estAdmin) return "";
  const n = (state.avisRecus || []).filter((a) => !a.lu).length;
  return `<button class="text-btn" data-avis-recus="1" style="font-weight:700; color:var(--blue-deep);">📬 Avis reçus${n ? ` (${n})` : ""}</button>`;
}

export function renderAvis() {
  if (state.avisOuvert) {
    return `<div class="modal-overlay" id="avisOverlay" data-avis-fermer="1">
      <div class="modal-sheet avis-sheet" role="dialog" aria-label="Un avis sur l'appli">
        <div class="modal-handle"></div>
        <div class="modal-header"><div style="flex:1;"><h3>Un avis sur l'appli ?</h3></div><button class="icon-btn" data-avis-fermer="1" aria-label="Fermer">✕</button></div>
        <div class="modal-body">
          <p class="tr-note" style="margin:0 0 10px;">Un bug, une idée, quelque chose qui te gêne : dis-le simplement. Ton message part avec le nom de l'écran (« ${esc(ecranActuel())} ») et le type de téléphone, rien d'autre.</p>
          <label class="auth-label" for="avisTexte">Ton message</label>
          <textarea id="avisTexte" class="avis-texte" maxlength="1000" rows="5" placeholder="Par exemple : sur la fiche d'un drama, je ne trouve pas où…"></textarea>
          <button class="primary-btn" id="avisEnvoyer" style="width:100%; margin-top:12px;">Envoyer</button>
        </div>
      </div>
    </div>`;
  }
  if (state.avisRecusOuvert) {
    const membres = new Map((state.membres || []).map((m) => [m.id, m]));
    const liste = state.avisRecus || [];
    return `<div class="modal-overlay" id="avisRecusOverlay" data-avis-fermer="1">
      <div class="modal-sheet" role="dialog" aria-label="Avis reçus">
        <div class="modal-handle"></div>
        <div class="modal-header"><div style="flex:1;"><h3>Avis reçus</h3></div><button class="icon-btn" data-avis-fermer="1" aria-label="Fermer">✕</button></div>
        <div class="modal-body">
          ${!liste.length ? `<p class="tr-note">Aucun avis pour l'instant.</p>` : liste.map((a) => `<article class="avis-recu ${a.lu ? "lu" : ""}">
            <p class="profil-mini-titre">${esc(membres.get(a.user_id)?.pseudo || "Membre")} · ${esc(new Date(a.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))}</p>
            <p class="avis-recu-texte">${esc(a.message)}</p>
            <p class="tr-note" style="margin:4px 0 0;">Écran : ${esc(a.ecran || "—")} · ${esc(a.appareil || "")}</p>
            <div class="card-actions">${a.lu ? "" : `<button class="text-btn" data-avis-lu="${esc(a.id)}">Marquer comme lu</button>`}<button class="text-btn" data-open-profil="${esc(a.user_id)}">Voir le profil</button></div>
          </article>`).join("")}
        </div>
      </div>
    </div>`;
  }
  return "";
}

export async function chargerAvisRecus() {
  if (!state.estAdmin) return;
  const { data, error } = await sb.from("avis_appli").select("*").order("created_at", { ascending: false }).limit(100);
  state.avisRecus = error ? [] : data || [];
}

async function envoyer() {
  const champ = document.getElementById("avisTexte");
  const message = (champ?.value || "").trim();
  if (!message) { champ?.focus(); return; }
  const bouton = document.getElementById("avisEnvoyer");
  if (bouton) bouton.disabled = true;
  const { error } = await sb.from("avis_appli").insert({ user_id: currentUserId(), message, ecran: ecranActuel(), appareil: appareil() });
  if (error) {
    if (bouton) bouton.disabled = false;
    showToast("Envoi impossible : vérifie ta connexion, puis réessaie.");
    return;
  }
  setState({ avisOuvert: false });
  showToast("Merci ! Ton avis est bien arrivé 💌");
}

let installe = false;
export function installerAvis() {
  if (installe) return; installe = true;
  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-avis-ouvrir]")) {
      // L'écran d'où vient l'avis : celui d'avant le profil, si on est passé par le menu du profil.
      setState({ avisOuvert: true, avisEcran: state.activeTab === "profil" && state.dernierOnglet ? state.dernierOnglet : state.activeTab });
      setTimeout(() => document.getElementById("avisTexte")?.focus(), 50);
      return;
    }
    if (e.target.closest("#avisEnvoyer")) { envoyer(); return; }
    if (e.target.closest("[data-avis-recus]")) { await chargerAvisRecus(); setState({ avisRecusOuvert: true }); return; }
    const lu = e.target.closest("[data-avis-lu]");
    if (lu) {
      const { error } = await sb.from("avis_appli").update({ lu: true }).eq("id", lu.dataset.avisLu);
      if (!error) { (state.avisRecus || []).forEach((a) => { if (a.id === lu.dataset.avisLu) a.lu = true; }); setState({}); }
      return;
    }
    if (e.target.closest("[data-open-profil]") && state.avisRecusOuvert) { state.avisRecusOuvert = false; return; }
    const fermer = e.target.closest("[data-avis-fermer]");
    if (fermer && (!fermer.classList.contains("modal-overlay") || e.target === fermer)) setState({ avisOuvert: false, avisRecusOuvert: false });
  });
}
