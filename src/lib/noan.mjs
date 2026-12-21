// Build-time reads from the NOAN API. Read-only: this module never writes.
// Before launch a failed read (no key, network, two blocks holding one subtype)
// returns empty data with a warning, so the site always builds. Once launched it
// fails the build, so a rebuild never publishes a page emptied by a failed read.

import { env } from './env.mjs';
import { SITE } from '../site.config.mjs';

const base = () => `${(env('NOAN_API_URL') || 'https://api.getnoan.com').replace(/\/$/, '')}/v1`;
const key = () => env('NOAN_AGENT_API_KEY');

function unavailable(message) {
  if (SITE.launched) throw new Error(`noan: ${message}`);
  console.warn(`noan: ${message}`);
}

async function get(path) {
  const res = await fetch(base() + path, { headers: { Authorization: `Bearer ${key()}` }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
  return res.json();
}

async function getAll(path) {
  const items = [];
  const sep = path.includes('?') ? '&' : '?';
  for (let page = 1; ; page += 1) {
    const res = await get(`${path}${sep}per_page=100&page=${page}`);
    items.push(...(res.items ?? []));
    if (!res.meta?.hasNext) return items;
  }
}

let workspace;
const readWorkspace = () => (workspace ??= Promise.all([getAll('/facts'), getAll('/blocks')]).then(([facts, blocks]) => ({ facts, blocks })));

const factCache = new Map();

/** The approved fact of the one block that holds a subtype, or null. */
export function getFact(subtype) {
  if (!subtype) return Promise.resolve(null);
  if (!factCache.has(subtype)) factCache.set(subtype, loadFact(subtype));
  return factCache.get(subtype);
}

async function loadFact(subtype) {
  if (!key()) {
    unavailable(`NOAN_AGENT_API_KEY not set; the ${subtype} fact is unavailable.`);
    return null;
  }
  let content = null;
  try {
    const { facts, blocks } = await readWorkspace();
    let ids = [...new Set(facts.filter((f) => f.subtype === subtype).map((f) => f.blockId))];
    if (!ids.length) ids = blocks.filter((b) => b.subtype === subtype).map((b) => b.id);
    if (ids.length > 1) {
      unavailable(`${ids.length} blocks hold a ${subtype} fact; the page shows its placeholder.`);
      return null;
    }
    if (!ids.length) {
      console.warn(`noan: no block holds a ${subtype} fact; the page shows its placeholder.`);
      return null;
    }
    const approved = (await getAll(`/facts?block_id=${encodeURIComponent(ids[0])}`)).filter((fact) => fact.approvedAt);
    const newest = approved.reduce((best, fact) => (!best || fact.createdAt > best.createdAt ? fact : best), null);
    content = newest?.content ?? null;
  } catch (err) {
    unavailable(`the ${subtype} fact could not be read (${err.message}).`);
  }
  return content;
}

/** A fact shown as a single value, such as a legal name: its first plain line.
 * Null when the fact is missing or that line is too long to be a value. */
export function oneLine(content, max = 120) {
  const line = (content ?? '')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#') && l !== '---' && !/^source:/i.test(l));
  if (!line) return null;
  const text = line.replace(/^[-*]\s+/, '').replace(/\*\*|__|`/g, '').trim();
  return text && text.length <= max ? text : null;
}

/** A fact's text without the source note it ends with. */
export function withoutSource(content) {
  const lines = (content ?? '').split('\n');
  const dropBlank = () => { while (lines.length && !lines.at(-1).trim()) lines.pop(); };
  dropBlank();
  let cut = false;
  while (lines.length && /^Sources?:/i.test(lines.at(-1).trim())) { lines.pop(); cut = true; }
  if (cut) {
    dropBlank();
    if (lines.at(-1)?.trim() === '---') lines.pop();
  }
  return lines.join('\n').trim();
}

/** Testimonials from their fact, as [{ name, role, paragraphs }]. Each person is a
 * "### Name" heading, an optional "Role:" line, then their words. */
export function parseTestimonials(content) {
  if (!content) return [];
  return content
    .split(/^### /m)
    .slice(1)
    .map((chunk) => {
      const [heading, ...rest] = chunk.split('\n');
      const lines = rest.join('\n').replace(/^Source:.*$/m, '').replace(/\n---[\s\S]*$/, '').trim();
      const role = lines.match(/^Role:\s*(.+)$/m)?.[1]?.trim() ?? '';
      const paragraphs = lines.replace(/^Role:.*$/m, '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      return { name: heading.trim(), role, paragraphs };
    })
    .filter((t) => t.name && t.paragraphs.length);
}

/** The FAQ fact as [{ section, items: [{ q, a }] }]. The fact is written in one of
 * two ways: "## Section" headings with a "### Question" heading above each answer,
 * or "### Section" headings with "**Q: ...**" lines followed by "A: ...". */
export function parseFaq(fact) {
  const content = withoutSource(fact);
  if (!content) return [];
  if (!/\*\*Q: /.test(content)) {
    return content
      .split(/^## /m)
      .slice(1)
      .map((chunk) => {
        const [heading, ...rest] = chunk.split('\n');
        const items = rest.join('\n').split(/^### /m).slice(1).map((block) => {
          const [q, ...a] = block.split('\n');
          return { q: q.trim(), a: a.join('\n').replace(/\n---[\s\S]*$/, '').trim() };
        }).filter((item) => item.q && item.a);
        return { section: heading.trim(), items };
      })
      .filter((s) => s.items.length);
  }
  return content
    .split(/^### /m)
    .map((chunk) => {
      const [heading, ...rest] = chunk.split('\n');
      const items = [];
      const re = /\*\*Q: (.+?)\*\*\\?\s*\nA: ([\s\S]+?)(?=\n\s*\n\*\*Q: |\n\s*\n---|$)/g;
      let m;
      while ((m = re.exec(rest.join('\n')))) items.push({ q: m[1].trim(), a: m[2].trim() });
      return { section: heading.trim(), items };
    })
    .filter((s) => s.items.length);
}

const slugify = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// A post may open with "slug:" and "date:" lines, then a blank line. They fix its address and order.
function splitHeader(text) {
  const header = text.match(/^((?:(?:slug|date):[^\n]*\n)+)\s*\n/i);
  if (!header) return { fields: {}, body: text };
  const fields = Object.fromEntries(header[1].trim().split('\n').map((line) => {
    const at = line.indexOf(':');
    return [line.slice(0, at).trim().toLowerCase(), line.slice(at + 1).trim()];
  }));
  return { fields, body: text.slice(header[0].length) };
}

let posts;

/** Blog posts: published NOAN assets carrying the blog tag, newest first. */
export function getPosts() {
  return (posts ??= loadPosts());
}

async function loadPosts() {
  const tagName = SITE.noan.blogTagName;
  if (!key()) {
    unavailable('NOAN_AGENT_API_KEY not set; the blog renders empty.');
    return [];
  }
  let found = [];
  try {
    const tags = (await get('/tags?per_page=100')).items ?? [];
    const tag = tags.find((t) => t.name?.toLowerCase() === tagName.toLowerCase());
    if (!tag) {
      console.warn(`noan: no "${tagName}" tag in the workspace yet; the blog renders empty.`);
      return [];
    }
    const items = await getAll(`/assets?status=published&tag_id=${encodeURIComponent(tag.id)}`);
    found = items
      // The tag and the publish state are checked again here, so a draft or an untagged asset never shows even if the API ignores a filter.
      .filter((a) => a.status === 'published' && a.publishedVersion && (a.tags ?? []).some((t) => t.id === tag.id))
      .map((a) => {
        const version = a.publishedVersion;
        const title = version.title ?? 'Untitled';
        const { fields, body } = splitHeader(version.text ?? '');
        return {
          id: a.originalId ?? a.id,
          slug: slugify(version.slug || fields.slug || title),
          title,
          summary: version.fields?.summary || version.description || '',
          content: body.trim(),
          date: (/^\d{4}-\d{2}-\d{2}/.test(fields.date ?? '') ? fields.date : version.publishedAt ?? a.createdAt ?? '').slice(0, 10),
        };
      })
      .filter((a) => a.slug && a.content)
      .sort((x, y) => y.date.localeCompare(x.date));
  } catch (err) {
    unavailable(`blog fetch failed (${err.message}); the blog renders empty.`);
  }
  return found;
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(SITE.dateLocale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
