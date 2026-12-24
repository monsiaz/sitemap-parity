<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
  <img src="assets/header-light.svg" alt="sitemap-parity" width="880">
</picture>

# sitemap-parity

`sitemap-parity` reads a built static site (a `dist/` folder of HTML with its sitemap and robots.txt) and exits 1 when they contradict each other: an indexable page the sitemap forgot, a sitemap URL that is noindex, canonicalised elsewhere, redirected or blocked by robots.txt, an hreflang link that is not returned.

It reads files only, so it runs after `astro build`, `next build` with static export, `hugo` or `eleventy`, before the deploy.

The rules come from build checks that have run on production sites since September 2026; the code here was written for this repository.

## Input and output

Input: a build folder of HTML with its sitemap and robots.txt, and the public URL it is served from. Output: a text report, JSON or GitHub annotations, and an exit code.

```console
$ sitemap-parity --help
Usage: sitemap-parity [dist] --site <url> [options]

Checks a built static site: fails when the HTML pages, the sitemap,
robots.txt and hreflang disagree.

Arguments
  dist                 build folder to check (default: "dist", or the config's "dist")

Options
  --site <url>         public URL the build is served from, e.g. https://example.com
  --config <file>      JSON config (default: sitemap-parity.config.json when present)
  --format <name>      text (default), json or github (annotations for GitHub Actions)
  --list-rules         print every rule with its default level
  -v, --version        print the version
  -h, --help           print this help

Exit codes
  0  no error-level finding
  1  at least one error-level finding
  2  bad usage, bad config or missing build folder
```

`--format json` prints the same report as one object: `site`, `dist`, `pages`, `indexablePages`, `sitemapFiles`, `sitemapUrls`, `errors`, `warnings` and `findings`, each finding being `{ rule, file, message, level }`.

### Config

`sitemap-parity.config.json` in the working directory, or any file passed with `--config`. Every key is optional once `--site` is given; unknown keys and unknown rules are refused.

```json
{
  "site": "https://example.com",
  "dist": "dist",
  "trailingSlash": true,
  "cleanUrls": true,
  "sitemap": "sitemap.xml",
  "ignore": ["404.html"],
  "externalOrigins": ["https://example.fr"],
  "robotsUserAgents": ["*", "googlebot"],
  "titleLength": { "min": 10, "max": 60 },
  "descriptionLength": { "min": 50, "max": 160 },
  "articles": ["blog/*/index.html"],
  "rules": {
    "hreflang-x-default": "error",
    "title-length": "off"
  }
}
```

| Key | Default | Meaning |
|---|---|---|
| `site` | none | URL the build is served from. A path is kept: `https://example.com/docs` maps `index.html` to `https://example.com/docs/`. |
| `dist` | `dist` | Build folder, relative to the config file. |
| `trailingSlash` | `true` | `about/index.html` is `/about/`. With `false` it is `/about`. |
| `cleanUrls` | `true` | `about.html` is `/about`. With `false` it is `/about.html`. |
| `sitemap` | first found | Root sitemap, relative to `dist`. Without it: `sitemap.xml`, `sitemap-index.xml`, `sitemap_index.xml`, then the `Sitemap:` lines of robots.txt. `.gz` files are read. |
| `ignore` | `["404.html"]` | Files left out of every rule. `*` matches inside a path segment, `**` across segments. |
| `externalOrigins` | `[]` | Other origins a canonical or an alternate may point to. Their pages are not checked. |
| `robotsUserAgents` | `["*", "googlebot"]` | Crawlers for which a sitemap URL must be allowed. |
| `titleLength`, `descriptionLength` | 10 to 60, 50 to 160 | Bounds in characters for the two length rules. |
| `articles` | `["**"]` | Files the `author-meta` and `publisher-meta` rules apply to. |
| `rules` | see below | `error` fails the build, `warn` is reported, `off` is silent. |

## Stack and requirements

- Node 20 or later to run it, Node 22 or later for the tests
- No runtime dependency
- The package is not on the npm registry yet, so `npx` takes it from GitHub and compiles it on first use.

## Run

```sh
npx github:monsiaz/sitemap-parity dist --site https://example.com
```

Or pin it in a project:

```sh
npm install --save-dev github:monsiaz/sitemap-parity#v0.1.0
```

```json
{ "scripts": { "build": "astro build && sitemap-parity dist --site https://example.com" } }
```

### GitHub Actions

```yaml
- run: npm run build
- uses: monsiaz/sitemap-parity@v0.1.0
  with:
    dist: dist
    site: https://example.com
```

The action compiles the tool on the runner, then prints one annotation per finding and the text report. Inputs: `dist`, `site`, `config`, `format`.

### Development

```sh
npm ci
npm test          # node:test on the fixtures, Node 22 or later
npm run lint && npm run typecheck
```

## Result

The repository ships three small built sites. `examples/broken` is a blog with one fault per rule:

