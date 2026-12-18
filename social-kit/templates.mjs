// The social templates. Each one takes a spec's data and returns the layout
// Satori draws. Sizes are written for a 1080 wide post and scaled per format.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SITE } from '../src/site.config.mjs';

export { loadFonts } from '../src/lib/card-fonts.mjs';

const here = dirname(fileURLToPath(import.meta.url));

export const TOKENS = JSON.parse(readFileSync(join(here, 'tokens.json'), 'utf8'));
export const PHOTOS = JSON.parse(readFileSync(join(here, 'photos.json'), 'utf8'));
export const FORMATS = TOKENS.formats;
export const THEMES = TOKENS.themes;

// Satori cannot crop, so each photo is cut to its box first, around the subject named in photos.json.
async function photo(name, width, height) {
  const entry = PHOTOS[name];
  const data = await sharp(join(here, 'photos', entry.file))
    .resize(Math.round(width), Math.round(height), { fit: 'cover', position: entry.position ?? 'center' })
    .jpeg({ quality: 88 })
    .toBuffer();
  return `data:image/jpeg;base64,${data.toString('base64')}`;
}

// Satori wants every box with more than one child to say it is a flex box.
const box = (style, ...children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: children.flat().filter(Boolean) } });
const img = (src, style) => ({ type: 'img', props: { src, style } });

const pick = (length, steps) => steps.find(([max]) => length <= max)?.[1] ?? steps[steps.length - 1][1];

function headline(c, text, accent, steps = [[28, 132], [48, 108], [70, 88]]) {
  const size = pick(`${text} ${accent ?? ''}`.length, steps) * c.s;
  return box(
    { flexDirection: 'column', fontSize: size, lineHeight: 1.0, fontWeight: 500, letterSpacing: -size * 0.05, color: c.t.ink },
    box({}, text),
    accent ? box({ color: c.t.accent }, accent) : null,
  );
}

const label = (c, text, color = c.t.muted) =>
  text ? box({ fontSize: 22 * c.s, fontWeight: 500, letterSpacing: 2 * c.s, color }, text.toUpperCase()) : null;

const footer = (c, page) =>
  box(
    { justifyContent: 'space-between', alignItems: 'flex-end', color: c.t.ink },
    box({ fontSize: 34 * c.s, fontWeight: 600, letterSpacing: -1 * c.s }, SITE.name),
    box({ fontSize: 22 * c.s, fontWeight: 500, letterSpacing: 1 * c.s, color: c.t.muted }, page || SITE.domain),
  );

// The frame every template sits in: label on top, the template's body, then the brand name.
function frame(c, { eyebrow, page, background }, ...body) {
  return box(
    { width: c.W, height: c.H, position: 'relative', backgroundColor: c.t.bg, fontFamily: 'Inter', color: c.t.ink },
    background,
    box(
      { position: 'absolute', left: c.pad, right: c.pad, top: c.pad + c.safe.top, bottom: c.pad + c.safe.bottom, flexDirection: 'column', justifyContent: 'space-between' },
      box({ minHeight: 26 * c.s }, label(c, eyebrow)),
      ...body,
      footer(c, page),
    ),
  );
}

async function photoBackground(c, name) {
  return [
    img(await photo(name, c.W, c.H), { position: 'absolute', left: 0, top: 0, width: c.W, height: c.H }),
    box({ position: 'absolute', left: 0, top: 0, width: c.W, height: c.H, backgroundImage: 'linear-gradient(to bottom, rgba(17, 18, 16, 0.6) 0%, rgba(17, 18, 16, 0.12) 32%, rgba(17, 18, 16, 0.9) 100%)' }),
  ];
}

