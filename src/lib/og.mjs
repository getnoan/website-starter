// Social sharing cards, drawn at build time as 1200x630 JPEGs: one per main
// page and one per blog post. Satori lays the card out as an SVG with the type
// drawn as shapes, and sharp turns it into a JPEG.

import { join } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import { loadFonts } from './card-fonts.mjs';
import { SITE } from '../site.config.mjs';

export const CARD = { width: 1200, height: 630 };

// One card per page, keyed by the `og` prop the page passes to Base. `photo` is a
// file in public/images; a card without one sits on the brand ground.
export const CARDS = {
  default: { text: SITE.tagline },
  faq: { text: 'Questions, answered.' },
  blog: { text: 'Blog' },
  contact: { text: 'Get in touch' },
};

// These mirror --deep and --deep-ink in src/styles/tokens.css. The renderer cannot read CSS.
const GROUND = '#111210';
const INK = '#f7f6f2';

const photos = new Map();
async function loadPhoto(file) {
  if (!photos.has(file)) {
    const data = await sharp(join(process.cwd(), 'public/images', file)).resize(CARD.width, CARD.height, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer();
    photos.set(file, `data:image/jpeg;base64,${data.toString('base64')}`);
  }
  return photos.get(file);
}

// Satori wants every box with more than one child to say it is a flex box.
const box = (style, ...children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: children.flat().filter(Boolean) } });
const words = (text, style) => text.split(' ').map((word) => box(style, word));

/** A card as a JPEG buffer. A long headline is set smaller. */
export async function renderCard({ photo, text, label = SITE.domain }) {
  const size = text.length > 70 ? 56 : text.length > 44 ? 72 : 92;
  const card = box(
    { ...CARD, position: 'relative', backgroundColor: GROUND, fontFamily: 'Inter', color: INK },
    photo ? { type: 'img', props: { src: await loadPhoto(photo), style: { position: 'absolute', left: 0, top: 0, width: CARD.width, height: CARD.height } } } : null,
    photo ? box({ position: 'absolute', left: 0, top: 0, width: CARD.width, height: CARD.height, backgroundImage: 'linear-gradient(to bottom, rgba(17, 18, 16, 0.55) 0%, rgba(17, 18, 16, 0.15) 34%, rgba(17, 18, 16, 0.88) 100%)' }) : null,
    box(
      { position: 'absolute', left: 64, right: 64, top: 56, bottom: 56, flexDirection: 'column', justifyContent: 'space-between' },
      box({ fontSize: 34, fontWeight: 600, letterSpacing: -1 }, SITE.name),
      box(
        { flexDirection: 'column', gap: 28 },
        box({ flexWrap: 'wrap', columnGap: size * 0.22, fontSize: size, lineHeight: 1.02, maxWidth: 1040 }, words(text, { fontWeight: 500, letterSpacing: -size * 0.045 })),
        box({ fontSize: 20, fontWeight: 500, letterSpacing: 2, opacity: 0.8 }, label.toUpperCase()),
      ),
    ),
  );
  const svg = await satori(card, { ...CARD, fonts: loadFonts() });
  return sharp(Buffer.from(svg)).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
}
