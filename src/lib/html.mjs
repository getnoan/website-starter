// Text from NOAN becomes HTML only through these two.

import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const allowed = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'h1', 'h2'],
  allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'title', 'width', 'height'], th: ['align'], td: ['align'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
};

/** Markdown to HTML, with scripts, event handlers and unsafe links removed. */
export const renderMarkdown = (markdown) => sanitizeHtml(marked.parse(markdown ?? ''), allowed);

/** JSON for a <script type="application/ld+json"> tag. A `<` could close the tag, so it is escaped. */
export const jsonLd = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
