/**
 * views/change-pin.js — Ganti PIN (wajib saat must_change_pin, opsional di Settings).
 */
import { gasRequest } from '../api.js';
import { getCurrentUser, setCurrentUser } from '../auth.js';
import { toast, networkErrorMessage } from '../utils.js';

export function render(root) {
  const user = getCurrentUser();

  root.innerHTML = `
    <section class="card auth-card">
      <h2>${user && user.must_change_pin ? 'Buat PIN Baru' : 'Ganti PIN'}</h2>
      ${user && user.must_change_pin ? '<p class="muted">Demi keamanan, ganti PIN bawaan sebelum melanjutkan.</p>' : ''}
      <form id="change-pin-form" novalidate>
        <label for="pin-new">PIN baru</label>
        <input id="pin-new" type="password" inputmode="numeric" pattern="\\d{4,8}" maxlength="8"
               placeholder="4–8 digit" required />
        <label for="pin-confirm">Ulangi PIN baru</label>
        <input id="pin-confirm" type="password" inputmode="numeric" pattern="\\d{4,8}" maxlength="8"
               placeholder="4–8 digit" required />
        <button type="submit" id="change-pin-submit">Simpan PIN</button>
      </form>
    </section>
  `;

  const form = document.getElementById('change-pin-form');
  const pinNew = document.getElementById('pin-new');
  const pinConfirm = document.getElementById('pin-confirm');
  const submit = document.getElementById('change-pin-submit');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = pinNew.value.trim();
    if (!/^\d{4,8}$/.test(pin)) {
      toast('PIN baru harus 4–8 digit angka.', 'error');
      return;
    }
    if (pin !== pinConfirm.value.trim()) {
      toast('PIN baru tidak cocok.', 'error');
      return;
    }
    doChangePin(pin, submit);
  });
}

async function doChangePin(pin, submit) {
  submit.disabled = true;
  submit.textContent = 'Menyimpan…';
  try {
    const res = await gasRequest({ action: 'changePin', payload: { pin_baru: pin } });
    if (!res.ok) {
      if (res.error === 'validation_error') {
        toast('PIN harus 4–8 digit angka.', 'error');
      } else {
        toast('Gagal mengubah PIN. Coba lagi.', 'error');
      }
      return;
    }
    const user = getCurrentUser();
    if (user) {
      setCurrentUser({ ...user, must_change_pin: false });
    }
    toast('PIN berhasil diubah.', 'success');
    location.hash = '#/dashboard';
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
  } finally {
    submit.disabled = false;
    submit.textContent = 'Simpan PIN';
  }
}
