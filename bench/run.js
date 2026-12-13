/**
 * Times hint mode on synthetic pages of several sizes, in Firefox.
 *
 * Usage:
 *   pnpm bench
 *   pnpm bench --filter article --samples 30
 *   pnpm bench --out before.json
 *   pnpm bench --compare before.json
 *
 * Metrics, per scenario, in milliseconds:
 * - find: `findTargets()`, the scan of the page
 * - enter: `HintMode.enter()`, the scan plus the markers
 * - layout: `HintMode.enter()` plus the style and layout of the markers
 * - draw: from the `f` keydown to the first frame that shows the markers
 *
 * Compare runs from the same machine only.
 */
import { parseArgs } from "node:util";
import { readFileSync, writeFileSync } from "node:fs";
import { firefox } from "@playwright/test";
import { load } from "../support/page.js";
import { page as makePage, SCENARIOS } from "./pages.js";

const { values: args } = parseArgs({
  options: {
    filter: { type: "string" },
    samples: { type: "string", default: "20" },
    warmup: { type: "string", default: "3" },
    out: { type: "string" },
    compare: { type: "string" },
  },
});

const SAMPLES = Number(args.samples);
const WARMUP = Number(args.warmup);

/**
 * Firefox rounds `performance.now()` to 1ms by default,
 * which hides changes on small pages.
 */
const browser = await firefox.launch({
  firefoxUserPrefs: {
    "privacy.reduceTimerPrecision": false,
    "privacy.resistFingerprinting": false,
  },
});

const version = browser.version();

const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
});

/**
 * Runs in the page, so the timings hold no protocol round trips.
 */
async function measure({ samples, warmup }) {
  const find = [];
  const enter = [];
  const layout = [];

  const nextFrame = () =>
    new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

  let targets = 0;

  for (let i = 0; i < warmup + samples; i++) {
    /**
     * Reading `offsetWidth` flushes style and layout.
     * A flush before each start keeps old work out of the timing.
     */
    document.body.offsetWidth;
    let start = performance.now();
    targets = findTargets().length;
    const findTime = performance.now() - start;

    await nextFrame();

    document.body.offsetWidth;
    start = performance.now();
    HintMode.enter();
    const enterTime = performance.now() - start;
    document.body.offsetWidth;
    const layoutTime = performance.now() - start;
    HintMode.exit();

    await nextFrame();

    if (i < warmup) continue;
    find.push(findTime);
    enter.push(enterTime);
    layout.push(layoutTime);
  }

  return {
    elements: document.getElementsByTagName("*").length,
    targets,
    find,
    enter,
    layout,
  };
}

/**
 * Runs before the content script,
 * so this listener sees the `f` keydown before the content script stops it.
 */
function recordKeyTime() {
  window.addEventListener(
    "keydown",
    (event) => {
      window.keyTime = event.timeStamp;
    },
    true,
  );
}

/**
 * Resolves after the first paint that shows the markers.
 *
 * A timeout from inside an animation frame runs after that frame paints.
 */
function watchDraw() {
  window.draw = new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (!HintMode.active) return;
      observer.disconnect();
      requestAnimationFrame(() =>
        setTimeout(() => resolve(performance.now() - window.keyTime)),
      );
    });
    observer.observe(document.documentElement, { childList: true });
  });
}

/**
 * Presses real keys, so the timing holds the whole path of the `f` key.
 */
async function measureDraw(tab, { samples, warmup }) {
  const draw = [];

  for (let i = 0; i < warmup + samples; i++) {
    await tab.evaluate(watchDraw);
    await tab.keyboard.press("f");
    const time = await tab.evaluate(() => window.draw);
    await tab.keyboard.press("Escape");
    await tab.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => setTimeout(resolve)),
        ),
    );

    if (i >= warmup) draw.push(time);
  }

  return draw;
}

function stats(times) {
  const sorted = times.slice().sort((a, b) => a - b);
  const at = (q) =>
    sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  return { median: at(0.5), p95: at(0.95), min: sorted[0] };
}

const results = {};

for (const [kind, size] of SCENARIOS) {
  const name = `${kind}-${size}`;
  if (args.filter && !name.includes(args.filter)) continue;

  const tab = await context.newPage();
  await tab.addInitScript(recordKeyTime);
  const { head, body } = makePage(kind, size);
  await load(tab, body, { head });

  const raw = await tab.evaluate(measure, { samples: SAMPLES, warmup: WARMUP });
  const draw = await measureDraw(tab, { samples: SAMPLES, warmup: WARMUP });
  await tab.close();

  results[name] = {
    elements: raw.elements,
    targets: raw.targets,
    find: stats(raw.find),
    enter: stats(raw.enter),
    layout: stats(raw.layout),
    draw: stats(draw),
  };

  process.stderr.write(`done ${name}\n`);
}

await browser.close();

const baseline = args.compare
  ? JSON.parse(readFileSync(args.compare, "utf8")).results
  : null;

function cell(name, metric) {
  const { median, p95 } = results[name][metric];
  let text = `${median.toFixed(2)} (p95 ${p95.toFixed(2)})`;

  const before = baseline?.[name]?.[metric]?.median;
  if (before) {
    const change = ((median - before) / before) * 100;
    text += ` ${change > 0 ? "+" : ""}${change.toFixed(0)}%`;
  }
  return text;
}

const rows = [];
for (const name of Object.keys(results)) {
  const { elements, targets } = results[name];
  rows.push({
    scenario: name,
    elements,
    targets,
    "find ms": cell(name, "find"),
    "enter ms": cell(name, "enter"),
    "layout ms": cell(name, "layout"),
    "draw ms": cell(name, "draw"),
  });
}

console.log(
  `\nFirefox ${version}, ${SAMPLES} samples, median (p95)${baseline ? `, change vs ${args.compare}` : ""}\n`,
);
console.table(rows);

if (args.out) {
  writeFileSync(
    args.out,
    `${JSON.stringify({ firefox: version, samples: SAMPLES, results }, null, 2)}\n`,
  );
  console.log(`\nWrote ${args.out}`);
}
