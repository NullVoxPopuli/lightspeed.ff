import { expect, test } from "@playwright/test";
import { badge, hints, jump, settle, steps, visit } from "./helpers.js";

const THREE_BUTTONS = `
  <button id="one">one</button>
  <button id="two">two</button>
  <button id="three">three</button>
`;

test("typing a hint clicks its target", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await jump(page);

  const labels = await hints(page);
  await page.keyboard.type(labels[1]);

  expect(await steps(page)).toEqual([
    "focus two",
    "mousedown two",
    "click two",
  ]);
  expect(await hints(page)).toEqual([]);
  expect(await badge(page)).toBe(null);
});

test("typing a hint focuses a text input instead of a click", async ({
  page,
}) => {
  await visit(page, `<input id="name" value="old">`);
  await jump(page);

  await page.keyboard.type((await hints(page))[0]);

  expect(await steps(page)).toEqual(["focus name"]);
  /**
   * The value is selected, so the next keys replace it.
   */
  await page.keyboard.type("new");
  await expect(page.locator("#name")).toHaveValue("new");
});

test("hint keys do not reach the page", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await page.evaluate(() => {
    window.addEventListener("keydown", (event) =>
      window.steps.push(`key ${event.key}`),
    );
  });
  await jump(page);

  await page.keyboard.type((await hints(page))[0]);

  expect((await steps(page)).filter((step) => step.startsWith("key"))).toEqual(
    [],
  );
});

test("Escape leaves hint mode", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await jump(page);

  await page.keyboard.press("Escape");

  expect(await hints(page)).toEqual([]);
  expect(await badge(page)).toBe(null);
  expect(await steps(page)).toEqual([]);
});

test("a key that matches no hint leaves hint mode", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await jump(page);

  /**
   * `z` is the last hint character, so three targets never use it.
   */
  await page.keyboard.press("z");

  expect(await hints(page)).toEqual([]);
  expect(await steps(page)).toEqual([]);
});

test("a typed prefix hides hints that do not match", async ({ page }) => {
  let body = "";
  for (let i = 0; i < 40; i++) body += `<a id="l${i}" href="#">${i}</a> `;

  await visit(page, body);
  await jump(page);

  const labels = await hints(page);
  const prefix = labels.find((label) => label.length === 2)[0];
  await page.keyboard.press(prefix);

  const remaining = await hints(page);
  expect(remaining.length).toBeGreaterThan(0);
  expect(remaining.length).toBeLessThan(labels.length);
  for (const label of remaining) expect(label.startsWith(prefix)).toBe(true);
});

test("Backspace un-types a hint character", async ({ page }) => {
  let body = "";
  for (let i = 0; i < 40; i++) body += `<a id="l${i}" href="#">${i}</a> `;

  await visit(page, body);
  await jump(page);

  const labels = await hints(page);
  await page.keyboard.press(labels.find((label) => label.length === 2)[0]);
  await page.keyboard.press("Backspace");

  expect(await hints(page)).toEqual(labels);
});

test("Backspace with nothing typed leaves hint mode", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await jump(page);

  await page.keyboard.press("Backspace");

  expect(await hints(page)).toEqual([]);
});

test("a scroll leaves hint mode", async ({ page }) => {
  await visit(page, `${THREE_BUTTONS}<div style="height: 3000px"></div>`);
  await jump(page);

  await page.mouse.wheel(0, 200);

  await expect.poll(() => hints(page)).toEqual([]);
});

test("f does nothing while typing into an input", async ({ page }) => {
  await visit(page, `<input id="name">${THREE_BUTTONS}`);
  await page.locator("#name").focus();

  await page.keyboard.type("f");
  await settle(page);

  expect(await hints(page)).toEqual([]);
  await expect(page.locator("#name")).toHaveValue("f");
});

test("f does nothing while typing into an input in a shadow root", async ({
  page,
}) => {
  await visit(
    page,
    `
    <div id="host"></div>
    <script>
      document.getElementById("host")
        .attachShadow({ mode: "open" })
        .innerHTML = "<input id='inner'>";
    </script>
  `,
  );
  await page.locator("#inner").focus();

  await page.keyboard.type("f");
  await settle(page);

  expect(await hints(page)).toEqual([]);
  await expect(page.locator("#inner")).toHaveValue("f");
});

test("f does nothing with a modifier held", async ({ page }) => {
  await visit(page, THREE_BUTTONS);

  await page.keyboard.press("Alt+f");
  await settle(page);

  expect(await hints(page)).toEqual([]);
});
