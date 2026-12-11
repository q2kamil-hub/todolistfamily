/**
 * views/tasks-pribadi.js — Daftar tugas pribadi milik user login.
 */
import { gasRequest } from '../api.js';
import { toast, escapeHtml, formatDateTimeJakarta, isOverdue, PRIORITY_LABELS } from '../utils.js';

export async function render(root) {
  const expectedHash = location.hash;

  root.innerHTML = `
    <section class="card">
      <div class="row-between">
        <h2>Tugas Pribadi</h2>
        <a class="button-link small" href="#/task/new?tipe=pribadi">+ Tugas</a>
      </div>
      <p class="muted">Tugas milik Anda sendiri. Default visibilitas: privat.</p>
    </section>
    <div id="personal-list" class="task-list">
      <p class="muted">Memuat…</p>
    </div>
  `;

  const list = document.getElementById('personal-list');
  try {
    const res = await gasRequest({ action: 'listTasks', payload: { tipe: 'pribadi', status: ['todo'] } });
    if (location.hash !== expectedHash) return;
    if (!res.ok) {
      toast('Gagal memuat tugas pribadi.', 'error');
      list.innerHTML = '<div class="empty-state">Gagal memuat tugas.</div>';
      return;
    }
    renderList(list, res.data || []);
  } catch (err) {
    if (location.hash !== expectedHash) return;
    toast('Tidak dapat menghubungi server.', 'error');
    list.innerHTML = '<div class="empty-state">Tidak dapat memuat tugas.</div>';
  }
}

function renderList(container, tasks) {
  if (!tasks.length) {
    container.innerHTML = '<div class="empty-state">Belum ada tugas pribadi aktif.</div>';
    return;
  }
  container.innerHTML = tasks.map(taskCard).join('');
}

function taskCard(task) {
  const overdue = isOverdue(task.deadline);
  const badges = [
    `<span class="badge badge-priority-${escapeHtml(task.prioritas)}">${escapeHtml(PRIORITY_LABELS[task.prioritas] || task.prioritas)}</span>`,
    task.visibilitas === 'visible'
      ? '<span class="badge badge-visible">Visible</span>'
      : '<span class="badge badge-private">Privat</span>',
  ];
  if (task.is_recurring_instance === true || task.is_recurring_instance === 'TRUE') {
    badges.push(`<span class="badge badge-routine">${escapeHtml(task.recurrence_label || 'Rutin')}</span>`);
  }
  if (task.deadline) {
    const label = formatDateTimeJakarta(task.deadline);
    badges.push(
      overdue
        ? `<span class="badge badge-late">Terlambat · ${escapeHtml(label)}</span>`
        : `<span class="badge badge-deadline">${escapeHtml(label)}</span>`
    );
  }

  return `
    <a class="task-card" href="#/task/${encodeURIComponent(task.task_id)}">
      <div class="task-title">${escapeHtml(task.judul)}</div>
      <div class="task-badges">${badges.join('')}</div>
    </a>
  `;
}
