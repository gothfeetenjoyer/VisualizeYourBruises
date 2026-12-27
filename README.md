# Visualize Your Bruises

Un atelier libre et gratuit pour faire bouger tes images avec le son, dans le navigateur. Rien à installer, pas de compte : tes images restent sur ton ordinateur.

**Ouvrir l'atelier : https://gothfeetenjoyer.github.io/VisualizeYourBruises/**

![L'atelier : un visage en points, ses effets à gauche, ses réglages à droite, le son et les scènes en bas](docs/atelier.webp)

## Ce qu'on y fait

- **Poser une image** : glisse un fichier sur la page (photo, dessin, GIF, vidéo), colle-la, ou filme avec la caméra. On peut enlever le fond, gommer, recadrer, dessiner, écrire des mots.
- **Changer d'image sans rien refaire** : « remplacer », dans les trois points d'un calque, ou un fichier posé sur ce calque. Ses effets, ses réglages et sa place restent.
- **Choisir un look** : 37 presets d'effets tout prêts, rangés par ambiance. Ils sont montrés sur ton image avant que tu choisisses.
- **Aller plus loin** : 42 effets à empiler, 12 motifs sans image, 11 fusions, et presque tous les réglages se branchent sur le son (kick, basse, acide, charley, clap, voix, drop, ou une bande que tu dessines).
- **Choisir à quoi chaque effet réagit** : à côté de son nom, l'effet dit quel son il suit. Touche ce nom pour en prendre un autre.
- **Ranger à la souris** : les calques, les effets et les scènes se glissent pour changer d'ordre. Un effet se glisse aussi sur un autre calque (avec Ctrl : une copie), et un son se glisse sur le réglage ou l'effet qui doit le suivre.
- **Garder tes looks** : une chaîne d'effets réglée à ton goût devient un preset à toi. Un calque entier se garde aussi, avec ses effets, pour tes autres projets.
- **Changer de scène** : à la main avec les touches 1 à 9, toutes seules (de 4 à 64 mesures), ou au drop. Quatre passages : fondu, grain, fumée, fondre.
- **Montrer et exporter** : plein écran, fenêtre à part, film avec le son, image en 4K, projet dans un fichier.

## Pendant un set, à côté de « mes sets »

La page n'utilise **jamais le MIDI**. Elle écoute seulement l'entrée audio USB, donc « mes sets » garde le MIDI du FM-1 pour lui.

1. Branche le FM-1 en USB et ouvre « mes sets » comme d'habitude.
2. Ouvre l'atelier dans un deuxième onglet. En bas à gauche, choisis « FM-1 en USB » comme son et autorise le micro. La page s'en souvient la fois d'après.
3. Clique sur « exporter », puis « cet onglet » : il ne reste que l'image. Partage cet onglet, puis retourne sur « mes sets ». L'image continue de bouger tant que l'onglet est partagé.

Si la page entend mal un des sons, touche son nom en bas à gauche (kick, basse, acide, charley, clap ou voix) et règle sa sensibilité. L'entrée USB du FM-1 est plus précise qu'un micro posé dans la pièce.

Le menu du son dit le retard de l'écoute, mesuré sur ton ordinateur (Chrome et Edge). S'il dépasse 45 millièmes de seconde, la page le rattrape toute seule.

Pour un projecteur ou un deuxième écran, prends plutôt « fenêtre à part » et garde cette fenêtre visible : un navigateur arrête de dessiner ce qui est entièrement caché.

## L'écoute, mesurée

La page reconnaît les sons avec un petit réseau de neurones entraîné pour ça, qui tourne dans ton navigateur. Beaucoup d'outils similaires regardent plutôt si le volume saute dans une bande de fréquences. Les deux méthodes ont écouté les mêmes 40 minutes : TAWA dans un simulateur, avec des kicks coupés, KICK VAR, des drops et des filtres.

Chaque case dit « trouvés / justes », en %. Trouvés : sur 100 sons joués, combien sont vus. Justes : sur 100 sons annoncés, combien sont vrais.

<!-- banc -->
| son | outils similaires | cette page |
| --- | --- | --- |
| kick | 80,5 / 47,2 | **99,8 / 99,8** |
| clap | 83,1 / 32,2 | **99,1 / 99,8** |
| charley | 94,6 / 68,1 | **99,6 / 99,8** |
| basse | 92,9 / 36,9 | **98,5 / 97,8** |
| acide | 93,3 / 65,0 | **98,2 / 97,9** |
| retard du kick, la moitié du temps | 61 ms | **11 ms** |

Les kicks, selon le moment (trouvés) :

| moment | outils similaires | cette page |
| --- | --- | --- |
| kick régulier | 93,6 | **99,9** |
| kicks ajoutés (KICK VAR) | 75,0 | **99,9** |
| montée du drop | 74,5 | **99,8** |
| rouleaux | 58,9 | **99,4** |
| retour du kick après une coupure | 76,0 | **98,8** |

Les progrès, version par version :

| version | kick | clap | charley | basse | acide |
| --- | --- | --- | --- | --- | --- |
| 1.4 | 99,8 / 99,8 | 99,1 / 99,8 | 99,6 / 99,8 | 98,5 / 97,8 | 98,2 / 97,9 |
| 1.3 | 99,8 / 99,7 | 98,9 / 99,8 | 99,6 / 99,7 | 98,1 / 98,2 | 98,2 / 97,5 |
| 1.2 | 63,1 / 90,5 | 76,9 / 93,8 | 95,9 / 77,8 | 91,5 / 68,8 | 93,7 / 76,6 |
| 1.1 | 62,3 / 91,6 | 76,9 / 93,8 | 95,9 / 77,8 | 91,5 / 68,8 | 93,7 / 76,6 |

Vingt-cinq minutes jouées comme un set, avec le kick coupé puis remis en fin de phrase et KICK VAR :

| kick | trouvés / justes | faux kicks en 10 minutes | kicks ratés en 10 minutes |
| --- | --- | --- | --- |
| version 1.4 | 99,7 / 99,8 | 4,1 | 6,4 |
| version 1.3 | 99,7 / 99,7 | 7,1 | 7,5 |
| version 1.2 | 62,6 / 92,0 | 119,7 | 818,4 |
| version 1.1 | 62,2 / 92,5 | 111,0 | 825,6 |
| outils similaires | 77,8 / 57,6 | 1251,9 | 484,3 |
<!-- /banc -->

Ce qu'il faut savoir pour lire ces chiffres :

- La méthode « outils similaires » a été refaite d'après l'un d'eux, avec les seuils et les bandes qui lui réussissent le mieux sur ce test. En direct, il n'a pas de détecteur de basse ni d'acide : c'est sa meilleure bande de fréquences qui compte ici.
- Notre réseau a appris sur d'autres morceaux de TAWA, donc il joue à domicile. Ces 40 minutes et les 25 autres n'ont jamais servi à l'entraîner, et ses seuils sont choisis sur d'autres morceaux. Pour la version 1.4, elles ont fait refuser un premier réglage, qui ratait trop de retours de kick.
- Le retard est celui de la reconnaissance seule : l'entrée audio et l'écran ajoutent le leur.
- Le test se fait avec un son direct, comme l'entrée USB. Avec un micro posé dans la pièce, il se trompe plus, surtout sur l'acide.
- De la 1.3 à la 1.4, trois chiffres baissent un peu : les basses justes, les retours de kick (2 ratés sur 167) et le retard, 1 ms de plus. C'est le prix des faux kicks en moins.
- Le tableau est refait à chaque nouvel entraînement, sur les mêmes minutes.

## Raccourcis

| touche | ce qu'elle fait |
| --- | --- |
| 1 à 9 | aller à une scène |
| P | en scène : l'image seule, en plein écran |
| N | noir |
| espace | figer l'image |
| T | taper le tempo |
| R | filmer, arrêter |
| C, E | ajouter un calque, un effet |
| tab | cacher tout sauf l'image |

La liste complète est dans la page, bouton « raccourcis ».

## Les flashs

L'option « flashs doux » est allumée au départ : elle limite les éclairs à trois par seconde. Certaines images qui clignotent peuvent déclencher une crise d'épilepsie, pense à prévenir ton public.

## Pour le code

Du JavaScript sans outil de construction : la page s'ouvre telle quelle.

```
node tests/serve.mjs 8080          # puis http://localhost:8080/
node --test 'tests/*.test.mjs'     # l'écoute du son, les presets, les fichiers de projet
node tests/shaders.mjs             # chaque effet est dessiné et change l'image (Playwright)
node tests/site.mjs                # le parcours complet dans un vrai navigateur (Playwright)
```

`CLAUDE.md` explique comment c'est rangé.

## Licences

Le code et les images d'exemple sont sous licence MIT (`LICENSE`) : tu peux tout reprendre et modifier. Les polices sont sous leur propre licence libre, dans `fonts/licences`.
