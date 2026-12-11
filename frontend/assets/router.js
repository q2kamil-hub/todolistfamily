/**
 * router.js — Hash router + guard berlapis.
 * Guard: belum login → #/login; must_change_pin → #/change-pin.
 */
import {
  getToken,
  getCurrentUser,
  getCachedUser,
  getOfflinePage,
  setOfflinePage,
  setCurrentUser,
  setSessionChecked,
  isSessionChecked,
  clearSession,
} from './auth.js';
import { gasRequest } from './api.js';
import * as loginView from './views/login.js';
import * as changePinView from './views/change-pin.js';
import * as dashboardView from './views/dashboard.js';
import * as settingsView from './views/settings.js';
import * as usersView from './views/users.js';
import * as tasksBersamaView from './views/tasks-bersama.js';
import * as tasksPribadiView from './views/tasks-pribadi.js';
import * as taskFormView from './views/task-form.js';
import * as taskDetailView from './views/task-detail.js';
import * as templatesView from './views/templates.js';
import * as achievementsView from './views/achievements.js';

const routes = [
  { path: '/login', view: loginView, title: 'Masuk', nav: null },
  { path: '/change-pin', view: changePinView, title: 'Ganti PIN', nav: null },
  { path: '/dashboard', view: dashboardView, title: 'Dashboard', nav: 'dashboard' },
  { path: '/tasks/bersama', view: tasksBersamaView, title: 'Tugas Bersama', nav: 'bersama' },
  { path: '/tasks/pribadi', view: tasksPribadiView, title: 'Tugas Pribadi', nav: 'pribadi' },
  { path: '/tasks/selesai', view: achievementsView, title: 'Pencapaian Keluarga', nav: 'achievements' },
  { path: '/achievements', view: achievementsView, title: 'Pencapaian Keluarga', nav: 'achievements' },
  { path: '/achievements/:userId', view: achievementsView, title: 'Pencapaian Anggota', nav: 'achievements' },
  { path: '/task/new', view: taskFormView, title: 'Buat Tugas', nav: 'bersama' },
  { path: '/task/:id', view: taskDetailView, title: 'Detail Tugas', nav: 'bersama' },
  { path: '/templates', view: templatesView, title: 'Template Rutin', nav: null },
  { path: '/template/new', view: taskFormView, title: 'Buat Template Rutin', nav: null, renderName: 'renderTemplate' },
  { path: '/template/:id', view: taskFormView, title: 'Edit Template Rutin', nav: null, renderName: 'renderTemplate' },
  { path: '/settings', view: settingsView, title: 'Pengaturan', nav: 'settings' },
  { path: '/users', view: usersView, title: 'Kelola Anggota', nav: 'settings' },
];

const LOGIN_ROUTE = routes[0];

let routing = false;

export function initRouter() {
  window.addEventListener('hashchange', handleRoute);
  window.addEventListener('online', () => {
    if (!getToken()) return;
    setSessionChecked(false);
    handleRoute();
  });
  handleRoute();
}

export function refreshCurrentView() {
  if (restoreOfflinePage()) return;
  const { path, query } = parseHash();
  const match = matchRoute(path);
  if (match) renderRoute(match.route, match.params, query);
}

