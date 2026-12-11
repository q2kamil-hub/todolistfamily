/**
 * app.js — Titik masuk aplikasi SPA (ES module).
 * Fase 1: inisialisasi router hash + guard sesi.
 */
import { initRouter, refreshCurrentView } from './router.js';
import './install-banner.js';

document.getElementById('btn-refresh')?.addEventListener('click', () => {
  refreshCurrentView();
});

initRouter();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.error('Service worker registration failed.', err);
    });
  });
}
