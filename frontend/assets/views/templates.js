/**
 * views/templates.js — Daftar template tugas rutin (aktif & pause).
 */
import { gasRequest, getUserNames } from '../api.js';
import { getCurrentUser } from '../auth.js';
import { toast, confirmDialog, escapeHtml, networkErrorMessage } from '../utils.js';

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function recurrenceLabel(tpl) {
  if (tpl.recurrence_type === 'harian') {
    const n = Number(tpl.interval) || 1;
    return n === 1 ? 'Rutin harian' : `Rutin tiap ${n} hari`;
  }
  if (tpl.recurrence_type === 'mingguan') {
    const days = Array.isArray(tpl.days_of_week) ? tpl.days_of_week : [];
    const names = days.map((d) => DAY_NAMES[d]).filter(Boolean).join(', ');
    return `Rutin mingguan · ${names || '—'}`;
  }
  if (tpl.recurrence_type === 'bulanan') {
    if (tpl.monthly_mode === 'nth_weekday') {
      return `Rutin bulanan · ${DAY_NAMES[Number(tpl.monthly_weekday)] || '—'} ke-${tpl.monthly_nth}`;
    }
    return `Rutin bulanan · tanggal ${tpl.monthly_day}`;
  }
  return 'Rutin';
}

function formatDateOnly(dateStr) {
  if (!dateStr) return '—';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(`${parts[0]}-${parts[1]}-${parts[2]}T00:00:00+07:00`);
  if (isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', dateStyle: 'medium',
  }).format(date);
}

export async function render(root) {
  const expectedHash = location.hash;
  const me = getCurrentUser() || {};

  root.innerHTML = `
    <section class="card">
      <div class="row-between">
        <h2>Template Rutin</h2>
        <a class="button-link small" href="#/template/new">+ Template</a>
      </div>
      <p class="muted">Jadwal tugas berulang. Instance dibuat otomatis saat jatuh tempo.</p>
    </section>
    ${me.role === 'admin' ? `
      <section class="card">
        <h3 class="card-subtitle">Jalankan Jadwal</h3>
        <p class="muted">Buat instance untuk template yang sudah jatuh tempo. Biasanya berjalan otomatis tiap 15 menit.</p>
        <button type="button" id="btn-run-due" class="secondary">Jalankan sekarang</button>
      </section>
    ` : ''}
    <div id="template-list" class="task-list">
      <p class="muted">Memuat…</p>
    </div>
  `;

  const runBtn = document.getElementById('btn-run-due');
  if (runBtn) {
    runBtn.addEventListener('click', async () => {
      runBtn.disabled = true;
      runBtn.textContent = 'Menjalankan…';
      try {
        const res = await gasRequest({ action: 'ensureDueTasks' });
        if (!res.ok) {
          toast(res.error === 'forbidden' ? 'Hanya admin yang dapat menjalankan jadwal.' : 'Gagal menjalankan jadwal.', 'error');
          return;
        }
        const count = (res.data && res.data.created ? res.data.created.length : 0);
        toast(count ? `${count} tugas rutin dibuat.` : 'Tidak ada template yang jatuh tempo.', 'success');
        if (count) render(root);
      } catch (err) {
        toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Jalankan sekarang';
      }
    });
  }

  const list = document.getElementById('template-list');
  try {
    const [res, names] = await Promise.all([
      gasRequest({ action: 'listTemplates' }),
      getUserNames(),
    ]);
    if (location.hash !== expectedHash) return;
    if (!res.ok) {
      toast('Gagal memuat template.', 'error');
      list.innerHTML = '<div class="empty-state">Gagal memuat template.</div>';
      return;
    }
    const templates = res.data || [];
    if (!templates.length) {
      list.innerHTML = '<div class="empty-state">Belum ada template rutin. Tekan “+ Template” untuk membuat.</div>';
      return;
    }
    list.innerHTML = templates.map((tpl) => templateCard(tpl, names, me)).join('');

    list.querySelectorAll('[data-template-action]').forEach((btn) => {
      btn.addEventListener('click', () => handleAction(btn, root));
    });
  } catch (err) {
    if (location.hash !== expectedHash) return;
    toast('Tidak dapat menghubungi server.', 'error');
    list.innerHTML = '<div class="empty-state">Tidak dapat memuat template.</div>';
  }
}

function templateCard(tpl, names, me) {
  const mine = tpl.created_by === me.user_id;
  const statusBadge = tpl.active
    ? '<span class="badge badge-open">Aktif</span>'
    : '<span class="badge badge-done">Pause</span>';
  const typeBadge = tpl.tipe === 'pribadi'
    ? '<span class="badge badge-private">Pribadi</span>'
    : '<span class="badge badge-open">Bersama</span>';

  const actions = [];
  if (mine) {
    actions.push(`<button type="button" class="secondary" data-template-action="${tpl.active ? 'pauseTemplate' : 'resumeTemplate'}" data-id="${escapeHtml(tpl.template_id)}">${tpl.active ? 'Pause' : 'Resume'}</button>`);
    actions.push(`<a class="button-link small secondary-link" href="#/template/${encodeURIComponent(tpl.template_id)}">Edit</a>`);
    actions.push(`<button type="button" class="danger" data-template-action="deleteTemplate" data-id="${escapeHtml(tpl.template_id)}">Hapus</button>`);
  }

  return `
    <article class="task-card template-card">
      <div class="task-title">${escapeHtml(tpl.judul)}</div>
      <div class="task-badges">
        ${statusBadge}
        ${typeBadge}
        <span class="badge badge-deadline">${escapeHtml(recurrenceLabel(tpl))}</span>
      </div>
      <div class="template-meta">
        <span>Berikutnya: ${escapeHtml(formatDateOnly(tpl.next_due))}</span>
        <span>Dibuat: ${escapeHtml(names[tpl.created_by] || '—')}</span>
        ${tpl.deadline_time ? `<span>Jam: ${escapeHtml(tpl.deadline_time)} WIB</span>` : ''}
      </div>
      ${actions.length ? `<div class="action-row">${actions.join('')}</div>` : ''}
    </article>
  `;
}

async function handleAction(button, root) {
  const action = button.dataset.templateAction;
  const templateId = button.dataset.id;

  if (action === 'deleteTemplate' && !(await confirmDialog(
    'Instance yang sedang terbuka tetap ada.',
    { title: 'Hapus template?', confirmLabel: 'Hapus template', danger: true }
  ))) return;

  button.disabled = true;
  try {
    const res = await gasRequest({ action, payload: { template_id: templateId } });
    if (!res.ok) {
      toast(res.error === 'forbidden' ? 'Anda tidak berhak mengubah template ini.' : 'Gagal memproses template.', 'error');
      return;
    }
    if (action === 'deleteTemplate') {
      toast('Template dihapus.', 'success');
    } else if (action === 'pauseTemplate') {
      toast('Template dijeda.', 'success');
    } else {
      toast('Template dilanjutkan.', 'success');
    }
    render(root);
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
  } finally {
    button.disabled = false;
  }
}
