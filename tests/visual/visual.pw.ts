/**
 * Les scènes du banc de captures (voir playwright.config.ts) : chaque page du site, au bureau et
 * sur un téléphone ; les écrans et panneaux de l'application ; la gravure d'un petit corpus, à
 * plusieurs réglages et à l'impression. Chaque scène part d'un état connu : le texte, les options
 * et la vue sont posés avant le chargement.
 */
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  CLAIR_SECTIONS,
  DESKTOP,
  GREENSLEEVES_CHORDS,
  GYMNOPEDIE,
  GYMNOPEDIE_XML,
  PHONE,
  SCALE,
  TABLET,
  TECHNIQUES,
  chooseMenu,
  connectPcloud,
  fakePcloud,
  openApp,
  provideFolder,
  retouchAt,
  settle,
} from "../support/app.ts";
import { laneTint } from "../../src/app/score/colors.ts";

/** Les dates des fichiers de la bibliothèque (qui changent) : effacées, sans toucher à la place qu'elles prennent. */
const hideDates = (page: Page) =>
  page
    .getByText(/^\d{2}\/\d{2}\/\d{4}$/)
    .evaluateAll((dates) => dates.forEach((date) => ((date as HTMLElement).style.color = "transparent")));

// le site
// chaque page, entière, au bureau et sur un téléphone
for (const [name, size] of [
  ["bureau", DESKTOP],
  ["telephone", PHONE],
] as const)
  for (const pagePath of ["index", "apprendre", "reference", "guitare", "comparaison", "404"])
    test(`site ${pagePath} ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(`/${pagePath}.html`);
      await settle(page);
      await expect(page).toHaveScreenshot(`site-${pagePath}-${name}.png`, { fullPage: true });
    });

// sur un téléphone, les pages du site sous le bouton du haut
test(`site menu telephone`, async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/apprendre.html");
  await settle(page);
  await page.getByRole("button", { name: "Pages du site" }).click();
  await expect(page).toHaveScreenshot("site-menu-telephone.png");
  // un clic ailleurs le ferme
  await page.mouse.click(20, 600);
  await expect(page.getByRole("menu")).toHaveCount(0);
});

// l'accueil, plus bas que son haut : ses parties sous le bouton fixé en haut, et le retour en haut
for (const [name, size] of [
  ["bureau", DESKTOP],
  ["telephone", PHONE],
] as const)
  test(`site parties ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/index.html");
    await settle(page);
    await page.locator("#temps").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await settle(page);
    await page.getByRole("button", { name: /^Sur cette page/ }).click();
    await expect(page).toHaveScreenshot(`site-parties-${name}.png`);
  });

// la référence sur un téléphone : son sommaire, sous le bouton collé en haut, ouvert plus bas dans la page
test(`site sommaire telephone`, async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/reference.html");
  await settle(page);
  await page.locator('[id="3-le-temps"]').evaluate((heading) => heading.scrollIntoView({ behavior: "instant" }));
  await settle(page);
  await page.getByRole("button", { name: /^Sommaire/ }).click();
  await expect(page).toHaveScreenshot("site-sommaire-telephone.png");
});

// le clavier de l'accueil, une touche noire puis une blanche survolées : la même dans les deux octaves
for (const digit of ["2", "5"])
  test(`site clavier ${digit}`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/index.html");
    await settle(page);
    const keyboard = page.getByRole("img", { name: /Deux octaves du clavier/ });
    await keyboard
      .locator("text", { hasText: new RegExp(`^${digit}$`) })
      .first()
      .locator("..")
      .hover();
    await expect(keyboard).toHaveScreenshot(`site-clavier-${digit}.png`);
  });

// plus bas sur la page, le bouton qui ramène à « Sur cette page »
test(`site retour aux parties`, async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/guitare.html");
  await settle(page);
  await page.mouse.wheel(0, 2400);
  await settle(page);
  await expect(page.getByRole("button", { name: "Retour aux parties de la page" })).toHaveScreenshot("site-retour.png");
  await page.getByRole("button", { name: "Retour aux parties de la page" }).click();
  await settle(page);
  await expect(page.getByRole("navigation", { name: "Sur cette page" })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Retour aux parties de la page" })).toHaveCount(0);
});

