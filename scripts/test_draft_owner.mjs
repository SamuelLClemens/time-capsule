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
let duringWrite = () => {};
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (path, init) => {
  if (path === '/api/me') return user ? answer(200, { user: { id: user } }) : answer(401, {});
  if (!user) return answer(401, {});
  if (init.method === 'GET') return path.endsWith(`/of-${user}`) ? answer(200, {}) : answer(404, {});
  sent.push({ method: init.method, as: init.headers['X-Account'], user });
  duringWrite();
  return answer(503, {}); // the words stay on the device
};

const store = await import('../site/js/lib/store.js');
const { checkAccount, forgetAccount, isStale, slotKey } = await import('../site/js/lib/account.js');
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

user = 'B'; // another account is signed in, before this tab has heard of it
sent.length = 0;
const stale = await checkAccount();
check('a tab left behind never takes over the new account', stale.status === 'unknown' && reloads === 1 && isStale());
store.saveDraft(draft('a3', 'new', 'typed on the stale page'));
check('words typed on a stale page stay with its account', drafts().a3.owner === 'A');
check('its interview words are kept apart', slotKey('tc.interviewDraft') === 'tc.interviewDraft.A');
document.dispatchEvent(new Event('input'));
otherTab('tc.account', JSON.stringify({ id: 'B', in: true }));
check('a page the person typed on is not reloaded under their hands', reloads === 1);
window.dispatchEvent(new Event('hashchange'));
check('it reloads when they leave the screen', reloads === 2);

mem.set('tc.interviewDraft', 'B answer');
await store.clearPersonalData();
check("signing out on a stale page leaves the other account's words and session",
  drafts().b1?.text === 'B words' && !drafts().a1 && mem.get('tc.interviewDraft') === 'B answer' && mem.get('tc.account').includes('"B"'));
forgetAccount(); // the reloaded page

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
forgetAccount();
await checkAccount();
await store.syncDrafts();
check('the account that can open the story gets its old change back', drafts()['of-B'].owner === 'B');

store.saveDraft({ ...draft('b2', 'new', 'B waits'), state: 'pending' });
duringWrite = () => {
  const now = JSON.parse(mem.get('tc.drafts'));
  now.drafts.c1 = { ...draft('c1', 'new', 'saved by another tab'), owner: 'C', rev: 1, savedAt: 1 };
  otherTab('tc.drafts', JSON.stringify(now));
  duringWrite = () => {};
};
await store.syncDrafts();
store.removeDraft('nothing');
check('words another tab saves while an upload is on its way survive', drafts().c1?.owner === 'C' && drafts().b2?.text === 'B waits');

forgetAccount();
user = 'A';
await checkAccount();
user = null;
await checkAccount(); // A's session ended
user = 'B';
await checkAccount(); // B is here; A's page has not restarted
store.saveDraft(draft('b9', 'new', 'B new note'));
check('new words after an ended session and another sign-in belong to nobody', drafts().b9.owner === null);

forgetAccount();
user = 'A';
await checkAccount();
const old = JSON.parse(mem.get('tc.drafts'));
old.drafts.v1 = { ...draft('v1', 'edit', 'unsent change'), owner: null, rev: 1, savedAt: 1 };
otherTab('tc.drafts', JSON.stringify(old));
check('an earlier unsent change is brought back when its story opens', store.adoptDraft('v1')?.text === 'unsent change' && drafts().v1.owner === 'A');
check('it is still brought back when the upload queue found its owner first', store.adoptDraft('v1')?.text === 'unsent change');

for (const [n, late] of [['1', false], ['2', true]]) {
  forgetAccount();
  user = 'A';
  await checkAccount();
  mem.delete('tc.account'); // A signs out in another tab
  if (late) mem.set('tc.account', JSON.stringify({ id: 'B', in: true })); // B is in before this page hears of it
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'tc.account', newValue: null }));
  mem.set('tc.account', JSON.stringify({ id: 'B', in: true }));
  store.saveDraft(draft(`out${n}`, 'new', 'typed on the page left behind'));
  check(`after a sign-out elsewhere (${n}), new words belong to nobody`, drafts()[`out${n}`].owner === null);
}

process.exit(failed ? 1 : 0);
