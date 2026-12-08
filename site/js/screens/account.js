/**
 * Your data: download everything as one file (the main action here) and a quiet way on to deleting the account.
 * Only a signed-in person sees the actions; the server checks again on every request.
 */
import { exportAccount, getMe } from '../lib/api.js';
import { t } from '../lib/i18n.js';
import { button, el, screen, statusLine } from '../lib/ui.js';

/**
 * Hand a downloaded file to the browser's own download.
 * @param {Blob} blob  The file.
 * @returns {void}
 */
function save(blob) {
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: 'be4now-export.zip' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Draw the screen.
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const status = statusLine();
  const back = el('a', { class: 'btn', href: '#signin' }, [t('account.back')]);
  screen(root, t('account.title'), [status, back], { wide: true, skip: t('nav.skip') });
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
  const get = button(t('account.exportButton'), { tone: 'primary' });
  get.addEventListener('click', async () => {
    get.disabled = true;
    status.textContent = t('account.exporting');
    const res = await exportAccount();
    get.disabled = false;
    if (res.ok) {
      save(res.blob);
      status.textContent = t('account.exported');
    } else {
      status.textContent = res.status === 0 ? t('account.offline') : t('account.exportFailed');
    }
  });
  screen(root, t('account.title'), [
    el('h2', { class: 'section-title' }, [t('account.exportTitle')]),
    el('p', { class: 'data__text' }, [t('account.exportBody')]),
    get,
    status,
    el('a', { class: 'btn', href: '#account-delete' }, [t('account.deleteLink')]),
    back,
  ], { wide: true, skip: t('nav.skip') });
}
