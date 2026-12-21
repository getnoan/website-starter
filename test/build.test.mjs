// The whole site, built once against a local NOAN, then read as a visitor's browser would get it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { KEY, fakeNoan } from './fake-noan.mjs';
import { SITE } from '../src/site.config.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const { faq, legalName, privacy, testimonials } = SITE.noan.facts;
const fact = (blockId, subtype, content) => ({ blockId, subtype, content, createdAt: '2026-02-01T00:00:00Z', approvedAt: '2026-02-01T00:00:00Z' });
const version = (title, text) => ({ title, description: `About ${title}`, text, publishedAt: '2026-01-15T10:00:00Z' });
const asset = (id, tags, title, text) => ({ id, tags, status: 'published', createdAt: '2026-01-15T10:00:00Z', activeVersion: version(title, text), publishedVersion: version(title, text) });

const blogTag = { id: 'tag_blog', name: SITE.noan.blogTagName };
const noan = await fakeNoan({
  // The fake returns every asset whatever is asked for, so the site's own checks are what keep these off the page.
  ignoreAssetFilters: true,
  tags: [blogTag, { id: 'tag_internal', name: 'Internal' }],
  assets: [
    asset('a1', [blogTag], 'A First Post', 'slug: first-post\ndate: 2026-02-03\n\nPUBLISHED POST BODY\n\nA second paragraph.\n\n<script>window.pwned=2</script>'),
    asset('a2', [{ id: 'tag_internal', name: 'Internal' }], 'Board memo', 'INTERNAL ASSET TEXT'),
    asset('a3', [], 'Loose draft', 'UNTAGGED ASSET TEXT'),
    asset('a4', undefined, 'No tag list', 'NO TAG LIST ASSET TEXT'),
    { ...asset('a5', [blogTag], 'Tagged draft', 'DRAFT POST TEXT'), status: 'draft', publishedVersion: null },
    { ...asset('a6', [blogTag], 'Edited post', 'slug: edited-post\n\nLIVE VERSION TEXT'), activeVersion: version('Edited post', 'slug: edited-post\n\nUNPUBLISHED EDIT TEXT') },
  ],
  // Privacy is found through its pinned block; the others through the subtype on their fact.
  blocks: [{ id: 'b_faq' }, { id: 'b_legal' }, { id: 'b_privacy', subtype: privacy }, { id: 'b_quotes' }],
  facts: [
    fact('b_faq', faq, '## Booking\n\n### How do I book a call?\nFACT ANSWER TEXT\n\n### Is this safe?\nYes </script><script>window.pwned=1</script>'),
    fact('b_legal', legalName, '# Legal name\n\nTest Legal Name LLC'),
    fact('b_privacy', null, '# Privacy policy\n\nPRIVACY FACT TEXT'),
    { ...fact('b_privacy', null, 'UNAPPROVED DRAFT TEXT'), createdAt: '2026-03-01T00:00:00Z', approvedAt: null },
    fact('b_quotes', testimonials, '### Dana Reyes\nRole: Head of Brand\n\nTESTIMONIAL FACT TEXT'),
  ],
});

const out = mkdtempSync(join(tmpdir(), 'site-build-'));
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
await promisify(execFile)('npx', ['astro', 'build', '--outDir', out], {
  cwd: root,
  env: { ...process.env, NOAN_API_URL: noan.url, NOAN_AGENT_API_KEY: KEY },
  maxBuffer: 64 * 1024 * 1024,
});
await noan.close();

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else files.push(path);
  }
};
walk(out);
const page = (path) => readFileSync(join(out, path), 'utf8');
const text = files.filter((f) => /\.(html|js|css|json|xml|txt|map)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');

test('only published assets carrying the blog tag are on the blog, as published, each with its page and sharing card', () => {
  assert.match(page('blog/first-post/index.html'), /PUBLISHED POST BODY/);
  assert.match(page('blog/index.html'), /href="\/blog\/first-post"/);
  assert.ok(existsSync(join(out, 'og/blog/first-post.jpg')));
  assert.ok(statSync(join(out, 'og/default.jpg')).size > 5000);
  assert.ok(!text.includes('INTERNAL ASSET TEXT'));
  assert.ok(!text.includes('UNTAGGED ASSET TEXT'));
  assert.ok(!text.includes('NO TAG LIST ASSET TEXT'));
  assert.ok(!existsSync(join(out, 'blog/board-memo')));
  assert.ok(!text.includes('DRAFT POST TEXT'), 'a tagged draft stays off the site');
  assert.match(page('blog/edited-post/index.html'), /LIVE VERSION TEXT/);
  assert.ok(!text.includes('UNPUBLISHED EDIT TEXT'), 'an edit that is not published yet stays off the site');
});

test('text from NOAN never runs as a script on a page', () => {
  assert.ok(!/<script>window\.pwned/.test(text), 'a script in a fact or post reaches a page as text, never as a tag');
  assert.match(page('faq/index.html'), /Is this safe\?/);
});

test('the NOAN key is in no file a browser can fetch', () => {
  assert.ok(files.length > 10);
  for (const file of files) assert.ok(!readFileSync(file).includes(KEY), `${file} contains the key`);
});

test('pages ask search engines to stay away until the site is marked launched', () => {
  assert.equal(/<meta name="robots" content="noindex/.test(page('index.html')), !SITE.launched);
});

test('the FAQ page shows the questions in the FAQ fact', () => {
  assert.match(page('faq/index.html'), /How do I book a call\?/);
  assert.match(page('faq/index.html'), /FACT ANSWER TEXT/);
  assert.match(page('faq/index.html'), /"@type":"FAQPage"/);
});

test('the footer carries the legal name fact', () => {
  assert.match(page('index.html'), /Test Legal Name LLC/);
});

test('the privacy page is the privacy fact', () => {
  assert.match(page('privacy-policy/index.html'), /PRIVACY FACT TEXT/);
  assert.ok(!text.includes('UNAPPROVED DRAFT TEXT'), 'a newer fact that is not approved stays off the page');
});

test('testimonials come from their fact', () => {
  assert.match(text, /TESTIMONIAL FACT TEXT/);
});
