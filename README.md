# Matangi Industries website (phase 1)

The new site for https://www.matangiindustries.com/ — 53 pages (home, 8 markets, 28 chemistries,
company pages, blog, contact) plus a 404 page and one small server function for the enquiry form.

- **Framework:** Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 6.0.3
- **Hosting:** Vercel, deployed from the GitHub repository `gg-matangi/mil-site` (branch `main`)
- **Content:** Markdown/YAML files in `content/`, checked by a validator on every build
- **3D:** one small character on the home page (React Three Fiber); everything works without it

Other documents in this folder:

| File | What it is |
|---|---|
| `DEPLOY_CHECKLIST.md` | Step-by-step go-live list (GitHub push, Vercel, DNS, e-mail, checks) |
| `DECISIONS.md` | Every place the build differs from the plan, and why |
| `PROGRESS.md` | Status of all 51 build tasks with the check that was run |
| `CHARACTER_HANDOFF.md` | Brief for the 3D artist and how to swap the model |
| `LICENSES.md` | Fonts, packages and image sources |
| `reports/` | Test, accessibility, Lighthouse, redirect and placeholder reports |

---

## Install

Requirements: **Node.js 24** (22.12 or newer also works; 25 is not supported) and npm 11.

```
npm ci
```

`npm ci` installs exactly the versions in `package-lock.json`. All versions are pinned on purpose;
see "Upgrading" at the end before changing any.

For local work copy `.env.example` to `.env.local`. The example file contains only Cloudflare's
public Turnstile **test** keys and `EMAIL_PROVIDER=mock`, so nothing is sent anywhere.

## Run locally

Two ways:

```
npm run dev          # development server with live reload, http://localhost:3000
```

```
npm run build        # production build (about 15–30 seconds)
npm run start        # serves the production build at http://localhost:8788
```

Useful switches while looking at the site:

| Address / setting | Effect |
|---|---|
| `http://localhost:8788/?no3d=1` | Home page with the 3D character switched off (poster only) |
| `http://localhost:8788/?force3d=1` | Skips the device-capability check (not the reduced-motion check) |
| `SHOW_PLACEHOLDERS=true` (in `.env.local`) | Shows the yellow "PLACEHOLDER" notes for missing content |
| `SHOW_PLACEHOLDERS=false` | What the public will see: placeholders and unconfirmed facts hidden |

The enquiry form works locally: with `EMAIL_PROVIDER=mock` the message is printed in the terminal
that runs `npm run start` instead of being e-mailed.

## Build

```
npm run build
```

Before Next.js builds, three scripts run automatically (`prebuild`):

1. `build-tokens` — turns `design-tokens.json` into `src/styles/tokens.css`
2. `validate-content` — checks every file in `content/` against its schema; **the build stops with
   the file name and field if something is wrong**
3. `build-redirects` — turns `content/redirects/redirect-map.csv` (2,485 old addresses) into
   `src/generated/redirects.json` (429 rules)

The build output lists every route. All pages must show `○` or `●` (static). Only `/api/enquiry`
is `ƒ` (a server function). `node scripts/check-static.mjs` checks this.

The build needs nothing outside this folder. (The `audit/` and `plan/` folders were only used while
the site was being written; scripts that read them — `npm run assets`, `npm run import:content` —
are one-off import tools and are not part of the build.)

## Test

| Command | What it checks |
|---|---|
| `npm run lint` / `npm run typecheck` | Code style and types |
| `npm run test` | Unit tests (content schemas, redirects, form validation, enquiry route, 3D gates) |
| `npm run test:e2e` | Browser tests: tile board, 3D on/off, keyboard, form, reduced motion, layout at 4 widths, page weight, responsiveness |
| `npm run a11y` | axe accessibility scan of every template at 360 px and 1440 px |
| `npm run lighthouse` / `npm run lighthouse:desktop` | Lighthouse on every template (needs a build) |
| `npm run links` | Internal link check over the whole built site |
| `npm run test:redirects` | Every old address in the redirect map against the running site |
| `npm run check:seo` | Titles, descriptions, canonicals, sitemap, structured data |
| `npm run check:claims` | Scans the built HTML for the unconfirmed claims that must not be published |
| `npm run budget:js` / `npm run check:model` / `npm run check:contrast` | JavaScript, 3D-model and colour-contrast budgets |
| `npm run report:placeholders` | Rewrites `reports/placeholders.md` (everything still missing) |
| `npm run verify` | Runs all of the above in order and writes `reports/verify-summary.md` |

Notes:

- Browser tests use the Chrome already installed on the machine if Playwright's own browser is not
  downloaded (`DECISIONS.md` DV-05). They start the site themselves on ports 8788 and 8789.
- The tests that measure 3D smoothness and response time run one at a time on purpose; running
  them in parallel gives false failures.
- Run `npm run build` with `SHOW_PLACEHOLDERS=false` before `check:claims`, `lighthouse` and
  `verify`, so that you test what the public will get.

## Deploy (Vercel)

Short version — the full list with every setting is in `DEPLOY_CHECKLIST.md`:

1. Push this folder to GitHub (`git push -u origin main`).
2. In Vercel: **Add New → Project → Import** `gg-matangi/mil-site`, framework preset **Next.js**,
   Node **24.x**, leave build and install commands at their defaults.
