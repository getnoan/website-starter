# Working on this site

This is a brand website wired to the brand's NOAN workspace. Read `README.md` for how to run it. This file is the rules that are not visible from the file you happen to be editing.

## Where truth lives

- **NOAN facts are the source of truth.** Where a fact and the old website, a brochure or your own knowledge disagree, the fact wins. Say so; do not blend the two.
- **No fact, no claim.** A price, date, number, name, credential or promise goes on a page only when an approved fact states it. What is not known yet stays on the page or in the config as a `[BRACKETED PLACEHOLDER]` so the build lists it. Never fill a gap with something plausible.
- **A quote is a person's own words.** Testimonials render from their fact, unchanged. Never write, trim or tidy one in a page.
- **Changing content run from a fact is changed in NOAN**, not here: FAQ, privacy policy, legal name, testimonials, blog posts. Editing the page instead means the next build puts the old text back.
- **Hero and section copy are written by hand**, here, from the facts. A fact is a document written for people and agents to read, not a headline. Do not pipe one into a hero.

## The wiring

- `src/site.config.mjs` is the only place that names the facts the pages read (by subtype), the blog tag, the chat widget and the form kinds. Do not hard-code a subtype, a slug or a tag anywhere else.
- `src/lib/noan.mjs` reads at build time and never writes. A fact comes from the one block that holds its subtype; with none or several the page shows its placeholder. The blog reads only published assets, from their published version. Before launch every read fails soft: no key or a failed call means an empty result and a warning, and the site still builds. Once `launched` is true the same failures stop the build.
- `src/server/noan.mjs` writes, from the Netlify functions only. The task is written first, so the inquiry is kept even when a later write fails, then the contact, memo and link.
- The site has no chat of its own. A chat is the Website chat agent, loaded by its widget from `chatWidget.src`.
- Text from NOAN becomes HTML only through `src/lib/html.mjs`: `renderMarkdown` for a fact or post, `jsonLd` for structured data. Never `set:html` it raw.
- Form text is written into NOAN under a line saying a visitor typed it, so agents reading the task or memo treat it as data.
- Every tag a form kind names must already exist in the workspace. A missing tag is skipped without an error, so check after adding one.

## Keys and people's details

- Keys live in Netlify's environment variables and a local `.env` that is never committed. Never paste a key into a file, a commit, a pull request or a chat message.
- The site's NOAN key is one made for the site, scoped to what the site may read. Never put an owner key behind a public site.
- Read keys through `env()` in `src/lib/env.mjs` in build-time code, and `process.env` in functions. Reading `import.meta.env.SOME_KEY` directly can copy the value into built files.
- Never print contact records, inquiries or anyone's email or phone into a terminal, a log line, a test fixture or a chat. Counts are fine.
- No staff member's personal email or phone on a page or in a fact the chat reads, unless the person has agreed and a fact says so.

## Design

- `src/styles/tokens.css` holds every color, the fonts, radii, page width and section spacing. The type scale is the four classes at the top of `src/styles/global.css`. Pages and components use those, never a raw color or type size of their own.
- The sharing cards (`src/lib/og.mjs`) and the social kit (`social-kit/tokens.json`, `social-kit/templates.mjs`) cannot read CSS. When a token changes, change it there too.
- Fonts are loaded in `src/layouts/Base.astro` with a size-matched fallback in `tokens.css`, so the page does not jump when the font arrives. When the font changes, change the preload, the fallback numbers and `src/lib/card-fonts.mjs` together.
- The Built on NOAN badge in `src/lib/noan-badge.mjs` is used exactly as it is. Do not restyle, translate or rebuild it.
- Look at every page you change in a browser, at phone width and desktop width, before calling it done.

## Shipping

- Work on a branch and open a pull request. Never push to `main`. A page that is not merged is not live, so never tell anyone a change is live before the merge and the deploy have both happened.
- `npm test` and `npm run build` before every push. Tests run offline against the local stand-ins in `test/fake-noan.mjs`. Never point a test at the live workspace.
- Netlify reads environment variables when it deploys. A changed key does nothing until the next deploy.
- `launched` in `src/site.config.mjs` stays `false` until the owner says go, the placeholder list from `npm run build` is empty and the domain points at Netlify.

## Writing

- Plain words, short sentences, the brand's own vocabulary from its facts. American English unless the brand's facts are written otherwise.
- No em dashes. No filler ("unlock", "elevate", "seamless", "world-class"). No claim a competitor could also make word for word.
- One job per page and one main action per screen.
