# KDRAMAtic — Analyse d'impact relative à la protection des données (AIPD)

Analyse menée selon la méthode de la CNIL (guides « PIA » : contexte, principes fondamentaux, risques, validation).
Elle n'est pas obligatoire pour KDRAMAtic (voir le [registre, §7](protection-des-donnees.md#7-analyse-dimpact-article-35)) :
elle est réalisée volontairement, pour identifier les risques résiduels et décider des mesures à ajouter.

*Novembre 2026. À réexaminer à chaque nouvelle fonction importante et au moins une fois par an.*

---

## 1. Contexte

### Le traitement

KDRAMAtic est un carnet de dramas coréens partagé : chacun note ce qu'il a vu et veut voir, publie des avis et des tierlists,
suit d'autres membres, commente, joue aux quiz et complète un catalogue commun. Application gratuite, éditée par une personne
physique à titre non commercial, ouverte dès 15 ans. L'inscription est libre : toute personne qui crée un compte devient membre.

### Cycle de vie des données

| Étape | Ce qui se passe |
|---|---|
| Collecte | Saisie par les membres eux-mêmes (aucune collecte automatique, aucune géolocalisation) |
| Stockage | Base PostgreSQL et stockage de fichiers chez Supabase (Union européenne, Francfort), dans un projet partagé avec d'autres applis de l'éditrice |
| Accès | Règles de sécurité au niveau des lignes : membres connectés, ou la seule personne concernée selon la donnée |
| Diffusion | Aux membres connectés ; tierlists rendues publiques visibles de tous ; aucun partage avec des tiers, aucune publicité |
| Suppression | Par la personne (contenus, « Supprimer mes données KDRAMAtic ») ; notifications après 3 mois ; comptes inactifs après 1 an (décidé, en cours de mise en place) |

### Supports

Navigateur du membre (site statique hébergé par GitHub Pages) ; Supabase (base, comptes, fichiers, e-mails de connexion) ;
services de notification des navigateurs (si activés) ; Deezer et TMDB, seulement à la demande du membre.

## 2. Principes fondamentaux

### Proportionnalité et nécessité

| Principe | Évaluation |
|---|---|
| Finalités déterminées, explicites, légitimes | Oui : tenir et partager un carnet de dramas ([registre, §2](protection-des-donnees.md)). |
| Bases légales | Contrat (6.1.b) pour le service, consentement (6.1.a) pour les notifications, intérêt légitime (6.1.f) pour les journaux techniques. |
| Minimisation | Compte limité à l'e-mail ; pseudo libre ; âge simplement déclaré (aucune date de naissance) ; clé TMDB gardée dans le navigateur. |
| Exactitude | Chacun corrige ses propres données. |
| Durées de conservation | Définies pour chaque catégorie ([registre](protection-des-donnees.md)). |

### Droits des personnes

| Droit | Mesure | Appréciation |
|---|---|---|
| Information | Conditions, politique de confidentialité et mentions légales accessibles sans compte | Satisfaisant |
| Accès, portabilité | Téléchargement de toutes ses données depuis son profil | Satisfaisant (testé) |
| Rectification, effacement | Directement dans l'application ; « Supprimer mes données KDRAMAtic » immédiat | Satisfaisant |
| Opposition, limitation, signalement | Par e-mail à l'éditrice | **Adresse de contact à créer** |
| Sous-traitance | Supabase, GitHub | **Contrats (DPA) à accepter et archiver** |
| Transferts | GitHub (cadre UE–États-Unis) ; Supabase, société américaine avec stockage dans l'UE | **Encadrement à vérifier** |

## 3. Risques

Échelle CNIL : 1 négligeable, 2 limitée, 3 importante, 4 maximale. Gravité et vraisemblance sont estimées **après** les
mesures déjà en place.

### Sources de risque

- Un membre mal intentionné : l'inscription étant libre, « membre connecté » ne veut pas dire « personne connue ».
- Une personne extérieure qui vole les identifiants d'un membre.
- Une faille dans une autre appli hébergée dans le même projet Supabase (certaines ouvrent des tables aux visiteurs non connectés).
- Un sous-traitant, ou une autorité étrangère qui demande l'accès aux données.
- L'éditrice elle-même, qui a un accès administrateur à la base.
- Une panne, une erreur de manipulation ou une suppression accidentelle.

### Risque 1 — Contact non désiré et exposition des membres, notamment mineurs

| | |
|---|---|
| Impacts | Commentaires blessants, harcèlement, sollicitations d'un adulte envers un membre de 15 à 17 ans ; exposition de goûts, d'habitudes de visionnage et d'une photo à des inconnus. |
| Menaces | Un membre suit, commente, envoie des suggestions ; il lit le profil, la bio, la photo et l'historique de visionnage de tout autre membre. |
| Mesures en place | Contenus réservés aux membres connectés ; photos de profil dans un espace privé ; tierlists privées par défaut ; aucune messagerie privée ; conditions interdisant harcèlement et contenus illicites ; conseil de ne pas mettre son nom complet en pseudo ; suppression de toutes ses données à tout moment. |
| Gravité | **3 — importante** : pour un mineur, un contact malveillant peut avoir des conséquences sérieuses. |
| Vraisemblance | **2 — limitée** : petite communauté, pas de messagerie privée ; mais **aucun bouton de signalement ni de blocage** dans l'appli, et le signalement par e-mail attend une adresse de contact. |

