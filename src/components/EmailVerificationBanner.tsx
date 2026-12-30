import { useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function EmailVerificationBanner() {
  const {
    needsEmailVerification,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();

  const [busy, setBusy] = useState<'resend' | 'check' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!needsEmailVerification) return null;

  const handleResend = async () => {
    setBusy('resend');
    setMessage(null);
    try {
      await resendVerificationEmail();
      setMessage('Email verifikasi telah dikirim ulang. Periksa kotak masuk atau spam.');
    } catch {
      setMessage('Gagal mengirim ulang email verifikasi. Tunggu sebentar lalu coba lagi.');
    } finally {
      setBusy(null);
    }
  };

  const handleCheck = async () => {
    setBusy('check');
    setMessage(null);
    try {
      const ok = await refreshVerificationStatus();
      setMessage(
        ok
          ? 'Email berhasil diverifikasi.'
          : 'Email masih belum terverifikasi. Klik tautan pada email Anda terlebih dahulu.',
      );
    } catch {
      setMessage('Gagal memeriksa status verifikasi. Coba lagi.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-6 bg-[#FFF8EB] border border-[#E5CFA0] rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <div className="flex items-start gap-3">
        <MailCheck className="w-5 h-5 text-[#A15C16] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-[#1A231C]">Verifikasi email dulu</p>
          <p className="text-xs text-[#5A635C] mt-0.5 leading-relaxed">
            Tombol tambah, ubah, dan hapus data dinonaktifkan sampai alamat email Anda terverifikasi.
          </p>
          {message && (
            <p className="text-xs font-medium text-[#8B6239] mt-1.5">{message}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={busy !== null}
          onClick={handleResend}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#E5CFA0] text-[#1A231C] rounded-lg hover:bg-[#FAF1DF] disabled:opacity-60 cursor-pointer"
        >
          {busy === 'resend' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Kirim ulang
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={handleCheck}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-60 cursor-pointer"
        >
          {busy === 'check' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Saya sudah verifikasi
        </button>
      </div>
    </div>
  );
}
