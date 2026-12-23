import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Config } from './config.ts';
import { type PageHead, parseHead } from './page-head.ts';
import { matchesAny } from './path-pattern.ts';

export type PageStatus = 'indexable' | 'noindex' | 'redirect' | 'canonicalised';

export interface BuiltPage {
  /** Path inside the build folder, with forward slashes. */
  file: string;
  url: string;
  head: PageHead;
  /** First canonical of the page, resolved against its URL. */
  canonical?: string;
  status: PageStatus;
}

type UrlStyle = Pick<Config, 'site' | 'trailingSlash' | 'cleanUrls'>;

export const normaliseUrl = (href: string, base?: string): string =>
  URL.canParse(href, base) ? new URL(href, base).href : href;

export function urlOfFile(file: string, { site, trailingSlash, cleanUrls }: UrlStyle): string {
  const folder = file.replace(/(^|\/)index\.html$/, '$1');
  if (folder === file) return normaliseUrl(`${site}/${cleanUrls ? file.replace(/\.html$/, '') : file}`);
  return normaliseUrl(`${site}/${trailingSlash ? folder : folder.replace(/\/$/, '')}`);
}

/** Build file behind a URL of the site that is served as is (a sitemap, robots.txt). */
export function fileOfUrl(url: string, site: string): string | undefined {
  const prefix = `${site}/`;
  return url.startsWith(prefix) ? decodeURI(new URL(url).pathname).slice(new URL(prefix).pathname.length) : undefined;
}

const isNoindex = (robots: string): boolean =>
  robots
    .toLowerCase()
    .split(',')
    .some((directive) => ['noindex', 'none'].includes(directive.trim()));

function statusOf(head: PageHead, url: string, canonical: string | undefined): PageStatus {
  if (head.refreshTarget) return 'redirect';
  if (head.robots.some(isNoindex)) return 'noindex';
  return canonical && canonical !== url ? 'canonicalised' : 'indexable';
}

export function pageFromHtml(file: string, html: string, style: UrlStyle): BuiltPage {
  const url = urlOfFile(file, style);
  const head = parseHead(html);
  const canonical = head.canonicals[0] ? normaliseUrl(head.canonicals[0], url) : undefined;
  return { file, url, head, canonical, status: statusOf(head, url, canonical) };
}

export function loadPages(config: Config): BuiltPage[] {
  return readdirSync(config.dist, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('.html') && !matchesAny(config.ignore, file))
    .sort()
    .map((file) => pageFromHtml(file, readFileSync(join(config.dist, file), 'utf8'), config));
}
