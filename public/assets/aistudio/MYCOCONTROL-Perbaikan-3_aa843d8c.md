# MYCOCONTROL: Perbaikan Tahap 6

Terapkan semua perubahan di bawah ini. **Jangan ubah hal lain**: teks di `LandingPage.tsx` (selain satu baris impor di bagian A), identitas visual, `database.rules.json`, `firebase-applet-config.json`, dan format payload ESP32 tetap sama.

## A. Pindahkan data komponen MYCOBOX

Halaman depan memakai `MYCOBOX_COMPONENTS` dari `src/data/literature.ts`. File itu akan dihapus di bagian B, jadi data komponen harus dipindah dulu.

1. Buat file baru `src/data/mycobox.ts` berisi **hanya** `export const MYCOBOX_COMPONENTS = [...]`. Salin isinya persis dari `src/data/literature.ts` tanpa mengubah satu pun nilai.
2. Di `src/components/LandingPage.tsx`, ubah baris impor menjadi:

```ts
import { MYCOBOX_COMPONENTS } from '../data/mycobox';
```

## B. Hapus halaman Referensi

Halaman ini berisi catatan literatur internal, bukan fitur pemantauan.

### B1. Hapus file
- `src/components/dashboard/ReferencesSection.tsx`
- `src/data/literature.ts`

### B2. `src/components/dashboard/DashboardShell.tsx`
Hapus semua bagian berikut:
- `import { ReferencesSection } from './ReferencesSection';`
- Item menu `{ id: 'referensi', label: 'Referensi', icon: BookOpen }`
- `'referensi'` dari array `VALID_SECTIONS`
- Baris render `{activeSection === 'referensi' && <ReferencesSection />}`
- `BookOpen` dari impor `lucide-react` jika sudah tidak dipakai

### B3. `src/types/myco.ts`
Hapus `| 'referensi'` dari tipe `DashboardSection`.

### B4. Pengalihan alamat lama
Tidak perlu kode tambahan. Setelah `'referensi'` dihapus dari `VALID_SECTIONS`, alamat `/app/referensi` otomatis dialihkan ke `/app/ringkasan` oleh `<Navigate>` yang sudah ada.

### B5. Sisa lain
Cari di seluruh proyek kata `Literature`, `LITERATURE_SECTIONS`, `UNCOVERED_TOPICS`, `ReferencesSection`, dan `data/literature`. Hapus semua sisa yang masih ada, termasuk di README. Jangan hapus kata "referensi" yang hanya berupa teks biasa di formulir atau catatan.

## C. Perjelas pesan error masuk

Di `src/contexts/AuthContext.tsx`, pada fungsi pemetaan kode error (yang memuat `case 'auth/operation-not-allowed':`), tambahkan `case` ini tepat sebelumnya:

```ts
case 'auth/admin-restricted-operation':
  return 'Masuk sebagai tamu atau pendaftaran akun sedang dinonaktifkan oleh pengelola aplikasi.';
```

## D. Verifikasi

1. Jalankan `npm run lint`, `npm test`, dan `npm run build`. Semuanya harus lolos.
2. Pastikan tidak ada lagi impor `ReferencesSection` atau `data/literature`, dan halaman depan masih menampilkan daftar komponen MYCOBOX.
3. Pastikan menu samping tidak menampilkan Referensi dan `/app/referensi` dialihkan ke Ringkasan.
4. Laporkan daftar file yang berubah dan hasil ketiga perintah. Sebutkan jika ada yang belum diuji.