// la référence, plus bas : le bouton qui ramène en haut
test(`site retour en haut de la référence`, async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/reference.html");
  await settle(page);
  await page.mouse.wheel(0, 3000);
  await settle(page);
  const back = page.getByRole("button", { name: "Retour en haut de la référence" });
  await expect(back).toHaveScreenshot("site-retour-reference.png");
  await back.click();
  await settle(page);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(back).toHaveCount(0);
});

// l'application : ses écrans et ses panneaux
test("app éditeur et partition", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await expect(page).toHaveScreenshot("app-editeur.png");
});

test("app lecture", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false });
  await expect(page).toHaveScreenshot("app-lecture.png");
});

// la règle détaillée : chaque temps découpé, même sans attaque ; les tenues se lisent case par case
test("app règle détaillée", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false, options: { rulerDetail: "subdivision" } });
  await expect(page).toHaveScreenshot("app-regle-detaillee.png");
});

test("app options", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Partition", "Options");
  await expect(page).toHaveScreenshot("app-options.png");
});

test("app options de la partition", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Partition", "Options");
  await page.getByRole("radio", { name: /^Partition/ }).click();
  await page.getByRole("button", { name: "Définir pour la partition" }).first().click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-options-partition.png");
});

test("app options métronome", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Partition", "Options");
  await page.getByRole("tab", { name: "Métronome" }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-options-metronome.png");
});

// le métronome seul, dans le panneau des outils : sa mesure diffère de la partition (une valse)
test("app outils métronome", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS.replace("bpm: 100", "bpm: 100\ndivision: 3") });
  await chooseMenu(page, "Outils", "Métronome");
  await settle(page);
  await expect(page).toHaveScreenshot("app-outils-metronome.png");
});

test("app options couloirs", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Partition", "Options");
  await page.getByRole("tab", { name: "Couloirs" }).click();
  await page.getByRole("combobox", { name: "Intensité" }).selectOption({ label: "Vive" });
  await settle(page);
  await expect(page).toHaveScreenshot("app-options-couloirs.png");
});

// l'application sur un écran étroit : l'éditeur ou la partition, un seul menu ; sur un téléphone,
// l'écoute sur sa propre ligne
for (const [name, size] of [
  ["telephone", PHONE],
  ["tablette", TABLET],
] as const)
  for (const editing of [false, true])
    test(`app ${name} ${editing ? "edition" : "lecture"}`, async ({ page }) => {
      await openApp(page, { source: CLAIR_SECTIONS, editing, size });
      await expect(page).toHaveScreenshot(`app-${name}-${editing ? "edition" : "lecture"}.png`);
    });

test("app telephone menu", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false, size: PHONE });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("menuitem", { name: /Partition/ }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-telephone-menu.png");
});

// une tablette : un seul bouton « Menu » ; un titre choisi montre ses actions à la place des titres,
// « ‹ Menu » y revient
test("app tablette menu", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false, size: TABLET });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("menuitem", { name: /Fichier/ }).click();
  await page.getByRole("menuitem", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("menu")).toHaveAttribute("aria-label", "Menu");
  await page.getByRole("menuitem", { name: /Affichage/ }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-tablette-menu.png");
});

// au doigt, deux touchers sur une case ouvrent sa retouche
test.describe("au doigt", () => {
  test.use({ hasTouch: true });
  test("app telephone retouche", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false, size: PHONE });
    const box = (await page.locator(".page text", { hasText: /^5$/ }).first().boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
    await settle(page);
    await expect(page).toHaveScreenshot("app-telephone-retouche.png");
  });
  // des boutons assez grands pour le doigt, la barre sur une ligne : le logo seul, un seul menu,
  // puis les réglages de l'écoute sous le bouton ⋯
  for (const [name, size] of [
    ["telephone", PHONE],
    ["tablette", TABLET],
    ["tablette couchee", { width: TABLET.height, height: TABLET.width }],
  ] as const)
    test(`app ${name} au doigt`, async ({ page }) => {
      await openApp(page, { source: CLAIR_SECTIONS, editing: false, size });
      await expect(page).toHaveScreenshot(`app-${name.replace(" ", "-")}-au-doigt.png`);
    });
  // sur un téléphone, sous le bouton ⋯ : le tempo, le suivi, le métronome, la musique et les options ;
  // dans le menu, le nom du morceau en tête
  test("app telephone au doigt plus", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false, size: PHONE });
    await page.getByRole("button", { name: "Plus", exact: true }).click();
    await settle(page);
    await expect(page).toHaveScreenshot("app-telephone-au-doigt-plus.png");
  });
  test("app telephone au doigt menu", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false, size: PHONE });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await settle(page);
    await expect(page).toHaveScreenshot("app-telephone-au-doigt-menu.png");
  });
});

