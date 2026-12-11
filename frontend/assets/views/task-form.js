/**
 * views/task-form.js — Form buat tugas (bersama/pribadi) dan template rutin.
 * render(): tugas sekali jalan (#/task/new).
 * renderTemplate(): buat/edit template rutin (#/template/new, #/template/:id).
 */
import { gasRequest } from '../api.js';
import { getCurrentUser } from '../auth.js';
import { toast, jakartaInputToIso, networkErrorMessage } from '../utils.js';
import { DAY_NAMES } from './templates.js';

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];

function dayCheckboxes(selected) {
  const chosen = Array.isArray(selected) ? selected.map(Number) : [];
  return DOW_ORDER.map((d) => `
    <label class="dow-chip">
      <input type="checkbox" name="dow" value="${d}"${chosen.indexOf(d) >= 0 ? ' checked' : ''} />
      <span>${DAY_NAMES[d]}</span>
    </label>
  `).join('');
}

function baseFields(preset) {
  const presetTipe = preset.tipe === 'pribadi' ? 'pribadi' : 'bersama';
  return `
    <label for="f-judul">Judul</label>
    <input id="f-judul" type="text" maxlength="200" placeholder="Contoh: Cuci mobil" required />

    <label for="f-deskripsi">Deskripsi (opsional)</label>
    <textarea id="f-deskripsi" rows="3" maxlength="2000" placeholder="Detail tambahan…"></textarea>

    <label for="f-tipe">Jenis</label>
    <select id="f-tipe">
      <option value="bersama"${presetTipe === 'bersama' ? ' selected' : ''}>Bersama</option>
      <option value="pribadi"${presetTipe === 'pribadi' ? ' selected' : ''}>Pribadi</option>
    </select>

    <div id="visibility-fields"${presetTipe === 'pribadi' ? '' : ' hidden'}>
      <label for="f-visibilitas">Visibilitas</label>
      <select id="f-visibilitas">
        <option value="privat" selected>Privat (hanya saya)</option>
        <option value="visible">Visible (terlihat keluarga di Dashboard)</option>
      </select>
    </div>

    <label for="f-prioritas">Prioritas</label>
    <select id="f-prioritas">
      <option value="normal" selected>Normal</option>
      <option value="low">Rendah</option>
      <option value="high">Tinggi</option>
    </select>
  `;
}

function routineFields() {
  return `
    <label for="f-rutin">Rutin</label>
    <select id="f-rutin">
      <option value="tidak" selected>Tidak berulang</option>
      <option value="harian">Harian</option>
      <option value="mingguan">Mingguan</option>
      <option value="bulanan">Bulanan</option>
    </select>

    <div id="routine-fields" hidden>
      <div id="routine-harian" hidden>
        <label for="f-interval">Setiap berapa hari</label>
        <input id="f-interval" type="number" min="1" max="365" value="1" />
      </div>

      <div id="routine-mingguan" hidden>
        <label>Hari (boleh lebih dari satu)</label>
        <div class="dow-grid" id="dow-grid">${dayCheckboxes([])}</div>
      </div>

      <div id="routine-bulanan" hidden>
        <label for="f-monthly-mode">Mode bulanan</label>
        <select id="f-monthly-mode">
          <option value="tanggal" selected>Tanggal tetap</option>
          <option value="nth_weekday">Hari ke-n</option>
        </select>
        <div id="monthly-tanggal">
          <label for="f-monthly-day">Tanggal (1–31)</label>
          <input id="f-monthly-day" type="number" min="1" max="31" value="1" />
        </div>
        <div id="monthly-nth" hidden>
          <label for="f-monthly-nth">Minggu ke-</label>
          <select id="f-monthly-nth">
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5</option>
          </select>
          <label for="f-monthly-weekday">Hari</label>
          <select id="f-monthly-weekday">
            ${DAY_NAMES.map((name, idx) => `<option value="${idx}">${name}</option>`).join('')}
          </select>
        </div>
      </div>

      <label class="checkbox-row" for="f-has-deadline">
        <input id="f-has-deadline" type="checkbox" /> Ada deadline (jam tetap)
      </label>
      <div id="deadline-time-fields" hidden>
        <label for="f-deadline-time">Jam deadline (WIB)</label>
        <input id="f-deadline-time" type="time" />
      </div>

      <label for="f-start-date">Tanggal mulai</label>
      <input id="f-start-date" type="date" />
      <label for="f-end-date">Tanggal berakhir (opsional)</label>
      <input id="f-end-date" type="date" />
    </div>
  `;
}