### Risque 2 — Accès illégitime aux données

| | |
|---|---|
| Impacts | Lecture des profils, de l'activité et de l'adresse e-mail des membres par une personne non autorisée. |
| Menaces | Connexion avec le compte d'un membre ; contournement de l'appli pour lire la base ; faille dans une autre appli du même projet ; accès par un sous-traitant. |
| Mesures en place | Règles de sécurité au niveau des lignes sur chaque table ; aucun accès anonyme aux données des membres (hors tierlists publiques) ; e-mails jamais exposés aux autres membres ; mots de passe hachés ; HTTPS ; aucun traceur ni service tiers au chargement. |
| Gravité | **2 — limitée** : pas de données sensibles demandées ; les données de visionnage sont déjà visibles des membres. |
| Vraisemblance | **2 — limitée** : les règles d'accès ont été vérifiées dans la base ; le partage du projet avec d'autres applis élargit cependant la surface d'attaque. |

### Risque 3 — Modification non désirée des données

| | |
|---|---|
| Impacts | Catalogue commun faussé (titre, casting, affiche ou photo d'acteur remplacés par un contenu inapproprié). |
| Menaces | Un membre modifie une fiche du catalogue (tous les membres en ont le droit, par choix de fonctionnement collectif). |
| Mesures en place | Seule l'administration peut retirer un drama, une entrée « à voir » ou un casting ; chacun ne modifie que ses propres contenus personnels. |
| Gravité | **1 — négligeable** : contenu collectif sans donnée personnelle des membres, rectifiable. |
| Vraisemblance | **2 — limitée** : **aucun historique** des modifications du catalogue. |

### Risque 4 — Disparition des données

| | |
|---|---|
| Impacts | Perte du carnet d'un membre (des années de visionnages et de notes). |
| Menaces | Erreur de manipulation dans la base, partagée avec d'autres applis ; panne ou incident chez l'hébergeur ; suppression par le membre lui-même. |
| Mesures en place | Confirmation écrite (« SUPPRIMER ») avant l'effacement ; téléchargement de ses données à tout moment. |
| Gravité | **2 — limitée** : perte gênante, sans atteinte durable aux personnes. |
| Vraisemblance | **2 — limitée** : l'offre gratuite de l'hébergeur ne comprend pas de sauvegarde que l'éditrice puisse restaurer. |

### Cartographie

| | Vraisemblance 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| **Gravité 4** | | | | |
| **Gravité 3** | | Contact non désiré | | |
| **Gravité 2** | | Accès illégitime, Disparition | | |
| **Gravité 1** | | Modification | | |

Aucun risque n'atteint le niveau « maximal ». Le contact non désiré envers des membres mineurs est le risque principal : il justifie
les mesures de priorité 1.

## 4. Plan d'action

| Priorité | Mesure | Risque réduit |
|---|---|---|
| 1 | **Adresse de contact** pour les signalements et les demandes, affichée dans l'appli | Contact non désiré, tous |
| 1 | **Signaler** un commentaire ou un profil, et **bloquer** un membre (il ne peut plus suivre, commenter ni suggérer) | Contact non désiré |
| 1 | **Modération par l'administration** : retirer un commentaire, un avis ou une photo depuis l'appli | Contact non désiré |
| 2 | **Profil privé** au choix : visionnages et listes visibles des seuls abonnés acceptés | Contact non désiré, accès illégitime |
| 2 | **Sauvegarde régulière** des données de KDRAMAtic, chiffrée, conservée hors de l'hébergeur avec une durée limitée | Disparition |
| 2 | **Séparer KDRAMAtic des autres applis** (projet Supabase dédié), ou au minimum fermer aux visiteurs non connectés les tables des autres applis | Accès illégitime |
| 3 | Historique des modifications du catalogue | Modification |
| 3 | Contrats de sous-traitance, encadrement des transferts, procédure de gestion des violations (voir [registre, §9](protection-des-donnees.md#9-décisions-prises-et-mise-en-œuvre)) | Tous |

## 5. Validation

| | |
|---|---|
| Avis de la responsable du traitement | Risques résiduels acceptables pour la communauté actuelle. Les mesures de priorité 1 (adresse de contact, signalement et blocage, modération depuis l'appli) seront en place avant toute ouverture large au public. Validé le 30 novembre 2026. |
| Avis des personnes concernées (article 35.9) | Non recueilli à ce stade. À faire auprès des membres actuels. |
| Prochain réexamen | À l'ajout d'une messagerie privée ou de nouvelles fonctions sociales, et au plus tard en novembre 2027. |
