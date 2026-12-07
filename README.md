# coalharbour.games

The website of **Coal Harbour Games**, the studio behind *Arms Empire: Profit of War*.
Plain HTML, CSS and JavaScript, no framework. A small Python build fills in the parts
that repeat on every page (menu, footer, links), and Cloudflare serves the result.

- **One page, plus Privacy and a 404.** The layout follows the designer's "studio
  homepage" artboard, including its phone layout.
- **No cookies, no analytics, nothing loaded from other servers.** The telegram form
  only opens the visitor's own e-mail app. Keep it that way, or update
  `public/privacy/index.html` first.

## What to change where

| I want to… | Edit | Notes |
|---|---|---|
| add the Steam page or the press kit | `data/links.json` | An empty `""` hides everything that needs the link; fill it in and it appears. |
| change the Discord or the game's website | `data/links.json` | |
| change a text on the homepage | `public/index.html` | Never edit between `<!--@name-->` and `<!--/@name-->`: the build overwrites it. |
| change the menu or the footer | `templates/partials/nav.html`, `footer.html` | Used on every page. |
| change where the telegram goes | `public/index.html`, the `mailto:` of SEND TELEGRAM | Now info@coalharbour.games. |
| change the crew | `public/index.html`, section `id="crew"` | Portraits are in `public/assets/img/crew-*.webp`. |

`data/links.json` has a `_guide` with the rules. Keep the quotes and commas exactly
as they are; if the build fails, its message names the file and line.

## How the page works

The animations (the tug's smoke, the sea, the cursor, the angler fish, the book, the
crew plates, the map bearing) are in `public/assets/js/main.js`. They switch off for
visitors whose system asks for reduced motion. Without JavaScript every text is still
readable.

Fonts are open-source (SIL Open Font License) and served from
`public/assets/fonts/`. The designer's heading font Docktrin is not licensed for web
use, so headings use **Sancreek**, the closest free match.

## Preview on your computer

You need Python 3.11 or newer.

```
python scripts/build.py
python -m http.server 8000 -d public
```

Open http://localhost:8000. After changing anything, run `python scripts/build.py`
again and reload. Running the build twice changes nothing the second time.

## How it gets online

Every push to `main` makes Cloudflare (Workers Builds) run the build and publish
`public/` as the Worker **coalharbour-web** (`wrangler.jsonc`).

### One-time Cloudflare setup

1. Cloudflare dashboard → **Workers & Pages** → **Create** → import the GitHub repository
   `coalharbour-games/coalharbour-web`. The Worker's name must be exactly the `name` in
   `wrangler.jsonc` (`coalharbour-web`).
2. Build settings:
   - Build command: `pip install -r scripts/requirements.txt && python scripts/build.py`
   - Deploy command: `npx wrangler deploy`
   - Preview command: `npx wrangler preview` (the default)
   - Path: `/`
   - Under **Advanced**, Cloudflare creates an API token for the builds by itself. Keep
     it; it never goes into the repository or anywhere else.
3. **Settings → Domains & Routes → Add → Custom domain**: `coalharbour.games`. The
   domain's DNS must already be on Cloudflare and the zone must be Active.
4. `www` is not added to the Worker; it only redirects to the root:
   - **DNS → Records**: `CNAME` `www` → `coalharbour.games`, proxied (orange cloud).
   - **Rules → Redirect Rules**: Request URL `*://www.coalharbour.games/*`, Target URL
     `https://coalharbour.games/${2}`, status 301, Preserve query string on.
     Cloudflare warns that the first `*` captures the protocol; that is intended,
     `${1}` is not used.
5. Push a commit and watch it under **Deployments**.

The domain also carries the company e-mail (Google Workspace). When moving its DNS
to Cloudflare, the MX, SPF, DKIM and DMARC records must be carried over exactly, or
e-mail stops arriving.

Cloudflare's Bot Fight Mode and similar features can set their own cookies. Leave
them off, or the privacy page is no longer accurate.

## When something goes wrong

- **The build failed on Cloudflare.** Open the failed deployment's log; the line
  starting with `BUILD FAILED:` says which file and what is wrong. Fix it and push
  again. The site stays on the last good version in the meantime.
- **My change is not visible.** Wait a minute, then reload with Ctrl+F5. CSS and JS
  carry a version in their address, so an old copy cannot stick.
- **An image is missing.** File names are case-sensitive online.

## Structure

```
public/                the website (Cloudflare serves this folder)
  index.html           homepage; its <head> also tells Google the company name, logo and links
  privacy/  404.html
  sitemap.xml          written by the build: every page with a canonical address
  robots.txt           points search engines to the sitemap
  assets/              css, js, fonts (OFL, see fonts/README.txt), images
data/links.json        links that can be switched on and off
templates/partials/    menu, footer and effect layers shared by all pages
scripts/build.py       the build; its parts are in scripts/sitebuild/
wrangler.jsonc         Cloudflare Worker settings
```
