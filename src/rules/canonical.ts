import type { BuiltPage } from '../built-pages.ts';
import type { BuiltSite } from '../built-site.ts';
import type { Violation } from '../rule-catalogue.ts';

const WHY_NOT_INDEXABLE = {
  noindex: () => 'is noindex',
  redirect: (page: BuiltPage) => `redirects to ${page.head.refreshTarget}`,
  canonicalised: (page: BuiltPage) => `is itself canonicalised to ${page.canonical}`,
};

export function whyNotIndexable(page: BuiltPage): string | undefined {
  return page.status === 'indexable' ? undefined : WHY_NOT_INDEXABLE[page.status](page);
}

export function checkCanonical(page: BuiltPage, { config, pageByUrl }: BuiltSite): Violation[] {
  if (page.status === 'redirect') return [];
  const { canonicals } = page.head;
  const out: Violation[] = [];
  const fail = (rule: Violation['rule'], message: string) => out.push({ rule, file: page.file, message });

  if (canonicals.length > 1) fail('canonical', `${canonicals.length} canonical tags: ${canonicals.join(' | ')}`);
  if (canonicals.length === 0 && page.status !== 'noindex') fail('canonical', 'no canonical');
  for (const href of canonicals) {
    if (!/^https?:\/\//i.test(href)) fail('canonical-absolute', `canonical "${href}" is not an absolute URL`);
  }

  const { canonical } = page;
  if (!canonical || canonical === page.url || !URL.canParse(canonical)) return out;
  if (config.externalOrigins.includes(new URL(canonical).origin)) return out;
  const target = pageByUrl.get(canonical);
  const problem = target ? whyNotIndexable(target) : 'has no page in the build';
  if (problem) fail('canonical-target', `canonical ${canonical} ${problem}`);
  return out;
}
