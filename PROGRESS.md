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
| M1-01 | Design tokens to CSS variables + computational contrast check | todo | | |
| M1-02 | Self-hosted IBM Plex fonts via next/font/local | todo | | |
| M1-03 | Base styles: reset, typography, focus ring, reduced motion, layout utilities, Container/Section | todo | | |
| M1-04 | UI primitives: Button/ButtonLink, TextLink, Icon set, VisuallyHidden, ResponsiveImage, PlaceholderNote | todo | | |
| M1-05 | Site chrome: SkipLink, SiteHeader (mega panels + mobile menu), AccentStrip, Breadcrumbs, CtaBand, SiteFooter + navigation/contacts seed data | todo | | |
| M1-06 | SEO helpers: buildMetadata, JsonLd, Organization schema in layout; commit M1 | todo | | |
| M2-01 | Tile board: tiles.json seed + TileBoard/Tile as CSS Grid of links with hue variables (no JS) | todo | | |
| M2-02 | Shared state: zustand vanilla board-store, AccentSync, use-board-tile (pointer, focus, touch press) | todo | | |
| M2-03 | 3D capability check (three-capability.ts) with unit-tested heuristics | todo | | |
| M2-04 | CharacterPoster SVG + CharacterStage (figure, caption, pause/play, data-3d, idle+intersection lazy loader) | todo | | |
| M2-05 | Generate the procedural placeholder character .glb (gltf-transform) + model checker | todo | | |
| M2-06 | CharacterCanvas + CharacterModel: R3F scene, meshopt GLTF, clips, look-at, tint from store in useFrame, frameloop policy, ErrorBoundary, disposal | todo | | |
| M2-07 | Home prototype: hero + board + stage; verify LCP element, JS and 3D chunk budgets | todo | | |
| M2-08 | CHARACTER_HANDOFF.md; commit M2 | todo | | |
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
