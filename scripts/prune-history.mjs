/**
 * Menghapus entri riwayat sensor (devices/$deviceId/history) yang lebih tua dari N hari.
 * Membutuhkan akun Admin (email terverifikasi).
 *
 * Contoh:
 *   FIREBASE_DATABASE_URL="https://mycocontrol-9efb7-default-rtdb.asia-southeast1.firebasedatabase.app" \
 *   FIREBASE_API_KEY="<WEB_API_KEY>" \
 *   ADMIN_EMAIL="admin@institusi.ac.id" \
 *   ADMIN_PASSWORD="<PASSWORD>" \
 *   node scripts/prune-history.mjs 30
 *
 * Opsi:
 *   --device=MYCOBOX-001   ID perangkat target (default: MYCOBOX-001)
 *   --dry-run              Hanya menghitung jumlah entri yang akan dihapus
 */

const args = process.argv.slice(2);
const positionalDays = args.find((a) => !a.startsWith('--'));
const isDryRun = args.includes('--dry-run');
const deviceArg = args.find((a) => a.startsWith('--device='));
const DEVICE_ID = deviceArg ? deviceArg.split('=')[1].trim() : 'MYCOBOX-001';

const days = Number(positionalDays);
if (!Number.isFinite(days) || days <= 0) {
  console.error('Penggunaan: node scripts/prune-history.mjs <jumlah_hari> [--device=MYCOBOX-001] [--dry-run]');
  process.exit(1);
}

const DATABASE_URL = (process.env.FIREBASE_DATABASE_URL || '').replace(/\/+$/, '');
const API_KEY = process.env.FIREBASE_API_KEY || '';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

if (!DATABASE_URL || !API_KEY || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Error: FIREBASE_DATABASE_URL, FIREBASE_API_KEY, ADMIN_EMAIL, dan ADMIN_PASSWORD wajib diisi.');
  process.exit(1);
}

async function signInAsAdmin() {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, returnSecureToken: true }),
    },
  );
  if (!res.ok) {
    throw new Error(`Gagal login admin: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.idToken;
}

async function main() {
  const idToken = await signInAsAdmin();
  const cutoffIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const queryParams = new URLSearchParams({
    auth: idToken,
    orderBy: '"timestamp"',
    endAt: `"${cutoffIso}"`,
  });

  const getRes = await fetch(`${DATABASE_URL}/devices/${DEVICE_ID}/history.json?${queryParams}`);
  if (!getRes.ok) {
    throw new Error(`Gagal membaca history: ${getRes.status} ${await getRes.text()}`);
  }

  const matched = await getRes.json();
  if (!matched || typeof matched !== 'object') {
    console.log(`Tidak ada data history lebih tua dari ${days} hari (sebelum ${cutoffIso}).`);
    return;
  }

  const keys = Object.keys(matched);
  console.log(`Ditemukan ${keys.length} entri lebih tua dari ${days} hari (sebelum ${cutoffIso}).`);

  if (isDryRun || keys.length === 0) {
    if (isDryRun) console.log('Mode --dry-run: tidak ada data yang dihapus.');
    return;
  }

  const patch = {};
  for (const key of keys) {
    patch[`devices/${DEVICE_ID}/history/${key}`] = null;
  }

  const patchRes = await fetch(`${DATABASE_URL}/.json?auth=${encodeURIComponent(idToken)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!patchRes.ok) {
    throw new Error(`Gagal menghapus history: ${patchRes.status} ${await patchRes.text()}`);
  }

  console.log(`Berhasil menghapus ${keys.length} entri history lama.`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
