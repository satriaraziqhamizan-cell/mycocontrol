import { describe, expect, it } from 'vitest';
import {
  calculateDensityKgM3,
  csvCell,
  evaluateSystemCondition,
} from './status';
import type { EnvironmentalThreshold, Esp32SensorPayload } from '../types/myco';

const BASE_SENSORS: Esp32SensorPayload = {
  device_id: 'MYCOBOX-001',
  temperature: 26.0,
  humidity: 72,
  substrate_temperature: 25.4,
  fan_status: false,
  humidifier_status: false,
  timestamp: '2026-12-30T00:00:00.000Z',
};

const BASE_THRESHOLD: EnvironmentalThreshold = {
  id: 't1',
  scope_type: 'species',
  scope_id: 'Pleurotus ostreatus',
  scope_label: 'Spesies Pleurotus ostreatus',
  temp_min: 22,
  temp_max: 28,
  humidity_min: 65,
  humidity_max: 85,
  substrate_temp_min: 21,
  substrate_temp_max: 27,
  updated_by: 'Admin',
  updated_at: '2026-12-30T00:00:00.000Z',
};

describe('evaluateSystemCondition', () => {
  const nowMs = Date.parse('2026-12-30T00:01:00.000Z');
  const freshLastSeen = Date.parse('2026-12-30T00:00:30.000Z');
  const staleLastSeen = Date.parse('2026-12-29T23:50:00.000Z');

  it('mengembalikan waiting saat belum ada payload sensor', () => {
    const res = evaluateSystemCondition(null, null, 300, BASE_THRESHOLD, nowMs);
    expect(res.code).toBe('waiting');
  });

  it('mengembalikan offline saat last_seen server lebih lama dari batas waktu', () => {
    const res = evaluateSystemCondition(BASE_SENSORS, staleLastSeen, 300, BASE_THRESHOLD, nowMs);
    expect(res.code).toBe('offline');
  });

  it('mengembalikan offline saat last_seen server kosong', () => {
    const res = evaluateSystemCondition(BASE_SENSORS, null, 300, BASE_THRESHOLD, nowMs);
    expect(res.code).toBe('offline');
  });

  it('mengembalikan sensor_error saat ada nilai sensor null', () => {
    const broken = { ...BASE_SENSORS, substrate_temperature: null };
    const res = evaluateSystemCondition(broken, freshLastSeen, 300, BASE_THRESHOLD, nowMs);
    expect(res.code).toBe('sensor_error');
    expect(res.label).toBe('Data tidak tersedia');
  });

  it('mengembalikan no_threshold saat batas belum diisi admin', () => {
    const res = evaluateSystemCondition(BASE_SENSORS, freshLastSeen, 300, null, nowMs);
    expect(res.code).toBe('no_threshold');
  });

  it('mengembalikan no_threshold saat seluruh angka batas null', () => {
    const emptyThreshold: EnvironmentalThreshold = {
      ...BASE_THRESHOLD,
      temp_min: null,
      temp_max: null,
      humidity_min: null,
      humidity_max: null,
      substrate_temp_min: null,
      substrate_temp_max: null,
    };
    const res = evaluateSystemCondition(BASE_SENSORS, freshLastSeen, 300, emptyThreshold, nowMs);
    expect(res.code).toBe('no_threshold');
  });

  it('mengembalikan normal saat seluruh pembacaan berada dalam batas', () => {
    const res = evaluateSystemCondition(BASE_SENSORS, freshLastSeen, 300, BASE_THRESHOLD, nowMs);
    expect(res.code).toBe('normal');
    expect(res.isOutOfRange).toEqual({
      temperature: false,
      humidity: false,
      substrate_temperature: false,
    });
  });

  it('mengembalikan attention saat pembacaan di luar batas', () => {
    const highTemp = { ...BASE_SENSORS, temperature: 31.5 };
    const res = evaluateSystemCondition(highTemp, freshLastSeen, 300, BASE_THRESHOLD, nowMs);
    expect(res.code).toBe('attention');
    expect(res.isOutOfRange.temperature).toBe(true);
    expect(res.isOutOfRange.humidity).toBe(false);
  });
});

describe('calculateDensityKgM3', () => {
  it('menghitung kepadatan dengan benar (kg/m3)', () => {
    // 100 g = 0.1 kg; 10x10x10 cm = 0.001 m3 -> 100 kg/m3
    expect(calculateDensityKgM3(100, 10, 10, 10)).toBe(100);
  });

  it('mengembalikan null untuk nilai kosong atau tidak positif', () => {
    expect(calculateDensityKgM3(null, 10, 10, 10)).toBeNull();
    expect(calculateDensityKgM3(100, 0, 10, 10)).toBeNull();
    expect(calculateDensityKgM3(-5, 10, 10, 10)).toBeNull();
  });
});

describe('csvCell', () => {
  it('mengutip nilai teks dan mengamankan tanda kutip ganda', () => {
    expect(csvCell('hello "world"')).toBe('"hello ""world"""');
  });

  it('menetralkan formula injection', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvCell('+cmd')).toBe('"\'+cmd"');
    expect(csvCell('@evil')).toBe('"\'@evil"');
  });

  it('mengubah null dan undefined menjadi string kosong terkutip', () => {
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
  });
});
