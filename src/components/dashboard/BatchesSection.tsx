import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { ImagePlus, Link2, Loader2, Plus, Trash2, Unlink } from 'lucide-react';
import {
  SPECIES_OTHER_OPTION,
  SPECIES_PRESETS,
  resolveSpeciesValue,
  splitSpeciesValue,
} from '../../lib/species';
import { getIncubationDays } from '../../lib/status';
import type { CreateBatchInput } from '../../hooks/useMycoRealtimeData';
import type {
  BatchStatus,
  EnvironmentalThreshold,
  Esp32SensorPayload,
  FormulaType,
  ProductionBatch,
} from '../../types/myco';

const BatchSensorSummaryCard = lazy(() =>
  import('./BatchSensorSummaryCard').then((m) => ({
    default: m.BatchSensorSummaryCard,
  })),
);

interface BatchesSectionProps {
  batches: ProductionBatch[];
  activeBatchIds: string[];
  thresholds: EnvironmentalThreshold[];
  canWrite: boolean;
  isAdmin: boolean;
  needsEmailVerification: boolean;
  authorLabel: string;
  fetchHistoryRange: (startIso: string, endIso: string) => Promise<Esp32SensorPayload[]>;
  fetchBatchPhotos: (batchId: string) => Promise<Record<string, string>>;
  onToggleActiveBatch: (batchId: string, linked: boolean) => Promise<void>;
  onCreateBatch: (input: CreateBatchInput, authorLabel: string) => Promise<void>;
  onUpdateBatch: (
    batchId: string,
    patch: Partial<
      Pick<
        ProductionBatch,
        'status' | 'start_at' | 'end_at' | 'notes' | 'species' | 'substrate_description'
      >
    >,
  ) => Promise<void>;
  onDeleteBatch: (batchId: string) => Promise<void>;
  onAddObservation: (
    batchId: string,
    note: string,
    date: string,
    authorLabel: string,
    photoFile: File | null,
  ) => Promise<{ obsId: string; photoDataUrl: string | null }>;
}

const FORMULA_OPTIONS: FormulaType[] = ['Formula A', 'Formula B', 'Formula C'];
const STATUS_OPTIONS: BatchStatus[] = [
  'Persiapan',
  'Inkubasi',
  'Pengeringan',
  'Pengujian',
  'Selesai',
  'Terkontaminasi',
];

