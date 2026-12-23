import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { type BuiltPage, loadPages } from './built-pages.ts';
import { type Config, ConfigError } from './config.ts';
import { parseRobotsTxt, type RobotsTxt } from './robots-txt.ts';
import { loadSitemaps, type Sitemaps } from './sitemap-files.ts';

export interface BuiltSite {
  config: Config;
  pages: BuiltPage[];
  pageByUrl: Map<string, BuiltPage>;
  sitemaps: Sitemaps;
  /** Undefined when the build has no robots.txt. */
  robots?: RobotsTxt;
}

export function loadBuiltSite(config: Config): BuiltSite {
  if (!existsSync(config.dist) || !statSync(config.dist).isDirectory()) {
    throw new ConfigError(`build folder ${config.dist} does not exist: build the site first`);
  }
  const robotsFile = join(config.dist, 'robots.txt');
  const robots = existsSync(robotsFile) ? parseRobotsTxt(readFileSync(robotsFile, 'utf8')) : undefined;
  const pages = loadPages(config);
  return {
    config,
    pages,
    pageByUrl: new Map(pages.map((page) => [page.url, page])),
    sitemaps: loadSitemaps(config, robots),
    robots,
  };
}
