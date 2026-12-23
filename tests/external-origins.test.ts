import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../src/check.ts';
import { resolveConfig } from '../src/config.ts';
import { buildWith, pageAt, SITE, urlset } from './temp-build.ts';

const FRENCH_SITE = 'https://example.fr';
const alternates = `
  <link rel="alternate" hreflang="en" href="${SITE}/">
  <link rel="alternate" hreflang="fr" href="${FRENCH_SITE}/">`;

const dist = buildWith({
  'index.html': pageAt(`${SITE}/`, alternates),
  'reprint/index.html': pageAt(`${FRENCH_SITE}/original/`),
  'sitemap.xml': urlset([`${SITE}/`]),
  'robots.txt': `Sitemap: ${SITE}/sitemap.xml`,
});

test('a canonical or alternate on an unknown origin fails', () => {
  const { findings } = check(resolveConfig({ site: SITE, dist }));
  assert.deepEqual(
    findings.map(({ rule, file }) => `${rule} ${file}`),
    ['canonical-target reprint/index.html', 'hreflang-target index.html'],
  );
});

test('an origin listed in externalOrigins is trusted without its pages', () => {
  const { findings } = check(resolveConfig({ site: SITE, dist, externalOrigins: [FRENCH_SITE] }));
  assert.deepEqual(findings, []);
});
