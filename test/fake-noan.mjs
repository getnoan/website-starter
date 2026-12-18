// A local stand-in for the NOAN API, holding only the routes this site calls.
// Tests seed `state`, point NOAN_API_URL at `url`, then read what was written.

import { createServer } from 'node:http';

export const KEY = 'stub-key-4f1c9a27d0';

export async function fakeNoan(seed = {}) {
  const state = {
    blocks: [], facts: [], tags: [], assets: [], contacts: [], members: [],
    tasks: [], memos: [], taskContacts: [], taskAssignees: [],
    // Set to true to return every asset whatever tag or status is asked for.
    ignoreAssetFilters: false,
    // Set to a status code to make contact creation fail.
    failContactCreate: 0,
    ...seed,
  };
  let nextId = 1;
  const id = (prefix) => `${prefix}_${nextId++}`;

  const page = (items, query) => {
    const size = Number(query.get('per_page') ?? 20);
    const at = Number(query.get('page') ?? 1);
    const start = (at - 1) * size;
    return { meta: { page: at, perPage: size, total: items.length, hasNext: start + size < items.length }, items: items.slice(start, start + size) };
  };

  const routes = [
    ['GET', /^\/v1\/me$/, () => ({ project: { id: 'proj_1', name: 'Test' }, identity: { id: 'key_1', role: 'agent' } })],
    ['GET', /^\/v1\/blocks$/, (m, q) => page(state.blocks, q)],
    ['GET', /^\/v1\/facts$/, (m, q) => page(q.get('block_id') ? state.facts.filter((f) => f.blockId === q.get('block_id')) : state.facts, q)],
    ['GET', /^\/v1\/tags$/, (m, q) => page(state.tags, q)],
    ['GET', /^\/v1\/members$/, (m, q) => page(state.members, q)],
    ['GET', /^\/v1\/assets$/, (m, q) => page(state.ignoreAssetFilters ? state.assets : state.assets
      .filter((a) => !q.get('tag_id') || (a.tags ?? []).some((t) => t.id === q.get('tag_id')))
      .filter((a) => !q.get('status') || q.get('status') === 'all' || a.status === q.get('status')), q)],
    ['GET', /^\/v1\/contacts$/, (m, q) => page(q.get('email') ? state.contacts.filter((c) => c.email?.toLowerCase() === q.get('email').toLowerCase()) : state.contacts, q)],
    ['GET', /^\/v1\/tasks$/, (m, q) => page(state.tasks
      .filter((t) => !q.get('external_id') || t.externalId === q.get('external_id'))
      .filter((t) => q.get('completed') !== 'false' || !t.completed), q)],
    ['POST', /^\/v1\/tasks$/, (m, q, body) => {
      if (!body.status || !body.title) return [422, { error: 'status and title are required' }];
      const task = { id: id('task'), ...body };
      state.tasks.push(task);
      return { task };
    }],
    ['POST', /^\/v1\/contacts$/, (m, q, body) => {
      if (state.failContactCreate) return [state.failContactCreate, { error: 'failed' }];
      if (Object.values(body).some((value) => value === null)) return [400, { error: 'null is not accepted' }];
      const contact = { id: id('contact'), ...body };
      state.contacts.push(contact);
      return { contact };
    }],
    ['POST', /^\/v1\/contacts\/([^/]+)\/memos$/, (m, q, body) => { state.memos.push({ contactId: m[1], ...body }); return { ok: true }; }],
    ['PUT', /^\/v1\/tasks\/([^/]+)\/contacts$/, (m, q, body) => { state.taskContacts.push({ taskId: m[1], ...body }); return { ok: true }; }],
    ['PUT', /^\/v1\/tasks\/([^/]+)\/assignees$/, (m, q, body) => { state.taskAssignees.push({ taskId: m[1], ...body }); return { ok: true }; }],
  ];

  const server = createServer(async (req, res) => {
    const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.headers.authorization !== `Bearer ${KEY}`) return send(401, { error: 'unauthorized' });
    const url = new URL(req.url, 'http://localhost');
    let raw = '';
    for await (const chunk of req) raw += chunk;
    for (const [method, pattern, handle] of routes) {
      const match = req.method === method && url.pathname.match(pattern);
      if (!match) continue;
      const result = handle(match, url.searchParams, raw ? JSON.parse(raw) : {});
      return Array.isArray(result) ? send(result[0], result[1]) : send(200, result);
    }
    send(404, { error: `no route for ${req.method} ${url.pathname}` });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  server.unref();
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    state,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
