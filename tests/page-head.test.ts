import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHead } from '../src/page-head.ts';

const inHead = (markup: string) =>
  parseHead(`<!doctype html><html lang="en"><head>${markup}</head><body></body></html>`);

test('reads double-quoted, single-quoted and bare attribute values', () => {
  const head = inHead(`
    <meta name="description" content="Double">
    <meta name='robots' content='noindex, follow'>
    <link rel=canonical href=https://example.com/a/>
  `);
  assert.deepEqual(head.descriptions, ['Double']);
  assert.deepEqual(head.robots, ['noindex, follow']);
  assert.deepEqual(head.canonicals, ['https://example.com/a/']);
});

test('matches tag and attribute names whatever their case', () => {
  const head = inHead('<META NAME="Robots" CONTENT="NOINDEX"><LINK REL="Canonical" HREF="https://example.com/">');
  assert.deepEqual(head.robots, ['NOINDEX']);
  assert.deepEqual(head.canonicals, ['https://example.com/']);
});

test('decodes entities in titles and attribute values', () => {
  const head = inHead(
    '<title>Salt &amp; Pepper &#8211; d&#xe9;j&#224;</title><link rel="canonical" href="https://example.com/?a=1&amp;b=2">',
  );
  assert.deepEqual(head.titles, ['Salt & Pepper \u2013 déjà']);
  assert.deepEqual(head.canonicals, ['https://example.com/?a=1&b=2']);
});

test('keeps an attribute value that contains a closing bracket', () => {
  assert.deepEqual(inHead('<meta name="description" content="a > b">').descriptions, ['a > b']);
});

test('ignores tags that are commented out, inside noscript or in the body', () => {
  const head = parseHead(`<html><head>
    <!-- <meta name="robots" content="noindex"> -->
    <noscript><meta http-equiv="refresh" content="0; url=/no-js/"></noscript>
    <title>One</title>
  </head><body><title>Two</title><link rel="canonical" href="https://example.com/body/"></body></html>`);
  assert.deepEqual(head.robots, []);
  assert.equal(head.refreshTarget, undefined);
  assert.deepEqual(head.titles, ['One']);
  assert.deepEqual(head.canonicals, []);
});

test('counts every repeated tag', () => {
  const head = inHead(
    '<title>A</title><title>B</title><meta name="robots" content="index"><meta name="robots" content="noindex">',
  );
  assert.deepEqual(head.titles, ['A', 'B']);
  assert.deepEqual(head.robots, ['index', 'noindex']);
});

test('reads a meta refresh target, quoted or not', () => {
  assert.equal(inHead('<meta http-equiv="refresh" content="0; url=/new/">').refreshTarget, '/new/');
  assert.equal(
    inHead(`<meta http-equiv="Refresh" content="5;URL='https://example.com/new/'">`).refreshTarget,
    'https://example.com/new/',
  );
  assert.equal(inHead('<meta http-equiv="refresh" content="30">').refreshTarget, undefined);
});

test('keeps hreflang alternates and leaves other alternates out', () => {
  const head = inHead(`
    <link rel="alternate" hreflang="fr" href="https://example.com/fr/">
    <link rel="alternate" type="application/rss+xml" href="/feed.xml">
  `);
  assert.deepEqual(head.alternates, [{ hreflang: 'fr', href: 'https://example.com/fr/' }]);
});

test('collects JSON-LD from head and body, and no other script', () => {
  const head =
    parseHead(`<html><head><script type="application/ld+json">{"a":1}</script><script>var x = "<title>";</script></head>
    <body><script type='application/ld+json'>{"b":2}</script></body></html>`);
  assert.deepEqual(head.jsonLd, ['{"a":1}', '{"b":2}']);
  assert.deepEqual(head.titles, []);
});

test('reads author and both publisher forms', () => {
  const head = inHead(
    '<meta name="author" content="Ada"><meta property="article:publisher" content="P1"><meta name="publisher" content="P2">',
  );
  assert.deepEqual(head.authors, ['Ada']);
  assert.deepEqual(head.publishers, ['P2', 'P1']);
});

test('reads the language of the document', () => {
  assert.equal(inHead('').lang, 'en');
});
