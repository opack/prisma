/** L'écoute : le tempo, le métronome, les parties jouées, la piste de lecture et la partition qui la suit, le passage de travail. */
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { CLAIR_SECTIONS, GYMNOPEDIE, openApp } from "../support/app.ts";

const track = (page: Page) => page.getByRole("slider", { name: "Position dans le morceau" });
const scorePane = (page: Page) => page.locator("section[data-fit]");

/** Cinq systèmes de quatre mesures, une reprise ouverte (« ||: ») à la dernière mesure du premier. */
const REPEAT_OPENS = (() => {
  const system = (firstBar: number, opensRepeat = false) => {
    const barline = (index: number) => (opensRepeat && index === 3 ? "||:" : index ? "||" : "|");
    const row = (cells: string) => Array.from({ length: 4 }, (_, index) => barline(index) + cells).join("") + "||";
    return `${`m${firstBar}`.padEnd(3)}${row("1  |2  |3  |4  ")}\n0  ${row("1  |3  |5  |6  ")}`;
  };
  const systems = [system(1, true), ...[5, 9, 13, 17].map((firstBar) => system(firstBar))];
  return `---\nformat: 1\n---\n\n${systems.join("\n\n")}\n\nm21|1  |2  |3  |4  :||\n0  |8  |-  |-  |-  :||\n`;
})();

/** Au clair de la lune, sa première section jouée deux fois de suite, puis quatre autres. */
const SECTION_REPLAYED = (() => {
  const [head, sectionA, sectionB] = CLAIR_SECTIONS.replace(/^order:.*$/m, "order: A A B C D E").split("\n\n");
  return [head, sectionA, ...["B", "C", "D", "E"].map((label) => sectionB.replace("[B]", `[${label}]`))].join("\n\n");
})();

