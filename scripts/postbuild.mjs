// After every build: writes sitemap.xml, robots.txt and the security headers, and
// lists any [BRACKETED PLACEHOLDER] still on a page. A launched site with one fails.

import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { securityHeaders } from '../src/lib/headers.mjs';
import { SITE } from '../src/site.config.mjs';

const dist = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');

const pages = [];
const walk = (dir, route = '') => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, `${route}/${name}`);
    else if (name === 'index.html') pages.push({ route: route || '/', path });
  }
};
walk(dist);

const urls = pages.map((p) => p.route).filter((route) => route !== '/404').sort();
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE.canonicalOrigin}${u}</loc></url>`).join('\n')}\n</urlset>\n`,
);
writeFileSync(
  join(dist, 'robots.txt'),
  SITE.launched ? `User-agent: *\nAllow: /\n\nSitemap: ${SITE.canonicalOrigin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n',
);
writeFileSync(join(dist, '_headers'), securityHeaders(SITE));
console.log(`postbuild: sitemap with ${urls.length} pages; robots ${SITE.launched ? 'allow' : 'disallow (not launched)'}.`);

const PLACEHOLDER = /\[[A-Z][A-Z0-9 ,.:;'’£$€%\/&-]{3,}\]/g;
const unescaped = (html) => html.replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&amp;/g, '&');
const left = [];
for (const page of pages) {
  const text = unescaped(readFileSync(page.path, 'utf8').replace(/<script\b[\s\S]*?<\/script\b[^>]*>|<style\b[\s\S]*?<\/style\b[^>]*>/gi, ' '));
  for (const match of text.matchAll(PLACEHOLDER)) left.push(`${page.route}  ${match[0]}`);
}
// The config also feeds the chat widget and the sharing cards, which are not pages.
for (const match of JSON.stringify(SITE).matchAll(PLACEHOLDER)) left.push(`src/site.config.mjs  ${match[0]}`);
const unique = [...new Set(left)];
if (unique.length) {
  console.warn(`postbuild: ${unique.length} placeholder${unique.length === 1 ? '' : 's'} still on the site${SITE.launched ? ', and the site is marked launched' : ''}:`);
  for (const line of unique) console.warn(`  ${line}`);
  if (SITE.launched) process.exitCode = 1;
}
