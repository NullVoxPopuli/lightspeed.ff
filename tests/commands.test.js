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

test("the badge hides a second after a command", async ({ page }) => {
  await visit(page, LONG_PAGE);

  await page.keyboard.press("Shift+G");
  expect(await badge(page)).toBe("Bottom of Page");

  await expect.poll(() => badge(page), { timeout: 3000 }).toBe(null);
});

test("gg does not scroll when the second g comes after the timeout", async ({
  page,
}) => {
  await visit(page, LONG_PAGE);
  await page.evaluate(() => window.scrollTo(0, 3000));

  await page.keyboard.press("g");
  /**
   * The sequence timeout is one second.
   */
  await page.waitForTimeout(1200);
  await page.keyboard.press("g");

  expect(await scrollY(page)).toBe(3000);
  expect(await badge(page)).toBe(null);
});

/**
 * Each case is a page with one element that takes typing,
 * and a button so that `f` has a target.
 */
const TYPING_TARGETS = {
  "a textarea": `<textarea id="field"></textarea>`,
  "a contenteditable host": `<div id="field" contenteditable>text</div>`,
  "a select": `<select id="field"><option>one</option></select>`,
  "a role=textbox element": `<div id="field" role="textbox" tabindex="0">text</div>`,
  "a role=combobox element": `<div id="field" role="combobox" tabindex="0">text</div>`,
};

for (const [name, body] of Object.entries(TYPING_TARGETS)) {
  test(`f does nothing while focus is in ${name}`, async ({ page }) => {
    await visit(page, `${body}<button>go</button>`);
    await page.locator("#field").focus();

    await page.keyboard.press("f");

    expect(await badge(page)).toBe(null);
  });
}

test("f does nothing during IME composition", async ({ page }) => {
  await visit(page, `<button>go</button>`);

  /**
   * Playwright cannot start a composition,
   * so the test sends the keydown that an input method sends.
   */
  const press = (isComposing) =>
    page.evaluate((isComposing) => {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "f",
          bubbles: true,
          composed: true,
          isComposing,
        }),
      );
    }, isComposing);

  await press(true);
  expect(await badge(page)).toBe(null);

  /**
   * The same event without composition starts hint mode,
   * which proves that the event reaches the extension.
   */
  await press(false);
  expect(await badge(page)).toBe("Jump");
});
