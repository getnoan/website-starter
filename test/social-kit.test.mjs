// The social kit: every example at every size, and what it refuses.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { render } from '../social-kit/render.mjs';
import { FORMATS, validate } from '../social-kit/templates.mjs';

const examples = fileURLToPath(new URL('../social-kit/examples/', import.meta.url));

test('every example renders at the exact size of every format', async () => {
  const names = readdirSync(examples).filter((name) => name.endsWith('.json'));
  assert.ok(names.length >= 5);
  for (const name of names) {
    const spec = JSON.parse(readFileSync(examples + name, 'utf8'));
    for (const [format, size] of Object.entries(FORMATS)) {
      const meta = await sharp(await render({ ...spec, format })).metadata();
      assert.deepEqual([meta.width, meta.height], [size.width, size.height], `${name} as ${format}`);
    }
  }
});

test('a spec that would not fit or names something unknown is refused, with every problem listed', async () => {
  const problems = validate({
    template: 'statement',
    format: 'banner',
    theme: 'neon',
    data: { headline: 'x'.repeat(71), photo: 'no-such-photo', footer: 'extra' },
  });
  for (const named of [/format must be/, /theme must be/, /71 characters; the limit is 70/, /data\.photo must be a photo/, /data\.footer is not a field/]) {
    assert.ok(problems.some((problem) => named.test(problem)), `no problem matched ${named}`);
  }
  assert.deepEqual(validate({ template: 'poster', format: 'square', data: {} }).length, 1);
  assert.deepEqual(validate({ template: 'list', format: 'square', data: { title: 'Three things', items: ['One', 'Two'] } }), ['data.items must be a list of 3 to 5 points']);
  assert.deepEqual(validate({ template: 'stat', format: 'square', data: { value: '64', label: 'Inquiries answered in a day' } }), []);
  await assert.rejects(render({ template: 'stat', format: 'square', data: { value: '64' } }), /data\.label is required/);
});
