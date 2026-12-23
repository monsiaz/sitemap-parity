import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

function cli(...args: string[]) {
  const node = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'src/cli.ts'];
  const { status, stdout, stderr } = spawnSync(process.execPath, [...node, ...args], { encoding: 'utf8' });
  return { status, stdout, stderr };
}

test('exits 0 on a clean build', () => {
  const { status, stdout } = cli('examples/clean', '--site', 'https://example.com');
  assert.equal(status, 0);
  assert.match(stdout, /passed: 0 errors, 0 warnings\n$/);
});

test('exits 1 when a rule fails and groups findings by rule', () => {
  const { status, stdout } = cli('--config', 'examples/broken.config.json');
  assert.equal(status, 1);
  assert.match(
    stdout,
    /^examples\/broken checked against https:\/\/example\.com\n24 pages, 19 indexable, 22 sitemap URLs in sitemap\.xml\n/,
  );
  assert.match(stdout, /\nerror page-not-in-sitemap \(1\)\n {2}pricing\/index\.html: /);
  assert.match(stdout, /\nwarn {2}title-length \(1\)\n/);
  assert.match(stdout, /failed: 24 errors, 2 warnings\n$/);
});

test('exits 2 on bad usage and says why on stderr', () => {
  for (const [args, message] of [
    [['examples/clean'], /no site URL/],
    [['examples/nowhere', '--site', 'https://example.com'], /build folder examples\/nowhere does not exist/],
    [['examples/clean', '--site', 'https://example.com', '--format', 'xml'], /unknown format "xml"/],
    [['examples/clean', '--sight', 'https://example.com'], /Unknown option '--sight'/],
  ] as const) {
    const { status, stdout, stderr } = cli(...args);
    assert.equal(status, 2);
    assert.equal(stdout, '');
    assert.match(stderr, message);
  }
});

test('prints a report a script can parse', () => {
  const { status, stdout } = cli('--config', 'examples/broken.config.json', '--format', 'json');
  const report = JSON.parse(stdout);
  assert.equal(status, 1);
  assert.equal(report.errors, 24);
  assert.deepEqual(report.findings[0], {
    rule: 'page-not-in-sitemap',
    file: 'pricing/index.html',
    message: 'https://example.com/pricing/ is indexable but not in the sitemap',
    level: 'error',
  });
});

test('prints GitHub annotations that point at the built file', () => {
  const { stdout } = cli('--config', 'examples/broken.config.json', '--format', 'github');
  assert.match(
    stdout,
    /^::error file=examples\/broken\/pricing\/index\.html,title=page-not-in-sitemap::https:\/\/example\.com\/pricing\/ is indexable/,
  );
  assert.match(stdout, /\n::warning file=examples\/broken\/long-title\/index\.html,title=title-length::/);
});

test('lists the rules, prints help and version', () => {
  assert.match(
    cli('--list-rules').stdout,
    /^page-not-in-sitemap +error +an indexable page is missing from the sitemap\n/,
  );
  assert.match(cli('--help').stdout, /^Usage: sitemap-parity \[dist\] --site <url>/);
  assert.match(cli('--version').stdout, /^\d+\.\d+\.\d+\n$/);
});
