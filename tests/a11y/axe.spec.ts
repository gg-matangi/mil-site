import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { TEMPLATE_URLS, urlLabel } from '../helpers';

// WCAG 2.2 AA with axe on every template sample URL at 360 px and 1440 px (budget B12).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const results: { url: string; width: number; violations: unknown[] }[] = [];

for (const url of TEMPLATE_URLS) {
  for (const width of [360, 1440]) {
    test(`axe ${urlLabel(url)} @${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url);
      await page.waitForLoadState('load');
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      results.push({
        url,
        width,
        violations: violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => n.target.join(' ')) })),
      });
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  }
}

test.afterAll(async () => {
  if (results.length === 0) return;
  const dir = path.resolve(import.meta.dirname, '..', '..', 'reports', 'a11y');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `axe-worker-${test.info().workerIndex}.json`);
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
});