function parseOptionalNumber(val: string): number | null {
  if (!val.trim()) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export function BatchesSection({
  batches,
  activeBatchIds,
  thresholds,
  canWrite,
  isAdmin,
  needsEmailVerification,
  authorLabel,
  fetchHistoryRange,
  fetchBatchPhotos,
  onToggleActiveBatch,
  onCreateBatch,
  onUpdateBatch,
  onDeleteBatch,
  onAddObservation,
}: BatchesSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Batch form state
  const [code, setCode] = useState('');
  const [formula, setFormula] = useState<FormulaType>('Formula A');
  const [substrateDescription, setSubstrateDescription] = useState('');
  const [substrateWeight, setSubstrateWeight] = useState('');
  const [speciesChoice, setSpeciesChoice] = useState<string>(SPECIES_PRESETS[0]);
  const [speciesCustom, setSpeciesCustom] = useState('');
  const [inoculumAmount, setInoculumAmount] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<BatchStatus>('Persiapan');
  const [notes, setNotes] = useState('');

  // Editable window/species state for selected batch
  const [editSpeciesChoice, setEditSpeciesChoice] = useState<string>(SPECIES_PRESETS[0]);
  const [editSpeciesCustom, setEditSpeciesCustom] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [savingWindow, setSavingWindow] = useState(false);

  // Observation form state
  const [obsDate, setObsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [obsNote, setObsNote] = useState('');
  const [obsFile, setObsFile] = useState<File | null>(null);
  const [obsSubmitting, setObsSubmitting] = useState(false);

  // Foto dimuat terpisah hanya untuk batch yang sedang dibuka
  const [loadedPhotos, setLoadedPhotos] = useState<Record<string, string>>({});
  const [loadingPhotos, setLoadingPhotos] = useState(false);

  const selectedBatch = batches.find((b) => b.id === selectedBatchId) || batches[0] || null;

  useEffect(() => {
    if (!selectedBatch) {
      setLoadedPhotos({});
      return;
    }
    let cancelled = false;
    setLoadingPhotos(true);
    fetchBatchPhotos(selectedBatch.id)
      .then((map) => {
        if (!cancelled) setLoadedPhotos(map);
      })
      .catch(() => {
        if (!cancelled) setLoadedPhotos({});
      })
      .finally(() => {
        if (!cancelled) setLoadingPhotos(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBatch?.id, fetchBatchPhotos]);

  useEffect(() => {
    if (!selectedBatch) {
      setEditSpeciesChoice(SPECIES_PRESETS[0]);
      setEditSpeciesCustom('');
      setEditStartDate('');
      setEditEndDate('');
      return;
    }
    const split = splitSpeciesValue(selectedBatch.species);
    setEditSpeciesChoice(split.choice);
    setEditSpeciesCustom(split.customText);
    setEditStartDate(
      selectedBatch.start_at ? selectedBatch.start_at.slice(0, 10) : selectedBatch.start_date,
    );
    setEditEndDate(selectedBatch.end_at ? selectedBatch.end_at.slice(0, 10) : '');
  }, [
    selectedBatch?.id,
    selectedBatch?.species,
    selectedBatch?.start_at,
    selectedBatch?.start_date,
    selectedBatch?.end_at,
  ]);

  const observations = selectedBatch?.observations
    ? Object.entries(selectedBatch.observations)
        .map(([id, value]) => ({ id, ...value }))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
    : [];

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const resolvedSpecies = resolveSpeciesValue(speciesChoice, speciesCustom);
    if (!code.trim() || !resolvedSpecies || !startDate) {
      setFeedback({
        type: 'err',
        text: 'Kode batch, spesies jamur, dan tanggal mulai wajib diisi.',
      });
      return;
    }
    if (endDate && endDate < startDate) {
      setFeedback({
        type: 'err',
        text: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await onCreateBatch(
        {
          code,
          formula,
          substrate_description: substrateDescription,
          substrate_weight_g: parseOptionalNumber(substrateWeight),
          species: resolvedSpecies,
          inoculum_amount_g: parseOptionalNumber(inoculumAmount),
          start_date: startDate,
          start_at: new Date(`${startDate}T00:00:00.000Z`).toISOString(),
          end_at: endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : null,
          status,
          notes,
        },
        authorLabel,
      );
      setCode('');
      setSubstrateDescription('');
      setSubstrateWeight('');
      setSpeciesChoice(SPECIES_PRESETS[0]);
      setSpeciesCustom('');
      setInoculumAmount('');
      setEndDate('');
      setNotes('');
      setShowForm(false);
      setFeedback({ type: 'ok', text: 'Batch produksi berhasil ditambahkan ke database.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan batch produksi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveBatchWindow = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;
    setFeedback(null);
    const resolvedSpecies = resolveSpeciesValue(editSpeciesChoice, editSpeciesCustom);
    if (!resolvedSpecies || !editStartDate) {
      setFeedback({
        type: 'err',
        text: 'Spesies jamur dan tanggal mulai wajib diisi.',
      });
      return;
    }
    if (editEndDate && editEndDate < editStartDate) {
      setFeedback({
        type: 'err',
        text: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
      });
      return;
    }

    setSavingWindow(true);
    try {
      await onUpdateBatch(selectedBatch.id, {
        species: resolvedSpecies,
        start_at: new Date(`${editStartDate}T00:00:00.000Z`).toISOString(),
        end_at: editEndDate ? new Date(`${editEndDate}T23:59:59.999Z`).toISOString() : null,
      });
      setFeedback({ type: 'ok', text: 'Periode dan spesies batch berhasil diperbarui.' });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal memperbarui periode atau spesies batch.',
      });
    } finally {
      setSavingWindow(false);
    }
  };

  const handleAddObs = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;
    setFeedback(null);
    if (!obsNote.trim()) {
      setFeedback({ type: 'err', text: 'Tuliskan catatan perkembangan terlebih dahulu.' });
      return;
    }

    setObsSubmitting(true);
    try {
      const { obsId, photoDataUrl } = await onAddObservation(
        selectedBatch.id,
        obsNote,
        obsDate,
        authorLabel,
        obsFile,
      );
      if (photoDataUrl) {
        setLoadedPhotos((prev) => ({ ...prev, [obsId]: photoDataUrl }));
      }
      setObsNote('');
      setObsFile(null);
      setFeedback({ type: 'ok', text: 'Catatan perkembangan berhasil disimpan.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan catatan.',
      });
    } finally {
      setObsSubmitting(false);
    }
  };

  const isSelectedLinked = Boolean(
    selectedBatch && activeBatchIds.includes(selectedBatch.id),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]">
            Batch Produksi
          </h1>
          <p className="mt-1 text-sm text-[#5A635C]">
            Pencatatan komposisi substrat, spesies, status inkubasi, serta dokumentasi foto terkompresi.
          </p>
        </div>
        <button
          type="button"
          disabled={!canWrite}
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Tutup Form' : 'Tambah Batch'}
        </button>
      </div>

      {!canWrite && (
        <div className="bg-[#F3F1EC] border border-[#E4E0D8] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#5A635C]">
          {needsEmailVerification
            ? 'Verifikasi alamat email Anda terlebih dahulu untuk menambah atau mengubah data batch.'
            : 'Mode hanya lihat. Masuk sebagai Admin atau Peneliti terverifikasi untuk mengelola batch.'}
        </div>
      )}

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

      {canWrite && showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-[#1A231C]">
            Tambah batch produksi baru
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Kode batch *
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Contoh: MYCO-001"
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Formula
              </label>
              <select
                value={formula}
                onChange={(e) => setFormula(e.target.value as FormulaType)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              >
                {FORMULA_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Spesies jamur *
              </label>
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
                <option value={SPECIES_OTHER_OPTION}>Lainnya (ketik manual)</option>
              </select>
              {speciesChoice === SPECIES_OTHER_OPTION && (
                <input
                  type="text"
                  value={speciesCustom}
                  onChange={(e) => setSpeciesCustom(e.target.value)}
                  placeholder="Tulis nama spesies jamur"
                  className="mt-2 w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                />
              )}
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Komposisi substrat
              </label>
              <input
                type="text"
                value={substrateDescription}
                onChange={(e) => setSubstrateDescription(e.target.value)}
                placeholder="Contoh: serbuk gergaji / sekam padi / TKKS"
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Status awal
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BatchStatus)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Tanggal mulai *
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Tanggal selesai (opsional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Berat substrat (gram)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={substrateWeight}
                onChange={(e) => setSubstrateWeight(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Jumlah inokulum (gram)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={inoculumAmount}
                onChange={(e) => setInoculumAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1A231C] mb-1">
              Catatan awal (opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-[#5A635C] hover:bg-[#F3F1EC] rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Batch
            </button>
          </div>
        </form>
      )}

      {batches.length === 0 ? (
        <div className="bg-white border border-dashed border-[#E4E0D8] rounded-xl p-10 text-center">
          <h2 className="font-display text-base font-semibold text-[#1A231C]">
            Belum ada batch produksi
          </h2>
          <p className="mt-1.5 text-sm text-[#5A635C] max-w-md mx-auto">
            {canWrite
              ? 'Klik tombol "Tambah Batch" untuk mulai mencatat eksperimen substrat dan perkembangan miselium.'
              : 'Data batch produksi akan tampil di sini setelah peneliti menambahkannya ke Firebase.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-white border border-[#E4E0D8] rounded-xl divide-y divide-[#E4E0D8] overflow-hidden self-start">
            {batches.map((b) => {
              const active = selectedBatch?.id === b.id;
              const linked = activeBatchIds.includes(b.id);
              const days = getIncubationDays(b.start_date);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBatchId(b.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active ? 'bg-[#F3F1EC]' : 'hover:bg-[#FAFAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-semibold text-[#1A231C]">
                      {b.code}
                    </span>
                    <span className="text-xs font-medium text-[#244F31]">{b.status}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#5A635C]">
                    {b.formula} · {b.species}
                    {linked ? ' · Dikaitkan ke MYCOBOX' : ''}
                  </p>
                  <p className="mt-1 text-xs font-mono text-[#5A635C] tabular-nums">
                    Mulai {b.start_date}
                    {days ? ` · Hari ke-${days}` : ''}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedBatch && (
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#8B6239] font-medium">
                      {selectedBatch.formula} · {selectedBatch.species}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#1A231C] mt-0.5">
                      {selectedBatch.code}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canWrite && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onToggleActiveBatch(selectedBatch.id, !isSelectedLinked);
                            } catch {
                              setFeedback({
                                type: 'err',
                                text: 'Gagal mengubah kaitan batch aktif perangkat.',
                              });
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                            isSelectedLinked
                              ? 'bg-[#244F31]/10 border-[#244F31]/30 text-[#244F31]'
                              : 'bg-[#FAFAF8] border-[#E4E0D8] text-[#1A231C]'
                          }`}
                        >
                          {isSelectedLinked ? (
                            <>
                              <Unlink className="w-3.5 h-3.5" />
                              Lepas dari MYCOBOX
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3.5 h-3.5" />
                              Kaitkan ke MYCOBOX
                            </>
                          )}
                        </button>
                        <select
                          aria-label="Ubah status batch"
                          value={selectedBatch.status}
                          onChange={async (e) => {
                            try {
                              await onUpdateBatch(selectedBatch.id, {
                                status: e.target.value as BatchStatus,
                              });
                            } catch {
                              setFeedback({
                                type: 'err',
                                text: 'Gagal memperbarui status batch.',
                              });
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-medium bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        aria-label="Hapus batch"
                        onClick={async () => {
                          try {
                            await onDeleteBatch(selectedBatch.id);
                            setSelectedBatchId(null);
                          } catch {
                            setFeedback({
                              type: 'err',
                              text: 'Gagal menghapus batch.',
                            });
                          }
                        }}
                        className="p-2 text-[#9B2C2C] hover:bg-[#9B2C2C]/8 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs sm:text-sm pt-4 border-t border-[#E4E0D8]">
                  <div>
                    <dt className="text-[#5A635C]">Status</dt>
                    <dd className="font-medium text-[#1A231C] mt-0.5">
                      {selectedBatch.status}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Tanggal mulai</dt>
                    <dd className="font-mono text-[#1A231C] mt-0.5 tabular-nums">
                      {selectedBatch.start_date}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Substrat</dt>
                    <dd className="font-mono text-[#1A231C] mt-0.5 tabular-nums">
                      {selectedBatch.substrate_weight_g !== null
                        ? `${selectedBatch.substrate_weight_g} g`
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5A635C]">Inokulum</dt>
                    <dd className="font-mono text-[#1A231C] mt-0.5 tabular-nums">
                      {selectedBatch.inoculum_amount_g !== null
                        ? `${selectedBatch.inoculum_amount_g} g`
                        : '—'}
                    </dd>
                  </div>
                </dl>

                {selectedBatch.substrate_description && (
                  <p className="mt-4 text-sm text-[#5A635C]">
                    <span className="font-medium text-[#1A231C]">Komposisi: </span>
                    {selectedBatch.substrate_description}
                  </p>
                )}

                {canWrite && (
                  <form
                    onSubmit={handleSaveBatchWindow}
                    className="mt-5 pt-4 border-t border-[#E4E0D8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
                  >
                    <div>
                      <label className="block text-xs font-medium text-[#1A231C] mb-1">
                        Spesies
                      </label>
                      <select
                        value={editSpeciesChoice}
                        onChange={(e) => setEditSpeciesChoice(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                      >
                        {SPECIES_PRESETS.map((sp) => (
                          <option key={sp} value={sp}>
                            {sp}
                          </option>
                        ))}
                        <option value={SPECIES_OTHER_OPTION}>Lainnya</option>
                      </select>
                      {editSpeciesChoice === SPECIES_OTHER_OPTION && (
                        <input
                          type="text"
                          value={editSpeciesCustom}
                          onChange={(e) => setEditSpeciesCustom(e.target.value)}
                          placeholder="Nama spesies"
                          className="mt-1.5 w-full px-2.5 py-1.5 text-xs bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1A231C] mb-1">
                        Mulai rentang sensor
                      </label>
                      <input
                        type="date"
                        value={editStartDate}
                        onChange={(e) => setEditStartDate(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1A231C] mb-1">
                        Selesai (opsional)
                      </label>
                      <input
                        type="date"
                        value={editEndDate}
                        onChange={(e) => setEditEndDate(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingWindow}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-60 cursor-pointer"
                    >
                      {savingWindow && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Simpan Periode
                    </button>
                  </form>
                )}
              </div>

              <Suspense
                fallback={
                  <div className="bg-white border border-[#E4E0D8] rounded-xl p-5 text-sm text-[#5A635C]">
                    Memuat ringkasan sensor batch...
                  </div>
                }
              >
                <BatchSensorSummaryCard
                  batch={selectedBatch}
                  thresholds={thresholds}
                  fetchHistoryRange={fetchHistoryRange}
                />
              </Suspense>

              {/* Catatan Perkembangan & Foto (RTDB batch_photos terkompresi) */}
              <div className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6 space-y-5">
                <h3 className="font-display text-lg font-semibold text-[#1A231C]">
                  Catatan perkembangan & foto
                </h3>

                {canWrite && (
                  <form
                    onSubmit={handleAddObs}
                    className="space-y-3 pb-5 border-b border-[#E4E0D8]"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#1A231C] mb-1">
                          Tanggal observasi
                        </label>
                        <input
                          type="date"
                          value={obsDate}
                          onChange={(e) => setObsDate(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#1A231C] mb-1">
                          Foto sampel (otomatis dikompres &lt;200 KB)
                        </label>
                        <label className="flex items-center gap-2 px-3 py-2 text-xs bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg cursor-pointer hover:bg-[#F3F1EC] transition-colors">
                          <ImagePlus className="w-4 h-4 text-[#244F31] shrink-0" />
                          <span className="truncate text-[#5A635C]">
                            {obsFile ? obsFile.name : 'Pilih foto (JPG/PNG/WebP)'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => setObsFile(e.target.files?.[0] || null)}
                          />
                        </label>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={obsNote}
                      onChange={(e) => setObsNote(e.target.value)}
                      placeholder="Tuliskan hasil pengamatan fisik miselium, aroma, warna, atau indikasi kontaminasi."
                      className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                    />

                    <button
                      type="submit"
                      disabled={obsSubmitting}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-60 cursor-pointer"
                    >
                      {obsSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      Simpan Catatan
                    </button>
                  </form>
                )}

                {loadingPhotos && observations.some((o) => o.has_photo) && (
                  <p className="text-xs text-[#5A635C]">Memuat foto observasi...</p>
                )}

                {observations.length === 0 ? (
                  <p className="text-sm text-[#5A635C]">
                    Belum ada catatan perkembangan untuk batch ini.
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {observations.map((obs) => {
                      const photoDataUrl = loadedPhotos[obs.id];
                      return (
                        <li
                          key={obs.id}
                          className="border-b border-[#E4E0D8]/70 last:border-none pb-4 last:pb-0"
                        >
                          <div className="flex items-center justify-between text-xs text-[#5A635C] mb-1">
                            <span className="font-mono tabular-nums">{obs.date}</span>
                            <span>{obs.author}</span>
                          </div>
                          <p className="text-sm text-[#1A231C] leading-relaxed">{obs.note}</p>
                          {photoDataUrl && (
                            <img
                              src={photoDataUrl}
                              alt={`Dokumentasi ${selectedBatch.code} tanggal ${obs.date}`}
                              className="mt-3 rounded-lg border border-[#E4E0D8] max-h-64 w-auto object-cover"
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
