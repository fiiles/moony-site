# Moony website

The website for Moony, the local-first personal finance app. A static Astro 7 site, multilingual (English at the root, every other language under `/<code>/`), built to plain HTML. Hosted on Cloudflare from the public GitHub repository `fiiles/moony-site`, served at https://moonyfinance.com.

## Installing

The `.npmrc` in this repository pins the npm registry to https://registry.npmjs.org/, so installs never use another registry.

## Build

```bash
npm ci && npm run build
```

The output lands in `dist/`. `npm run build` also runs the token check before the build and `scripts/check-dist.mjs` after it. The checks fail the build when a page would break the site's promises: a request to another host, an inline script or style (the Content-Security-Policy allows none), a missing canonical or hreflang link, a broken internal link or asset, an exclamation mark in an h1 to h3, a `<video>` without `autoplay`, `muted`, `loop`, `playsinline`, `preload="metadata"`, `data-motion`, a `data-fallback` animated AVIF in `video/` that exists, and a JPEG poster of its own width and height, a page with a video that does not load `js/motion.js` once as a classic script before it, a video or animation file over 3 MB or a poster over 300 KB, an over-budget group of files (English root HTML over 320 KB, the HTML of one locale folder over 160 KB, or shared CSS, JS and fonts over 192 KB; screenshots, videos and social images excluded), a locale without its six pages, the App Store placeholder on a page (see below), or a weakened `_headers` file. It also writes the right `Sitemap:` line into `dist/robots.txt`.

### The iPhone app

The iPhone app is live in the App Store since 2026-12-03 (`appStoreUrl` in `src/config.ts`). Commit `1537186` had hidden it while it was in review; its revert brought back the iPhone section, the download card, the Help section and the App Store button for iPhone visitors. The landing picture is `public/screenshots/phone-overview.png`, the English overview shot from the App Store listing (sample data).

The plain build refuses to pass while any page carries the App Store placeholder (the `release-links` check). `npm run build:prerelease` (sets `MOONY_PRERELEASE=1`) lets the placeholder through for previews only. The steps, in this order:

1. The desktop release that ships sync is published on GitHub (the site takes its version and download links from it).
2. The iPhone app is live in the App Store. Put its address into `appStoreUrl` in `src/config.ts`, in the form `https://apps.apple.com/app/<name>/id<digits>`. The check fails on any `apps.apple.com` link that does not look like that.
3. `https://github.com/fiiles/moony-sync` is public.
4. Run `npm run content:sync` against that release. The Privacy, Security and Changelog pages are copied from the app repository; the guard fails while the Privacy page still says "no sync".
5. Phone screenshot: add `public/screenshots/phone-overview.png` (sample data only, English interface, portrait), run `npm run shots:optimize` (it writes the 720 px copy and the WebP files), and check the iPhone section on the landing page.
6. Check the menu names quoted in the Help against the released app, in English and in Czech: "Settings → Sync", "Own server", "Add a device", "Delete synced data on the server", "Settings → Backup and transfer".
7. `env -u MOONY_PRERELEASE npm test && env -u MOONY_PRERELEASE npm run build` must pass (the plain build, with the variable unset).
8. Cloudflare: the build command stays `npm run build`. A preview deployment of this branch fails by design until the steps above are done.

## Scripts

- `npm run tokens:sync` - copy the app's design tokens into the site (`npm run tokens:check` fails on drift)
- `npm run content:sync` - fetch the app's privacy, security and changelog text and the latest release data as snapshots
- `npm run build:prerelease` - the build with the App Store placeholder allowed
- `npm test` - run the script tests (`node --test "scripts/*.test.mjs"`), among them the proof that every `check-dist` check fires on a bad page

## Environment variables

- `SITE_URL` - the public origin of the site (default `https://moonyfinance.com`)
- `BASE_PATH` - the path prefix the site is served under (default `/`); only for previews under a sub-path, not needed on Cloudflare

## What lives in `public/`

