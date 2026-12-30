# Skrip Pengujian & Pemeliharaan

## 1. `send-esp32-payload.mjs`

Mengirim data format ESP32 ke Firebase Realtime Database **sebagai akun perangkat** (`role: "device"`, `device_id: "MYCOBOX-001"`), bukan akun admin.

- Refresh ID token otomatis sebelum 1 jam.
- Mengirim `sensors`, `actuators`, `status` (dengan `last_seen: { ".sv": "timestamp" }`), dan `history/<key>` dalam **satu `PATCH` multi-path**.
- Interval default: **60 detik** (`60000 ms`).

```bash
export FIREBASE_DATABASE_URL="https://mycocontrol-9efb7-default-rtdb.asia-southeast1.firebasedatabase.app"
export FIREBASE_API_KEY="WEB_API_KEY_PROYEK"
export DEVICE_EMAIL="myco-001@perangkat.lokal"
export DEVICE_PASSWORD="PASSWORD_PERANGKAT"

# Kirim satu kali
node scripts/send-esp32-payload.mjs --once

# Kirim tiap 60 detik (default)
node scripts/send-esp32-payload.mjs

# Uji status "Data tidak tersedia"
node scripts/send-esp32-payload.mjs --once --error-sensor
```

## 2. `prune-history.mjs`

Menghapus data `devices/$deviceId/history` yang lebih tua dari N hari (login sebagai akun **admin**).

```bash
export FIREBASE_DATABASE_URL="https://mycocontrol-9efb7-default-rtdb.asia-southeast1.firebasedatabase.app"
export FIREBASE_API_KEY="WEB_API_KEY_PROYEK"
export ADMIN_EMAIL="EMAIL_ADMIN"
export ADMIN_PASSWORD="PASSWORD_ADMIN"

# Hapus history lebih tua dari 30 hari
node scripts/prune-history.mjs 30
```
