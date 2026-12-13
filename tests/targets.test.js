import { expect, test } from "@playwright/test";
import { badge, hints, jump, markers, visit } from "./helpers.js";

/**
 * Each case is a page with exactly one element that must get a hint,
 * or none at all.
 */
const TARGETS = {
  "a link": `<a href="#x">link</a>`,
  "a button": `<button>go</button>`,
  "a text input": `<input>`,
  "a checkbox": `<input type="checkbox">`,
  "a textarea": `<textarea></textarea>`,
  "a select": `<select><option>one</option></select>`,
  "a summary": `<details><summary>more</summary></details>`,
  "a role=button": `<div role="button">fake</div>`,
  "a role with mixed case and spaces": `<div role=" Button ">fake</div>`,
  "an onclick handler": `<div onclick="void 0">clicky</div>`,
  "a tabindex=0 element": `<div tabindex="0">focusable</div>`,
  "a contenteditable host": `<div contenteditable>edit <b>me</b></div>`,
  "a video with controls": `<video controls width="200" height="100"></video>`,
  "an audio with controls": `<audio controls></audio>`,
  "a button with only its right edge uncovered": `
    <button style="position: absolute; top: 0; left: 0; width: 100px; height: 40px">go</button>
    <div style="position: absolute; top: 0; left: 0; width: 95px; height: 40px; background: white"></div>
  `,
  "a button inside nested open shadow roots": `
    <div id="outer"></div>
    <script>
      const outer = document.getElementById("outer").attachShadow({ mode: "open" });
      outer.innerHTML = "<div id='inner'></div>";
      outer.getElementById("inner")
        .attachShadow({ mode: "open" })
        .innerHTML = "<button>deep</button>";
    </script>
  `,
  "a link that holds only a floated image": `
    <a href="#x"><img style="float: left; width: 50px; height: 50px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></a>
  `,
  "a link with no height above the viewport, with a child inside it": `
    <a href="#x" style="position: absolute; top: -50px; display: block; width: 100px; height: 0">
      <span style="position: absolute; top: 100px; width: 50px; height: 20px; background: red"></span>
    </a>
  `,
};

const NOT_TARGETS = {
  "an <a> without href": `<a>text</a>`,
  "a disabled button": `<button disabled>go</button>`,
  "an aria-disabled button": `<button aria-disabled="true">go</button>`,
  "an empty aria-disabled button": `<button aria-disabled="">go</button>`,
  "a readonly textarea": `<textarea readonly></textarea>`,
  "a video without controls": `<video width="200" height="100"></video>`,
  "a button inside a closed shadow root": `
    <div id="host"></div>
    <script>
      document.getElementById("host")
        .attachShadow({ mode: "closed" })
        .innerHTML = "<button>hidden</button>";
    </script>
  `,
  "a button in an inert subtree": `<div inert><button>go</button></div>`,
  "a hidden input": `<input type="hidden">`,
  "a readonly input": `<input readonly>`,
  "a display:none button": `<button style="display: none">go</button>`,
  "a visibility:hidden button": `<button style="visibility: hidden">go</button>`,
  "an opacity:0 button": `<button style="opacity: 0">go</button>`,
  "a tabindex=-1 element": `<div tabindex="-1">skip</div>`,
  "a button below the viewport": `<div style="height: 2000px"></div><button>go</button>`,
  "a button right of the viewport": `<button style="position: absolute; left: 2000px">go</button>`,
  "a button above the viewport, with a fixed child inside it": `
    <div role="button" style="position: absolute; top: -200px; width: 100px; height: 40px">
      <span style="position: fixed; top: 100px; left: 0; width: 50px; height: 20px; background: red"></span>
    </div>
  `,
  "a 2px wide button": `<button style="width: 2px; padding: 0; border: 0">go</button>`,
  "a button covered by another element": `
    <button style="position: absolute; top: 0; left: 0; width: 100px; height: 40px">go</button>
    <div style="position: absolute; top: 0; left: 0; width: 200px; height: 80px; background: white"></div>
  `,
};

for (const [name, body] of Object.entries(TARGETS)) {
  test(`hints ${name}`, async ({ page }) => {
    await visit(page, body);
    await jump(page);

    expect(await hints(page)).toHaveLength(1);
  });
}

for (const [name, body] of Object.entries(NOT_TARGETS)) {
  test(`does not hint ${name}`, async ({ page }) => {
    /**
     * The fixed link proves that hint mode ran and found only it.
     */
    await visit(
      page,
      `${body}<a href="#" style="position: fixed; right: 0; bottom: 0">other</a>`,
    );
    await jump(page);

    expect(await hints(page)).toHaveLength(1);
  });
}

test("hints an element inside an open shadow root", async ({ page }) => {
  await visit(
    page,
    `
    <div id="host"></div>
    <script>
      document.getElementById("host")
        .attachShadow({ mode: "open" })
        .innerHTML = "<button id='inner'>inner</button>";
    </script>
  `,
  );
  await jump(page);

  expect(await hints(page)).toHaveLength(1);
});

test("hints a label once when its control is hintable", async ({ page }) => {
  await visit(page, `<label>name <input></label>`);
  await jump(page);

  expect(await hints(page)).toHaveLength(1);
});

test("hints the label of a visually hidden checkbox", async ({ page }) => {
  await visit(
    page,
    `
    <input id="box" type="checkbox" style="position: absolute; opacity: 0">
    <label for="box" id="toggle">toggle</label>
  `,
  );
  await jump(page);

  expect(await hints(page)).toHaveLength(1);
});

test("gives every target a unique hint on a large page", async ({ page }) => {
  let body = "";
  for (let i = 0; i < 200; i++) {
    body += `<a href="#${i}" style="display: inline-block; width: 40px">${i}</a>`;
  }

  await visit(page, body);
  await jump(page);

  const labels = await hints(page);
  expect(labels).toHaveLength(200);
  expect(new Set(labels).size).toBe(200);
});

test("no hint is a prefix of another hint", async ({ page }) => {
  let body = "";
  for (let i = 0; i < 200; i++) {
    body += `<a href="#${i}" style="display: inline-block; width: 40px">${i}</a>`;
  }

  await visit(page, body);
  await jump(page);

  const labels = await hints(page);
  /**
   * The page must need hints of both lengths,
   * or the check below proves nothing.
   */
  expect(labels.some((label) => label.length === 1)).toBe(true);
  expect(labels.some((label) => label.length === 2)).toBe(true);

  for (const label of labels) {
    const longer = labels.filter(
      (other) => other !== label && other.startsWith(label),
    );
    expect(longer).toEqual([]);
  }
});

test("puts the hint of a half off-screen target at the viewport edge", async ({
  page,
}) => {
  await visit(
    page,
    `<button style="position: absolute; top: -10px; left: -20px; width: 100px; height: 40px">go</button>`,
  );
  await jump(page);

  const [marker] = await markers(page);
  expect(marker.left).toBe(0);
  expect(marker.top).toBe(0);
});

test("does not start hint mode on a page with no targets", async ({ page }) => {
  await visit(page, `<p>nothing to do here</p>`);
  await page.keyboard.press("f");

  expect(await hints(page)).toEqual([]);
  expect(await badge(page)).toBe(null);
});