```console
$ git clone https://github.com/monsiaz/sitemap-parity && cd sitemap-parity
$ npx github:monsiaz/sitemap-parity --config examples/broken.config.json
examples/broken checked against https://example.com
24 pages, 19 indexable, 22 sitemap URLs in sitemap.xml

error page-not-in-sitemap (1)
  pricing/index.html: https://example.com/pricing/ is indexable but not in the sitemap

error sitemap-url-without-page (1)
  sitemap.xml: https://example.com/team/ has no page in the build

error sitemap-url-noindex (1)
  sitemap.xml: https://example.com/drafts/launch/ is noindex (drafts/launch/index.html)

error sitemap-url-not-canonical (1)
  sitemap.xml: https://example.com/blog/hello-world-print/ is canonicalised to https://example.com/blog/hello-world/

error sitemap-url-redirect (1)
  sitemap.xml: https://example.com/old-blog/ redirects to /blog/

error sitemap-format (1)
  sitemap.xml: https://example.com/ is listed twice

error title (1)
  no-title/index.html: no title

warn  title-length (1)
  long-title/index.html: title is 75 characters, expected 10 to 60: A title that keeps going well past the sixty characters a result page shows

error description (1)
  two-descriptions/index.html: 2 meta description tags

warn  description-length (1)
  short-description/index.html: description is 10 characters, expected 50 to 160: Too short.

error robots-meta (1)
  two-robots/index.html: 2 robots metas: index, follow | max-image-preview:large

error robots-meta-missing (1)
  no-robots/index.html: no robots meta

error canonical (1)
  two-canonicals/index.html: 2 canonical tags: https://example.com/two-canonicals/ | https://example.com/two-canonicals/

error canonical-absolute (1)
  relative-canonical/index.html: canonical "/relative-canonical/" is not an absolute URL

error canonical-target (1)
  moved/index.html: canonical https://example.com/gone/ has no page in the build

error hreflang-code (1)
  uk/index.html: hreflang="en-UK" is not a current code, use en-GB

error hreflang-self (1)
  es/index.html: no alternate points to the page itself, https://example.com/es/

error hreflang-reciprocal (1)
  index.html: hreflang="fr" https://example.com/fr/ does not link back (fr/index.html)

error hreflang-target (1)
  index.html: hreflang="de" https://example.com/de/ has no page in the build

error hreflang-noindex (1)
  index.html: hreflang="it" https://example.com/it/ is noindex

error hreflang-x-default (1)
  nl/index.html: no hreflang="x-default"

error robots-sitemap (1)
  robots.txt: expected "Sitemap: https://example.com/sitemap.xml", found http://example.com/sitemap.xml

error robots-disallow (1)
  robots.txt: "Disallow: /blog/private/" blocks https://example.com/blog/private/notes/ for *, and the sitemap lists it

error json-ld (1)
  blog/broken-schema/index.html: JSON-LD block 1 does not parse: Expected double-quoted property name in JSON at position 55 (line 1 column 56)

error author-meta (1)
  blog/anonymous/index.html: no <meta name="author">

error publisher-meta (1)
  blog/anonymous/index.html: no <meta property="article:publisher"> or <meta name="publisher">

failed: 24 errors, 2 warnings
$ echo $?
1
```

`examples/clean` is a shop with a noindex cart, a canonicalised product variant and a redirect stub, none of them in the sitemap:

```console
$ npx github:monsiaz/sitemap-parity examples/clean --site https://example.com
examples/clean checked against https://example.com
7 pages, 4 indexable, 4 sitemap URLs in sitemap.xml

passed: 0 errors, 0 warnings
```

### How it decides

Each HTML file gets a URL from its path, then one status, in this order:

1. **redirect**: the head has `<meta http-equiv="refresh">` with a `url=` target (what Astro redirects and Hugo aliases emit).
2. **noindex**: a `<meta name="robots">` contains `noindex` or `none`.
3. **canonicalised**: the first canonical, resolved against the page URL, is another URL.
4. **indexable**: everything else.

URLs are compared as strings after WHATWG normalisation, so `/about` and `/about/` are two URLs.

