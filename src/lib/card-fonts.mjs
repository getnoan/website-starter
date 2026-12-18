// The fonts Satori draws sharing cards and social posts with. Satori needs the
// static .woff files from @fontsource/<font>, not the variable .woff2 the pages load.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const file = (pkg, name) => readFileSync(join(process.cwd(), 'node_modules/@fontsource', pkg, 'files', name));

let fonts;
export const loadFonts = () =>
  (fonts ??= [
    { name: 'Inter', weight: 500, style: 'normal', data: file('inter', 'inter-latin-500-normal.woff') },
    { name: 'Inter', weight: 600, style: 'normal', data: file('inter', 'inter-latin-600-normal.woff') },
  ]);
