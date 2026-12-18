// The one file that carries this site's wiring: identity, navigation, the NOAN
// facts and tag it reads, the chat widget and the form kinds. Page copy lives in
// src/pages/.

const domain = 'example.com';

export const SITE = {
  name: '[BRAND]',
  // The name in page titles and sharing cards. The footer's legal name comes from its fact.
  fullName: '[BRAND FULL NAME]',
  tagline: '[ONE LINE THAT SAYS WHAT THE BRAND DOES AND FOR WHOM]',
  domain,
  // While launched is false every page is noindexed and robots.txt disallows crawling.
  launched: false,
  // Netlify sets URL to the site's main address on every build.
  canonicalOrigin: process.env.URL || `https://${domain}`,
  // The public address on every page.
  contactEmail: '[CONTACT EMAIL]',
  lang: 'en',
  dateLocale: 'en-US',

  navLinks: [
    { href: '/blog', label: 'Blog' },
    { href: '/faq', label: 'FAQ' },
    { href: '/contact', label: 'Contact' },
  ],
  cta: { href: '/contact', label: 'Get in touch' },
  social: [],

  noan: {
    // A published asset shows on /blog only when it carries this tag.
    blogTagName: 'Blog',
    // The subtype of each fact a page renders. The site reads the one block that holds it,
    // and with none or several the page shows its placeholder.
    facts: {
      legalName: 'Organization/legal-entity',
      faq: 'Product/faqs',
      privacy: 'Policy/privacy',
      testimonials: 'Customer/quotes',
    },
  },

  // The Website chat agent's widget. With no src the site has no chat.
  chatWidget: {
    src: '',
    name: '[BRAND]',
    accent: '#0e7a68',
    greeting: 'Ask me anything about what we do.',
  },

  // Each form kind maps to the NOAN tags its contact gets and the task title.
  // Every tag must exist in the workspace before the form goes live.
  // assignTo is the email of the workspace member who owns the task.
  // A kind not listed here is saved as the first one.
  formKinds: {
    question: { tags: ['Website'], title: (name) => `Website question from ${name}` },
    inquiry: {
      tags: ['Inquiry', 'Website'],
      title: (name) => `Inquiry from ${name}`,
      fields: [{ name: 'organization', label: 'Organization', max: 160 }],
    },
  },
};
