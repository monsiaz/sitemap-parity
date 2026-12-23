import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../src/check.ts';
import { readConfigFile, resolveConfig } from '../src/config.ts';
import { RULE_IDS } from '../src/rule-catalogue.ts';

const SITE = 'https://example.com';
const withConfig = (file: string) => check(resolveConfig(readConfigFile(file, process.cwd())));

test('the clean shop passes with default rules', () => {
  const report = check(resolveConfig({ site: SITE, dist: 'examples/clean' }));
  assert.deepEqual(report.findings, []);
  assert.deepEqual(
    { pages: report.pages, indexable: report.indexablePages, sitemapUrls: report.sitemapUrls },
    { pages: 7, indexable: 4, sitemapUrls: 4 },
  );
});

test('the multilingual docs site passes with x-default and JSON-LD required', () => {
  const report = withConfig('examples/multilingual.config.json');
  assert.deepEqual(report.findings, []);
  assert.deepEqual(report.sitemapFiles, ['sitemap-index.xml', 'sitemap-0.xml', 'sitemap-1.xml']);
  assert.equal(report.sitemapUrls, 7);
});

test('the broken blog trips each rule once, on the page built for it', () => {
  const report = withConfig('examples/broken.config.json');
  assert.deepEqual(
    report.findings.map(({ rule, file }) => `${rule} ${file}`),
    [
      'page-not-in-sitemap pricing/index.html',
      'sitemap-url-without-page sitemap.xml',
      'sitemap-url-noindex sitemap.xml',
      'sitemap-url-not-canonical sitemap.xml',
      'sitemap-url-redirect sitemap.xml',
      'sitemap-format sitemap.xml',
      'title no-title/index.html',
      'title-length long-title/index.html',
      'description two-descriptions/index.html',
      'description-length short-description/index.html',
      'robots-meta two-robots/index.html',
      'robots-meta-missing no-robots/index.html',
      'canonical two-canonicals/index.html',
      'canonical-absolute relative-canonical/index.html',
      'canonical-target moved/index.html',
      'hreflang-code uk/index.html',
      'hreflang-self es/index.html',
      'hreflang-reciprocal index.html',
      'hreflang-target index.html',
      'hreflang-noindex index.html',
      'hreflang-x-default nl/index.html',
      'robots-sitemap robots.txt',
      'robots-disallow robots.txt',
      'json-ld blog/broken-schema/index.html',
      'author-meta blog/anonymous/index.html',
      'publisher-meta blog/anonymous/index.html',
    ],
  );
  assert.deepEqual({ errors: report.errors, warnings: report.warnings }, { errors: 24, warnings: 2 });
});

test('the broken blog covers every rule but the size limits', () => {
  const tripped = new Set(withConfig('examples/broken.config.json').findings.map(({ rule }) => rule));
  assert.deepEqual(
    RULE_IDS.filter((rule) => !tripped.has(rule)),
    ['sitemap-limits'],
  );
});

test('opt-in rules stay silent until the config turns them on', () => {
  const report = check(resolveConfig({ site: SITE, dist: 'examples/broken' }));
  const optIn = ['robots-meta-missing', 'hreflang-x-default', 'json-ld', 'author-meta', 'publisher-meta'];
  assert.deepEqual(
    report.findings.filter(({ rule }) => optIn.includes(rule)),
    [],
  );
  assert.equal(report.errors, 19);
});

test('a rule switched off no longer fails the build', () => {
  const rules = { 'page-not-in-sitemap': 'off', 'sitemap-url-without-page': 'warn' };
  const report = check(resolveConfig({ site: SITE, dist: 'examples/broken', rules }));
  assert.ok(!report.findings.some(({ rule }) => rule === 'page-not-in-sitemap'));
  assert.equal(report.findings.find(({ rule }) => rule === 'sitemap-url-without-page')?.level, 'warn');
});

test('the wrong site URL makes every page and sitemap entry disagree', () => {
  const report = check(resolveConfig({ site: 'https://www.example.com', dist: 'examples/clean' }));
  assert.ok(report.errors > 0);
  assert.ok(report.findings.some(({ rule }) => rule === 'sitemap-format'));
});