function deadlineOnceField() {
  return `
    <label class="checkbox-row" for="f-has-deadline-once">
      <input id="f-has-deadline-once" type="checkbox" /> Ada deadline
    </label>
    <div id="deadline-once-fields" hidden>
      <label for="f-deadline">Deadline (WIB)</label>
      <input id="f-deadline" type="datetime-local" />
    </div>
  `;
}

export function render(root, params, query) {
  const presetTipe = query && query.tipe === 'pribadi' ? 'pribadi' : 'bersama';

  root.innerHTML = `
    <section class="card">
      <h2>Buat Tugas</h2>
      <form id="task-form" novalidate>
        ${baseFields({ tipe: presetTipe })}
        ${deadlineOnceField()}
        ${routineFields()}
        <button type="submit" id="task-submit">Simpan</button>
        <a class="text-link" id="cancel-link" href="#/tasks/${presetTipe === 'pribadi' ? 'pribadi' : 'bersama'}">Batal</a>
      </form>
      <a class="text-link" href="#/templates">Kelola template rutin</a>
    </section>
  `;

  wireCommon(root);
  wireOnceDeadline(root);
  wireRoutine(root);

  const form = document.getElementById('task-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitTaskForm(root);
  });
}

export async function renderTemplate(root, params) {
  const templateId = params && params.id;
  const me = getCurrentUser() || {};

  root.innerHTML = `
    <section class="card">
      <h2>${templateId ? 'Edit Template Rutin' : 'Buat Template Rutin'}</h2>
      <p class="muted">Memuat…</p>
    </section>
  `;

  let existing = null;
  if (templateId) {
    try {
      const res = await gasRequest({ action: 'listTemplates' });
      if (!res.ok) {
        toast('Gagal memuat template.', 'error');
        return;
      }
      existing = (res.data || []).find((t) => t.template_id === templateId) || null;
    } catch (err) {
      toast('Tidak dapat menghubungi server.', 'error');
      return;
    }
    if (!existing) {
      root.innerHTML = `
        <section class="card">
          <h2>Template tidak ditemukan</h2>
          <a class="text-link" href="#/templates">Kembali ke Template</a>
        </section>
      `;
      return;
    }
    if (existing.created_by !== me.user_id) {
      root.innerHTML = `
        <section class="card">
          <h2>Tidak berhak</h2>
          <p class="muted">Hanya pembuat template yang dapat mengeditnya.</p>
          <a class="text-link" href="#/templates">Kembali ke Template</a>
        </section>
      `;
      return;
    }
  }

  root.innerHTML = `
    <section class="card">
      <h2>${templateId ? 'Edit Template Rutin' : 'Buat Template Rutin'}</h2>
      <form id="template-form" novalidate>
        ${baseFields({ tipe: existing ? existing.tipe : 'bersama' })}
        ${routineFields()}
        <button type="submit" id="template-submit">${templateId ? 'Simpan Perubahan' : 'Simpan Template'}</button>
        <a class="text-link" href="#/templates">Batal</a>
      </form>
    </section>
  `;

  wireCommon(root);
  wireRoutine(root);
  prefillTemplate(root, existing);

  const form = document.getElementById('template-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitTemplateForm(root, existing);
  });
}

function wireCommon(root) {
  const tipe = document.getElementById('f-tipe');
  const visibilityFields = document.getElementById('visibility-fields');
  const cancelLink = document.getElementById('cancel-link');

  function syncTipe() {
    const isPribadi = tipe.value === 'pribadi';
    if (visibilityFields) visibilityFields.hidden = !isPribadi;
    if (cancelLink) cancelLink.href = isPribadi ? '#/tasks/pribadi' : '#/tasks/bersama';
  }
  syncTipe();
  tipe.addEventListener('change', syncTipe);
}

function wireOnceDeadline(root) {
  const hasDeadline = document.getElementById('f-has-deadline-once');
  const fields = document.getElementById('deadline-once-fields');
  if (!hasDeadline) return;
  hasDeadline.addEventListener('change', () => {
    fields.hidden = !hasDeadline.checked;
    if (!hasDeadline.checked) document.getElementById('f-deadline').value = '';
  });
}