// une case vide : la note choisie, le choix reste ouvert sur elle, avec son doigté, sa trille, sa durée
// un morceau reçu par un lien : son titre, son compositeur, ses notes ; à ouvrir, ou à enregistrer dans la bibliothèque
test("app partition reçue", async ({ page }) => {
  const text = CLAIR_SECTIONS.replace("bpm: 100", "bpm: 100\nnotes: À jouer lentement, la main droite seule d'abord");
  await openApp(page, { source: TECHNIQUES, editing: false });
  // le lien, écrit par l'application elle-même (le serveur de développement sert ses modules)
  await page.evaluate(async (pieceText) => {
    const module = "/src/app/files/share.ts";
    const { encodeShare } = await import(/* @vite-ignore */ module);
    location.hash = `p=${await encodeShare({ name: "Au clair de la lune.prisma", text: pieceText, options: {} })}`;
  }, text);
  await expect(page.getByRole("dialog")).toContainText("Partition reçue");
  await settle(page);
  await expect(page).toHaveScreenshot("app-partition-recue.png");
  // le morceau en cours, jamais enregistré : on confirme de le remplacer
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Ouvrir", exact: true }).click();
  await settle(page);
  await expect(page.locator(".page").first()).toContainText("Au clair de la lune");
});

// Fichier › Importer un lien : un lien collé qui ne se lit pas le dit ; le bon montre la partition reçue
test("app importer un lien", async ({ page }) => {
  await openApp(page, { source: TECHNIQUES, editing: false });
  const link = await page.evaluate(async (text) => {
    const module = "/src/app/files/share.ts";
    const { encodeShare, shareLink } = await import(/* @vite-ignore */ module);
    return shareLink(await encodeShare({ name: "Au clair de la lune.prisma", text, options: {} }), location.href);
  }, CLAIR_SECTIONS);
  await chooseMenu(page, "Fichier", "Importer un lien…");
  // le champ a le focus : on colle aussitôt
  await page.keyboard.type(link.slice(0, link.length - 12));
  await page.getByRole("button", { name: "Importer", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("ne se lit pas");
  await settle(page);
  await expect(page).toHaveScreenshot("app-importer-lien.png");
  await page.getByRole("textbox", { name: "Lien", exact: true }).fill(link);
  await page.getByRole("button", { name: "Importer", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Partition reçue");
  await expect(page.getByRole("dialog")).toContainText("Au clair de la lune");
});

// reçu avec une bibliothèque choisie : il s'y enregistre, puis s'ouvre, ses réglages à côté de lui
test("app partition reçue, avec une bibliothèque", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle("recus", { create: true });
  });
  await openApp(page, { source: "", editing: false });
  await chooseMenu(page, "Fichier", "Bibliothèque");
  await page.getByRole("button", { name: "Choisir un dossier" }).click();
  await page.evaluate(async (text) => {
    const module = "/src/app/files/share.ts";
    const { encodeShare } = await import(/* @vite-ignore */ module);
    location.hash = `p=${await encodeShare({ name: "Au clair de la lune.prisma", text, options: { fingerings: false } })}`;
  }, CLAIR_SECTIONS);
  await expect(page.getByRole("dialog")).toContainText("Dossier « recus »");
  await settle(page);
  await expect(page).toHaveScreenshot("app-partition-recue-bibliotheque.png");
  await page.getByRole("button", { name: "Enregistrer dans la bibliothèque" }).click();
  await settle(page);
  const saved = await page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("recus");
    const read = async (name: string) => (await (await dir.getFileHandle(name)).getFile()).text();
    return { piece: await read("Au clair de la lune.prisma"), settings: JSON.parse(await read("Au clair de la lune.prisma.json")) };
  });
  expect(saved.piece).toContain("title: Au clair de la lune");
  expect(saved.settings.options).toEqual({ fingerings: false });
  await expect(page.locator("[data-library]")).toHaveCount(0);
});

