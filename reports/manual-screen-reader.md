# Screen reader check

**Date:** 10 December 2026

## Status: NOT PERFORMED

**No screen reader test was carried out.** The site was built and tested by an automated agent that
cannot listen to or operate NVDA, Narrator, JAWS, VoiceOver or TalkBack. Nothing in this file is a
substitute for a person using a screen reader, and the site must not be described as
"screen-reader tested" until the checklist at the end has been done by someone.

The plan (budget B15) asked for NVDA with Firefox and Narrator with Edge. That is still open.

## What was checked instead (automated, not equivalent)

These checks look at what the browser exposes to assistive technology (roles, names, states). They
catch missing labels and wrong structure; they cannot tell whether the page is *pleasant or even
understandable* when read aloud.

| Check | Tool | Pages |
|---|---|---|
| WCAG 2.0/2.1/2.2 A and AA rules | axe-core through Playwright (`npm run a11y`) | all 21 template URLs at 360 px and 1440 px |
| Accessibility tree of the home hero: the 3D canvas is absent, the poster is decorative, the pause button is a button with a pressed state | `tests/a11y/aria.spec.ts` (ARIA snapshot) | home |
| Tile board is a list of links; each link's name is the tile title followed by its description; symbols and numbers are not read | `aria.spec.ts`, `board.spec.ts` | home, hubs |
| Header buttons expose `aria-expanded` / `aria-controls`; the mobile menu is a dialog with a name | `aria.spec.ts`, `header.spec.ts` | all |
| Breadcrumb is a named navigation landmark with `aria-current="page"` | `aria.spec.ts` | all inner pages |
| Tables have a caption and column headers; wide tables sit in a named, focusable region | `aria.spec.ts` | market pages |
| Form: every control has a visible label; required state, error text and hint are tied to the control; the error summary is announced (`role="alert"`) and focused; success moves focus to its heading | `form.spec.ts`, `keyboard.spec.ts` | contact |
| One `h1` per page, headings in order, `lang="en"`, unique page titles, landmarks (`header`, `nav`, `main`, `footer`) | `scripts/check-seo.mjs`, axe | all 54 pages |
| Images: informative images have alt text, decorative ones have `alt=""` | `scripts/check-images.mjs` | all 54 pages |
| Lighthouse accessibility score | Lighthouse | all 21 template URLs, mobile and desktop |

Results of the latest run are in `reports/verify-summary.md`, `reports/a11y/` and
`reports/lighthouse/`.

## Things a human tester should listen for

These are the places where automated checks are weakest on this site:

1. **Tile boards.** Ten tiles on the home page, 28 on the chemistries hub. Is the order sensible? Is "Ag, 01" silent and
   only "Agro Chemicals — Emulsifiers, wetting agents…" read? Is it too long to listen to?
2. **3D character.** It should be completely silent. Only "Pause animation, button, not pressed"
   should exist. When it switches itself off nothing should be announced.
3. **Mega panels.** After opening "Chemistries", is it clear that a panel opened and how to leave it?
4. **Market pages.** 6–8 sections, each with a product list of up to 60 short codes
   (e.g. "Matcrop AD 101"). Are the codes read intelligibly? Is the "On this page" navigation enough
   to skip between sections?
5. **Formulation tables (Agro Chemicals).** Are column headers repeated when moving across cells?
6. **Enquiry form.** Are "(required)" and "(optional)" read once, not twice? Is the error summary
   read on a failed submit? Is the Turnstile frame announced in a way that makes sense, or is it
   noise? Is the success message read?
7. **Breadcrumb.** The current page is visually shortened with an ellipsis on narrow screens; the
   full name should still be read.
8. **PDF certificates.** The PDFs are scans supplied by the certifiers. They are almost certainly
   **not** accessible (image-only). The certificate name, scope and validity are given as text on
   the page for that reason.

## Checklist for the tester (about 45 minutes)

Use NVDA + Firefox and Narrator + Edge on Windows; VoiceOver + Safari on an iPhone if available.

| # | Page | Task | Pass? | Notes |
|---|---|---|---|---|
| 1 | Home | Read from the top with the down arrow as far as the tile board | | |
| 2 | Home | List headings (NVDA: `Insert+F7`); list landmarks | | |
| 3 | Home | Open a market from the board | | |
| 4 | Any | Open and close "Markets" in the header; on a phone open and close "Menu" | | |
| 5 | Agro Chemicals | Jump to "Wetting agents" with "On this page"; read three products | | |
| 6 | Agro Chemicals | Read the first formulation table cell by cell | | |
| 7 | Fatty Alcohol Ethoxylate | Open two FAQ items | | |
| 8 | Certificates | Find the validity of the ISO 14001 certificate and its download link | | |
| 9 | Contact | Submit empty; fix the errors from the summary; submit | | |
| 10 | Blog post | Read the post; check image descriptions | | |

Record the screen reader and browser versions, and file anything confusing as a bug even if the
automated checks pass.