- `_headers` - the response headers Cloudflare adds: a strict Content-Security-Policy (`script-src 'self'`, `style-src 'self'`, `connect-src 'none'`, no exceptions), HSTS, `nosniff`, referrer and permissions policies, and the cache rules for fonts, screenshots, `video/` and `_astro/`. Change it only to something equally strict; `check-dist` fails the build otherwise.
- `_redirects` - holds only a comment. Cloudflare does not support domain-level redirects in this file, so the `www` to apex redirect is a Redirect Rule on the domain's zone (see Deploying, section 3).
- `robots.txt` - allows everything and names the sitemap (the build rewrites the address to match `SITE_URL` and `BASE_PATH`).
- `js/lang.js` - the language script, on every page (see below).
- `js/os.js` - on every page: it labels the home page download links for the visitor’s operating system, links to the matching installer section and highlights that system on the download page. All systems stay available, and phones keep the generic choices.
- `js/motion.js` - the landing page only: holds the hero recording on its poster while the visitor's system asks for reduced motion, and swaps it for its animated AVIF twin (`data-fallback`) where the browser refuses autoplay (Safari in Low Power Mode), so no play button ever shows; a classic blocking script in the head so it is in place before the video can start.
- `js/projection.js` - the landing page's projection model: one slider for the monthly deposit; its numbers come from `src/data/projection-model.json`, read off the sample profile's Projection screen; without script the Projection screenshot stays.
  Each script is a file of its own because the CSP allows no inline script, and none may use a network API (check-dist scans them).
- `video/` - the hero recording, one `hero-loop-<code>.mp4` (about 20 s, silent, 1284 × 1050, about 1.5 MB), its animated twin `hero-loop-<code>.avif` (about 1 MB) and one `hero-loop-<code>-poster.jpg` per language; a language without all three shows the English set. The MP4 is what plays: browsers decode video in hardware, so it stays smooth, while an animated AVIF is decoded in software and stutters on whole-screen motion such as scrolling. The AVIF is only the fallback for a refused autoplay. Made with `docs/specs/2026-12-06-hero-loop/record.mjs` and `encode.py` in the app repository (it writes the AVIF next to the MP4); re-record after a release that changes the Overview, Stocks or Projection screens.
- `screenshots/` - the landing pictures: `cashflow`, `stocks` and `projection` per language, plus the English `phone-overview`. English is `<name>.png`, another language `<name>-<code>.png`; a language without its own file shows the English one. Each picture has a 720 px copy (`<name>-720.png`) that phones download through `srcset`, and WebP twins of both. After replacing a picture, run `npm run shots:optimize` (it writes the 720 px copies and the WebP twins; requires cwebp, and sips or ImageMagick; not needed for a normal build). The pictures come from the sample profile: run `record.mjs --shots` in the app repository (`docs/specs/2026-12-06-hero-loop/`, on a scratch HOME that holds only the sample profile), then `node scripts/import-shots.mjs <stills-dir>` (crops the sidebar off and writes the three pictures per language) and `npm run shots:optimize`. The videos come from `record.mjs` and `encode.py` the same way. Redo both after a release that changes the Overview, Stocks, Cashflow or Projection screens.

The "Your finances stay yours" section on the home page ends with two compact cards, one for sync (linking to the Help) and one for the AI assistant (linking to `/ai-integration/` and `/<code>/ai-integration/`, where the full setup instructions live; the page is also linked from the footer).

The Help lives at `/help/` and `/<code>/help/`, linked from the footer and the download page. It is one page per language with nine anchored sections (first start, forgotten password, importing statements, backup and a new computer, iPhone, sync, updates and uninstalling, AI assistant, more help), built by `src/components/HelpPage.astro` from the `help.*` strings of the dictionaries. It is one page rather than six because every page costs about 8 KB of layout against the size budget. Every menu name in it comes from the app's own interface strings for that language (each dictionary uses the app's translation); recheck them when the app renames a setting.

## Adding a language

