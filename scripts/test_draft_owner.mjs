// Unit test of draft ownership across tabs and ended sessions (slice B4-DRAFT-OWNER): one tab never writes over or
// sends another account's words. Fake storage, window and server; no network, no secret. Run by scripts/test_api.py.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
let reloads = 0;
globalThis.window = new EventTarget();
globalThis.document = new EventTarget();
globalThis.location = { reload: () => { reloads += 1; } };
let user = 'A';
const sent = [];
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (path, init) => {
  if (path === '/api/me') return user ? answer(200, { user: { id: user } }) : answer(401, {});
  if (!user) return answer(401, {});
  if (init.method === 'GET') return path.endsWith(`/of-${user}`) ? answer(200, {}) : answer(404, {});
  sent.push({ method: init.method, as: init.headers['X-Account'], user });
  return answer(503, {}); // the words stay on the device
};

const store = await import('../site/js/lib/store.js');
const { checkAccount } = await import('../site/js/lib/account.js');
let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };
const drafts = () => JSON.parse(mem.get('tc.drafts')).drafts;
/** Another tab changed this key. */
const otherTab = (key, value) => {
  mem.set(key, value);
  window.dispatchEvent(Object.assign(new Event('storage'), { key }));
};
const draft = (id, kind, text) => ({ id, kind, text, date: '2026-12-01', language: 'en', state: 'open' });

store.initStore();
await checkAccount();
store.saveDraft(draft('a1', 'new', 'A words'));
const doc = JSON.parse(mem.get('tc.drafts'));
doc.drafts.b1 = { ...draft('b1', 'new', 'B words'), owner: 'B', rev: 1, savedAt: 1 };
otherTab('tc.drafts', JSON.stringify(doc));
store.saveDraft(draft('a1', 'new', 'A words, more'));
check('a tab keeps the words another tab saved', drafts().b1?.text === 'B words');

otherTab('tc.account', JSON.stringify({ id: 'B', in: true }));
check('a tab left behind by an account switch starts again', reloads === 1);

user = 'A';
await checkAccount();
user = null;
await checkAccount(); // the session ended
store.saveDraft(draft('of-A', 'edit', 'A change after the session ended'));
check('a change to a story still belongs to the account that opened it', drafts()['of-A'].owner === 'A');

user = 'A';
await checkAccount();
store.saveDraft({ ...draft('a2', 'new', 'sent by A'), state: 'pending' });
const legacy = JSON.parse(mem.get('tc.drafts'));
legacy.drafts['of-B'] = { ...draft('of-B', 'edit', 'an old change'), state: 'pending', owner: null, rev: 1, savedAt: 1 };
otherTab('tc.drafts', JSON.stringify(legacy));
check('an old change with no owner is neither shown nor offered to another account',
  !store.listDrafts().some((d) => d.id === 'of-B') && !store.ownerlessDrafts().some((d) => d.id === 'of-B'));
sent.length = 0;
await store.syncDrafts();
check('it stays without an owner while the story cannot be opened', drafts()['of-B'].owner === null);
check('every write names the owner of the words', sent.length > 0 && sent.every((s) => s.as === 'A'));
user = 'B';
await checkAccount();
await store.syncDrafts();
check('the account that can open the story gets its old change back', drafts()['of-B'].owner === 'B');

process.exit(failed ? 1 : 0);
