// Service worker minimal pour Dramatic.
// Objectif : rendre l'app reconnue comme PWA installable (condition
// nécessaire pour le packaging TWA / Play Store), avec un cache basique
// de l'app shell pour un démarrage plus rapide et un minimum de
// résilience hors-ligne.

const CACHE_NAME = "dramatic-cache-v171";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./style.css",
  "./main.js",
  "./images/conversation-toit.svg",
  "./images/cerisier.svg",
  "./images/nuit-montagnes.svg",
  "./images/nuit-mer.svg",
  "./images/nuit-ombrelle.svg",
  "./images/nuit-bandeau.svg",
  "./images/recap-nuit.svg",
  "./images/recap-hanok.svg",
  "./images/recap-encre.svg",
  "./images/recap-bambou.svg",
  "./images/recap-prunier.svg",
  "./images/recap-prunier-2.svg",
  "./images/recap-prunier-3.svg",
  "./images/cerisier-badge.svg",
  "./images/col-croise.svg",
  "./images/aube-mer.svg",
  "./onboarding.js",
  "./ensemble.js",
  "./tendances-plus.js",
  "./accueil.js",
  "./filmo-tmdb.js",
  "./fusion-drama.js",
  "./films-preferes.js",
  "./images/saison-prunier.svg",
  "./images/saison-cerisier.svg",
  "./images/saison-lotus.svg",
  "./images/saison-erable.svg",
  "./ost.js",
  "./auth.js",
  "./tierlist.js",
  "./quiz.js",
  "./social.js",
  "./catalogue.js",
  "./vendor/supabase.js",
  "./avatars.js",
  "./compte.js",
  "./communaute.js",
  "./impressions.js",
  "./casting.js",
  "./navigation.js",
  "./recherche.js",
  "./hors-ligne.js",
  "./diffusion.js",
  "./quiz-plus.js",
  "./nouveautes.js",
  "./ambiances.js",
  "./avis.js",
  "./nav-plus.js",
  "./carnet-plus.js",
  "./bilan.js",
  "./allumer.js",
  "./recap-video.js",
  "./son.js",
  "./encre.js",
  "./vendor/mp4-muxer.mjs",
  "./images/vide-lanterne.svg",
  "./images/vide-montagnes.svg",
  "./images/vide-rouleau.svg",
  "./images/vide-lanternes-nuit.svg",
  "./images/vide-ombrelle.svg",
  "./images/bandeau-hanok.svg",
  "./images/eventail-prunier.svg",
  "./images/eventail-bambou.svg",
  "./images/roseaux-couchant.svg",
  "./ux.js",
  "./moderation.js",
  "./jeux.js",
  "./images/branche-oiseau.svg",
  "./images/grues.svg",
  "./images/balancoire.svg",
  "./images/eventail.svg",
  "./images/nuit-lac.svg",
  "./eventail.js",
  "./icones.js",
  "./images/maedeup.svg",
  "./images/foret-balancoire.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Stratégie "network first, fallback cache" : on privilégie toujours le
// réseau (important car l'app dépend de Supabase pour les données
// dynamiques), et on ne retombe sur le cache que hors-ligne.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  // Fichiers du site : on revalide toujours auprès du serveur (réponse 304 légère si rien n'a changé),
  // pour qu'une mise à jour soit visible dès la réouverture, sans attendre l'expiration du cache du navigateur.
  const memeSite = new URL(event.request.url).origin === self.location.origin;
  event.respondWith(
    fetch(event.request, memeSite ? { cache: "no-cache" } : undefined)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          // On ne met en cache que les requêtes same-origin pour éviter
          // de stocker des réponses d'API externes (Supabase, TMDB...).
          if (new URL(event.request.url).origin === self.location.origin) {
            cache.put(event.request, copy);
          }
        });
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

// ---- Notifications push ----
// Reçoit le message envoyé par l'Edge Function "send-push" (déclenchée
// automatiquement par des triggers sur notifications_interactions,
// notifications_abonnements et suggestions_a_voir) et l'affiche comme
// notification système, même si l'app n'est pas ouverte.
self.addEventListener("push", (event) => {
  let data = { title: "KDRAMAtic", body: "Nouvelle activité sur ton carnet" };
  try {
    if (event.data) data = event.data.json();
  } catch (e) {
    // Si le payload n'est pas du JSON valide, on garde le message par défaut
    // plutôt que de planter le gestionnaire d'évènement.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "KDRAMAtic", {
      body: data.body || "",
      icon: "./icons/icon-192-v4.png",
      badge: "./icons/icon-192-v4.png",
      // Une seule notification par conversation ou par drama : la nouvelle remplace l'ancienne.
      tag: data.tag || undefined,
      renotify: !!data.tag,
      data: { url: data.url || "./" },
    })
  );
});

// Au tap sur la notification : ramène l'app au premier plan si un onglet
// est déjà ouvert, sinon en ouvre un nouveau.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsArr) => {
      const existing = clientsArr.find((c) => c.url.includes(self.location.origin));
      if (existing) return existing.focus();
      return self.clients.openWindow(targetUrl);
    })
  );
});
