/**
 * views/users.js — Manajemen akun keluarga khusus admin.
 */
import { gasRequest } from '../api.js';
import { getCurrentUser, clearSession } from '../auth.js';
import { toast, confirmDialog, escapeHtml, formatDateTimeJakarta, networkErrorMessage } from '../utils.js';

export async function render(root) {
  const expectedHash = location.hash;
  const me = getCurrentUser() || {};
  if (me.role !== 'admin') {
    root.innerHTML = `
      <section class="card">
        <h2>Akses ditolak</h2>
        <p class="muted">Hanya admin yang dapat mengelola akun.</p>
        <a class="button-link" href="#/settings">Kembali ke Pengaturan</a>
      </section>
    `;
    return;
  }

  root.innerHTML = `
    <section class="card">
      <div class="row-between">
        <h2>Kelola anggota</h2>
        <a class="button-link small secondary-link" href="#/settings">Pengaturan</a>
      </div>
      <p class="muted">PIN awal akun baru adalah 1234 dan wajib diganti saat login pertama.</p>
      <form id="user-add-form">
        <label for="user-add-name">Nama anggota</label>
        <input id="user-add-name" name="nama" type="text" maxlength="60" autocomplete="off" required />
        <label for="user-add-role">Peran</label>
        <select id="user-add-role" name="role">
          <option value="anggota">Anggota</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit">Tambah anggota</button>
      </form>
    </section>
    <section class="card" id="user-edit-section" hidden>
      <h2>Edit anggota</h2>
      <form id="user-edit-form">
        <label for="user-edit-name">Nama anggota</label>
        <input id="user-edit-name" name="nama" type="text" maxlength="60" required />
        <label for="user-edit-role">Peran</label>
        <select id="user-edit-role" name="role">
          <option value="anggota">Anggota</option>
          <option value="admin">Admin</option>
        </select>
        <div class="action-row">
          <button type="submit">Simpan perubahan</button>
          <button type="button" class="secondary" id="user-edit-cancel">Batal</button>
        </div>
      </form>
    </section>
    <section class="card">
      <h2>Daftar akun</h2>
      <div id="user-list" class="task-list">
        <p class="muted">Memuat anggota…</p>
      </div>
    </section>
  `;

  root.querySelector('#user-add-form').addEventListener('submit', (event) => {
    addUser(event, root, expectedHash);
  });
  root.querySelector('#user-edit-form').addEventListener('submit', (event) => {
    saveUser(event, root, expectedHash);
  });
  root.querySelector('#user-edit-cancel').addEventListener('click', () => {
    root.querySelector('#user-edit-section').hidden = true;
  });
  root.querySelector('#user-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-user-action]');
    if (button) handleUserAction(button, root, me, expectedHash);
  });

  await loadUsers(root, expectedHash);
}

async function loadUsers(root, expectedHash) {
  const list = root.querySelector('#user-list');
  if (!list) return;
  list.innerHTML = '<p class="muted">Memuat anggota…</p>';
  try {
    const res = await gasRequest({ action: 'listUsers' });
    if (location.hash !== expectedHash || !root.querySelector('#user-list')) return;
    if (!res.ok) {
      list.innerHTML = `<div class="empty-state">${escapeHtml(userErrorMessage(res.error))}</div>`;
      return;
    }

    const users = Array.isArray(res.data) ? res.data : [];
    if (!users.length) {
      list.innerHTML = '<div class="empty-state">Belum ada akun anggota.</div>';
      return;
    }
    const me = getCurrentUser() || {};
    list.innerHTML = users.map((user) => userCard(user, me)).join('');
  } catch (err) {
    if (location.hash !== expectedHash) return;
    list.innerHTML = `<div class="empty-state">${escapeHtml(networkErrorMessage(err, 'Tidak dapat memuat daftar anggota.'))}</div>`;
  }
}

function userCard(user, me) {
  const activeBadge = user.aktif
    ? '<span class="badge badge-open">Aktif</span>'
    : '<span class="badge badge-done">Nonaktif</span>';
  const roleBadge = user.role === 'admin'
    ? '<span class="badge badge-visible">Admin</span>'
    : '<span class="badge badge-private">Anggota</span>';
  const changePinBadge = user.must_change_pin
    ? '<span class="badge badge-deadline">Wajib ganti PIN</span>'
    : '';
  const actions = [
    String(me.user_id) !== String(user.user_id)
      ? `<button type="button" class="secondary" data-user-action="edit" data-id="${escapeHtml(user.user_id)}">Edit</button>`
      : '',
    `<button type="button" class="secondary" data-user-action="reset" data-id="${escapeHtml(user.user_id)}"${user.aktif ? '' : ' disabled'}>Reset PIN</button>`,
    `<button type="button" class="danger" data-user-action="deactivate" data-id="${escapeHtml(user.user_id)}"${user.aktif ? '' : ' disabled'}>Nonaktifkan</button>`,
  ];

  return `
    <article class="task-card template-card">
      <div class="task-title">${escapeHtml(user.nama)}</div>
      <div class="task-badges">${activeBadge}${roleBadge}${changePinBadge}</div>
      <div class="template-meta">
        <span>Dibuat: ${escapeHtml(formatDateTimeJakarta(user.created_at) || '—')}</span>
      </div>
      <div class="action-row">${actions.filter(Boolean).join('')}</div>
    </article>
  `;
}

