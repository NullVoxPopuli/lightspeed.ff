import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const ORIGIN = "http://lightspeed.test";

const CONTENT_SCRIPT = readFileSync(
  fileURLToPath(new URL("../src/content/index.js", import.meta.url)),
  "utf8",
);

/**
 * Load `body` into the page with the content script in <head>.
 *
 * The script loads as a classic script before any page markup,
 * which matches `"run_at": "document_start"` in the manifest.
 *
 * The page comes from a routed origin,
 * so no server runs and every API sees a normal http page.
 */
export async function load(page, body, { head = "" } = {}) {
  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <script src="/content/index.js"></script>
    ${head}
  </head>
  <body>${body}</body>
</html>`;

  await page.route(`${ORIGIN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());

    if (pathname === "/content/index.js") {
      return route.fulfill({
        contentType: "text/javascript",
        body: CONTENT_SCRIPT,
      });
    }

    return route.fulfill({ contentType: "text/html", body: html });
  });

  await page.goto(`${ORIGIN}/`);
}
