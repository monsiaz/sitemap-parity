import type { Finding, Report } from '../check.ts';

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

function ruleBlock(rule: string, findings: Finding[]): string {
  const [first] = findings;
  const lines = findings.map(({ file, message }) => `  ${file}: ${message}`);
  return [`${first?.level === 'warn' ? 'warn ' : 'error'} ${rule} (${findings.length})`, ...lines].join('\n');
}

export function textReport(report: Report): string {
  const sitemaps = report.sitemapFiles.length ? report.sitemapFiles.join(', ') : 'no sitemap';
  const header = [
    `${report.dist} checked against ${report.site}`,
    `${plural(report.pages, 'page')}, ${report.indexablePages} indexable, ${plural(report.sitemapUrls, 'sitemap URL')} in ${sitemaps}`,
  ];
  const rules = [...new Set(report.findings.map(({ rule }) => rule))];
  const blocks = rules.map((rule) =>
    ruleBlock(
      rule,
      report.findings.filter((finding) => finding.rule === rule),
    ),
  );
  const verdict = `${report.errors ? 'failed' : 'passed'}: ${plural(report.errors, 'error')}, ${plural(report.warnings, 'warning')}`;
  return [header.join('\n'), ...blocks, verdict].join('\n\n');
}
