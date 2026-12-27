import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = ["/", "/cursos", "/planos", "/materiais", "/contato", "/faq"];
const viewports = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

for (const route of routes) {
  for (const viewport of viewports) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${route} ${viewport.width}px ${colorScheme}`, async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.setViewportSize(viewport);
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await expect(page.locator("main")).toHaveCount(1);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(1);
        await page.keyboard.press("Tab");
        await expect(page.locator(":focus")).toHaveCount(1);
        const axe = await new AxeBuilder({ page }).analyze();
        expect(axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  }
}