export const TEMPLATES = {
  /** One line that carries the post. With a photo it sits over the image. */
  statement: {
    fields: { headline: 70, accent: 30, eyebrow: 44, photo: 'photo?' },
    required: ['headline'],
    async render(c, d) {
      const background = d.photo ? await photoBackground(c, d.photo) : null;
      return frame(c, { eyebrow: d.eyebrow, page: d.page, background }, box({ flex: 1 }), box({ marginBottom: 56 * c.s }, headline(c, d.headline, d.accent)));
    },
  },

  /** One number and what it counts. */
  stat: {
    fields: { value: 8, label: 90, source: 70, eyebrow: 44 },
    required: ['value', 'label'],
    async render(c, d) {
      const size = pick(d.value.length, [[3, 400], [5, 300], [8, 210]]) * c.s;
      return frame(
        c,
        { eyebrow: d.eyebrow, page: d.page },
        box(
          { flexDirection: 'column', gap: 28 * c.s },
          box({ fontSize: size, fontWeight: 500, lineHeight: 0.86, letterSpacing: -size * 0.07 }, d.value),
          box({ fontSize: 46 * c.s, fontWeight: 500, lineHeight: 1.12, letterSpacing: -1.4 * c.s, maxWidth: c.W * 0.78 }, d.label),
          d.source ? box({ marginTop: 8 * c.s }, label(c, d.source)) : null,
        ),
      );
    },
  },

  /** Someone's own words, with their name. */
  quote: {
    fields: { quote: 220, name: 50, role: 70, eyebrow: 44 },
    required: ['quote', 'name'],
    async render(c, d) {
      const size = pick(d.quote.length, [[80, 84], [150, 66], [220, 54]]) * c.s;
      return frame(
        c,
        { eyebrow: d.eyebrow, page: d.page },
        box(
          { flexDirection: 'column', gap: 40 * c.s },
          box({ fontSize: size, fontWeight: 500, lineHeight: 1.1, letterSpacing: -size * 0.035 }, `“${d.quote}”`),
          box(
            { flexDirection: 'column', gap: 10 * c.s, borderTop: `${Math.max(1, 2 * c.s)}px solid ${c.t.line}`, paddingTop: 24 * c.s },
            box({ fontSize: 34 * c.s, fontWeight: 500, letterSpacing: -0.8 * c.s }, d.name),
            label(c, d.role),
          ),
        ),
      );
    },
  },

  /** A photo with a caption under it. Wide posts put the photo beside the text. */
  photo: {
    fields: { photo: 'photo', caption: 140, eyebrow: 44 },
    required: ['photo', 'caption'],
    async render(c, d) {
      const radius = 28 * c.s;
      const caption = box({ fontSize: 48 * c.s, fontWeight: 500, lineHeight: 1.1, letterSpacing: -1.6 * c.s }, d.caption);
      if (c.W > c.H) {
        const w = c.W * 0.44;
        const h = c.H - c.pad * 2;
        return box(
          { width: c.W, height: c.H, position: 'relative', backgroundColor: c.t.bg, fontFamily: 'Inter', color: c.t.ink },
          box(
            { position: 'absolute', left: c.pad, right: c.pad, top: c.pad, bottom: c.pad, gap: c.pad },
            img(await photo(d.photo, w, h), { width: w, height: h, borderRadius: radius }),
            box({ flex: 1, flexDirection: 'column', justifyContent: 'space-between' }, box({ minHeight: 26 * c.s }, label(c, d.eyebrow)), caption, footer(c, d.page)),
          ),
        );
      }
      const w = c.W - c.pad * 2;
      const h = (c.H - c.safe.top - c.safe.bottom) * 0.54;
      return box(
        { width: c.W, height: c.H, position: 'relative', backgroundColor: c.t.bg, fontFamily: 'Inter', color: c.t.ink },
        box(
          { position: 'absolute', left: c.pad, right: c.pad, top: c.pad + c.safe.top, bottom: c.pad + c.safe.bottom, flexDirection: 'column', justifyContent: 'space-between' },
          box({ flexDirection: 'column', gap: 36 * c.s }, img(await photo(d.photo, w, h), { width: w, height: h, borderRadius: radius }), label(c, d.eyebrow), caption),
          footer(c, d.page),
        ),
      );
    },
  },

  /** Three to five short points under a title. */
  list: {
    fields: { title: 48, accent: 30, items: 'items', eyebrow: 44 },
    required: ['title', 'items'],
    async render(c, d) {
      const rule = `${Math.max(1, 2 * c.s)}px solid ${c.t.line}`;
      return frame(
        c,
        { eyebrow: d.eyebrow, page: d.page },
        box(
          { flexDirection: 'column', gap: 44 * c.s },
          headline(c, d.title, d.accent, [[24, 96], [48, 76], [78, 64]]),
          box(
            { flexDirection: 'column', borderBottom: rule },
            d.items.map((item, i) =>
              box(
                { alignItems: 'baseline', gap: 28 * c.s, borderTop: rule, paddingTop: 22 * c.s, paddingBottom: 22 * c.s },
                box({ fontSize: 22 * c.s, fontWeight: 500, color: c.t.muted, width: 44 * c.s }, String(i + 1).padStart(2, '0')),
                box({ flex: 1, fontSize: 38 * c.s, fontWeight: 500, lineHeight: 1.14, letterSpacing: -1 * c.s }, item),
              ),
            ),
          ),
        ),
      );
    },
  },

  /** The closing card: what to do next. */
  cta: {
    fields: { headline: 60, accent: 30, button: 32, eyebrow: 44, photo: 'photo?' },
    required: ['headline', 'button'],
    async render(c, d) {
      const background = d.photo ? await photoBackground(c, d.photo) : null;
      return frame(
        c,
        { eyebrow: d.eyebrow, page: d.page, background },
        box({ flex: 1 }),
        box(
          { flexDirection: 'column', alignItems: 'flex-start', gap: 44 * c.s, marginBottom: 56 * c.s },
          headline(c, d.headline, d.accent),
          box({ backgroundColor: c.t.ink, color: c.t.bg, fontSize: 34 * c.s, fontWeight: 500, letterSpacing: -0.6 * c.s, borderRadius: 999, paddingLeft: 40 * c.s, paddingRight: 40 * c.s, paddingTop: 22 * c.s, paddingBottom: 24 * c.s }, d.button),
        ),
      );
    },
  },
};

