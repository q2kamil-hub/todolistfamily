/**
 * views/achievements.js — Pencapaian tugas selesai per anggota keluarga.
 */
import { gasRequest, getUserNames } from '../api.js';
import { getCurrentUser } from '../auth.js';
import { formatDateTimeJakarta, escapeHtml, toast } from '../utils.js';

export async function render(root, params = {}) {
  const expectedHash = location.hash;
  const selectedUserId = params.userId || '';
  const viewer = getCurrentUser();

  root.innerHTML = `
    <section class="card">
      <h2>Pencapaian Keluarga</h2>
      <p class="muted">Tugas bersama dan pribadi yang terlihat keluarga, serta tugas privat Anda.</p>
      <label for="achievement-member">Anggota</label>
      <select id="achievement-member">
        <option value="">Semua anggota</option>
      </select>
    </section>
    <div id="achievement-list" class="achievement-list">
      <p class="muted">Memuat pencapaian…</p>
    </div>
  `;

  const list = document.getElementById('achievement-list');
  const memberSelect = document.getElementById('achievement-member');

  try {
    const payload = selectedUserId ? { user_id: selectedUserId } : {};
    const [res, ownTasksRes, names] = await Promise.all([
      gasRequest({ action: 'listAchievements', payload }),
      gasRequest({
        action: 'listTasks',
        payload: { tipe: 'pribadi', status: 'selesai', selesai_oleh_me: true },
      }),
      getUserNames(),
    ]);
    if (location.hash !== expectedHash) return;

    Object.keys(names).sort((a, b) => names[a].localeCompare(names[b])).forEach((userId) => {
      const option = document.createElement('option');
      option.value = userId;
      option.textContent = names[userId];
      option.selected = userId === selectedUserId;
      memberSelect.append(option);
    });

    if (!res.ok || !ownTasksRes.ok) {
      toast(res.error === 'not_found' ? 'Anggota tidak ditemukan.' : 'Gagal memuat pencapaian.', 'error');
      list.innerHTML = '<div class="empty-state">Pencapaian tidak dapat dimuat.</div>';
      return;
    }

    const members = res.data && Array.isArray(res.data.members) ? res.data.members : [];
    const ownTasks = Array.isArray(ownTasksRes.data) ? ownTasksRes.data : [];
    mergeOwnPrivateTasks(members, ownTasks, viewer && viewer.user_id, selectedUserId);
    addPersonalVisibility(members, ownTasks);
    renderMembers(list, members, viewer && viewer.user_id);
    memberSelect.addEventListener('change', () => {
      location.hash = memberSelect.value
        ? `#/achievements/${encodeURIComponent(memberSelect.value)}`
        : '#/achievements';
    });
  } catch (err) {
    if (location.hash !== expectedHash) return;
    toast('Tidak dapat menghubungi server.', 'error');
    list.innerHTML = '<div class="empty-state">Tidak dapat memuat pencapaian.</div>';
  }
}

function mergeOwnPrivateTasks(members, tasks, viewerId, selectedUserId) {
  if (!viewerId || (selectedUserId && selectedUserId !== viewerId)) return;
  const member = members.find((item) => item.user_id === viewerId);
  if (!member) return;

  const knownTaskIds = new Set(member.tasks.map((task) => task.task_id));
  tasks.forEach((task) => {
    if (task.tipe !== 'pribadi' || task.pemilik !== viewerId || task.status !== 'selesai') return;
    if (knownTaskIds.has(task.task_id)) return;
    member.tasks.push(task);
    knownTaskIds.add(task.task_id);
  });
  member.tasks.sort((a, b) => (Date.parse(b.selesai_pada) || 0) - (Date.parse(a.selesai_pada) || 0));
}

function addPersonalVisibility(members, ownTasks) {
  const ownTasksById = new Map(ownTasks.map((task) => [task.task_id, task]));
  members.forEach((member) => {
    member.tasks.forEach((task) => {
      if (task.tipe !== 'pribadi') return;
      const ownTask = ownTasksById.get(task.task_id);
      task.visibilitas = ownTask ? ownTask.visibilitas : 'visible';
    });
  });
}

function renderMembers(container, members, viewerId) {
  const populated = members.filter((member) => member.tasks && member.tasks.length);
  if (!populated.length) {
    container.innerHTML = '<div class="empty-state">Belum ada tugas selesai yang dapat ditampilkan.</div>';
    return;
  }

  container.innerHTML = populated.map((member) => `
    <section class="card achievement-member">
      <div class="row-between">
        <h2>${escapeHtml(member.nama)}</h2>
        <span class="achievement-count">${member.tasks.length} selesai</span>
      </div>
      <ul class="achievement-items">
        ${member.tasks.map((task) => renderAchievementTask(task, member, viewerId)).join('')}
      </ul>
    </section>
  `).join('');
}

function renderAchievementTask(task, member, viewerId) {
  const canOpen = task.tipe === 'bersama' || member.user_id === viewerId;
  const title = escapeHtml(task.judul);
  const titleMarkup = canOpen
    ? `<a class="task-title achievement-task-link" href="#/task/${escapeHtml(encodeURIComponent(task.task_id))}">${title}</a>`
    : `<span class="task-title">${title}</span>`;
  const badgeLabel = task.tipe === 'pribadi'
    ? (task.visibilitas === 'privat' ? 'Pribadi · Privat' : 'Pribadi · Visible')
    : 'Bersama';
  const badgeClass = task.tipe === 'pribadi' ? 'badge-visible' : 'badge-open';

  return `
    <li class="achievement-item">
      <div class="achievement-task">
        ${titleMarkup}
        <span class="badge ${badgeClass}">${badgeLabel}</span>
      </div>
      <time class="achievement-date" datetime="${escapeHtml(task.selesai_pada || '')}">
        ${escapeHtml(formatDateTimeJakarta(task.selesai_pada) || 'Waktu tidak tercatat')}
      </time>
    </li>
  `;
}
