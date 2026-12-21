// How fact text becomes page content.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, fakeNoan } from './fake-noan.mjs';
import { SITE } from '../src/site.config.mjs';
import { getFact, oneLine, parseFaq, parseTestimonials, withoutSource } from '../src/lib/noan.mjs';

test('a FAQ fact reads the same in either of the two ways it is written', () => {
  const headings = '# FAQ\n\n## Booking\n\n### How do I book?\nEmail us.\n\n### Can I cancel?\nYes, up to a week before.\n\n## Empty section\n\n---\nSource: the team';
  const qa = '### Booking\n\n**Q: How do I book?**\nA: Email us.\n\n**Q: Can I cancel?**\nA: Yes, up to a week before.\n\n---\nSource: the team';
  const expected = [{ section: 'Booking', items: [{ q: 'How do I book?', a: 'Email us.' }, { q: 'Can I cancel?', a: 'Yes, up to a week before.' }] }];
  assert.deepEqual(parseFaq(headings), expected);
  assert.deepEqual(parseFaq(qa), expected);
  assert.deepEqual(parseFaq(headings.replace('\n\n---\nSource', '\n\nSource')), expected, 'a source note with no rule above it stays off the page');
  assert.deepEqual(parseFaq(qa.replace('\n\n---\nSource', '\n\nSource')), expected);
  assert.deepEqual(parseFaq(null), []);
});

test('a fact shown as one value gives its first plain line, or nothing when it is not a value', () => {
  assert.equal(oneLine('# Legal name\n\n**Acme Studio LLC**\n\nSource: registration'), 'Acme Studio LLC');
  assert.equal(oneLine('- Acme Studio LLC'), 'Acme Studio LLC');
  assert.equal(oneLine(`# Legal name\n\n${'A long paragraph about the company. '.repeat(8)}`), null);
  assert.equal(oneLine(null), null);
});

test('testimonials keep each person\'s name, role and words', () => {
  const fact = '# Testimonials\n\n### Dana Reyes\nRole: Head of Brand, Northwind\n\nThey changed how we plan.\n\nWe would hire them again.\n\n### No Words\nRole: Nobody\n\n---\nSource: emails, used with permission';
  assert.deepEqual(parseTestimonials(fact), [
    { name: 'Dana Reyes', role: 'Head of Brand, Northwind', paragraphs: ['They changed how we plan.', 'We would hire them again.'] },
  ]);
});

test('a fact rendered whole leaves off the source note it ends with, and keeps a rule inside it', () => {
  assert.equal(withoutSource('# Privacy policy\n\nWe keep your details.\n\n---\n\nYour rights.\n\n---\nSource: counsel, March 2026\nSources: the old policy'), '# Privacy policy\n\nWe keep your details.\n\n---\n\nYour rights.');
  assert.equal(withoutSource('Plain text.\n\nSource: the team'), 'Plain text.');
  assert.equal(withoutSource(null), '');
  assert.equal(withoutSource('Body.\n\n---'), 'Body.\n\n---', 'a closing rule with no source after it stays');
  const start = Date.now();
  withoutSource(`Body.\nsource:${'source:'.repeat(40)}\n!x`);
  assert.ok(Date.now() - start < 500, 'a long run of source lines is read in linear time');
});

test('a fact is read by its subtype from the one block that holds it, and two blocks holding it read as none', async () => {
  const approved = { createdAt: '2026-02-01T00:00:00Z', approvedAt: '2026-02-01T00:00:00Z' };
  const noan = await fakeNoan({
    blocks: [{ id: 'b1' }, { id: 'b2' }, { id: 'b3' }, { id: 'b4', subtype: 'Policy/privacy' }],
    facts: [
      { ...approved, blockId: 'b1', subtype: 'Customer/quotes', content: 'QUOTES' },
      { ...approved, blockId: 'b2', subtype: 'Product/faqs', content: 'FAQ ONE' },
      { ...approved, blockId: 'b3', subtype: 'Product/faqs', content: 'FAQ TWO' },
      { ...approved, blockId: 'b4', subtype: null, content: 'PRIVACY' },
    ],
  });
  process.env.NOAN_API_URL = noan.url;
  process.env.NOAN_AGENT_API_KEY = KEY;
  try {
    assert.equal(await getFact('Customer/quotes'), 'QUOTES');
    assert.equal(await getFact('Policy/privacy'), 'PRIVACY', 'a block pinned to the subtype holds it when no fact carries it');
    assert.equal(await getFact('Product/faqs'), null, 'two blocks with the subtype show the placeholder, not a guess');
    assert.equal(await getFact('Organization/legal-entity'), null);
  } finally {
    await noan.close();
  }
});

test('a launched site fails its build when a fact cannot be read, and an unlaunched one builds with the placeholder', async () => {
  const saved = process.env.NOAN_AGENT_API_KEY;
  delete process.env.NOAN_AGENT_API_KEY;
  try {
    assert.equal(await getFact('Policy/terms'), null);
    SITE.launched = true;
    await assert.rejects(getFact('Organization/contact-and-hours'), /NOAN_AGENT_API_KEY not set/);
  } finally {
    SITE.launched = false;
    if (saved !== undefined) process.env.NOAN_AGENT_API_KEY = saved;
  }
});
