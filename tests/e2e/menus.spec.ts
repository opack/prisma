/** La barre des menus de l'application : à la souris, au clavier, et en un seul menu quand la place manque. */
import { expect, test } from "@playwright/test";
import { CLAIR_SECTIONS, PHONE, TABLET, chooseMenu, openApp, settle } from "../support/app.ts";

test.describe("la barre des menus", () => {
  test("un menu ouvert : le survol d'un autre titre l'ouvre à sa place, les flèches passent au voisin, Tab et un clic ailleurs le ferment", async ({
    page,
  }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    const opened = page.getByRole("menu");
    await page.getByRole("button", { name: "Fichier", exact: true }).click();
    await expect(opened).toHaveAttribute("aria-label", "Fichier");
    await page.getByRole("button", { name: "Affichage", exact: true }).hover();
    await expect(opened).toHaveAttribute("aria-label", "Affichage");
    await page.keyboard.press("ArrowRight");
    await expect(opened).toHaveAttribute("aria-label", "Aide");
    await page.keyboard.press("Tab");
    await expect(opened).toHaveCount(0);
    await page.getByRole("button", { name: "Partition", exact: true }).click();
    await expect(opened).toHaveAttribute("aria-label", "Partition");
    // Reka UI n'écoute les clics ailleurs qu'un instant après l'ouverture : on reclique tant qu'il n'a pas entendu
    await expect(async () => {
      await page.mouse.click(900, 600);
      await expect(opened).toHaveCount(0, { timeout: 500 });
    }).toPass();
  });

  test("au clavier : Entrée ouvre le menu, les flèches parcourent ses actions, Échap le ferme et rend le focus à son titre", async ({
    page,
  }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    const title = page.getByRole("button", { name: "Affichage", exact: true });
    await title.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toHaveAttribute("aria-label", "Affichage");
    await page.keyboard.press("ArrowDown");
    await expect(page.locator('[role^="menuitem"]:focus')).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(title).toBeFocused();
  });

  test("Tab passe des menus aux boutons de l'écoute", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Fichier", exact: true }).focus();
    for (let step = 0; step < 9; step++) await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Écouter" })).toBeFocused();
  });

  test("une action qui se coche le dit", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Affichage", exact: true }).click();
    await expect(page.getByRole("menuitemcheckbox", { name: /Ajuster à la hauteur/ })).toBeChecked();
    await expect(page.getByRole("menuitemcheckbox", { name: /Ajuster à la largeur/ })).not.toBeChecked();
  });

  test("garder l'écran allumé : la coche demande l'écran au navigateur, le rend, et se retrouve après un rechargement", async ({
    page,
  }) => {
    // un faux verrou d'écran, qui note ce qu'on lui demande
    await page.addInitScript(() => {
      const calls: string[] = [];
      Object.assign(window, { wakeLockCalls: calls });
      Object.defineProperty(navigator, "wakeLock", {
        value: {
          request: async (type: string) => {
            calls.push(`request ${type}`);
            const sentinel = new EventTarget();
            return Object.assign(sentinel, { type, released: false, release: async () => void calls.push("release") });
          },
        },
      });
    });
    await openApp(page, { source: CLAIR_SECTIONS });
    const calls = () => page.evaluate(() => (window as unknown as { wakeLockCalls: string[] }).wakeLockCalls);
    const awake = () => page.getByRole("menuitemcheckbox", { name: /Garder l'écran allumé/ });

    await page.getByRole("button", { name: "Affichage", exact: true }).click();
    await expect(awake()).not.toBeChecked();
    await awake().click();
    await expect.poll(calls).toEqual(["request screen"]);

    await page.reload();
    await settle(page);
    await expect.poll(calls).toEqual(["request screen"]);
    await page.getByRole("button", { name: "Affichage", exact: true }).click();
    await expect(awake()).toBeChecked();
    await awake().click();
    await expect.poll(calls).toEqual(["request screen", "release"]);
  });

  test("garder l'écran allumé : un refus de l'appareil est dit, et la coche s'enlève", async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "wakeLock", {
        value: { request: () => Promise.reject(new DOMException("économie de batterie", "NotAllowedError")) },
      }),
    );
    await openApp(page, { source: CLAIR_SECTIONS });
    await chooseMenu(page, "Affichage", "Garder l'écran allumé");
    await expect(page.getByText(/Impossible de garder l'écran allumé/)).toBeVisible();
    await page.getByRole("button", { name: "Affichage", exact: true }).click();
    await expect(page.getByRole("menuitemcheckbox", { name: /Garder l'écran allumé/ })).not.toBeChecked();
  });

  test("garder l'écran allumé n'est pas proposé quand le navigateur ne sait pas le faire", async ({ page }) => {
    await page.addInitScript(() => delete (Navigator.prototype as { wakeLock?: unknown }).wakeLock);
    await openApp(page, { source: CLAIR_SECTIONS });
    await page.getByRole("button", { name: "Affichage", exact: true }).click();
    await expect(page.getByRole("menuitemcheckbox", { name: /Plein écran/ })).toBeVisible();
    await expect(page.getByRole("menuitemcheckbox", { name: /Garder l'écran allumé/ })).toHaveCount(0);
  });

  test("sur une tablette, un seul menu : un titre montre ses actions, « Menu » revient aux titres", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false, size: TABLET });
    await expect(page.getByRole("button", { name: "Fichier", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("menuitem", { name: /Fichier/ }).click();
    await expect(page.getByRole("menu")).toHaveAttribute("aria-label", "Fichier");
    await page.getByRole("menuitem", { name: "Menu", exact: true }).click();
    await expect(page.getByRole("menu")).toHaveAttribute("aria-label", "Menu");
    await page.getByRole("menuitem", { name: /Affichage/ }).click();
    await page.getByRole("menuitemcheckbox", { name: /Éditeur/ }).click();
    await expect(page.getByRole("textbox", { name: "Source .prisma" })).toBeVisible();
  });

  test("sur un téléphone, le menu porte le nom du morceau en tête", async ({ page }) => {
    await openApp(page, { source: CLAIR_SECTIONS, editing: false, size: PHONE });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator("p", { hasText: "morceau.prisma" })).toBeVisible();
  });
});
