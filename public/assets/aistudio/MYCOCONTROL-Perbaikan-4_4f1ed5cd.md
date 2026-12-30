# MYCOCONTROL: Perbaikan Tahap 7

Terapkan semua perubahan di bawah ini. **Jangan ubah hal lain**: `LandingPage.tsx`, identitas visual, `database.rules.json`, `firebase-applet-config.json`, dan jalur data Firebase tetap sama.

## A. Penanda data simulasi

Data dari simulator punya field `is_simulation: true`. ESP32 asli tidak mengirim field ini, jadi spanduk hilang sendiri saat alat asli mengirim data.

### A1. `src/types/myco.ts`
Di `interface Esp32SensorPayload`, tambahkan setelah `timestamp: string;`:

```ts
is_simulation?: boolean;
```

### A2. `src/hooks/useMycoRealtimeData.ts`
Di fungsi `parseSensorPayload`, pada objek yang dikembalikan, tambahkan:

```ts
is_simulation: obj.is_simulation === true,
```

### A3. `src/components/dashboard/DashboardShell.tsx`
Tepat setelah `<EmailVerificationBanner />`, tambahkan:

```tsx
{data.device.sensors?.is_simulation && (
  <div className="mb-6 p-4 rounded-xl bg-[#A15C16]/10 border border-[#A15C16]/30 text-xs sm:text-sm font-medium text-[#A15C16]">
    MODE SIMULASI: angka sensor yang tampil adalah data buatan untuk uji coba, bukan hasil pengukuran alat.
  </div>
)}
```

### A4. `src/components/dashboard/HistorySection.tsx`
Pada unduhan CSV, tambahkan kolom terakhir `'data_simulasi'` di array `header`, dan di baris data tambahkan sebagai nilai terakhir:

```ts
item.is_simulation ? 'ya' : 'tidak',
```

## B. Grafik dan Riwayat ikut memperbarui data baru

**Masalah:** waktu akhir rentang "24 jam / 7 hari / 30 hari" terkunci saat halaman dibuka, sehingga pembacaan yang masuk sesudahnya tidak muncul di grafik dan tabel Riwayat.

Ubah `useEffect` pemuat riwayat di **`OverviewSection.tsx`** dan **`HistorySection.tsx`**:

1. Impor `useRef`, lalu buat `const loadedKey = useRef('');`.
2. Hitung ulang rentang preset setiap kali memuat. Indikator "Memuat" hanya muncul saat rentang diganti, supaya tidak berkedip tiap ada data baru.

Contoh untuk `HistorySection.tsx`:

```ts
useEffect(() => {
  let cancelled = false;
  const key = range.preset === 'custom' ? `${range.startIso}|${range.endIso}` : range.preset;
  if (loadedKey.current !== key) setLoading(true);
  setError(null);
  const win = range.preset === 'custom' ? range : buildPresetWindow(range.preset);
  fetchHistoryRange(win.startIso, win.endIso)
    .then((list) => {
      if (!cancelled) setRecords(list);
    })
    .catch(() => {
      if (!cancelled) setError('Gagal memuat riwayat sensor dari Realtime Database.');
    })
    .finally(() => {
      if (!cancelled) {
        loadedKey.current = key;
        setLoading(false);
      }
    });
  return () => {
    cancelled = true;
  };
}, [range, fetchHistoryRange, device.sensors?.timestamp]);
```

Di `OverviewSection.tsx` polanya sama, dengan `setLoadingChart`, `setRangeRecords`, penanganan error yang sudah ada (`setRangeRecords([])`), tanpa `setError`, dan dependensi `[range, fetchHistoryRange, sensors?.timestamp]`.

## C. Verifikasi

1. Jalankan `npm run lint`, `npm test`, dan `npm run build`. Semuanya harus lolos.
2. Dengan simulator berjalan, spanduk "MODE SIMULASI" tampil, dan grafik serta Riwayat bertambah sendiri tanpa memuat ulang halaman.
3. Laporkan file yang berubah dan hasil ketiga perintah. Sebutkan jika ada yang belum diuji.
