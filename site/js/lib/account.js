/**
 * Which account this device is signed in to, as far as it knows, so words and photos waiting here are only ever sent
 * to, and shown to, the account that made them (lib/store.js, lib/photo-queue.js). Only the account's random id is
 * kept, never the email. A lost connection keeps what was known; "signed out" from the server ends it.
 */
import { actAs, getMe } from './api.js';

/** One JSON value: `{ id, in }`. `in` is false once the session has ended; the id stays until sign-out. */
const KEY = 'tc.account';
/** The interview in progress (screens/interview-panels.js): one slot on the device, parked per account on a switch. */
const SLOTS = ['tc.interview', 'tc.interviewDraft'];

/** The account this page was drawn for. It is never swapped under the page: another account means a restart. */
let shown = /** @type {string | null} */ (null);

/** @type {{ id: string, in: boolean } | null} */
let memory = null;
/** True when this device refused to keep the value, so only `memory` is right. */
let volatile = false;
/** True once this page's session is known to have ended. */
let ended = false;
/** @type {Promise<{ status: 'in' | 'out' | 'unknown', id: string | null }> | null} */
let asking = null;

/** @returns {{ id: string, in: boolean } | null}  Read from storage each time, as another tab may have changed it. */
function read() {
  if (volatile) return memory;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    return raw && typeof raw.id === 'string' ? raw : null;
  } catch {
    return memory;
  }
}

/** @param {{ id: string, in: boolean }} value */
function write(value) {
  memory = value;
  try { localStorage.setItem(KEY, JSON.stringify(value)); volatile = false; } catch { volatile = true; } // known until the page closes
}

/** @returns {string | null}  This page's account while it is signed in, else null. */
export function accountId() {
  const now = read();
  return now && now.in && now.id === shown ? shown : null;
}

/** @returns {string | null}  This page's account, also after its session ended. */
export function lastAccountId() {
  return shown;
}

/** @returns {string | null}  Who owns words begun on this page: nobody once it knows the session has ended. */
export function writerId() {
  const now = read();
  if (now && now.id === shown) {
    ended = !now.in;
    return ended ? null : shown;
  }
  if (shown && !now) ended = true; // signed out in another tab
  return ended ? null : shown; // after an ended session, whoever types next may be the newcomer: ask them later
}

/** @returns {boolean}  True when another tab has since signed out or changed the account. */
export function isStale() {
  return shown !== null && (read()?.id ?? null) !== shown;
}

/**
 * @param {string} key  A per-device slot.
 * @returns {string}  Where this page reads and writes it: its own account's parked copy once the page is stale.
 */
export function slotKey(key) {
  return isStale() ? `${key}.${shown}` : key;
}

/**
 * Another account has arrived: park the earlier one's unfinished interview and bring back the newcomer's.
 * @param {string | null} from
 * @param {string} to
 */
function swapSlots(from, to) {
  try {
    for (const key of SLOTS) {
      const held = localStorage.getItem(key);
      if (from && held !== null) {
        localStorage.setItem(`${key}.${from}`, held);
        localStorage.removeItem(key);
      }
      const back = localStorage.getItem(`${key}.${to}`);
      if (back !== null) {
        localStorage.setItem(key, back);
        localStorage.removeItem(`${key}.${to}`);
      }
    }
  } catch { /* storage blocked: nothing was kept there */ }
}

/**
 * Ask the server who is signed in now. Calls made while one is waiting share its answer.
 * @returns {Promise<{ status: 'in' | 'out' | 'unknown', id: string | null }>}  'unknown' when the server cannot say.
 */
export function checkAccount() {
  if (asking) return asking;
  asking = getMe().then((res) => {
    asking = null;
    if (res.ok && typeof res.data.user?.id === 'string') {
      const { id } = res.data.user;
      const before = read()?.id ?? null;
      if (before !== id) swapSlots(before, id);
      write({ id, in: true });
      if (shown && shown !== id) {
        restart();
        return { status: /** @type {const} */ ('unknown'), id: null }; // this page sends nothing more
      }
      show(id);
      return { status: /** @type {const} */ ('in'), id };
    }
    if (res.status === 401) {
      const before = read()?.id ?? null;
      if (before) write({ id: before, in: false });
      if (before === shown) ended = true;
      return { status: /** @type {const} */ ('out'), id: null };
    }
    return { status: /** @type {const} */ ('unknown'), id: null };
  });
  return asking;
}

/**
 * Wait for the account check before the first screen is drawn, but never long: without an answer the last known
 * account stands.
 * @param {number} [ms]
 * @returns {Promise<void>}
 */
export async function accountSettled(ms = 3000) {
  await Promise.race([checkAccount(), new Promise((resolve) => { setTimeout(resolve, ms); })]);
}

/**
 * After sign-out or account deletion: forget the account.
 * @returns {void}
 */
export function forgetAccount() {
  memory = null;
  shown = null;
  actAs(null);
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

/** @param {string | null} id */
function show(id) {
  shown = id;
  ended = read()?.in === false;
  actAs(id);
}

show(read()?.id ?? null);

/** True once the person has typed on this page: it is then not reloaded under their hands. */
let typed = false;
globalThis.document?.addEventListener('input', () => { typed = true; }, true);

/**
 * Start the page again for the account that is here now. A page the person has typed on waits until they leave the
 * screen; meanwhile its writes are refused and its drafts keep their own owner.
 * @returns {void}
 */
function restart() {
  if (!typed) globalThis.location?.reload();
  else globalThis.window?.addEventListener('hashchange', () => globalThis.location?.reload(), { once: true });
}

// Another tab signed in or out: this page still shows the earlier account's words.
globalThis.window?.addEventListener('storage', (event) => {
  if (/** @type {StorageEvent} */ (event).key !== KEY) return;
  const now = read();
  // A sign-out elsewhere counts even when another account has signed in before this page hears of it.
  if (shown && (/** @type {StorageEvent} */ (event).newValue === null || !now || (now.id === shown && !now.in))) ended = true;
  if ((now?.id ?? null) !== shown) restart();
});