// un morceau jamais enregistré : « Sans nom » dans la barre, et son nom demandé, d'après son titre
test("app nommer le morceau", async ({ page }) => {
  await fakePcloud(page, {});
  await openApp(page, { source: CLAIR_SECTIONS, editing: false });
  await connectPcloud(page);
  await chooseMenu(page, "Fichier", "Enregistrer dans la bibliothèque");
  await expect(page.getByRole("dialog", { name: "Nommer le morceau" })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot("app-nommer-le-morceau.png");
});

// suivre la lecture : la partition défile jusqu'au curseur, placé à la fin du morceau puis au début
// les notes du morceau (notes:), jamais imprimées : sous un bouton, à côté de son nom
test("app notes du morceau", async ({ page }) => {
  await openApp(page, {
    source: CLAIR_SECTIONS.replace("bpm: 100", "bpm: 100\nnotes: À jouer lentement, la main droite seule d'abord"),
    editing: false,
  });
  await page.getByRole("button", { name: "Notes du morceau" }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-notes.png");
});

test("app retouche case vide", async ({ page }) => {
  await openApp(page, { source: SCALE, editing: false });
  // la case au-dessus du 10, sur la ligne +1, est vide
  const box = (await page.locator(".page text", { hasText: /^10$/ }).boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y - box.height / 2);
  await expect(page.getByRole("dialog")).toContainText("La note choisie");
  await page.getByRole("dialog").getByRole("button", { name: /^5 / }).click();
  await settle(page);
  await expect(page.getByRole("dialog")).toContainText("Durée");
  await expect(page).toHaveScreenshot("app-retouche-case-vide.png");
});

// la retouche d'un temps : un double-clic sur la règle ; Refermer, inactif, dit pourquoi
test("app retouche d'un temps", async ({ page }) => {
  await openApp(page, { source: "---\nformat: 1\n---\n\nm1 |1  *  |2  |3  |4  ||\n0  |1  3  |5  |6  |8  ||\n", editing: false });
  const box = (await page.locator('.page text[font-style="italic"]', { hasText: /^1$/ }).first().boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole("menu", { name: "Découpage du temps" })).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot("app-retouche-temps.png");
});

test("app retouche d'une note", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false });
  // le chiffre ne reçoit pas le clic (la case, dessous, le reçoit) : on double-clique à sa place
  const box = (await page.locator(".page text", { hasText: /^5$/ }).first().boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await settle(page);
  await expect(page).toHaveScreenshot("app-retouche.png");
});

test("app retouche sur une corde", async ({ page }) => {
  await openApp(page, { source: TECHNIQUES, editing: false });
  await retouchAt(page, /^8$/);
  await expect(page).toHaveScreenshot("app-retouche-corde.png");
});

test("app retouche au clavier", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false, options: { noteNames: "keyboard" } });
  await retouchAt(page, /^5$/);
  await expect(page).toHaveScreenshot("app-retouche-clavier.png");
});

test("app retouche sans noms", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false, options: { noteNames: "none" } });
  await retouchAt(page, /^5$/);
  await expect(page).toHaveScreenshot("app-retouche-sans-noms.png");
});

test("app statut au clavier", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, options: { noteNames: "keyboard" } });
  // au début de la ligne : un clic en son milieu, au-delà du bord, ferait défiler l'éditeur
  await page
    .locator(".cm-line")
    .nth(10)
    .click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("Home");
  for (let index = 0; index < 4; index++) await page.keyboard.press("ArrowRight");
  await settle(page);
  await expect(page).toHaveScreenshot("app-statut-clavier.png");
});

test("app parties jouées", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await page.getByRole("button", { name: "Parties et instruments" }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-parties.png");
});

// un instrument et un volume par portée : la main gauche au violoncelle, plus bas, et l'ensemble baissé
test("app parties, instrument par portée", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false });
  await page.getByRole("button", { name: "Parties et instruments" }).click();
  const panel = page.getByRole("dialog", { name: "Parties et instruments" });
  await panel.getByRole("combobox", { name: /main gauche$/i }).selectOption("cello");
  await panel.getByRole("slider", { name: /main gauche$/i }).fill("-3");
  await panel.getByRole("slider", { name: "Volume : Ensemble" }).fill("-4");
  await settle(page);
  await expect(page).toHaveScreenshot("app-parties-instrument-par-portee.png");
});

// la main gauche masquée : les systèmes repliés, la pédale gardée, un œil barré dans la marge
test("app portée masquée", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false });
  await page.getByRole("button", { name: "Parties et instruments" }).click();
  await page
    .getByRole("dialog", { name: "Parties et instruments" })
    .getByRole("button", { name: /^Masquer sur la partition/ })
    .last()
    .click();
  await page.keyboard.press("Escape");
  await settle(page);
  await expect(page).toHaveScreenshot("app-portee-masquee.png");
});

