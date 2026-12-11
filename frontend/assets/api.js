/**
 * api.js — Klien pemanggilan langsung ke GAS.
 * Semua request menyertakan token sesi (kecuali `auth: false`).
 * Respons `unauthorized` / `user_inactive` memaksa logout lokal + redirect.
 */
import { getToken, clearSession } from './auth.js';

const GAS_API_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzHKuz9-KduSASxJNcfbDbRjV7n5PwJ60BqF9W5aPQqdERAXbExMYGpWweWbatUadxPuQ/exec';

export async function gasRequest({ action, payload = {}, auth = true } = {}) {
  const body = { action, payload };
  const token = getToken();
  if (auth && token) body.token = token;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineError = new Error('offline');
    offlineError.code = 'offline';
    throw offlineError;
  }

  let res;
  try {
    res = await fetch(GAS_API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const networkError = new Error(isOffline ? 'offline' : 'network_error');
    networkError.code = isOffline ? 'offline' : 'network_error';
    networkError.cause = err;
    throw networkError;
  }

  if (!res.ok && res.status >= 500) {
    const networkError = new Error('network_error');
    networkError.code = 'network_error';
    throw networkError;
  }

  let json;
  try {
    json = await res.json();
  } catch (err) {
    json = { ok: false, error: 'internal_error' };
  }

  if (res.status === 429) {
    return { ok: false, error: 'rate_limited', retry_after: json.retry_after };
  }

  if (json && json.ok === false && (json.error === 'unauthorized' || json.error === 'user_inactive')) {
    if (auth) forceLogout();
  }

  return json;
}

function forceLogout() {
  clearSession();
  if (location.hash !== '#/login') {
    location.hash = '#/login';
  }
}

let userNamesCache = null;

/**
 * getUserNames — Peta user_id → nama untuk menampilkan pelaku tugas.
 * Hasil di-cache selama satu sesi halaman.
 */
export async function getUserNames() {
  if (userNamesCache) return userNamesCache;
  const res = await gasRequest({ action: 'getUsers', auth: false });
  const map = {};
  if (res.ok && Array.isArray(res.data)) {
    res.data.forEach((u) => { map[u.user_id] = u.nama; });
  }
  userNamesCache = map;
  return map;
}
