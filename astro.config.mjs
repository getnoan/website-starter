import { defineConfig } from 'astro/config';
import { SITE } from './src/site.config.mjs';

export default defineConfig({
  site: SITE.canonicalOrigin,
});
