# Prisma

Prisma est une notation musicale chromatique : chaque note de l'octave porte un nombre de 1 à 12, chaque octave a son couloir, et le temps se lit sur une règle de comptage. Ce dépôt contient tout ce qui la fait vivre :

- le **format texte** `.prisma`, décrit exactement dans [FORMAT.md](FORMAT.md) ;
- l'**application** de gravure et d'écoute, dans le navigateur ;
- le **site** qui présente la notation et l'apprend ;
- un **outil en ligne de commande** (import et export MusicXML, remise en page, vérification).

Pour lire et jouer en Prisma, c'est [REFERENCE.md](REFERENCE.md). Ce document-ci s'adresse à qui veut comprendre le code ou y contribuer. Ce qui est fait et ce qui reste à faire est dans [ROADMAP.md](ROADMAP.md).

## Lancer, construire, tester

Il faut Node.js 22.18 ou plus récent (l'outil en ligne de commande s'exécute directement en TypeScript).

```sh
pnpm install
pnpm dev        # le site sur http://localhost:5173/, l'application sur /app/
pnpm test       # les tests (Vitest)
pnpm typecheck  # la vérification des types (vue-tsc)
pnpm lint       # les règles du code (ESLint)
pnpm format     # la mise en forme (Prettier)
pnpm build      # vue-tsc, puis le site et l'application dans dist/
pnpm preview    # sert dist/ pour l'essayer
pnpm e2e        # les tests de comportement dans le navigateur (Playwright)
pnpm visual     # le banc de captures (Playwright), voir Tests
```

L'outil en ligne de commande :

```sh
pnpm prisma import morceau.musicxml -o morceau.prisma   # MusicXML → .prisma
pnpm prisma export morceau.prisma -o morceau.musicxml   # .prisma → MusicXML (--reprises : en reprises et en cases)
pnpm prisma format morceau.prisma -o propre.prisma      # remet en page (--largeur 96 par défaut)
pnpm prisma check morceau.prisma                        # signale la première erreur, ligne et colonne
```

Sous Windows, préférez `-o` à une redirection `>` : PowerShell n'écrit pas toujours en UTF-8.

## Du texte aux pages

```
 MusicXML ──► core/musicxml.ts ───────────────┐
                                              ▼
 texte .prisma ──► core/prisma-parse.ts ──► Score (core/model.ts)
       ▲                                      │
       │             ┌────────────────────────┼───────────────────────────┐
       │             ▼                        ▼                           ▼
       │      core/layout.ts     app/playback/performance.ts       core/layout.ts
       │      (mesures en mm)         (le déroulé joué)            (en caractères)
       │             │                        │                           │
       │             ▼                        ▼                           ▼
       │   app/score/engrave.ts    app/playback/player.ts       core/prisma-write.ts
       │        (pages A4)                 (smplr)                        │
       │             │                                                    │
       │             ▼                                                    │
       │  app/score/PageView.vue                                          │
       │      (pages en SVG)                                              │
       └──────────────────────────────────────────────────────────────────┘
```

### Le modèle (`core/model.ts`)

Un morceau lu est un `Score` : ses parties et portées, ses temps, ses notes, et tout ce qui les accompagne (petites notes, nuances, soufflets, liaisons, pédale, paroles, accords, sections et ordre de jeu). Il ne sait rien de la mise en page.

Le temps se compte en **ticks** depuis le début du morceau, avec une valeur fixe par temps, `TICKS_PER_BEAT = 2880`, quelle que soit la mesure : le temps d'un 4/4 et celui d'un 6/8 valent tous deux 2880. Ce nombre est divisible par 2⁶, 3² et 5 : doubles croches, triolets dans une mesure composée et quintolets tombent sur des valeurs entières, sans fraction ni arrondi.

Une note est une hauteur MIDI ; le nombre Prisma (1 à 12) et le couloir d'octave (`0` pour celle du do central) s'en déduisent (`core/pitch.ts`).

