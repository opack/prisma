/** Les options : générales, ou propres à la partition ouverte. */
import { expect, test } from "@playwright/test";
import { CLAIR_SECTIONS, GREENSLEEVES_CHORDS, chooseMenu, openApp, settle } from "../support/app.ts";

const drawer = (page: import("@playwright/test").Page) => page.getByRole("complementary", { name: "Options" });

test.describe("les options", () => {
  test("le bouton les ouvre et les ferme ; Échap et la croix les ferment aussi", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    const button = page.getByRole("button", { name: "Options", exact: true });
    await button.click();
    await expect(drawer(page)).toBeVisible();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(drawer(page)).toHaveCount(0);
    await chooseMenu(page, "Partition", "Options");
    await expect(drawer(page)).toBeVisible();
    await page.getByRole("button", { name: "Fermer les options" }).click();
    await expect(drawer(page)).toHaveCount(0);
  });

  test("un réglage changé s'applique et tient au rechargement, avec son explication", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Options", exact: true }).click();
    const sections = drawer(page).getByRole("combobox", { name: "Sections" });
    await sections.selectOption({ label: "À la suite" });
    await expect(drawer(page)).not.toContainText("chaque section commence une nouvelle ligne");
    await page.reload();
    await settle(page);
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await expect(drawer(page).getByRole("combobox", { name: "Sections" })).toHaveValue("inline");
  });

  test("notes fixes, puis une hauteur serrée : la partition perd de la hauteur", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page).getByRole("tab", { name: "Notes" }).click();
    await drawer(page).getByRole("combobox", { name: "Position" }).selectOption({ label: "Fixes" });
    await settle(page);
    const last = page.locator(".page text:not([font-style])", { hasText: /^8$/ }).last();
    const before = (await last.boundingBox())!;
    await drawer(page).getByRole("combobox", { name: "Hauteur" }).selectOption({ label: "Serrée" });
    await settle(page);
    expect((await last.boundingBox())!.y).toBeLessThan(before.y);
  });

  test("temps accentués : les notes entre deux temps passent en normal", async ({ page }) => {
    // « Greensleeves » : des temps coupés en deux, une note sur la seconde moitié
    await openApp(page, { source: GREENSLEEVES_CHORDS, editing: false });
    const offbeat = page.locator('.page text[font-weight="400"]');
    await expect(offbeat).toHaveCount(0);
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page).getByRole("tab", { name: "Notes" }).click();
    await drawer(page)
      .getByRole("checkbox", { name: /Accentuer les notes sur les temps/ })
      .check();
    await expect(drawer(page)).toContainText("en gras sur un temps, en normal entre deux, les tenues en trait fin");
    await expect.poll(() => offbeat.count()).toBeGreaterThan(0);
    await expect(page.locator('.page text[font-weight="600"]').first()).toBeVisible();
  });

  test("les onglets rangent les réglages", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page).getByRole("tab", { name: "Métronome" }).click();
    await expect(drawer(page).getByRole("tab", { name: "Métronome" })).toHaveAttribute("aria-selected", "true");
    await expect(drawer(page).getByRole("checkbox", { name: /Une mesure avant de jouer/ })).toBeVisible();
    // les couloirs : des octaves, ou des cordes ; leurs couleurs valent pour les deux
    await drawer(page).getByRole("tab", { name: "Couloirs" }).click();
    await expect(drawer(page).getByRole("combobox", { name: "Couleurs" })).toBeVisible();
  });

  test("l'intensité vive donne aux couloirs la couleur de leur onglet", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false });
    // l'octave 0 de l'arc-en-ciel : son onglet est vert soutenu, son couloir vert pâle
    const green = page.locator('.page rect[fill="#c7e6bf"]');
    const tabs = await green.count();
    expect(tabs).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page).getByRole("tab", { name: "Couloirs" }).click();
    await drawer(page).getByRole("combobox", { name: "Intensité" }).selectOption({ label: "Vive" });
    await expect(drawer(page)).toContainText("le couloir de la couleur de son onglet");
    await expect.poll(() => green.count()).toBeGreaterThan(tabs);
  });

  test("barres de mesure : entières, dans la règle seulement, ou aucune", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false });
    // une barre simple : un trait noir fin, comme le trait fin d'une reprise ou d'une fin ; dans la
    // règle, il s'arrête sous les numéros des temps
    const bars = page.locator('.page line[stroke="#1b1d1f"][stroke-width="0.22"]');
    const height = async () => {
      const box = (await bars.first().boundingBox())!;
      return box.height;
    };
    const count = await bars.count();
    expect(count).toBeGreaterThan(0);
    const full = await height();
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page).getByRole("tab", { name: "Partition" }).click();
    const choice = drawer(page).getByRole("combobox", { name: "Barres de mesure" });
    await choice.selectOption({ label: "Dans la règle" });
    await expect(drawer(page)).toContainText("seulement dans la règle de comptage");
    await expect.poll(height).toBeLessThan(full / 2);
    await choice.selectOption({ label: "Aucune" });
    // il ne reste que les traits fins des reprises et des fins
    await expect.poll(() => bars.count()).toBeLessThan(count / 2);
  });

  test("un trait fin peut séparer les couloirs", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false });
    const lines = page.locator('.page line[stroke="#c9cdd1"]');
    const before = await lines.count();
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page).getByRole("tab", { name: "Couloirs" }).click();
    await drawer(page)
      .getByRole("checkbox", { name: /Séparer les couloirs d'un trait fin/ })
      .check();
    await expect(drawer(page)).toContainText("un trait clair entre deux couloirs");
    await expect.poll(() => lines.count()).toBeGreaterThan(before);
  });

  test("côté partition, une option se définit pour elle seule, puis se retire", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page)
      .getByRole("radio", { name: /^Partition/ })
      .click();
    await expect(drawer(page).getByRole("tab", { name: "Édition" })).toHaveCount(0);
    const define = drawer(page).getByRole("button", { name: "Définir pour la partition", exact: true });
    const remove = drawer(page).getByRole("button", { name: "Retirer", exact: true });
    const before = await define.count();
    await expect(remove).toHaveCount(0);
    await define.first().click();
    await expect(define).toHaveCount(before - 1);
    await expect(remove).toHaveCount(1);
    await remove.click();
    await expect(define).toHaveCount(before);
  });

  test("côté partition, tout se définit puis se retire d'un coup", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page)
      .getByRole("radio", { name: /^Partition/ })
      .click();
    const define = drawer(page).getByRole("button", { name: "Définir pour la partition", exact: true });
    await drawer(page).getByRole("button", { name: "Tout définir pour la partition" }).click();
    await expect(define).toHaveCount(0);
    await drawer(page).getByRole("button", { name: "Tout retirer" }).click();
    await expect(define).not.toHaveCount(0);
    await expect(drawer(page).getByRole("button", { name: "Tout retirer" })).toHaveCount(0);
  });

  test("la partition nomme la tonalité en Prisma, ou par son nom au choix, sans suivre l'éditeur", async ({ page }) => {
    // la tonalité écrite en anglais : la partition la montre tout de même en Prisma
    await openApp(page, { source: GREENSLEEVES_CHORDS.replace(/^---\n/, "---\nkey: Am\n"), options: { noteNames: "english" } });
    // la marque de la tonalité, en tête : son titre, et son texte à côté
    const key = page.locator(".page title", { hasText: "tonalité" }).locator("..");
    await expect(key).toHaveText(/10:m/);
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await drawer(page).getByRole("tab", { name: "Partition" }).click();
    await drawer(page).getByRole("combobox", { name: "Noms des notes" }).selectOption({ label: "Do ré mi" });
    await expect(key).toHaveText(/la mineur/);
  });
});
