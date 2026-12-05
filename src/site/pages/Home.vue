<script setup lang="ts">
/**
 * L'accueil du site : la notation en quelques idées, chacune montrée par la vraie gravure, pour qui
 * commence ou recommence la musique, illustrée au piano. La comparaison détaillée avec la partition classique a sa page.
 */
import { ref } from "vue";
import type { LaneColors } from "../../app/score/colors.ts";
import { Button } from "../../app/ui/button";
import { CLAIR, CLAIR_SECTIONS, LANES, RULER, SCALE } from "../examples/pieces.ts";
import Engraving from "../examples/Engraving.vue";
import Example from "../examples/Example.vue";
import HeroKeyboard from "../examples/HeroKeyboard.vue";
import Source from "../examples/Source.vue";
import Actions from "../layout/Actions.vue";
import ButtonLink from "../layout/ButtonLink.vue";
import Caption from "../layout/Caption.vue";
import Idea from "../layout/Idea.vue";
import IdeaText from "../layout/IdeaText.vue";
import Lead from "../layout/Lead.vue";
import Page from "../layout/Page.vue";
import PartsBar from "../layout/PartsBar.vue";
import Prisma from "../layout/Prisma.vue";
import Section from "../layout/Section.vue";
import SiteFooter from "../layout/SiteFooter.vue";
import SiteHeader from "../layout/SiteHeader.vue";
import { APP } from "../layout/pages.ts";

/** Les parties de l'accueil, pour le bouton du haut sur un téléphone. */
const PARTS = [
  { id: "principe", label: "Le nombre, c'est la note" },
  { id: "octave", label: "L'octave, c'est la ligne" },
  { id: "temps", label: "Le temps se lit comme une règle" },
  { id: "premier-morceau", label: "Un premier morceau" },
  { id: "adapter", label: "Une partition qui s'adapte à vous" },
  { id: "vos-morceaux", label: "Vos morceaux" },
];

const PALETTES: { value: LaneColors; label: string }[] = [
  { value: "rainbow", label: "Arc-en-ciel" },
  { value: "muted", label: "Feutré" },
  { value: "none", label: "Blanc et gris" },
];

/** Le nom d'un réglage à essayer, sur sa ligne. */
const TRY_LABEL = "w-full text-[0.95rem] text-dim mt-1.5";

const colors = ref<LaneColors>("rainbow");
const ordered = ref(false);
const inline = ref(false);

const backToTop = () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
</script>

