#!/usr/bin/env node
// Renders a social post from a spec. Run it from the repo root.
//   node social-kit/render.mjs --spec social-kit/examples/stat.json
//   node social-kit/render.mjs --spec post.json --format all --out social-kit/out
// A spec is { template, format, theme?, data }. See README.md.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import satori from 'satori';
import sharp from 'sharp';
import { FORMATS, layout, loadFonts, validate } from './templates.mjs';

/** Posts with a photo are saved as JPEG, flat ones as PNG. */
export const extension = (spec) => (spec.data?.photo ? 'jpg' : 'png');

/** A spec as an image buffer. Throws with every problem listed if the spec is not valid. */
export async function render(spec) {
  const errors = validate(spec);
  if (errors.length) throw new Error(`Spec not valid:\n- ${errors.join('\n- ')}`);
  const { width, height, tree } = await layout(spec);
  const svg = await satori(tree, { width, height, fonts: loadFonts() });
  const image = sharp(Buffer.from(svg));
  return extension(spec) === 'jpg' ? image.jpeg({ quality: 90, mozjpeg: true }).toBuffer() : image.png().toBuffer();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: args } = parseArgs({ options: { spec: { type: 'string' }, format: { type: 'string' }, out: { type: 'string' } } });
  if (!args.spec) {
    console.error('Usage: node social-kit/render.mjs --spec <file.json> [--format square|portrait|story|landscape|all] [--out <folder>]');
    process.exit(1);
  }
  const spec = JSON.parse(readFileSync(args.spec, 'utf8'));
  const outDir = args.out || join(dirname(fileURLToPath(import.meta.url)), 'out');
  const formats = args.format === 'all' ? Object.keys(FORMATS) : [args.format || spec.format];
  mkdirSync(outDir, { recursive: true });
  try {
    for (const format of formats) {
      const file = join(outDir, `${basename(args.spec, '.json')}-${format}.${extension(spec)}`);
      writeFileSync(file, await render({ ...spec, format }));
      console.log(file);
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