async function addUser(event, root, expectedHash) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const res = await gasRequest({
      action: 'addUser',
      payload: {
        nama: form.elements.nama.value,
        role: form.elements.role.value,
      },
    });
    if (!res.ok) {
      toast(userErrorMessage(res.error), 'error');
      return;
    }
    form.reset();
    toast(`${res.data.user.nama} ditambahkan. PIN awal 1234 wajib diganti saat login.`, 'success');
    await loadUsers(root, expectedHash);
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
  } finally {
    button.disabled = false;
  }
}

async function saveUser(event, root, expectedHash) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const res = await gasRequest({
      action: 'updateUser',
      payload: {
        user_id: form.dataset.userId,
        nama: form.elements.nama.value,
        role: form.elements.role.value,
      },
    });
    if (!res.ok) {
      toast(userErrorMessage(res.error), 'error');
      return;
    }
    root.querySelector('#user-edit-section').hidden = true;
    toast('Data anggota diperbarui.', 'success');
    await loadUsers(root, expectedHash);
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
  } finally {
    button.disabled = false;
  }
}

async function handleUserAction(button, root, me, expectedHash) {
  const action = button.dataset.userAction;
  const userId = button.dataset.id;
  if (action === 'edit') {
    const res = await gasRequest({ action: 'listUsers' }).catch((err) => {
      toast(networkErrorMessage(err, 'Tidak dapat memuat data anggota.'), 'error');
      return null;
    });
    if (!res || !res.ok) {
      if (res) toast(userErrorMessage(res.error), 'error');
      return;
    }
    const user = (res.data || []).find((item) => item.user_id === userId);
    if (!user) {
      toast('Akun tidak ditemukan. Muat ulang halaman.', 'error');
      return;
    }
    const section = root.querySelector('#user-edit-section');
    const form = root.querySelector('#user-edit-form');
    form.dataset.userId = user.user_id;
    form.elements.nama.value = user.nama;
    form.elements.role.value = user.role;
    section.hidden = false;
    root.querySelector('#user-edit-name').focus();
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const users = await getCurrentUsers(root, expectedHash);
  const target = users && users.find((item) => item.user_id === userId);
  if (!target) return;
  const isSelf = String(me.user_id) === String(userId);

  if (action === 'reset') {
    const confirmed = await confirmDialog(
      `PIN ${target.nama} akan diatur ulang ke 1234 dan semua sesinya dicabut.${isSelf ? ' Anda perlu login kembali dan mengganti PIN.' : ''}`,
      { title: 'Reset PIN?', confirmLabel: 'Reset PIN', danger: true }
    );
    if (!confirmed) return;
    await runUserAction(
      button, root, expectedHash, 'resetPin', { user_id: userId },
      `${target.nama}: PIN direset ke 1234.`, !isSelf
    );
    if (isSelf) {
      clearSession();
      location.hash = '#/login';
    }
    return;
  }

  if (action === 'deactivate') {
    const confirmed = await confirmDialog(
      `Akun ${target.nama} tidak dapat login lagi dan seluruh sesinya akan dicabut.${isSelf ? ' Anda akan logout sekarang.' : ''}`,
      { title: 'Nonaktifkan akun?', confirmLabel: 'Nonaktifkan', danger: true }
    );
    if (!confirmed) return;
    const result = await runUserAction(
      button, root, expectedHash, 'deactivateUser', { user_id: userId },
      `${target.nama} dinonaktifkan.`, !isSelf
    );
    if (result && result.self_deactivated) {
      clearSession();
      location.hash = '#/login';
    }
  }
}

async function getCurrentUsers(root, expectedHash) {
  try {
    const res = await gasRequest({ action: 'listUsers' });
    if (location.hash !== expectedHash) return null;
    if (!res.ok) {
      toast(userErrorMessage(res.error), 'error');
      return null;
    }
    return Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat memuat data anggota.'), 'error');
    return null;
  }
}

async function runUserAction(button, root, expectedHash, action, payload, successMessage, reload = true) {
  button.disabled = true;
  try {
    const res = await gasRequest({ action: action, payload: payload });
    if (!res.ok) {
      toast(userErrorMessage(res.error), 'error');
      return null;
    }
    toast(successMessage, 'success');
    if (reload) await loadUsers(root, expectedHash);
    return res.data || {};
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
    return null;
  } finally {
    button.disabled = false;
  }
}

function userErrorMessage(code) {
  const messages = {
    forbidden: 'Hanya admin yang dapat mengelola akun.',
    user_exists: 'Nama anggota tersebut sudah digunakan.',
    last_admin_required: 'Aksi ditolak karena harus ada minimal satu admin aktif.',
    self_update_not_allowed: 'Admin tidak dapat mengubah nama atau perannya sendiri.',
    validation_error: 'Nama atau peran tidak valid.',
    not_found: 'Akun tidak ditemukan.',
  };
  return messages[code] || 'Permintaan gagal. Coba lagi.';
}
