import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { FIREBASE_PROJECT_ID, FIREBASE_RTDB_URL } from '../../lib/firebase';
import {
  resolveSpeciesValue,
  SPECIES_OTHER_OPTION,
  SPECIES_PRESETS,
} from '../../lib/species';
import type { SaveThresholdInput } from '../../hooks/useMycoRealtimeData';
import type {
  AppUserProfile,
  EnvironmentalThreshold,
  ProductionBatch,
  UserRole,
} from '../../types/myco';

interface GuideSettingsSectionProps {
  batches: ProductionBatch[];
  thresholds: EnvironmentalThreshold[];
  offlineTimeoutSeconds: number;
  isAdmin: boolean;
  authorLabel: string;
  onSaveThreshold: (
    input: SaveThresholdInput,
    authorLabel: string,
  ) => Promise<void>;
  onDeleteThreshold: (id: string) => Promise<void>;
  onSaveOfflineTimeout: (seconds: number) => Promise<void>;
}

function parseOptNum(val: string): number | null {
  if (!val.trim()) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function GuideSettingsSection({
  batches,
  thresholds,
  offlineTimeoutSeconds,
  isAdmin,
  authorLabel,
  onSaveThreshold,
  onDeleteThreshold,
  onSaveOfflineTimeout,
}: GuideSettingsSectionProps) {
  const { listUsersForAdmin, updateUserRole } = useAuth();

  const [scopeType, setScopeType] = useState<'species' | 'batch'>('species');
  const [speciesChoice, setSpeciesChoice] = useState<string>(SPECIES_PRESETS[0]);
  const [speciesCustom, setSpeciesCustom] = useState('');
  const [scopeValue, setScopeValue] = useState('');
  const [tempMin, setTempMin] = useState('');
  const [tempMax, setTempMax] = useState('');
  const [humMin, setHumMin] = useState('');
  const [humMax, setHumMax] = useState('');
  const [subMin, setSubMin] = useState('');
  const [subMax, setSubMax] = useState('');
  const [savingThreshold, setSavingThreshold] = useState(false);

  const [timeoutInput, setTimeoutInput] = useState(String(offlineTimeoutSeconds));
  const [savingTimeout, setSavingTimeout] = useState(false);

  const [usersList, setUsersList] = useState<AppUserProfile[]>([]);
  const [deviceIds, setDeviceIds] = useState<Record<string, string>>({});
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setTimeoutInput(String(offlineTimeoutSeconds));
  }, [offlineTimeoutSeconds]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    setLoadingUsers(true);
    listUsersForAdmin()
      .then((res) => {
        if (active) {
          setUsersList(res);
          const map: Record<string, string> = {};
          res.forEach((u) => {
            if (u.device_id) map[u.uid] = u.device_id;
          });
          setDeviceIds(map);
        }
      })
      .catch(() => {
        // empty state handled cleanly
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, listUsersForAdmin]);

  const handleSaveThreshold = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const resolvedScopeValue =
      scopeType === 'species'
        ? resolveSpeciesValue(speciesChoice, speciesCustom)
        : scopeValue.trim();

    if (!resolvedScopeValue) {
      setFeedback({
        type: 'err',
        text: 'Tentukan nama spesies atau kode batch yang dikaitkan dengan batas ini.',
      });
      return;
    }

    const matchedBatch =
      scopeType === 'batch'
        ? batches.find((b) => b.id === resolvedScopeValue || b.code === resolvedScopeValue)
        : null;

    setSavingThreshold(true);
    try {
      await onSaveThreshold(
        {
          scope_type: scopeType,
          scope_id: matchedBatch ? matchedBatch.id : resolvedScopeValue,
          scope_label: matchedBatch
            ? `Batch ${matchedBatch.code} (${matchedBatch.species})`
            : `Spesies ${resolvedScopeValue}`,
          temp_min: parseOptNum(tempMin),
          temp_max: parseOptNum(tempMax),
          humidity_min: parseOptNum(humMin),
          humidity_max: parseOptNum(humMax),
          substrate_temp_min: parseOptNum(subMin),
          substrate_temp_max: parseOptNum(subMax),
        },
        authorLabel,
      );
      setScopeValue('');
      setSpeciesCustom('');
      setTempMin('');
      setTempMax('');
      setHumMin('');
      setHumMax('');
      setSubMin('');
      setSubMax('');
      setFeedback({ type: 'ok', text: 'Batas status berhasil disimpan.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan batas status.',
      });
    } finally {
      setSavingThreshold(false);
    }
  };

  const handleSaveTimeout = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const val = Number(timeoutInput);
    if (!Number.isFinite(val) || val < 30 || val > 86400) {
      setFeedback({
        type: 'err',
        text: 'Batas waktu offline harus antara 30 hingga 86400 detik.',
      });
      return;
    }
    setSavingTimeout(true);
    try {
      await onSaveOfflineTimeout(val);
      setFeedback({ type: 'ok', text: 'Batas waktu offline perangkat berhasil diperbarui.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan batas waktu offline.',
      });
    } finally {
      setSavingTimeout(false);
    }
  };

  const handleRoleChange = async (uid: string, role: UserRole) => {
    setFeedback(null);
    try {
      const assignedDevice = role === 'device' ? deviceIds[uid] || 'MYCOBOX-001' : undefined;
      await updateUserRole(uid, role, assignedDevice);
      setUsersList((prev) =>
        prev.map((u) =>
          u.uid === uid ? { ...u, role, device_id: assignedDevice } : u,
        ),
      );
      if (assignedDevice) {
        setDeviceIds((prev) => ({ ...prev, [uid]: assignedDevice }));
      }
      setFeedback({ type: 'ok', text: 'Peran pengguna berhasil diperbarui.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui peran pengguna.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]">
          Panduan & Pengaturan
        </h1>
        <p className="mt-1 text-sm text-[#5A635C]">
          Konfigurasi batas status Normal / Perlu Perhatian (kosong sampai diisi Admin), peran pengguna, dan panduan integrasi ESP32.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg text-xs sm:text-sm border ${
            feedback.type === 'ok'
              ? 'bg-[#246A3E]/8 border-[#246A3E]/25 text-[#1B4D2E]'
              : 'bg-[#9B2C2C]/8 border-[#9B2C2C]/25 text-[#7F1D1D]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Pengaturan Batas Status Lingkungan */}
      <section className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#1A231C]">
            Batas status lingkungan (Normal / Perlu Perhatian)
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#5A635C]">
            Sistem tidak menetapkan angka suhu atau kelembapan ideal bawaan. Isi batas di bawah sesuai protokol penelitian spesies atau batch yang sedang diuji.
          </p>
        </div>

        {isAdmin ? (
          <form
            onSubmit={handleSaveThreshold}
            className="space-y-4 pb-5 border-b border-[#E4E0D8]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A231C] mb-1">
                  Kaitkan batas dengan
                </label>
                <select
                  value={scopeType}
                  onChange={(e) => {
                    setScopeType(e.target.value as 'species' | 'batch');
                    setScopeValue('');
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                >
                  <option value="species">Spesies jamur</option>
                  <option value="batch">Batch produksi</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1A231C] mb-1">
                  {scopeType === 'species' ? 'Spesies jamur' : 'Pilih batch'}
                </label>
                {scopeType === 'species' ? (
                  <div className="space-y-2">
                    <select
                      value={speciesChoice}
                      onChange={(e) => setSpeciesChoice(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                    >
                      {SPECIES_PRESETS.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                      <option value={SPECIES_OTHER_OPTION}>Lainnya</option>
                    </select>
                    {speciesChoice === SPECIES_OTHER_OPTION && (
                      <input
                        type="text"
                        value={speciesCustom}
                        onChange={(e) => setSpeciesCustom(e.target.value)}
                        placeholder="Tuliskan nama spesies persis"
                        className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                      />
                    )}
                  </div>
                ) : batches.length > 0 ? (
                  <select
                    value={scopeValue}
                    onChange={(e) => setScopeValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  >
                    <option value="">Pilih batch</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.species}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={scopeValue}
                    onChange={(e) => setScopeValue(e.target.value)}
                    placeholder="Kode batch"
                    className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs font-medium text-[#1A231C] mb-1.5">
                  Suhu ruang (°C)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={tempMin}
                    onChange={(e) => setTempMin(e.target.value)}
                    placeholder="Min"
                    className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={tempMax}
                    onChange={(e) => setTempMax(e.target.value)}
                    placeholder="Maks"
                    className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#1A231C] mb-1.5">
                  Kelembapan (% RH)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={humMin}
                    onChange={(e) => setHumMin(e.target.value)}
                    placeholder="Min"
                    className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={humMax}
                    onChange={(e) => setHumMax(e.target.value)}
                    placeholder="Maks"
                    className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#1A231C] mb-1.5">
                  Suhu substrat (°C)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={subMin}
                    onChange={(e) => setSubMin(e.target.value)}
                    placeholder="Min"
                    className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={subMax}
                    onChange={(e) => setSubMax(e.target.value)}
                    placeholder="Maks"
                    className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingThreshold}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-60 cursor-pointer"
            >
              {savingThreshold ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Simpan Batas
            </button>
          </form>
        ) : (
          <p className="text-xs text-[#8B6239]">
            Hanya Admin terverifikasi yang dapat mengisi atau mengubah batas status lingkungan.
          </p>
        )}

        {thresholds.length === 0 ? (
          <p className="text-sm text-[#5A635C]">
            Belum ada batas status yang diisi. Dashboard akan menampilkan status{' '}
            <span className="font-medium text-[#1A231C]">"Batas belum diatur"</span>{' '}
            saat data sensor aktif hingga Admin mengaturnya.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E0D8]">
            {thresholds.map((t) => (
              <div
                key={t.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-medium text-[#1A231C]">{t.scope_label}</p>
                  <p className="text-xs font-mono text-[#5A635C] tabular-nums mt-0.5">
                    Suhu ruang: {t.temp_min ?? '—'}–{t.temp_max ?? '—'} °C · RH:{' '}
                    {t.humidity_min ?? '—'}–{t.humidity_max ?? '—'} % · Substrat:{' '}
                    {t.substrate_temp_min ?? '—'}–{t.substrate_temp_max ?? '—'} °C
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    aria-label="Hapus batas"
                    onClick={async () => {
                      try {
                        await onDeleteThreshold(t.id);
                      } catch {
                        setFeedback({ type: 'err', text: 'Gagal menghapus batas.' });
                      }
                    }}
                    className="p-2 text-[#9B2C2C] hover:bg-[#9B2C2C]/8 rounded-lg self-start sm:self-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {isAdmin && (
        <section className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A231C]">
            Batas waktu koneksi perangkat (offline)
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#5A635C] mb-4">
            Status "Perangkat offline" dihitung dari selisih waktu sekarang terhadap{' '}
            <span className="font-mono">status/last_seen</span> (waktu server Firebase).
          </p>
          <form onSubmit={handleSaveTimeout} className="flex flex-wrap items-center gap-3">
            <input
              type="number"
              min="30"
              max="86400"
              value={timeoutInput}
              onChange={(e) => setTimeoutInput(e.target.value)}
              className="w-36 px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg tabular-nums"
            />
            <span className="text-sm text-[#5A635C]">detik</span>
            <button
              type="submit"
              disabled={savingTimeout}
              className="px-4 py-2 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-60 cursor-pointer"
            >
              Simpan
            </button>
          </form>
        </section>
      )}

      {isAdmin && (
        <section className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A231C] mb-1">
            Manajemen peran pengguna (RTDB)
          </h2>
          <p className="text-xs sm:text-sm text-[#5A635C] mb-4">
            Tentukan peran Admin, Peneliti, Tamu, atau Perangkat (ESP32). Email tidak disimpan di database aplikasi.
          </p>
          {loadingUsers ? (
            <p className="text-sm text-[#5A635C]">Memuat daftar pengguna...</p>
          ) : usersList.length === 0 ? (
            <p className="text-sm text-[#5A635C]">Belum ada pengguna terdaftar.</p>
          ) : (
            <div className="divide-y divide-[#E4E0D8]">
              {usersList.map((u) => (
                <div
                  key={u.uid}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-medium text-[#1A231C]">{u.displayName}</p>
                    <p className="text-xs font-mono text-[#5A635C]">UID: {u.uid}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {u.role === 'device' && (
                      <input
                        type="text"
                        value={deviceIds[u.uid] || ''}
                        onChange={(e) =>
                          setDeviceIds((prev) => ({ ...prev, [u.uid]: e.target.value }))
                        }
                        placeholder="MYCOBOX-001"
                        className="w-36 px-2.5 py-1.5 text-xs font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                      />
                    )}
                    <select
                      aria-label={`Peran untuk ${u.displayName}`}
                      value={u.role}
                      onChange={(e) =>
                        handleRoleChange(u.uid, e.target.value as UserRole)
                      }
                      className="px-3 py-1.5 text-xs font-medium bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                    >
                      <option value="tamu">Tamu</option>
                      <option value="peneliti">Peneliti</option>
                      <option value="admin">Admin</option>
                      <option value="device">Perangkat</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="bg-[#F3F1EC] border border-[#E4E0D8] rounded-xl p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#1A231C]">
          Panduan koneksi Firebase & perangkat ESP32
        </h2>

        <div className="text-sm text-[#5A635C] space-y-2 leading-relaxed">
          <p>
            1. Deploy aturan keamanan RTDB proyek{' '}
            <span className="font-mono text-[#1A231C]">{FIREBASE_PROJECT_ID}</span>{' '}
            dengan perintah <span className="font-mono text-[#1A231C]">firebase deploy --only database</span>.
          </p>
          <p>
            2. Aktifkan provider <span className="font-medium text-[#1A231C]">Google</span>,{' '}
            <span className="font-medium text-[#1A231C]">Email/Password</span>, dan{' '}
            <span className="font-medium text-[#1A231C]">Anonymous</span> pada Firebase Authentication.
          </p>
          <p>
            3. URL database aktif:{' '}
            <span className="font-mono text-xs break-all text-[#1A231C]">{FIREBASE_RTDB_URL}</span>.
          </p>
          <p>
            4. Jalur <span className="font-mono text-[#244F31]">devices/MYCOBOX-001</span>{' '}
            hanya boleh ditulis oleh akun dengan <span className="font-mono">role: "device"</span>{' '}
            dan <span className="font-mono">device_id: "MYCOBOX-001"</span> (bukan admin).
          </p>
          <p>
            5. Foto observasi dikompres otomatis di browser (&lt;200 KB JPEG) lalu disimpan terpisah di{' '}
            <span className="font-mono text-[#244F31]">batch_photos/$batchId/$obsId</span>.
          </p>
        </div>
      </section>
    </div>
  );
}
