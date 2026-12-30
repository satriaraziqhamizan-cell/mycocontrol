import { useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { calculateDensityKgM3, isValidNumericReading } from '../../lib/status';
import { BatchSensorSummaryCard } from './BatchSensorSummaryCard';
import type { CreateMaterialTestInput } from '../../hooks/useMycoRealtimeData';
import type {
  EnvironmentalThreshold,
  Esp32SensorPayload,
  FormulaType,
  MaterialTestRecord,
  ProductionBatch,
} from '../../types/myco';

interface MaterialTestingSectionProps {
  tests: MaterialTestRecord[];
  batches: ProductionBatch[];
  thresholds: EnvironmentalThreshold[];
  canWrite: boolean;
  isAdmin: boolean;
  authorLabel: string;
  fetchHistoryRange: (startIso: string, endIso: string) => Promise<Esp32SensorPayload[]>;
  onCreateTest: (
    input: CreateMaterialTestInput,
    authorLabel: string,
  ) => Promise<void>;
  onDeleteTest: (id: string) => Promise<void>;
}

const FORMULAS: FormulaType[] = ['Formula A', 'Formula B', 'Formula C'];

type MetricKey =
  | 'density_kg_m3'
  | 'compressive_strength_kpa'
  | 'water_absorption_pct'
  | 'biodegradability_pct';

const METRIC_LABELS: Record<MetricKey, { label: string; unit: string }> = {
  density_kg_m3: { label: 'Kepadatan rata-rata', unit: 'kg/m³' },
  compressive_strength_kpa: { label: 'Kuat tekan rata-rata', unit: 'kPa' },
  water_absorption_pct: { label: 'Penyerapan air rata-rata', unit: '%' },
  biodegradability_pct: { label: 'Biodegradabilitas rata-rata', unit: '%' },
};

function parseOptNum(val: string): number | null {
  if (!val.trim()) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function MaterialTestingSection({
  tests,
  batches,
  thresholds,
  canWrite,
  isAdmin,
  authorLabel,
  fetchHistoryRange,
  onCreateTest,
  onDeleteTest,
}: MaterialTestingSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [metric, setMetric] = useState<MetricKey>('compressive_strength_kpa');
  const [summaryBatchId, setSummaryBatchId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedSummaryBatch =
    batches.find((b) => b.id === summaryBatchId) || batches[0] || null;

  const [batchId, setBatchId] = useState('');
  const [formula, setFormula] = useState<FormulaType>('Formula A');
  const [testDate, setTestDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [colonizationDays, setColonizationDays] = useState('');
  const [massG, setMassG] = useState('');
  const [lengthCm, setLengthCm] = useState('');
  const [widthCm, setWidthCm] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [compressiveKpa, setCompressiveKpa] = useState('');
  const [waterAbsPct, setWaterAbsPct] = useState('');
  const [bioPct, setBioPct] = useState('');
  const [notes, setNotes] = useState('');

  const previewDensity = calculateDensityKgM3(
    parseOptNum(massG),
    parseOptNum(lengthCm),
    parseOptNum(widthCm),
    parseOptNum(heightCm),
  );

  const comparisonData = useMemo(() => {
    return FORMULAS.map((f) => {
      const items = tests.filter((t) => t.formula === f);
      const avg = (key: MetricKey) => {
        const vals = items
          .map((item) => item[key])
          .filter((v): v is number => isValidNumericReading(v));
        if (!vals.length) return 0;
        const sum = vals.reduce((acc, v) => acc + v, 0);
        return Number((sum / vals.length).toFixed(2));
      };
      return {
        formula: f,
        nilai: avg(metric),
        jumlah: items.filter((i) => isValidNumericReading(i[metric])).length,
      };
    });
  }, [tests, metric]);

  const hasChartValues = comparisonData.some((d) => d.jumlah > 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const matchedBatch = batches.find((b) => b.id === batchId);
    const resolvedBatchId = matchedBatch?.id || batchId.trim() || 'tanpa-batch';
    const resolvedBatchCode = matchedBatch?.code || (batchId.trim() || '-');

    setSubmitting(true);
    try {
      await onCreateTest(
        {
          batch_id: resolvedBatchId,
          batch_code: resolvedBatchCode,
          formula,
          test_date: testDate,
          colonization_days: parseOptNum(colonizationDays),
          mass_g: parseOptNum(massG),
          length_cm: parseOptNum(lengthCm),
          width_cm: parseOptNum(widthCm),
          height_cm: parseOptNum(heightCm),
          compressive_strength_kpa: parseOptNum(compressiveKpa),
          water_absorption_pct: parseOptNum(waterAbsPct),
          biodegradability_pct: parseOptNum(bioPct),
          notes,
        },
        authorLabel,
      );
      setColonizationDays('');
      setMassG('');
      setLengthCm('');
      setWidthCm('');
      setHeightCm('');
      setCompressiveKpa('');
      setWaterAbsPct('');
      setBioPct('');
      setNotes('');
      setShowForm(false);
      setFeedback({ type: 'ok', text: 'Hasil pengujian material berhasil disimpan.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan hasil pengujian.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]">
            Pengujian Material
          </h1>
          <p className="mt-1 text-sm text-[#5A635C]">
            Catat hasil uji laboratorium atau mandiri serta bandingkan rata-rata antar Formula A, B, dan C.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Tutup Form' : 'Input Hasil Uji'}
          </button>
        )}
      </div>

      {!canWrite && (
        <div className="bg-[#F3F1EC] border border-[#E4E0D8] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#5A635C]">
          Mode hanya lihat (Tamu). Masuk sebagai Admin atau Peneliti untuk memasukkan hasil pengujian baru.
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
          onSubmit={handleSubmit}
          className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-[#1A231C]">
            Input hasil pengujian baru
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Batch terkait
              </label>
              {batches.length > 0 ? (
                <select
                  value={batchId}
                  onChange={(e) => {
                    setBatchId(e.target.value);
                    const found = batches.find((b) => b.id === e.target.value);
                    if (found) setFormula(found.formula);
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                >
                  <option value="">Pilih batch (opsional)</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} ({b.formula})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  placeholder="Kode batch (opsional)"
                  className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                />
              )}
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
                {FORMULAS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Tanggal pengujian
              </label>
              <input
                type="date"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Massa sampel (gram)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={massG}
                onChange={(e) => setMassG(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#1A231C] mb-1">P (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={lengthCm}
                  onChange={(e) => setLengthCm(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A231C] mb-1">L (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={widthCm}
                  onChange={(e) => setWidthCm(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A231C] mb-1">T (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Kepadatan terhitung (otomatis)
              </label>
              <div className="px-3 py-2 text-sm font-mono bg-[#F3F1EC] border border-[#E4E0D8] rounded-lg text-[#5A635C] tabular-nums">
                {previewDensity !== null ? `${previewDensity} kg/m³` : 'Isi massa & dimensi'}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Waktu kolonisasi (hari)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={colonizationDays}
                onChange={(e) => setColonizationDays(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Kekuatan tekan (kPa)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={compressiveKpa}
                onChange={(e) => setCompressiveKpa(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Penyerapan air (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={waterAbsPct}
                onChange={(e) => setWaterAbsPct(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Biodegradabilitas (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={bioPct}
                onChange={(e) => setBioPct(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1A231C] mb-1">
                Catatan metode / kondisi uji (opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catat alat uji, replikat, atau metode laboratorium"
                className="w-full px-3 py-2 text-sm bg-[#FAFAF8] border border-[#E4E0D8] rounded-lg"
              />
            </div>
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
              Simpan Hasil Uji
            </button>
          </div>
        </form>
      )}

      {/* Grafik Perbandingan Formula A, B, C */}
      <section className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1A231C]">
              Perbandingan Formula A, B, C
            </h2>
            <p className="text-xs text-[#5A635C]">
              Rata-rata dihitung dari seluruh sampel terukur pada masing-masing formula.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#F3F1EC] rounded-lg">
            {(Object.keys(METRIC_LABELS) as MetricKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  metric === key
                    ? 'bg-white text-[#1A231C] shadow-xs'
                    : 'text-[#5A635C] hover:text-[#1A231C]'
                }`}
              >
                {METRIC_LABELS[key].label.replace(' rata-rata', '')}
              </button>
            ))}
          </div>
        </div>

        {!hasChartValues ? (
          <div className="h-60 flex flex-col items-center justify-center text-center bg-[#FAFAF8] border border-dashed border-[#E4E0D8] rounded-lg px-6">
            <p className="font-display text-base font-semibold text-[#1A231C]">
              Belum ada data uji untuk parameter ini
            </p>
            <p className="mt-1.5 text-xs sm:text-sm text-[#5A635C] max-w-md">
              Grafik perbandingan Formula A, B, dan C akan muncul setelah hasil pengujian dimasukkan.
            </p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonData}
                margin={{ top: 8, right: 16, left: -8, bottom: 0 }}
              >
                <CartesianGrid stroke="#E4E0D8" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="formula"
                  tick={{ fill: '#1A231C', fontSize: 12 }}
                  axisLine={{ stroke: '#E4E0D8' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#5A635C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [
                    `${value} ${METRIC_LABELS[metric].unit}`,
                    METRIC_LABELS[metric].label,
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E4E0D8',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="nilai"
                  name={`${METRIC_LABELS[metric].label} (${METRIC_LABELS[metric].unit})`}
                  fill="#244F31"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={72}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Tabel Hasil Pengujian */}
      {tests.length === 0 ? (
        <div className="bg-white border border-dashed border-[#E4E0D8] rounded-xl p-8 text-center text-sm text-[#5A635C]">
          Belum ada catatan pengujian material tersimpan.
        </div>
      ) : (
        <div className="bg-white border border-[#E4E0D8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#F3F1EC] text-[#1A231C]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Tanggal</th>
                  <th className="py-3 px-4 font-semibold">Batch</th>
                  <th className="py-3 px-4 font-semibold">Formula</th>
                  <th className="py-3 px-4 font-semibold text-right">Kepadatan</th>
                  <th className="py-3 px-4 font-semibold text-right">Kuat Tekan</th>
                  <th className="py-3 px-4 font-semibold text-right">Serap Air</th>
                  <th className="py-3 px-4 font-semibold text-right">Biodeg.</th>
                  {isAdmin && <th className="py-3 px-4 font-semibold w-12"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0D8]">
                {tests.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAFAF8]">
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {t.test_date}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#1A231C] whitespace-nowrap">
                      {t.batch_code || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#244F31] whitespace-nowrap">
                      {t.formula}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">
                      {t.density_kg_m3 !== null ? `${t.density_kg_m3} kg/m³` : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">
                      {t.compressive_strength_kpa !== null
                        ? `${t.compressive_strength_kpa} kPa`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">
                      {t.water_absorption_pct !== null ? `${t.water_absorption_pct}%` : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">
                      {t.biodegradability_pct !== null ? `${t.biodegradability_pct}%` : '—'}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          aria-label="Hapus hasil uji"
                          onClick={async () => {
                            try {
                              await onDeleteTest(t.id);
                            } catch {
                              setFeedback({
                                type: 'err',
                                text: 'Gagal menghapus data uji.',
                              });
                            }
                          }}
                          className="p-1.5 text-[#9B2C2C] hover:bg-[#9B2C2C]/8 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {batches.length > 0 && selectedSummaryBatch && (
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1A231C]">
                Kondisi sensor per batch
              </h2>
              <p className="text-xs text-[#5A635C]">
                Tinjau ringkasan suhu dan kelembapan selama periode batch untuk dibandingkan dengan hasil uji.
              </p>
            </div>
            <select
              aria-label="Pilih batch untuk ringkasan sensor"
              value={selectedSummaryBatch.id}
              onChange={(e) => setSummaryBatchId(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-white border border-[#E4E0D8] rounded-lg sm:w-64"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} ({b.formula})
                </option>
              ))}
            </select>
          </div>
          <BatchSensorSummaryCard
            batch={selectedSummaryBatch}
            thresholds={thresholds}
            fetchHistoryRange={fetchHistoryRange}
          />
        </section>
      )}
    </div>
  );
}