<template>
  <SiteHeader current="index" />
  <Page>
    <Section
      id="haut"
      first
      class="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 items-center narrow:grid-cols-[minmax(0,1fr)] narrow:gap-6"
    >
      <div>
        <h1>Une note, un nombre.</h1>
        <Lead
          >Prisma écrit la musique avec les douze notes de l'octave, numérotées de 1 à 12. Le nombre dit quelle note jouer, la ligne où il
          est écrit dit dans quelle octave, et le nombre de cases qu'il occupe dit combien de temps. Ni clés, ni dièses, ni bémols.</Lead
        >
        <Actions>
          <ButtonLink primary :href="APP">Ouvrir l'application</ButtonLink>
          <ButtonLink href="#principe">Voir comment ça marche</ButtonLink>
        </Actions>
      </div>
      <div>
        <HeroKeyboard />
        <Caption class="mt-2.5"
          >Sur un clavier, ça se voit : survolez ou touchez une touche, d'une octave à l'autre le même nombre tombe sous le même
          doigt.</Caption
        >
      </div>
    </Section>

    <Idea id="principe">
      <IdeaText>
        <h2>Le nombre, c'est la note</h2>
        <p>
          Les douze notes de l'octave, du <i>do</i> au <i>si</i>, demi-ton par demi-ton, sont numérotées de <Prisma>1</Prisma> à
          <Prisma>12</Prisma>. La gamme de <i>do</i> s'écrit <Prisma>1 3 5 6 8 10 12</Prisma> : au piano, les touches blanches ; les noires
          sont entre deux, <Prisma>2 4 7 9 11</Prisma>. Il n'y a rien d'autre à apprendre pour trouver une note.
        </p>
        <p>Le <i>fa dièse</i> et le <i>sol bémol</i>, deux noms pour une même note, sont ici un seul nombre : <Prisma>7</Prisma>.</p>
      </IdeaText>
      <Example :text="SCALE" label="La gamme de do, de 1 à 12, puis le 1 de l'octave du dessus" />
    </Idea>

    <Idea id="octave">
      <IdeaText>
        <h2>L'octave, c'est la ligne</h2>
        <p>
          Chaque ligne de notes porte le numéro de son octave, compté depuis celle du <i>do</i> central : <Prisma>0</Prisma>, puis
          <Prisma>+1</Prisma> au-dessus, <Prisma>-1</Prisma> au-dessous. Sur la partition, chaque octave a son couloir, toujours de la même
          couleur.
        </p>
        <p>Ici, le même <Prisma>5</Prisma> (le <i>mi</i>) dans quatre octaves, du grave à l'aigu.</p>
      </IdeaText>
      <Example :text="LANES" label="Le même 5 dans les octaves -2, -1, 0 et +1" />
    </Idea>

    <Idea id="temps">
      <IdeaText>
        <h2>Le temps se lit comme une règle</h2>
        <p>
          Au-dessus des notes, la règle de comptage donne les temps de la mesure. Une note commence sur sa case et dure tant qu'un trait la
          prolonge. Un temps peut se couper en deux cases pour des notes plus rapides.
        </p>
        <p>Pas de rondes, de croches, de points ou de liaisons de durée à déchiffrer et à calculer : la durée se voit à sa place.</p>
      </IdeaText>
      <Example :text="RULER" label="Une note de deux temps, deux notes d'un demi-temps, une note d'un temps" />
    </Idea>

    <Idea id="premier-morceau" kind="wide">
      <IdeaText>
        <h2>Un premier morceau</h2>
        <p>
          <i>Au clair de la lune</i>, sur deux portées : au piano, une par main. En haut, le texte tel qu'on le tape ; en dessous, la
          partition que l'application en tire. Les deux disent exactement la même chose.
        </p>
      </IdeaText>
      <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Source :text="CLAIR" :header="false" />
        <Engraving :text="CLAIR" :scale="1.25" label="Au clair de la lune, gravé" />
      </div>
      <IdeaText>
        <p>
          Pas besoin d'être un as de la mise en forme : une barre <Prisma>|</Prisma> entre les cases, une ligne par octave, trois tirets
          <Prisma>---</Prisma> entre deux portées. L'éditeur s'occupe du reste : il prolonge la règle et ouvre les lignes de notes, barres
          comprises, en gardant les colonnes alignées. Et le texte se lit déjà comme la partition : chaque colonne est un temps.
        </p>
      </IdeaText>
    </Idea>

    <Idea id="adapter" kind="wide">
      <IdeaText>
        <h2>Une partition qui s'adapte à vous</h2>
        <p>
          Le texte dit ce qu'on joue ; la façon de le montrer, elle, se règle. La même partition peut s'afficher de plusieurs façons sans
          que rien ne change à ce qu'elle dit. Quelques-uns des réglages de l'application :
        </p>
        <ul>
          <li>Les couleurs des octaves : vives, douces, ou en blanc et gris pour l'impression.</li>
          <li>
            Les notes ordonnées : dans une mesure, chaque note prend sa propre ligne, la plus aiguë au-dessus, et la mélodie monte et
            descend sous vos yeux.
          </li>
          <li>
            Les sections à la ligne : un morceau découpé en parties (A, B…) se lit comme une chanson. Chaque partie est écrite une fois et
            commence sa propre ligne ; l'ordre de jeu, ici <Prisma>A A B A</Prisma>, est écrit en tête. Ou bien à la suite, pour une
            partition plus courte.
          </li>
          <li>
            Les accords d'accompagnement par leur nom Prisma (<Prisma>10:m</Prisma> pour <i>la</i> mineur), leurs notes (<Prisma
              >10 1 5</Prisma
            >), ou les deux ; ou par leur nom anglais (<i>Am</i>), pour qui le connaît.
          </li>
          <li>
            Une portée à la fois : coupez le son de celle que vous jouez (une main au piano, votre voix dans le chœur), l'application joue
            les autres.
          </li>
          <li>L'écoute au tempo de votre choix, avec un métronome, et la partition qui suit le curseur.</li>
          <li>
            La lecture focalisée : l'écran ne montre que deux lignes de la partition, celle qu'on joue et la suivante, toujours aux mêmes
            places. Quand on finit l'une, l'autre est déjà là, et la ligne jouée laisse place à celle d'après, reprises comprises : ni page
            à tourner, ni défilement.
          </li>
          <li>Et quand la lecture devient facile : doigtés masqués, couleurs neutres, cases étroites, lignes serrées.</li>
        </ul>
        <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Essayer trois réglages">
          <span :class="TRY_LABEL">Couleurs</span>
          <Button
            v-for="palette in PALETTES"
            :key="palette.value"
            variant="outline"
            size="sm"
            :pressed="colors === palette.value"
            @click="colors = palette.value"
          >
            {{ palette.label }}
          </Button>
          <span :class="TRY_LABEL">Place des notes</span>
          <Button variant="outline" size="sm" :pressed="!ordered" @click="ordered = false">En haut</Button>
          <Button variant="outline" size="sm" :pressed="ordered" @click="ordered = true">Ordonnées</Button>
          <span :class="TRY_LABEL">Sections</span>
          <Button variant="outline" size="sm" :pressed="!inline" @click="inline = false">À la ligne</Button>
          <Button variant="outline" size="sm" :pressed="inline" @click="inline = true">À la suite</Button>
        </div>
      </IdeaText>
      <Example
        :text="CLAIR_SECTIONS"
        :scale="1.25"
        :options="{ laneColors: colors, notePosition: ordered ? 'ordered' : 'top', sections: inline ? 'inline' : 'newLine' }"
        label="Au clair de la lune en entier, avec les réglages choisis"
      />
    </Idea>

    <Idea id="vos-morceaux">
      <IdeaText>
        <h2>Vos morceaux</h2>
        <p>
          Importez un fichier MusicXML, exporté de MuseScore par exemple : l'application l'écrit en Prisma. Ou tapez le vôtre : l'éditeur
          complète ce que vous écrivez, souligne les erreurs, et un double-clic sur la partition retouche une note. Et dans l'autre sens, un
          morceau s'exporte en MusicXML, pour l'ouvrir en partition classique.
        </p>
        <p>
          Vous connaissez déjà la partition classique ?
          <a href="comparaison.html">Voyez ce que Prisma garde, ce qu'il retire, et ce qu'il perd.</a>
        </p>
        <p>
          Vous jouez de la guitare ou de la basse ? Prisma les écrit comme une tablature, posée sur la règle du temps :
          <a href="guitare.html">voyez ce qu'elle y gagne</a>.
        </p>
      </IdeaText>
    </Idea>

    <Section class="text-center">
      <h2>Essayez avec un morceau que vous aimez.</h2>
      <ButtonLink primary :href="APP">Ouvrir l'application</ButtonLink>
      <Caption class="mt-3.5"
        >Pour commencer, <a href="apprendre.html">apprenez pas à pas</a> ; pour tout savoir,
        <a href="reference.html">consultez la référence</a>.</Caption
      >
    </Section>
  </Page>
  <PartsBar :parts="PARTS" start="haut" back-label="Retour en haut de la page" @back="backToTop" />
  <SiteFooter current="index" />
</template>
