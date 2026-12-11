import { toast } from './utils.js';

const DISMISSED_AT_KEY = 'tdf_install_dismissed_at';
const COOLDOWN_MS = 5 * 60 * 1000;
const userAgent = navigator.userAgent || '';
const isIos = /iPhone|iPad|iPod/i.test(userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isIosSafari = isIos && /Safari/i.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent);

let deferredPrompt = null;
let showTimer = null;

const root = document.createElement('div');
root.className = 'install-banner-root';
root.setAttribute('aria-live', 'polite');
document.body.append(root);

function isStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    navigator.standalone === true;
}

function lastDismissedAt() {
  try {
    return Number(localStorage.getItem(DISMISSED_AT_KEY)) || 0;
  } catch (err) {
    console.warn('Install banner cooldown is unavailable.', err);
    return 0;
  }
}

function clearBanner() {
  if (showTimer) {
    clearTimeout(showTimer);
    showTimer = null;
  }
  root.replaceChildren();
}

function scheduleBanner(mode) {
  if (isStandalone()) return;
  const remaining = COOLDOWN_MS - (Date.now() - lastDismissedAt());
  if (remaining > 0) {
    clearTimeout(showTimer);
    showTimer = setTimeout(() => showBanner(mode), remaining);
    return;
  }
  showBanner(mode);
}

function dismissBanner() {
  try {
    localStorage.setItem(DISMISSED_AT_KEY, String(Date.now()));
  } catch (err) {
    console.warn('Install banner dismissal could not be saved.', err);
  }
  clearBanner();
  if (deferredPrompt) scheduleBanner('native');
  else if (isIosSafari) scheduleBanner('ios');
}

function showBanner(mode) {
  if (isStandalone()) return;
  root.replaceChildren();

  const banner = document.createElement('aside');
  banner.className = 'install-banner';
  banner.setAttribute('aria-label', 'Instal aplikasi');

  const copy = document.createElement('div');
  copy.className = 'install-banner-copy';
  const title = document.createElement('strong');
  const description = document.createElement('p');
  if (mode === 'ios') {
    title.textContent = 'Tambahkan ke Layar Utama';
    description.textContent = 'Di Safari, tekan Bagikan lalu pilih “Tambahkan ke Layar Utama”.';
  } else {
    title.textContent = 'Pasang To Do List Family';
    description.textContent = 'Buka lebih cepat dari layar utama perangkat Anda.';
  }
  copy.append(title, description);
  banner.append(copy);

  if (mode === 'native') {
    const installButton = document.createElement('button');
    installButton.type = 'button';
    installButton.textContent = 'Instal';
    installButton.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      const promptEvent = deferredPrompt;
      installButton.disabled = true;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        deferredPrompt = null;
        if (choice.outcome === 'accepted') clearBanner();
        else dismissBanner();
      } catch (err) {
        console.error('PWA install prompt failed.', err);
        toast('Tidak dapat membuka dialog instalasi.', 'error');
        installButton.disabled = false;
      }
    });
    banner.append(installButton);
  }

  const dismissButton = document.createElement('button');
  dismissButton.type = 'button';
  dismissButton.className = 'install-dismiss';
  dismissButton.setAttribute('aria-label', 'Tutup petunjuk instalasi');
  dismissButton.textContent = '×';
  dismissButton.addEventListener('click', dismissBanner);
  banner.append(dismissButton);
  root.append(banner);
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  scheduleBanner('native');
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  clearBanner();
});

if (isIosSafari) scheduleBanner('ios');
