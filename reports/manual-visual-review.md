# Visual review

**Date:** 10 December 2026 · **Build:** production build, `SHOW_PLACEHOLDERS=false`
**Reviewer:** the build agent, looking at screenshots taken in Google Chrome on Windows 11 and at the
live page in the in-app browser. **Not reviewed by a person, and not looked at on a physical phone
or tablet.** Screen widths were emulated in a desktop browser.

## What was looked at

Full-page screenshots of every template at **360, 768, 1024 and 1440 px**, written by
`tests/e2e/responsive.spec.ts` to `reports/screenshots/` (git-ignored; regenerate with
`npm run test:e2e`). Pages taller than 8,000 px are saved in parts (`…-360-part2.jpg`).

| Template | Sample page | 360 | 768 | 1024 | 1440 |
|---|---|---|---|---|---|
| t01 Home (fallback poster) | `/?no3d=1` | ✔ | ✔ | ✔ | ✔ |
| t01 Home (3D character running) | `/?force3d=1` | ✔ | ✔ | ✔ | ✔ |
| t02 Products overview | `/product/` | ✔ | ✔ | ✔ | ✔ |
| t03 Markets hub / Chemistries hub | `/market-application/`, `/chemistries/` | ✔ | ✔ | ✔ | ✔ |
| t04 Market | `/industry/agrochemicals/`, `/industry/food-additives/` | ✔ | ✔ | ✔ | ✔ |
| t05 Chemistry | `/chemistry/fatty-alcohol-ethoxylate/`, `/chemistry/resin/` | ✔ | ✔ | ✔ | ✔ |
| t06–t11 Company pages | custom synthesis, R&D, capability, environment, certificates, about, careers | ✔ | ✔ | ✔ | ✔ |
| t12 Blog index, t13 Blog post | `/blog/`, the one migrated post | ✔ | ✔ | ✔ | ✔ |
| t14 Contact, thank-you | `/contact/`, `/contact/thank-you/` | ✔ | ✔ | ✔ | ✔ |
| t15 Legal | `/privacy-policy/` | ✔ | ✔ | ✔ | ✔ |
| t16 Not found | `/404.html` | ✔ | ✔ | ✔ | ✔ |

Also checked:

- **320 px** (smallest phone / WCAG reflow width): no horizontal scrolling and nothing sticking out
  of the screen on any template (automated in the same test, header included).
- **200 % zoom** (640 px layout at 1280): no clipped tile text, no horizontal scrolling.
- **Forced colours** (Windows high contrast): home and contact — tiles keep a border, the focus ring
  is visible, form controls and buttons are outlined (`home-forced-colors-1280.jpg`,
  `contact-forced-colors-1280.jpg`).
- **Reduced motion:** no canvas, poster only; colour changes are instant.
- **No JavaScript:** poster and all tiles are present and are plain links.
- **Late web fonts:** pages painted in the fallback font first and then in IBM Plex
  (`reports/cls-font-swap.json`).

## Findings and what was done

| # | Finding | Where | Action |
|---|---|---|---|
| 1 | Header content (logo + "Enquire" + "Menu") was 6 px wider than the space available at 360 px; "Menu" sat closer to the edge than the logo | all pages, 360–399 px | Logo 128 px wide and smaller gap below 400 px. Header is now part of the automated overflow check |
| 2 | Breadcrumb wrapped onto a second line with a large gap | inner pages with long names, phones | One-line breadcrumb; current page shortened with an ellipsis (decision DV-46) |
| 3 | Text columns changed width when the web font replaced the fallback font, so paragraphs re-wrapped and content below jumped (layout shift up to 0.068) | all pages with a lead paragraph | Column widths no longer depend on the font (`em` instead of `ch`); fallback font scaled per weight (DV-45). Now 0 on 19 of 21 templates, at most 0.025 |
| 4 | Small icons beside wrapping text were squeezed (download arrow on certificate cards, menu icon) | certificates, header | Icons keep their size (`flex: none`) |
| 5 | In two-column form rows, the input beside a field with a hint line was stretched taller than its neighbours | contact, ≥ 640 px | Fields no longer stretch; labels align at the top and inputs at the bottom of the row |
| 6 | Full-page screenshots of very tall pages repeated the top of the page after 8,192 px | capture only (not the site) | Screenshots are taken in parts |
| 7 | Hero text was the second-largest element and lost the "largest paint" role to the lead paragraph (found in M2) | home | Short hero lead; h1 is the LCP element (DV-17) |

## Things that look acceptable but are worth the owner's eye

These are judgement calls or consequences of missing material, not defects.

1. **The 3D character is a placeholder** — a blue sphere with eyes on a beaded tail. It is tidy but
   plainly not a finished mascot. See `CHARACTER_HANDOFF.md` (owner decision D-08).
2. **The logo is a 474 × 94 px PNG**, shown at 128–190 px wide. It is sharp at that size on normal
   screens and slightly soft on high-density phone screens. A vector logo fixes it (D-15).
3. **Photographs are small.** Only images whose ownership is not in doubt are used, and none is
   enlarged beyond its original size. Company pages therefore lean on text, icons and colour. The
   "Why Matangi" cards on the home page use four of the old site's photos at card size.
4. **Empty space under the character on phones.** The stage keeps a fixed 290 px box so that nothing
   moves when the 3D replaces the poster; the placeholder is smaller than the box.
5. **Market pages are long on phones** (Agro Chemicals is about 30 screens) because every product
   code of the old application pages is listed. The "On this page" chips at the top jump between
   sections.
6. **Product codes are set in a monospaced face** (IBM Plex Mono) on purpose, to read as data.
7. **Certificates page** shows four certificates only (ISO 9001, ISO 14001 & 45001, Halal, Kosher);
   the rest wait for confirmation (D-14).
8. **Blog** shows a single post until the WordPress export is imported (D-01).
9. **Contact page:** a gap between the consent tick-box and "Send enquiry" is the reserved space for
   the Turnstile spam check, which appears there (invisible with the test key).
10. **Legal pages** show their structure only; the text is the owner's to supply (D-13).

## Not checked

- Real phones and tablets (touch behaviour, real pixel density, real GPU for the 3D character).
- Safari and Firefox rendering.
- Printing.
- Dark mode: the design has a single light theme by plan.