// le passage de travail, sur deux systèmes : la partition voilée autour, la piste et ses poignées ; ses réglages
test("app passage", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false, view: { progress: true } });
  await page.getByRole("button", { name: "Réglages du passage" }).click();
  const panel = page.getByRole("dialog", { name: "Passage" });
  for (const [name, bar] of [
    ["Première mesure du passage", "9"],
    ["Dernière mesure du passage", "17"],
  ]) {
    await panel.getByRole("spinbutton", { name }).fill(bar);
    await panel.getByRole("spinbutton", { name }).press("Enter");
  }
  await settle(page);
  await expect(page).toHaveScreenshot("app-passage-reglages.png");
  await page.keyboard.press("Escape");
  await settle(page);
  await expect(page).toHaveScreenshot("app-passage.png");
});

// le passage depuis la partition : un clic droit (au doigt, un appui long) sur une mesure
test("app passage sur la partition", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false });
  await page
    .locator(".page .system-area")
    .nth(1)
    .click({ button: "right", position: { x: 40, y: 30 } });
  await settle(page);
  await expect(page).toHaveScreenshot("app-passage-partition.png");
});

test("app métronome", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await page.getByRole("button", { name: "Battre" }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-metronome.png");
});

// le tempo : + l'avance de 1, un appui long de 5 en 5 ; le ↺ du champ revient au tempo de la partition
test("app tempo", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  const field = page.getByRole("spinbutton", { name: "Tempo de l'écoute" });
  const plus = page.getByRole("button", { name: "Plus rapide", exact: true });
  await plus.click();
  await expect(field).toHaveValue("101");
  await plus.hover();
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(field).toHaveValue("106");
  await page.mouse.move(0, 400);
  await settle(page);
  await expect(page.locator("header")).toHaveScreenshot("app-tempo.png");
  await page.getByRole("button", { name: "Revenir au tempo de la partition" }).click();
  await expect(field).toHaveValue("100");
});

test("app menu ouvert", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await page.getByRole("button", { name: "Partition", exact: true }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-menu.png");
});

// au clavier : Entrée ouvre le menu, les flèches y passent d'une action à l'autre ; Échap le ferme et
// rend le focus à son bouton
test("app menu au clavier", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await page.getByRole("button", { name: "Affichage", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await settle(page);
  await expect(page).toHaveScreenshot("app-menu-clavier.png");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Affichage", exact: true })).toBeFocused();
});

// au clavier, Tab passe des menus aux boutons de l'écoute : le bouton qui a le focus a son contour
test("app tab jusqu'à l'écoute", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await page.getByRole("button", { name: "Fichier", exact: true }).focus();
  for (let step = 0; step < 10; step++) await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Écouter" })).toBeFocused();
  await expect(page.locator("header")).toHaveScreenshot("app-tab-ecoute.png");
});

// la barre des menus : un menu ouvert, le survol d'un autre titre l'ouvre à sa place ; les flèches
// passent au menu voisin ; Tab ferme le menu ; un clic ailleurs aussi
test("app menus au survol", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  const opened = page.getByRole("menu");
  await page.getByRole("button", { name: "Fichier", exact: true }).click();
  await page.getByRole("button", { name: "Affichage", exact: true }).hover();
  await expect(opened).toHaveAttribute("aria-label", "Affichage");
  await settle(page);
  await expect(page).toHaveScreenshot("app-menus-survol.png");
  await page.keyboard.press("ArrowRight");
  await expect(opened).toHaveAttribute("aria-label", "Outils");
  await page.keyboard.press("Tab");
  await expect(opened).toHaveCount(0);
  await page.getByRole("button", { name: "Partition", exact: true }).click();
  // le menu ouvert d'abord : un clic qui le précède ne le ferme pas
  await expect(opened).toHaveAttribute("aria-label", "Partition");
  await page.mouse.click(900, 600);
  await expect(opened).toHaveCount(0);
});

test("app réglages de la mise en page", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await page.getByRole("button", { name: "Réglages de la mise en page" }).click();
  await settle(page);
  await expect(page).toHaveScreenshot("app-mise-en-page.png");
});

for (const [item, file] of [
  ["Nouveau…", "nouveau"],
  ["Exporter en MusicXML…", "export"],
  ["Partager par un QR code…", "qr-code"],
] as const)
  test(`app dialogue ${file}`, async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await chooseMenu(page, "Fichier", item);
    await expect(page).toHaveScreenshot(`app-dialogue-${file}.png`);
  });

