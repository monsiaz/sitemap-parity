import type { BuiltPage } from '../built-pages.ts';
import { normaliseUrl } from '../built-pages.ts';
import type { BuiltSite } from '../built-site.ts';
import type { Violation } from '../rule-catalogue.ts';
import { whyNotIndexable } from './canonical.ts';

const X_DEFAULT = 'x-default';
const names = (type: 'language' | 'region' | 'script') => new Intl.DisplayNames('en', { type, fallback: 'none' });
const KNOWN = { language: names('language'), region: names('region'), script: names('script') };

/** Google reads ISO 639-1 languages, optional ISO 15924 scripts and ISO 3166-1 alpha-2 regions. */
export function hreflangProblem(code: string): string | undefined {
  if (code.toLowerCase() === X_DEFAULT) return undefined;
  if (!/^[a-z]{2}(-[a-z]{4})?(-[a-z]{2})?$/i.test(code)) return 'is not language[-Script][-REGION]';
  const [canonical = code] = Intl.getCanonicalLocales(code);
  if (canonical.toLowerCase() !== code.toLowerCase()) return `is not a current code, use ${canonical}`;
  const { language, script, region } = new Intl.Locale(code);
  if (!KNOWN.language.of(language)) return `has an unknown language "${language}"`;
  if (script && !KNOWN.script.of(script)) return `has an unknown script "${script}"`;
  if (region && !KNOWN.region.of(region)) return `has an unknown region "${region}"`;
  return undefined;
}

export function checkHreflang(page: BuiltPage, { config, pageByUrl }: BuiltSite): Violation[] {
  const { alternates } = page.head;
  if (alternates.length === 0 || page.status === 'redirect') return [];
  const out: Violation[] = [];
  const fail = (rule: Violation['rule'], message: string) => out.push({ rule, file: page.file, message });

  const codes = alternates.map(({ hreflang }) => hreflang.toLowerCase());
  for (const code of new Set(codes.filter((code, index) => codes.indexOf(code) !== index))) {
    fail('hreflang-code', `hreflang="${code}" appears more than once`);
  }
  for (const { hreflang } of alternates) {
    const problem = hreflangProblem(hreflang);
    if (problem) fail('hreflang-code', `hreflang="${hreflang}" ${problem}`);
  }

  const ownProblem = whyNotIndexable(page);
  if (ownProblem) {
    fail('hreflang-noindex', `carries hreflang but ${ownProblem}`);
    return out;
  }
  if (!codes.includes(X_DEFAULT)) fail('hreflang-x-default', 'no hreflang="x-default"');

  const pointsTo = (from: BuiltPage, url: string) =>
    from.head.alternates.some(
      ({ hreflang, href }) => hreflang.toLowerCase() !== X_DEFAULT && normaliseUrl(href) === url,
    );
  if (!pointsTo(page, page.url)) fail('hreflang-self', `no alternate points to the page itself, ${page.url}`);

  for (const { hreflang, href } of alternates) {
    if (!/^https?:\/\//i.test(href) || !URL.canParse(href)) {
      fail('hreflang-target', `hreflang="${hreflang}" href "${href}" is not an absolute URL`);
      continue;
    }
    const url = normaliseUrl(href);
    if (url === page.url || config.externalOrigins.includes(new URL(url).origin)) continue;
    const target = pageByUrl.get(url);
    const problem = target && whyNotIndexable(target);
    if (!target) fail('hreflang-target', `hreflang="${hreflang}" ${url} has no page in the build`);
    else if (problem) fail('hreflang-noindex', `hreflang="${hreflang}" ${url} ${problem}`);
    else if (hreflang.toLowerCase() !== X_DEFAULT && !pointsTo(target, page.url)) {
      fail('hreflang-reciprocal', `hreflang="${hreflang}" ${url} does not link back (${target.file})`);
    }
  }
  return out;
}