Une partie de guitare ou de basse a ses **cordes** (`Part.strings`, `core/strings.ts`) : leur accordage et le capo. Ses couloirs sont alors des cordes, et ses nombres des cases. Chaque note garde sa hauteur MIDI, pour l'écoute et l'export, et porte en plus sa corde (`Note.string`) : le choix de la corde est écrit dans le texte, il ne se déduit pas. La case se recalcule (la hauteur, moins la corde à vide et le capo). Un MusicXML importé avec sa tablature (une portée en clé `TAB`) garde ses cordes, et la partition classique qui la double est laissée de côté ; seul un MusicXML sans tablature reçoit des cordes choisies par l'application, par le doigté de la conversion. Les techniques des cordes sont des champs de la note (`dead`, `harmonic`, `slide`, `bend`, `release`), le médiator une articulation (`down`, `up`), l'étouffé de la paume et le vibrato des `Effect` d'une voix, qui durent comme un soufflet ; à l'écoute, `performance.ts` les change en notes que les sons savent jouer. Les grilles d'accords de la ligne `@c` (`core/shapes.ts`) : écrites après le nom (`10:m=x02210`), ou cherchées, la plus simple qui joue l'accord sur la guitare du morceau. La conversion (`core/convert.ts`, Partition › Convertir pour la guitare ou la basse…) fait d'une partie quelconque une partie à cordes : ses portées réunies, ses notes rendues jouables (octave voisine, accords réduits), puis mises sur des cordes par le doigté le moins coûteux sur tout le morceau (`fingerStrings`, une programmation dynamique sur les attaques).

### La lecture (`core/prisma-parse.ts`)

Le texte se lit système par système. Les sauts de ligne sont libres : l'instant de chaque note se reconstitue à partir des règles de comptage, si bien qu'un même morceau peut s'écrire à n'importe quelle largeur. Une erreur est une `PrismaError` qui porte sa ligne et sa colonne.

Le lecteur s'arrête à la première erreur. Pour l'éditeur, `core/errors.ts` les trouve toutes en une passe : il met de côté le système fautif et relit la suite, sans rapporter les erreurs qui ne sont que des suites de la première. L'en-tête (`core/frontmatter.ts`) est un petit sous-ensemble de YAML, une clé par ligne, lu sans dépendance.

### La mise en page (`core/layout.ts`)

Le cœur du projet. Le moteur découpe le morceau en **systèmes** qui tiennent dans une largeur donnée, puis calcule pour chacun ses colonnes, ses lignes et le contenu de chaque case. Il ne connaît que des unités de largeur, et c'est volontaire : on lui donne des mesures en **caractères** pour écrire le texte (`core/prisma-write.ts`), en **millimètres** pour graver la partition (`app/engrave.ts`). Le texte et la partition sortent donc du même calcul : ils ont les mêmes systèmes, les mêmes alignements, et ne peuvent pas diverger.

### La gravure (`app/score/engrave.ts`, `app/score/geometry.ts`, `app/score/PageView.vue`)

`engrave` place les systèmes sur des pages A4 (toutes les dimensions en millimètres), et `PageView` les dessine en SVG, un composant par élément dessiné (`system/` : la règle, les accords, les onglets d'octave, une ligne de notes et ses cases à technique, les barres, les liaisons, les paroles, les nuances, la pédale, les marques de structure ; les calculs d'un système dans `system/system.ts`). Ce que le dessin calcule sans framework ni navigateur est dans `geometry.ts`, testé à part : les tracés des ondulations (trille, arpège), les largeurs des barres et des indications, la case jouée à un instant ou cliquée à une abscisse, les mesures d'un système et la hauteur du curseur. Le même dessin sert à l'écran, à l'impression (une page gravée tient exactement sur une feuille), aux aperçus de la bibliothèque et aux exemples de la référence et du site. La couleur ne porte jamais seule l'information : la partition reste lisible imprimée en noir et blanc.

### L'écoute (`app/playback/performance.ts`, `app/playback/player.ts`)

`performance.ts` déroule le morceau tel qu'il se joue : reprises et ordre des sections, puis chaque note placée sur ce déroulé. Il y a donc deux échelles de temps : l'instant du morceau (sa place sur la partition) et l'instant joué (depuis le début de l'écoute) ; une mesure reprise a un instant du morceau et deux instants joués. Les nuances deviennent des intensités (`dynamics.ts`), la pédale allonge les notes qu'elle tient (`pedal.ts`) ; petites notes, trilles, arpèges, points d'orgue et articulations sont réalisés au même endroit.

