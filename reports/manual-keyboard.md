# Keyboard walkthrough

**Date:** 10 December 2026 · **Build:** production build, `SHOW_PLACEHOLDERS=false`, `next start` on port 8788
**Browser:** Google Chrome (installed stable channel) on Windows 11, driven through Playwright

## How this was done — read this first

The walkthrough was carried out by the build agent pressing real keys (`Tab`, `Shift+Tab`, `Enter`,
`Space`, `Esc`, arrow keys) in a real Chrome window through browser automation, and reading back where
focus landed, whether it was visible and what it was called. **No person sat at a keyboard.** The
same steps are kept as repeatable tests (`tests/e2e/keyboard.spec.ts`, `header.spec.ts`,
`board.spec.ts`, `form.spec.ts`, `consent.spec.ts`), so they run again on every `npm run test:e2e`.

Not covered: Firefox, Safari, a physical keyboard on a phone or tablet, switch devices, voice control.
A short human pass in Firefox and Safari before launch is recommended (15 minutes, checklist at the end).

## Pages walked

| Page | Width | Focus stops | Result |
|---|---|---|---|
| Home (`/?no3d=1`, poster state) | 1280 | every link, button and tile from the skip link to the last footer link | pass |
| Home with the 3D character (`/?force3d=1`) | 1280 | pause/play button and the tiles around it | pass |
| Market: Agro Chemicals (`/industry/agrochemicals/`) | 1280 | whole page, incl. "On this page" links and the scrollable formulation tables | pass |
| Chemistry: Fatty Alcohol Ethoxylate | 1280 | whole page, incl. the FAQ disclosure items | pass |
| Contact (`/contact/`) | 1280 | whole page, incl. every form control | pass |
| Header mega panels (Markets, Chemistries, Company) | 1280 | open, move inside, close | pass |
| Mobile menu | 375 | open, accordions, links, close | pass |
| Consent banner (test build with a tracker configured) | 1280 | Accept / Reject / Cookie settings | pass |

## What was checked on every page

1. **No keyboard trap.** `Tab` from the top of the page reaches the end of the document and leaves it;
   `Shift+Tab` walks back.
2. **Every stop is visible.** The focused element has a size, is not `visibility: hidden`, and is not
   covered by the sticky header (WCAG 2.2 "Focus not obscured"): its top edge is below the header's
   bottom edge after the browser scrolls it into view.
3. **Every stop shows a focus ring.** Computed outline width ≥ 2 px (design token: 3 px ring with a
   2 px offset; colour contrast of the ring against every background it sits on is part of
   `npm run check:contrast`).
4. **Order follows the page.** Skip link → logo → navigation → "Send enquiry" → breadcrumbs → content
   in reading order → call-to-action band → footer. On the tile board the tab order is the DOM order
   of the list.
5. **Every stop has a name** (link text, button text or `aria-label`).

## Component behaviour

| Component | Keys | Observed |
|---|---|---|
| Skip link | first `Tab`, then `Enter` | Becomes visible on focus; `Enter` moves focus to `<main>` |
| Header panels | `Enter` and `Space` on "Markets" etc. | Toggle `aria-expanded`; panel links are next in tab order; `Esc` closes and returns focus to the button; moving focus out closes the panel |
| Mobile menu | `Enter` on "Menu" | Opens as a dialog; focus stays inside (wraps from last to first control); accordions open with `Enter`/`Space`; `Esc` closes and returns focus to "Menu" |
| Tile board | `Tab` / `Shift+Tab`, `Enter` | Each tile is one link; focus gives the same colour change as hover without moving the tile; `Enter` follows the link |
| 3D character | `Tab` to "Pause animation", `Space`/`Enter` | Toggles `aria-pressed` and the label ("Pause animation" / "Play animation"); the canvas itself is not focusable and is hidden from assistive technology. If the character switches itself off while the button has focus, focus moves to the stage instead of being lost |
| "On this page" links (market pages) | `Enter` | Scrolls to the section, which is not hidden under the header; next `Tab` continues inside that section |
| Wide tables | `Tab` | The scroll container is focusable (`role="region"`, named after the table caption) and scrolls with the arrow keys |
| FAQ | `Enter` / `Space` on a question | Native `<details>`; opens and closes; answer is next in reading order |
| Enquiry form | `Tab`, `Space`, arrow keys, `Enter` | Radio group moves with arrows; `Space` ticks the consent box; `Enter` submits. With errors, focus moves to the error summary; each summary link moves focus to its field; fields carry `aria-invalid` and their message through `aria-describedby`. After a successful send, focus moves to the confirmation heading |
| Honeypot field | — | Not reachable with `Tab` and hidden from assistive technology |
| Consent banner (only when a tracker is configured) | `Tab`, `Enter` | Both buttons reachable and equal; choice is kept; "Cookie settings" in the footer reopens it |

## Findings and fixes made during this milestone

| Finding | Fix |
|---|---|
| Error summary did not always receive focus after a failed submit (focus was requested before the summary existed) | Focus is now set in an effect that runs after the summary has rendered |
| If the frame-rate guard removed the 3D character while "Pause animation" had focus, focus fell back to the top of the page | Focus is moved to the stage container before the button is removed |
| With smooth scrolling, a focus move scrolled gradually and the target was briefly off-screen | Smooth scrolling removed; in-page jumps are instant |
| Breadcrumb links wrapped onto a second, widely spaced line on phones | Breadcrumb is one line; the current page is shortened with an ellipsis |
| Turnstile container carried an `aria-label` on a plain `<div>` (not allowed by ARIA; reported by axe) | Attribute removed; Cloudflare's widget names its own frame |

## Open points

- The Turnstile widget is a third-party frame. With Cloudflare's **test** key it needs no interaction.
  With a real key in "Managed" mode it can show a checkbox; Cloudflare states it is keyboard
  operable, but this could not be tested here (no real key).
- Not verified by a human, and not verified in Firefox or Safari.

## Ten-minute human check before launch

1. Home: press `Tab` repeatedly from the address bar. You should always see where you are.
2. Open "Markets" with `Enter`, go to a market, press `Esc` — focus returns to "Markets".
3. On the home page reach "Pause animation" and press `Space`.
4. Contact: submit the empty form with `Enter`; the red summary should be focused and its links
   should jump to the fields.
5. Narrow the window to phone width, open "Menu" with `Enter`, close it with `Esc`.
6. Repeat steps 1 and 4 in Firefox and, if available, Safari.
