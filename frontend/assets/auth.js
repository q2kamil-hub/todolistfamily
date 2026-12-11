/**
 * auth.js — Penyimpanan sesi di sisi klien.
 * Token disimpan di localStorage; cache user dan snapshot offline hanya berlaku
 * selama tab ini terbuka dan dibersihkan saat sesi dicabut.
 */

const TOKEN_KEY = 'tdf_session';
const OFFLINE_USER_KEY = 'tdf_offline_user';
const OFFLINE_PAGE_KEY = 'tdf_offline_page';

let currentUser = null;
let sessionChecked = false;

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch (err) {
    return null;
  }
}

export function setToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch (err) {
    // localStorage tidak tersedia (mis. mode privat ketat)
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch (err) {
    // abaikan
  }
}

export function getCurrentUser() {
  return currentUser;
}

export function setCurrentUser(user) {
  const cachedUser = getCachedUser();
  if (cachedUser && user && cachedUser.user_id !== user.user_id) {
    clearOfflinePage();
  }
  currentUser = user;
  if (user) {
    try {
      sessionStorage.setItem(OFFLINE_USER_KEY, JSON.stringify(user));
    } catch (err) {
      console.warn('Offline account cache is unavailable.', err);
    }
  }
}

export function getCachedUser() {
  try {
    const user = JSON.parse(sessionStorage.getItem(OFFLINE_USER_KEY) || 'null');
    return user && user.user_id && user.nama ? user : null;
  } catch (err) {
    console.warn('Offline account cache could not be read.', err);
    return null;
  }
}

export function getOfflinePage(userId) {
  try {
    const page = JSON.parse(sessionStorage.getItem(OFFLINE_PAGE_KEY) || 'null');
    return page && page.userId === userId && typeof page.html === 'string' ? page : null;
  } catch (err) {
    console.warn('Offline page cache could not be read.', err);
    return null;
  }
}

export function setOfflinePage(page) {
  try {
    sessionStorage.setItem(OFFLINE_PAGE_KEY, JSON.stringify(page));
  } catch (err) {
    console.warn('Offline page could not be cached.', err);
  }
}

function clearOfflinePage() {
  try {
    sessionStorage.removeItem(OFFLINE_PAGE_KEY);
  } catch (err) {
    console.warn('Offline page cache could not be cleared.', err);
  }
}

export function isSessionChecked() {
  return sessionChecked;
}

export function setSessionChecked(value) {
  sessionChecked = Boolean(value);
}

export function clearSession() {
  clearToken();
  currentUser = null;
  sessionChecked = false;
  try {
    sessionStorage.removeItem(OFFLINE_USER_KEY);
    sessionStorage.removeItem(OFFLINE_PAGE_KEY);
  } catch (err) {
    console.warn('Offline session cache could not be cleared.', err);
  }
}