/** Every problem with a spec, as plain sentences. An empty list means it can be rendered. */
export function validate(spec) {
  const errors = [];
  const template = TEMPLATES[spec?.template];
  if (!template) return [`template must be one of: ${Object.keys(TEMPLATES).join(', ')}`];
  if (!FORMATS[spec.format]) errors.push(`format must be one of: ${Object.keys(FORMATS).join(', ')}`);
  const data = spec.data ?? {};
  const usesPhoto = Boolean(data.photo) && spec.template !== 'photo';
  const theme = spec.theme ?? (usesPhoto ? 'photo' : 'light');
  if (!THEMES[theme]) errors.push(`theme must be one of: ${Object.keys(THEMES).join(', ')}`);
  if (usesPhoto && theme !== 'photo') errors.push('a statement or cta with a photo uses the photo theme: leave theme out');
  if (!usesPhoto && theme === 'photo') errors.push('the photo theme needs data.photo');
  for (const name of template.required) if (data[name] === undefined || data[name] === '') errors.push(`data.${name} is required`);
  for (const [name, value] of Object.entries(data)) {
    const rule = name === 'page' ? 9 : template.fields[name];
    if (rule === undefined) errors.push(`data.${name} is not a field of the ${spec.template} template`);
    else if (rule === 'photo' || rule === 'photo?') {
      if (!PHOTOS[value]) errors.push(`data.${name} must be a photo from photos.json${Object.keys(PHOTOS).length ? `: ${Object.keys(PHOTOS).join(', ')}` : ', which has none yet'}`);
    } else if (rule === 'items') {
      if (!Array.isArray(value) || value.length < 3 || value.length > 5) errors.push('data.items must be a list of 3 to 5 points');
      else value.forEach((item, i) => { if (typeof item !== 'string' || !item.trim() || item.length > 64) errors.push(`data.items[${i}] must be text of 64 characters or fewer`); });
    } else if (typeof value !== 'string' || !value.trim()) errors.push(`data.${name} must be text`);
    else if (value.length > rule) errors.push(`data.${name} is ${value.length} characters; the limit is ${rule}`);
  }
  return errors;
}

/** The layout for a valid spec, with its pixel size. */
export async function layout(spec) {
  const format = FORMATS[spec.format];
  const data = spec.data ?? {};
  const theme = spec.theme ?? (data.photo && spec.template !== 'photo' ? 'photo' : 'light');
  const c = { W: format.width, H: format.height, s: format.scale, pad: 72 * format.scale, safe: { top: format.safeTop ?? 0, bottom: format.safeBottom ?? 0 }, t: THEMES[theme] };
  return { width: c.W, height: c.H, tree: await TEMPLATES[spec.template].render(c, data) };
}
