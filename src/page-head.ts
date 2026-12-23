export interface Alternate {
  hreflang: string;
  href: string;
}

export interface PageHead {
  lang?: string;
  titles: string[];
  descriptions: string[];
  robots: string[];
  canonicals: string[];
  alternates: Alternate[];
  refreshTarget?: string;
  authors: string[];
  publishers: string[];
  jsonLd: string[];
}

type Attributes = Record<string, string>;

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
    if (body[0] !== '#') return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
    const code =
      body[1]?.toLowerCase() === 'x' ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

function attributesOf(tagBody: string): Attributes {
  const attributes: Attributes = {};
  const pattern = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const [, name = '', double, single, bare] of tagBody.matchAll(pattern)) {
    const key = name.toLowerCase();
    if (!(key in attributes)) attributes[key] = decodeEntities(double ?? single ?? bare ?? '').trim();
  }
  return attributes;
}

const QUOTE_AWARE_BODY = `((?:"[^"]*"|'[^']*'|[^'">])*)`;

const tagsNamed = (markup: string, name: string): Attributes[] =>
  [...markup.matchAll(new RegExp(`<${name}\\b${QUOTE_AWARE_BODY}>`, 'gi'))].map(([, body = '']) => attributesOf(body));

function headMarkup(html: string): string {
  const open = /<head\b[^>]*>/i.exec(html);
  const start = open ? open.index + open[0].length : 0;
  const end = html.slice(start).search(/<\/head\s*>|<body\b/i);
  return end === -1 ? html.slice(start) : html.slice(start, start + end);
}

const REFRESH_URL = /^\s*\d+\s*[;,]\s*url\s*=\s*["']?([^"']+)/i;

export function parseHead(source: string): PageHead {
  const html = source.replace(/<!--[\s\S]*?-->/g, '');
  const jsonLd = [...html.matchAll(new RegExp(`<script\\b${QUOTE_AWARE_BODY}>([\\s\\S]*?)</script\\s*>`, 'gi'))]
    .filter(([, body = '']) => attributesOf(body).type?.toLowerCase() === 'application/ld+json')
    .map(([, , json = '']) => json);

  const head = headMarkup(html).replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const metas = tagsNamed(head, 'meta');
  const links = tagsNamed(head, 'link');
  const hasRel = (link: Attributes, rel: string) => (link.rel ?? '').toLowerCase().split(/\s+/).includes(rel);
  const contentsOf = (name: string) =>
    metas.filter((meta) => meta.name?.toLowerCase() === name).map((meta) => meta.content ?? '');
  const refresh = metas.find((meta) => meta['http-equiv']?.toLowerCase() === 'refresh');

  return {
    lang: tagsNamed(html, 'html')[0]?.lang,
    titles: [...head.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/gi)].map(([, text = '']) =>
      decodeEntities(text).replace(/\s+/g, ' ').trim(),
    ),
    descriptions: contentsOf('description'),
    robots: contentsOf('robots'),
    canonicals: links.filter((link) => hasRel(link, 'canonical')).map((link) => link.href ?? ''),
    alternates: links
      .filter((link) => hasRel(link, 'alternate') && link.hreflang !== undefined)
      .map((link) => ({ hreflang: link.hreflang ?? '', href: link.href ?? '' })),
    refreshTarget: REFRESH_URL.exec(refresh?.content ?? '')?.[1]?.trim(),
    authors: contentsOf('author'),
    publishers: [
      ...contentsOf('publisher'),
      ...metas.filter((meta) => meta.property?.toLowerCase() === 'article:publisher').map((meta) => meta.content ?? ''),
    ],
    jsonLd,
  };
}
