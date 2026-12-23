import type { BuiltPage } from '../built-pages.ts';
import type { Config } from '../config.ts';
import { matchesAny } from '../path-pattern.ts';
import type { Violation } from '../rule-catalogue.ts';

export function checkJsonLd(page: BuiltPage): Violation[] {
  const out: Violation[] = [];
  page.head.jsonLd.forEach((block, index) => {
    try {
      JSON.parse(block);
    } catch (error) {
      out.push({
        rule: 'json-ld',
        file: page.file,
        message: `JSON-LD block ${index + 1} does not parse: ${(error as Error).message}`,
      });
    }
  });
  return out;
}

export function checkArticleMeta(page: BuiltPage, { articles }: Pick<Config, 'articles'>): Violation[] {
  if (page.status !== 'indexable' || !matchesAny(articles, page.file)) return [];
  const out: Violation[] = [];
  const hasValue = (values: string[]) => values.some((value) => value.trim());
  if (!hasValue(page.head.authors))
    out.push({ rule: 'author-meta', file: page.file, message: 'no <meta name="author">' });
  if (!hasValue(page.head.publishers)) {
    out.push({
      rule: 'publisher-meta',
      file: page.file,
      message: 'no <meta property="article:publisher"> or <meta name="publisher">',
    });
  }
  return out;
}
