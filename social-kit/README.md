# Social kit

Turns a short JSON spec into a finished social post in the brand's type and colors. Six templates, four sizes, three themes. A spec that would not fit is refused with every problem named, so a post never ships with clipped or shrunken text.

```bash
node social-kit/render.mjs --spec social-kit/examples/stat.json
```

```bash
node social-kit/render.mjs --spec social-kit/examples/stat.json --format all --out social-kit/out
```

Run it from the repo root. Rendered posts land in `social-kit/out/`, which is not committed.

## A spec

```json
{
  "template": "stat",
  "format": "square",
  "theme": "light",
  "data": { "eyebrow": "Workshops", "value": "64", "label": "teams trained since 2022", "source": "Our records, June 2026" }
}
```

| Template | Fields (limit in characters) | Required |
|---|---|---|
| `statement` | headline 70, accent 30, eyebrow 44, photo | headline |
| `stat` | value 8, label 90, source 70, eyebrow 44 | value, label |
| `quote` | quote 220, name 50, role 70, eyebrow 44 | quote, name |
| `photo` | photo, caption 140, eyebrow 44 | photo, caption |
| `list` | title 48, accent 30, items (3 to 5, 64 each), eyebrow 44 | title, items |
| `cta` | headline 60, accent 30, button 32, eyebrow 44, photo | headline, button |

Every template also takes `page` (9 characters), which replaces the domain in the corner: use it for "1 / 5" on a carousel.

| Format | Size | For |
|---|---|---|
| `square` | 1080 x 1080 | Instagram, Facebook and LinkedIn feed |
| `portrait` | 1080 x 1350 | Instagram feed and carousels |
| `story` | 1080 x 1920 | Stories and vertical covers. Text stays inside the safe area. |
| `landscape` | 1200 x 627 | LinkedIn and Facebook link posts |

Themes are `light` and `dark`. A `statement` or `cta` with a photo uses the `photo` theme on its own: leave `theme` out.

## Making it the brand's

- `tokens.json` holds the colors of each theme and the sizes. Set them from the site's `src/styles/tokens.css`. The renderer cannot read CSS, so the two are kept in step by hand.
- The fonts come from `src/lib/card-fonts.mjs`, shared with the site's sharing cards. Change them there once.
- The brand name and domain in the corner come from `src/site.config.mjs`.
- `templates.mjs` is where the layouts live. The six here are a neutral starting set. Redraw them from the design system: the brand's motif, its way of setting a headline, its photo treatment.

## Photos

Put each photo in `social-kit/photos/` and describe it in `photos.json`:

```json
{
  "workshop": { "file": "workshop.jpg", "position": "top", "shows": "Six people at a whiteboard, mid-session" }
}
```

`position` says which part survives the crop (`center`, `top`, `bottom`, `left`, `right`, `attention`). `shows` is one plain sentence about what is in the picture, so whoever writes a post picks a photo that matches the words. Only use photos the brand owns or has permission to post.

## Rules for the words

- A post is not a section of the website. Write it for someone scrolling who has never heard of the brand.
- Every number, name and claim comes from an approved fact. No fact, no post.
- A quote is a real person's own words, used with their permission, unchanged.
- Vary the feed: do not post the same template, theme or opening three times running.
- Render at every size you will post and look at each image before it goes out.
