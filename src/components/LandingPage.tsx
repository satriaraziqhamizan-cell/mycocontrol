import { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { MYCOBOX_COMPONENTS } from '../data/mycobox';

const LOGO_URL = '/images/mycoplast-logo.webp';

interface LandingPageProps {
  onOpenLogin: () => void;
  onEnterGuest: () => void;
  isAuthenticated?: boolean;
  onGoToDashboard?: () => void;
}

const FLOW_STEPS = [
  {
    order: '01',
    title: 'Limbah pertanian',
    description: 'Biomassa seperti serbuk gergaji, sekam padi, jerami, atau tandan kosong kelapa sawit.',
  },
  {
    order: '02',
    title: 'Miselium',
    description: 'Kandidat jamur Pleurotus ostreatus atau Ganoderma lucidum sebagai pengikat alami substrat.',
  },
  {
    order: '03',
    title: 'MYCOBOX',
    description: 'Ruang inkubasi bersensor suhu udara, kelembapan, dan suhu substrat berbasis ESP32.',
  },
  {
    order: '04',
    title: 'MYCOCONTROL',
    description: 'Platform web untuk memantau pembacaan sensor, batch produksi, dan dokumentasi uji.',
  },
  {
    order: '05',
    title: 'MYCOPACK',
    description: 'Prototipe material kemasan pelindung nonpangan yang dievaluasi karakteristik fisiknya.',
  },
];

export function LandingPage({
  onOpenLogin,
  onEnterGuest,
  isAuthenticated,
  onGoToDashboard,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryAction = isAuthenticated && onGoToDashboard ? onGoToDashboard : onOpenLogin;
  const primaryLabel = isAuthenticated ? 'Buka Dashboard' : 'Masuk';

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#1A231C] flex flex-col">
      {/* Top Bar — 3 zones: Wordmark | Nav Links | Primary Action */}
      <header className="sticky top-0 z-30 bg-[#FAFAF8]/95 backdrop-blur-sm border-b border-[#E4E0D8]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="inline-flex items-center gap-2.5 text-lg font-display font-semibold tracking-tight text-[#1A231C] whitespace-nowrap shrink-0"
          >
            <img
              src={LOGO_URL}
              alt="Logo MYCOPLAST"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#E4E0D8]"
            />
            MYCOPLAST
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A635C]"
          >
            <a
              href="#masalah"
              className="hover:text-[#1A231C] transition-colors whitespace-nowrap shrink-0"
            >
              Masalah
            </a>
            <a
              href="#ekosistem"
              className="hover:text-[#1A231C] transition-colors whitespace-nowrap shrink-0"
            >
              Ekosistem
            </a>
            <a
              href="#alur"
              className="hover:text-[#1A231C] transition-colors whitespace-nowrap shrink-0"
            >
              Alur
            </a>
            <a
              href="#komponen"
              className="hover:text-[#1A231C] transition-colors whitespace-nowrap shrink-0"
            >
              Komponen
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={primaryAction}
              className="px-4 py-2 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryLabel}
            </button>
            <button
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#1A231C] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="md:hidden border-t border-[#E4E0D8] bg-[#FAFAF8] px-5 py-3 flex flex-col gap-1"
          >
            <a
              href="#masalah"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#1A231C] border-b border-[#E4E0D8]/60"
            >
              Masalah
            </a>
            <a
              href="#ekosistem"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#1A231C] border-b border-[#E4E0D8]/60"
            >
              Ekosistem
            </a>
            <a
              href="#alur"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#1A231C] border-b border-[#E4E0D8]/60"
            >
              Alur
            </a>
            <a
              href="#komponen"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#1A231C]"
            >
              Komponen
            </a>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section id="beranda" className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-medium text-[#8B6239] mb-4">
                Sistem Inovasi Kemasan Berbasis Miselium · Konteks Jambi, Indonesia
              </p>
              <h1
                className="font-display font-semibold tracking-tight text-[#1A231C] leading-[1.12]"
                style={{
                  fontSize: 'clamp(2.15rem, 4.2vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                Pemantauan digital untuk riset kemasan alternatif berbasis limbah pertanian
              </h1>
              <p className="mt-5 text-base text-[#5A635C] leading-relaxed max-w-[60ch]">
                MYCOPLAST menggabungkan ruang inkubasi bersensor (MYCOBOX), platform pemantauan web (MYCOCONTROL), dan pengujian formulasi material miselium (MYCOPACK) agar proses produksi skala kecil dapat diamati, dicatat, dan dievaluasi secara lebih terukur.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={primaryAction}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {primaryLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onEnterGuest}
                  className="px-5 py-3 text-sm font-medium bg-white text-[#1A231C] border border-[#E4E0D8] rounded-lg hover:bg-[#F3F1EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Lihat sebagai Tamu
                </button>
              </div>
              <p className="mt-4 text-xs text-[#5A635C]">
                Akses tamu bersifat hanya-lihat tanpa akun, ditujukan bagi peninjau atau juri.
              </p>
            </div>

            <div className="lg:col-span-5 flex items-center justify-center">
              <div className="w-full h-full min-h-[280px] bg-[#F3F1EC] border border-[#E4E0D8] rounded-2xl p-8 sm:p-10 flex flex-col items-center justify-center text-center">
                <img
                  src={LOGO_URL}
                  alt="Emblem sirkular MYCOPLAST"
                  referrerPolicy="no-referrer"
                  className="w-44 h-44 sm:w-52 sm:h-52 rounded-full object-cover border border-[#E4E0D8]"
                />
                <p className="mt-6 font-display text-lg font-semibold text-[#1A231C]">
                  MYCOPLAST
                </p>
                <p className="mt-1 text-sm text-[#5A635C]">
                  Turning Agricultural Waste into Sustainable Packaging
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Masalah yang Diangkat */}
        <section id="masalah" className="border-t border-[#E4E0D8] bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#8B6239] mb-2">
                Permasalahan Penelitian
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]"
                style={{ textWrap: 'balance' }}
              >
                Tiga persoalan yang menjadi fokus pengembangan
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#5A635C] leading-relaxed">
                Seluruh angka di bawah bersumber dari daftar literatur awal proyek (MYCOPLAST-Literatur.md). Entri berstatus sekunder wajib diverifikasi ulang ke sumber primer sebelum dikutip dalam naskah resmi.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              <article className="border-t border-[#1A231C]/15 pt-5">
                <p className="text-xs font-mono text-[#8B6239] tabular-nums mb-2">01</p>
                <h3 className="font-display text-lg font-semibold text-[#1A231C]">
                  Ketergantungan kemasan berbasis EPS
                </h3>
                <p className="mt-2.5 text-sm text-[#5A635C] leading-relaxed">
                  Expanded Polystyrene (EPS) berasal dari petrokimia dan bertahan lama di lingkungan (tinjauan Polymers 2026, 18(16), 1946). Di Indonesia, data sekunder SIPSN KLHK melaporkan timbulan sampah nasional 2024 sekitar 33,79 juta ton dengan proporsi plastik sekitar 19,64%.
                </p>
                <p className="mt-3 text-xs text-[#5A635C]">
                  Sumber: Literatur 1.1 [Jurnal] · 7.1 [Sekunder, cek sipsn.menlhk.go.id]
                </p>
              </article>

              <article className="border-t border-[#1A231C]/15 pt-5">
                <p className="text-xs font-mono text-[#8B6239] tabular-nums mb-2">02</p>
                <h3 className="font-display text-lg font-semibold text-[#1A231C]">
                  Biomassa pertanian belum teroptimalkan
                </h3>
                <p className="mt-2.5 text-sm text-[#5A635C] leading-relaxed">
                  Di Provinsi Jambi terdapat sumber biomassa seperti tandan kosong kelapa sawit (TKKS), sekam padi, jerami, dan serbuk gergaji. Rujukan sekunder skripsi Universitas Jambi mencatat potensi TKKS Jambi sekitar 537.332 ton per tahun, namun kesesuaian tiap bahan sebagai substrat tetap memerlukan pengujian formulasi.
                </p>
                <p className="mt-3 text-xs text-[#5A635C]">
                  Sumber: Literatur 3.1 [Jurnal] · 7.3 [Sekunder, cek BPS Jambi]
                </p>
              </article>

              <article className="border-t border-[#1A231C]/15 pt-5">
                <p className="text-xs font-mono text-[#8B6239] tabular-nums mb-2">03</p>
                <h3 className="font-display text-lg font-semibold text-[#1A231C]">
                  Standardisasi produksi skala kecil
                </h3>
                <p className="mt-2.5 text-sm text-[#5A635C] leading-relaxed">
                  Tinjauan Polymers 2026 (18(13), 1652) melaporkan variasi kuat tekan antarstudi yang sangat lebar (0,03 hingga lebih dari 4 MPa), dipengaruhi variabel proses yang tidak terkontrol seperti kepadatan dan kadar air. Perbedaan rentang parameter antarstudi menegaskan perlunya pencatatan per spesies dan metode.
                </p>
                <p className="mt-3 text-xs text-[#5A635C]">
                  Sumber: Literatur 4.1 [Jurnal] · 4.2 [Jurnal]
                </p>
              </article>
            </div>

            <div className="mt-10 pt-6 border-t border-[#E4E0D8] text-xs text-[#5A635C] leading-relaxed max-w-4xl">
              Catatan kehati-hatian ilmiah: kajian LCA pada literatur (Zoungrana et al., 2025) menunjukkan hasil lingkungan material miselium bergantung pada berat, desain produk, dan transportasi, serta tidak dapat diasumsikan otomatis lebih unggul dari EPS pada semua kondisi sebelum pengujian dilakukan.
            </div>
          </div>
        </section>

        {/* 3 Komponen Utama */}
        <section id="ekosistem" className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#8B6239] mb-2">
              Ekosistem Inovasi
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]"
              style={{ textWrap: 'balance' }}
            >
              Tiga komponen yang saling terhubung
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-5 bg-white border border-[#E4E0D8] rounded-xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <p className="text-xs text-[#5A635C] mb-2">Perangkat Fisik · 01</p>
                <h3 className="font-display text-2xl font-semibold text-[#244F31]">
                  MYCOBOX
                </h3>
                <p className="mt-3 text-sm text-[#5A635C] leading-relaxed">
                  Kotak inkubasi semi-transparan berbasis ESP32 yang dilengkapi sensor suhu udara (SHT31), kelembapan relatif, sensor suhu substrat (DS18B20), kipas sirkulasi, serta mini humidifier untuk mengamati kondisi ruang tanpa sering membuka sampel.
                </p>
              </div>
              <p className="mt-6 text-xs text-[#5A635C] pt-4 border-t border-[#E4E0D8]">
                Status tahap ini: rancangan perangkat prototipe
              </p>
            </div>

            <div className="md:col-span-7 bg-[#F3F1EC] border border-[#E4E0D8] rounded-xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <p className="text-xs text-[#5A635C] mb-2">Aplikasi Digital · 02</p>
                <h3 className="font-display text-2xl font-semibold text-[#1A231C]">
                  MYCOCONTROL
                </h3>
                <p className="mt-3 text-sm text-[#5A635C] leading-relaxed">
                  Aplikasi web terhubung Firebase Realtime Database untuk memantau pembacaan sensor dari MYCOBOX, mengelola batch produksi dan dokumentasi foto perkembangan, mencatat hasil uji material antarformulasi (Formula A, B, C), serta mengekspor riwayat CSV untuk keperluan analisis penelitian.
                </p>
              </div>
              <p className="mt-6 text-xs text-[#5A635C] pt-4 border-t border-[#E4E0D8]">
                Batas status Normal dan Perlu Perhatian ditentukan admin per spesies atau batch
              </p>
            </div>

            <div className="md:col-span-12 bg-white border border-[#E4E0D8] rounded-xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="max-w-3xl">
                <p className="text-xs text-[#5A635C] mb-2">Produk Material · 03</p>
                <h3 className="font-display text-2xl font-semibold text-[#8B6239]">
                  MYCOPACK
                </h3>
                <p className="mt-2.5 text-sm text-[#5A635C] leading-relaxed">
                  Kandidat material kemasan pelindung berbasis miselium dan limbah biomassa pertanian untuk diuji parameter kolonisasi, perubahan massa, kepadatan, kuat tekan, penyerapan air, dan biodegradabilitas. Pada tahap awal diposisikan untuk pelindung barang nonpangan.
                </p>
              </div>
              <div className="text-xs text-[#5A635C] shrink-0 md:text-right">
                <p className="font-medium text-[#1A231C]">Fokus sampel awal</p>
                <p className="mt-1">Bottle protector · Packaging insert</p>
              </div>
            </div>
          </div>
        </section>

        {/* Alur Proses */}
        <section id="alur" className="border-t border-[#E4E0D8] bg-[#F3F1EC]/60">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#8B6239] mb-2">
                Alur Kerja Sistem
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]"
                style={{ textWrap: 'balance' }}
              >
                Dari limbah pertanian menuju evaluasi MYCOPACK
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {FLOW_STEPS.map((step, index) => (
                <div
                  key={step.order}
                  className="relative bg-white border border-[#E4E0D8] rounded-xl p-5 flex flex-col"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs text-[#8B6239] tabular-nums">
                      {step.order}
                    </span>
                    {index < FLOW_STEPS.length - 1 && (
                      <ArrowRight
                        aria-hidden="true"
                        className="hidden lg:block w-4 h-4 text-[#5A635C]/50"
                      />
                    )}
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#1A231C]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#5A635C] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Komponen Alat MYCOBOX */}
        <section id="komponen" className="border-t border-[#E4E0D8] bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="max-w-2xl mb-8">
              <p className="text-xs font-medium text-[#8B6239] mb-2">
                Rancangan Perangkat Keras
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]"
                style={{ textWrap: 'balance' }}
              >
                Komponen utama MYCOBOX
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#5A635C] leading-relaxed">
                Daftar komponen awal untuk prototipe pemantauan dan sirkulasi lingkungan inkubasi. Pembacaan dikirim dari ESP32 menuju Firebase Realtime Database.
              </p>
            </div>

            <div className="overflow-x-auto border border-[#E4E0D8] rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-[#F3F1EC] text-[#1A231C]">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-12">No</th>
                    <th className="py-3 px-4 font-semibold">Komponen</th>
                    <th className="py-3 px-4 font-semibold">Rekomendasi</th>
                    <th className="py-3 px-4 font-semibold">Fungsi dalam Sistem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0D8] bg-white">
                  {MYCOBOX_COMPONENTS.map((item) => (
                    <tr key={item.no} className="hover:bg-[#FAFAF8] transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-[#5A635C] tabular-nums">
                        {item.no}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1A231C] whitespace-nowrap">
                        {item.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#244F31] whitespace-nowrap">
                        {item.spec}
                      </td>
                      <td className="py-3 px-4 text-[#5A635C]">{item.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E4E0D8] bg-[#FAFAF8]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
          <div>
            <p className="font-display font-semibold text-[#1A231C]">MYCOPLAST</p>
            <p className="text-xs text-[#5A635C] mt-0.5">
              Turning Agricultural Waste into Sustainable Packaging
            </p>
          </div>
          <p className="text-xs font-medium text-[#8B6239]">
            Prototipe penelitian, belum tervalidasi
          </p>
        </div>
      </footer>
    </div>
  );
}
