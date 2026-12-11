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
    ${user.role === 'admin' ? `
      <section class="card">
        <h2>Administrasi</h2>
        <p class="muted">Kelola akun anggota keluarga dan reset PIN.</p>
        <a class="button-link" href="#/users">Kelola anggota</a>
      </section>
      <section class="card">
        <h2>Ekspor data</h2>
        <p class="muted">
          File ekspor berisi data keluarga, termasuk hash PIN dan sesi. Simpan
          file secara pribadi dan jangan bagikan ke publik.
        </p>
        <button type="button" class="js-export" data-export="json">Unduh JSON lengkap</button>
        <div class="action-row">
          ${['Users', 'Sessions', 'Tasks', 'TaskTemplates', 'NotificationPrefs'].map((sheet) => `
            <button type="button" class="secondary js-export" data-export="csv" data-sheet="${sheet}">
              CSV ${sheet}
            </button>
          `).join('')}
        </div>
      </section>
    ` : ''}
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

  root.querySelector('#btn-logout').addEventListener('click', async () => {
    if (!(await confirmDialog('Sesi di perangkat ini akan dicabut.', {
      title: 'Logout dari perangkat ini?', confirmLabel: 'Logout',
    }))) return;
    await doLogout('logout', 'Anda telah logout.');
  });

  root.querySelector('#btn-logout-all').addEventListener('click', async () => {
    if (!(await confirmDialog('Semua perangkat yang sedang masuk akan diminta login kembali.', {
      title: 'Logout semua perangkat?', confirmLabel: 'Cabut semua sesi', danger: true,
    }))) return;
    await doLogout('logoutAllDevices', 'Semua sesi telah dicabut.');
  });

  root.querySelectorAll('.js-export').forEach((button) => {
    button.addEventListener('click', () => exportData(button));
  });
}

async function exportData(button) {
  const exportType = button.dataset.export;
  const sheetName = button.dataset.sheet;
  button.disabled = true;
  try {
    const res = await gasRequest({ action: 'exportData' });
    if (!res.ok) {
      toast(res.error === 'forbidden' ? 'Hanya admin yang dapat mengekspor data.' : 'Ekspor data gagal.', 'error');
      return;
    }

    const data = res.data;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    if (exportType === 'json') {
      downloadFile(`todolistfamily-${timestamp}.json`, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
      return;
    }

    const sheet = data && data.sheets && data.sheets[sheetName];
    if (!sheet) {
      toast(`Data sheet ${sheetName} tidak tersedia.`, 'error');
      return;
    }
    const rows = [sheet.headers].concat(sheet.rows || []);
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    downloadFile(`todolistfamily-${sheetName}-${timestamp}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
  } finally {
    button.disabled = false;
  }
}

export function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safeText = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function downloadFile(filename, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type: type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