`playedBars` en tire les mesures dans l'ordre où elles se jouent, pour la piste de lecture (`Progress.vue`, sous la barre) : où en est la lecture, en mesures et en temps, et s'y placer. `player.ts` joue ce déroulé avec [smplr](https://github.com/danigb/smplr) : un piano échantillonné, et des sons General MIDI pour les autres instruments, chargés à la première écoute qui les demande. Il publie l'instant joué ; la partition s'en sert pour son curseur, et la suit (`follow.ts`, `glide.ts`). Le métronome est un son enregistré (CC0) fourni avec l'application. Un passage de travail (`practice.ts`) se prend aussi sur ce déroulé, en mesures jouées : il court donc sur plusieurs sections sans ambiguïté pour une mesure reprise ; le lecteur s'y tient, et en boucle programme les tours l'un après l'autre, sans trou.

### L'import MusicXML (`core/musicxml.ts`)

Un MusicXML « score-partwise » devient un `Score`, que `writePrisma` écrit aussitôt en texte : c'est ce texte qu'on retrouve dans l'éditeur, et c'est lui qui est ensuite lu pour graver et jouer, comme un `.prisma` ouvert (`app/render.ts`). Le texte reste ainsi la seule source, même pour un morceau importé. La structure est d'abord déroulée (reprises, cases, D.C., D.S., coda, Fine), puis redécoupée en sections et en ordre de jeu : Prisma ne garde que des reprises simples. Les liaisons de prolongation sont fusionnées, les mesures composées comptées en temps pointés, les instruments transpositeurs ramenés à la hauteur qui sonne.

### L'export MusicXML (`core/musicxml-export.ts`)

Le chemin inverse, pour ouvrir un morceau dans MuseScore ou un autre logiciel (Fichier › Exporter en MusicXML…, ou l'outil en ligne de commande). La partition classique demande ce que Prisma a retiré, et l'export le reconstitue : le nom des notes et l'armure d'après la tonalité (`key`, ou celle que les notes font deviner) ; les figures de durée, une note qui passe une barre ou qu'aucune figure ne rend devenant des notes liées, un temps coupé en 3 (5, 6, 7) un triolet (un quintolet…) ; les voix, des notes de même début et même fin formant un accord ; la clé de chaque portée, d'après ses notes ; une partie de guitare ou de basse, en partition et en tablature (une portée en clé `TAB`, avec son accordage, son capo, la corde et la case de chaque note). Les reprises s'écrivent en barres de reprise. Un ordre de jeu, que MusicXML ne sait pas dire, est déroulé, chaque section marquée de sa lettre (un repère de répétition) ; en option (la fenêtre de l'export, ou `--reprises`), il s'écrit quand c'est possible en reprises et en cases 1 et 2, comme une partition classique (avec ou sans la lettre de chaque section), et se déroule pour le reste. Dans les deux cas, l'import retrouve l'ordre : une section dont le repère revient avec les mêmes mesures n'est gardée qu'une fois, et l'on retrouve sections et ordre. Le fichier suit le schéma MusicXML 4.0.

## L'application (`src/app/`)

Une application Vue 3 : ses composants s'écrivent en `<script setup lang="ts">`, l'état partagé dans des stores Pinia, les utilitaires du navigateur pris dans VueUse. `App.vue` assemble l'ensemble : la barre (`Toolbar.vue`, ses menus dans `menus.ts`), l'éditeur à gauche, les pages à droite, la bibliothèque, la référence, les options, les outils ; il ne tient que les panneaux ouverts et le mode, et branche ce que chaque domaine tient, en composables : le morceau ouvert et son fichier (`files/useDocument`), le partage par un lien (`files/useShare`) et par un QR code (`files/useQrCode`), les réglages (`options/settings.ts`, un store Pinia : les options générales, celles du morceau ouvert et celles qui s'en déduisent ; `useSettingsAutosave` les enregistre à côté du morceau), la vue de la partition (`score/useView`, `usePreviewScroll`, `useTextMark`), l'écoute du morceau (`playback/usePieceSound`), la retouche (`retouch/useRetouch`, et celle d'un temps, `retouch/useBeatRetouch`), les erreurs et la conversion (`editor/useErrors`, `useConversion`), les raccourcis (`useShortcuts`). Le lecteur et le suivi de la lecture (`playback/player.ts`, `score/follow.ts`) ne dépendent pas de Vue : `useExternal` en fait des refs, mises à jour à chaque changement (`playback/state.ts`). Le reste est rangé par domaine : `editor/` (l'éditeur, la complétion, la conversion pour la guitare, la languette, la barre de glissé, la barre des erreurs), `score/` (la gravure, les pages et leurs couches vivantes : le curseur de lecture, les zones où un clic place la lecture, le cadre du texte ; la lecture focalisée), `playback/` (l'écoute, le métronome, la piste, le passage de travail et sa mémoire, `playback/usePractice`), `tools/` (le tiroir des outils et le métronome seul : sa mesure, `tools/meter.ts`, son ordonnanceur hors de Vue, `tools/beater.ts`, qui partage le contexte audio du lecteur, et ses réglages, `tools/useMetronomeTool`), `retouch/`, `files/` (Nouveau, Ouvrir et Enregistrer, l'export, le dépôt d'un fichier ; le nom d'un morceau jamais enregistré, tiré de son titre, `files/naming.ts`), `library/` (sa source, `useLibrarySource`, séparée de son affichage), `options/` (le panneau, en petits composants de ligne ; la portée choisie, générales ou partition, leur parvient par `provide`, `options/scope.ts`), `reference/`, `about/` (À propos : la version, les nouveautés), et `ui/`, les éléments d'interface partagés.

- **L'éditeur** (`editor/SourceEditor.vue`) est CodeMirror 6. Sa coloration (`sourceColors.ts`) est un `ViewPlugin` plutôt qu'une grammaire : le format est fait de colonnes alignées, plus simple à lire ligne à ligne qu'à décrire par une grammaire. Les erreurs viennent de `parseErrors`, soulignées par le `linter` de CodeMirror. La barre de statut dit ce que pointe le curseur (`core/inspect.ts`).
- **La complétion** (`editor/completion.ts`) propose ce qui peut s'écrire à la place du curseur ; `complete.ts` l'écrit sans casser l'alignement, en élargissant au besoin une case sur toutes les lignes du système.
- **De la partition au texte** : un clic sur la partition place le curseur sur le signe cliqué (`core/locate.ts`), et le signe sous le curseur est encadré sur la partition (`score/textMark.ts`). La partition refait ses propres systèmes, le texte a les siens : un signe s'y retrouve par son instant, sa portée, son octave et ce qui est écrit dans sa case, le texte étant relu avec indulgence.
- **La retouche sur place** (`retouch/`) : un double-clic sur une case change sa note, sa durée, son octave, ses ajouts ; sur une corde, sa case (de 0 à 24, chacune nommée), sa durée si la corde est libre, et sa corde : une autre corde choisie montre ses cases (celle du même son marquée), et la case choisie y place la note, avec ses tenues ; comme sur l'instrument, elle coupe ce qui sonnait encore sur cette corde et s'arrête à la note suivante. Un double-clic sur la règle retouche le temps : le détailler, le refermer (`editor/beat.ts`, qui réécrit le temps sur toutes les lignes du système ; la complétion s'en sert aussi). La retouche est une réécriture du texte, comme une frappe : Ctrl+Z la défait.
- **Les fichiers** (`files/files.ts`, `files/stored.ts`, `library/`) : avec Chrome et Edge, l'API File System Access réécrit le fichier ouvert et donne accès à un dossier de morceaux, la bibliothèque. Ailleurs, on ouvre par le sélecteur de fichiers et on enregistre par un téléchargement. Rien n'est copié dans le navigateur : le disque reste la seule référence. L'application ne connaît qu'un fichier et un dossier où qu'ils soient (`StoredFile`, `StoredFolder` : lire, réécrire, trouver un fichier par son nom) ; la bibliothèque, qu'une source (`LibrarySource` : son accès, ses fichiers), dont elle lit les titres et les réglages (`scan`). Deux sources : un dossier du disque (`library/diskLibrary.ts`), et le dossier de l'app sur pCloud (`library/pcloudLibrary.ts`, sur `library/pcloud.ts` : la connexion OAuth depuis le navigateur, le jeton gardé dans le navigateur et passé en paramètre, les appels de l'API), lu en un seul appel, sous-dossiers compris ; pCloud refusant de donner un fichier à une page web, la lecture passe par un relais du site, sans mémoire (`src/server/pcloudFile.ts` : une fonction Netlify, `netlify/functions/pcloud-file.ts`, servie aussi par `pnpm dev` et `pnpm preview`) ; la liste et l'écriture vont directement du navigateur à pCloud ; la source choisie est retenue (`library/sources.ts`). `scan` lit six fichiers à la fois. L'identifiant de l'app chez pCloud (`VITE_PCLOUD_CLIENT_ID`) est dans `.env` en local, hors du dépôt (`.env.example` en donne la liste), et dans les variables d'environnement de Netlify en ligne ; sans lui, la bibliothèque ne propose pas pCloud. Une variable `VITE_…` finit dans le code du navigateur : un secret ne porte jamais ce préfixe et ne sert qu'au relais du serveur. Le banc simule l'API de pCloud (`page.route`), les tests aussi (`library/__tests__/pcloud.test.ts`).
- **Le partage par un lien** (`files/share.ts`, `files/useShare.ts`, `files/ReceivedDialog.vue`, `files/ImportLinkDialog.vue`) : le morceau, son nom et les options de son rendu (pas les réglages de l'écoute : tempo choisi, portées muettes, instruments, volumes), en JSON compressé aux clés d'une lettre (`CompressionStream`, *deflate*) puis en base64 sans signe gênant, dans le fragment de l'adresse (`app/#p=…`), que le navigateur n'envoie jamais au serveur. Le lien est tenu prêt à chaque changement : Safari ne partage (`navigator.share`) et ne copie qu'aussitôt après le geste. Un lien s'ouvre, ou se colle (Fichier › Importer un lien) ; reçu, le morceau s'ouvre tel quel ou s'enregistre d'abord à la racine de la source de la bibliothèque.
- **Le partage par un QR code** (`files/qrCode.ts`, `files/useQrCode.ts`, `files/QrCodeDialog.vue`) : le lien de partage tenu prêt, en QR code (la bibliothèque `qrcode`, chargée à la première demande), au niveau de correction le plus bas (L) pour le code le moins dense. Ses modules deviennent un tracé SVG, dessiné dans la fenêtre et, avec l'option `qrCode`, dans un cartouche en fin de partition (`score/QrCard.vue` ; `QR_CARD`, `qrCardSize` et la gravure, `score/engrave.ts`, lui font sa place après le dernier système, sur une nouvelle page s'il le faut ; sa taille suit le nombre de modules du code, 0,46 mm chacun, que `App.vue` passe à `engravePages`) ; l'image téléchargée est un PNG. Un test relit le code tracé (`jsqr`) et retrouve le lien.
- **Les réglages** : les options générales sont gardées dans le navigateur (`options/options.ts`) ; celles d'un morceau (tempo, portées muettes, instrument et volume de chaque partie, rendu) dans un fichier `.json` à côté de lui (`options/piece.ts`), pour que la partition reste propre à diffuser. Ce fichier et le lien de partage portent une version : quand une option change de nom, la version monte, et une version ancienne se lit encore, ses options sous leurs noms d'aujourd'hui (`renamedOptions`), car un lien envoyé ou un QR code imprimé ne se réécrit pas.
- **L'application installable et hors ligne** (PWA, `vite-plugin-pwa` dans `vite.config.ts`, `ui/useAppUpdate.ts`) : le manifeste, les icônes (`public/icons/`, tirées du logo) et un service worker, généré au build, qui garde le site et l'application (précache), puis les polices et les échantillons des instruments à leur premier usage (CacheFirst). Pas de page de repli : une adresse inconnue va au serveur, qui répond par la page 404. Une nouvelle version attend qu'on la prenne : le bouton « Mettre à jour » de la barre. En développement (`pnpm dev`, le banc), pas de service worker.
- **Les aperçus** de la bibliothèque sont gravés dans un worker (`library/thumbs.worker.ts`) et gardés en cache (`library/thumbs.ts`).
- **La version et les nouveautés** (`about/`) : la version est celle de `package.json` (semver), le commit celui que donne Netlify (`COMMIT_REF`) ou git, gravés au build (`__VERSION__`, `__COMMIT__` dans `vite.config.ts`). `CHANGELOG.md` dit, pour le musicien, ce qui change à chaque version ; Aide › À propos… le montre, et s'ouvre de lui-même une fois après une mise à jour (la dernière version vue est gardée dans le navigateur). Un test vérifie que les nouveautés commencent par la version de `package.json`.

- **La référence** (`reference/ReferenceView.vue`) affiche `REFERENCE.md` : chaque exemple ` ```prisma ` y est gravé par le vrai moteur. Elle ne peut donc pas montrer une gravure périmée. Ses liens vers une page du site s'ouvrent dans un nouvel onglet, sans quitter le morceau.

## Le site (`src/site/`)

Cinq pages à la racine (`index.html`, `apprendre.html`, `reference.html`, `guitare.html`, `comparaison.html`), l'application dans `app/`. Le site est construit avec l'application, dans le même `vite build`, et réutilise ses composants : chaque exemple est gravé par le moteur, et la page Référence est le composant de l'application. Les pages sont dans `pages/`, ce qui les met en forme (le haut et le bas, les idées, « Sur cette page », les boutons) dans `layout/`, les exemples et leurs morceaux dans `examples/`. `examples/Example.vue` montre au choix la partition ou le texte d'un exemple, copiable d'un clic. Ce qu'une page répète (une étape d'Apprendre, une idée de Guitare, une ligne du tableau de la comparaison) est un petit composant de sa page, dont le texte passe par un slot. Les liens du site vers une partie de la référence (`pages/referenceLinks.ts`) sont vérifiés par un test.

Chaque page est écrite en HTML au build, pour se lire sans JavaScript (moteurs de recherche, agents) : après `vite build`, `scripts/prerender.ts` construit `render.ts` pour Node et met le HTML de chaque page dans son élément racine. Dans le navigateur, `main.ts` reprend ce HTML (l'hydratation de Vue) au lieu de le refaire ; en développement, la page arrive vide et Vue l'écrit. La page écrite au build ne connaît ni l'écran ni le navigateur : ce qui en dépend (la taille de l'écran, ce que montre `window`) attend que la page soit reprise (`useMounted`), sinon le HTML et Vue ne s'accordent plus. L'application (`app/`) n'est pas concernée. Un test rend chaque page comme au build (`__tests__/render.test.ts`). La page `404.html`, que Netlify sert pour toute adresse inconnue, est une page du site comme les autres (`pages/NotFound.vue`) ; elle part de la racine (`<base href="/">`), quelle que soit l'adresse demandée.

Ce que le site dit aux moteurs de recherche et aux agents (`agents/`) : ses pages publiées et son adresse (`agents/site.ts`) ; `scripts/prerender.ts` ajoute à l'en-tête de chaque page son adresse canonique, sa version Markdown, son aperçu au partage (Open Graph) et, pour l'accueil, ce qu'est Prisma en données structurées (`agents/head.ts`) ; il écrit à côté de chaque page sa version Markdown (`apprendre.md`…, `agents/markdown.ts` : le texte de la page, ses exemples dans leur écriture Prisma, sans les boutons ni les dessins), la référence et le format tels qu'ils sont écrits (`reference.md`, `format.md`), et les deux ensemble dans `llms-full.txt`. Une page demandée en Markdown (`Accept: text/markdown`) reçoit sa version .md : une fonction Netlify en périphérie (`netlify/edge-functions/markdown.ts`, sa logique dans `src/server/markdownForAgents.ts`). Écrits à la main, dans `public/` : `robots.txt` (le site ouvert à tous, les robots des IA nommés, l'entraînement permis par `Content-Signal`), `sitemap.xml`, `llms.txt` (le résumé du site pour les agents) et `_headers` (les en-têtes `Link` vers ces textes, et leur type). Des tests vérifient qu'ils suivent les pages publiées (`agents/__tests__/published.test.ts`).

## Choix techniques

- **TypeScript partout, sans étape de compilation pour le code Node** : les types sont « effaçables » (`erasableSyntaxOnly`), si bien que Node exécute directement l'outil en ligne de commande.
- **`core/` ne dépend de rien d'autre** : ni de Vue, ni du navigateur. Il sert à l'application, au site, à l'outil en ligne de commande et aux tests.
- **Peu de dépendances** : Vue, Pinia et VueUse, CodeMirror, smplr (le son), fast-xml-parser (MusicXML), marked (la référence), Tailwind (les styles), shadcn-vue sur Reka UI (le comportement des menus, des fenêtres et des petits panneaux : le clavier, le focus, Échap et le clic ailleurs, une place tenue dans l'écran). Ses composants sont ajoutés par sa ligne de commande (`pnpm dlx shadcn-vue@latest add <composant>`, réglée par `components.json`) dans `app/ui/`, un répertoire par composant, et utilisés tels quels, avec leur allure ; leurs jetons (`primary`, `accent`, `muted`, `border`…) sont pris dans notre palette (`src/tailwind.css`), dont les noms ne les recouvrent pas (`brand`, la couleur de Prisma ; `dim`, le texte discret). L'en-tête, la mise en page et la gravure sont faits à la main.
- **Les styles en classes Tailwind**, posées sur les composants, avec des couleurs et des polices communes à l'application et au site (`src/tailwind.css` : `text-ink`, `bg-panel`, `border-line`, `text-brand`, `font-mono`…, une seule palette, dans `@theme` ; pour le CSS qui reste, `var(--color-ink)`…) ; ce que plusieurs écrans partagent est un composant, qui porte son style, un par fichier (sa cuisine interne, non exportée, avec lui), une famille par répertoire : dans `app/ui/`, `dialog/` (`FormDialog`, `Choices`, `SelectField`…, sur le dialogue de shadcn-vue), `popover/` (`PopoverPanel`, `PopoverChoices`…, sur son popover), `dropdown-menu/`, `keyboard/`, `button/` (le `Button` de shadcn-vue, à bascule s'il le faut ; les retours), `button-group/` (des boutons collés), `menu/` (`MenuBar` : la barre des menus, qu'on parcourt au survol et aux flèches ; un seul « Menu » quand la place manque, où un titre choisi montre ses actions à la place des titres), `Logo` (le logo, `public/icons/logo.svg`, qui sert aussi d'icône aux onglets), `ContentsMenu` (les parties d'une page sous un bouton : la référence sur un écran étroit, les pages du site) ; dans `site/layout/`, `Page`, `Section`, `PartsBar`, `Prisma` (l'écriture Prisma dans le texte), `ButtonLink`, `Idea`, `Caption`… Le CSS qui reste vit avec son composant : le thème de l'éditeur dans `EditorView.theme` (CodeMirror le limite à l'éditeur), la page gravée et son impression dans `score/page.css` (sa taille dépend de l'ajustement de la partition, l'impression passe par `@page`), la référence, du Markdown rendu, reçoit ses classes de son rendu (`reference/markdown.ts`) ; la mise en page de la vue principale (l'éditeur ou la partition, le glissé de la barre, le repli sur un écran étroit) et le tableau de la comparaison sont en classes. Le CSS est rangé en couches (`@layer theme, base, components, utilities`) : les classes de Tailwind passent par-dessus, sans `!important`. Le *preflight* de Tailwind remet les éléments à zéro ; la couche `base` ne redonne que ce qui sert partout : le gras des titres, la main sur ce qui se clique, et, pour le texte courant (la référence, les pages du site), les paragraphes, les liens soulignés et les listes. L'allure des boutons est celle du composant `Button`, l'écriture Prisma celle du composant `Prisma`. La page elle-même (sa police, ses couleurs, sa hauteur) est dans les classes de `<body>`. Le contour du clavier d'un bouton est celui de `:focus-visible` (au clavier, pas après un clic) ; une fenêtre ouverte au clavier met le focus sur son premier champ, à la souris sur elle-même (`ui/keyboardModality.ts`). Une classe de CSS ne doit pas porter le nom d'une classe de Tailwind (`fixed`, `hidden`…) : Tailwind la prendrait pour la sienne.
- **Le texte est la source** : la partition, l'écoute, la barre de statut et la retouche en découlent. La retouche écrit dans le texte, elle ne modifie jamais la partition directement.
- **Pas de compatibilité ascendante** : quand le format change, l'ancienne écriture n'est plus lue. La version du format est écrite dans l'en-tête (`format: 1`).
- **Un signe, un sens** : dans le format, un signe ne veut dire qu'une chose. C'est ce qui guide le choix de chaque nouveau signe.

## Tests

`pnpm test` lance Vitest. Chaque test vit à côté de ce qu'il vérifie, dans le dossier `__tests__` du domaine, un fichier par sujet. Dans `core/__tests__/` : les règles du format (`format`), les reprises et les sections, l'import et l'export MusicXML (avec la Gymnopédie n° 1 de Satie en exemple ; l'export fait l'aller-retour de la Gymnopédie et de chaque exemple de la référence), l'expression (nuances, soufflets, liaisons, articulations, point d'orgue, doigtés), les ornements, la pédale, les accords, les paroles, les portées et parties, les instruments, la tonalité, les cordes (`strings`), leurs techniques et leurs grilles (`shapes`), les erreurs, ce que montre le curseur (`inspect`, `locate`), et les exemples de la référence. Dans `app/*/__tests__/` : l'écoute (déroulé, intensités, pédale, métronome, tempo), la complétion, la retouche, la bibliothèque et pCloud, le partage, les réglages d'un morceau, les nouveautés. `tests/` ne garde que ce qui sert à tous : les fichiers d'exemple (`fixtures/`), les aides (`support/` : un petit générateur de MusicXML, l'aller-retour par le texte, l'application ouverte dans un état connu), les tests de comportement (`e2e/`) et le banc de captures (`visual/`).

`reference.test.ts` vérifie chaque exemple de la référence : il doit se lire sans erreur et être écrit exactement comme l'application l'écrirait. La documentation ne peut donc pas montrer un exemple faux ou mal mis en forme.

Les tests de comportement (`pnpm e2e`, Playwright, `tests/e2e/`) ouvrent l'application et le site dans Chromium et vérifient ce qu'ils font par ce qu'ils montrent : les éléments s'y trouvent par leur rôle et leur nom (`getByRole("button", { name: "Options" })`), comme les trouverait un lecteur d'écran, jamais par une classe CSS. Un fichier par domaine (`layout`, `menus`, `files`, `library`, `options`, `playback`, `retouch`, `editor`, `about`, `site`) ; ils ne dépendent pas du framework, et vérifient le même comportement avant et après une refonte.

Le banc de captures (`pnpm visual`, Playwright, `tests/visual/`) photographie chaque page du site (au bureau et sur un téléphone), les écrans et panneaux de l'application (au bureau, et quelques-uns sur une tablette et un téléphone, à la souris et au doigt), et la gravure d'un petit corpus, en impression comprise, et compare chaque capture pixel à pixel à sa référence, au niveau de couleur près : Chromium y est lancé pour rendre chaque fois les mêmes pixels (voir `playwright.config.ts`). Il sert aux refontes qui ne doivent rien changer à l'œil : les références se prennent sur le code de départ, dans un `git worktree` à côté, puis le code modifié s'y compare.

```sh
pnpm exec playwright install chromium        # une fois
git worktree add ../prisma-reference HEAD   # le code de départ (pnpm install dedans)
VISUAL_ROOT=../prisma-reference pnpm visual:reference
pnpm visual                                 # les écarts : test-results/report
```

Sous PowerShell : `$env:VISUAL_ROOT = "../prisma-reference"; pnpm visual:reference`, puis `Remove-Item Env:VISUAL_ROOT`. Les captures et les écarts restent hors du dépôt.

## Contribuer

- Lancez `pnpm typecheck`, `pnpm lint` et `pnpm test` avant de proposer un changement.
- Un changement du format se reporte dans [FORMAT.md](FORMAT.md) (la grammaire exacte) et dans [REFERENCE.md](REFERENCE.md) (pour le musicien), avec un exemple quand c'est utile : le test de la référence le vérifiera.
- Le code, ses commentaires et la documentation sont en français ; les clés de l'en-tête et les noms d'instruments sont en anglais, comme les noms d'accords.
- Les messages de commit sont en anglais, au format conventionnel : `feat(editor): …`, `fix(app): …`, avec si besoin une liste de tirets.
- Les fichiers sont en UTF-8, avec des fins de ligne LF, imposées à l'extraction par `.gitattributes`.
- Les textes destinés à l'utilisateur, dans l'application comme sur le site, le vouvoient.
- Un changement que l'utilisateur voit monte la version dans `package.json` (semver : le dernier nombre pour une correction, celui du milieu pour une nouveauté) et ajoute ses lignes dans [CHANGELOG.md](CHANGELOG.md), pour le musicien, sous un titre `## 0.4.0 — 6 novembre 2026`.
