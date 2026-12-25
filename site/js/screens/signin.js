/**
 * Sign-in: one main action. Signed out, a link to the provider's hosted page (a link, not a form, because the
 * CSP's form-action 'self' would block the redirect to another site). Signed in, who you are and Sign out.
 * Errors arrive as a short code in the hash (#signin?error=not_allowed), never as an email.
 */
import { isStale } from '../lib/account.js';
import { t } from '../lib/i18n.js';
import { el, screen } from '../lib/ui.js';
import { signInAvailable } from '../lib/availability.js';
import { claimDrafts, clearPersonalData, declineDrafts, hasHiddenWords, ownerlessDrafts, ownUnsentDrafts, syncDrafts } from '../lib/store.js';

const ERRORS = ['not_allowed', 'failed', 'unavailable'];

/**
 * The question about words written signed out: they are added to this account only on "yes". Shared with Home,
 * My stories and the story screen.
 * @param {{ id: string, email: string }} user  The signed-in person.
 * @param {import('../lib/store.js').Draft[]} drafts  The words of nobody to offer.
 * @param {() => unknown} done  Draws the screen again after either answer.
 * @returns {HTMLElement | null}  Null when there is nothing to ask.
 */
export function claimPanel(user, drafts, done) {
  if (!drafts.length) return null;
  const ids = drafts.map((d) => d.id);
  const yes = el('button', { class: 'btn btn--primary', type: 'button' }, [t('claim.yes')]);
  const no = el('button', { class: 'btn', type: 'button' }, [t('claim.no')]);
  yes.addEventListener('click', async () => {
    yes.setAttribute('disabled', '');
    await claimDrafts(ids, user.id);
    await done();
  });
  no.addEventListener('click', async () => {
    declineDrafts(ids, user.id);
    await done();
  });
  return el('section', { class: 'claim', 'aria-labelledby': 'claim-title' }, [
    el('h2', { class: 'claim__title', id: 'claim-title' }, [t('claim.title')]),
    el('p', { class: 'claim__text' }, [t('claim.intro'), ' ', el('bdi', {}, [user.email])]),
    el('ul', { class: 'claim__list' }, drafts.map((d) => el('li', { dir: 'auto' }, [d.text.length > 80 ? `${d.text.slice(0, 80)}\u2026` : d.text]))),
    yes,
    no,
  ]);
}

/**
 * Ask the server who is signed in.
 * @returns {Promise<{ id: string, email: string } | null | undefined>}  The user, null when signed out, undefined when the API cannot be reached.
 */
async function whoAmI() {
  try {
    const res = await fetch('/api/me', { headers: { Accept: 'application/json' } });
    if (res.status === 401) return null;
    if (!res.ok) return undefined;
    return (await res.json()).user;
  } catch {
    return undefined;
  }
}

/**
 * Draw the sign-in screen.
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const user = await whoAmI();
  const code = new URLSearchParams(location.hash.split('?')[1] || '').get('error');
  // While sign-in is off the page promises nothing and offers no button that leads nowhere.
  const off = user === null && (code === 'unavailable' || !(await signInAvailable()));
  const status = el('p', { class: 'status', role: 'status' });
  if (user === undefined) status.textContent = t('signin.unreachable');
  else if (off) status.textContent = t('signin.off');
  else if (code && ERRORS.includes(code)) status.textContent = t(`signin.error.${code}`);

  /** @type {HTMLElement[]} */
  const stage = [];
  if (user) {
    const out = el('button', { class: 'btn btn--primary', type: 'button' }, [t('signin.out')]);
    /**
     * End the session, then remove this person's words and markers from the device. Nothing is removed unless the
     * server confirmed the sign-out.
     * @returns {Promise<void>}
     */
    const finish = async () => {
      if (isStale()) { location.reload(); return; } // the session here now is another account's: leave it alone
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error('logout');
      await clearPersonalData();
      history.replaceState(null, '', '#signin');
      await render(root);
    };
    out.addEventListener('click', async () => {
      out.setAttribute('disabled', '');
      try {
        await syncDrafts(); // send what can be sent while still signed in
        if (ownUnsentDrafts().length === 0) {
          await finish();
          return;
        }
        // Words that never reached the account: say so first; nothing is deleted until the person answers.
        const stay = el('button', { class: 'btn btn--primary', type: 'button' }, [t('signin.stay')]);
        const discard = el('button', { class: 'btn', type: 'button' }, [t('signin.discard')]);
        stay.addEventListener('click', () => { void render(root); });
        discard.addEventListener('click', async () => {
          discard.setAttribute('disabled', '');
          try {
            await finish();
          } catch {
            discard.removeAttribute('disabled');
            status.textContent = t('signin.unreachable');
          }
        });
        status.textContent = t('signin.unsent');
        out.replaceWith(stay, discard);
        stay.focus();
      } catch {
        out.removeAttribute('disabled');
        status.textContent = t('signin.unreachable');
      }
    });
    const ask = claimPanel(user, ownerlessDrafts().filter((d) => !d.declined?.includes(user.id)), () => render(root));
    if (ask) out.classList.remove('btn--primary'); // one main action: the question
    stage.push(el('p', { class: 'signin__who' }, [t('signin.as'), ' ', el('bdi', {}, [user.email])]), ...(ask ? [ask] : []), out, el('a', { class: 'btn', href: '#account' }, [t('signin.data')]));
  } else if (user === null && !off) {
    stage.push(
      el('p', { class: 'signin__why' }, [t('signin.why')]),
      el('a', { class: 'btn btn--primary', href: '/api/auth/login' }, [t('signin.in')]),
    );
  }
  if (user === null && hasHiddenWords()) stage.push(el('p', { class: 'status' }, [t('claim.hidden')]));
  stage.push(status, el('a', { class: 'btn', href: '#home' }, [t('signin.back')]));

  screen(root, t('signin.title'), stage, { skip: t('nav.skip') });
}