| Rule | Default | Fails when |
|---|---|---|
| `page-not-in-sitemap` | error | An indexable page is not listed in any sitemap file. |
| `sitemap-url-without-page` | error | A sitemap URL has no HTML file in the build. |
| `sitemap-url-noindex` | error | A sitemap URL is a noindex page. |
| `sitemap-url-not-canonical` | error | A sitemap URL is a canonicalised page. |
| `sitemap-url-redirect` | error | A sitemap URL is a redirect stub. |
| `sitemap-format` | error | No sitemap is found; a root element is neither `<urlset>` nor `<sitemapindex>`; an index lists a file missing from the build or another index; a URL is outside `site` or listed twice. |
| `sitemap-limits` | error | A sitemap file has more than 50,000 entries or weighs more than 52,428,800 bytes uncompressed. |
| `title` | error | A page that is not a redirect has zero, several or an empty `<title>` in its head. |
| `title-length` | warn | The title of an indexable page is outside `titleLength`. |
| `description` | error | A page that is not a redirect has zero, several or an empty `<meta name="description">`. |
| `description-length` | warn | The description of an indexable page is outside `descriptionLength`. |
| `robots-meta` | error | A page has more than one `<meta name="robots">`. |
| `robots-meta-missing` | off | A page that is not a redirect has no `<meta name="robots">`. |
| `canonical` | error | A page has several canonicals, or a page that is neither noindex nor a redirect has none. |
| `canonical-absolute` | error | A canonical `href` does not start with `http://` or `https://`. |
| `canonical-target` | error | A canonical points to another URL that has no page in the build, or whose page is noindex, a redirect or itself canonicalised. An origin in `externalOrigins` is accepted unchecked. |
| `hreflang-code` | error | A code is not `language[-Script][-REGION]` or `x-default`, is unknown to the ICU data of Node, is an alias (`en-UK`, `iw`), or appears twice on a page. |
| `hreflang-self` | error | An indexable page with alternates has none pointing to itself. |
| `hreflang-reciprocal` | error | A language alternate points to a page that has no alternate pointing back. |
| `hreflang-target` | error | An alternate `href` is relative, or has no page in the build and is not on an origin in `externalOrigins`. |
| `hreflang-noindex` | error | A page with alternates is noindex or canonicalised, or one of its alternates is noindex, canonicalised or a redirect. |
| `hreflang-x-default` | off | An indexable page with alternates has no `x-default`. |
| `robots-sitemap` | error | The build has no robots.txt, or none of its `Sitemap:` lines is the URL of the root sitemap. |
| `robots-disallow` | error | robots.txt disallows a sitemap URL for one of `robotsUserAgents`. Matching follows RFC 9309: the crawler's own group, else `*`; the longest pattern wins; `Allow` wins a tie; `*` and `$` are honoured. |
| `json-ld` | off | A `<script type="application/ld+json">` block is not valid JSON. |
| `author-meta` | off | An indexable page matched by `articles` has no `<meta name="author">`. |
| `publisher-meta` | off | An indexable page matched by `articles` has no `<meta property="article:publisher">` and no `<meta name="publisher">`. |

`sitemap-parity --list-rules` prints the same list from the code.

## Limits

It sees the files, not the server: `X-Robots-Tag` and `Link` headers, server-side redirects and anything a script adds to the head after load are out of reach. It reads hreflang from `<link>` tags only (not from sitemap `xhtml:link` entries), reads the head with a tolerant scanner instead of a full HTML parser, and does not follow links, score content or validate JSON-LD against schema.org.

### What else exists

Searched on 23 December 2026. Most checkers look at one artefact at a time:

| Tool | What it checks | What it leaves out |
|---|---|---|
| [html-validate](https://html-validate.org) | Each HTML document against HTML rules, offline. | The sitemap, robots.txt and links between pages. |
| [linkinator](https://github.com/JustinBeckwith/linkinator), [lychee](https://github.com/lycheeverse/lychee) | That links resolve. | Whether the target is indexable or listed. |
| [Lighthouse SEO audits](https://developer.chrome.com/docs/lighthouse/seo/), [Unlighthouse](https://unlighthouse.dev) | Each rendered page: title, description, crawlable, valid canonical, valid hreflang codes. Unlighthouse runs it on every page of a site. | The sitemap, return links between alternates, the site as a whole. Needs a browser. |
| [static-sitemap-cli](https://github.com/zerodevx/static-sitemap-cli) | Generates a sitemap from the build and can skip noindex pages. | Checking a sitemap another tool wrote. |
| [maptrail](https://github.com/lumiocraft/maptrail) | A live sitemap: HTTP status of each URL, duplicates, dates, robots.txt. | The pages' own tags; it needs the site online. |
| [static-seo-audit](https://github.com/audient-id4/static-seo-audit) | A built folder: canonical on self, title, description, noindex, sitemap in both directions, robots.txt blocks, orphans, word count. | hreflang, canonicals pointing to another page, sitemap indexes and limits. |
| [seo-diff](https://github.com/onlineopti/seo-diff) | Regressions between two builds. | A verdict on one build without a baseline. |
| [crawlcontract](https://github.com/lame13/crawlcontract) | The same idea as this tool, in Rust: one graph from HTML, sitemaps, robots.txt, canonicals and hreflang, on a folder or a live site, with link reachability, baselines and SARIF. | Head tag counts, sitemap size limits, alias hints on hreflang codes. Installs from a release binary or cargo. |

`sitemap-parity` covers one question, on files, in one command of the Node toolchain a static site already has: do the built pages, the sitemap, robots.txt and hreflang tell a crawler the same thing. For a live crawl, redirect chains or a baseline, use crawlcontract.

## Licence

MIT, see `LICENSE`. [Simon Azoulay](https://azcode.tech).