test("app dialogue conversion", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Partition", "Convertir pour la guitare ou la basse…");
  await expect(page).toHaveScreenshot("app-dialogue-conversion.png");
});

// les nouveautés changent à chaque version : la fenêtre se compare sans elles (cachées : un masque
// passerait sous la fenêtre, au premier plan) ; leur cadre reste
for (const [name, size] of [
  ["bureau", DESKTOP],
  ["telephone", PHONE],
] as const)
  test(`app à propos ${name}`, async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, size });
    if (size === PHONE) {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await page.getByRole("menuitem", { name: /Aide/ }).click();
      await page.getByRole("menuitem", { name: "À propos…" }).click();
      await settle(page);
    } else await chooseMenu(page, "Aide", "À propos…");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Version");
    await dialog
      .getByLabel("Nouveautés")
      .evaluate((list) => [...list.children].forEach((element) => ((element as HTMLElement).style.visibility = "hidden")));
    await expect(page).toHaveScreenshot(`app-a-propos-${name}.png`);
  });

test("app complétion", async ({ page }) => {
  await openApp(page, { source: TECHNIQUES });
  await page
    .locator(".cm-line")
    .nth(8)
    .click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("Home");
  for (let step = 0; step < 4; step++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Control+Space");
  await settle(page);
  await expect(page).toHaveScreenshot("app-completion.png");
});

test("app bibliothèque", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Fichier", "Bibliothèque");
  await expect(page).toHaveScreenshot("app-bibliotheque.png");
});

/**
 * Une bibliothèque : le choix du dossier remplacé par un dossier privé du navigateur (OPFS), rempli
 * de quelques morceaux, dont un dans un sous-dossier et un MusicXML. Les dates (celles du jour) sont masquées.
 */
async function openLibrary(page: Page, view: "list" | "thumbs") {
  await provideFolder(page, "bibliotheque", [
    ["Au clair de la lune.prisma", CLAIR_SECTIONS],
    ["Techniques.prisma", TECHNIQUES],
    ["Guitare/Greensleeves.prisma", GREENSLEEVES_CHORDS],
    ["Satie/Gymnopedie 1.musicxml", GYMNOPEDIE_XML],
  ]);
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Fichier", "Bibliothèque");
  await page.getByRole("button", { name: "Choisir un dossier" }).click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: view === "list" ? "En liste" : /^En vignettes/ }).click();
  await settle(page);
}

/**
 * Une bibliothèque sur pCloud, connectée : l'API simulée (page.route) sert ces fichiers du dossier
 * de l'app, comme la vraie (une liste, des liens de téléchargement).
 */
async function openPcloud(page: Page, files: Record<string, string>, { refused = false } = {}) {
  await fakePcloud(page, files, { refused });
  await openApp(page, { source: CLAIR_SECTIONS });
  await connectPcloud(page);
  await chooseMenu(page, "Fichier", "Bibliothèque");
  await page.waitForTimeout(800);
}

// le dossier de Prisma sur pCloud, vide : comment y mettre ses partitions
test("app bibliothèque pcloud vide", async ({ page }) => {
  await openPcloud(page, {});
  await expect(page.locator("[data-library]")).toContainText("Aucune partition pour l'instant");
  await settle(page);
  await expect(page).toHaveScreenshot("app-bibliotheque-pcloud-vide.png");
});

// une connexion que pCloud refuse : se reconnecter, et pourquoi
test("app bibliothèque pcloud refusée", async ({ page }) => {
  await openPcloud(page, {}, { refused: true });
  await expect(page.locator("[data-library]")).toContainText("code 2094");
  await settle(page);
  await expect(page).toHaveScreenshot("app-bibliotheque-pcloud-refusee.png");
});

test("app bibliothèque pcloud", async ({ page }) => {
  await openPcloud(page, { "Au clair de la lune.prisma": CLAIR_SECTIONS, "Techniques.prisma": TECHNIQUES });
  await page.getByRole("button", { name: "En liste" }).click();
  await expect(page.locator("[data-library]")).toContainText("Au clair de la lune");
  await settle(page);
  await expect(page).toHaveScreenshot("app-bibliotheque-pcloud.png");
});

for (const view of ["list", "thumbs"] as const)
  test(`app bibliothèque ${view}`, async ({ page }) => {
    await openLibrary(page, view);
    await hideDates(page);
    await expect(page).toHaveScreenshot(`app-bibliotheque-${view}.png`);
  });

