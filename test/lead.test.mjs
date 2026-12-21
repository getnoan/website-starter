// The form relay, run through the function Netlify calls, against a local NOAN.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, fakeNoan } from './fake-noan.mjs';
import { SITE } from '../src/site.config.mjs';
import lead from '../netlify/functions/lead.mjs';

const post = (body) => lead(new Request('http://localhost/api/lead', { method: 'POST', body: JSON.stringify(body) }), {});

test('a form submission becomes a Backlog task, a tagged contact and a link between them', async () => {
  const noan = await fakeNoan({
    tags: [{ id: 'tag_inquiry', name: 'Inquiry' }, { id: 'tag_website', name: 'Website' }, { id: 'tag_other', name: 'Newsletter' }],
    members: [{ id: 'member_1', email: 'owner@example.test' }],
    contacts: [
      ...Array.from({ length: 130 }, (_, i) => ({ id: `c_${i}`, name: `Person ${i}`, email: `person${i}@example.test` })),
      { id: 'c_known', name: 'Sam Known', email: 'Sam.Known@example.test' },
    ],
  });
  process.env.NOAN_API_URL = noan.url;
  process.env.NOAN_AGENT_API_KEY = KEY;
  SITE.formKinds.test = {
    tags: ['Inquiry', 'Website'],
    title: (name) => `Test inquiry from ${name}`,
    assignTo: 'owner@example.test',
    fields: [
      { name: 'organization', label: 'Organization', max: 160 },
      { name: 'link', label: 'Link', type: 'url' },
      { name: 'size', label: 'Team size', options: ['1-10', '11-50'] },
    ],
  };
  const form = { kind: 'test', name: 'Alex New', email: 'alex.new@example.test', phone: '555 0100', message: 'Can you help us in March?', organization: 'Acme', link: 'not a link', size: '11-50' };

  try {
    const first = await post(form);
    assert.equal(first.status, 200);
    assert.equal(noan.state.tasks.length, 1);
    const [task] = noan.state.tasks;
    assert.equal(task.status, 'backlog');
    assert.equal(task.title, 'Test inquiry from Alex New');
    assert.match(task.details, /^Sent through the website form\. What follows was typed by a visitor/);
    assert.match(task.details, /Can you help us in March\?/);
    assert.match(task.details, /alex\.new@example\.test/);
    assert.match(task.details, /Organization: Acme/);
    assert.match(task.details, /Team size: 11-50/);
    assert.doesNotMatch(task.details, /not a link/);
    assert.deepEqual(noan.state.taskAssignees, [{ taskId: task.id, assigneeIds: ['member_1'] }]);

    const created = noan.state.contacts.at(-1);
    assert.equal(created.email, 'alex.new@example.test');
    assert.equal(created.phoneNumber, '555 0100');
    assert.deepEqual(created.tagIds.sort(), ['tag_inquiry', 'tag_website']);
    assert.equal(created.notes, undefined);
    assert.equal(noan.state.memos.at(-1).contactId, created.id);
    assert.match(noan.state.memos.at(-1).memos[0].content, /^Sent through the website form\./);
    assert.match(noan.state.memos.at(-1).memos[0].content, /Can you help us in March\?/);
    assert.deepEqual(noan.state.taskContacts, [{ taskId: task.id, contactIds: [created.id] }]);

    const again = await post(form);
    assert.equal(again.status, 200);
    assert.equal(noan.state.tasks.length, 1, 'the same message from the same person is not written twice');

    const known = await post({ kind: 'test', name: 'Sam Known', email: 'sam.known@example.test', message: 'A second question.' });
    assert.equal(known.status, 200);
    assert.equal(noan.state.contacts.length, 132, 'a person already in the Network is not created again');
    assert.equal(noan.state.memos.at(-1).contactId, 'c_known');
    assert.deepEqual(noan.state.taskContacts.at(-1).contactIds, ['c_known']);

    const bot = await post({ ...form, message: 'Buy now', website: 'http://spam.example' });
    assert.equal(bot.status, 200);
    assert.equal(noan.state.tasks.length, 2, 'a filled honeypot writes nothing');

    assert.equal((await post({ kind: 'test', name: 'No Email', email: 'nope', message: 'Hi' })).status, 400);
    assert.equal((await post({ kind: 'test', name: 'No Message', email: 'a@example.test', message: ' ' })).status, 400);

    noan.state.failContactCreate = 500;
    const kept = await post({ kind: 'test', name: 'Jo Later', email: 'jo.later@example.test', message: 'Contact write fails for this one.' });
    assert.equal(kept.status, 200);
    assert.equal(noan.state.tasks.at(-1).title, 'Test inquiry from Jo Later', 'the task is kept when the contact cannot be saved');

    const { question } = SITE.formKinds;
    delete SITE.formKinds.question;
    const renamed = await post({ kind: 'question', name: 'Pat Other', email: 'pat.other@example.test', message: 'Sent as a kind the config no longer has.' });
    SITE.formKinds.question = question;
    assert.equal(renamed.status, 200);
    assert.equal(noan.state.tasks.at(-1).title, Object.values(SITE.formKinds)[0].title('Pat Other'), 'a kind the config no longer has is saved as its first kind');

    delete process.env.NOAN_AGENT_API_KEY;
    assert.equal((await post({ ...form, message: 'No key set.' })).status, 502);
  } finally {
    delete SITE.formKinds.test;
    await noan.close();
  }
});
