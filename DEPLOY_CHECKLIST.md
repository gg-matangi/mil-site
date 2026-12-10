# Deploy checklist — GitHub + Vercel

Work through this top to bottom. The code was pushed to GitHub on 10 December 2026 at the owner's request; no Vercel project was
created by the build and DNS was not touched. Boxes are for you to tick.

**Two things block the public launch (the site can go to a private preview without them):**

- **Privacy policy text** (owner decision D-13) — the page currently holds a structured placeholder.
- **WordPress export** (D-01) — 117 of the 118 blog posts are not in the site yet; their old
  addresses temporarily send visitors to the blog index.

---

## 0. Before the first push

### 0.1 Commit author

All commits carry the author the owner chose on 10 December 2026: the GitHub account `gg-matangi`
with GitHub's no-reply address (`342429018+gg-matangi@users.noreply.github.com`). No personal e-mail
address is in the history.

Git on this PC still has no name or e-mail configured. Before you make your own commits here, set
them once (run in the `site` folder):

```powershell
git config user.name "gg-matangi"
```

```powershell
git config user.email "342429018+gg-matangi@users.noreply.github.com"
```

### 0.2 Check what will be published

```powershell
git status --short
```

```powershell
git ls-files | Select-String -Pattern "\.env" 
```

- [ ] `git status` prints nothing (clean working tree).
- [ ] The second command lists only `.env.example`. That file contains Cloudflare's public Turnstile
      **test** keys only — no real secret.
- [ ] The `audit` and `plan` folders are **not** inside `site` and are not pushed. Keep them private.

### 0.3 Push

The remote `origin` is already set to `https://github.com/gg-matangi/mil-site.git`, branch `main`.

```powershell
git remote -v
```

```powershell
git push -u origin main
```

- [ ] If GitHub rejects the push because the repository already has commits (for example a README
      created on github.com), **do not force-push**. Run `git pull --rebase origin main`, resolve
      anything it reports, and push again.
- [ ] No file is larger than 25 MB and Git LFS is not used (largest tracked file is well under 5 MB).

Pushing does not publish anything until the Vercel project in section 1 exists.

---

## 1. Create the Vercel project

1. [ ] Sign in at vercel.com with the account/team that should own the site.
2. [ ] **Add New → Project → Import Git Repository →** `gg-matangi/mil-site` (authorise the Vercel
       GitHub app for that repository only).
3. [ ] Settings on the import screen:

| Setting | Value |
|---|---|
| Framework Preset | **Next.js** |
| Root Directory | `./` (the repository root — the repository *is* the `site` folder) |
| Build Command | default (`npm run build`) |
| Install Command | `npm ci` |
| Output Directory | default |
| Node.js Version | **24.x** (Project → Settings → Build and Deployment) |
| Production Branch | `main` |

4. [ ] Add the environment variables from section 2 **before** the first deploy (or redeploy after
       adding them).

There is no `vercel.json` in the repository and none is needed.

---

## 2. Environment variables

Project → Settings → Environment Variables. Enter each one for the environments shown.
"Sensitive" = tick Vercel's *Sensitive* box so the value cannot be read back.

| Name | Production | Preview | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://www.matangiindustries.com` | same | Used for canonical links, sitemap, social cards |
| `SHOW_PLACEHOLDERS` | `false` | `true` | `false` hides every PLACEHOLDER note and unconfirmed fact |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | real site key (section 3) | Cloudflare test key `1x00000000000000000000AA` | Public |
| `TURNSTILE_SECRET_KEY` | real secret (section 3) — **Sensitive** | Cloudflare test secret `1x0000000000000000000000000000000AA` | |
| `EMAIL_PROVIDER` | `resend` | `mock` | `mock` sends nothing and only writes to the function log |
| `RESEND_API_KEY` | real key (section 4) — **Sensitive** | leave unset | Needed only when provider is `resend` |
| `ENQUIRY_FROM` | e.g. `website@matangiindustries.com` | same | Must be on the domain verified in Resend |
| `ENQUIRY_TO_DEFAULT` | `info@matangiindustries.com` | same | Where enquiries arrive (D-10) |
| `ENQUIRY_TO_DOMESTIC` | optional | — | India enquiries; falls back to DEFAULT |
| `ENQUIRY_TO_EXPORT` | optional | — | Other countries; falls back to DEFAULT |
| `NEXT_PUBLIC_GA4_ID` | optional, leave empty | — | Setting it switches on the consent banner (D-09) |
| `NEXT_PUBLIC_LINKEDIN_PARTNER_ID` | optional, leave empty | — | Same |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | optional, leave empty | — | International format without `+` (D-12) |

- [ ] Variables starting with `NEXT_PUBLIC_` are baked into the pages at build time: after changing
      one, **redeploy**.
- [ ] Never put the Resend key or the Turnstile secret in a file in the repository.

---

## 3. Cloudflare Turnstile (spam protection on the enquiry form)

