#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { check, type Report } from './check.ts';
import { ConfigError, DEFAULT_CONFIG_FILE, readConfigFile, resolveConfig } from './config.ts';
import { githubReport } from './report/github.ts';
import { textReport } from './report/text.ts';
import { RULE_IDS, RULES } from './rule-catalogue.ts';

const USAGE = `Usage: sitemap-parity [dist] --site <url> [options]

Checks a built static site: fails when the HTML pages, the sitemap,
robots.txt and hreflang disagree.

Arguments
  dist                 build folder to check (default: "dist", or the config's "dist")

Options
  --site <url>         public URL the build is served from, e.g. https://example.com
  --config <file>      JSON config (default: ${DEFAULT_CONFIG_FILE} when present)
  --format <name>      text (default), json or github (annotations for GitHub Actions)
  --list-rules         print every rule with its default level
  -v, --version        print the version
  -h, --help           print this help

Exit codes
  0  no error-level finding
  1  at least one error-level finding
  2  bad usage, bad config or missing build folder`;

const REPORTERS: Record<string, (report: Report) => string> = {
  text: textReport,
  json: (report) => JSON.stringify(report, null, 2),
  github: githubReport,
};

function ruleList(): string {
  const width = Math.max(...RULE_IDS.map((id) => id.length));
  return RULE_IDS.map((id) => `${id.padEnd(width)}  ${RULES[id].level.padEnd(5)}  ${RULES[id].summary}`).join('\n');
}

function run(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      site: { type: 'string' },
      config: { type: 'string' },
      format: { type: 'string', default: 'text' },
      'list-rules': { type: 'boolean' },
      version: { type: 'boolean', short: 'v' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return print(USAGE);
  if (values.version) {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };
    return print(manifest.version);
  }
  if (values['list-rules']) return print(ruleList());

  const reporter = REPORTERS[values.format];
  if (!reporter) throw new ConfigError(`unknown format "${values.format}" (text, json or github)`);
  if (positionals.length > 1) throw new ConfigError('expected one build folder');

  const config = resolveConfig(readConfigFile(values.config, process.cwd()), {
    site: values.site,
    dist: positionals[0],
  });
  const report = check(config);
  console.log(reporter(report));
  return report.errors ? 1 : 0;
}

function print(text: string): number {
  console.log(text);
  return 0;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error) {
  const usageError =
    error instanceof ConfigError || (error as NodeJS.ErrnoException).code?.startsWith('ERR_PARSE_ARGS');
  if (!usageError) throw error;
  console.error(`sitemap-parity: ${(error as Error).message}\n\nRun sitemap-parity --help for usage.`);
  process.exitCode = 2;
}
