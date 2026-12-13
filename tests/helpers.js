import { expect } from "@playwright/test";
import { load } from "../support/page.js";

/**
 * The extension draws into closed shadow roots on popover hosts.
 *
 * Tests open those roots, so they can read what the user sees.
 * Shadow roots of the page itself keep the mode the page asked for.
 */
function openExtensionShadowRoots() {
  const attachShadow = Element.prototype.attachShadow;

  Element.prototype.attachShadow = function (init) {
    if (this.hasAttribute("popover")) {
      return attachShadow.call(this, { ...init, mode: "open" });
    }
    return attachShadow.call(this, init);
  };
}

/**
 * Every click, mousedown, and focus on an element with an id,
 * in the order that they happened.
 */
function recordEvents() {
  window.steps = [];

  for (const type of ["mousedown", "click", "focus"]) {
    document.addEventListener(
      type,
      (event) => {
        const target = event.composedPath()[0];
        if (target.id) window.steps.push(`${type} ${target.id}`);
      },
      true,
    );
  }
}

export async function visit(page, body) {
  await page.addInitScript(openExtensionShadowRoots);
  await page.addInitScript(recordEvents);
  await load(page, body);
}

export function steps(page) {
  return page.evaluate(() => window.steps);
}

/**
 * The hint labels on screen, in document order of their targets.
 */
export function hints(page) {
  return page.evaluate(() => {
    const labels = [];

    for (const host of document.querySelectorAll("[popover]")) {
      if (!host.shadowRoot) continue;

      for (const marker of host.shadowRoot.querySelectorAll(".marker")) {
        if (marker.style.display === "none") continue;
        labels.push(marker.textContent);
      }
    }

    return labels;
  });
}

/**
 * The label and viewport position of each hint on screen.
 */
export function markers(page) {
  return page.evaluate(() => {
    const found = [];

    for (const host of document.querySelectorAll("[popover]")) {
      if (!host.shadowRoot) continue;

      for (const marker of host.shadowRoot.querySelectorAll(".marker")) {
        if (marker.style.display === "none") continue;
        const rect = marker.getBoundingClientRect();
        found.push({
          label: marker.textContent,
          left: rect.left,
          top: rect.top,
        });
      }
    }

    return found;
  });
}

/**
 * The text of the command badge, or null when no badge shows.
 */
export function badge(page) {
  return page.evaluate(() => {
    for (const host of document.querySelectorAll("[popover]")) {
      const label = host.shadowRoot?.querySelector(".badge");
      if (label && host.isConnected) return label.textContent;
    }
    return null;
  });
}

/**
 * Press `f` and wait until the markers are on screen.
 */
export async function jump(page) {
  await page.keyboard.press("f");
  await expect.poll(() => badge(page)).toBe("Jump");
}
