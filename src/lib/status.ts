import type {
  BatchSensorSummary,
  ConditionEvaluation,
  EnvironmentalThreshold,
  Esp32SensorPayload,
  ProductionBatch,
  VariableStats,
} from '../types/myco';

export function isValidNumericReading(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function formatSensorValue(
  value: number | null | undefined,
  decimals = 1,
): string {
  if (!isValidNumericReading(value)) return 'Data tidak tersedia';
  return value.toFixed(decimals).replace('.', ',');
}

export function formatTimestampId(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Belum ada data';
  const parsed = typeof value === 'number' ? new Date(value) : new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Format waktu tidak valid';
  return parsed.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getIncubationDays(startDate: string | undefined): number | null {
  if (!startDate) return null;
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) return null;
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
}

/**
 * Status offline dihitung strictly dari waktu server Firebase (`status.last_seen`, epoch ms),
 * bukan jam lokal ESP32 (`sensors.timestamp`).
 */
export function isDeviceOffline(
  serverLastSeenMs: number | null | undefined,
  offlineTimeoutSeconds: number,
  nowMs = Date.now(),
): boolean {
  if (!isValidNumericReading(serverLastSeenMs) || serverLastSeenMs <= 0) return true;
  return nowMs - serverLastSeenMs > offlineTimeoutSeconds * 1000;
}

export function findApplicableThreshold(
  thresholds: EnvironmentalThreshold[],
  activeBatch: ProductionBatch | null,
): EnvironmentalThreshold | null {
  if (!thresholds.length || !activeBatch) return null;

  const byBatch = thresholds.find(
    (t) =>
      t.scope_type === 'batch' &&
      (t.scope_id === activeBatch.id || t.scope_id === activeBatch.code),
  );
  if (byBatch) return byBatch;

  const bySpecies = thresholds.find(
    (t) =>
      t.scope_type === 'species' &&
      t.scope_id.trim().toLowerCase() === activeBatch.species.trim().toLowerCase(),
  );
  return bySpecies || null;
}

function isOutOfBounds(
  value: number | null,
  min: number | null,
  max: number | null,
): boolean {
  if (!isValidNumericReading(value)) return false;
  if (min !== null && value < min) return true;
  if (max !== null && value > max) return true;
  return false;
}

export function evaluateSystemCondition(
  sensors: Esp32SensorPayload | null,
  serverLastSeenMs: number | null | undefined,
  offlineTimeoutSeconds: number,
  threshold: EnvironmentalThreshold | null,
  nowMs = Date.now(),
): ConditionEvaluation {
  const emptyFlags = {
    temperature: false,
    humidity: false,
    substrate_temperature: false,
  };

  if (!sensors) {
    return {
      code: 'waiting',
      label: 'Menunggu data dari MYCOBOX',
      detail: 'Belum ada pembacaan sensor yang tercatat pada jalur devices/MYCOBOX-001.',
      isOutOfRange: emptyFlags,
    };
  }

  if (isDeviceOffline(serverLastSeenMs, offlineTimeoutSeconds, nowMs)) {
    return {
      code: 'offline',
      label: 'Perangkat offline',
      detail: `Waktu server terakhir lebih lama dari batas koneksi (${offlineTimeoutSeconds} detik).`,
      isOutOfRange: emptyFlags,
    };
  }

  const tempValid = isValidNumericReading(sensors.temperature);
  const humValid = isValidNumericReading(sensors.humidity);
  const subValid = isValidNumericReading(sensors.substrate_temperature);

  if (!tempValid || !humValid || !subValid) {
    const missing: string[] = [];
    if (!tempValid) missing.push('suhu ruang');
    if (!humValid) missing.push('kelembapan');
    if (!subValid) missing.push('suhu substrat');
    return {
      code: 'sensor_error',
      label: 'Data tidak tersedia',
      detail: `Pembacaan ${missing.join(', ')} kosong atau tidak valid (sensor error).`,
      isOutOfRange: emptyFlags,
    };
  }

  if (!threshold) {
    return {
      code: 'no_threshold',
      label: 'Batas belum diatur',
      detail:
        'Belum ada batas Normal / Perlu Perhatian yang cocok dengan batch atau spesies yang dikaitkan.',
      isOutOfRange: emptyFlags,
    };
  }

  const hasAnyLimit =
    threshold.temp_min !== null ||
    threshold.temp_max !== null ||
    threshold.humidity_min !== null ||
    threshold.humidity_max !== null ||
    threshold.substrate_temp_min !== null ||
    threshold.substrate_temp_max !== null;

  if (!hasAnyLimit) {
    return {
      code: 'no_threshold',
      label: 'Batas belum diatur',
      detail: 'Rentang batas pada pengaturan masih kosong.',
      isOutOfRange: emptyFlags,
    };
  }

  const isOutOfRange = {
    temperature: isOutOfBounds(sensors.temperature, threshold.temp_min, threshold.temp_max),
    humidity: isOutOfBounds(sensors.humidity, threshold.humidity_min, threshold.humidity_max),
    substrate_temperature: isOutOfBounds(
      sensors.substrate_temperature,
      threshold.substrate_temp_min,
      threshold.substrate_temp_max,
    ),
  };

  if (
    isOutOfRange.temperature ||
    isOutOfRange.humidity ||
    isOutOfRange.substrate_temperature
  ) {
    const flagged: string[] = [];
    if (isOutOfRange.temperature) flagged.push('suhu ruang');
    if (isOutOfRange.humidity) flagged.push('kelembapan');
    if (isOutOfRange.substrate_temperature) flagged.push('suhu substrat');
    return {
      code: 'attention',
      label: 'Perlu Perhatian',
      detail: `Nilai ${flagged.join(', ')} berada di luar rentang (${threshold.scope_label}).`,
      isOutOfRange,
    };
  }

  return {
    code: 'normal',
    label: 'Normal',
    detail: `Seluruh pembacaan berada dalam rentang yang ditetapkan admin (${threshold.scope_label}).`,
    isOutOfRange,
  };
}

export function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function calculateDensityKgM3(
  massG: number | null,
  lengthCm: number | null,
  widthCm: number | null,
  heightCm: number | null,
): number | null {
  if (
    !isValidNumericReading(massG) ||
    !isValidNumericReading(lengthCm) ||
    !isValidNumericReading(widthCm) ||
    !isValidNumericReading(heightCm) ||
    massG <= 0 ||
    lengthCm <= 0 ||
    widthCm <= 0 ||
    heightCm <= 0
  ) {
    return null;
  }
  const massKg = massG / 1000;
  const volumeM3 = (lengthCm / 100) * (widthCm / 100) * (heightCm / 100);
  return Number((massKg / volumeM3).toFixed(2));
}

/**
 * Memangkas (downsample) array riwayat agar grafik tetap ringan di browser.
 */
export function downsampleHistory<T>(items: T[], maxPoints = 120): T[] {
  if (items.length <= maxPoints || maxPoints < 2) return items;
  const result: T[] = [];
  const step = (items.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    result.push(items[Math.round(i * step)]);
  }
  return result;
}

function computeVarStats(
  values: Array<number | null>,
  minLimit: number | null,
  maxLimit: number | null,
): VariableStats {
  const valid = values.filter(isValidNumericReading);
  if (!valid.length) {
    return { count: 0, avg: null, min: null, max: null, outOfBoundsPct: null };
  }
  let sum = 0;
  let min = valid[0];
  let max = valid[0];
  let outCount = 0;
  const hasLimit = minLimit !== null || maxLimit !== null;
  for (const v of valid) {
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
    if (hasLimit && isOutOfBounds(v, minLimit, maxLimit)) outCount += 1;
  }
  return {
    count: valid.length,
    avg: Number((sum / valid.length).toFixed(2)),
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    outOfBoundsPct: hasLimit ? Number(((outCount / valid.length) * 100).toFixed(1)) : null,
  };
}

export function computeBatchSensorSummary(
  records: Esp32SensorPayload[],
  threshold: EnvironmentalThreshold | null,
  gapThresholdMinutes = 10,
): BatchSensorSummary {
  const sorted = [...records].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  let maxGapMs = 0;
  let gapCount = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(sorted[i - 1].timestamp).getTime();
    const curr = new Date(sorted[i].timestamp).getTime();
    if (Number.isFinite(prev) && Number.isFinite(curr) && curr >= prev) {
      const diff = curr - prev;
      if (diff > maxGapMs) maxGapMs = diff;
      if (diff > gapThresholdMinutes * 60 * 1000) gapCount += 1;
    }
  }

  return {
    totalRecords: sorted.length,
    temperature: computeVarStats(
      sorted.map((r) => r.temperature),
      threshold?.temp_min ?? null,
      threshold?.temp_max ?? null,
    ),
    humidity: computeVarStats(
      sorted.map((r) => r.humidity),
      threshold?.humidity_min ?? null,
      threshold?.humidity_max ?? null,
    ),
    substrateTemperature: computeVarStats(
      sorted.map((r) => r.substrate_temperature),
      threshold?.substrate_temp_min ?? null,
      threshold?.substrate_temp_max ?? null,
    ),
    maxGapMinutes: sorted.length > 1 ? Number((maxGapMs / 60000).toFixed(1)) : null,
    gapCount,
  };
}