function wireRoutine(root) {
  const rutin = document.getElementById('f-rutin');
  if (!rutin) return;

  const routineFieldsEl = document.getElementById('routine-fields');
  const harian = document.getElementById('routine-harian');
  const mingguan = document.getElementById('routine-mingguan');
  const bulanan = document.getElementById('routine-bulanan');
  const monthlyMode = document.getElementById('f-monthly-mode');
  const monthlyTanggal = document.getElementById('monthly-tanggal');
  const monthlyNth = document.getElementById('monthly-nth');
  const hasDeadline = document.getElementById('f-has-deadline');
  const deadlineTimeFields = document.getElementById('deadline-time-fields');
  const onceFields = document.getElementById('deadline-once-fields');
  const onceCheckbox = document.getElementById('f-has-deadline-once');

  function syncRutin() {
    const value = rutin.value;
    const isRoutine = value !== 'tidak';
    routineFieldsEl.hidden = !isRoutine;
    harian.hidden = value !== 'harian';
    mingguan.hidden = value !== 'mingguan';
    bulanan.hidden = value !== 'bulanan';
    if (onceFields) onceFields.hidden = isRoutine || !(onceCheckbox && onceCheckbox.checked);
    if (onceCheckbox) onceCheckbox.closest('.checkbox-row').hidden = isRoutine;
  }

  function syncMonthly() {
    const isTanggal = monthlyMode.value === 'tanggal';
    monthlyTanggal.hidden = !isTanggal;
    monthlyNth.hidden = isTanggal;
  }

  rutin.addEventListener('change', syncRutin);
  monthlyMode.addEventListener('change', syncMonthly);
  hasDeadline.addEventListener('change', () => {
    deadlineTimeFields.hidden = !hasDeadline.checked;
  });
  if (onceCheckbox) {
    onceCheckbox.addEventListener('change', () => {
      onceFields.hidden = !onceCheckbox.checked;
    });
  }

  syncRutin();
  syncMonthly();
}

function prefillTemplate(root, tpl) {
  if (!tpl) {
    const rutin = document.getElementById('f-rutin');
    rutin.value = 'harian';
    rutin.dispatchEvent(new Event('change'));
    document.getElementById('f-start-date').value = '';
    return;
  }
  document.getElementById('f-judul').value = tpl.judul || '';
  document.getElementById('f-deskripsi').value = tpl.deskripsi || '';
  document.getElementById('f-tipe').value = tpl.tipe === 'pribadi' ? 'pribadi' : 'bersama';
  document.getElementById('f-visibilitas').value = tpl.visibilitas === 'visible' ? 'visible' : 'privat';
  document.getElementById('f-prioritas').value = tpl.prioritas || 'normal';
  document.getElementById('visibility-fields').hidden = tpl.tipe !== 'pribadi';

  const rutin = document.getElementById('f-rutin');
  rutin.value = tpl.recurrence_type || 'harian';
  document.getElementById('f-interval').value = Number(tpl.interval) || 1;

  const chosen = Array.isArray(tpl.days_of_week) ? tpl.days_of_week.map(Number) : [];
  root.querySelectorAll('input[name="dow"]').forEach((cb) => {
    cb.checked = chosen.indexOf(Number(cb.value)) >= 0;
  });

  document.getElementById('f-monthly-mode').value = tpl.monthly_mode === 'nth_weekday' ? 'nth_weekday' : 'tanggal';
  if (tpl.monthly_day) document.getElementById('f-monthly-day').value = tpl.monthly_day;
  if (tpl.monthly_nth) document.getElementById('f-monthly-nth').value = String(tpl.monthly_nth);
  if (tpl.monthly_weekday !== '' && tpl.monthly_weekday !== undefined && tpl.monthly_weekday !== null) {
    document.getElementById('f-monthly-weekday').value = String(tpl.monthly_weekday);
  }

  if (tpl.deadline_time) {
    document.getElementById('f-has-deadline').checked = true;
    document.getElementById('f-deadline-time').value = tpl.deadline_time;
  }
  document.getElementById('f-start-date').value = tpl.start_date || '';
  document.getElementById('f-end-date').value = tpl.end_date || '';

  rutin.dispatchEvent(new Event('change'));
  document.getElementById('f-monthly-mode').dispatchEvent(new Event('change'));
  document.getElementById('f-has-deadline').dispatchEvent(new Event('change'));
}

function readCommon() {
  const tipe = document.getElementById('f-tipe').value;
  const payload = {
    judul: document.getElementById('f-judul').value.trim(),
    deskripsi: document.getElementById('f-deskripsi').value.trim(),
    tipe,
    prioritas: document.getElementById('f-prioritas').value,
  };
  if (tipe === 'pribadi') {
    payload.visibilitas = document.getElementById('f-visibilitas').value;
  }
  return payload;
}

