import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { type Level, RULE_IDS, RULES, type RuleId } from './rule-catalogue.ts';

export interface LengthRange {
  min: number;
  max: number;
}

export interface Config {
  /** Public URL prefix of the build, without a trailing slash. */
  site: string;
  dist: string;
  trailingSlash: boolean;
  cleanUrls: boolean;
  sitemap?: string;
  ignore: string[];
  externalOrigins: string[];
  robotsUserAgents: string[];
  titleLength: LengthRange;
  descriptionLength: LengthRange;
  articles: string[];
  rules: Record<RuleId, Level>;
}

export class ConfigError extends Error {}

export const DEFAULT_CONFIG_FILE = 'sitemap-parity.config.json';

const LEVELS: Level[] = ['error', 'warn', 'off'];

const defaultLevels = () => Object.fromEntries(RULE_IDS.map((id) => [id, RULES[id].level])) as Record<RuleId, Level>;

const DEFAULTS: Omit<Config, 'site' | 'rules'> = {
  dist: 'dist',
  trailingSlash: true,
  cleanUrls: true,
  ignore: ['404.html'],
  externalOrigins: [],
  robotsUserAgents: ['*', 'googlebot'],
  titleLength: { min: 10, max: 60 },
  descriptionLength: { min: 50, max: 160 },
  articles: ['**'],
};

type Check = (value: unknown) => boolean;

const isString: Check = (value) => typeof value === 'string' && value !== '';
const isBoolean: Check = (value) => typeof value === 'boolean';
const isStringList: Check = (value) => Array.isArray(value) && value.every(isString);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isLengthRange: Check = (value) =>
  isRecord(value) &&
  Number.isInteger(value.min) &&
  Number.isInteger(value.max) &&
  Number(value.min) <= Number(value.max);

const SHAPE: Record<string, [Check, string]> = {
  site: [isString, 'a URL'],
  dist: [isString, 'a path'],
  trailingSlash: [isBoolean, 'true or false'],
  cleanUrls: [isBoolean, 'true or false'],
  sitemap: [isString, 'a path relative to the build folder'],
  ignore: [isStringList, 'a list of path patterns'],
  externalOrigins: [isStringList, 'a list of origins'],
  robotsUserAgents: [isStringList, 'a list of user agents'],
  titleLength: [isLengthRange, '{ "min": n, "max": n }'],
  descriptionLength: [isLengthRange, '{ "min": n, "max": n }'],
  articles: [isStringList, 'a list of path patterns'],
  rules: [isRecord, 'an object of rule levels'],
};

function ruleLevels(overrides: Record<string, unknown>): Record<RuleId, Level> {
  const levels = defaultLevels();
  for (const [id, level] of Object.entries(overrides)) {
    if (!(id in RULES)) throw new ConfigError(`unknown rule "${id}" (see --list-rules)`);
    if (!LEVELS.includes(level as Level)) throw new ConfigError(`rule "${id}" must be one of ${LEVELS.join(', ')}`);
    levels[id as RuleId] = level as Level;
  }
  return levels;
}

function siteUrl(site: unknown): string {
  if (!isString(site))
    throw new ConfigError('no site URL: pass --site https://example.com or set "site" in the config');
  if (!URL.canParse(site as string) || !/^https?:$/.test(new URL(site as string).protocol)) {
    throw new ConfigError(`site "${site}" is not an absolute http(s) URL`);
  }
  const { origin, pathname } = new URL(site as string);
  return origin + pathname.replace(/\/+$/, '');
}

function origins(values: string[]): string[] {
  return values.map((value) => {
    if (!URL.canParse(value)) throw new ConfigError(`externalOrigins: "${value}" is not a URL`);
    return new URL(value).origin;
  });
}

/** Merges the file's settings over the defaults; `flags` are the command-line values, which win. */
export function resolveConfig(file: Record<string, unknown>, flags: { site?: string; dist?: string } = {}): Config {
  for (const [key, value] of Object.entries(file)) {
    const shape = SHAPE[key];
    if (!shape) throw new ConfigError(`unknown config key "${key}"`);
    const [accepts, expected] = shape;
    if (!accepts(value)) throw new ConfigError(`"${key}" must be ${expected}`);
  }
  const merged = { ...DEFAULTS, ...(file as Partial<Config>) };
  return {
    ...merged,
    site: siteUrl(flags.site ?? file.site),
    dist: flags.dist ?? merged.dist,
    externalOrigins: origins(merged.externalOrigins),
    robotsUserAgents: merged.robotsUserAgents.map((agent) => agent.toLowerCase()),
    rules: ruleLevels((file.rules as Record<string, unknown> | undefined) ?? {}),
  };
}

/** Reads `path`, or the default config file of `cwd` when it exists. Its `dist` is relative to the file. */
export function readConfigFile(path: string | undefined, cwd: string): Record<string, unknown> {
  const file = resolve(cwd, path ?? DEFAULT_CONFIG_FILE);
  if (!existsSync(file)) {
    if (path) throw new ConfigError(`config file ${path} does not exist`);
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new ConfigError(`${file} is not valid JSON: ${(error as Error).message}`);
  }
  if (!isRecord(parsed)) throw new ConfigError(`${file} must contain a JSON object`);
  if (typeof parsed.dist !== 'string') return parsed;
  return { ...parsed, dist: relative(cwd, resolve(dirname(file), parsed.dist)) || '.' };
}
