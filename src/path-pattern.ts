const ESCAPED = /[.+?^${}()|[\]\\]/g;

/** `*` matches inside one path segment, `**` across segments. */
export function matchesPattern(pattern: string, path: string): boolean {
  const source = pattern
    .split('**')
    .map((part) => part.replace(ESCAPED, '\\$&').replaceAll('*', '[^/]*'))
    .join('.*');
  return new RegExp(`^${source}$`).test(path);
}

export const matchesAny = (patterns: string[], path: string): boolean =>
  patterns.some((pattern) => matchesPattern(pattern, path));