The registry `src/locales.json` lists the ten languages (`en, cs, de, es, it, nb, pl, sv, ja, zh`, the codes of the app's `languages.ts`); the first entry (English) is the default and lives at the root, every other one is served under `/<code>/` by the pages in `src/pages/[locale]/`. To add one:

1. Create `src/i18n/<code>.json` with every key of `en.json`. A missing key fails the build. Interface terms (menu names, settings, buttons) must match the app's own translation of that language, so a reader finds the same word in the app.
2. Add an entry at the end of `src/locales.json`, with these fields:
   - `code`: the folder and URL segment (`/<code>/`), the same code as in the app.
   - `native`: the language written in itself, shown in the language menu.
   - `intl`: BCP 47 tag for dates and numbers (`de-DE`, `ja-JP`).
   - `og`: the `og:locale` value (`de_DE`).
   - `htmlLang`: the `lang` attribute and the hreflang value; equal to `code` except Simplified Chinese (`zh` is `zh-Hans`).
   - `latinExt`: true if the language needs the Latin-extended font subset (Czech and Polish).

   A language whose script the Inter font files do not cover (as Japanese and Chinese) also needs its system fonts in the font stack in `public/styles/site.css`.
3. Links to pages that exist only in English (Privacy, Security, Changelog, the GitHub pages) end their label with `(EN)` in every non-English dictionary, and no other link does. The parity test checks this.
4. Run `npm test` and `npm run build`. The tests check that the dictionary has the same keys, placeholders, link targets and list lengths as `en.json`, no empty strings and no exclamation marks, and that Czech and Polish keep one-letter words tied to the next word with a no-break space. The build fails when a registered language has no dictionary, lacks one of its six pages, or has a wrong `lang`, canonical or hreflang.
5. Mind the size budgets, which `scripts/check-dist.mjs` enforces and prints: English HTML 320 KB, each other language's HTML 160 KB (per folder), and shared CSS, JS and fonts 192 KB. Do not raise a budget to fit a language; shorten the text or look at what makes the pages large (scripts written in CJK characters take three bytes each in UTF-8).

Fonts: Inter stays first; the fallbacks in `public/styles/site.css` carry Japanese and Simplified Chinese from the system (for `zh-Hans` the Chinese fonts come before the Japanese ones). Do not add font files for a new script without checking the shared budget.

The site opens in the visitor's language. `public/js/lang.js` is a classic blocking script in the `<head>` of every page, ahead of the stylesheets. On an indexed English page that exists in every language (`data-auto`), it sends the visitor to the same page in the language they picked earlier (kept in `localStorage` under `moony-lang`, set when they click a language in the menu), or else in the first language of `navigator.languages` the site has (`no` and `nn` map to `nb`; English stays). Pages of other languages, English-only pages and the 404 page never redirect. If storage is blocked and the visitor comes from another page of the site, the script does nothing. `lang.js` must stay free of network APIs and of inline code: `scripts/check-dist.mjs` scans it, and its `language-script` check verifies the tag on every built page.

Screenshots for a language are optional: `<name>-<code>.png` is used when present.

## Deploying

The site is deployed by Cloudflare from the `main` branch of this repository, as a Worker with static assets (configured by `wrangler.jsonc`). Every push to `main` rebuilds and publishes it; other branches only build previews, if you leave that on in the Worker's build settings. You need a GitHub account, a free Cloudflare account and the domain `moonyfinance.com`, which is registered at Cloudflare. Nothing here needs a credit card or any paid plan. Dashboard menu and setting names below are the ones Cloudflare shows today; they vary by dashboard version, so search the dashboard for a name if a path does not exist.

### 1. Put the code on GitHub

From this folder, either let the GitHub CLI do it:

```bash
gh repo create fiiles/moony-site --public --source . --push
```

or create an empty public repository `moony-site` on github.com and run:

```bash
git remote add origin https://github.com/fiiles/moony-site.git
git push -u origin main
```

### 2. Create the Worker

1. Sign in at https://dash.cloudflare.com (create the free account first if you have none) and open **Compute → Workers & Pages** in the left menu.
2. Click **Create**. The screen offers *Connect GitHub*, *Connect with GitLab*, *Start with Hello World!*, *Select a template* and *Upload your static files*; choose **Connect GitHub**, authorise Cloudflare to read your GitHub account and pick the repository `fiiles/moony-site`. (The same screen labels Pages as legacy: "Need to use the legacy Pages workflow? Continue to Pages". See the note at the end of this section.)
3. Use these settings:

   | Setting | Value |
   |---|---|
   | Project name | `moony-site` (must equal `name` in `wrangler.jsonc`) |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` (the default) |
   | Root directory | `/` |

4. Under **Build variables** add `ASTRO_TELEMETRY_DISABLED` = `1`. `SITE_URL` and `BASE_PATH` are not needed: the defaults (`https://moonyfinance.com` and `/`) are right. Node comes from the repository's `.nvmrc` (24); Astro 7 needs 22.12 or newer.
5. Click **Create and deploy**. The first build takes about a minute; the site is then live at the Worker's `workers.dev` address.

`wrangler.jsonc` in the repository root is the whole Worker: no code, only `dist/` served as static assets, `dist/404.html` as the 404 page for unknown addresses (`not_found_handling`), and `/download` answered with a redirect to `/download/` while the file `dist/download/index.html` is served for both (`html_handling: auto-trailing-slash`). Wrangler is not a dependency of the site; Workers Builds runs `npx wrangler deploy` itself. `public/_headers` and `public/_redirects` end up in `dist/` and are honoured by Workers static assets (`npm run build` checks that they are copied unchanged).

Legacy alternative, Cloudflare Pages: on the same Create screen choose **Continue to Pages**, then **Connect to Git**, pick the repository and use build command `npm run build`, build output directory `dist`, root directory empty, and the environment variable `ASTRO_TELEMETRY_DISABLED` = `1`. Add the domains under the project's **Custom domains** instead of the Worker's settings (section 3). `wrangler.jsonc` belongs to the Worker path; if the Pages build complains about it, remove the file for that path. Everything else in this document applies to both.

### 3. Connect the domain

1. Open the Worker, then **Settings → Domains & Routes → Add → Custom domain**, enter `moonyfinance.com` and add it. Do the same for `www.moonyfinance.com`. The domain is registered at Cloudflare, so the DNS records and the certificate are created automatically when a custom domain is added; there is nothing to enter at a registrar. (A bare domain only works with its DNS zone on Cloudflare, which a Cloudflare registration provides.)
2. Wait until both domains show as active (the certificate is issued automatically). The `www` record must stay **proxied** (orange cloud): a redirect rule never sees requests to an unproxied record.
3. Create the `www` redirect as a zone **Redirect Rule**. This is required: `public/_redirects` cannot do it, because Cloudflare does not support domain-level sources there. Open the zone `moonyfinance.com`, then **Rules → Overview**, pick the template **Redirect from WWW to root**, choose **Create from template** and **Deploy**. If the template is not offered, create a custom rule under **Rules → Redirect Rules**:
   - When incoming requests match: custom filter expression `http.host eq "www.moonyfinance.com"`
   - Then: **Dynamic** redirect, expression `concat("https://moonyfinance.com", http.request.uri.path)`, status code **301**, **Preserve query string** switched on
4. Run the `www` check in section 5 below.

### 4. Zone settings

Cloudflare has optional features that inject scripts into HTML, set cookies or alter files. They would break the site's promise of no third parties and no cookies (and the Content-Security-Policy would block the scripts anyway, leaving the console full of errors). Open the zone `moonyfinance.com` and set:

| Where | Setting | Value |
|---|---|---|
| SSL/TLS → Overview | Encryption mode | **Full (strict)** |
| SSL/TLS → Edge Certificates | Always Use HTTPS | On |
| SSL/TLS → Edge Certificates | Minimum TLS Version | TLS 1.2 |
| SSL/TLS → Edge Certificates | HTTP Strict Transport Security (HSTS) | leave **off** here; the site sends the header itself (`public/_headers`) |
| Security → Settings (use the search box on that page) | Email Address Obfuscation | Off (rewrites the HTML) |
| Security → Settings | AI Labyrinth | Off |
| Security → Settings | Bot fight mode | Off (injects detection scripts, can set cookies) |
| Security → Settings | Hotlink Protection | Off (can break link previews) |
| Security → Settings | Continuous script monitoring | Off (adds a script) |
| Speed → Settings → Content | Rocket Loader™ | Off (rewrites script tags) |
| Speed → Settings → Content | Speed Brain | Off |
| Speed → Settings → Content | Cloudflare Fonts | Off (rewrites the font links) |
| Speed → Settings → Recommendations | Web analytics using real user measurement (RUM) | Disabled (adds a tracking beacon) |
| AI Crawl Control → Overview | Enable Bot Preference Sync | Off (otherwise Cloudflare prepends its own text to `robots.txt`) |

Browser integrity check and Replace insecure JavaScript libraries may stay on. At account level (outside the zone), **Analytics → Web analytics**: do not add the site. Do not turn on Zaraz either.

### 5. Check the live site

After the first deploy, from this folder:

```bash
npm run build
curl -s https://moonyfinance.com/ | diff - dist/index.html && echo "identical: nothing was injected"
curl -sI https://moonyfinance.com/ | grep -iE 'content-security-policy|strict-transport|x-frame|x-content-type|referrer-policy|permissions-policy'
curl -sI https://www.moonyfinance.com/download/ | grep -iE '^HTTP|^location'
curl -s https://moonyfinance.com/robots.txt | diff - dist/robots.txt && echo "identical: robots.txt untouched"
curl -sI -H 'Range: bytes=0-1' https://moonyfinance.com/video/hero-loop-en.mp4 | grep -iE '^HTTP|content-range'
```

The first command must print `identical` (any difference means something between the repository and the visitor changed the HTML; look at the diff). The second must list the six headers from `public/_headers`. The third must show a `301` to `https://moonyfinance.com/download/` (it only does once the Redirect Rule from section 3 is deployed). The fourth must print `identical` as well; `dist/robots.txt` names `https://moonyfinance.com/sitemap-index.xml`, and a difference usually means Bot Preference Sync (section 4) is still on. The fifth must answer `206` and a `content-range`: Safari plays a video only from a server that answers byte ranges. In a browser, open the developer tools on the home page: the Network tab lists only `moonyfinance.com` and the Console shows no errors. The `Strict-Transport-Security` header carries `includeSubDomains; preload`, so every future subdomain of `moonyfinance.com` must also answer over HTTPS; only submit the domain to https://hstspreload.org when you are sure of that.

### 6. After each app release

```bash
npm run content:sync && npm run tokens:sync
npm test && npm run build
git add -A && git commit -m "chore: sync v0.x.y" && git push
```

Also refresh `src/data/projection-model.json` when the sample profile's numbers change (today's net worth and the 20-year net worth on its Projection screen).

`content:sync` refreshes the snapshots of the app's Privacy, Security and Changelog and the latest release (version, date, download links and sizes); `tokens:sync` copies the design tokens. Running the build first matters: its checks fail on a broken link or anchor in the new text, and a failed build on Cloudflare leaves the previous version online. Cloudflare rebuilds on the push. If the app's screenshots changed, replace the files in `public/screenshots/` first (1440 px wide, same names) and recreate the 720 px copies and WebP variants (see "What lives in `public/`").

Roll back a bad deploy from the Worker's **Deployments** (roll back to an earlier version there; names vary by dashboard version), or revert the commit and push.

Astro's anonymous telemetry is switched off in the build by `ASTRO_TELEMETRY_DISABLED=1`; run `npx astro telemetry disable` once locally.
