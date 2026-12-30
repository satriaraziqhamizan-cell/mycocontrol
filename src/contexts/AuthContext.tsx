import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { get, ref, set, update } from 'firebase/database';
import { auth, googleProvider, rtdb } from '../lib/firebase';
import type { AppUserProfile, UserRole } from '../types/myco';

interface AuthContextValue {
  user: AppUserProfile | null;
  firebaseUser: User | null;
  authReady: boolean;
  isGuest: boolean;
  isAdmin: boolean;
  canWrite: boolean;
  needsEmailVerification: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  enterAsGuest: () => Promise<boolean>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  listUsersForAdmin: () => Promise<AppUserProfile[]>;
  updateUserRole: (uid: string, role: UserRole, deviceId?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/admin-restricted-operation':
      return 'Masuk sebagai tamu atau pendaftaran akun sedang dinonaktifkan oleh pengelola aplikasi.';
    case 'auth/operation-not-allowed':
      return 'Metode masuk tersebut belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak sesuai. Periksa kembali lalu coba lagi.';
    case 'auth/email-already-in-use':
      return 'Email tersebut sudah terdaftar. Silakan masuk menggunakan akun yang ada.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.';
    case 'auth/invalid-email':
      return 'Format email tidak valid.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum proses selesai.';
    case 'auth/popup-blocked':
      return 'Pop-up login diblokir oleh peramban. Izinkan pop-up untuk situs ini.';
    case 'auth/network-request-failed':
      return 'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
    default:
      return 'Gagal masuk. Periksa konfigurasi Firebase Authentication dan coba kembali.';
  }
}

