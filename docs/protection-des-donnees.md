# KDRAMAtic — Registre des traitements et protection des données

Fiche établie sur le modèle du registre des activités de traitement (article 30 du RGPD).
Elle décrit les règles réellement appliquées par la base de données et le site en ligne, vérifiées le 29 novembre 2026.

*Mise à jour : novembre 2026.*

---

## 1. Responsable du traitement

| | |
|---|---|
| Responsable | Marine Zinzen, particulier, projet personnel et non commercial |
| Contact | adresse dédiée en cours de création (voir [section 9](#9-décisions-prises-et-mise-en-œuvre)) |
| Délégué à la protection des données | Non désigné (non obligatoire : ni organisme public, ni traitement à grande échelle, article 37) |
| Pourquoi un registre | L'exemption de l'article 30.5 (moins de 250 personnes) ne joue pas : le traitement n'est pas occasionnel. |

## 2. Traitement : « Carnet de dramas partagé entre membres »

### Finalités

1. Créer un compte et s'y connecter.
2. Tenir son carnet : dramas vus, notes, dates, listes « à voir », collection d'acteurs.
3. Partager avec les autres membres : profil, avis, tierlists, commentaires, likes, abonnements, suggestions.
4. Jouer : quiz quotidien et quiz des musiques (OST), avec scores.
5. Compléter le catalogue commun des dramas et de leur casting.
6. Prévenir les membres (notifications sur le téléphone, si la personne les active).
7. Assurer la sécurité du service (journaux techniques des hébergeurs).

### Bases légales (article 6)

| Finalités | Base légale | Pourquoi |
|---|---|---|
| 1 à 5 | Exécution du contrat (6.1.b) | La personne crée un compte et accepte les [conditions d'utilisation](../conditions.html) pour utiliser ces fonctions. |
| 6 | Consentement (6.1.a) | Activées par la personne depuis l'appli, désactivables à tout moment ([`auth.js`](../auth.js)). |
| 7 | Intérêt légitime (6.1.f) | Protéger le service et ses utilisateurs ; journaux limités et tenus par les hébergeurs. |

### Personnes concernées

Les membres inscrits, **à partir de 15 ans** (voir [section 9](#9-décisions-prises-et-mise-en-œuvre)).
Les acteurs, actrices, scénaristes et réalisateurs cités dans le catalogue : nom, rôle et photo publique, informations
professionnelles déjà rendues publiques par eux-mêmes ou par la production.

### Catégories de données

| Donnée | Où | Visible par | Remarque |
|---|---|---|---|
| E-mail, mot de passe (haché) | Supabase Auth | Personne (pas même l'éditrice pour le mot de passe) | Compte commun à plusieurs applis de l'éditrice (voir [section 6](#6-cas-particulier--un-compte-partagé-entre-plusieurs-applis)). |
| Âge déclaré (15 ans ou plus), version et date des conditions acceptées | Métadonnées du compte | Personne d'autre | Simple case à cocher : aucune date de naissance demandée. |
| Pseudo, biographie, photo de profil | `profils`, stockage privé `kdrama-avatars` | Les membres connectés | La photo est rangée dans le dossier de son propriétaire, seul à pouvoir l'écrire ; elle s'affiche par un lien temporaire (1 heure) ([`avatars.js`](../avatars.js)). |
| Visionnages, notes, dates, mention « chef-d'œuvre », listes « à voir », progression des dramas en cours | `mes_visionnages`, `mes_a_voir` | Les membres connectés | |
| Avis, commentaires, likes, abonnements, playlists | Tables `avis`, `*_comments`, `*_likes`, `abonnements`, `playlists_deezer` | Les membres connectés | |
| Tierlists | `tierlists`, `tierlist_items` | L'auteur seul si elle est privée ; **tout le monde, même sans compte, si elle est rendue publique** | **Privée par défaut** depuis le 29 novembre 2026 ; les tierlists créées avant gardent leur réglage. |
| Réponses aux quiz | `reponses_quiz` | **La seule personne concernée** | Les scores (`scores_quiz`, `scores_ost`) sont visibles des membres. |
| Suggestions de dramas | `suggestions_a_voir` | La personne qui l'envoie et celle qui la reçoit | |
| Impressions écrites pendant le visionnage (épisode, texte) | `impressions`, `impression_likes`, `impression_comments` | Les membres connectés ; **l'autrice seule** si elle choisit « Rien que pour moi » | Floutées pour qui n'est pas encore arrivé à cet épisode. |
| Blocages | `blocages` | **La personne qui bloque seule** (la personne bloquée n'est pas prévenue) | Empêchent, au niveau de la base, de suivre, suggérer, notifier et commenter. |
| Signalements (contenu visé, extrait, motif) | `signalements` | La personne qui signale et l'administration | Traités par l'administration : contenu retiré ou classé sans suite. |
| Notifications dans l'appli | `notifications_abonnements`, `notifications_interactions` | La personne concernée | |
| Abonnement aux notifications de l'appareil | `push_subscriptions` | La personne | Adresse technique fournie par le navigateur. |
| Clé TMDB (facultative) | **Navigateur de la personne uniquement** | Personne d'autre | Jamais envoyée à la base ([`catalogue.js`](../catalogue.js)). |

Aucune donnée sensible au sens de l'article 9 n'est demandée. Les champs libres (bio, avis, commentaires) pourraient en contenir
si un membre en saisit.

### Destinataires

- **Les membres connectés**, pour les données partagées ci-dessus.
- **Toute personne**, pour les tierlists rendues publiques.
- **Sous-traitants** (article 28), qui hébergent sans exploiter :

| Sous-traitant | Rôle | Localisation des données |
|---|---|---|
| Supabase | Base de données, comptes, fichiers, fonctions, envoi des e-mails de connexion (service intégré, vérifié le 30 novembre 2026) | Stockage dans l'Union européenne (Francfort, Allemagne) ; société américaine |
| GitHub (GitHub Pages) | Hébergement du site (fichiers statiques, sans données utilisateur) | États-Unis — adhérent au cadre de protection des données UE–États-Unis |
| Services de notification des navigateurs (Google, Apple, Mozilla) | Acheminement des notifications | Principalement États-Unis ; contenu chiffré (Web Push), ils ne peuvent pas le lire |

- **Services tiers chargés à la demande**, qui ne sont pas des sous-traitants : ils agissent pour leur propre compte, et seulement
  si la personne les déclenche.
  - **Deezer** : le lecteur ne se charge qu'après un clic, avec un avertissement sur ses cookies ([`ost.js`](../ost.js)).
  - **TMDB** : recherche d'affiches et de castings, lancée par la personne avec sa propre clé ; son navigateur contacte TMDB directement.

### Transferts hors Union européenne

- Hébergement du site par GitHub (États-Unis) : décision d'adéquation du cadre UE–États-Unis. Le site ne contient aucune donnée
  utilisateur ; seules les données techniques de connexion (adresse IP) transitent.
- Supabase stocke les données dans l'Union européenne, mais c'est une société américaine : un accès depuis les États-Unis
  (support, maintenance, demande d'une autorité) reste possible. Encadrement à vérifier dans son contrat de sous-traitance.
- Notifications : adresse technique de l'appareil et contenu chiffré, uniquement si la personne les active.
- Aucune requête vers Google Fonts ni vers un CDN : polices et bibliothèque Supabase sont hébergées avec le site
  ([`fonts/`](../fonts), [`vendor/`](../vendor)).

### Durées de conservation

| Donnée | Durée | Comment |
|---|---|---|
| Profil et tout ce qui en dépend | Jusqu'à « Supprimer mes données KDRAMAtic », et au plus **1 an sans connexion** (avertissement 1 mois avant) | Bouton du profil ([`sql/rgpd-suppression.sql`](../sql/rgpd-suppression.sql)) ; suppression des comptes inactifs : à mettre en place |
| Compte (e-mail, mot de passe) | Comme le profil, sauf s'il sert à une autre appli de l'éditrice | Voir [section 6](#6-cas-particulier--un-compte-partagé-entre-plusieurs-applis) |
| Photo de profil | Remplacée : l'ancienne est effacée. Effacée avec les données | [`catalogue.js`](../catalogue.js), [`compte.js`](../compte.js) |
| Notifications dans l'appli | **3 mois** | Effacement automatique chaque nuit ([`sql/notifications-conservation.sql`](../sql/notifications-conservation.sql)) |
| Dramas et casting ajoutés au catalogue commun | Sans limite | Contenu collectif, sans lien avec la personne qui l'a ajouté une fois ses données supprimées |
| Journaux techniques (adresse IP) | Durées fixées par les hébergeurs | Tenus par Supabase et GitHub, non exploités |

## 3. Protection des données dès la conception (article 25)

| Principe | Mesure | Où |
|---|---|---|
| Cloisonnement | Chaque table est protégée par des règles de sécurité au niveau des lignes (Row Level Security). Profils, visionnages, avis, commentaires, likes, abonnements et scores ne sont lisibles que par les membres connectés. | Base de données |
| Confidentialité par défaut | Toute nouvelle tierlist est privée tant que son auteur ne la rend pas publique. | [`tierlist.js`](../tierlist.js), valeur par défaut de la base |
| Confidentialité | Réponses aux quiz, notifications et abonnements aux notifications : visibles par la seule personne concernée ; suggestions : par l'expéditeur et le destinataire seulement. | Base de données |
| Chacun ses données | Chaque membre ne crée, modifie et supprime que ses propres contenus. | Base de données |
| Catalogue protégé | Les membres ajoutent et modifient les dramas et leur casting ; **seule l'administration peut en retirer** (fonction `kdrama_est_admin`). | Base de données, [`catalogue.js`](../catalogue.js) |
| Minimisation | Le compte ne contient que l'e-mail ; l'âge est une simple déclaration ; la clé TMDB reste dans le navigateur. | [`auth.js`](../auth.js), [`catalogue.js`](../catalogue.js) |
| Aucun service tiers au chargement | Polices et bibliothèques hébergées avec le site ; Deezer seulement à la demande. | [`style.css`](../style.css), [`index.html`](../index.html), [`ost.js`](../ost.js) |
| Aucune donnée personnelle dans le dépôt | Le code est public ; les données sont dans la base. | — |

Les règles d'accès sont définies dans la base et ne sont pas encore toutes versionnées dans ce dépôt (seule la fonction de suppression l'est).

## 4. Mesures de sécurité (article 32)

- Chiffrement des échanges (HTTPS) ; mots de passe hachés, jamais stockés en clair (Supabase Auth).
- Fonctions de la base en `security definer` avec `search_path` vide, pour éviter le détournement de leurs droits.
- Aucun traceur, aucun cookie publicitaire ni de mesure d'audience.

## 5. Droits des personnes (articles 15 à 21)

| Droit | Mise en œuvre |
|---|---|
| Accès et portabilité (15, 20) | Profil → **Télécharger mes données** : fichier JSON avec le compte et toutes les données KDRAMAtic de la personne ([`compte.js`](../compte.js)). Testé le 29 novembre 2026. |
| Rectification (16) | Chacun modifie directement son profil et ses contenus. |
| Effacement (17) | Profil → **Supprimer mes données KDRAMAtic**, immédiat, confirmation en écrivant SUPPRIMER. |
| Retrait du consentement (7.3) | Notifications désactivables à tout moment. |
| Opposition (21), limitation (18) | Sur demande à l'adresse de contact. |
| Information (13) | [Politique de confidentialité](../confidentialite.html), [conditions](../conditions.html) et [mentions légales](../mentions.html), accessibles sans compte. |

## 6. Cas particulier : un compte partagé entre plusieurs applis

Le projet Supabase de KDRAMAtic héberge aussi d'autres applis de l'éditrice : un même e-mail peut donc servir à plusieurs d'entre elles.
« Supprimer mes données KDRAMAtic » :

- **efface** le profil et, en cascade, tout ce qui en dépend (visionnages, listes, avis, tierlists, commentaires, likes, abonnements,
  scores, réponses aux quiz, playlists, notifications, abonnements aux notifications), ainsi que la collection d'acteurs, les suggestions
  envoyées et reçues, et la photo de profil ;
- **supprime aussi le compte** (e-mail et mot de passe) seulement si la base ne trouve aucune donnée de la personne dans une autre appli ;
  sinon, le compte reste pour ces autres applis.

Détail : [`sql/rgpd-suppression.sql`](../sql/rgpd-suppression.sql).

## 7. Analyse d'impact (article 35)

Au regard des neuf critères du CEPD (lignes directrices WP248) :

- **personnes vulnérables** : l'application est ouverte dès 15 ans, des mineurs peuvent donc s'inscrire ;
- pas d'évaluation au sens du critère : les scores de quiz sont un jeu, sans effet en dehors de l'appli ;
- pas de surveillance systématique, pas de données sensibles demandées, pas de traitement à grande échelle, pas de croisement de fichiers ;
- pas de technologie innovante ni de décision automatisée produisant des effets juridiques.

Un seul critère est rempli : une analyse d'impact ne paraît pas obligatoire (les lignes directrices la recommandent à partir de deux).
Elle est **[réalisée quand même](analyse-impact.md)**, à titre de bonne pratique (méthode CNIL), comme pour Planya.

## 8. Violation de données (articles 33 et 34)

En cas de violation : évaluation du risque, notification à la CNIL sous 72 heures si un risque existe, information des personnes
si le risque est élevé, et inscription au registre des violations. Les journaux de Supabase servent à l'analyse.

## 9. Décisions prises et mise en œuvre

| Sujet | Décision | État |
|---|---|---|
| Base légale principale | Exécution du contrat (6.1.b) | En place : [conditions d'utilisation](../conditions.html), acceptées à l'inscription (version et date conservées) |
| Notifications | Consentement (6.1.a), avec l'article 82 de la loi Informatique et Libertés pour l'accès à l'appareil | En place |
| Âge minimum | **15 ans** : âge à partir duquel un mineur peut consentir seul en France pour les services en ligne (article 8 du RGPD, article 45 de la loi Informatique et Libertés) ; case à cocher à l'inscription | En place |
| Visibilité des visionnages | Membres connectés seulement | En place |
| Deezer | Chargé seulement à la demande, avec avertissement | En place |
| Catalogue commun | Les membres ajoutent, seule l'administration retire | En place |
| Tierlists | **Privées par défaut**, publiques sur choix de l'auteur (article 25.2) | En place |
| Notifications dans l'appli | Effacées après 3 mois | En place |
| Signaler, bloquer, modérer | Menu ⋯ sur les profils, avis, impressions et commentaires ; blocage appliqué par la base ; écran « Signalements » pour l'administration ([`sql/moderation.sql`](../sql/moderation.sql)) | En place |
| Analyse d'impact | Non obligatoire, réalisée quand même | Validée le 30 novembre 2026 : [analyse d'impact](analyse-impact.md), avec un plan d'action |
| Photos de profil | Espace de stockage privé, membres connectés seulement ([`sql/avatars-prives.sql`](../sql/avatars-prives.sql)) | En place |
| Suppression | KDRAMAtic seulement ; le compte n'est supprimé que s'il ne sert nulle part ailleurs | En place |
| Comptes inactifs | Suppression après **1 an** sans connexion, avertissement 1 mois avant | À mettre en place |

À faire avant une ouverture large au public :

- **Adresse de contact dédiée** pour les demandes RGPD et les signalements.
- **E-mails de connexion** : le service intégré de Supabase limite fortement le nombre d'envois par heure et n'est pas prévu pour un service ouvert au public ; passer par un prestataire d'envoi (comme Brevo pour Planya) et l'ajouter aux sous-traitants.
- **Contrats de sous-traitance** (article 28) : accepter et archiver les DPA de Supabase et GitHub, et vérifier l'encadrement
  des transferts vers les États-Unis.

Ensuite :

- **Projet partagé** : la base de KDRAMAtic héberge d'autres applis, dont certaines ouvrent des tables aux visiteurs non connectés.
  Elles n'exposent pas les données de KDRAMAtic, mais un incident sur l'une concerne toute la base : séparer KDRAMAtic dans un projet
  dédié, ou au minimum fermer ces tables aux visiteurs non connectés (priorité 2 de l'[analyse d'impact](analyse-impact.md#4-plan-daction)).
