# MYCOCONTROL — MYCOPLAST

Platform web pemantauan inkubasi miselium, pengelolaan batch produksi, dan dokumentasi pengujian material untuk ekosistem penelitian **MYCOPLAST** (*Turning Agricultural Waste into Sustainable Packaging*).

> Prototipe penelitian, belum tervalidasi. Tidak ada angka suhu/kelembapan ideal bawaan; seluruh batas evaluasi ditentukan admin per spesies atau batch.

## Cara Menjalankan

```bash
npm install
npm run dev
```

Pemeriksaan tipe, pengujian, dan build produksi:

```bash
npm run lint
npm test
npm run build
```

## Variabel Lingkungan

Salin `.env.example` menjadi `.env` (jangan pernah commit `.env` ke repositori):

- `VITE_FIREBASE_DATABASE_URL` — URL Firebase Realtime Database (contoh: `https://mycocontrol-9efb7-default-rtdb.asia-southeast1.firebasedatabase.app`).
- `FIREBASE_DATABASE_URL` — URL Realtime Database untuk skrip CLI di `scripts/`.
- `FIREBASE_API_KEY` — Web API Key proyek Firebase untuk login skrip CLI.
- `DEVICE_EMAIL` / `DEVICE_PASSWORD` — kredensial akun perangkat (`role: "device"`) untuk `scripts/send-esp32-payload.mjs`.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — kredensial akun admin untuk `scripts/prune-history.mjs`.

## Konfigurasi Firebase Console

1. Buka [Firebase Console](https://console.firebase.google.com/) untuk proyek `mycocontrol-9efb7`.
2. **Authentication → Sign-in method**: aktifkan provider:
   - **Google**
   - **Email/Password**
   - **Anonymous** (dipakai oleh tombol *Lihat sebagai Tamu* agar tidak ada `.read: true` di rules)
3. **Authentication → Settings → Authorized domains**: tambahkan seluruh domain hosting produksi Anda (selain `localhost` dan domain default Firebase Hosting) agar login Google berjalan normal.
4. **Realtime Database**: buat instance Realtime Database (lokasi yang dipilih, misalnya `asia-southeast1` atau `us-central1`), lalu catat URL-nya ke `.env` (`VITE_FIREBASE_DATABASE_URL`).

## Deploy Security Rules

Pastikan Firebase CLI sudah terpasang (`npm install -g firebase-tools`) dan sudah login (`firebase login`), lalu jalankan dari root proyek:

```bash
firebase deploy --only database
```

Berkas konfigurasi yang digunakan:
- `.firebaserc` (project default: `mycocontrol-9efb7`)
- `firebase.json` (menunjuk ke `database.rules.json`)
- `database.rules.json`

## Membuat Admin Pertama

Aplikasi tidak meng-hardcode email admin di kode maupun rules.

1. Masuk ke aplikasi menggunakan akun Google atau Email/Password (yang sudah diverifikasi).
2. Buka **Firebase Console → Authentication → Users**, salin **UID** akun tersebut.
3. Buka **Firebase Console → Realtime Database → Data**, lalu buat/ubah node:
   ```json
   users/
     <UID_ADMIN>/
       displayName: "Nama Admin"
       role: "admin"
       createdAt: "2026-12-30T00:00:00.000Z"
   ```
4. Muat ulang aplikasi. Menu manajemen peran dan pengaturan batas status akan aktif.

## Membuat Akun Perangkat (ESP32)

Jalur `devices/$deviceId` hanya boleh ditulis oleh akun dengan `role: "device"` dan `device_id` yang cocok dengan `$deviceId` (akun admin tidak dapat menulis pembacaan sensor).

1. Di **Firebase Console → Authentication → Users**, tambahkan akun email/password khusus perangkat (mis. `myco-001@perangkat.lokal`).
2. Salin **UID** akun perangkat tersebut.
3. Di **Realtime Database → Data**, buat node:
   ```json
   users/
     <UID_DEVICE>/
       displayName: "MYCOBOX-001"
       role: "device"
       device_id: "MYCOBOX-001"
       createdAt: "2026-12-30T00:00:00.000Z"
   ```

## Format Payload ESP32

Perangkat mengirim **satu PATCH multi-path** ke root Realtime Database atau ke jalur `devices/MYCOBOX-001/...` dengan `last_seen` menggunakan waktu server Firebase (`{".sv": "timestamp"}`):

```json
{
  "devices/MYCOBOX-001/sensors": {
    "device_id": "MYCOBOX-001",
    "temperature": 26.5,
    "humidity": 75,
    "substrate_temperature": 25.8,
    "fan_status": false,
    "humidifier_status": false,
    "timestamp": "2026-12-30T10:00:00.000Z"
  },
  "devices/MYCOBOX-001/actuators": {
    "fan_status": false,
    "humidifier_status": false,
    "updated_at": { ".sv": "timestamp" }
  },
  "devices/MYCOBOX-001/status": {
    "online": true,
    "last_seen": { ".sv": "timestamp" }
  },
  "devices/MYCOBOX-001/history/<pushKey>": {
    "device_id": "MYCOBOX-001",
    "temperature": 26.5,
    "humidity": 75,
    "substrate_temperature": 25.8,
    "fan_status": false,
    "humidifier_status": false,
    "timestamp": "2026-12-30T10:00:00.000Z"
  }
}
```

Status offline di dashboard dihitung berdasarkan selisih waktu sekarang terhadap `devices/$id/status/last_seen` (waktu server), bukan jam lokal ESP32.

## Skrip Pengujian & Pemeliharaan

- `scripts/send-esp32-payload.mjs`: mengirim payload format ESP32 menggunakan akun perangkat (refresh token otomatis sebelum 1 jam, satu PATCH multi-path, default interval 60 detik). Lihat `scripts/README.md`.
- `scripts/prune-history.mjs`: menghapus entri `devices/$id/history` yang lebih tua dari N hari (memakai akun admin). Contoh: `node scripts/prune-history.mjs 30`.
