// The response headers Netlify sends with every page, written to dist/_headers after the build.

/** The _headers file for a site config. The chat widget's origin is allowed only when it is set. */
export function securityHeaders(site) {
  const widget = site.chatWidget?.src ? new URL(site.chatWidget.src).origin : '';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${widget ? ` ${widget}` : ''}`,
    `connect-src 'self'${widget ? ` ${widget}` : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
  return `/*
  Content-Security-Policy: ${csp}
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`;
}
