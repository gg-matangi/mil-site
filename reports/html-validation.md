# HTML validity (budget B22)

**Date:** 10 December 2026

## Status: external validator NOT used

The plan allows pasting the built HTML of five pages into the W3C Nu validator only if the owner
allows external tools. No such permission was given, and the build rules forbid sending project
content to outside services, so **no page was submitted to the W3C validator**.

## What stands in for it

| Check | Covers | Result |
|---|---|---|
| React / Next.js build and hydration | Invalid nesting (for example a `<div>` inside a `<p>`) raises a hydration warning; the browser tests fail on any console warning or error on all 21 template URLs | see `reports/verify-summary.md` (browser tests) |
| axe-core (`npm run a11y`) | duplicate ids used by ARIA, invalid ARIA attributes and roles, list and table structure, landmark structure, `lang` | 0 violations required |
| Lighthouse "Best practices" and "SEO" | doctype, charset, viewport, valid `rel=canonical`, valid `hreflang`/`robots`, crawlable links | ≥ 90 required on every template |
| `scripts/check-seo.mjs` | exactly one `<h1>`, one `<title>`, one meta description, one canonical per page, on all 54 pages | pass required |
| `scripts/check-structured-data.mjs` | every JSON-LD block parses and has the required properties | pass required |
| `scripts/check-images.mjs` | `width`, `height` and `alt` on every `<img>` | pass required |
| `scripts/run-linkinator.mjs` | every internal link, resource and `#fragment` resolves | 0 broken required |

## To do by the owner (optional, 5 minutes)

After the first Vercel preview exists, open https://validator.w3.org/nu/ and check these five
addresses by URL (the preview must be reachable without login, or use the production site after
launch): `/`, `/industry/agrochemicals/`, `/chemistry/fatty-alcohol-ethoxylate/`, `/contact/`,
`/blog/benefits-using-wetting-agents-pesticide-applications/`. Report anything listed as an
**error** to the developer; "info" and "warning" lines about trailing slashes on void elements are
harmless.
