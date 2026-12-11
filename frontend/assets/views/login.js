/**
 * views/login.js — Halaman masuk: dropdown nama + PIN.
 */
import { gasRequest } from '../api.js';
import { setToken, setCurrentUser, setSessionChecked } from '../auth.js';
import { toast, escapeHtml, networkErrorMessage } from '../utils.js';

export function render(root) {
  root.innerHTML = `
    <section class="card auth-card">
      <h2>Masuk</h2>
      <form id="login-form" novalidate>
        <label for="login-user">Nama</label>
        <select id="login-user" required disabled>
          <option value="">Memuat daftar anggota…</option>
        </select>
        <label for="login-pin">PIN</label>
        <input id="login-pin" type="password" inputmode="numeric" autocomplete="current-password"
               pattern="\\d{4,8}" maxlength="8" placeholder="4–8 digit" required />
        <button type="submit" id="login-submit" disabled>Masuk</button>
      </form>
      <p class="muted">Belum punya akses? Hubungi admin keluarga.</p>
    </section>
  `;

  const form = document.getElementById('login-form');
  const select = document.getElementById('login-user');
  const pinInput = document.getElementById('login-pin');
  const submit = document.getElementById('login-submit');

  loadUsers(select, submit);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nama = select.value;
    const pin = pinInput.value.trim();
    if (!nama) {
      toast('Pilih nama terlebih dahulu.', 'error');
      return;
    }
    if (!/^\d{4,8}$/.test(pin)) {
      toast('PIN harus 4–8 digit angka.', 'error');
      return;
    }
    doLogin(nama, pin, submit);
  });
}

async function loadUsers(select, submit) {
  try {
    const res = await gasRequest({ action: 'getUsers', auth: false });
    if (!res.ok) throw new Error(res.error || 'getUsers_failed');
    const users = res.data || [];
    if (!users.length) {
      select.innerHTML = '<option value="">Tidak ada anggota aktif</option>';
      return;
    }
    select.innerHTML = users
      .map((u) => `<option value="${escapeHtml(u.nama)}">${escapeHtml(u.nama)}${u.role === 'admin' ? ' (admin)' : ''}</option>`)
      .join('');
    select.disabled = false;
    submit.disabled = false;
  } catch (err) {
    const spreadsheetNotConfigured = err && err.message === 'spreadsheet_not_configured';
    select.innerHTML = `<option value="">${spreadsheetNotConfigured ? 'GAS belum dikonfigurasi' : 'Gagal memuat anggota'}</option>`;
    toast(
      spreadsheetNotConfigured
        ? 'GAS belum terhubung ke spreadsheet. Periksa Script Property SPREADSHEET_ID.'
        : 'Gagal memuat daftar anggota. Periksa koneksi.',
      'error',
      spreadsheetNotConfigured ? 6000 : 3200
    );
  }
}

async function doLogin(nama, pin, submit) {
  submit.disabled = true;
  submit.textContent = 'Memeriksa…';
  try {
    const res = await gasRequest({ action: 'login', payload: { nama, pin }, auth: false });
    if (!res.ok) {
      if (res.error === 'unauthorized') {
        toast('PIN salah. Coba lagi.', 'error');
      } else if (res.error === 'validation_error') {
        toast('Lengkapi nama dan PIN.', 'error');
      } else {
        toast('Gagal masuk. Coba lagi.', 'error');
      }
      return;
    }
    setToken(res.data.token);
    setCurrentUser(res.data.user);
    setSessionChecked(true);
    location.hash = res.data.user.must_change_pin ? '#/change-pin' : '#/dashboard';
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
  } finally {
    submit.disabled = false;
    submit.textContent = 'Masuk';
  }
}
