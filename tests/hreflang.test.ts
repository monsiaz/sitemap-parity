import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hreflangProblem } from '../src/rules/hreflang.ts';

test('accepts language, language-region, language-script and x-default', () => {
  for (const code of ['en', 'fr-CA', 'pt-br', 'zh-Hant', 'zh-Hans-CN', 'x-default']) {
    assert.equal(hreflangProblem(code), undefined, code);
  }
});

test('rejects aliases and names the code to use', () => {
  assert.match(hreflangProblem('en-UK') ?? '', /use en-GB/);
  assert.match(hreflangProblem('iw') ?? '', /use he/);
});

test('rejects codes that are not language[-Script][-REGION]', () => {
  for (const code of ['english', 'en_US', 'en-USA', 'eng', 'US', '']) {
    assert.ok(hreflangProblem(code), code);
  }
});

test('rejects unknown languages and regions', () => {
  assert.match(hreflangProblem('xx') ?? '', /unknown language/);
  assert.match(hreflangProblem('en-AA') ?? '', /unknown region/);
});
