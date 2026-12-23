import type { BuiltPage } from '../built-pages.ts';
import type { Config, LengthRange } from '../config.ts';
import type { RuleId, Violation } from '../rule-catalogue.ts';

type Lengths = Pick<Config, 'titleLength' | 'descriptionLength'>;

function exactlyOne(page: BuiltPage, rule: RuleId, label: string, values: string[]): Violation[] {
  const [first = ''] = values;
  if (values.length > 1) return [{ rule, file: page.file, message: `${values.length} ${label} tags` }];
  return first.trim() ? [] : [{ rule, file: page.file, message: values.length ? `empty ${label}` : `no ${label}` }];
}

function withinRange(
  page: BuiltPage,
  rule: RuleId,
  label: string,
  values: string[],
  { min, max }: LengthRange,
): Violation[] {
  const [text = ''] = values;
  const length = [...text.trim()].length;
  if (values.length !== 1 || length === 0 || (length >= min && length <= max)) return [];
  return [
    { rule, file: page.file, message: `${label} is ${length} characters, expected ${min} to ${max}: ${text.trim()}` },
  ];
}

export function checkHead(page: BuiltPage, lengths: Lengths): Violation[] {
  if (page.status === 'redirect') return [];
  const { titles, descriptions, robots } = page.head;
  const out = [
    ...exactlyOne(page, 'title', 'title', titles),
    ...exactlyOne(page, 'description', 'meta description', descriptions),
  ];
  if (robots.length > 1)
    out.push({ rule: 'robots-meta', file: page.file, message: `${robots.length} robots metas: ${robots.join(' | ')}` });
  if (robots.length === 0) out.push({ rule: 'robots-meta-missing', file: page.file, message: 'no robots meta' });
  if (page.status !== 'indexable') return out;
  return [
    ...out,
    ...withinRange(page, 'title-length', 'title', titles, lengths.titleLength),
    ...withinRange(page, 'description-length', 'description', descriptions, lengths.descriptionLength),
  ];
}