1. [ ] Cloudflare dashboard → **Turnstile → Add widget**.
2. [ ] Hostnames: `www.matangiindustries.com` and `matangiindustries.com`. Mode: **Managed**.
3. [ ] Copy the **Site key** to `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (Production) and the **Secret key**
       to `TURNSTILE_SECRET_KEY` (Production, Sensitive).
4. [ ] Keep the test keys for Preview: a real widget refuses to run on `*.vercel.app` preview
       addresses unless you add them as hostnames.

---

## 4. Resend (sends the enquiry e-mails)

1. [ ] Create a Resend account for the company (resend.com).
2. [ ] **Domains → Add domain** `matangiindustries.com` (or a sub-domain such as
       `mail.matangiindustries.com`).
3. [ ] Add the DNS records Resend shows (SPF `TXT`, DKIM `TXT`/`CNAME`, optionally DMARC) in
       Cloudflare DNS. Set them to **DNS only** (grey cloud).
4. [ ] Wait until Resend shows the domain as **Verified**.
5. [ ] **API Keys → Create**, permission *Sending access*, restricted to that domain. Put it in
       `RESEND_API_KEY` (Production, Sensitive).
6. [ ] Check `ENQUIRY_FROM` uses the verified domain.

If you prefer another provider (D-10), the code that sends mail is in `src/lib/email-providers.ts`.

---

## 5. First preview: check before any DNS change

After the first deployment Vercel gives an address such as `mil-site-xxxx.vercel.app`.

- [ ] The build log lists the pages as `○`/`●` (static) and only `/api/enquiry` as `ƒ`.
- [ ] Open the home page: tiles react, the character appears after the first click/scroll on a
      capable device, the pause button works; add `?no3d=1` to see the fallback.
- [ ] Open one market, one chemistry, Contact, Certificates, Blog on a phone.
- [ ] Browser console shows no red errors on the home and contact pages (in particular no
      "Content Security Policy" errors).
- [ ] Preview is hidden from search engines: `https://<preview>/robots.txt` says `Disallow: /`, and
      the response carries `X-Robots-Tag: noindex, nofollow`.
- [ ] Submit the enquiry form on the preview (provider is `mock`): you land on the thank-you page,
      and the message appears under Vercel → project → **Logs**. No e-mail is sent.
- [ ] Redirect spot-checks on the preview (each should land on the new page in one step):
      `/about-us/`, `/contact-us/`, `/industry/agro-chemicals/`, one old `/products/<name>/` address
      and one old `/chemistry/<name>/` address from `content/redirects/redirect-map.csv`.
- [ ] **Fragment redirects:** open an old application address, e.g.
      `/industry/agro-chemicals/<application>/`. It should land on the market page and jump to that
      application's section. This works on the local Next.js server and uses the same rule format
      Vercel reads, but it could not be tested on Vercel itself. If the jump does not happen on
      Vercel, visitors still land on the right page; tell the developer (DECISIONS.md DV-35).
- [ ] Optional full run from your machine against the preview:
      `node scripts/test-redirects.mjs --base=https://<preview-address>` (if the preview is behind
      Vercel Deployment Protection, switch protection off for the test or use a share link).

Not possible on a preview: real Turnstile and real e-mail. Test those in section 7.

---

## 6. Domain cut-over (`www.matangiindustries.com`)

The domain's DNS is at Cloudflare and the old WordPress site is behind Cloudflare's proxy.

**Two or more days before**

- [ ] In Cloudflare DNS note down the current `www` and apex (`@`) records (screenshot), so you can
      go back.
- [ ] Lower their TTL to the minimum where Cloudflare allows it (proxied records are "Auto").
- [ ] Take a full backup of the WordPress site and database, and export the posts for the blog
      import (WordPress admin → Tools → Export → Posts; see section 9).

**On the day**

1. [ ] Vercel → project → **Settings → Domains → Add** `www.matangiindustries.com`, then add
       `matangiindustries.com` and set it to **redirect to** `www.matangiindustries.com` (308).
2. [ ] Vercel shows the DNS target for each (a `CNAME` for `www`, an `A` record for the apex). Use
       the exact values Vercel shows on that screen.
3. [ ] In Cloudflare DNS change `www` to that `CNAME` and the apex to that `A` record, both
       **DNS only (grey cloud)**. With the orange cloud on, Cloudflare sits in front of Vercel:
       certificates can fail to issue and Vercel's firewall and analytics see Cloudflare instead of
       visitors.
4. [ ] Remove or disable Cloudflare **Page Rules / Redirect Rules / Workers** that were written for
       the old site, and purge Cloudflare's cache (Caching → Purge Everything).
5. [ ] Wait for Vercel to show both domains as **Valid Configuration** with a certificate
       (minutes).
6. [ ] Open `https://www.matangiindustries.com/` in a private window. Check `http://` and the bare
       domain both end on `https://www.…`.

Keep the old hosting running but unreachable for two weeks (rollback), then **take the old
WordPress installation offline for good** — an unmaintained WordPress left running is a security
risk (plan risk R16).

---

## 7. Checks on the live site

- [ ] `https://www.matangiindustries.com/robots.txt` allows crawling and names the sitemap.
- [ ] `https://www.matangiindustries.com/sitemap.xml` lists about 52 addresses.
- [ ] No page shows the word "PLACEHOLDER".
- [ ] **Real enquiry test:** submit the contact form once with your own details. You receive the
      e-mail at the `ENQUIRY_TO_DEFAULT` address within a minute and the thank-you page appears.
      Reply-to is the visitor's address. (This has never been tested with a real mail provider.)
