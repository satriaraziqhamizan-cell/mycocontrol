import { useState, type FormEvent } from 'react';
import { Eye, Loader2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const LOGO_URL = '/images/mycoplast-logo.webp';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function LoginModal({ open, onClose, onSuccess }: LoginModalProps) {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    enterAsGuest,
    authError,
    clearAuthError,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const displayedError = localError || authError;

  const handleModeSwitch = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setLocalError(null);
    clearAuthError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (!email.trim() || !password) {
      setLocalError('Lengkapi alamat email dan kata sandi.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setLocalError('Masukkan nama lengkap minimal 2 karakter.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setLocalError('Kata sandi minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    const ok =
      mode === 'login'
        ? await loginWithEmail(email, password)
        : await registerWithEmail(name, email, password);
    setSubmitting(false);

    if (ok) {
      onSuccess();
    }
  };

  const handleGoogle = async () => {
    setLocalError(null);
    clearAuthError();
    setSubmitting(true);
    const ok = await loginWithGoogle();
    setSubmitting(false);
    if (ok) {
      onSuccess();
    }
  };

  const handleGuest = async () => {
    setLocalError(null);
    clearAuthError();
    setSubmitting(true);
    const ok = await enterAsGuest();
    setSubmitting(false);
    if (ok) {
      onSuccess();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A231C]/45 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-md bg-white border border-[#E4E0D8] rounded-2xl p-6 sm:p-7 relative max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela masuk"
          className="absolute right-4 top-4 p-2 rounded-lg text-[#5A635C] hover:bg-[#F3F1EC] hover:text-[#1A231C] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <img
            src={LOGO_URL}
            alt="Logo MYCOPLAST"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover border border-[#E4E0D8]"
          />
          <div>
            <h2
              id="login-modal-title"
              className="font-display text-xl font-semibold text-[#1A231C]"
            >
              MYCOCONTROL
            </h2>
            <p className="text-xs text-[#5A635C]">Masuk untuk memantau riset MYCOPLAST</p>
          </div>
        </div>

        {/* Interactive mode tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3F1EC] rounded-lg mb-5">
          <button
            type="button"
            onClick={() => handleModeSwitch('login')}
            className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#1A231C] shadow-xs'
                : 'text-[#5A635C] hover:text-[#1A231C]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('register')}
            className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-[#1A231C] shadow-xs'
                : 'text-[#5A635C] hover:text-[#1A231C]'
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {displayedError && (
          <div className="mb-4 p-3 rounded-lg bg-[#9B2C2C]/8 border border-[#9B2C2C]/25 text-xs text-[#7F1D1D] leading-relaxed">
            {displayedError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-medium text-[#1A231C] mb-1.5"
              >
                Nama lengkap
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama peneliti"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#244F31]/30 focus:border-[#244F31]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-[#1A231C] mb-1.5"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@institusi.ac.id"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#244F31]/30 focus:border-[#244F31]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-[#1A231C] mb-1.5"
            >
              Kata sandi
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#244F31]/30 focus:border-[#244F31]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Masuk dengan Email' : 'Buat Akun'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E4E0D8]" />
          <span className="text-xs text-[#5A635C]">atau</span>
          <div className="h-px flex-1 bg-[#E4E0D8]" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 text-sm font-medium bg-white border border-[#E4E0D8] text-[#1A231C] rounded-lg hover:bg-[#F3F1EC] disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            Masuk dengan Google
          </button>

          <button
            type="button"
            onClick={handleGuest}
            className="w-full py-2.5 px-4 text-sm font-medium bg-[#F3F1EC] text-[#1A231C] rounded-lg hover:bg-[#E9E6DE] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-[#5A635C]" />
            Lihat sebagai Tamu (Hanya Lihat)
          </button>
        </div>

        <p className="mt-5 text-xs text-[#5A635C] leading-relaxed text-center">
          Peran akses: Admin (pengaturan & peran), Peneliti (kelola batch & uji material), dan Tamu (hanya melihat data). Akun baru otomatis berstatus Tamu sampai ditetapkan Admin.
        </p>
      </div>
    </div>
  );
}
