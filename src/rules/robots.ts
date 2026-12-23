import type { BuiltSite } from '../built-site.ts';
import { disallowedBy } from '../robots-txt.ts';
import type { Violation } from '../rule-catalogue.ts';
import { urlSets } from '../sitemap-files.ts';

const FILE = 'robots.txt';

export function checkRobots({ config, robots, sitemaps }: BuiltSite): Violation[] {
  if (!robots) return [{ rule: 'robots-sitemap', file: FILE, message: 'no robots.txt in the build' }];
  const out: Violation[] = [];

  if (sitemaps.root) {
    const sitemapUrl = `${config.site}/${sitemaps.root.file}`;
    if (!robots.sitemaps.includes(sitemapUrl)) {
      const found = robots.sitemaps.length ? `found ${robots.sitemaps.join(', ')}` : 'no Sitemap line';
      out.push({ rule: 'robots-sitemap', file: FILE, message: `expected "Sitemap: ${sitemapUrl}", ${found}` });
    }
  }

  const listed = new Set(urlSets(sitemaps).flatMap(({ locs }) => locs));
  for (const loc of listed) {
    if (!URL.canParse(loc)) continue;
    const { pathname, search } = new URL(loc);
    for (const agent of config.robotsUserAgents) {
      const pattern = disallowedBy(robots, agent, pathname + search);
      if (!pattern) continue;
      out.push({
        rule: 'robots-disallow',
        file: FILE,
        message: `"Disallow: ${pattern}" blocks ${loc} for ${agent}, and the sitemap lists it`,
      });
      break;
    }
  }
  return out;
}
