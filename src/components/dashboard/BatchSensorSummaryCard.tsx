import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeBatchSensorSummary,
  downsampleHistory,
  findApplicableThreshold,
  formatShortTime,
  isValidNumericReading,
} from '../../lib/status';
import type {
  EnvironmentalThreshold,
  Esp32SensorPayload,
  ProductionBatch,
  VariableStats,
} from '../../types/myco';

interface BatchSensorSummaryCardProps {
  batch: ProductionBatch;
  thresholds: EnvironmentalThreshold[];
  fetchHistoryRange: (startIso: string, endIso: string) => Promise<Esp32SensorPayload[]>;
  compact?: boolean;
}

function formatStatCell(stats: VariableStats, unit: string): string {
  if (!stats.count) return '—';
  return `${stats.avg} ${unit}`;
}

export function BatchSensorSummaryCard({
  batch,
  thresholds,
  fetchHistoryRange,
  compact = false,
}: BatchSensorSummaryCardProps) {
  const [records, setRecords] = useState<Esp32SensorPayload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const startIso = batch.start_at || (batch.start_date ? new Date(`${batch.start_date}T00:00:00.000Z`).toISOString() : '');
  const endIso = batch.end_at || new Date().toISOString();

  useEffect(() => {
    if (!startIso) {
      setRecords([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchHistoryRange(startIso, endIso)
      .then((list) => {
        if (!cancelled) setRecords(list);
      })
      .catch(() => {
        if (!cancelled) setError('Gagal memuat riwayat sensor untuk batch ini.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [batch.id, startIso, endIso, fetchHistoryRange]);

  const applicableThreshold = useMemo(
    () => findApplicableThreshold(thresholds, batch),
    [thresholds, batch],
  );

  const summary = useMemo(
    () => computeBatchSensorSummary(records, applicableThreshold),
    [records, applicableThreshold],
  );

  const chartData = useMemo(() => {
    return downsampleHistory(records, 100).map((item) => ({
      time: formatShortTime(item.timestamp),
      temperature: isValidNumericReading(item.temperature) ? item.temperature : null,
      humidity: isValidNumericReading(item.humidity) ? item.humidity : null,
      substrate_temperature: isValidNumericReading(item.substrate_temperature)
        ? item.substrate_temperature
        : null,
    }));
  }, [records]);

  return (
    <div className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#1A231C]">
            Ringkasan sensor selama batch ({batch.code})
          </h3>
          <p className="text-xs font-mono text-[#5A635C] tabular-nums mt-0.5">
            {startIso ? startIso.slice(0, 10) : '—'} s/d {batch.end_at ? batch.end_at.slice(0, 10) : 'sekarang'}
            {applicableThreshold ? ` · Batas: ${applicableThreshold.scope_label}` : ' · Batas belum diatur'}
          </p>
        </div>
        {!loading && (
          <p className="text-xs font-mono text-[#5A635C] tabular-nums">
            {summary.totalRecords} data
            {summary.maxGapMinutes !== null
              ? ` · Jeda maks ${summary.maxGapMinutes} mnt (${summary.gapCount} jeda >10 mnt)`
              : ''}
          </p>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-[#5A635C]">Memuat pembacaan sensor batch...</p>
      ) : error ? (
        <p className="text-sm text-[#9B2C2C]">{error}</p>
      ) : summary.totalRecords === 0 ? (
        <div className="py-8 text-center bg-[#FAFAF8] border border-dashed border-[#E4E0D8] rounded-lg text-sm text-[#5A635C]">
          Belum ada data sensor dalam rentang waktu batch ini.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto border border-[#E4E0D8] rounded-lg">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead className="bg-[#F3F1EC] text-[#1A231C]">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Variabel</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Data</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Rata-rata</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Min</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Maks</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Di luar batas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0D8] font-mono tabular-nums">
                <tr>
                  <td className="py-2.5 px-3 font-sans text-[#1A231C]">Suhu ruang</td>
                  <td className="py-2.5 px-3 text-right">{summary.temperature.count}</td>
                  <td className="py-2.5 px-3 text-right">{formatStatCell(summary.temperature, '°C')}</td>
                  <td className="py-2.5 px-3 text-right">{summary.temperature.min ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right">{summary.temperature.max ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right">
                    {summary.temperature.outOfBoundsPct !== null
                      ? `${summary.temperature.outOfBoundsPct}%`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans text-[#1A231C]">Kelembapan</td>
                  <td className="py-2.5 px-3 text-right">{summary.humidity.count}</td>
                  <td className="py-2.5 px-3 text-right">{formatStatCell(summary.humidity, '%')}</td>
                  <td className="py-2.5 px-3 text-right">{summary.humidity.min ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right">{summary.humidity.max ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right">
                    {summary.humidity.outOfBoundsPct !== null
                      ? `${summary.humidity.outOfBoundsPct}%`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans text-[#1A231C]">Suhu substrat</td>
                  <td className="py-2.5 px-3 text-right">{summary.substrateTemperature.count}</td>
                  <td className="py-2.5 px-3 text-right">
                    {formatStatCell(summary.substrateTemperature, '°C')}
                  </td>
                  <td className="py-2.5 px-3 text-right">{summary.substrateTemperature.min ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right">{summary.substrateTemperature.max ?? '—'}</td>
                  <td className="py-2.5 px-3 text-right">
                    {summary.substrateTemperature.outOfBoundsPct !== null
                      ? `${summary.substrateTemperature.outOfBoundsPct}%`
                      : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {!compact && (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#E4E0D8" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: '#5A635C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    axisLine={{ stroke: '#E4E0D8' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="temp"
                    tick={{ fill: '#5A635C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                    unit="°C"
                  />
                  <YAxis
                    yAxisId="hum"
                    orientation="right"
                    domain={[0, 100]}
                    tick={{ fill: '#5A635C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E4E0D8',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {applicableThreshold?.temp_min !== null &&
                    applicableThreshold?.temp_min !== undefined && (
                      <ReferenceLine
                        yAxisId="temp"
                        y={applicableThreshold.temp_min}
                        stroke="#A15C16"
                        strokeDasharray="4 4"
                      />
                    )}
                  {applicableThreshold?.temp_max !== null &&
                    applicableThreshold?.temp_max !== undefined && (
                      <ReferenceLine
                        yAxisId="temp"
                        y={applicableThreshold.temp_max}
                        stroke="#A15C16"
                        strokeDasharray="4 4"
                      />
                    )}
                  <Line
                    yAxisId="temp"
                    type="monotone"
                    dataKey="temperature"
                    name="Suhu ruang (°C)"
                    stroke="#244F31"
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                  <Line
                    yAxisId="temp"
                    type="monotone"
                    dataKey="substrate_temperature"
                    name="Suhu substrat (°C)"
                    stroke="#8B6239"
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                  <Line
                    yAxisId="hum"
                    type="monotone"
                    dataKey="humidity"
                    name="Kelembapan (% RH)"
                    stroke="#4E7A44"
                    strokeWidth={1.75}
                    strokeDasharray="5 4"
                    dot={false}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </div>
  );
}
