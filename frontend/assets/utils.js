/**
 * utils.js — Utilitas kecil bersama: toast, konfirmasi, escape HTML.
 */

export function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

export function toast(message, type = 'info', timeout = 3200) {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    root.className = 'toast-root';
    root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);
  }

  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  root.appendChild(el);

  requestAnimationFrame(() => el.classList.add('show'));

  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 200);
  }, timeout);
}

export function networkErrorMessage(error, fallback) {
  return error && error.code === 'offline'
    ? 'Sedang offline. Tindakan tidak dikirim.'
    : fallback;
}

export function confirmDialog(message, options = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog';

    const content = document.createElement('div');
    content.className = 'dialog-content';

    const title = document.createElement('h2');
    title.className = 'dialog-title';
    title.textContent = options.title || 'Konfirmasi';

    const description = document.createElement('p');
    description.className = 'dialog-message';
    description.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'dialog-actions';

    const confirmButton = document.createElement('button');
    confirmButton.type = 'submit';
    confirmButton.value = 'confirm';
    confirmButton.className = options.danger ? 'danger' : '';
    confirmButton.textContent = options.confirmLabel || 'Lanjutkan';

    const cancelButton = document.createElement('button');
    cancelButton.type = 'submit';
    cancelButton.value = 'cancel';
    cancelButton.className = 'secondary';
    cancelButton.textContent = options.cancelLabel || 'Batal';

    const form = document.createElement('form');
    form.method = 'dialog';
    form.className = 'dialog-form';
    actions.append(confirmButton, cancelButton);
    content.append(title, description, actions);
    form.append(content);
    dialog.append(form);
    dialog.setAttribute('aria-labelledby', 'app-dialog-title');
    title.id = 'app-dialog-title';

    if (typeof dialog.showModal !== 'function') {
      resolve(window.confirm(message));
      return;
    }

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close('cancel');
    });
    dialog.addEventListener('close', () => {
      const confirmed = dialog.returnValue === 'confirm';
      dialog.remove();
      resolve(confirmed);
    }, { once: true });

    document.body.append(dialog);
    dialog.showModal();
    cancelButton.focus();
  });
}

/**
 * formatJakarta — Format tanggal/jam dengan zona waktu Asia/Jakarta.
 */
export function formatJakarta(iso, options = {}) {
  if (!iso) return '';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...options }).format(date);
}

export function formatDateTimeJakarta(iso) {
  return formatJakarta(iso, { dateStyle: 'medium', timeStyle: 'short' });
}

export function isOverdue(iso) {
  if (!iso) return false;
  const date = new Date(iso);
  return !isNaN(date.getTime()) && date.getTime() < Date.now();
}

/**
 * jakartaInputToIso — Konversi nilai <input type="datetime-local">
 * (YYYY-MM-DDTHH:mm) yang dimaksudkan sebagai waktu Asia/Jakarta ke ISO 8601.
 */
export function jakartaInputToIso(value) {
  if (!value) return '';
  const date = new Date(`${value}:00+07:00`);
  if (isNaN(date.getTime())) return '';
  return date.toISOString();
}

export const PRIORITY_LABELS = { low: 'Rendah', normal: 'Normal', high: 'Tinggi' };
export const STATUS_LABELS = { todo: 'Terbuka', diambil: 'Diambil', selesai: 'Selesai', skipped: 'Dilewati' };
