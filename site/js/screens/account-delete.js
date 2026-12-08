/**
 * Delete my account: its own screen, so the person reads what goes and what may remain before the one danger
 * button. No timer, no typing barrier; "Keep my account" is as large as the danger button.
 * After the server confirms, this device's words are removed too.
 */
import { deleteAccount, getMe } from '../lib/api.js';
import { t } from '../lib/i18n.js';
import { clearPersonalData } from '../lib/store.js';
import { button, el, screen, statusLine } from '../lib/ui.js';

/**
 * @param {string[]} keys  Translation keys under "delete.".
 * @returns {HTMLElement}  A list of those lines.
 */
function list(keys) {
  return el('ul', { class: 'data__list' }, keys.map((k) => el('li', {}, [t(`delete.${k}`)])));
}

/**
 * Draw the screen.
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const status = statusLine();
  const keep = el('a', { class: 'btn btn--primary', href: '#account' }, [t('delete.keep')]);
  screen(root, t('delete.title'), [status, keep], { wide: true, skip: t('nav.skip') });
  const me = await getMe();
  if (me.status === 401) {
    status.textContent = t('account.signedOut');
    status.after(el('a', { class: 'btn btn--primary', href: '#signin' }, [t('home.signin')]));
    return;
  }
  if (!me.ok) {
    status.textContent = t('account.offline');
    return;
  }
  const go = button(t('delete.button'), { tone: 'danger' });
  go.addEventListener('click', async () => {
    go.disabled = true;
    status.textContent = t('delete.working');
    const res = await deleteAccount();
    if (!res.ok) {
      go.disabled = false;
      status.textContent = res.status === 0 ? t('account.offline') : t('delete.failed');
      return;
    }
    await clearPersonalData();
    history.replaceState(null, '', '#delete-done');
    screen(root, t('delete.title'), [
      el('p', { class: 'data__text', role: 'status' }, [t('delete.done')]),
      el('a', { class: 'btn btn--primary', href: '#home' }, [t('delete.home')]),
    ], { wide: true, skip: t('nav.skip') });
  });
  screen(root, t('delete.title'), [
    el('p', { class: 'data__text' }, [t('delete.intro')]),
    el('h2', { class: 'section-title' }, [t('delete.removes')]),
    list(['r1', 'r2', 'r3', 'device']),
    el('h2', { class: 'section-title' }, [t('delete.remains')]),
    list(['m1', 'm2']),
    el('a', { class: 'btn', href: '#account' }, [t('delete.first')]),
    keep,
    go,
    status,
  ], { wide: true, skip: t('nav.skip') });
}
