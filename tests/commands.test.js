import { expect, test } from "@playwright/test";
import { badge, visit } from "./helpers.js";

const LONG_PAGE = `<div style="height: 5000px">long</div><input id="name">`;

function scrollY(page) {
  return page.evaluate(() => window.scrollY);
}

test("G scrolls to the bottom of the page", async ({ page }) => {
  await visit(page, LONG_PAGE);

  await page.keyboard.press("Shift+G");

  await expect.poll(() => scrollY(page)).toBeGreaterThan(4000);
  expect(await badge(page)).toBe("Bottom of Page");
});

test("gg scrolls to the top of the page", async ({ page }) => {
  await visit(page, LONG_PAGE);
  await page.evaluate(() => window.scrollTo(0, 3000));

  await page.keyboard.type("gg");

  await expect.poll(() => scrollY(page)).toBe(0);
  expect(await badge(page)).toBe("Top of Page");
});

test("a lone g does not scroll", async ({ page }) => {
  await visit(page, LONG_PAGE);
  await page.evaluate(() => window.scrollTo(0, 3000));

  await page.keyboard.press("g");

  expect(await scrollY(page)).toBe(3000);
  expect(await badge(page)).toBe(null);
});

test("gg does not scroll while typing into an input", async ({ page }) => {
  await visit(page, LONG_PAGE);
  await page.locator("#name").focus();
  const before = await scrollY(page);

  await page.keyboard.type("gg");

  await expect(page.locator("#name")).toHaveValue("gg");
  expect(await scrollY(page)).toBe(before);
});

test("the page still sees the prefix key of a sequence", async ({ page }) => {
  await visit(page, LONG_PAGE);
  await page.evaluate(() => {
    window.addEventListener("keydown", (event) =>
      window.steps.push(`key ${event.key}`),
    );
  });

  await page.keyboard.type("gg");

  expect(await page.evaluate(() => window.steps)).toEqual(["key g"]);
});