- [ ] Submit once with a non-India country to check export routing if `ENQUIRY_TO_EXPORT` is set.
- [ ] From your machine: `node scripts/test-redirects.mjs --base=https://www.matangiindustries.com`
      — expect the same result as the local run recorded in `reports/redirects.json` (the remote run writes `reports/redirects-remote.json`).
- [ ] Run Lighthouse (Chrome → DevTools → Lighthouse → Mobile) on the home page and one chemistry
      page; all four scores should be 90 or more.
- [ ] Try the site on a real mid-range Android phone and an iPhone (the build could only test on
      this development PC).

---

## 8. Vercel settings after launch

**Web Analytics** (cookieless; the site already contains the code and only switches it on in
production)

- [ ] Project → **Analytics → Enable**. Page views appear after the next deployment/visit.
- [ ] Do not enable Speed Insights unless you want it; the site's CSP would need one more entry.

**Firewall rate limit for the enquiry endpoint**

The form already rejects oversized payloads, cross-site posts, bots that fill the hidden field,
instant submissions and failed Turnstile checks. Add a rate limit on top:

- [ ] Project → **Firewall → Configure → New Rule**
  - Name: `Enquiry rate limit`
  - If: **Request Path** *starts with* `/api/enquiry`
  - Then: **Rate Limit**, fixed window, **5 requests per 60 seconds**, keyed by **IP address**,
    action when exceeded: **Deny (429)**
- [ ] Review and **Publish** the rule. (Rate limiting is available on all plans; Hobby allows one rule.)

**Deployment protection**

- [ ] Leave Vercel Authentication on for Preview deployments (default) so previews stay private.

---

## 9. Blog import (launch blocker D-01)

1. [ ] WordPress admin → **Tools → Export → Posts → Download Export File**.
2. [ ] Save it as `content-import/wordpress-export.xml` (this file is git-ignored on purpose: it can
       contain e-mail addresses and drafts).
3. [ ] Run `npm run import:blog`, then `npm run build`. Read `reports/blog-import.log` for posts that
       need a manual look (tables, embedded media, missing images).
4. [ ] The temporary redirects for blog posts disappear automatically for every post that now
       exists (`npm run test:redirects` confirms it).
5. [ ] Commit the new files in `content/blog/` and push.

---

## 10. Search engines

- [ ] Google Search Console: verify the `https://www.matangiindustries.com/` property (DNS `TXT`
      record in Cloudflare is the simplest method), then **Sitemaps → submit** `sitemap.xml`.
- [ ] Bing Webmaster Tools: import from Search Console and submit the same sitemap.
- [ ] Inspect the home page and two or three important old addresses with **URL Inspection** to
      confirm Google sees the redirect and the new page.
- [ ] No "change of address" request is needed (the domain has not changed).

## 11. Watch for two weeks

- [ ] **Vercel → Logs**, filter status `404`: note any old address that many visitors or Googlebot
      request and that has no redirect. Add it to `content/redirects/redirect-map.csv`, run
      `npm run build && npm run test:redirects`, push.
- [ ] **Search Console → Pages**: watch "Not found (404)" and "Page with redirect". A rise in
      redirected pages is expected; 404s for addresses that used to have content are not.
- [ ] **Search Console → Performance**: compare clicks for the old product and application
      addresses with the market/chemistry pages that replaced them (plan risks R8, R9).
- [ ] **Vercel → Logs**, path `/api/enquiry`: look for repeated 4xx/429 responses (abuse) and any
      5xx (delivery failure).
- [ ] Ask the sales team whether enquiries are arriving.

## 12. Rollback

- **A bad deployment:** Vercel → **Deployments →** pick the last good one **→ ⋯ → Instant
  Rollback**. Takes seconds; no DNS change. Then fix the code and push again.
- **A bad launch (go back to the old site):** in Cloudflare DNS restore the `www` and apex records
  you noted in section 6 and switch the proxy (orange cloud) back on. Because the records were
  DNS-only with a short TTL, most visitors return to the old site within minutes.
- Old addresses were redirected with permanent (301/308) redirects. Browsers remember those, so a
  rollback after several days will not be perfectly clean for visitors who already used the new
  site; this is one more reason to finish section 5 before cutting over.

---

## Owner inputs still open

The complete list is in `reports/placeholders.md`.
The ones that change what is on screen at launch:

| | Needed from you |
|---|---|
| D-13 | Privacy policy and terms text (**launch blocker**) |
| D-01 | WordPress posts export (**launch blocker** for the blog) |
| D-06 | One confirmed set of company facts (legal name, capacity, product count, employees, countries) |
| D-14 | Which certificates and memberships are current, with validity dates |
| D-08 | Final 3D character (`CHARACTER_HANDOFF.md`) |
| D-10 | Enquiry routing addresses; Resend account |
| D-15 | Vector logo |
| D-18 | Ownership of the "verify-rights" photographs |
