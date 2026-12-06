// ============================================================
// MODULE AUTH — extrait de index.html (Kdramatrics)
// Email + mot de passe via Supabase Auth, session, notifications
// push liées à la connexion.
// Dépend de main.js pour l'état global et quelques helpers.
// ============================================================

import { state, setState, esc, showToast, sb, isLoggedIn, currentUserId, render, chargerMesVisionnages, chargerMesAVoir } from './main.js';
import { appliquerInvitation } from './ensemble.js';

/* ============================================================
   MODULE AUTH
   Email + mot de passe via Supabase Auth.
   Dépend de : `sb` (client Supabase déjà initialisé).
   ============================================================ */

// Retour depuis le lien « mot de passe oublié » : l'adresse porte ?reinit=1. On le lit tout de suite,
// avant que Supabase ne nettoie l'adresse, pour ouvrir ensuite l'écran « nouveau mot de passe ».
const RETOUR_REINIT = /[?&]reinit=1/.test(location.search) || /type=recovery/.test(location.hash);
// ---- état additionnel (à fusionner dans l'objet `state` global) ----
// ---- initialisation : récupère la session existante au chargement ----
export async function initAuth() {
  // IMPORTANT : entouré d'un try/catch pour ne jamais bloquer le
  // démarrage de l'app. Sans ça, si getSession() échoue (session/token
  // corrompu dans le stockage de la PWA installée, souci réseau
  // ponctuel...), initAuth() rejette silencieusement, loadData() n'est
  // alors jamais appelé (voir `initAuth().then(() => loadData())` dans
  // main.js), et state.loading reste true pour toujours : l'app reste
  // bloquée sur l'écran "Ouverture du carnet…" sans aucune erreur
  // visible. C'est la cause d'un bug réel signalé sur PWA installée.
  try {
    const { data } = await sb.auth.getSession();
    state.session = data.session || null;
    if (state.session) {
      try { localStorage.setItem("kdrama_deja_connecte", "1"); } catch (e) { /* ignoré */ }
      await loadProfilCourant();
    }
  } catch (e) {
    console.error("Erreur récupération session (l'app démarre quand même, en mode non connecté)", e);
    state.session = null;
  }
  if (RETOUR_REINIT) {
    try { const u = new URL(location.href); u.searchParams.delete("reinit"); history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (e) { /* ignoré */ }
    if (state.session) { state.showAuthModal = true; state.authScreen = "nouveau"; state.authForm = { email: "", password: "", password2: "", pseudo: "" }; }
    else { state.showAuthModal = true; state.authScreen = "oubli"; state.authError = "Ce lien a expiré ou a déjà servi. Demande-en un nouveau ci-dessous."; }
  }

  // Écoute les changements (connexion, déconnexion, refresh token).
  // On recharge systématiquement la couche personnelle (visionnages,
  // à-voir) car elle dépend entièrement de qui est connecté : sans ce
  // rechargement, "Ma liste" resterait vide après une connexion tant
  // que la page n'est pas rafraîchie manuellement.
  // Le rappel est appelé pendant que supabase-js tient son verrou de session (par exemple juste après
  // le renouvellement du jeton au démarrage). Attendre une requête Supabase à l'intérieur bloquerait
  // tout : la requête attend le verrou, qui attend la fin du rappel. On sort donc du rappel avant
  // de charger quoi que ce soit (recommandation de la documentation Supabase).
  sb.auth.onAuthStateChange((evenement, session) => {
    state.session = session;
    if (evenement === "PASSWORD_RECOVERY") { state.showAuthModal = true; state.authScreen = "nouveau"; state.authError = null; }
    setTimeout(async () => {
      if (session) {
        await loadProfilCourant();
      } else {
        state.profil = null;
      }
      if (!state.loading) {
        await chargerMesVisionnages();
        await chargerMesAVoir();
      }
      render();
    }, 0);
  });
}

export async function loadProfilCourant() {
  if (!state.session) { state.profil = null; return; }
  try {
    const { data, error } = await sb
      .from("profils")
      .select("*")
      .eq("id", state.session.user.id)
      .single();
    if (error) throw error;
    state.profil = data;
    appliquerInvitation();
  } catch (e) {
    console.error("Erreur chargement profil", e);
    state.profil = null;
  }
}

// ---- actions ----
export function updateAuthForm(patch) {
  setState({ authForm: { ...state.authForm, ...patch }, authError: null });
}

export function switchAuthScreen(screen) {
  setState({ authScreen: screen, authError: null, authErrorCode: null, authEnvoye: null, authForm: { email: screen === "oubli" ? (state.authForm.email || "") : "", password: "", password2: "", pseudo: "" } });
}

// Renvoie le mail de confirmation à l'adresse saisie (filet de sécurité de l'inscription).
export async function handleResendConfirmation() {
  const email = (state.authForm.email || "").trim();
  if (!email) {
    setState({ authError: "Saisis ton email ci-dessus, puis clique à nouveau." });
    return;
  }
  try {
    const { error } = await sb.auth.resend({ type: "signup", email });
    if (error) throw error;
    showToast("Nouveau mail envoyé. Regarde aussi dans les spams.", 6000);
  } catch (e) {
    console.error(e);
    const trop = e.code === "over_email_send_rate_limit" || e.code === "over_request_rate_limit";
    setState({ authError: trop
      ? "Un mail vient d’être envoyé il y a peu : attends quelques minutes avant de réessayer."
      : "Impossible de renvoyer le mail pour le moment." });
  }
}

// Mot de passe oublié : envoie un lien de réinitialisation. Le message est le même que le compte existe
// ou non, pour ne pas révéler quelles adresses sont inscrites.
export async function handleMotDePasseOublie() {
  const email = (state.authForm.email || "").trim();
  if (!email) { setState({ authError: "Indique l'email de ton compte." }); return; }
  setState({ authLoading: true, authError: null });
  try {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}${location.pathname}?reinit=1` });
    if (error) throw error;
    setState({ authLoading: false, authEnvoye: email });
  } catch (e) {
    console.error(e);
    const trop = e.code === "over_email_send_rate_limit" || e.code === "over_request_rate_limit";
    setState({ authLoading: false, authError: trop ? "Un lien vient d'être envoyé il y a peu : attends quelques minutes avant de réessayer." : "Envoi impossible pour le moment — réessaie dans un instant." });
  }
}

// Après le clic sur le lien du mail : choisir le nouveau mot de passe.
export async function handleNouveauMotDePasse() {
  const { password, password2 } = state.authForm;
  if (!password || password.length < 6) { setState({ authError: "Choisis un mot de passe d'au moins 6 caractères." }); return; }
  if (password !== password2) { setState({ authError: "Les deux mots de passe ne sont pas identiques." }); return; }
  setState({ authLoading: true, authError: null });
  try {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw error;
    setState({ authLoading: false, showAuthModal: false, authScreen: "login", authForm: { email: "", password: "", pseudo: "" } });
    showToast("Mot de passe changé ✓ Tu es connectée.", 5000);
  } catch (e) {
    console.error(e);
    const msg = e.code === "same_password" ? "C'est déjà ton mot de passe actuel : choisis-en un autre."
      : e.code === "weak_password" ? "Ce mot de passe est trop faible — essaie d'en choisir un autre."
      : "Changement impossible — le lien a peut-être expiré. Redemande un lien depuis « Mot de passe oublié ».";
    setState({ authLoading: false, authError: msg });
  }
}

export async function handleSignup() {
  const { email, password, pseudo } = state.authForm;
  if (!email.trim() || !password.trim() || !pseudo.trim()) {
    setState({ authError: "Tous les champs sont obligatoires." });
    return;
  }
  // Pas de restriction de longueur côté app. Supabase Auth impose lui
  // tout de même un minimum (6 caractères par défaut) côté serveur,
  // réglable uniquement depuis le dashboard Supabase (Authentication
  // > Providers > Email > Minimum password length).
  // Le pseudo ne doit contenir que des caractères simples pour éviter
  // les soucis d'affichage / d'URL de profil public.
  if (!/^[a-zA-Z0-9_\-]{3,20}$/.test(pseudo.trim())) {
    setState({ authError: "Le pseudo doit faire 3 à 20 caractères (lettres, chiffres, _ ou -)." });
    return;
  }

  if (!state.authForm.accord) {
    setState({ authError: "Coche la case pour confirmer que tu as 15 ans ou plus et accepter les conditions." });
    return;
  }

  setState({ authLoading: true, authError: null });
  try {
    // On garde la trace de l'acceptation : version des conditions et date.
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { pseudo: pseudo.trim(), age_15_ou_plus: true, conditions_version: "2026-11-29", conditions_acceptees_le: new Date().toISOString() } },
    });
    if (error) throw error;

    // Si la confirmation email est activée sur le projet Supabase,
    // `data.session` sera null ici : il faut le signaler à l'utilisateur.
    if (!data.session) {
      try { localStorage.setItem("kdrama_deja_connecte", "1"); } catch (e) { /* ignoré */ }
      showToast("Compte créé ! Un mail de confirmation vient de partir : regarde aussi dans les spams, puis connecte-toi.", 7000);
      setState({ authLoading: false, authScreen: "login" });
      return;
    }

    state.session = data.session;
    try { localStorage.setItem("kdrama_deja_connecte", "1"); } catch (e) { /* ignoré */ }
    await loadProfilCourant();
    showToast(`Bienvenue, ${pseudo} !`);
    setState({ authLoading: false, showAuthModal: false });
  } catch (e) {
    console.error(e);
    // On utilise error.code plutôt que la correspondance de texte sur
    // e.message : c'est la pratique recommandée par Supabase (les
    // messages peuvent changer de formulation, le code, lui, est stable).
    // Voir https://supabase.com/docs/guides/auth/debugging/error-codes
    const messagesParCode = {
      email_exists: "Cet email est déjà utilisé.",
      user_already_exists: "Un compte existe déjà avec ces informations.",
      weak_password: "Ce mot de passe est trop faible — essaie d'en choisir un autre.",
      email_address_invalid: "Cette adresse email n'est pas valide.",
      over_email_send_rate_limit: "Trop de tentatives — réessaie dans quelques minutes.",
      over_request_rate_limit: "Trop de tentatives — réessaie dans quelques minutes.",
      signup_disabled: "Les inscriptions sont temporairement désactivées.",
      validation_failed: "Certaines informations saisies ne sont pas valides.",
    };
    let msg = (e.code && messagesParCode[e.code]) || null;
    if (!msg && e.message && e.message.toLowerCase().includes("already registered")) {
      // Filet de sécurité : anciennes versions de gotrue qui ne
      // renvoient pas toujours error.code pour ce cas précis.
      msg = "Cet email est déjà utilisé.";
    }
    if (!msg) msg = "Inscription impossible pour le moment — réessaie dans un instant.";
    setState({ authLoading: false, authError: msg });
  }
}

export async function handleLogin() {
  const { email, password } = state.authForm;
  if (!email.trim() || !password.trim()) {
    setState({ authError: "Indique ton email et ton mot de passe." });
    return;
  }
  setState({ authLoading: true, authError: null });
  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    state.session = data.session;
    try { localStorage.setItem("kdrama_deja_connecte", "1"); } catch (e) { /* ignoré */ }
    await loadProfilCourant();
    setState({ authLoading: false, showAuthModal: false, authErrorCode: null });
    showToast(`Content de te revoir${state.profil ? ", " + state.profil.pseudo : ""} !`);
  } catch (e) {
    console.error(e);
    const messagesParCode = {
      invalid_credentials: "Email ou mot de passe incorrect. Pas encore de compte ? Crée-le en quelques secondes.",
      email_not_confirmed: "Confirme ton email avant de te connecter (vérifie ta boîte mail).",
      user_banned: "Ce compte est temporairement suspendu.",
      over_request_rate_limit: "Trop de tentatives — réessaie dans quelques minutes.",
    };
    let msg = (e.code && messagesParCode[e.code])
      || (e.message && e.message.toLowerCase().includes("invalid") ? "Email ou mot de passe incorrect. Pas encore de compte ? Crée-le en quelques secondes." : null)
      || "Connexion impossible pour le moment — réessaie dans un instant.";
    const identifiants = e.code === "invalid_credentials" || (e.message && e.message.toLowerCase().includes("invalid"));
    setState({ authLoading: false, authError: msg, authErrorCode: identifiants ? "invalid_credentials" : null });
  }
}

export async function handleLogout() {
  await sb.auth.signOut();
  setState({ session: null, profil: null, activeTab: "tendances" });
  showToast("À bientôt !");
}

// ---- notifications push (sur le téléphone, même app fermée) ----
// Clé publique VAPID : sans danger à exposer côté client (c'est tout
// son rôle — seule la clé PRIVÉE, côté Edge Function, doit rester
// secrète). Voir l'Edge Function "send-push" et les triggers DB
// associés pour la partie envoi.
const VAPID_PUBLIC_KEY = "BAO4cgcv8VL1tm6fKUjmq3g2saho_h5lMdj6tvmatvBF7WAZctesCVaUNZGfpOI9258QeyW3PhFE-EOWPyyLooI";

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export async function activerNotificationsPush() {
  if (!isLoggedIn()) { showToast("Connecte-toi pour activer les notifications."); return; }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    showToast("Les notifications ne sont pas prises en charge sur cet appareil ou ce navigateur.");
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    setState({ pushPermissionStatus: permission });
    if (permission !== "granted") {
      showToast("Permission refusée. Tu peux la réactiver dans les réglages du navigateur.");
      return;
    }
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }
    const keys = subscription.toJSON().keys;
    const { error } = await sb.from("push_subscriptions").upsert([{
      user_id: currentUserId(),
      endpoint: subscription.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: navigator.userAgent,
    }], { onConflict: "endpoint" });
    if (error) throw error;
    showToast("Notifications activées sur cet appareil !");
    render();
  } catch (e) {
    console.error(e);
    showToast("Impossible d'activer les notifications.");
  }
}

export async function desactiverNotificationsPush() {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await sb.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
      await subscription.unsubscribe();
    }
    showToast("Notifications désactivées sur cet appareil.");
    render();
  } catch (e) {
    console.error(e);
    showToast("Action impossible : vérifie ta connexion, puis réessaie.");
  }
}

// ---- bannière d'incitation à activer les notifications ----
// Affichée tant que la personne n'a ni accepté ni refusé la permission
// (state.pushPermissionStatus === "default"), sur toutes les pages —
// sinon le bouton d'activation, enterré dans la fiche profil, ne
// serait jamais découvert. "Plus tard" la masque pendant 7 jours
// (localStorage, pas de compte nécessaire côté serveur pour ça).
// Sur iPhone, les notifications n'existent que si l'appli est ajoutée à l'écran d'accueil.
function iPhoneHorsEcranAccueil() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installee = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  return ios && !installee;
}
function promptMasque() {
  try {
    const dismissedAt = localStorage.getItem("push_prompt_dismissed_at");
    return !!(dismissedAt && Date.now() - Number(dismissedAt) < 7 * 24 * 60 * 60 * 1000);
  } catch (e) { return false; }
}
export function shouldShowPushPrompt() {
  if (!isLoggedIn()) return false;
  if (iPhoneHorsEcranAccueil()) return !promptMasque();
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return false;
  if (state.pushPermissionStatus !== "default") return false;
  try {
    const dismissedAt = localStorage.getItem("push_prompt_dismissed_at");
    if (dismissedAt && Date.now() - Number(dismissedAt) < 7 * 24 * 60 * 60 * 1000) return false;
  } catch (e) {
    // localStorage indisponible (navigation privée stricte...) : on
    // affiche par défaut plutôt que de bloquer la fonctionnalité.
  }
  return true;
}
export function renderPushPromptBanner() {
  if (!shouldShowPushPrompt()) return "";
  if (iPhoneHorsEcranAccueil()) {
    return `<div class="push-prompt-banner">
    <span class="push-prompt-icon">🔔</span>
    <p class="push-prompt-text">Pour recevoir les notifications sur iPhone, ajoute KDRAMAtic à ton écran d'accueil : dans Safari, touche <b>Partager</b> puis <b>Sur l'écran d'accueil</b>, et ouvre l'appli depuis sa nouvelle icône.</p>
    <div class="push-prompt-actions">
      <button class="text-btn" id="pushPromptPlusTardBtn">Plus tard</button>
    </div>
  </div>`;
  }
  return `<div class="push-prompt-banner">
    <span class="push-prompt-icon">🔔</span>
    <p class="push-prompt-text">Active les notifications pour savoir quand une amie t'écrit, te propose un drama ou finit un drama que tu as vu, même quand l'appli est fermée.</p>
    <div class="push-prompt-actions">
      <button class="primary-btn" id="pushPromptActiverBtn" style="padding:8px 14px; font-size:12.5px;">Activer</button>
      <button class="text-btn" id="pushPromptPlusTardBtn">Plus tard</button>
    </div>
  </div>`;
}
export function dismissPushPrompt() {
  try { localStorage.setItem("push_prompt_dismissed_at", String(Date.now())); } catch (e) { /* ignoré */ }
  render();
}

// ---- rendu : modal de connexion / inscription (accessible depuis tout onglet) ----
function renderEcranMotDePasse() {
  const f = state.authForm, nouveau = state.authScreen === "nouveau";
  const corps = nouveau
    ? `<p style="margin:0; font-size:13.5px; line-height:1.5; color:var(--ink-soft);">Choisis ton nouveau mot de passe.</p>
      <label class="auth-label">Nouveau mot de passe
        <input id="auth-password" type="password" value="${esc(f.password || "")}" placeholder="6 caractères minimum" autocomplete="new-password">
      </label>
      <label class="auth-label">Confirme-le
        <input id="auth-password2" type="password" value="${esc(f.password2 || "")}" placeholder="Le même, une seconde fois" autocomplete="new-password">
      </label>`
    : state.authEnvoye
      ? `<div class="auth-envoye"><b>Regarde ta boîte mail 💌</b><span>Si un compte existe pour <b>${esc(state.authEnvoye)}</b>, un lien pour choisir un nouveau mot de passe vient de partir. Pense à regarder dans les spams.</span></div>
        <button type="button" class="text-btn" id="authRenvoyerLien" style="align-self:flex-start; font-size:12.5px;">Renvoyer le lien</button>`
      : `<p style="margin:0; font-size:13.5px; line-height:1.5; color:var(--ink-soft);">Indique l'email de ton compte : tu recevras un lien pour choisir un nouveau mot de passe.</p>
        <label class="auth-label">Email
          <input id="auth-email" type="email" value="${esc(f.email)}" placeholder="toi@exemple.com" autocomplete="email">
        </label>`;
  return `<div class="modal-overlay" id="authModalOverlay">
    <div class="modal-sheet" id="authModalSheet">
      <div class="modal-handle"></div>
      <img class="auth-scene" src="./images/roseaux-couchant.svg" alt="">
      <div class="modal-header" style="padding:0 18px;">
        <div style="flex:1;"><h3 style="font-family:'Press Start 2P',cursive; font-size:13px; margin:0; color:var(--blue-deep);">${nouveau ? "Nouveau mot de passe" : "Mot de passe oublié"}</h3></div>
        <button class="icon-btn" id="authModalClose">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex; flex-direction:column; gap:11px; padding-top:6px;">
          ${corps}
          ${state.authError ? `<p style="color:var(--seal); font-size:12.5px; margin:0;">${esc(state.authError)}</p>` : ""}
          ${nouveau ? "" : `<button type="button" class="text-btn" id="authRetourConnexion" style="align-self:flex-start; font-size:12.5px;">← Retour à la connexion</button>`}
        </div>
      </div>
      ${nouveau || !state.authEnvoye ? `<div class="modal-footer">
        <button class="primary-btn" id="authSubmitBtn" ${state.authLoading ? "disabled" : ""}>${state.authLoading ? "Patience…" : nouveau ? "Enregistrer mon mot de passe" : "M'envoyer le lien"}</button>
      </div>` : ""}
    </div>
  </div>`;
}

export function renderAuthModal() {
  if (state.authScreen === "oubli" || state.authScreen === "nouveau") return renderEcranMotDePasse();
  const f = state.authForm;
  const isSignup = state.authScreen === "signup";
  return `<div class="modal-overlay" id="authModalOverlay">
    <div class="modal-sheet" id="authModalSheet">
      <div class="modal-handle"></div>
      <img class="auth-scene" src="./images/${isSignup ? "foret-balancoire" : "roseaux-couchant"}.svg" alt="">
      <div class="modal-header" style="padding:0 18px;">
        <div style="flex:1;">
          <h3 style="font-family:'Press Start 2P',cursive; font-size:13px; margin:0; color:var(--blue-deep);">${isSignup ? "Inscription" : "Connexion"}</h3>
        </div>
        <button class="icon-btn" id="authModalClose">✕</button>
      </div>
      <div class="modal-body">
        <div class="tabbar" style="padding:10px 0 16px;">
          <button class="tab-btn ${!isSignup ? "active" : ""}" id="authTabLogin">Connexion</button>
          <button class="tab-btn ${isSignup ? "active" : ""}" id="authTabSignup">Inscription</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:11px;">
          ${isSignup ? `<label class="auth-label">Pseudo
            <input id="auth-pseudo" value="${esc(f.pseudo)}" placeholder="ex. dramaqueen92" autocomplete="username">
            <small style="font-size:12px; color:var(--ink-soft); font-weight:400;">3 à 20 caractères : lettres, chiffres, _ ou -</small>
          </label>` : ""}
          <label class="auth-label">Email
            <input id="auth-email" type="email" value="${esc(f.email)}" placeholder="toi@exemple.com" autocomplete="email">
          </label>
          <label class="auth-label">Mot de passe
            <input id="auth-password" type="password" value="${esc(f.password)}" placeholder="Ton mot de passe" autocomplete="${isSignup ? "new-password" : "current-password"}">
            ${isSignup ? `<small style="font-size:12px; color:var(--ink-soft); font-weight:400;">6 caractères minimum</small>` : ""}
          </label>
          ${!isSignup ? `<button type="button" id="authOubliBtn" style="background:none; border:none; padding:2px 0; margin-top:-4px; color:var(--blue-deep); font-size:13px; font-weight:700; text-align:right; align-self:flex-end; cursor:pointer;">Mot de passe oublié ?</button>` : ""}
          ${!isSignup ? `<button type="button" id="authResendBtn" style="background:none; border:none; padding:4px 0; color:var(--blue-deep); font-size:12.5px; text-decoration:underline; text-align:left; cursor:pointer;">Je n’ai pas reçu le mail de confirmation</button>` : ""}
          ${isSignup ? `<label style="display:flex; gap:8px; align-items:flex-start; font-size:12.5px; color:var(--ink-soft);">
            <input type="checkbox" id="auth-accord" ${f.accord ? "checked" : ""} style="margin-top:2px; flex-shrink:0;">
            <span>J’ai 15 ans ou plus et j’accepte les <a href="./conditions.html" target="_blank" rel="noopener">conditions d’utilisation</a>.
            Mes données sont traitées selon la <a href="./confidentialite.html" target="_blank" rel="noopener">politique de confidentialité</a>.</span>
          </label>` : ""}
          ${state.authError ? `<p style="color:var(--seal); font-size:12.5px; margin:0;">${esc(state.authError)}</p>` : ""}
          ${!isSignup && state.authErrorCode === "invalid_credentials" ? `<button type="button" class="ghost-btn" id="authVersInscription" style="min-height:44px; font-weight:700;">Créer mon compte</button>` : ""}
        </div>
      </div>
      <div class="modal-footer">
        <button class="primary-btn" id="authSubmitBtn" ${state.authLoading ? "disabled" : ""}>
          ${state.authLoading ? "Patience…" : isSignup ? "Créer mon compte" : "Se connecter"}
        </button>
      </div>
    </div>
  </div>`;
}

export function attachAuthModalListeners() {
  const overlay = document.getElementById("authModalOverlay");
  if (overlay) overlay.addEventListener("click", (e) => { if (e.target === overlay) setState({ showAuthModal: false }); });
  const closeBtn = document.getElementById("authModalClose");
  if (closeBtn) closeBtn.addEventListener("click", () => setState({ showAuthModal: false }));

  const tabLogin = document.getElementById("authTabLogin");
  if (tabLogin) tabLogin.addEventListener("click", () => switchAuthScreen("login"));
  const tabSignup = document.getElementById("authTabSignup");
  if (tabSignup) tabSignup.addEventListener("click", () => switchAuthScreen("signup"));

  const emailInput = document.getElementById("auth-email");
  if (emailInput) emailInput.addEventListener("input", (e) => { state.authForm.email = e.target.value; });
  const passwordInput = document.getElementById("auth-password");
  if (passwordInput) passwordInput.addEventListener("input", (e) => { state.authForm.password = e.target.value; });
  document.getElementById("auth-password2")?.addEventListener("input", (e) => { state.authForm.password2 = e.target.value; });
  document.getElementById("authOubliBtn")?.addEventListener("click", () => switchAuthScreen("oubli"));
  document.getElementById("authRetourConnexion")?.addEventListener("click", () => { const email = state.authForm.email; switchAuthScreen("login"); state.authForm.email = email || ""; render(); });
  document.getElementById("authRenvoyerLien")?.addEventListener("click", () => { state.authForm.email = state.authEnvoye; setState({ authEnvoye: null }); handleMotDePasseOublie(); });
  const pseudoInput = document.getElementById("auth-pseudo");
  if (pseudoInput) pseudoInput.addEventListener("input", (e) => { state.authForm.pseudo = e.target.value; });
  const accordInput = document.getElementById("auth-accord");
  if (accordInput) accordInput.addEventListener("change", (e) => { state.authForm.accord = e.target.checked; });

  // Identifiants refusés : on propose l'inscription en gardant l'email saisi.
  document.getElementById("authVersInscription")?.addEventListener("click", () => {
    setState({ authScreen: "signup", authError: null, authErrorCode: null, authForm: { ...state.authForm, password: "" } });
  });
  const resendBtn = document.getElementById("authResendBtn");
  if (resendBtn) resendBtn.addEventListener("click", handleResendConfirmation);

  const submitBtn = document.getElementById("authSubmitBtn");
  if (submitBtn) {
    submitBtn.addEventListener("click", () => {
      if (state.authScreen === "oubli") handleMotDePasseOublie();
      else if (state.authScreen === "nouveau") handleNouveauMotDePasse();
      else state.authScreen === "signup" ? handleSignup() : handleLogin();
    });
  }
}
