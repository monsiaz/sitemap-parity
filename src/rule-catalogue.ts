export type Level = 'error' | 'warn' | 'off';

export const RULES = {
  'page-not-in-sitemap': { level: 'error', summary: 'an indexable page is missing from the sitemap' },
  'sitemap-url-without-page': { level: 'error', summary: 'a sitemap URL has no page in the build' },
  'sitemap-url-noindex': { level: 'error', summary: 'a sitemap URL is noindex' },
  'sitemap-url-not-canonical': { level: 'error', summary: 'a sitemap URL is canonicalised to another URL' },
  'sitemap-url-redirect': { level: 'error', summary: 'a sitemap URL is a redirect stub' },
  'sitemap-format': { level: 'error', summary: 'the sitemap is missing, malformed, off-site or lists a URL twice' },
  'sitemap-limits': { level: 'error', summary: 'a sitemap file exceeds 50,000 entries or 50 MB' },
  title: { level: 'error', summary: 'a page does not have exactly one non-empty <title>' },
  'title-length': { level: 'warn', summary: 'a title is outside the configured length' },
  description: { level: 'error', summary: 'a page does not have exactly one non-empty meta description' },
  'description-length': { level: 'warn', summary: 'a meta description is outside the configured length' },
  'robots-meta': { level: 'error', summary: 'a page has more than one robots meta' },
  'robots-meta-missing': { level: 'off', summary: 'a page has no robots meta' },
  canonical: { level: 'error', summary: 'a page does not have exactly one canonical' },
  'canonical-absolute': { level: 'error', summary: 'a canonical is not an absolute http(s) URL' },
  'canonical-target': { level: 'error', summary: 'a canonical points to a page that is missing or not indexable' },
  'hreflang-code': { level: 'error', summary: 'an hreflang code is invalid or used twice on a page' },
  'hreflang-self': { level: 'error', summary: 'a page with alternates does not list itself' },
  'hreflang-reciprocal': { level: 'error', summary: 'an alternate does not link back' },
  'hreflang-target': { level: 'error', summary: 'an alternate is relative or has no page in the build' },
  'hreflang-noindex': { level: 'error', summary: 'hreflang points from or to a page that is not indexable' },
  'hreflang-x-default': { level: 'off', summary: 'a page with alternates has no x-default' },
  'robots-sitemap': { level: 'error', summary: 'robots.txt is missing or does not reference the sitemap' },
  'robots-disallow': { level: 'error', summary: 'robots.txt disallows a URL the sitemap lists' },
  'json-ld': { level: 'off', summary: 'a JSON-LD block does not parse' },
  'author-meta': { level: 'off', summary: 'an article has no meta author' },
  'publisher-meta': { level: 'off', summary: 'an article has no publisher meta' },
} as const satisfies Record<string, { level: Level; summary: string }>;

export type RuleId = keyof typeof RULES;

export const RULE_IDS = Object.keys(RULES) as RuleId[];

export interface Violation {
  rule: RuleId;
  file: string;
  message: string;
}
