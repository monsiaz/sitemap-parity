import type { BuiltSite } from '../built-site.ts';
import type { Violation } from '../rule-catalogue.ts';
import { type SitemapFile, urlSets } from '../sitemap-files.ts';

export const MAX_ENTRIES = 50_000;
export const MAX_BYTES = 50 * 1024 * 1024;

export function checkSitemapLimits(files: SitemapFile[]): Violation[] {
  const out: Violation[] = [];
  for (const { file, locs, bytes } of files) {
    const fail = (message: string) => out.push({ rule: 'sitemap-limits', file, message });
    if (locs.length > MAX_ENTRIES) fail(`${locs.length} entries, the protocol allows ${MAX_ENTRIES} per file`);
    if (bytes > MAX_BYTES) fail(`${bytes} bytes uncompressed, the protocol allows ${MAX_BYTES} per file`);
  }
  return out;
}

export function checkSitemapFormat({ config, sitemaps }: BuiltSite): Violation[] {
  const { root, children, missingChildren } = sitemaps;
  if (!root) {
    const looked =
      config.sitemap ?? 'sitemap.xml, sitemap-index.xml, sitemap_index.xml or a Sitemap line of robots.txt';
    return [
      { rule: 'sitemap-format', file: config.sitemap ?? 'sitemap.xml', message: `no sitemap in the build (${looked})` },
    ];
  }
  const out: Violation[] = [];
  const fail = (file: string, message: string) => out.push({ rule: 'sitemap-format', file, message });

  for (const { file, kind } of [root, ...children]) {
    if (kind === 'unknown') fail(file, 'root element is neither <urlset> nor <sitemapindex>');
  }
  for (const child of children) {
    if (child.kind === 'sitemapindex') fail(child.file, `listed by ${root.file}: an index cannot list another index`);
  }
  for (const loc of missingChildren) fail(root.file, `${loc} is not a file of the build`);

  const seen = new Set<string>();
  for (const { file, locs } of urlSets(sitemaps)) {
    for (const loc of locs) {
      if (!loc.startsWith(`${config.site}/`)) fail(file, `${loc} is not under ${config.site}`);
      if (seen.has(loc)) fail(file, `${loc} is listed twice`);
      seen.add(loc);
    }
  }
  return out;
}

const slashTwin = (url: string) => (url.endsWith('/') ? url.slice(0, -1) : `${url}/`);

export function checkSitemapAgreement({ config, pages, pageByUrl, sitemaps }: BuiltSite): Violation[] {
  if (!sitemaps.root) return [];
  const out: Violation[] = [];
  const listed = new Set<string>();

  for (const { file, locs } of urlSets(sitemaps)) {
    for (const loc of locs) {
      if (listed.has(loc) || !loc.startsWith(`${config.site}/`)) continue;
      listed.add(loc);
      const page = pageByUrl.get(loc);
      if (!page) {
        const twin = pageByUrl.get(slashTwin(loc));
        const hint = twin ? ` (the build has ${twin.url})` : '';
        out.push({ rule: 'sitemap-url-without-page', file, message: `${loc} has no page in the build${hint}` });
      } else if (page.status === 'noindex') {
        out.push({ rule: 'sitemap-url-noindex', file, message: `${loc} is noindex (${page.file})` });
      } else if (page.status === 'redirect') {
        out.push({ rule: 'sitemap-url-redirect', file, message: `${loc} redirects to ${page.head.refreshTarget}` });
      } else if (page.status === 'canonicalised') {
        out.push({ rule: 'sitemap-url-not-canonical', file, message: `${loc} is canonicalised to ${page.canonical}` });
      }
    }
  }

  for (const page of pages) {
    if (page.status === 'indexable' && !listed.has(page.url)) {
      out.push({
        rule: 'page-not-in-sitemap',
        file: page.file,
        message: `${page.url} is indexable but not in the sitemap`,
      });
    }
  }
  return out;
}
