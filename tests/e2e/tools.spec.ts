/** Les outils : le métronome seul, son tempo lié à celui de l'écoute, sa mesure prise à la partition. */
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { CLAIR_SECTIONS, chooseMenu, openApp } from "../support/app.ts";

const tools = (page: Page) => page.getByRole("complementary", { name: "Outils" });
const toolsButton = (page: Page) => page.getByRole("button", { name: "Panneau des outils" });

/** Deux mesures à 3 temps en ternaire. */
const WALTZ = "---\nformat: 1\nbpm: 90\ndivision: 3\n---\n\nm1 |1  |2  |3  ||1  |2  |3  ||\n0  |1  |-  |-  ||5  |-  |-  ||\n";

test.describe("les outils", () => {
  test("le bouton et le menu Outils ouvrent le métronome ; les options le chassent", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await toolsButton(page).click();
    await expect(tools(page).getByRole("tab", { name: "Métronome" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await expect(tools(page)).toHaveCount(0);
    await chooseMenu(page, "Outils", "Métronome");
    await expect(tools(page)).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Options" })).toHaveCount(0);
  });

  test("le métronome bat panneau fermé : le bouton Outils le montre, et l'écoute l'arrête", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await toolsButton(page).click();
    await tools(page).getByRole("button", { name: "Démarrer" }).click();
    await expect(tools(page).getByRole("button", { name: "Arrêter" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tools(page)).toHaveCount(0);
    await expect(toolsButton(page)).toHaveAttribute("title", "Outils : le métronome bat");
    await expect(toolsButton(page)).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Écouter" }).click();
    await expect(toolsButton(page)).toHaveAttribute("title", "Outils");
    await page.getByRole("button", { name: "Arrêter", exact: true }).click();
  });

  test("le tempo, lié par défaut à celui de l'écoute, s'en délie", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await toolsButton(page).click();
    const own = tools(page).getByRole("spinbutton", { name: "Tempo du métronome" });
    const listening = page.getByRole("spinbutton", { name: "Tempo de l'écoute" });
    await expect(own).toHaveValue("100");
    await tools(page).getByRole("button", { name: "Plus rapide" }).click();
    await expect(listening).toHaveValue("101");
    const link = tools(page).getByRole("button", { name: "Lier au tempo de l'écoute" });
    await expect(link).toHaveAttribute("aria-pressed", "true");
    await link.click();
    await expect(link).toHaveAttribute("aria-pressed", "false");
    await tools(page).getByRole("button", { name: "Plus rapide" }).click();
    await expect(own).toHaveValue("102");
    await expect(listening).toHaveValue("101");
  });

  test("la mesure : on voit quand elle diffère de la partition, et on la lui prend", async ({ page }) => {
    await openApp(page, { source: WALTZ });
    await toolsButton(page).click();
    await expect(tools(page).getByRole("status")).toHaveText("La partition : 3 temps, ternaire");
    await tools(page).getByRole("button", { name: "Prendre la partition" }).click();
    await expect(tools(page).getByRole("status")).toHaveText("Comme la partition");
    await expect(tools(page).getByLabel("Temps", { exact: true })).toHaveValue("3");
    await expect(tools(page).getByLabel("Division")).toHaveValue("3");
  });

  test("un lien mène des outils aux sons du métronome dans les options, même laissées côté partition, et un autre en revient", async ({
    page,
  }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    const options = page.getByRole("complementary", { name: "Options" });
    await page.getByRole("button", { name: "Options", exact: true }).click();
    await options.getByRole("radio", { name: /^Partition/ }).click();
    await toolsButton(page).click();
    await tools(page).getByRole("button", { name: "Partition › Options › Métronome" }).click();
    await expect(tools(page)).toHaveCount(0);
    await expect(options.getByRole("radio", { name: "Générales" })).toHaveAttribute("aria-checked", "true");
    await expect(options.getByRole("tab", { name: "Métronome" })).toHaveAttribute("aria-selected", "true");
    await options.getByRole("button", { name: "Outils › Métronome" }).click();
    await expect(options).toHaveCount(0);
    await expect(tools(page).getByRole("tab", { name: "Métronome" })).toBeVisible();
  });
});
