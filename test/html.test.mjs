// What reaches a page as HTML, and the headers every page is sent with.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonLd, renderMarkdown } from '../src/lib/html.mjs';
import { securityHeaders } from '../src/lib/headers.mjs';

test('markdown keeps its formatting and loses scripts, handlers and unsafe links', () => {
  const html = renderMarkdown('## Heading\n\n**Bold** and [a link](https://example.com).\n\n<script>alert(1)</script>\n\n<img src="x" onerror="alert(2)">\n\n[bad](javascript:alert(3))');
  assert.match(html, /<h2>Heading<\/h2>/);
  assert.match(html, /<strong>Bold<\/strong>/);
  assert.match(html, /<a href="https:\/\/example.com">a link<\/a>/);
  assert.doesNotMatch(html, /<script|onerror|javascript:/i);
});

test('structured data cannot close its script tag', () => {
  const out = jsonLd({ name: '</script><script>alert(1)</script>' });
  assert.ok(!out.includes('<'));
  assert.deepEqual(JSON.parse(out), { name: '</script><script>alert(1)</script>' });
});

test('every page is sent a policy that allows the chat widget only when one is set', () => {
  const plain = securityHeaders({ chatWidget: { src: '' } });
  assert.match(plain, /^\/\*\n/);
  assert.match(plain, /frame-ancestors 'none'/);
  assert.match(plain, /X-Content-Type-Options: nosniff/);
  assert.match(plain, /script-src 'self' 'unsafe-inline';/);
  const withChat = securityHeaders({ chatWidget: { src: 'https://chat.example.com/widget.js' } });
  assert.match(withChat, /script-src 'self' 'unsafe-inline' https:\/\/chat\.example\.com;/);
  assert.match(withChat, /connect-src 'self' https:\/\/chat\.example\.com;/);
});
