import { expect, test } from "@playwright/test";
import { badge, hints, jump, markers, steps, visit } from "./helpers.js";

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

  expect(await hints(page)).toEqual([]);
  await expect(page.locator("#inner")).toHaveValue("f");
});

test("f does nothing with a modifier held", async ({ page }) => {
  await visit(page, THREE_BUTTONS);

  await page.keyboard.press("Alt+f");

  expect(await hints(page)).toEqual([]);
});

test("typing a two-character hint clicks its target", async ({ page }) => {
  let body = "";
  for (let i = 0; i < 40; i++) body += `<a id="l${i}" href="#">${i}</a> `;

  await visit(page, body);
  await jump(page);

  const labels = await hints(page);
  const index = labels.findIndex((label) => label.length === 2);
  await page.keyboard.type(labels[index]);

  expect(await steps(page)).toEqual([
    `focus l${index}`,
    `mousedown l${index}`,
    `click l${index}`,
  ]);
});

test("typing the hint of a hidden checkbox's label toggles the checkbox", async ({
  page,
}) => {
  await visit(
    page,
    `
    <input id="box" type="checkbox" style="position: absolute; opacity: 0">
    <label for="box">toggle</label>
  `,
  );
  await jump(page);

  await page.keyboard.type((await hints(page))[0]);

  await expect(page.locator("#box")).toBeChecked();
});

test("typing a hint focuses a select", async ({ page }) => {
  await visit(page, `<select id="pick"><option>one</option></select>`);
  await jump(page);

  await page.keyboard.type((await hints(page))[0]);

  expect(await steps(page)).toEqual(["focus pick"]);
});

test("typing a hint focuses a contenteditable host", async ({ page }) => {
  await visit(page, `<div id="editor" contenteditable>text</div>`);
  await jump(page);

  await page.keyboard.type((await hints(page))[0]);

  expect(await steps(page)).toEqual(["focus editor"]);
});

test("an uppercase key matches its hint", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await jump(page);

  const labels = await hints(page);
  await page.keyboard.press(labels[1].toUpperCase());

  expect(await steps(page)).toEqual([
    "focus two",
    "mousedown two",
    "click two",
  ]);
});

test("a key that is not a hint character does nothing", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await jump(page);

  await page.keyboard.press("1");

  expect(await hints(page)).toHaveLength(3);
  expect(await steps(page)).toEqual([]);
});

test("a held key does not type into hint mode", async ({ page }) => {
  await visit(page, THREE_BUTTONS);

  /**
   * The second keydown is a repeat.
   * No hint uses `f`, so a typed `f` leaves hint mode.
   */
  await page.keyboard.down("f");
  await expect.poll(() => badge(page)).toBe("Jump");
  await page.keyboard.down("f");
  await page.keyboard.up("f");

  expect(await hints(page)).toHaveLength(3);
});

test("a key with a modifier reaches the page in hint mode", async ({
  page,
}) => {
  await visit(page, THREE_BUTTONS);
  await page.evaluate(() => {
    window.addEventListener("keydown", (event) =>
      window.steps.push(`key ${event.key}`),
    );
  });
  await jump(page);

  await page.keyboard.press("Alt+a");

  expect(await steps(page)).toEqual(["key Alt", "key a"]);
  expect(await hints(page)).toHaveLength(3);
});

test("a resize leaves hint mode", async ({ page }) => {
  await visit(page, THREE_BUTTONS);
  await jump(page);

  await page.setViewportSize({ width: 1000, height: 600 });

  await expect.poll(() => hints(page)).toEqual([]);
});

test("hints paint above an open popover of the page and leave it open", async ({
  page,
}) => {
  await visit(
    page,
    `
    <div id="menu" popover="manual" style="inset: 0; margin: 0; width: 200px; height: 100px">
      <button>item</button>
    </div>
    <script>document.getElementById("menu").showPopover();</script>
  `,
  );
  await jump(page);

  const [marker] = await markers(page);
  /**
   * The tests open the shadow root of the extension,
   * so a hit on its host shows a marker inside.
   */
  const hitsMarker = await page.evaluate(({ left, top }) => {
    const hit = document.elementFromPoint(left + 2, top + 2);
    return hit.shadowRoot?.querySelector(".marker") != null;
  }, marker);

  expect(hitsMarker).toBe(true);
  expect(
    await page.evaluate(() =>
      document.getElementById("menu").matches(":popover-open"),
    ),
  ).toBe(true);
});
