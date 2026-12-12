/**
 * Synthetic pages for the benchmark.
 *
 * Each page repeats one unit of markup
 * until the page has about `size` elements.
 *
 * The output is deterministic,
 * so two runs measure the same page.
 *
 * Kinds:
 * - article: a long document, most of it below the viewport
 * - dense: a grid of small links that all fit in the viewport
 * - app: nested components with shadow roots, forms, and hidden controls
 * - sheet: a spreadsheet of controls, 20 per row, with 36 rows in the viewport
 */

const ARTICLE_UNIT = {
  elements: 12,
  html: (i) => `
    <section>
      <h2>Section ${i}</h2>
      <p>Text with <a href="#a${i}">a link</a> and <em>emphasis</em>
        and <a href="#b${i}">another link</a>.</p>
      <ul>
        <li><a href="#c${i}">item</a></li>
        <li>plain item</li>
        <li><span>nested <b>bold</b></span></li>
      </ul>
    </section>`,
};

const DENSE_UNIT = {
  elements: 1,
  html: (i) => `<a href="#${i}" class="cell">${i}</a>`,
};

const DENSE_STYLE = `
  <style>
    body { margin: 0; display: flex; flex-wrap: wrap; align-content: flex-start; }
    .cell { display: block; width: 24px; height: 14px; font: 8px/14px sans-serif; overflow: hidden; }
  </style>`;

/**
 * Cells cycle through the kinds of control,
 * so each kind of target takes its share of the scan.
 */
const SHEET_CELLS = [
  (i) => `<a href="#${i}">${i}</a>`,
  (i) => `<button>${i}</button>`,
  () => `<input type="checkbox">`,
  (i) => `<input value="${i}">`,
  (i) => `<div role="button">${i}</div>`,
  (i) => `<span tabindex="0">${i}</span>`,
];

const SHEET_COLUMNS = 20;

/**
 * Each cell wraps its control in nested wrappers,
 * and holds decoration that is not interactive,
 * like the markup of a framework-built data grid.
 *
 * A cell is 50 elements:
 * - 1 cell
 * - 10 wrappers
 * - 1 control
 * - 1 decoration box with 37 icons
 */
const SHEET_WRAPPERS = 10;
const SHEET_ICONS = 37;

const SHEET_OPEN = "<div>".repeat(SHEET_WRAPPERS);
const SHEET_CLOSE = "</div>".repeat(SHEET_WRAPPERS);
const SHEET_DECORATION = `<span class="deco">${"<i></i>".repeat(SHEET_ICONS)}</span>`;

const SHEET_UNIT = {
  elements: SHEET_COLUMNS * (SHEET_WRAPPERS + SHEET_ICONS + 3) + 1,
  html: (row) => {
    let html = `<div class="row">`;
    for (let column = 0; column < SHEET_COLUMNS; column++) {
      const i = row * SHEET_COLUMNS + column;
      html += `<div class="cell">${SHEET_OPEN}${SHEET_CELLS[i % SHEET_CELLS.length](i)}${SHEET_CLOSE}${SHEET_DECORATION}</div>`;
    }
    return `${html}</div>`;
  },
};

const SHEET_STYLE = `
  <style>
    body { margin: 0; }
    .row { display: grid; grid-template-columns: repeat(${SHEET_COLUMNS}, 1fr); height: 20px; }
    .cell { position: relative; height: 20px; min-width: 0; overflow: hidden; }
    .cell div { height: 100%; }
    .cell div > :not(div) { box-sizing: border-box; display: block; width: 100%; height: 20px; margin: 0; font: 10px sans-serif; overflow: hidden; }
    .deco { position: absolute; width: 0; height: 0; overflow: hidden; }
  </style>`;

const APP_UNIT = {
  elements: 16,
  html: (i) => `
    <div class="card">
      <div class="header">
        <x-widget></x-widget>
        <button aria-disabled="true">off</button>
      </div>
      <form>
        <label>Name <input name="n${i}"></label>
        <input id="t${i}" type="checkbox" style="position: absolute; opacity: 0">
        <label for="t${i}">toggle</label>
        <div role="button" tabindex="0">menu</div>
        <div hidden><button>hidden</button></div>
        <div style="display: none"><a href="#">gone</a></div>
      </form>
    </div>`,
};

/**
 * Each <x-widget> holds two more elements in an open shadow root.
 */
const APP_SCRIPT = `
  <script>
    customElements.define("x-widget", class extends HTMLElement {
      connectedCallback() {
        this.attachShadow({ mode: "open" }).innerHTML =
          "<button>widget</button><a href='#'>more</a>";
      }
    });
  </script>`;

function repeat(unit, size) {
  const count = Math.max(1, Math.round(size / unit.elements));
  let html = "";
  for (let i = 0; i < count; i++) html += unit.html(i);
  return html;
}

export function page(kind, size) {
  switch (kind) {
    case "article":
      return { head: "", body: repeat(ARTICLE_UNIT, size) };
    case "dense":
      return { head: DENSE_STYLE, body: repeat(DENSE_UNIT, size) };
    case "app":
      return { head: APP_SCRIPT, body: repeat(APP_UNIT, size) };
    case "sheet":
      return { head: SHEET_STYLE, body: repeat(SHEET_UNIT, size) };
    default:
      throw new Error(`Unknown page kind: ${kind}`);
  }
}

/**
 * The dense grid holds about 2,700 cells at 1280x720,
 * so larger dense pages only add elements below the viewport.
 *
 * The sheet has about 500,000 elements and 10,000 targets.
 * 720 of the targets are in the viewport.
 */
export const SCENARIOS = [
  ["article", 1_000],
  ["article", 10_000],
  ["article", 100_000],
  ["dense", 500],
  ["dense", 2_500],
  ["app", 1_000],
  ["app", 10_000],
  ["sheet", 500_000],
];
