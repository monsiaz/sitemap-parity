import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export const SITE = 'https://example.com';

export const pageAt = (url: string, extraHead = '') =>
  `<html><head><title>A page of the test site</title><meta name="description" content="${'Words. '.repeat(10)}">
  <link rel="canonical" href="${url}">${extraHead}</head></html>`;

export const urlset = (urls: string[]) =>
  `<urlset>${urls.map((url) => `<url><loc>${url}</loc></url>`).join('')}</urlset>`;

/** Writes a build with a home page; `files` adds to it or replaces it. */
export function buildWith(files: Record<string, string | Buffer>): string {
  const dist = mkdtempSync(join(tmpdir(), 'sitemap-parity-'));
  for (const [file, content] of Object.entries({ 'index.html': pageAt(`${SITE}/`), ...files })) {
    mkdirSync(dirname(join(dist, file)), { recursive: true });
    writeFileSync(join(dist, file), content);
  }
  return dist;
}
