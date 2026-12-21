# [BRAND] website

A static Astro site on Netlify that reads its changing content from a NOAN workspace and writes every inquiry back into it.

## What comes from where

| On the site | Comes from | To change it |
|---|---|---|
| Hero, section copy, page layouts | `src/pages/` and `src/components/`, written by hand from the facts | Edit the page, open a pull request |
| FAQ, privacy policy, legal name, testimonials | One NOAN fact each, found by the subtype named in `src/site.config.mjs` | Edit the fact in NOAN, then rebuild |
| Blog | Published NOAN assets that carry the blog tag | Publish a tagged asset in NOAN, then rebuild. Unpublishing it takes it off at the next build |
| Chat | The Website chat agent's widget, when `chatWidget.src` is set | Set up in its own service |
| Contact and question forms | Write a Backlog task and a tagged contact into NOAN | Form kinds live in `src/site.config.mjs` |
| Sharing cards | Drawn at build time by `src/lib/og.mjs` | Edit `CARDS` there |
| Social posts | `social-kit/`, see its README | Write a spec, render it |

## Run it

Needs Node 22.23.4 or newer.

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

The site builds with no keys at all: fact-backed pages show their fallback and the blog is empty. To read the workspace locally, copy `.env.example` to `.env` and fill it in. `.env` is never committed.

To try the forms locally, serve the built site through Netlify's runtime:

```bash
npx --yes netlify-cli serve --offline
```

## Keys

| Variable | Where | What it is |
|---|---|---|
| `NOAN_AGENT_API_KEY` | Netlify and local `.env` | A key made for this site, scoped to the stacks the site may read. Never an owner key. |

Netlify reads these when it deploys. After changing one, trigger a new deploy.

## Going live

Every page is noindexed and `robots.txt` disallows crawling until `launched` is `true` in `src/site.config.mjs`. `npm run build` lists every `[BRACKETED PLACEHOLDER]` still on a page: that list must be empty first. Once `launched` is `true`, a placeholder left on a page, a missing key or a NOAN read that fails stops the build, so a rebuild never publishes a page emptied by a failed read.

Every page is sent the security headers in `src/lib/headers.mjs`, written to `dist/_headers` after the build. A script, font or API from another origin (analytics, say) is blocked until its origin is added there.

## Rebuilding when NOAN changes

Pages are built, not fetched per visit. Create a build hook in Netlify (Site configuration, Build and deploy, Build hooks) and call it after editing a fact or publishing a post, or let a scheduled job call it once a day.
