import assert from 'node:assert/strict';
import { test } from 'node:test';
import { disallowedBy, parseRobotsTxt } from '../src/robots-txt.ts';

const robots = parseRobotsTxt(`
# shop
User-agent: *
Disallow: /cart/
Disallow: /search
Allow: /search/help
Disallow: /*.pdf$
Disallow:

User-agent: Googlebot
User-agent: bingbot
Disallow: /beta/

Sitemap: https://example.com/sitemap.xml
sitemap: https://example.com/news.xml
`);

test('reads Sitemap lines whatever their case', () => {
  assert.deepEqual(robots.sitemaps, ['https://example.com/sitemap.xml', 'https://example.com/news.xml']);
});

test('applies the longest matching rule', () => {
  assert.equal(disallowedBy(robots, '*', '/cart/'), '/cart/');
  assert.equal(disallowedBy(robots, '*', '/search?q=mug'), '/search');
  assert.equal(disallowedBy(robots, '*', '/search/help'), undefined);
  assert.equal(disallowedBy(robots, '*', '/products/'), undefined);
});

test('honours wildcards and the end anchor', () => {
  assert.equal(disallowedBy(robots, '*', '/files/menu.pdf'), '/*.pdf$');
  assert.equal(disallowedBy(robots, '*', '/files/menu.pdf?download=1'), undefined);
});

test('a crawler with its own group ignores the * group', () => {
  assert.equal(disallowedBy(robots, 'googlebot', '/cart/'), undefined);
  assert.equal(disallowedBy(robots, 'Googlebot', '/beta/x'), '/beta/');
  assert.equal(disallowedBy(robots, 'bingbot', '/beta/'), '/beta/');
  assert.equal(disallowedBy(robots, 'otherbot', '/cart/'), '/cart/');
});

test('Allow wins over a Disallow of the same length', () => {
  const tie = parseRobotsTxt('User-agent: *\nDisallow: /page\nAllow: /page');
  assert.equal(disallowedBy(tie, '*', '/page'), undefined);
});

test('an empty file allows everything', () => {
  assert.equal(disallowedBy(parseRobotsTxt(''), '*', '/anything'), undefined);
});
