import { loadBuiltSite } from './built-site.ts';
import type { Config } from './config.ts';
import { RULE_IDS, type Violation } from './rule-catalogue.ts';
import { checkCanonical } from './rules/canonical.ts';
import { checkHead } from './rules/head.ts';
import { checkHreflang } from './rules/hreflang.ts';
import { checkRobots } from './rules/robots.ts';
import { checkSitemapAgreement, checkSitemapFormat, checkSitemapLimits } from './rules/sitemap.ts';
import { checkArticleMeta, checkJsonLd } from './rules/structured-data.ts';
import { urlSets } from './sitemap-files.ts';

export interface Finding extends Violation {
  level: 'error' | 'warn';
}

export interface Report {
  site: string;
  dist: string;
  pages: number;
  indexablePages: number;
  sitemapFiles: string[];
  sitemapUrls: number;
  errors: number;
  warnings: number;
  findings: Finding[];
}

export function check(config: Config): Report {
  const site = loadBuiltSite(config);
  const { root, children } = site.sitemaps;
  const sitemapFiles = [...(root ? [root] : []), ...children];

  const violations = [
    ...checkSitemapFormat(site),
    ...checkSitemapLimits(sitemapFiles),
    ...checkSitemapAgreement(site),
    ...checkRobots(site),
    ...site.pages.flatMap((page) => [
      ...checkHead(page, config),
      ...checkCanonical(page, site),
      ...checkHreflang(page, site),
      ...checkJsonLd(page),
      ...checkArticleMeta(page, config),
    ]),
  ];
  const findings = violations
    .flatMap((violation): Finding[] => {
      const level = config.rules[violation.rule];
      return level === 'off' ? [] : [{ ...violation, level }];
    })
    .sort((a, b) => RULE_IDS.indexOf(a.rule) - RULE_IDS.indexOf(b.rule));

  return {
    site: config.site,
    dist: config.dist,
    pages: site.pages.length,
    indexablePages: site.pages.filter((page) => page.status === 'indexable').length,
    sitemapFiles: sitemapFiles.map(({ file }) => file),
    sitemapUrls: new Set(urlSets(site.sitemaps).flatMap(({ locs }) => locs)).size,
    errors: findings.filter(({ level }) => level === 'error').length,
    warnings: findings.filter(({ level }) => level === 'warn').length,
    findings,
  };
}
