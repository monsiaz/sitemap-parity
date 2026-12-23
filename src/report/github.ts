import { join } from 'node:path';
import type { Report } from '../check.ts';
import { textReport } from './text.ts';

const escapeData = (text: string) => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
const escapeProperty = (text: string) => escapeData(text).replaceAll(':', '%3A').replaceAll(',', '%2C');

/** Workflow commands that GitHub Actions turns into annotations, followed by the text report. */
export function githubReport(report: Report): string {
  const annotations = report.findings.map(({ level, rule, file, message }) => {
    const command = level === 'error' ? 'error' : 'warning';
    return `::${command} file=${escapeProperty(join(report.dist, file))},title=${escapeProperty(rule)}::${escapeData(message)}`;
  });
  return [...annotations, textReport(report)].join('\n');
}
