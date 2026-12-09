# PROGRESS

Mirror of `plan/13_roadmap_tasks.json` (51 tasks). Status: `todo | doing | done | blocked`.
Hosting override in force: Vercel + GitHub (see DECISIONS.md, "D-11 resolved"). Where a plan check says `out/…` or `wrangler`, the Vercel equivalent was run (`.next/server/app` via `scripts/lib/built-html.mjs`, `next start -p 8788`).

| Task | Title | Status | Date | Acceptance result |
|---|---|---|---|---|
| M0-01 | Preflight: read plan, check toolchain, create PROGRESS.md | done | 2026-12-09 | node v24.21.0, npm 11.19.0, git 2.56.1; PROGRESS.md lists all 51 ids; plan consistency check clean (51 tasks, all depends_on and plan inputs exist) |
| M0-02 | Scaffold Next.js 16.5.1 static-export app with exact pinned dependencies | done | 2026-12-09 | npm ci + npm run build OK on Next 16.5.1; all 7 pinned versions match; prerendered index.html present at .next/server/app/index.html (Vercel layout, no out/) |
| M0-03 | Tooling: ESLint 9 flat config, Prettier, Vitest, Playwright, wrangler config, npm scripts | done | 2026-12-09 | PARTIAL: lint, typecheck, vitest (10 tests) pass; all 15 required npm scripts present; no wrangler.toml (Vercel). 'npx playwright install chromium' FAILED (network TLS block on cdn.playwright.dev) -> installed Chrome 158 used via channel (DV-05). Vitest runs on vite 7 + rollup wasm (DV-04) |
| M0-04 | Content loader, zod schemas and validate-content script | done | 2026-12-09 | vitest content-schemas 8/8; validate-content fixtures exit 0; invalid fixtures exit 1 with file path + field |
| M0-05 | Repo hygiene: git init, .gitignore, .env.example, README stub; commit M0 | done | 2026-12-09 | git repo = site/ (branch main, origin = github.com/gg-matangi/mil-site, remote empty, nothing pushed); commit 'M0:' made, status clean; .env.example has all 13 variables of plan/12 §4. Temporary commit author used (no git identity on this machine, see DECISIONS.md) |
| M1-01 | Design tokens to CSS variables + computational contrast check | done | 2026-12-09 | build-tokens OK (136 variables); check:contrast 83/83 pairs pass and 44/44 declared ratios match (signal + signalDeep included); vitest contrast 6/6 incl. failing-pair fixture; tokens.css contains --hue-green-deep: #1E6B3A and --accent: #2C6598 |
| M1-02 | Self-hosted IBM Plex fonts via next/font/local | done | 2026-12-09 | copy-fonts OK (Plex Sans variable 45.7 KB + Plex Mono 500 14.9 KB, unmodified); build OK; prerendered home HTML has 1 woff2 preload; LICENSES.md lists IBM Plex + SIL Open Font License 1.1 |
| M1-03 | Base styles: reset, typography, focus ring, reduced motion, layout utilities, Container/Section | done | 2026-12-09 | build OK; playwright base.spec 3/3 (body rgb(15,27,45), h1 in IBM Plex Sans and font loaded, focus-visible outline 3px solid, reduced motion <= 0.01s, no horizontal scroll at 320px) |
| M1-04 | UI primitives: Button/ButtonLink, TextLink, Icon set, VisuallyHidden, ResponsiveImage, PlaceholderNote | done | 2026-12-09 | vitest ui 7/7 (ButtonLink is <a>, Icon aria-hidden by default, ResponsiveImage <picture> + width/height, PlaceholderNote hidden when SHOW_PLACEHOLDERS=false); lint + typecheck clean |
| M1-05 | Site chrome: SkipLink, SiteHeader (mega panels + mobile menu), AccentStrip, Breadcrumbs, CtaBand, SiteFooter + navigation/contacts seed data | done | 2026-12-09 | build OK; playwright header.spec 4/4 (skip link first stop; Markets button Enter/Space toggle aria-expanded, hover alone does not open, Esc closes + refocus; 375px menu dialog focus trap + Esc; footer 4 addresses + 4 tel:+91 department links); axe home 0 violations at 360 and 1440 |
| M1-06 | SEO helpers: buildMetadata, JsonLd, Organization schema in layout; commit M1 | done | 2026-12-09 | vitest metadata 8/8 (title template, canonical trailing slash, noindex flag, Organization without legal name/foundingDate); prerendered home has Organization JSON-LD and no 'Private Limited'; commit M1 made |
| M2-01 | Tile board: tiles.json seed + TileBoard/Tile as CSS Grid of links with hue variables (no JS) | done | 2026-12-09 | build OK; board.spec @css 7/7: columns 2/4/6/8 at 360/768/1024/1440, hover = focus-visible background = deep hue, bounding box identical before/after, every tile an <a> named title + description, DOM order = visual order, tab order = DOM order |
| M2-02 | Shared state: zustand vanilla board-store, AccentSync, use-board-tile (pointer, focus, touch press) | done | 2026-12-09 | vitest board-store 8/8 (activate/clear, 80 ms debounce, clear(id) ignores non-active id); board.spec @accent 3/3 (focus sets --accent on <html> to deep hue, blur returns to #2C6598, touch pointerdown sets accent before navigation) |
| M2-03 | 3D capability check (three-capability.ts) with unit-tested heuristics | done | 2026-12-09 | vitest three-capability 21/21 (table-driven incl. reduced motion, no WebGL, saveData, deviceMemory 2, 4 cores -> reduced, 8 cores + 8 GB -> full, battery, runtime frame budget) |
| M2-04 | CharacterPoster SVG + CharacterStage (figure, caption, pause/play, data-3d, idle+intersection lazy loader) | done | 2026-12-09 | build OK; fallback.spec 5/5 + reduced-motion.spec 2/2: poster with JS disabled, WebGL disabled -> data-3d=none and no canvas, reduced motion -> no canvas and no model download, poster head fill follows --accent, stage box unchanged |
| M2-05 | Generate the procedural placeholder character .glb (gltf-transform) + model checker | done | 2026-12-09 | character:placeholder OK; check:model OK: 10/10 nodes, 4 materials, 5 clips, 4092 triangles (<= 20000), 45.6 KB (<= 150 KB), EXT_meshopt_compression present |
| M2-06 | CharacterCanvas + CharacterModel: R3F scene, meshopt GLTF, clips, look-at, tint from store in useFrame, frameloop policy, ErrorBoundary, disposal | done | 2026-12-09 | build OK; character.spec 3/3 (installed Chrome + SwiftShader): data-3d=full after first interaction, one canvas aria-hidden, hooks build: intro then idle, head colour moves toward focused tile hue within 1.5 s, sessionStorage flag, tab hidden -> frameloop never, pause stops frames, 0 console errors; __matangi3d absent in production build |
| M2-07 | Home prototype: hero + board + stage; verify LCP element, JS and 3D chunk budgets | done | 2026-12-09 | budget:js OK: home initial JS 144.7 KB gzip (<= 170), 3D chunk 257.2 KB gzip (<= 350) not referenced by HTML, fonts 59.2 KB; Lighthouse mobile home median of 3: perf 99 / a11y 100 / bp 100 / seo 100, LCP 1075 ms, CLS 0.000, TBT 102 ms; check-lcp-element: LCP element is the h1 |
| M2-08 | CHARACTER_HANDOFF.md; commit M2 | done | 2026-12-09 | CHARACTER_HANDOFF.md has all required sections (drop location, config constant, node and clip names, budgets, meshopt command, licence/assignment, verification checklist); commit M2 made |
| M3-01 | Seed content stubs for every route (titles, slugs, SEO from plan; bodies marked PLACEHOLDER) | todo | | |
| M3-02 | Content blocks A: PageIntro, InPageNav, ApplicationSection, ProductNameList, SpecTable, NumberedBenefits, VariantList, CheckList, FaqAccordion, CtaInline, InfoPanel, WhyStrip | todo | | |
| M3-03 | Content blocks B: HomeHero, SplitFeature, FeatureGrid, FactStrip, CertBadges, CertificateCard, DocumentLink, PostCards, TopicFilter, Timeline, Quote, LocationList, ContactCard, Gallery, ProcessSteps, CapabilityChips, LinkIndex, FamilyLegend, Prose | todo | | |
| M3-04 | Templates t01-t03 and routes: /, /product/, /market-application/, /chemistries/ | todo | | |
| M3-05 | Template t04-market + /industry/[market]/ with generateStaticParams (8) | todo | | |
| M3-06 | Template t05-chemistry + /chemistry/[chemistry]/ (28) | todo | | |
| M3-07 | Templates t06-t11 and routes: custom-synthesis, research-and-development, capability, environment, certificate, about, careers | todo | | |
| M3-08 | Templates t12-t13 (blog index, blog post) with MDX pipeline and /blog/[slug]/ | todo | | |
| M3-09 | Templates t14-t16: contact (+ thank-you), legal, 404 | todo | | |
| M3-10 | Internal linking (markets<->chemistries, families, related posts) + breadcrumbs everywhere; commit M3 | todo | | |
| M4-01 | Assets: copy per asset_map.csv, optimise to AVIF/WebP with manifest, clean market icons, OG image, temporary favicons | todo | | |
| M4-02 | Site data JSON from audit (company, contacts, certifications, navigation, tracking) with sources and confirmed flags | todo | | |
| M4-03 | Import the 28 chemistry pages (incl. Polysorbates merge) from audit content.md | todo | | |
| M4-04 | Import the 8 market pages with 48 application sections and the agro formulation tables | todo | | |
| M4-05 | Core page content (home, products, hubs, custom synthesis, R&D, capability, environment, certificates, about, careers, contact, thank-you, legal PH, 404) | todo | | |
| M4-06 | Blog: WordPress importer; import all posts if site/content-import/wordpress-export.xml exists, else captured post only | todo | | |
| M4-07 | Finalise tiles.json from content (one source of truth) and LICENSES.md; commit M4 | todo | | |
| M5-01 | Enquiry form UI with shared zod schema, error summary, states, country list | todo | | |
| M5-02 | Cloudflare Pages Function /api/enquiry: validation, honeypot, timing, Turnstile verify, routing, mock/Resend providers | todo | | |
| M5-03 | Analytics/consent: tracking.json, ConsentBanner (hidden by default), consent-gated script loader | todo | | |
| M5-04 | Redirects: copy redirect map, build _redirects (static then dynamic, blog 302 fallback, skip built routes) | todo | | |
| M5-05 | Redirect test (static + live against wrangler pages dev) | todo | | |
| M5-06 | Per-page metadata, JSON-LD (Organization, WebSite, BreadcrumbList, FAQPage, Article), sitemap.xml, robots.txt, _headers; commit M5 | todo | | |
| M6-01 | Complete e2e suite: board, keyboard, CLS, INP, weight, reduced motion, fallback, responsive screenshots, console | todo | | |
| M6-02 | Lighthouse mobile + desktop on every template sample URL | todo | | |
| M6-03 | Accessibility: axe on all templates at 360 and 1440 px + aria checks + forced colors | todo | | |
| M6-04 | Links, images, bundle and model budgets | todo | | |
| M6-05 | Throttled 3D test (CPU 4x + Slow 4G) and INP with the character running | todo | | |
| M6-06 | Manual checks: keyboard walkthrough, screen reader, 200% zoom, screenshot review; npm audit; commit M6 | todo | | |
| M7-01 | README (install, run, build, deploy, edit content), .env.example complete, DEPLOY_CHECKLIST.md | todo | | |
| M7-02 | Final verify: production build and full quality chain | todo | | |
| M7-03 | BUILD_REPORT.md at project root; final commit M7 | todo | | |
