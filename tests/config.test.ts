import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigError, readConfigFile, resolveConfig } from '../src/config.ts';

test('fills defaults and trims the trailing slash of the site', () => {
  const config = resolveConfig({ site: 'https://Example.com/' });
  assert.equal(config.site, 'https://example.com');
  assert.equal(config.dist, 'dist');
  assert.equal(config.rules['page-not-in-sitemap'], 'error');
  assert.equal(config.rules['title-length'], 'warn');
  assert.equal(config.rules['json-ld'], 'off');
});

test('command-line values win over the file', () => {
  const config = resolveConfig(
    { site: 'https://example.com', dist: 'out' },
    { site: 'https://example.org', dist: 'public' },
  );
  assert.equal(config.site, 'https://example.org');
  assert.equal(config.dist, 'public');
});

test('switches rules one by one', () => {
  const config = resolveConfig({ site: 'https://example.com', rules: { 'json-ld': 'error', canonical: 'off' } });
  assert.equal(config.rules['json-ld'], 'error');
  assert.equal(config.rules.canonical, 'off');
  assert.equal(config.rules.title, 'error');
});

test('refuses what it does not understand', () => {
  const refuses = (file: Record<string, unknown>, message: RegExp) =>
    assert.throws(
      () => resolveConfig(file),
      (error) => error instanceof ConfigError && message.test(error.message),
    );
  refuses({}, /no site URL/);
  refuses({ site: 'example.com' }, /not an absolute http\(s\) URL/);
  refuses({ site: 'https://example.com', sitmap: 'x.xml' }, /unknown config key "sitmap"/);
  refuses({ site: 'https://example.com', rules: { 'no-such-rule': 'off' } }, /unknown rule "no-such-rule"/);
  refuses({ site: 'https://example.com', rules: { title: 'fatal' } }, /must be one of error, warn, off/);
  refuses({ site: 'https://example.com', titleLength: { min: 70, max: 60 } }, /"titleLength" must be/);
  refuses({ site: 'https://example.com', ignore: '404.html' }, /"ignore" must be a list/);
});

test('reads dist relative to the config file', () => {
  const file = readConfigFile('examples/broken.config.json', process.cwd());
  assert.equal(file.dist, 'examples/broken');
});

test('a config file that was asked for must exist', () => {
  assert.throws(() => readConfigFile('nowhere.json', process.cwd()), ConfigError);
  assert.deepEqual(readConfigFile(undefined, 'examples/clean'), {});
});
