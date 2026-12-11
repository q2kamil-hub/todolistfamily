/**
 * views/task-detail.js — Detail tugas + aksi sesuai tipe.
 * Bersama: Ambil / Selesai / Reopen / Hapus.
 * Pribadi: Selesai / Reopen / Hapus / Ubah visibilitas (pemilik).
 */
import { gasRequest, getUserNames } from '../api.js';
import { getCurrentUser } from '../auth.js';
import {
  toast,
  networkErrorMessage,
  confirmDialog,
  escapeHtml,
  formatDateTimeJakarta,
  isOverdue,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../utils.js';

const VISIBILITY_LABELS = { privat: 'Privat (hanya saya)', visible: 'Visible (keluarga)' };

export async function render(root, params) {
  const taskId = params && params.id;
  const expectedHash = location.hash;

  root.innerHTML = '<section class="card"><p class="muted">Memuat…</p></section>';
  if (!taskId) {
    showMissing(root);
    return;
  }

  try {
    const [res, names] = await Promise.all([
      gasRequest({ action: 'getTask', payload: { task_id: taskId } }),
      getUserNames(),
    ]);
    if (location.hash !== expectedHash) return;
    if (!res.ok || !res.data || !res.data.task) {
      showMissing(root);
      return;
    }
    renderTask(root, res.data.task, names);
  } catch (err) {
    if (location.hash !== expectedHash) return;
    toast('Tidak dapat menghubungi server.', 'error');
    showMissing(root);
  }
}

function backHash(task) {
  return task.tipe === 'pribadi' ? '#/tasks/pribadi' : '#/tasks/bersama';
}

function showMissing(root) {
  root.innerHTML = `
    <section class="card">
      <h2>Tugas tidak ditemukan</h2>
      <p class="muted">Tugas mungkin sudah dihapus atau tautan tidak valid.</p>
      <a class="text-link" href="#/tasks/bersama">Kembali ke Tugas Bersama</a>
    </section>
  `;
}

function renderTask(root, task, names) {
  const me = getCurrentUser() || {};
  const isPersonal = task.tipe === 'pribadi';
  const isOwner = isPersonal && task.pemilik === me.user_id;
  const overdue = task.status !== 'selesai' && isOverdue(task.deadline);
  const canDelete = task.dibuat_oleh === me.user_id;

  const rows = [
    ['Jenis', isPersonal ? 'Pribadi' : 'Bersama'],
    ['Status', STATUS_LABELS[task.status] || task.status],
    ['Prioritas', PRIORITY_LABELS[task.prioritas] || task.prioritas],
    ['Dibuat oleh', names[task.dibuat_oleh] || '—'],
    ['Dibuat pada', formatDateTimeJakarta(task.dibuat_pada)],
  ];
  if (isPersonal) {
    rows.splice(1, 0, ['Visibilitas', VISIBILITY_LABELS[task.visibilitas] || task.visibilitas]);
  }
  if (task.deadline) {
    rows.splice(3, 0, ['Deadline', formatDateTimeJakarta(task.deadline) + (overdue ? ' (Terlambat)' : '')]);
  }
  if (task.status === 'diambil') {
    rows.push(['Diambil oleh', names[task.diambil_oleh] || '—']);
    rows.push(['Diambil pada', formatDateTimeJakarta(task.diambil_pada)]);
  }
  if (task.status === 'selesai') {
    rows.push(['Selesai oleh', names[task.selesai_oleh] || '—']);
    rows.push(['Selesai pada', formatDateTimeJakarta(task.selesai_pada)]);
  }

  const actions = [];
  if (isPersonal) {
    if (task.status === 'todo') {
      actions.push('<button type="button" data-action="completeTask">Selesai</button>');
    } else if (task.status === 'selesai') {
      actions.push('<button type="button" data-action="reopenTask" class="secondary">Reopen</button>');
    }
    if (isOwner) {
      const nextVisibility = task.visibilitas === 'visible' ? 'privat' : 'visible';
      const label = nextVisibility === 'visible' ? 'Jadikan Visible' : 'Jadikan Privat';
      actions.push(`<button type="button" data-action="setTaskVisibility" data-visibility="${nextVisibility}" class="secondary">${label}</button>`);
    }
  } else if (task.status === 'todo') {
    actions.push('<button type="button" data-action="takeTask">Ambil</button>');
    actions.push('<button type="button" data-action="completeTask" class="secondary">Selesai</button>');
  } else if (task.status === 'diambil') {
    actions.push('<button type="button" data-action="completeTask">Selesai</button>');
  } else if (task.status === 'selesai') {
    actions.push('<button type="button" data-action="reopenTask" class="secondary">Reopen</button>');
  }

  const isRecurring = task.is_recurring_instance === true || task.is_recurring_instance === 'TRUE';
  const canSkip = isRecurring && (!isPersonal || isOwner) &&
    (task.status === 'todo' || task.status === 'diambil');
  if (canSkip) {
    actions.push('<button type="button" data-action="skipOccurrence" class="secondary">Lewati periode ini</button>');
  }

  if (canDelete) {
    actions.push('<button type="button" data-action="deleteTask" class="danger">Hapus</button>');
  }

  const routineBadge = isRecurring
    ? `<span class="badge badge-routine">${escapeHtml(task.recurrence_label || 'Rutin')}${task.occurrence_date ? ' · ' + escapeHtml(task.occurrence_date) : ''}</span>`
    : '';

  root.innerHTML = `
    <section class="card">
      <h2>${escapeHtml(task.judul)}</h2>
      ${overdue ? '<span class="badge badge-late">Terlambat</span>' : ''}
      ${routineBadge}
      <dl class="detail-list">
        ${rows.map(([label, value]) => `
          <div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>
        `).join('')}
      </dl>
      ${task.deskripsi ? `<div class="detail-desc">${escapeHtml(task.deskripsi)}</div>` : ''}
      <div class="action-row" id="action-row">
        ${actions.join('')}
      </div>
      <a class="text-link" href="${backHash(task)}">Kembali</a>
    </section>
  `;

  root.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => handleAction(btn, task, root));
  });
}

