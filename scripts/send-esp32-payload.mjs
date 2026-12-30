/**
 * Skrip pengujian terpisah untuk mengirim payload berformat persis seperti ESP32
 * ke Firebase Realtime Database menggunakan akun perangkat (role: "device").
 *
 * Fitur:
 * - Login sebagai akun perangkat (DEVICE_EMAIL / DEVICE_PASSWORD), bukan admin.
 * - Auto refresh ID token sebelum masa berlaku 1 jam habis.
 * - Mengirim seluruh jalur (sensors, actuators, status, history) dalam SATU PATCH multi-path.
 * - Menggunakan waktu server Firebase ({ ".sv": "timestamp" }) untuk status/last_seen.
 * - Interval history default: 60 detik (60000 ms).
 *
 * Contoh:
 *   FIREBASE_DATABASE_URL="https://mycocontrol-9efb7-default-rtdb.asia-southeast1.firebasedatabase.app" \
 *   FIREBASE_API_KEY="<WEB_API_KEY>" \
 *   DEVICE_EMAIL="myco-001@perangkat.lokal" \
 *   DEVICE_PASSWORD="<PASSWORD>" \
 *   node scripts/send-esp32-payload.mjs --once
 */

import { randomBytes } from 'node:crypto';

const args = process.argv.slice(2);
const isOnce = args.includes('--once');
const simulateSensorError = args.includes('--error-sensor');
const intervalArg = args.find((a) => a.startsWith('--interval='));
const deviceArg = args.find((a) => a.startsWith('--device='));

const INTERVAL_MS = intervalArg
  ? Math.max(5000, Number(intervalArg.split('=')[1]) || 60000)
  : 60000;
const DEVICE_ID = deviceArg ? deviceArg.split('=')[1].trim() : 'MYCOBOX-001';

const DATABASE_URL = (process.env.FIREBASE_DATABASE_URL || '').replace(/\/+$/, '');
const API_KEY = process.env.FIREBASE_API_KEY || '';
const DEVICE_EMAIL = process.env.DEVICE_EMAIL || '';
const DEVICE_PASSWORD = process.env.DEVICE_PASSWORD || '';

if (!DATABASE_URL || !API_KEY || !DEVICE_EMAIL || !DEVICE_PASSWORD) {
  console.error(
    'Error: FIREBASE_DATABASE_URL, FIREBASE_API_KEY, DEVICE_EMAIL, dan DEVICE_PASSWORD wajib diisi.',
  );
  process.exit(1);
}

let idToken = '';
let refreshToken = '';
let tokenExpiresAtMs = 0;

async function signInAsDevice() {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: DEVICE_EMAIL,
        password: DEVICE_PASSWORD,
        returnSecureToken: true,
      }),
    },
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal login akun perangkat: ${res.status} ${errText}`);
  }
  const data = await res.json();
  idToken = data.idToken;
  refreshToken = data.refreshToken;
  const expiresInSec = Number(data.expiresIn) || 3600;
  tokenExpiresAtMs = Date.now() + expiresInSec * 1000;
}

async function refreshIdTokenIfNeeded() {
  // Refresh 5 menit sebelum masa berlaku 1 jam habis
  if (!idToken || Date.now() >= tokenExpiresAtMs - 5 * 60 * 1000) {
    if (!refreshToken) {
      await signInAsDevice();
      return;
    }
    const res = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
        }),
      },
    );
    if (!res.ok) {
      await signInAsDevice();
      return;
    }
    const data = await res.json();
    idToken = data.id_token;
    refreshToken = data.refresh_token || refreshToken;
    const expiresInSec = Number(data.expires_in) || 3600;
    tokenExpiresAtMs = Date.now() + expiresInSec * 1000;
    console.log('ID token perangkat diperbarui otomatis.');
  }
}

function buildPayload() {
  const temperature = Number((25.5 + (Math.random() * 2.4 - 1.2)).toFixed(1));
  const humidity = Math.round(72 + (Math.random() * 10 - 5));
  const substrateTemperature = simulateSensorError
    ? null
    : Number((temperature - 0.6 + (Math.random() * 0.6 - 0.3)).toFixed(1));

  return {
    device_id: DEVICE_ID,
    temperature,
    humidity,
    substrate_temperature: substrateTemperature,
    fan_status: temperature >= 26.2,
    humidifier_status: humidity < 70,
    timestamp: new Date().toISOString(),
  };
}

function makeHistoryKey() {
  const ts = Date.now().toString(36).padStart(9, '0');
  const rand = randomBytes(4).toString('hex');
  return `${ts}-${rand}`;
}

async function sendMultiPathPatch() {
  await refreshIdTokenIfNeeded();

  const payload = buildPayload();
  const historyKey = makeHistoryKey();

  const multiPathUpdate = {
    [`devices/${DEVICE_ID}/sensors`]: payload,
    [`devices/${DEVICE_ID}/actuators`]: {
      fan_status: payload.fan_status,
      humidifier_status: payload.humidifier_status,
      updated_at: { '.sv': 'timestamp' },
    },
    [`devices/${DEVICE_ID}/status`]: {
      online: true,
      last_seen: { '.sv': 'timestamp' },
    },
    [`devices/${DEVICE_ID}/history/${historyKey}`]: payload,
  };

  const url = `${DATABASE_URL}/.json?auth=${encodeURIComponent(idToken)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(multiPathUpdate),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PATCH multi-path gagal (${res.status}): ${text}`);
  }
  console.log(`PATCH terkirim [${historyKey}]:`, JSON.stringify(payload));
}

async function main() {
  await signInAsDevice();
  await sendMultiPathPatch();

  if (!isOnce) {
    console.log(`Mengirim ulang setiap ${INTERVAL_MS} ms. Tekan Ctrl+C untuk berhenti.`);
    setInterval(() => {
      sendMultiPathPatch().catch((err) => console.error(err.message));
    }, INTERVAL_MS);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