test.describe("l'écoute", () => {
  test("le tempo : + l'avance de 1, un appui long de 5 en 5, ↺ revient à celui de la partition", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    const tempo = page.getByRole("spinbutton", { name: "Tempo de l'écoute" });
    const faster = page.getByRole("button", { name: "Plus rapide", exact: true });
    await expect(tempo).toHaveValue("100");
    await faster.click();
    await expect(tempo).toHaveValue("101");
    await faster.hover();
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect(tempo).toHaveValue("106");
    await page.getByRole("button", { name: "Plus lent", exact: true }).click();
    await expect(tempo).toHaveValue("105");
    await page.getByRole("button", { name: "Revenir au tempo de la partition" }).click();
    await expect(tempo).toHaveValue("100");
  });

  test("le métronome s'allume et se coupe, et choisit ce qu'il bat", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    const metronome = page.getByRole("button", { name: "Métronome", exact: true });
    const before = await metronome.getAttribute("aria-pressed");
    await metronome.click();
    await expect(metronome).not.toHaveAttribute("aria-pressed", before ?? "");
    await page.getByRole("button", { name: "Battre" }).click();
    await expect(page.getByRole("dialog", { name: "Battre" })).toBeVisible();
  });

  test("une portée se rend muette ; le bouton Musique coupe tout, puis rend le choix d'avant", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    const music = page.getByRole("button", { name: "Musique", exact: true });
    await expect(music).toHaveAttribute("title", "Musique : toutes les portées jouées");
    await page.getByRole("button", { name: "Parties et instruments" }).click();
    const panel = page.getByRole("dialog", { name: "Parties et instruments" });
    // la partie basculée d'un coup : toutes ses portées muettes, puis toutes rendues
    await panel.getByRole("button", { name: "Rendre muette : Partie" }).click();
    await expect(panel.getByRole("button", { name: /^Entendre/ })).toHaveCount(3);
    await panel.getByRole("button", { name: "Entendre : Partie" }).click();
    await expect(panel.getByRole("button", { name: /^Entendre/ })).toHaveCount(0);
    await panel.getByRole("button", { name: "Rendre muette : Main droite" }).click();
    await expect(panel.getByRole("button", { name: /^Entendre/ })).toHaveCount(1);
    await expect(music).toHaveAttribute("title", /^Musique : 1 portée muette sur \d+$/);
    await page.keyboard.press("Escape");
    await music.click();
    await expect(music).toHaveAttribute("title", "Musique : coupée (le métronome seul)");
    await music.click();
    await expect(music).toHaveAttribute("title", /^Musique : 1 portée muette/);
  });

  test("chaque portée a son instrument et son volume ; l'ensemble a le sien", async ({ page }) => {
    await openApp(page, { source: GYMNOPEDIE, editing: false });
    await page.getByRole("button", { name: "Parties et instruments" }).click();
    const panel = page.getByRole("dialog", { name: "Parties et instruments" });
    const left = panel.getByRole("combobox", { name: /^Instrument : .*main gauche$/i });
    const right = panel.getByRole("combobox", { name: /^Instrument : .*main droite$/i });
    // la partie n'est qu'un titre : un instrument et un volume par main, et celui de l'ensemble
    await expect(panel.getByRole("combobox", { name: /^Instrument/ })).toHaveCount(2);
    await expect(panel.getByRole("slider", { name: /^Volume/ })).toHaveCount(3);
    await left.selectOption("cello");
    await expect(right).toHaveValue("piano");
    const back = panel.getByRole("button", { name: "Reprendre l'instrument de la partition" });
    await expect(back).toHaveCount(1);
    await back.click();
    await expect(left).toHaveValue("piano");
    const ensemble = panel.getByRole("slider", { name: "Volume : Ensemble" });
    await ensemble.fill("-4");
    await expect(panel.getByText("−4 dB")).toHaveCount(1);
    await ensemble.dblclick();
    await expect(panel.getByText("−4 dB")).toHaveCount(0);
  });

  test("l'œil masque une portée sur la partition ; l'œil barré laissé à sa place la remontre", async ({ page }) => {
    await openApp(page, { source: GYMNOPEDIE, editing: false });
    const shown = page.getByRole("button", { name: /^Montrer sur la partition/ });
    await expect(shown).toHaveCount(0);
    await page.getByRole("button", { name: "Parties et instruments" }).click();
    const panel = page.getByRole("dialog", { name: "Parties et instruments" });
    const hide = panel.getByRole("button", { name: /^Masquer sur la partition/ });
    // la partie, puis ses deux portées
    await expect(hide).toHaveCount(3);
    await hide.last().click();
    // la dernière portée montrée ne se masque pas, ni sa partie
    for (const button of await hide.all()) await expect(button).toBeDisabled();
    await page.keyboard.press("Escape");
    // un œil barré par système, à la place de la portée masquée
    await expect(shown.first()).toBeVisible();
    await shown.first().click();
    await expect(shown).toHaveCount(0);
  });

  test("un clic sur la piste place la lecture sur une mesure, et dit le temps où elle tombe", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false });
    const box = (await track(page).boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height / 2);
    await expect(track(page)).toHaveAttribute("aria-valuetext", "mesure 10 sur 16, section B");
    // 16 mesures de 4 temps à 100 : 38 secondes ; la 10e commence à 21
    await expect(page.getByText("0:21 / 0:38")).toBeVisible();
    // au survol, la bulle dit où l'on tomberait
    const moved = (await track(page).boundingBox())!;
    await page.mouse.move(moved.x + moved.width * 0.3, moved.y + moved.height / 2);
    await expect(page.getByText(/^mesure 5/)).toBeVisible();
  });

  test("la partition suit la piste : Fin la mène en bas, Début la ramène en haut", async ({ page }) => {
    const head = CLAIR_SECTIONS.slice(0, CLAIR_SECTIONS.indexOf("\n---\n", 4) + 5).replace(/^order:.*\n/m, "");
    const section = CLAIR_SECTIONS.split("\n\n")
      .find((block) => block.includes("[A]"))!
      .replace("[A]", "");
    await openApp(page, {
      source: head + Array(12).fill(section).join("\n\n"),
      editing: false,
      view: { fit: "width", zoom: 1, progress: true },
    });
    expect(await scorePane(page).evaluate((pane) => pane.scrollTop)).toBe(0);
    await track(page).focus();
    await page.keyboard.press("End");
    await expect.poll(() => scorePane(page).evaluate((pane) => pane.scrollTop)).toBeGreaterThan(500);
    await page.keyboard.press("Home");
    await expect.poll(() => scorePane(page).evaluate((pane) => pane.scrollTop)).toBeLessThan(300);
  });

  // revenue au début de plus loin, la place du bas montre la suite, pas une seconde fois le premier
  // système : même quand une reprise s'ouvre à sa dernière mesure, ou qu'il se rejoue aussitôt (« A A B… »)
  for (const [name, source] of [
    ["une reprise ouverte au premier système", REPEAT_OPENS],
    ["une section rejouée aussitôt", SECTION_REPLAYED],
  ] as const)
    test(`en lecture focalisée, revenir au début remontre les deux premiers systèmes : ${name}`, async ({ page }) => {
      await openApp(page, { source, editing: false, view: { fit: "focus", zoom: 1, progress: true } });
      const shown = () => page.locator("div.animate-focus-in > svg").evaluateAll((systems) => systems.map((system) => system.textContent));
      const start = await shown();
      expect(start[0]).not.toBe(start[1]);
      await track(page).focus();
      for (const backToStart of [() => page.keyboard.press("Home"), () => page.getByRole("button", { name: "Revenir au début" }).click()]) {
        await page.keyboard.press("End");
        await expect.poll(async () => (await shown()).includes(start[0])).toBe(false);
        await backToStart();
        await expect.poll(shown).toEqual(start);
      }
    });

  test.describe("le passage de travail", () => {
    const passage = (page: Page) => page.getByRole("button", { name: "Passage", exact: true });
    const handle = (page: Page, name: "Début du passage" | "Fin du passage") => page.getByRole("slider", { name });
    const veils = (page: Page) => page.locator('.page rect[fill-opacity="0.65"]');

    test("le bouton prend la section jouée, la partition voile le reste, et la lecture en boucle se règle", async ({ page }) => {
      await openApp(page, { source: CLAIR_SECTIONS, editing: false, view: { progress: true } });
      await expect(veils(page)).toHaveCount(0);
      await passage(page).click();
      await expect(passage(page)).toHaveAttribute("aria-pressed", "true");
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 1 à 4, en boucle");
      await expect(handle(page, "Début du passage")).toHaveAttribute("aria-valuenow", "1");
      await expect(handle(page, "Fin du passage")).toHaveAttribute("aria-valuenow", "4");
      // A A B A : la section B, hors du passage, est voilée, et sa lettre dans l'ordre de jeu
      await expect(veils(page)).not.toHaveCount(0);
      // les mesures choisies, et une seule lecture
      await page.getByRole("button", { name: "Réglages du passage" }).click();
      const panel = page.getByRole("dialog", { name: "Passage" });
      await panel.getByRole("spinbutton", { name: "Dernière mesure du passage" }).fill("10");
      await panel.getByRole("spinbutton", { name: "Dernière mesure du passage" }).press("Enter");
      await panel.getByRole("checkbox", { name: "En boucle" }).uncheck();
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 1 à 10, une fois");
      await panel.getByRole("button", { name: "Retirer le passage" }).click();
      await expect(handle(page, "Début du passage")).toHaveCount(0);
      await expect(veils(page)).toHaveCount(0);
    });

    test("[ et ] posent ses bornes à la mesure jouée ; un saut hors du passage le met en veille, et il se retrouve au retour", async ({
      page,
    }) => {
      await openApp(page, { source: CLAIR_SECTIONS, editing: false, view: { progress: true } });
      const box = (await track(page).boundingBox())!;
      await page.mouse.click(box.x + box.width * 0.6, box.y + box.height / 2);
      await expect(track(page)).toHaveAttribute("aria-valuetext", "mesure 10 sur 16, section B");
      await page.keyboard.press("[");
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 10 à 16, en boucle");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("]");
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 10 à 12, en boucle");
      // la poignée de fin se pousse aux flèches
      await handle(page, "Fin du passage").press("ArrowRight");
      await expect(handle(page, "Fin du passage")).toHaveAttribute("aria-valuenow", "13");
      // un clic avant le passage : il reste, en veille
      await page.mouse.click(box.x + box.width * 0.1, box.y + box.height / 2);
      await expect(passage(page)).toHaveAttribute("aria-pressed", "false");
      await expect(passage(page)).toHaveAttribute("title", /^Passage en veille \(mesures 10 à 13\)/);
      await expect(veils(page)).toHaveCount(0);
      // gardé d'une visite à l'autre
      await passage(page).click();
      await page.reload();
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 10 à 13, en boucle");
    });

    test("sur la partition, un clic droit sur une mesure ouvre le passage à cette mesure", async ({ page }) => {
      await openApp(page, { source: CLAIR_SECTIONS, editing: false, view: { progress: true } });
      const systems = page.locator(".page .system-area");
      // le second système, la section B, jouée en troisième (A A B A) : la 9e mesure jouée
      await systems.nth(1).click({ button: "right", position: { x: 40, y: 30 } });
      const menu = page.getByRole("menu", { name: "Passage" });
      await expect(menu.getByText("Mesure 9, section B")).toBeVisible();
      await menu.getByRole("menuitem", { name: "Toute la section B" }).click();
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 9 à 12, en boucle");
      // une mesure de A, jouée trois fois : son premier tour, l'écoute étant au début
      await systems.nth(0).click({ button: "right", position: { x: 40, y: 30 } });
      await menu.getByRole("menuitem", { name: "Début du passage ici" }).click();
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 1 à 12, en boucle");
      await systems.nth(0).click({ button: "right", position: { x: 40, y: 30 } });
      await menu.getByRole("menuitem", { name: "Retirer le passage" }).click();
      await expect(passage(page)).toHaveAttribute("title", "Passage : lire seulement la section jouée");
    });

    test("les crochets se glissent sur la partition, d'une mesure à l'autre et d'un système à l'autre", async ({ page }) => {
      await openApp(page, { source: CLAIR_SECTIONS, editing: false, view: { progress: true } });
      await passage(page).click();
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 1 à 4, en boucle");
      const systems = page.locator(".page .system-area");
      const drag = async (name: string, to: { x: number; y: number }, whileHeld?: () => Promise<void>) => {
        const grip = (await page.getByLabel(name).boundingBox())!;
        await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 5 });
        await whileHeld?.();
        await page.mouse.up();
      };
      // la fin, de la 4e mesure (fin du premier système) à la 2e mesure du second système (B, 10e jouée)
      const second = (await systems.nth(1).boundingBox())!;
      // la piste de lecture suit le crochet avant qu'on le lâche
      await drag("Crochet de la fin du passage", { x: second.x + second.width * 0.35, y: second.y + second.height / 2 }, () =>
        expect(page.getByRole("slider", { name: "Fin du passage" })).toHaveAttribute("aria-valuetext", /mesures 1 à 10/),
      );
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 1 à 10, en boucle");
      // le début, sur la 3e mesure du premier système (A) : le tour le plus proche de la fin, le second A.
      // Le pointeur passe au-dessus de la portée : le crochet suit le système le plus proche
      const first = (await systems.nth(0).boundingBox())!;
      await drag("Crochet du début du passage", { x: first.x + first.width * 0.6, y: first.y - 12 });
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 7 à 10, en boucle");
    });

    test("au doigt, un appui long ouvre le même menu, sans placer la lecture au lever du doigt", async ({ page }) => {
      await openApp(page, { source: CLAIR_SECTIONS, editing: false, view: { progress: true } });
      const area = page.locator(".page .system-area").nth(1);
      const box = (await area.boundingBox())!;
      const at = { clientX: box.x + 40, clientY: box.y + 30, pointerType: "touch", isPrimary: true, bubbles: true };
      await area.dispatchEvent("pointerdown", at);
      await page.waitForTimeout(700);
      await expect(page.getByRole("menu", { name: "Passage" })).toBeVisible();
      await area.dispatchEvent("pointerup", at);
      await area.dispatchEvent("click", at);
      await expect(track(page)).toHaveAttribute("aria-valuetext", "mesure 1 sur 16, section A");
      await page.getByRole("menuitem", { name: "Fin du passage ici" }).click();
      await expect(passage(page)).toHaveAttribute("title", "Passage : mesures 1 à 9, en boucle");
    });
  });
});
