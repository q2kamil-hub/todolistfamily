/**
 * views/tasks-bersama.js — Daftar tugas bersama yang belum selesai.
 */
import { gasRequest, getUserNames } from '../api.js';
import { toast, escapeHtml, formatDateTimeJakarta, isOverdue, PRIORITY_LABELS } from '../utils.js';

export async function render(root) {
  const expectedHash = location.hash;

  root.innerHTML = `
    <section class="card">
      <div class="row-between">
        <h2>Tugas Bersama</h2>
        <a class="button-link small" href="#/task/new">+ Tugas</a>
      </div>
      <p class="muted">Tugas yang bisa diambil dan dikerjakan bersama anggota keluarga.</p>
    </section>
    <div id="task-list" class="task-list">
      <p class="muted">Memuat…</p>
    </div>
  `;

  const list = document.getElementById('task-list');
  try {
    const [res, names] = await Promise.all([
      gasRequest({ action: 'listTasks', payload: { tipe: 'bersama', status: ['todo', 'diambil'] } }),
      getUserNames(),
    ]);
    if (location.hash !== expectedHash) return;
    if (!res.ok) {
      toast('Gagal memuat tugas bersama.', 'error');
      list.innerHTML = '<div class="empty-state">Gagal memuat tugas.</div>';
      return;
    }
    renderList(list, res.data || [], names);
  } catch (err) {
    if (location.hash !== expectedHash) return;
    toast('Tidak dapat menghubungi server.', 'error');
    list.innerHTML = '<div class="empty-state">Tidak dapat memuat tugas.</div>';
  }
}

function renderList(container, tasks, names) {
  if (!tasks.length) {
    container.innerHTML = '<div class="empty-state">Belum ada tugas bersama. Tekan “+ Tugas” untuk membuat.</div>';
    return;
  }
  container.innerHTML = tasks.map((t) => taskCard(t, names)).join('');
}

function taskCard(task, names) {
  const overdue = isOverdue(task.deadline);
  const badges = [
    `<span class="badge badge-priority-${escapeHtml(task.prioritas)}">${escapeHtml(PRIORITY_LABELS[task.prioritas] || task.prioritas)}</span>`,
  ];

  if (task.is_recurring_instance === true || task.is_recurring_instance === 'TRUE') {
    badges.push(`<span class="badge badge-routine">${escapeHtml(task.recurrence_label || 'Rutin')}</span>`);
  }

  if (task.status === 'diambil') {
    const who = names[task.diambil_oleh] || '—';
    badges.push(`<span class="badge badge-taken">Diambil: ${escapeHtml(who)}</span>`);
  } else {
    badges.push('<span class="badge badge-open">Terbuka</span>');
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
