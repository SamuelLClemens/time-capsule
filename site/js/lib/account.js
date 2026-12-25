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

/** The account this page was drawn for. */
let shown = /** @type {string | null} */ (null);

/** @type {{ id: string, in: boolean } | null} */
let memory = null;
/** True when this device refused to keep the value, so only `memory` is right. */
let volatile = false;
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

/** @returns {string | null}  The signed-in account's id, or null when signed out or never seen. */
export function accountId() {
  const now = read();
  return now && now.in ? now.id : null;
}

/** @returns {string | null}  The last account seen here, also after its session ended. */
export function lastAccountId() {
  return read()?.id ?? null;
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
      const before = lastAccountId();
      if (before !== id) swapSlots(before, id);
      write({ id, in: true });
      show(id);
      return { status: /** @type {const} */ ('in'), id };
    }
    if (res.status === 401) {
      const before = lastAccountId();
      if (before) write({ id: before, in: false });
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
  actAs(id);
}

show(read()?.id ?? null);
// Another tab signed in or out: this page still shows the earlier account's words, so it starts again. Everything
// typed is already kept as a draft of the account that typed it.
globalThis.window?.addEventListener('storage', (event) => {
  if (/** @type {StorageEvent} */ (event).key === KEY && (read()?.id ?? null) !== shown) globalThis.location?.reload();
});