function normalizeRole(raw: unknown): UserRole {
  if (raw === 'admin' || raw === 'peneliti' || raw === 'tamu' || raw === 'device') {
    return raw;
  }
  return 'tamu';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<AppUserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Nama tampilan sementara saat registrasi agar pembuatan profil hanya di satu tempat (onAuthStateChanged)
  const pendingDisplayNameRef = useRef<string | null>(null);
  const inFlightProfileUidRef = useRef<string | null>(null);

  const ensureUserProfile = useCallback(async (fbUser: User): Promise<AppUserProfile> => {
    if (fbUser.isAnonymous) {
      return {
        uid: fbUser.uid,
        displayName: 'Tamu (Hanya Lihat)',
        role: 'tamu',
        emailVerified: false,
        isGuest: true,
      };
    }

    const userRef = ref(rtdb, `users/${fbUser.uid}`);
    const fallbackName = (
      pendingDisplayNameRef.current ||
      fbUser.displayName ||
      'Pengguna'
    )
      .trim()
      .slice(0, 120);

    try {
      const snap = await get(userRef);
      if (snap.exists()) {
        const data = snap.val() as Record<string, unknown>;
        const resolvedName =
          data && typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName.trim()
            : fallbackName;
        return {
          uid: fbUser.uid,
          displayName: resolvedName,
          role: normalizeRole(data?.role),
          device_id:
            data && typeof data.device_id === 'string' ? data.device_id : undefined,
          createdAt:
            data && typeof data.createdAt === 'string' ? data.createdAt : undefined,
          emailVerified: fbUser.emailVerified,
          isGuest: false,
        };
      }

      // Buat profil sekali saja dengan peran awal wajib "tamu" (tanpa menyimpan email)
      const createdAt = new Date().toISOString();
      await set(userRef, {
        displayName: fallbackName || 'Pengguna',
        role: 'tamu',
        createdAt,
      });

      pendingDisplayNameRef.current = null;

      return {
        uid: fbUser.uid,
        displayName: fallbackName || 'Pengguna',
        role: 'tamu',
        createdAt,
        emailVerified: fbUser.emailVerified,
        isGuest: false,
      };
    } catch {
      return {
        uid: fbUser.uid,
        displayName: fallbackName || 'Pengguna',
        role: 'tamu',
        emailVerified: fbUser.emailVerified,
        isGuest: false,
      };
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      if (inFlightProfileUidRef.current === fbUser.uid) {
        return;
      }
      inFlightProfileUidRef.current = fbUser.uid;
      try {
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
      } finally {
        inFlightProfileUidRef.current = null;
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [ensureUserProfile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      setAuthError(null);
      try {
        const cleanName = name.trim().slice(0, 120);
        pendingDisplayNameRef.current = cleanName || 'Pengguna';
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // User dapat mengirim ulang dari banner verifikasi
        }
        // Tidak memanggil ensureUserProfile di sini agar profil hanya dibuat satu kali di onAuthStateChanged
        return true;
      } catch (err) {
        pendingDisplayNameRef.current = null;
        setAuthError(mapFirebaseAuthError(err));
        return false;
      }
    },
    [],
  );

  const enterAsGuest = useCallback(async () => {
    setAuthError(null);
    try {
      if (auth.currentUser) {
        return true;
      }
      await signInAnonymously(auth);
      return true;
    } catch (err) {
      setAuthError(
        mapFirebaseAuthError(err).includes('belum diaktifkan')
          ? 'Login Anonymous (Tamu) belum diaktifkan di Firebase Console (Authentication → Sign-in method → Anonymous).'
          : mapFirebaseAuthError(err),
      );
      return false;
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser || auth.currentUser.isAnonymous) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser || auth.currentUser.isAnonymous) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setFirebaseUser(auth.currentUser);
    setUser((prev) => (prev ? { ...prev, emailVerified: verified } : prev));
    return verified;
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    pendingDisplayNameRef.current = null;
    if (auth.currentUser) {
      await signOut(auth);
    }
    setUser(null);
  }, []);

  const listUsersForAdmin = useCallback(async (): Promise<AppUserProfile[]> => {
    if (!auth.currentUser || user?.role !== 'admin' || !user?.emailVerified) return [];
    const snap = await get(ref(rtdb, 'users'));
    if (!snap.exists()) return [];
    const val = snap.val() as Record<string, Record<string, unknown>>;
    return Object.entries(val).map(([uid, raw]) => ({
      uid,
      displayName:
        typeof raw?.displayName === 'string' ? raw.displayName : 'Pengguna',
      role: normalizeRole(raw?.role),
      device_id: typeof raw?.device_id === 'string' ? raw.device_id : undefined,
      createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : undefined,
    }));
  }, [user?.role, user?.emailVerified]);

  const updateUserRole = useCallback(
    async (uid: string, role: UserRole, deviceId?: string) => {
      if (!auth.currentUser || user?.role !== 'admin' || !user?.emailVerified) {
        throw new Error('Hanya Admin terverifikasi yang dapat mengubah peran pengguna.');
      }
      const patch: Record<string, string | null> = { role };
      if (role === 'device') {
        const cleanDev = (deviceId || '').trim().slice(0, 64);
        if (!cleanDev) {
          throw new Error('Akun perangkat wajib memiliki device_id (mis. MYCOBOX-001).');
        }
        patch.device_id = cleanDev;
      } else {
        patch.device_id = null;
      }
      await update(ref(rtdb, `users/${uid}`), patch);
    },
    [user?.role, user?.emailVerified],
  );

  const isGuest = Boolean(user?.isGuest);
  const isEmailVerified = Boolean(user?.emailVerified);
  const needsEmailVerification = Boolean(user && !isGuest && !isEmailVerified);
  const isAdmin = Boolean(user && !isGuest && isEmailVerified && user.role === 'admin');
  const canWrite = Boolean(
    user &&
      !isGuest &&
      isEmailVerified &&
      (user.role === 'admin' || user.role === 'peneliti'),
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      firebaseUser,
      authReady,
      isGuest,
      isAdmin,
      canWrite,
      needsEmailVerification,
      authError,
      clearAuthError,
      loginWithGoogle,
      loginWithEmail,
      registerWithEmail,
      enterAsGuest,
      resendVerificationEmail,
      refreshVerificationStatus,
      logout,
      listUsersForAdmin,
      updateUserRole,
    }),
    [
      user,
      firebaseUser,
      authReady,
      isGuest,
      isAdmin,
      canWrite,
      needsEmailVerification,
      authError,
      clearAuthError,
      loginWithGoogle,
      loginWithEmail,
      registerWithEmail,
      enterAsGuest,
      resendVerificationEmail,
      refreshVerificationStatus,
      logout,
      listUsersForAdmin,
      updateUserRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
