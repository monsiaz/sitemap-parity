import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { check } from '../src/check.ts';
import { resolveConfig } from '../src/config.ts';
import { checkSitemapLimits, MAX_BYTES, MAX_ENTRIES } from '../src/rules/sitemap.ts';
import { parseSitemap } from '../src/sitemap-files.ts';
import { buildWith, pageAt, SITE, urlset } from './temp-build.ts';

const index = (urls: string[]) =>
  `<sitemapindex>${urls.map((url) => `<sitemap><loc>${url}</loc></sitemap>`).join('')}</sitemapindex>`;

const messagesOf = (dist: string, rule: string) =>
  check(resolveConfig({ site: SITE, dist }))
    .findings.filter((finding) => finding.rule === rule)
    .map(({ file, message }) => `${file}: ${message}`);

test('reads loc entries, plain, padded, escaped or in CDATA', () => {
  const sitemap = parseSitemap(
    'sitemap.xml',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
      <url><loc>https://example.com/a/</loc><image:image><image:loc>https://example.com/a.png</image:loc></image:image></url>
      <url><loc>
        https://example.com/b/?x=1&amp;y=2
      </loc></url>
      <url><loc><![CDATA[https://example.com/c/]]></loc></url>
    </urlset>`,
    0,
  );
  assert.equal(sitemap.kind, 'urlset');
  assert.deepEqual(sitemap.locs, [
    'https://example.com/a/',
    'https://example.com/b/?x=1&y=2',
    'https://example.com/c/',
  ]);
});

test('accepts a file at the protocol limits and rejects one entry or one byte more', () => {
  const locs = (count: number) => Array.from({ length: count }, (_, n) => `${SITE}/p/${n}/`);
  assert.deepEqual(
    checkSitemapLimits([{ file: 's.xml', kind: 'urlset', locs: locs(MAX_ENTRIES), bytes: MAX_BYTES }]),
    [],
  );
  const [tooMany] = checkSitemapLimits([{ file: 's.xml', kind: 'urlset', locs: locs(MAX_ENTRIES + 1), bytes: 1 }]);
  assert.match(tooMany?.message ?? '', /^50001 entries/);
  const [tooBig] = checkSitemapLimits([{ file: 's.xml', kind: 'urlset', locs: [], bytes: MAX_BYTES + 1 }]);
  assert.match(tooBig?.message ?? '', /^52428801 bytes uncompressed/);
});

test('counts the entries of a real oversized sitemap file', () => {
  const urls = Array.from({ length: MAX_ENTRIES + 1 }, (_, n) => `${SITE}/p/${n}/`);
  const dist = buildWith({ 'sitemap.xml': urlset(urls), 'robots.txt': `Sitemap: ${SITE}/sitemap.xml` });
  assert.deepEqual(messagesOf(dist, 'sitemap-limits'), [
    'sitemap.xml: 50001 entries, the protocol allows 50000 per file',
  ]);
});

test('reads a gzipped sitemap declared in robots.txt', () => {
  const dist = buildWith({
    'pages.xml.gz': gzipSync(urlset([`${SITE}/`])),
    'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${SITE}/pages.xml.gz`,
  });
  const report = check(resolveConfig({ site: SITE, dist }));
  assert.deepEqual(report.sitemapFiles, ['pages.xml.gz']);
  assert.deepEqual(report.findings, []);
});

test('reports a build without a sitemap once, not once per page', () => {
  const dist = buildWith({ 'robots.txt': 'User-agent: *\nAllow: /' });
  const { findings } = check(resolveConfig({ site: SITE, dist }));
  assert.deepEqual(
    findings.map(({ rule }) => rule),
    ['sitemap-format'],
  );
});

test('rejects an index whose entries are missing, nested or not sitemaps', () => {
  const dist = buildWith({
    'sitemap.xml': index([`${SITE}/pages.xml`, `${SITE}/gone.xml`, `${SITE}/nested.xml`, `${SITE}/feed.xml`]),
    'pages.xml': urlset([`${SITE}/`]),
    'nested.xml': index([`${SITE}/pages.xml`]),
    'feed.xml': '<rss></rss>',
    'robots.txt': `Sitemap: ${SITE}/sitemap.xml`,
  });
  assert.deepEqual(messagesOf(dist, 'sitemap-format'), [
    'feed.xml: root element is neither <urlset> nor <sitemapindex>',
    'nested.xml: listed by sitemap.xml: an index cannot list another index',
    'sitemap.xml: https://example.com/gone.xml is not a file of the build',
  ]);
});

test('rejects sitemap URLs of another site', () => {
  const dist = buildWith({
    'sitemap.xml': urlset([`${SITE}/`, 'http://example.com/', 'https://staging.example.com/']),
    'robots.txt': `Sitemap: ${SITE}/sitemap.xml`,
  });
  assert.deepEqual(messagesOf(dist, 'sitemap-format'), [
    'sitemap.xml: http://example.com/ is not under https://example.com',
    'sitemap.xml: https://staging.example.com/ is not under https://example.com',
  ]);
});

test('names the built twin when a sitemap URL only differs by its trailing slash', () => {
  const dist = buildWith({
    'about.html': pageAt(`${SITE}/about`),
    'sitemap.xml': urlset([`${SITE}/`, `${SITE}/about/`]),
    'robots.txt': `Sitemap: ${SITE}/sitemap.xml`,
  });
  assert.deepEqual(messagesOf(dist, 'sitemap-url-without-page'), [
    'sitemap.xml: https://example.com/about/ has no page in the build (the build has https://example.com/about)',
  ]);
  assert.deepEqual(messagesOf(dist, 'page-not-in-sitemap'), [
    'about.html: https://example.com/about is indexable but not in the sitemap',
  ]);
});
