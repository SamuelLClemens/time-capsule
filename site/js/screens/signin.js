/**
 * Sign-in: one main action. Signed out, a link to the provider's hosted page (a link, not a form, because the
 * CSP's form-action 'self' would block the redirect to another site). Signed in, who you are and Sign out.
 * Errors arrive as a short code in the hash (#signin?error=not_allowed), never as an email.
 */
import { t } from '../lib/i18n.js';
import { el } from '../lib/ui.js';
import { clearPersonalData, syncDrafts, unsentDrafts } from '../lib/store.js';

const ERRORS = ['not_allowed', 'failed', 'unavailable'];

/**
 * Ask the server who is signed in.
 * @returns {Promise<{ email: string } | null | undefined>}  The user, null when signed out, undefined when the API cannot be reached.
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
  const status = el('p', { class: 'status', role: 'status' });
  if (user === undefined) status.textContent = t('signin.unreachable');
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
        if (unsentDrafts().length === 0) {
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
    stage.push(el('p', { class: 'signin__who' }, [t('signin.as'), ' ', el('bdi', {}, [user.email])]), out, el('a', { class: 'btn', href: '#account' }, [t('signin.data')]));
  } else if (user === null) {
    stage.push(
      el('p', { class: 'signin__why' }, [t('signin.why')]),
      el('a', { class: 'btn btn--primary', href: '/api/auth/login' }, [t('signin.in')]),
    );
  }
  stage.push(status, el('a', { class: 'btn', href: '#home' }, [t('signin.back')]));

  root.replaceChildren(
    el('a', { class: 'skip', href: '#main' }, [t('nav.skip')]),
    el('div', { class: 'page' }, [
      el('div', { class: 'frame' }, [
        el('div', { class: 'frame__inner' }, [
          el('header', { class: 'masthead' }, [el('h1', { class: 'masthead__title' }, [t('signin.title')])]),
          el('div', { class: 'stripes', 'aria-hidden': 'true' }),
          el('main', { id: 'main', class: 'stage' }, stage),
        ]),
      ]),
    ]),
  );
}
