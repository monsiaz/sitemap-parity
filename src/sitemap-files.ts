import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileOfUrl, normaliseUrl } from './built-pages.ts';
import type { Config } from './config.ts';
import { decodeEntities } from './page-head.ts';
import type { RobotsTxt } from './robots-txt.ts';

export interface SitemapFile {
  file: string;
  kind: 'urlset' | 'sitemapindex' | 'unknown';
  locs: string[];
  /** Size once decompressed, the figure the protocol limits. */
  bytes: number;
}

export interface Sitemaps {
  root?: SitemapFile;
  children: SitemapFile[];
  /** Entries of the index that do not resolve to a file of the build. */
  missingChildren: string[];
}

const CONVENTIONAL_NAMES = ['sitemap.xml', 'sitemap-index.xml', 'sitemap_index.xml'];

export function parseSitemap(file: string, xml: string, bytes: number): SitemapFile {
  const root = /<(urlset|sitemapindex)[\s>]/.exec(xml)?.[1] as 'urlset' | 'sitemapindex' | undefined;
  const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/g)].map(([, loc = '']) =>
    normaliseUrl(decodeEntities(loc.trim())),
  );
  return { file, kind: root ?? 'unknown', locs, bytes };
}

function readSitemap(dist: string, file: string): SitemapFile {
  const raw = readFileSync(join(dist, file));
  const xml = file.endsWith('.gz') ? gunzipSync(raw) : raw;
  return parseSitemap(file, xml.toString('utf8'), xml.byteLength);
}

export function loadSitemaps(config: Config, robots: RobotsTxt | undefined): Sitemaps {
  const declared = (robots?.sitemaps ?? []).flatMap((url) => fileOfUrl(url, config.site) ?? []);
  const candidates = config.sitemap ? [config.sitemap] : [...CONVENTIONAL_NAMES, ...declared];
  const rootFile = candidates.find((file) => existsSync(join(config.dist, file)));
  if (!rootFile) return { children: [], missingChildren: [] };

  const root = readSitemap(config.dist, rootFile);
  if (root.kind !== 'sitemapindex') return { root, children: [], missingChildren: [] };

  const children: SitemapFile[] = [];
  const missingChildren: string[] = [];
  for (const loc of root.locs) {
    const file = fileOfUrl(loc, config.site);
    if (file && existsSync(join(config.dist, file))) children.push(readSitemap(config.dist, file));
    else missingChildren.push(loc);
  }
  return { root, children, missingChildren };
}

export const urlSets = ({ root, children }: Sitemaps): SitemapFile[] =>
  [...(root ? [root] : []), ...children].filter((sitemap) => sitemap.kind === 'urlset');
