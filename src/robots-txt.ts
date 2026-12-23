interface PathRule {
  allow: boolean;
  pattern: string;
}

interface Group {
  agents: string[];
  rules: PathRule[];
}

export interface RobotsTxt {
  sitemaps: string[];
  groups: Group[];
}

export function parseRobotsTxt(text: string): RobotsTxt {
  const robots: RobotsTxt = { sitemaps: [], groups: [] };
  let group: Group | undefined;
  let lastWasAgent = false;

  for (const line of text.split(/\r?\n/)) {
    const [, field = '', value = ''] = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(line.replace(/#.*/, '')) ?? [];
    const key = field.toLowerCase();
    if (key === 'sitemap') robots.sitemaps.push(value);
    if (key === 'user-agent') {
      if (!group || !lastWasAgent) {
        group = { agents: [], rules: [] };
        robots.groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    }
    if ((key === 'allow' || key === 'disallow') && group && value) {
      group.rules.push({ allow: key === 'allow', pattern: value });
    }
    if (key) lastWasAgent = key === 'user-agent';
  }
  return robots;
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const source = (anchored ? pattern.slice(0, -1) : pattern)
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${source}${anchored ? '$' : ''}`).test(path);
}

/**
 * The rule that decides `path` for `agent` under RFC 9309: the agent's own groups, else the `*` groups;
 * the longest matching pattern wins and Allow wins a tie. Returns the Disallow pattern, or undefined when allowed.
 */
export function disallowedBy(robots: RobotsTxt, agent: string, path: string): string | undefined {
  const groupsOf = (name: string) => robots.groups.filter((group) => group.agents.includes(name));
  const own = groupsOf(agent.toLowerCase());
  const rules = (own.length ? own : groupsOf('*')).flatMap((group) => group.rules);

  let decisive: PathRule | undefined;
  for (const rule of rules.filter((candidate) => matches(candidate.pattern, path))) {
    const longer = !decisive || rule.pattern.length > decisive.pattern.length;
    const tieForAllow = decisive && rule.pattern.length === decisive.pattern.length && rule.allow;
    if (longer || tieForAllow) decisive = rule;
  }
  return decisive && !decisive.allow ? decisive.pattern : undefined;
}
