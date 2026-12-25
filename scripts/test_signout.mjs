// Unit test of the sign-out clean-up in site/js/lib/store.js (slice B4-P6): after sign-out no key of the signed-out
// person may stay in browser storage, reading the store afterwards must not bring a key back, and unsent words are
// reported so the sign-out screen can warn first. Fake localStorage and fetch; no network, no secret.
// Run by scripts/test_api.py.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
let online = false;
const answer = (body, status) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (path) => {
  if (path === '/api/me') return answer({ user: { id: 'u1' } }, 200); // the signed-in account
  if (!online) throw new TypeError('offline');
  return answer({}, 201);
};
globalThis.window = new EventTarget();
globalThis.document = new EventTarget();

const store = await import('../site/js/lib/store.js');
const { checkAccount } = await import('../site/js/lib/account.js');
let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };

localStorage.setItem('tc.lang', 'he'); // a device preference: must survive sign-out
localStorage.setItem('be4now.textsize', '150');
localStorage.setItem('tc.interviewPrefs', '{"level":"deep","pause":10,"talk":true}'); // a device preference: survives sign-out
localStorage.setItem('tc.interview', 'interview-in-progress-id'); // the person's interview in progress: must go
localStorage.setItem('tc.interviewDraft', '{"id":"interview-in-progress-id","text":"unsent words"}'); // unsent words: must go

store.initStore();
check('reading an empty store creates no keys', !mem.has('tc.drafts') && !mem.has('tc.schema'));

await checkAccount(); // signed in, so the words belong to this account
store.saveDraft({ id: 'abc', kind: 'new', text: 'A private memory', date: '2026-12-01', language: 'en', state: 'pending' });
check('a draft writes tc.drafts and tc.schema', mem.has('tc.drafts') && mem.has('tc.schema'));
check('unsentDrafts reports the unsent words', store.unsentDrafts().length === 1);

await store.syncDrafts(); // offline: the draft stays
check('an offline upload keeps the words (they would be lost by sign-out)', store.unsentDrafts().length === 1);

await store.clearPersonalData();
check('tc.drafts is gone after sign-out', !mem.has('tc.drafts'));
check('tc.schema is gone after sign-out', !mem.has('tc.schema'));
check('the interview in progress (tc.interview) is gone after sign-out; the interview preferences stay', !mem.has('tc.interview') && !mem.has('tc.interviewDraft') && mem.has('tc.interviewPrefs'));
check('no tc.* key of the person remains', ![...mem.keys()].some((k) => k.startsWith('tc.') && k !== 'tc.lang' && k !== 'tc.persistAsked' && k !== 'tc.interviewPrefs'));
check('the draft is gone from memory too', store.unsentDrafts().length === 0 && store.getDraft('abc') === undefined);
check('reading the store again does not bring the keys back', (store.listDrafts(), !mem.has('tc.drafts') && !mem.has('tc.schema')));
check('device preferences stay', mem.get('tc.lang') === 'he' && mem.get('be4now.textsize') === '150');

// A draft that uploads fine is removed from the store; sign-out then leaves no key at all.
online = true;
await checkAccount(); // signed in again
store.saveDraft({ id: 'def', kind: 'new', text: 'Another', date: '2026-12-02', language: 'en', state: 'pending' });
await store.syncDrafts();
check('an uploaded draft leaves nothing unsent', store.unsentDrafts().length === 0);
await store.clearPersonalData();
check('keys are absent after sign-out with nothing unsent', !mem.has('tc.drafts') && !mem.has('tc.schema'));

// Words of nobody are not this person's: sign-out keeps them.
store.saveDraft({ id: 'ghi', kind: 'new', text: 'Written signed out', date: '2026-12-03', language: 'en', state: 'open' });
await checkAccount();
const doc = JSON.parse(mem.get('tc.drafts') || '{"drafts":{}}');
check('words written signed out name no owner', doc.drafts.ghi?.owner === null);
await store.clearPersonalData();
check('sign-out keeps words that belong to nobody', JSON.parse(mem.get('tc.drafts')).drafts.ghi.text === 'Written signed out');

process.exit(failed ? 1 : 0);
