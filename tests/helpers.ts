import { expect, type ConsoleMessage, type Page } from '@playwright/test';
import templateUrls from './template-urls.json' with { type: 'json' };

export const TEMPLATE_URLS: string[] = templateUrls;

/** '/' -> 'home', '/chemistry/resin/' -> 'chemistry-resin', '/404.html' -> '404'. */
export function urlLabel(url: string): string {
  if (url === '/') return 'home';
  return url.replace(/\.html$/, '').replace(/^\/|\/$/g, '').replace(/\//g, '-');
}

const IGNORED = [
  // Chromium logs failed loads of the intentionally missing page as a console error.
  /Failed to load resource: the server responded with a status of 404/,
  // Software WebGL (SwiftShader) performance notices in headless Chromium.
  /GPU stall due to ReadPixels/,
  /Automatic fallback to software WebGL/,
];

/** Collects console errors/warnings and page errors (budget B24). Call `expectClean()` at the end. */
export function collectConsole(page: Page, { allow404 = false }: { allow404?: boolean } = {}) {
  const problems: string[] = [];
  const onConsole = (msg: ConsoleMessage) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    const text = msg.text();
    if (IGNORED.slice(allow404 ? 0 : 1).some((re) => re.test(text))) return;
    problems.push(`[${msg.type()}] ${text}`);
  };
  page.on('console', onConsole);
  page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
  return {
    problems,
    expectClean() {
      expect(problems, 'console errors/warnings').toEqual([]);
    },
  };
}

export async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}

/** rgb(a) string of a hex colour, as getComputedStyle reports it. */
export function rgb(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}