test("app référence", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  await chooseMenu(page, "Aide", "Référence");
  await expect(page).toHaveScreenshot("app-reference.png");
});

test("app lecture focalisée", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false, view: { fit: "focus", zoom: 1 } });
  await expect(page).toHaveScreenshot("app-focalisee.png");
});

// la première page sortie de l'écran, le bouton qui ramène au début : vers la gauche quand les
// pages défilent de côté (ajustées à la hauteur), vers le haut quand elles défilent de haut en bas
// (zoomées, pour que les trois pages de la Gymnopédie dépassent de côté)
for (const [fit, zoom, name] of [
  ["height", 2, "gauche"],
  ["width", 1, "haut"],
] as const)
  test(`app retour au début ${name}`, async ({ page }) => {
    await openApp(page, { source: GYMNOPEDIE, editing: false, view: { fit, zoom } });
    await page.locator("section[data-fit]").evaluate((pane) => pane.scrollTo({ left: pane.scrollWidth, top: pane.scrollHeight }));
    await settle(page);
    await expect(page).toHaveScreenshot(`app-retour-${name}.png`);
    await page.getByRole("button", { name: "Retour au début de la partition" }).click();
    await settle(page);
    await expect(page.locator("section[data-fit]")).toHaveJSProperty(fit === "height" ? "scrollLeft" : "scrollTop", 0);
    await expect(page.getByRole("button", { name: "Retour au début de la partition" })).toHaveCount(0);
  });

// où en est la lecture, sous la barre : un clic sur la piste place la lecture sur une mesure (ici la 10e des 16, dans la section B)
test("app piste de lecture", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false });
  const track = page.getByRole("slider", { name: "Position dans le morceau" });
  const box = (await track.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height / 2);
  await settle(page);
  await expect(track).toHaveAttribute("aria-valuetext", "mesure 10 sur 16, section B");
  // la bulle, au survol : la mesure où l'on tombera ; puis la piste seule, le pointeur ailleurs
  // (le compteur s'est élargi : la piste a bougé)
  const moved = (await track.boundingBox())!;
  await page.mouse.move(moved.x + moved.width * 0.3, moved.y + moved.height / 2);
  await expect(page.getByText(/^mesure 5/)).toBeVisible();
  await page.mouse.move(0, 400);
  // 16 mesures de 4 temps à 100 : 38 secondes ; la 10e commence à 21
  await expect(page.getByText("0:21 / 0:38")).toBeVisible();
  await expect(page).toHaveScreenshot("app-piste.png", { clip: { x: 0, y: 0, width: 1300, height: 72 } });
});

// Affichage › Piste de lecture la masque, et le choix tient au rechargement
test("app sans piste de lecture", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS, editing: false });
  const track = page.getByRole("slider", { name: "Position dans le morceau" });
  await expect(track).toBeVisible();
  await chooseMenu(page, "Affichage", "Piste de lecture");
  await expect(track).toHaveCount(0);
  await page.reload();
  await settle(page);
  await expect(track).toHaveCount(0);
  await expect(page).toHaveScreenshot("app-sans-piste.png");
  await chooseMenu(page, "Affichage", "Piste de lecture");
  await expect(track).toBeVisible();
});

test("app erreur", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS.replace("|1  |1  |1  |3  ||", "|1  |1  |13 |3  ||") });
  await expect(page).toHaveScreenshot("app-erreur.png");
});

test("app erreurs", async ({ page }) => {
  await openApp(page, {
    source: CLAIR_SECTIONS.replace("|1  |1  |1  |3  ||", "|1  |1  |13 |3  ||").replace("|3  |3  |3  |3  ||", "|3  |3  |33 |3  ||"),
  });
  // le message d'une erreur, au survol de son soulignement
  await page.locator(".cm-lintRange-error").first().hover();
  await settle(page);
  await expect(page).toHaveScreenshot("app-erreurs.png");
});

test("app erreur corrigée", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS.replace("|1  |1  |1  |3  ||", "|1  |1  |13 |3  ||"), options: { autoEngrave: false } });
  // l'erreur, depuis son message, puis le 3 en trop remplacé par une espace
  await page.getByTitle("aller à l'erreur").click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Delete");
  await page.keyboard.type(" ");
  await settle(page);
  await expect(page).toHaveScreenshot("app-erreur-corrigee.png");
});

