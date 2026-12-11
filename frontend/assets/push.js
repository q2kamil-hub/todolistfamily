import { getToken } from './auth.js';

const PUSH_KEY_URL = '/api/push/key';
const PUSH_SUBSCRIBE_URL = '/api/push/subscribe';

export async function getPushStatus() {
  const supported = 'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  if (!supported) return { supported: false, subscribed: false, permission: 'unsupported' };

  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = registration
    ? await registration.pushManager.getSubscription()
    : null;
  return {
    supported: true,
    subscribed: Boolean(subscription),
    permission: Notification.permission,
  };
}

export async function enablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('push_unsupported');
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'permission_denied' : 'permission_not_granted');

  const keyResponse = await fetch(PUSH_KEY_URL);
  const keyData = await readResponse(keyResponse);
  if (typeof keyData.publicKey !== 'string' || !keyData.publicKey) {
    throw new Error('public_key_unavailable');
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  let createdHere = false;
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeApplicationServerKey(keyData.publicKey),
    });
    createdHere = true;
  }

  try {
    await sendSubscription('POST', {
      token: getToken(),
      subscription: subscription.toJSON(),
    });
  } catch (error) {
    if (createdHere) await subscription.unsubscribe();
    throw error;
  }
  return getPushStatus();
}

export async function removePushSubscription({ allDevices = false } = {}) {
  const status = await getPushStatus();
  const registration = status.supported ? await navigator.serviceWorker.getRegistration() : null;
  const subscription = registration
    ? await registration.pushManager.getSubscription()
    : null;
  if (!subscription && !allDevices) return status;

  await sendSubscription('DELETE', {
    token: getToken(),
    endpoint: subscription ? subscription.endpoint : '',
    remove_all: allDevices,
  });
  if (subscription) await subscription.unsubscribe();
  return getPushStatus();
}

async function sendSubscription(method, body) {
  if (!body.token) throw new Error('unauthorized');
  const response = await fetch(PUSH_SUBSCRIBE_URL, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return readResponse(response);
}

async function readResponse(response) {
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('invalid_push_response');
  }
  if (!response.ok || result.ok === false) {
    throw new Error(result.error || `push_http_${response.status}`);
  }
  return result;
}

function decodeApplicationServerKey(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}