function parseHash() {
  const raw = location.hash.replace(/^#/, '');
  const splitAt = raw.indexOf('?');
  const pathPart = splitAt >= 0 ? raw.slice(0, splitAt) : raw;
  const queryPart = splitAt >= 0 ? raw.slice(splitAt + 1) : '';

  let path = '';
  if (pathPart) path = pathPart.startsWith('/') ? pathPart : '/' + pathPart;

  const query = {};
  if (queryPart) {
    new URLSearchParams(queryPart).forEach((value, key) => { query[key] = value; });
  }
  return { path: path, query: query };
}

async function handleRoute() {
  if (routing) return;
  routing = true;
  try {
    await routeLogic();
  } finally {
    routing = false;
  }
}

async function routeLogic() {
  const { path, query } = parseHash();
  const token = getToken();

  if (!token) {
    clearSession();
    if (path !== '/login') {
      location.hash = '#/login';
      return;
    }
    await renderRoute(LOGIN_ROUTE, {}, query);
    return;
  }

  if (restoreOfflinePage()) return;

  if (!isSessionChecked()) {
    let sessionUser = null;
    try {
      const res = await gasRequest({ action: 'validateToken' });
      if (!res.ok) throw new Error(res.error || 'session_invalid');
      sessionUser = res.data;
    } catch (err) {
      if (err && (err.code === 'offline' || err.code === 'network_error')) {
        const cachedUser = getCachedUser();
        if (cachedUser && restoreOfflinePage(true)) return;
        sessionUser = cachedUser;
      }
      if (!sessionUser) {
        clearSession();
        if (parseHash().path !== '/login') {
          location.hash = '#/login';
          return;
        }
        await renderRoute(LOGIN_ROUTE, {}, query);
        return;
      }
    }
    setCurrentUser(sessionUser);
    setSessionChecked(true);
  }

  const user = getCurrentUser();

  if (path === '/login') {
    location.hash = user.must_change_pin ? '#/change-pin' : '#/dashboard';
    return;
  }

  if (user.must_change_pin && path !== '/change-pin') {
    location.hash = '#/change-pin';
    return;
  }

  if (path === '/users' && user.role !== 'admin') {
    location.hash = '#/dashboard';
    return;
  }

  const match = matchRoute(path);
  if (!match) {
    location.hash = '#/dashboard';
    return;
  }
  await renderRoute(match.route, match.params, query);
}

function matchRoute(path) {
  for (let i = 0; i < routes.length; i++) {
    const params = matchPath(routes[i].path, path);
    if (params) return { route: routes[i], params: params };
  }
  return null;
}

function matchPath(pattern, path) {
  const patternParts = pattern.split('/');
  const pathParts = path.split('/');
  if (patternParts.length !== pathParts.length) return null;

  const params = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].charAt(0) === ':') {
      if (!pathParts[i]) return null;
      params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  return params;
}

async function renderRoute(route, params, query) {
  const user = getCurrentUser();

  const app = document.getElementById('app');
  const titleEl = document.getElementById('app-title');
  const userEl = document.getElementById('app-user');
  const nav = document.getElementById('bottom-nav');
  const settingsLink = document.getElementById('header-settings');

  if (titleEl) titleEl.textContent = route.title || 'To Do List Family';
  if (userEl) userEl.textContent = user ? user.nama : '';
  if (nav) nav.hidden = !user;
  if (settingsLink) settingsLink.hidden = !user;
  const refreshButton = document.getElementById('btn-refresh');
  if (refreshButton) refreshButton.disabled = false;
  const offlineNotice = document.getElementById('offline-notice');
  if (offlineNotice) offlineNotice.remove();
  if (app) app.inert = false;
  updateNav(route.nav);

  app.innerHTML = '';
  const renderedHash = location.hash;
  const renderFn = route.renderName && typeof route.view[route.renderName] === 'function'
    ? route.view[route.renderName]
    : route.view.render;
  await renderFn(app, params || {}, query || {});

  if (user && route.path !== '/login' && route.path !== '/change-pin' &&
      location.hash === renderedHash && navigator.onLine !== false) {
    setOfflinePage({
      userId: user.user_id,
      hash: renderedHash,
      title: route.title || 'To Do List Family',
      userName: user.nama,
      nav: route.nav,
      html: app.innerHTML,
    });
  }
}

function restoreOfflinePage(force = false) {
  if (!force && navigator.onLine !== false) return false;
  const user = getCurrentUser() || getCachedUser();
  if (!user) return false;
  const page = getOfflinePage(user.user_id);
  if (!page) return false;

  setCurrentUser(user);
  setSessionChecked(true);
  if (location.hash !== page.hash) location.hash = page.hash;

  const app = document.getElementById('app');
  const titleEl = document.getElementById('app-title');
  const userEl = document.getElementById('app-user');
  const nav = document.getElementById('bottom-nav');
  const settingsLink = document.getElementById('header-settings');
  const refreshButton = document.getElementById('btn-refresh');
  if (!app) return false;

  app.innerHTML = page.html;
  app.inert = true;
  if (titleEl) titleEl.textContent = page.title;
  if (userEl) userEl.textContent = page.userName;
  if (nav) nav.hidden = true;
  if (settingsLink) settingsLink.hidden = true;
  if (refreshButton) refreshButton.disabled = true;
  updateNav(null);

  let notice = document.getElementById('offline-notice');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'offline-notice';
    notice.className = 'offline-notice';
    notice.setAttribute('role', 'status');
    app.parentNode.insertBefore(notice, app);
  }
  notice.textContent = 'Offline: menampilkan data terakhir. Perubahan tidak dapat disimpan.';
  return true;
}

function updateNav(active) {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.classList.toggle('active', el.dataset.nav === active);
  });
}
