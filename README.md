# KDRAMAtic — 내 드라마 일지

Carnet de dramas coréens partagé entre membres : visionnages et notes, listes « à voir », avis, tierlists, quiz,
abonnements et commentaires. Application web (PWA) en JavaScript sans framework, avec [Supabase](https://supabase.com)
pour les comptes et la base de données.

En ligne : https://marine-data.github.io/kdrama/

## Protection des données

Le [registre des traitements](docs/protection-des-donnees.md) et l'[analyse d'impact](docs/analyse-impact.md) détaillent les données, les bases légales, les durées de conservation et ce qui reste à mettre en place.

- **Pages légales** : [conditions d'utilisation](conditions.html), [politique de confidentialité](confidentialite.html), [mentions légales](mentions.html).
- **Droits intégrés** : depuis son profil, chacun peut télécharger toutes ses données (JSON) et les supprimer.
  La suppression efface le profil et tout ce qui en dépend ; le compte, partagé avec d'autres applis, n'est supprimé que s'il ne sert à rien d'autre
  ([`sql/rgpd-suppression.sql`](sql/rgpd-suppression.sql)).
- **Cloisonnement** : profils, visionnages, avis et commentaires ne sont visibles que des membres connectés ; seules les tierlists rendues publiques
  sont visibles sans compte.
- **Catalogue commun protégé** : les membres complètent le catalogue des dramas et des castings ; seule l'administration peut en retirer.
- **Aucun service tiers au chargement** : polices et bibliothèque Supabase hébergées avec le site. Le lecteur Deezer ne se charge qu'à la demande.
- **Aucune donnée personnelle dans ce dépôt.**