3. Add the environment variables from `.env.example` for Production and Preview.
4. Every later `git push` to `main` publishes automatically; every other branch gets a private
   preview address (previews tell search engines not to index them).

There is no `vercel.json`: redirects, security headers and caching are all in `next.config.ts`.

## Edit content

All words on the site live in `content/`:

```
content/pages/         one file per company page (home, about, contact, …)
content/markets/       one file per market (8)
content/chemistries/   one file per chemistry (28)
content/blog/          one file per blog post
content/site/          company facts, contacts, certificates, navigation
content/boards/        the home-page tile board
content/redirects/     old address → new address
```

Each file starts with a block between two `---` lines (the "front matter"). That block holds the
structured parts of the page: title, intro, benefits, FAQs, search-engine title and description.

**Example: change a question on the Acid Ethoxylate page**

1. Open `content/chemistries/acid-ethoxylate.mdx`.
2. Find the `faqs:` list. Each entry is two lines:

   ```yaml
   faqs:
     - q: Can I get Customized EO Content?
       a: Yes. You can choose EO chain lengths and HLB levels depending on how your formulation needs to behave.
   ```

3. Edit the text after `q:` (question) or `a:` (answer). To add a question, copy both lines of an
   entry and change them. Keep the two-space indentation exactly as it is. If the text contains a
   colon followed by a space, wrap the whole text in double quotes.
4. Run `npm run build`. If something is wrong the build stops and names the file and the field,
   for example `content/chemistries/acid-ethoxylate.mdx: faqs.2.a: Required`.
5. Commit and push. Vercel publishes the change in about a minute.

The FAQ block on the page and the FAQ data that search engines read are both generated from this
one list, so they cannot get out of step.

**Other common edits**

| To change… | Edit… |
|---|---|
| Phone numbers, addresses, e-mail | `content/site/contacts.json` |
| Company facts (founding year, capacity, counts) | `content/site/company.json` — a fact is shown publicly only when its `confirmed` flag is `true` |
| Certificates and their PDFs | `content/site/certifications.json` and `public/documents/certificates/` |
| Menu and footer links | `content/site/navigation.json` |
| Home-page tiles | `content/boards/tiles.json` (regenerate with `npm run tiles` after adding a market or chemistry) |
| An old address that should go somewhere else | `content/redirects/redirect-map.csv`, then `npm run build` and `npm run test:redirects` |
| Import the blog from WordPress | Put the export at `content-import/wordpress-export.xml`, run `npm run import:blog`; see `content-import/README.md` |

A field whose value starts with `PLACEHOLDER` is content the owner still has to supply. It is shown
only when `SHOW_PLACEHOLDERS=true`. The full list is in `reports/placeholders.md`.

**Images:** put the original in `assets-source/images/<folder>/`, add a row to
`content/assets/asset-map.csv`, and run `node scripts/optimize-images.mjs`. This writes the
web-sized AVIF/WebP/JPEG files to `public/images/` and updates `src/generated/image-manifest.json`.
Images are never enlarged beyond their original size.

## Replace the 3D character

The character on the home page is a placeholder generated by `scripts/build-placeholder-character.mjs`.
`CHARACTER_HANDOFF.md` is the brief for the 3D artist (required node names, animation clips,
size limits, licence). When the final file arrives:

1. Save it as `public/models/character.glb`.
2. In `src/components/three/character-config.ts` change one line:

   ```ts
   export const CHARACTER_MODEL_URL = '/models/character.glb';
   ```

3. Run `npm run check:model` (limits: file ≤ 1.5 MB, ≤ 30,000 triangles, the named nodes and clips
   present) and then `npm run build && npm run test:e2e`.
4. Redraw the poster (`src/components/three/character-poster.tsx`) to match the new silhouette —
   it is what visitors see before the 3D loads and on devices where 3D is switched off.
5. Record the artist and licence in `LICENSES.md`.

The 3D never blocks the page: it loads only after the page is idle, the stage is on screen, the
device passes a capability check and the visitor has interacted once. It is off for visitors who
ask for reduced motion, on data-saver connections and on low-memory devices, and it turns itself
off if the frame rate stays low. The pause button beside the character stops it at any time.

---

## Project layout

```
src/app/            routes (one folder per address), layout, sitemap, robots, api/enquiry
src/templates/      the 16 page templates
src/components/     ui, layout, board (tiles), three (3D), blocks, forms, seo
src/lib/            content loading and schemas, enquiry server code, consent, helpers
src/styles/         generated tokens, base styles
content/            all editable content
assets-source/      original images before optimisation
public/             optimised images, certificates, 3D model, fonts are bundled by Next.js
scripts/            build, import and check scripts
tests/              unit, e2e (browser) and a11y tests
reports/            outputs of the checks
```

## Upgrading

Versions are pinned exactly (no `^`). Two known constraints:

- `@react-three/fiber` 9.8.2 supports React up to 19.3.x. Do not move to React 19.4 until a newer
  fiber release allows it.
- `vite` is held at 7.3.8 with a `rollup` override so that the unit tests run on Windows machines
  that block unsigned native modules (`DECISIONS.md` DV-04). This affects tests only, not the site.

After any upgrade run `npm run build` and `npm run verify`.
