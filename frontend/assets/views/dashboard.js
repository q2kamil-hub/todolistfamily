/**
 * views/dashboard.js — Dashboard: ringkasan angka + Aktivitas Keluarga.
 */
import { gasRequest, getUserNames } from '../api.js';
import { getCurrentUser } from '../auth.js';
import {
  toast, escapeHtml, formatDateTimeJakarta, isOverdue, PRIORITY_LABELS,
} from '../utils.js';

export async function render(root) {
  const expectedHash = location.hash;
  const user = getCurrentUser() || { nama: '', role: 'anggota' };

  root.innerHTML = `
    <section class="card">
      <h2>Halo, ${escapeHtml(user.nama)}</h2>
      <p class="muted">Anda masuk sebagai ${user.role === 'admin' ? 'admin' : 'anggota'}.</p>
    </section>
    <div id="dashboard-body">
      <p class="muted">Memuat ringkasan…</p>
    </div>
  `;

  const body = document.getElementById('dashboard-body');
  try {
    const [res, tasksRes, names] = await Promise.all([
      gasRequest({ action: 'getDashboard' }),
      gasRequest({ action: 'listTasks', payload: { tipe: 'bersama', status: ['todo', 'diambil'] } }),
      getUserNames(),
    ]);
    if (location.hash !== expectedHash) return;
    if (!res.ok || !tasksRes.ok) {
      toast('Gagal memuat dashboard.', 'error');
      body.innerHTML = '<div class="empty-state">Gagal memuat ringkasan.</div>';
      return;
    }
    renderDashboard(body, res.data || {}, tasksRes.data || [], names);
  } catch (err) {
    if (location.hash !== expectedHash) return;
    toast('Tidak dapat menghubungi server.', 'error');
    body.innerHTML = '<div class="empty-state">Tidak dapat memuat ringkasan.</div>';
  }
}

function renderDashboard(container, data, tasks, names) {
  const ringkasan = data.ringkasan || {};
  const aktivitas = data.aktivitas || [];

  container.innerHTML = `
    <section class="stat-grid">
      <div class="stat-card">
        <span class="stat-value">${Number(ringkasan.bersama_terbuka) || 0}</span>
        <span class="stat-label">Tugas bersama terbuka</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">${Number(ringkasan.pribadi_terbuka) || 0}</span>
        <span class="stat-label">Tugas pribadi saya</span>
      </div>
      <div class="stat-card stat-danger">
        <span class="stat-value">${Number(ringkasan.terlambat) || 0}</span>
        <span class="stat-label">Terlambat</span>
      </div>
    </section>
    <section class="card">
      <div class="row-between">
        <h2>Tugas Bersama</h2>
        <a class="text-link" href="#/tasks/bersama">Lihat semua</a>
      </div>
      ${renderSharedTasks(tasks, names)}
    </section>
    <section class="card">
      <h2>Aktivitas Keluarga</h2>
      <p class="muted">Tugas pribadi berbagi (visible) dari semua anggota, 7 hari terakhir.</p>
      ${renderActivity(aktivitas)}
    </section>
    <section class="card">
      <h2>Jalan Pintas</h2>
      <div class="quick-links">
        <a class="button-link" href="#/tasks/bersama">Tugas Bersama</a>
        <a class="button-link" href="#/tasks/pribadi">Tugas Pribadi</a>
        <a class="button-link" href="#/templates">Template Rutin</a>
        <a class="button-link" href="#/achievements">Pencapaian</a>
        <a class="button-link" href="#/task/new">+ Tugas Baru</a>
      </div>
    </section>
  `;
}

function renderSharedTasks(tasks, names) {
  if (!tasks.length) {
    return '<div class="empty-state">Tidak ada tugas bersama yang terbuka.</div>';
  }
  return `
    <div class="task-list">
      ${tasks.map((task) => {
        const badges = [
          `<span class="badge badge-priority-${escapeHtml(task.prioritas)}">${escapeHtml(PRIORITY_LABELS[task.prioritas] || task.prioritas)}</span>`,
          task.status === 'diambil'
            ? `<span class="badge badge-taken">Diambil: ${escapeHtml(names[task.diambil_oleh] || '—')}</span>`
            : '<span class="badge badge-open">Terbuka</span>',
        ];
        if (task.is_recurring_instance) {
          badges.push(`<span class="badge badge-routine">${escapeHtml(task.recurrence_label || 'Rutin')}</span>`);
        }
        if (task.deadline) {
          const label = formatDateTimeJakarta(task.deadline);
          badges.push(isOverdue(task.deadline)
            ? `<span class="badge badge-late">Terlambat · ${escapeHtml(label)}</span>`
            : `<span class="badge badge-deadline">${escapeHtml(label)}</span>`);
        }
        return `
          <a class="task-card" href="#/task/${encodeURIComponent(task.task_id)}">
            <div class="task-title">${escapeHtml(task.judul)}</div>
            <div class="task-badges">${badges.join('')}</div>
          </a>
        `;
      }).join('')}
    </div>
  `;
}

function renderActivity(items) {
  if (!items.length) {
    return '<div class="empty-state">Belum ada aktivitas keluarga.</div>';
  }
  return `
    <ul class="activity-list">
      ${items.map((item) => {
        const label = item.status === 'selesai'
          ? `Selesai pada ${formatDateTimeJakarta(item.waktu)}`
          : 'Tugas baru';
        const cls = item.status === 'selesai' ? 'badge-done' : 'badge-open';
        const owner = item.pemilik_nama || '—';
        return `
          <li class="activity-item">
            <span class="activity-title">${escapeHtml(item.judul)}</span>
            <span class="activity-meta">
              <span class="badge badge-owner">${escapeHtml(owner)}</span>
              <span class="badge ${cls}">${escapeHtml(label)}</span>
            </span>
          </li>
        `;
      }).join('')}
    </ul>
  `;
}
