# Direction artistique de KDRAMAtic

KDRAMAtic mêle deux univers : le carnet rétro en pixels (titres en Press Start 2P, coins de 3 px, bordures de 2 px, ombres décalées) et l'esthétique des dramas historiques de l'époque Joseon. Ce document fixe ce qui fait l'identité visuelle de l'appli, pour que chaque nouvelle idée la respecte.

## Les règles

1. **Partir des scènes des dramas.** Chaque dessin naît d'une image précise vue dans un drama historique (une scène, une lumière, un objet), pas d'un motif « coréen » générique.
2. **La lumière est le sujet.** Soleil couchant, clair de lune sur l'eau, rayons entre les pins, lueur d'une lanterne : c'est elle qui donne l'émotion.
3. **Pas de personnages détaillés.** Les personnes sont absentes, ou en silhouette, de dos, et petites. Jamais de visages ni de corps dessinés en détail.
4. **Délicat, jamais criard.** Traits fins, couleurs douces, pas d'aplats bruyants. Les décors ne passent jamais sous un texte.
5. **Un dessin = un rôle.** Chaque illustration accompagne un moment précis de l'appli. Rien n'est ajouté « pour décorer » : un décor qui prend de la place sans rien apporter est retiré.
6. **Un mouvement doux et rare.** Une seule animation lente par moment ; elle s'arrête si le téléphone demande de réduire les animations.
7. **Garder les couleurs de l'appli.** La palette ci-dessous ne change pas ; les illustrations y ajoutent seulement leurs propres tons (rouge soleil, verts des pins, bleu nuit).

## Les illustrations et leur place