test("app dépôt", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  const files = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["0 |1 ||"], "morceau.prisma"));
    return transfer;
  });
  await page.dispatchEvent("#app > div", "dragenter", { dataTransfer: files });
  await settle(page);
  await expect(page).toHaveScreenshot("app-depot.png");
});

test("app avis", async ({ page }) => {
  await openApp(page, { source: CLAIR_SECTIONS });
  // un fichier qui ne s'ouvre pas : la barre le dit
  const files = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["x"], "photo.png"));
    return transfer;
  });
  await page.dispatchEvent("#app > div", "drop", { dataTransfer: files });
  await settle(page);
  await expect(page.locator("header")).toHaveScreenshot("app-avis.png");
});

// la gravure : un petit corpus, à plusieurs réglages, et à l'impression
const ENGRAVINGS: [string, string, Record<string, unknown>?][] = [
  ["gymnopedie", GYMNOPEDIE],
  ["gymnopedie-compact", GYMNOPEDIE, { width: "narrow", height: "reduced", laneColors: "none" }],
  ["clair-notes-ordonnees", CLAIR_SECTIONS, { notePosition: "ordered", sections: "inline" }],
  ["clair-notes-fixes", CLAIR_SECTIONS, { notePosition: "fixed", sections: "inline" }],
  ["clair-lignes-serrees", CLAIR_SECTIONS, { notePosition: "fixed", sections: "inline", height: "tight" }],
  ["gymnopedie-gommettes", GYMNOPEDIE, { laneColors: "stickers" }],
  ["gymnopedie-gommettes-melangees", GYMNOPEDIE, { laneColors: "stickersMixed" }],
  ["gymnopedie-gommettes-vives", GYMNOPEDIE, { laneColors: "stickers", laneShade: "vivid" }],
  ["gymnopedie-moyenne", GYMNOPEDIE, { laneShade: "medium" }],
  ["gymnopedie-blanc-et-gris-vive", GYMNOPEDIE, { laneColors: "none", laneShade: "vivid" }],
  ["greensleeves-grilles", GREENSLEEVES_CHORDS, { chords: "grid", chordChart: true }],
  ["techniques", TECHNIQUES],
  ["greensleeves-temps-accentues", GREENSLEEVES_CHORDS, { beatAccent: true }],
  ["gymnopedie-barres-dans-la-regle", GYMNOPEDIE, { barLines: "ruler" }],
  ["gymnopedie-sans-barres-traits-noir-et-blanc", GYMNOPEDIE, { barLines: "none", laneLines: true, laneColors: "none" }],
  ["gymnopedie-traits-couleurs", GYMNOPEDIE, { laneLines: true }],
  ["clair-qr-code", CLAIR_SECTIONS, { qrCode: true }],
  ["greensleeves-noms", GREENSLEEVES_CHORDS.replace(/^---\n/, "---\nkey: Am\n"), { scoreNames: "latin" }],
];
for (const [name, source, options] of ENGRAVINGS)
  test(`gravure ${name}`, async ({ page }) => {
    await openApp(page, { source, editing: false, ...(options ? { options } : {}) });
    await expect(page.locator(".page").first()).toHaveScreenshot(`gravure-${name}.png`);
  });

// le banc voit un écart d'un seul niveau de couleur : le fond d'un couloir, d'un bleu à peine moins
// soutenu, fait échouer la gravure (une tolérance de couleur, même faible, avalerait un fond pâle)
test("gravure teinte décalée", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false });
  const engraving = page.locator(".page").first();
  await expect(engraving).toHaveScreenshot("gravure-gymnopedie.png");
  // le couloir de l'octave du do central, dans la palette par défaut
  const band = laneTint("rainbow", 0)!.band;
  const shifted = `#${(parseInt(band.slice(1), 16) - 1).toString(16).padStart(6, "0")}`;
  const lanes = engraving.locator(`rect[fill="${band}"]`);
  await expect(lanes).not.toHaveCount(0);
  await lanes.evaluateAll((rects, fill) => rects.forEach((rect) => rect.setAttribute("fill", fill)), shifted);
  await expect(engraving).not.toHaveScreenshot("gravure-gymnopedie.png");
});

test("gravure impression", async ({ page }) => {
  await openApp(page, { source: GYMNOPEDIE, editing: false });
  await page.emulateMedia({ media: "print" });
  await settle(page);
  await expect(page).toHaveScreenshot("gravure-impression.png", { fullPage: true });
});
