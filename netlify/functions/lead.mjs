// The form relay: validates a website form and writes it into the NOAN Network.

import { captureInquiry } from '../../src/server/noan.mjs';
import { SITE } from '../../src/site.config.mjs';

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// A kind's extra fields, as "Label: value" lines. A value that fails its type is dropped.
function extraLines(kind, data) {
  return (kind.fields ?? []).map((field) => {
    const value = clean(data[field.name], field.max ?? 200);
    if (!value) return null;
    if (field.type === 'url' && !/^https?:\/\/\S+$/.test(value)) return null;
    if (field.options && !field.options.includes(value)) return null;
    return `${field.label}: ${value}`;
  }).filter(Boolean);
}

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });

  let data;
  try { data = await req.json(); } catch { return json(400, { error: 'bad body' }); }

  // Bots fill the hidden field. Answer as if it worked and write nothing.
  if (data.website) return json(200, { ok: true });

  // An unknown kind is saved as the first kind in the config, so a renamed kind loses nothing.
  const kindName = Object.hasOwn(SITE.formKinds, data.kind) ? data.kind : Object.keys(SITE.formKinds)[0];
  const kind = SITE.formKinds[kindName];
  const name = clean(data.name, 120);
  const email = clean(data.email, 200);
  const phone = clean(data.phone, 40);
  const message = String(data.message ?? '').trim().slice(0, 1500);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) return json(400, { error: 'missing fields' });

  const key = process.env.NOAN_AGENT_API_KEY;
  if (!key) {
    console.error('lead: NOAN_AGENT_API_KEY not set');
    return json(502, { error: 'not configured' });
  }

  try {
    const saved = await captureInquiry(key, {
      name,
      email,
      phone,
      message,
      extras: extraLines(kind, data),
      source: `${SITE.domain} ${kindName} form`,
      tagNames: kind.tags,
      title: kind.title(name),
      assignTo: kind.assignTo,
    });
    if (saved.deduped) return json(200, { ok: true });

    const rest = saved.finish().catch((err) => console.error('lead: could not finish the submission:', err.message));
    // The task is saved, so the sender gets their answer now and the rest carries on behind it.
    if (context?.waitUntil) context.waitUntil(rest);
    else await rest;
    return json(200, { ok: true });
  } catch (err) {
    console.error('lead:', err.message);
    return json(502, { error: 'upstream failure' });
  }
};

export const config = {
  path: '/api/lead',
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