| Moment | Illustration | Fichier |
|---|---|---|
| Icône de l'appli | L'homme au gat, de dos, devant le soleil couchant sur la mer | `images/logo.svg`, `icons/*-v4.png` |
| Ouverture, le jour | La balançoire au-dessus du toit de hanok, entre les pins ; elle se balance | `images/balancoire.svg` |
| Ouverture, de 20 h à 6 h | La barque sous la pleine lune, lanterne allumée, eau qui scintille | `images/nuit-lac.svg` |
| Connexion et inscription | La forêt de pins dans la lumière, la balançoire vide qui part haut | `images/foret-balancoire.svg` |
| En-tête du carnet | Deux grues blanches brodées en vol, dans le coin libre | `images/grues.svg` |
| Liste vide | Branche de prunier avec un petit oiseau | `images/branche-oiseau.svg` |
| Un drama devient chef-d'œuvre | Grand éventail de papier qui se déplie (prunier, soleil rouge, nuages, paillettes d'or), pétales qui tombent | `images/eventail.svg`, `eventail.js` |
| Notifications | Lanterne de papier sur son poteau : éteinte quand tout est lu, allumée et vacillante quand il y a du nouveau | `LANTERNE_SVG` dans `main.js` |
| Conversation entre amies sur un drama | Ciel rose pâle à la lumière chaude, bord de toit de hanok ; la première neige tombe une fois quand personne n'a encore écrit (scène de My Dearest) | `images/conversation-toit.svg` |
| Profil d'une amie, « Vous deux » | Col de hanbok croisé, jade et liseré blanc : là où vos goûts se croisent | `images/col-croise.svg` |
| « Vous deux » sans drama en commun | Aube sur la mer, une épée plantée seule dans le sable mouillé, ruban blanc à la garde, reflet (scène de My Dearest, sans personnage) | `images/aube-mer.svg` |
| Nouveautés (lanterne, notifications, messages des amies) | Fleur de cerisier rose, pétales à encoche ; sur la lanterne, le chiffre dans son cœur blanc | `images/cerisier.svg`, `images/cerisier-badge.svg` |
| Visages des acteurs et actrices | Médaillon : photo ronde sertie d'un filet blanc et d'un anneau rose pour un rôle principal, bleu pâle pour un second rôle | `.medaillon-principal`, `style.css` |
| Photo d'une personne absente | Branche de prunier sur un rond de papier hanji | `PRUNIER_SVG` dans `casting.js` |
| Drama en cours (carte) | Fil de soie rose ; une perle de jade avance d'épisode en épisode jusqu'au nœud maedeup rouge, la fin | `filSoieHtml` dans `catalogue.js` |
| Seconds rôles, « A travaillé avec » | Médaillons enfilés sur un fil de soie, comme les perles d'un norigae | `.fil-de-soie` |
| Portrait d'une personne, rôles principaux d'une fiche | La lumière du soir en bandes rose, pêche et or derrière les photos | `LUMIERE_SOIR_SVG` dans `casting.js` |
| Ses dramas (fiche d'une personne) | Rouleaux suspendus : l'affiche tenue par deux baguettes de bois ; sceau bleu profond rond = vu (avec ma note), sceau céladon carré = en cours (avec l'épisode), étiquette de papier = à voir | `.pf-rouleau`, `.pf-sceau` |
| Tendances, « Ton année en saisons » | Un motif par saison sur chaque mois : prunier (hiver), cerisier (printemps), lotus (été), érable (automne) ; la case se teinte de rose selon le nombre de dramas | `images/saison-*.svg` |

## Boutons et menus

Les emojis génériques sont remplacés par des icônes dessinées à l'encre, d'un trait fin, avec une touche de rose (fichier `icones.js`).

| Élément | Dessin |
|---|---|
| Menu « Mon carnet » | Cahier relié à la coréenne, points de couture, étiquette rose |
| Menu « Communauté » | Deux maisons de hanok, portes roses |
| Menu « Jeux » | Cerf-volant coréen percé d'un rond, deux queues roses |
| Quiz | Rouleau et pinceau |
| OST Challenge | Cithare gayageum |
| Tierlists | Trois rangs ouverts par un petit sceau |
| Ma collection | Pendentif norigae |
| Lecteur de musique | Tambour janggu |
| Mention chef-d'œuvre | Petit éventail ouvert, à la place de la couronne |
| Bouton d'ajout | Sceau de pierre rouge, croix gravée, qui s'enfonce comme un tampon |
| Fenêtres du bas | Nœud rouge maedeup en haut, ouverture qui se déroule comme un rouleau |

## Palette de l'appli

| Rôle | Couleur |
|---|---|
| Encre (texte) | `#2b3a55` |
| Papier (fond) | `#dceaf8` |
| Sceau (rose) | `#e07a96` |
| Céladon | `#6fb8b0` |
| Or | `#e3b94f` |
| Bleu profond | `#3f5f96` |

Tons propres aux illustrations : rouge soleil `#c8423a`, nuages en bandes rose `#f3c1c0`, pêche `#f5b48e` et jaune `#f6d98c`, verts des pins `#2f5e44` à `#a9cc8a`, bois `#9a7552`, ardoise des tuiles `#6b7f98`, nuit `#16314a` à `#2a5d6c`.

## Ce qui a été écarté

- Les motifs bruyants : bandes dancheong, comète, ligne de bois.
- Tout changement des couleurs de l'appli (fond hanji, nouvelle palette).
- Les décors sans rôle : rangée de tuiles sous l'en-tête, reflets de soie dans l'en-tête.
- Les personnages dessinés en détail (couple en hanbok, silhouette à genoux dans la mer).
- Un fond d'en-tête qui change le soir.
- L'ornement rouge de coiffe comme marque de nouveauté : illisible en petit, remplacé par la fleur de cerisier.
- La fenêtre ronde de hanok (cadre de bois à croisillons) autour des photos.
- Le sceau rouge pour un drama vu : remplacé par le bleu profond de l'appli.

## Côté technique

- Illustrations en SVG dans `images/`, sans image extérieure.
- Chaque nouveau fichier est ajouté à la liste `APP_SHELL` de `sw.js`, et le nom du cache est augmenté à chaque changement.
- Toute animation a sa variante `prefers-reduced-motion`.
- Pour un nouveau logo, changer le suffixe des fichiers d'icônes (`-v4`, `-v5`…) pour que les téléphones le rechargent.
