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