function readRoutine(root, payload) {
  const rutin = document.getElementById('f-rutin').value;
  payload.recurrence_type = rutin;

  if (rutin === 'harian') {
    payload.interval = Number(document.getElementById('f-interval').value) || 1;
  } else if (rutin === 'mingguan') {
    payload.days_of_week = Array.from(root.querySelectorAll('input[name="dow"]:checked')).map((cb) => Number(cb.value));
  } else if (rutin === 'bulanan') {
    const mode = document.getElementById('f-monthly-mode').value;
    payload.monthly_mode = mode;
    if (mode === 'tanggal') {
      payload.monthly_day = Number(document.getElementById('f-monthly-day').value) || 1;
    } else {
      payload.monthly_nth = Number(document.getElementById('f-monthly-nth').value) || 1;
      payload.monthly_weekday = Number(document.getElementById('f-monthly-weekday').value) || 0;
    }
  }

  if (document.getElementById('f-has-deadline').checked) {
    const time = document.getElementById('f-deadline-time').value;
    if (!time) return 'Jam deadline wajib diisi bila deadline diaktifkan.';
    payload.deadline_time = time;
  }

  payload.start_date = document.getElementById('f-start-date').value;
  payload.end_date = document.getElementById('f-end-date').value;
  return null;
}

function validateJudul() {
  const judul = document.getElementById('f-judul').value.trim();
  if (!judul) {
    toast('Judul wajib diisi.', 'error');
    document.getElementById('f-judul').focus();
    return false;
  }
  return true;
}

async function submitTaskForm(root) {
  if (!validateJudul()) return;
  const payload = readCommon();
  const rutin = document.getElementById('f-rutin').value;
  const submit = document.getElementById('task-submit');

  if (rutin !== 'tidak') {
    const err = readRoutine(root, payload);
    if (err) { toast(err, 'error'); return; }
    await save(submit, 'Menyimpan…', 'Simpan', () => gasRequest({ action: 'addTemplate', payload }),
      'Template rutin dibuat. Instance muncul saat jatuh tempo.', '#/templates');
    return;
  }

  const hasDeadline = document.getElementById('f-has-deadline-once').checked;
  let deadlineIso = '';
  if (hasDeadline) {
    const value = document.getElementById('f-deadline').value;
    if (!value) {
      toast('Isi tanggal dan jam deadline, atau matikan opsi deadline.', 'error');
      return;
    }
    deadlineIso = jakartaInputToIso(value);
    if (!deadlineIso) {
      toast('Format deadline tidak valid.', 'error');
      return;
    }
  }
  payload.deadline = deadlineIso;

  await save(submit, 'Menyimpan…', 'Simpan', () => gasRequest({ action: 'addTask', payload }),
    'Tugas berhasil dibuat.', payload.tipe === 'pribadi' ? '#/tasks/pribadi' : '#/tasks/bersama');
}

async function submitTemplateForm(root, existing) {
  if (!validateJudul()) return;
  const payload = readCommon();
  const err = readRoutine(root, payload);
  if (err) { toast(err, 'error'); return; }

  const submit = document.getElementById('template-submit');
  if (existing) {
    payload.template_id = existing.template_id;
    await save(submit, 'Menyimpan…', 'Simpan Perubahan',
      () => gasRequest({ action: 'updateTemplate', payload }),
      'Template diperbarui. Berlaku untuk instance berikutnya.', '#/templates');
  } else {
    await save(submit, 'Menyimpan…', 'Simpan Template',
      () => gasRequest({ action: 'addTemplate', payload }),
      'Template rutin dibuat.', '#/templates');
  }
}

async function save(submit, busyLabel, idleLabel, request, successMessage, nextHash) {
  submit.disabled = true;
  submit.textContent = busyLabel;
  try {
    const res = await request();
    if (!res.ok) {
      if (res.error === 'forbidden') {
        toast('Anda tidak berhak melakukan tindakan ini.', 'error');
      } else if (res.error === 'validation_error') {
        toast('Data tidak valid. Periksa isian.', 'error');
      } else {
        toast('Gagal menyimpan. Coba lagi.', 'error');
      }
      return;
    }
    toast(successMessage, 'success');
    location.hash = nextHash;
  } catch (err) {
    toast(networkErrorMessage(err, 'Tidak dapat menghubungi server.'), 'error');
  } finally {
    submit.disabled = false;
    submit.textContent = idleLabel;
  }
}
