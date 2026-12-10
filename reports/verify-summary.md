# Verify summary

Run on 2026-12-10 05:58 UTC · Windows_NT 10.0.26300 · Intel(R) Core(TM) Ultra 5 235U (14 threads) · Node v24.21.0
Mode: full. Build made with SHOW_PLACEHOLDERS=false.

| Step | Result | Time |
|---|---|---|
| ESLint | passed | 7 s |
| TypeScript | passed | 4 s |
| Unit tests (Vitest) | passed | 13 s |
| Production build (placeholders hidden) | passed | 17 s |
| All content pages prerendered (none dynamic) | passed | 1 s |
| JavaScript, 3D chunk and font budgets | passed | 3 s |
| Character model contract | passed | 2 s |
| Colour contrast of all token pairs | passed | 2 s |
| SEO and structured data | passed | 3 s |
| No unconfirmed company claims in HTML | passed | 2 s |
| Images: size attributes, alt, files | passed | 1 s |
| Redirect map (2,485 old URLs, live) | passed | 7 s |
| Browser tests (Playwright) | FAILED | 440 s |
| Accessibility (axe, WCAG 2.2 AA) and ARIA | not run |  |
| Links and anchors | not run |  |
| Lighthouse mobile, every template (median of 3) | not run |  |
| Home LCP element is the H1 | not run |  |
| Lighthouse desktop, every template (median of 3) | not run |  |

**Result: FAILED at "Browser tests (Playwright)".** Fix it and re-run with `npm run verify -- --from=e2e`.
