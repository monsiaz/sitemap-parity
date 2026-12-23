import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileOfUrl, pageFromHtml, urlOfFile } from '../src/built-pages.ts';

const site = 'https://example.com';
const folders = { site, trailingSlash: true, cleanUrls: true };

test('maps build files to URLs', () => {
  assert.equal(urlOfFile('index.html', folders), 'https://example.com/');
  assert.equal(urlOfFile('about/index.html', folders), 'https://example.com/about/');
  assert.equal(urlOfFile('about.html', folders), 'https://example.com/about');
  assert.equal(urlOfFile('about/index.html', { ...folders, trailingSlash: false }), 'https://example.com/about');
  assert.equal(urlOfFile('about.html', { ...folders, cleanUrls: false }), 'https://example.com/about.html');
  assert.equal(urlOfFile('caf\u00e9/index.html', folders), 'https://example.com/caf%C3%A9/');
});

test('keeps the path prefix of a site served under a folder', () => {
  const docs = { ...folders, site: 'https://example.com/docs' };
  assert.equal(urlOfFile('index.html', docs), 'https://example.com/docs/');
  assert.equal(urlOfFile('api/index.html', docs), 'https://example.com/docs/api/');
  assert.equal(fileOfUrl('https://example.com/docs/sitemap.xml', docs.site), 'sitemap.xml');
});

test('finds the build file of a site URL and none for another site', () => {
  assert.equal(fileOfUrl('https://example.com/maps/sitemap-0.xml', site), 'maps/sitemap-0.xml');
  assert.equal(fileOfUrl('https://cdn.example.net/sitemap.xml', site), undefined);
});

const html = (head: string) => `<html><head>${head}</head></html>`;
const statusOf = (head: string) => pageFromHtml('a/index.html', html(head), folders).status;

test('classifies a page by what a crawler would do with it', () => {
  assert.equal(statusOf('<link rel="canonical" href="https://example.com/a/">'), 'indexable');
  assert.equal(statusOf(''), 'indexable');
  assert.equal(statusOf('<meta name="robots" content="follow, NoIndex">'), 'noindex');
  assert.equal(statusOf('<meta name="robots" content="none">'), 'noindex');
  assert.equal(statusOf('<meta name="robots" content="index"><meta name="robots" content="noindex">'), 'noindex');
  assert.equal(statusOf('<link rel="canonical" href="https://example.com/b/">'), 'canonicalised');
  assert.equal(
    statusOf('<meta http-equiv="refresh" content="0;url=/b/"><meta name="robots" content="noindex">'),
    'redirect',
  );
});

test('resolves a relative canonical against the page before comparing', () => {
  const page = pageFromHtml('a/index.html', html('<link rel="canonical" href="/a/">'), folders);
  assert.equal(page.canonical, 'https://example.com/a/');
  assert.equal(page.status, 'indexable');
});
