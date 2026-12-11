/**
 * views/settings.js — Pengaturan: info akun, ganti PIN, logout.
 */
import { gasRequest } from '../api.js';
import { getCurrentUser, clearSession } from '../auth.js';
import { toast, confirmDialog, escapeHtml, networkErrorMessage } from '../utils.js';

export function render(root) {
  const user = getCurrentUser() || { nama: '', role: 'anggota' };

  root.innerHTML = `
    <section class="card">
      <h2>Akun</h2>
      <dl class="info-list">
        <div><dt>Nama</dt><dd>${escapeHtml(user.nama)}</dd></div>
        <div><dt>Peran</dt><dd>${user.role === 'admin' ? 'Admin' : 'Anggota'}</dd></div>
      </dl>
      <a class="button-link" href="#/change-pin">Ganti PIN</a>
    </section>
    <section class="card">
      <h2>Notifikasi Push</h2>
      <p class="muted">
        Notifikasi push sementara ditunda selama aplikasi memakai GitHub Pages.
        Fitur ini memerlukan layanan backend tambahan.
      </p>
    </section>
    <section class="card">
      <h2>Sesi</h2>
      <p class="muted">
        Logout mencabut sesi di perangkat ini saja. Logout semua perangkat
        mencabut seluruh sesi akun Anda di semua perangkat.
      </p>
      <button type="button" id="btn-logout" class="secondary">Logout</button>
      <button type="button" id="btn-logout-all" class="danger">Logout semua perangkat</button>
    </section>
  `;

  document.getElementById('btn-logout').addEventListener('click', async () => {
    if (!(await confirmDialog('Sesi di perangkat ini akan dicabut.', {
      title: 'Logout dari perangkat ini?', confirmLabel: 'Logout',
    }))) return;
    await doLogout('logout', 'Anda telah logout.');
  });

  document.getElementById('btn-logout-all').addEventListener('click', async () => {
    if (!(await confirmDialog('Semua perangkat yang sedang masuk akan diminta login kembali.', {
      title: 'Logout semua perangkat?', confirmLabel: 'Cabut semua sesi', danger: true,
    }))) return;
    await doLogout('logoutAllDevices', 'Semua sesi telah dicabut.');
  });

}

async function doLogout(action, successMessage) {
  try {
    const res = await gasRequest({ action });
    if (!res.ok && res.error !== 'unauthorized') {
      toast('Gagal logout. Coba lagi.', 'error');
      return;
    }
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
    return;
  }
  clearSession();
  toast(successMessage, 'success');
  location.hash = '#/login';
}