function actionErrorMessage(error) {
  switch (error) {
    case 'forbidden':
      return 'Anda tidak berhak melakukan tindakan ini.';
    case 'not_found':
      return 'Tugas tidak ditemukan.';
    case 'validation_error':
      return 'Tindakan tidak valid untuk status tugas saat ini.';
    case 'unauthorized':
    case 'user_inactive':
      return 'Sesi berakhir. Silakan masuk kembali.';
    default:
      return 'Gagal memproses. Coba lagi.';
  }
}

async function handleAction(button, task, root) {
  const action = button.dataset.action;
  const confirmations = {
    completeTask: { title: 'Selesaikan tugas?', message: 'Tandai tugas ini selesai?', confirmLabel: 'Selesaikan' },
    reopenTask: { title: 'Buka kembali tugas?', message: 'Tugas ini akan kembali ke daftar aktif.', confirmLabel: 'Buka kembali' },
    deleteTask: { title: 'Hapus tugas?', message: 'Tindakan ini tidak bisa dibatalkan.', confirmLabel: 'Hapus tugas', danger: true },
    setTaskVisibility: { title: 'Ubah visibilitas?', message: 'Visibilitas tugas ini akan diubah.', confirmLabel: 'Ubah' },
    skipOccurrence: { title: 'Lewati periode ini?', message: 'Tugas ditandai dilewati dan jadwal rutin maju.', confirmLabel: 'Lewati' },
  };
  if (confirmations[action] && !(await confirmDialog(confirmations[action].message, confirmations[action]))) return;

  const payload = { task_id: task.task_id };
  if (action === 'setTaskVisibility') {
    payload.visibilitas = button.dataset.visibility;
  }

  setBusy(root, true);
  try {
    const res = await gasRequest({ action, payload });
    if (!res.ok) {
      const message = action === 'takeTask' && res.error === 'validation_error'
        ? 'Tugas sudah diambil atau tidak lagi terbuka.'
        : actionErrorMessage(res.error);
      toast(message, 'error');
      setBusy(root, false);
      return;
    }
    if (action === 'deleteTask') {
      toast('Tugas dihapus.', 'success');
      location.hash = backHash(task);
      return;
    }
    const messages = {
      takeTask: 'Tugas berhasil diambil.',
      completeTask: 'Tugas ditandai selesai.',
      reopenTask: 'Tugas dibuka kembali.',
      setTaskVisibility: 'Visibilitas tugas diperbarui.',
      skipOccurrence: 'Periode dilewati.',
    };
    toast(messages[action] || 'Berhasil.', 'success');
    render(root, { id: task.task_id });
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
    setBusy(root, false);
  }
}

function setBusy(root, busy) {
  root.querySelectorAll('#action-row button').forEach((btn) => {
    btn.disabled = busy;
  });
}
