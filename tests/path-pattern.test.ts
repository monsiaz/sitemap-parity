import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesPattern } from '../src/path-pattern.ts';

test('* stays inside one path segment and ** crosses them', () => {
  assert.ok(matchesPattern('blog/*/index.html', 'blog/hello/index.html'));
  assert.ok(!matchesPattern('blog/*/index.html', 'blog/2026/hello/index.html'));
  assert.ok(matchesPattern('blog/**', 'blog/2026/hello/index.html'));
  assert.ok(matchesPattern('**', 'index.html'));
});

test('other characters match literally', () => {
  assert.ok(matchesPattern('404.html', '404.html'));
  assert.ok(!matchesPattern('404.html', '404xhtml'));
  assert.ok(!matchesPattern('404.html', 'errors/404.html'));
});
