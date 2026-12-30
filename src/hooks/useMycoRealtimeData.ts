import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  endAt,
  get,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  set,
  startAt,
  update,
} from 'firebase/database';
import { rtdb } from '../lib/firebase';
import { compressObservationPhoto } from '../lib/imageCompress';
import { evaluateSystemCondition, findApplicableThreshold } from '../lib/status';
import type {
  BatchStatus,
  DeviceSnapshot,
  EnvironmentalThreshold,
  Esp32SensorPayload,
  FormulaType,
  MaterialTestRecord,
  ProductionBatch,
} from '../types/myco';
import { calculateDensityKgM3 } from '../lib/status';

export const DEFAULT_DEVICE_ID = 'MYCOBOX-001';
export const DEFAULT_OFFLINE_TIMEOUT_SECONDS = 300;

function parseNumericOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function parseBoolOrNull(val: unknown): boolean | null {
  if (typeof val === 'boolean') return val;
  return null;
}

function parseSensorPayload(
  raw: unknown,
  fallbackDeviceId: string,
): Esp32SensorPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const timestamp = typeof obj.timestamp === 'string' ? obj.timestamp : '';
  if (!timestamp && obj.temperature === undefined && obj.humidity === undefined) {
    return null;
  }
  return {
    device_id: typeof obj.device_id === 'string' ? obj.device_id : fallbackDeviceId,
    temperature: parseNumericOrNull(obj.temperature),
    humidity: parseNumericOrNull(obj.humidity),
    substrate_temperature: parseNumericOrNull(obj.substrate_temperature),
    fan_status: parseBoolOrNull(obj.fan_status),
    humidifier_status: parseBoolOrNull(obj.humidifier_status),
    timestamp,
    is_simulation: obj.is_simulation === true,
  };
}

export interface CreateBatchInput {
  code: string;
  formula: FormulaType;
  substrate_description: string;
  substrate_weight_g: number | null;
  species: string;
  inoculum_amount_g: number | null;
  start_date: string;
  start_at: string;
  end_at: string | null;
  status: BatchStatus;
  notes?: string;
}

export interface CreateMaterialTestInput {
  batch_id: string;
  batch_code: string;
  formula: FormulaType;
  test_date: string;
  colonization_days: number | null;
  mass_g: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  compressive_strength_kpa: number | null;
  water_absorption_pct: number | null;
  biodegradability_pct: number | null;
  notes?: string;
}

export interface SaveThresholdInput {
  id?: string;
  scope_type: 'species' | 'batch';
  scope_id: string;
  scope_label: string;
  temp_min: number | null;
  temp_max: number | null;
  humidity_min: number | null;
  humidity_max: number | null;
  substrate_temp_min: number | null;
  substrate_temp_max: number | null;
}

export function useMycoRealtimeData(deviceId = DEFAULT_DEVICE_ID, isSignedIn = false) {
  const [device, setDevice] = useState<DeviceSnapshot>({
    deviceId,
    status: null,
    sensors: null,
    actuators: null,
    metadata: null,
    activeBatchIds: [],
    history: [],
  });
  const [batches, setBatches] = useState<ProductionBatch[]>([]);
  const [materialTests, setMaterialTests] = useState<MaterialTestRecord[]>([]);
  const [thresholds, setThresholds] = useState<EnvironmentalThreshold[]>([]);
  const [offlineTimeoutSeconds, setOfflineTimeoutSeconds] = useState<number>(
    DEFAULT_OFFLINE_TIMEOUT_SECONDS,
  );
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isSignedIn) {
      setLoading(false);
      return;
    }

    let settledCount = 0;
    const expectedStreams = 5;
    const markSettled = () => {
      settledCount += 1;
      if (settledCount >= expectedStreams) {
        setLoading(false);
      }
    };

    const handleStreamError = (err: Error) => {
      setDbError(
        err.message.includes('permission') || err.message.includes('Permission')
          ? 'Akses Firebase Realtime Database ditolak. Pastikan database.rules.json sudah dideploy (firebase deploy --only database).'
          : 'Belum dapat terhubung ke Firebase Realtime Database. Pastikan Realtime Database sudah diaktifkan.',
      );
      setLoading(false);
    };

    const unsubStatus = onValue(
      ref(rtdb, `devices/${deviceId}/status`),
      (snap) => {
        const raw = snap.val() as Record<string, unknown> | null;
        setDevice((prev) => ({
          ...prev,
          status: raw
            ? {
                online: Boolean(raw.online),
                last_seen: parseNumericOrNull(raw.last_seen),
                firmware_version:
                  typeof raw.firmware_version === 'string'
                    ? raw.firmware_version
                    : undefined,
              }
            : null,
        }));
      },
      handleStreamError,
    );

    const unsubSensors = onValue(
      ref(rtdb, `devices/${deviceId}/sensors`),
      (snap) => {
        setDevice((prev) => ({
          ...prev,
          sensors: parseSensorPayload(snap.val(), deviceId),
        }));
        markSettled();
      },
      handleStreamError,
    );

    const unsubActuators = onValue(
      ref(rtdb, `devices/${deviceId}/actuators`),
      (snap) => {
        const raw = snap.val() as Record<string, unknown> | null;
        setDevice((prev) => ({
          ...prev,
          actuators: raw
            ? {
                fan_status: parseBoolOrNull(raw.fan_status),
                humidifier_status: parseBoolOrNull(raw.humidifier_status),
                updated_at:
                  typeof raw.updated_at === 'number' || typeof raw.updated_at === 'string'
                    ? raw.updated_at
                    : undefined,
              }
            : null,
        }));
      },
      handleStreamError,
    );

    const unsubMeta = onValue(
      ref(rtdb, `devices/${deviceId}/metadata`),
      (snap) => {
        const raw = snap.val() as Record<string, unknown> | null;
        setDevice((prev) => ({
          ...prev,
          metadata: raw
            ? {
                name: typeof raw.name === 'string' ? raw.name : undefined,
                location: typeof raw.location === 'string' ? raw.location : undefined,
                microcontroller:
                  typeof raw.microcontroller === 'string'
                    ? raw.microcontroller
                    : undefined,
                sensors: Array.isArray(raw.sensors)
                  ? raw.sensors.filter((s): s is string => typeof s === 'string')
                  : undefined,
              }
            : null,
        }));
      },
      handleStreamError,
    );

    const unsubActiveBatches = onValue(
      ref(rtdb, `devices/${deviceId}/active_batch_ids`),
      (snap) => {
        const val = snap.val() as Record<string, boolean> | null;
        const ids =
          val && typeof val === 'object'
            ? Object.entries(val)
                .filter(([, active]) => active === true)
                .map(([id]) => id)
            : [];
        setDevice((prev) => ({ ...prev, activeBatchIds: ids }));
        markSettled();
      },
      handleStreamError,
    );

    const unsubBatches = onValue(
      ref(rtdb, 'batches'),
      (snap) => {
        const val = snap.val() as Record<string, Record<string, unknown>> | null;
        const list: ProductionBatch[] = [];
        if (val && typeof val === 'object') {
          Object.entries(val).forEach(([id, raw]) => {
            if (!raw || typeof raw !== 'object') return;
            const startDateStr = typeof raw.start_date === 'string' ? raw.start_date : '';
            const startAtStr =
              typeof raw.start_at === 'string'
                ? raw.start_at
                : startDateStr
                  ? new Date(`${startDateStr}T00:00:00.000Z`).toISOString()
                  : '';
            list.push({
              id,
              code: typeof raw.code === 'string' ? raw.code : id,
              formula:
                raw.formula === 'Formula B' || raw.formula === 'Formula C'
                  ? raw.formula
                  : 'Formula A',
              substrate_description:
                typeof raw.substrate_description === 'string'
                  ? raw.substrate_description
                  : '',
              substrate_weight_g: parseNumericOrNull(raw.substrate_weight_g),
              species: typeof raw.species === 'string' ? raw.species : '',
              inoculum_amount_g: parseNumericOrNull(raw.inoculum_amount_g),
              start_date: startDateStr,
              start_at: startAtStr,
              end_at: typeof raw.end_at === 'string' && raw.end_at ? raw.end_at : null,
              status:
                raw.status === 'Persiapan' ||
                raw.status === 'Inkubasi' ||
                raw.status === 'Pengeringan' ||
                raw.status === 'Pengujian' ||
                raw.status === 'Selesai' ||
                raw.status === 'Terkontaminasi'
                  ? raw.status
                  : 'Persiapan',
              notes: typeof raw.notes === 'string' ? raw.notes : '',
              created_by: typeof raw.created_by === 'string' ? raw.created_by : '',
              created_at: typeof raw.created_at === 'string' ? raw.created_at : '',
              updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : '',
              observations:
                raw.observations && typeof raw.observations === 'object'
                  ? (raw.observations as ProductionBatch['observations'])
                  : undefined,
            });
          });
          list.sort((a, b) => b.start_at.localeCompare(a.start_at));
        }
        setBatches(list);
        markSettled();
      },
      handleStreamError,
    );

    const unsubTests = onValue(
      ref(rtdb, 'material_tests'),
      (snap) => {
        const val = snap.val() as Record<string, Record<string, unknown>> | null;
        const list: MaterialTestRecord[] = [];
        if (val && typeof val === 'object') {
          Object.entries(val).forEach(([id, raw]) => {
            if (!raw || typeof raw !== 'object') return;
            list.push({
              id,
              batch_id: typeof raw.batch_id === 'string' ? raw.batch_id : '',
              batch_code: typeof raw.batch_code === 'string' ? raw.batch_code : '',
              formula:
                raw.formula === 'Formula B' || raw.formula === 'Formula C'
                  ? raw.formula
                  : 'Formula A',
              test_date: typeof raw.test_date === 'string' ? raw.test_date : '',
              colonization_days: parseNumericOrNull(raw.colonization_days),
              mass_g: parseNumericOrNull(raw.mass_g),
              length_cm: parseNumericOrNull(raw.length_cm),
              width_cm: parseNumericOrNull(raw.width_cm),
              height_cm: parseNumericOrNull(raw.height_cm),
              density_kg_m3: parseNumericOrNull(raw.density_kg_m3),
              compressive_strength_kpa: parseNumericOrNull(raw.compressive_strength_kpa),
              water_absorption_pct: parseNumericOrNull(raw.water_absorption_pct),
              biodegradability_pct: parseNumericOrNull(raw.biodegradability_pct),
              notes: typeof raw.notes === 'string' ? raw.notes : '',
              created_by: typeof raw.created_by === 'string' ? raw.created_by : '',
              created_at: typeof raw.created_at === 'string' ? raw.created_at : '',
            });
          });
          list.sort((a, b) => b.test_date.localeCompare(a.test_date));
        }
        setMaterialTests(list);
        markSettled();
      },
      handleStreamError,
    );

    const unsubSettings = onValue(
      ref(rtdb, 'settings'),
      (snap) => {
        const val = snap.val() as Record<string, unknown> | null;
        if (val && typeof val === 'object') {
          if (typeof val.offline_timeout_seconds === 'number' && val.offline_timeout_seconds >= 30) {
            setOfflineTimeoutSeconds(val.offline_timeout_seconds);
          }
          const rawThresholds = val.thresholds as Record<string, Record<string, unknown>> | null;
          const list: EnvironmentalThreshold[] = [];
          if (rawThresholds && typeof rawThresholds === 'object') {
            Object.entries(rawThresholds).forEach(([id, raw]) => {
              if (!raw || typeof raw !== 'object') return;
              list.push({
                id,
                scope_type: raw.scope_type === 'batch' ? 'batch' : 'species',
                scope_id: typeof raw.scope_id === 'string' ? raw.scope_id : '',
                scope_label: typeof raw.scope_label === 'string' ? raw.scope_label : '',
                temp_min: parseNumericOrNull(raw.temp_min),
                temp_max: parseNumericOrNull(raw.temp_max),
                humidity_min: parseNumericOrNull(raw.humidity_min),
                humidity_max: parseNumericOrNull(raw.humidity_max),
                substrate_temp_min: parseNumericOrNull(raw.substrate_temp_min),
                substrate_temp_max: parseNumericOrNull(raw.substrate_temp_max),
                updated_by: typeof raw.updated_by === 'string' ? raw.updated_by : '',
                updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : '',
              });
            });
          }
          setThresholds(list);
        } else {
          setThresholds([]);
        }
        markSettled();
      },
      handleStreamError,
    );

    const fallbackTimer = window.setTimeout(() => setLoading(false), 3500);

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubStatus();
      unsubSensors();
      unsubActuators();
      unsubMeta();
      unsubActiveBatches();
      unsubBatches();
      unsubTests();
      unsubSettings();
    };
  }, [deviceId, isSignedIn]);

  // Query history berdasarkan rentang ISO (startAt / endAt) — tidak dibatasi 250 item
  const fetchHistoryRange = useCallback(
    async (startIso: string, endIso: string): Promise<Esp32SensorPayload[]> => {
      const q = query(
        ref(rtdb, `devices/${deviceId}/history`),
        orderByChild('timestamp'),
        startAt(startIso),
        endAt(endIso),
      );
      const snap = await get(q);
      const val = snap.val() as Record<string, unknown> | null;
      const list: Esp32SensorPayload[] = [];
      if (val && typeof val === 'object') {
        Object.values(val).forEach((entry) => {
          const parsed = parseSensorPayload(entry, deviceId);
          if (parsed) list.push(parsed);
        });
        list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      }
      return list;
    },
    [deviceId],
  );

  // Memuat foto observasi terpisah hanya saat batch dibuka
  const fetchBatchPhotos = useCallback(
    async (batchId: string): Promise<Record<string, string>> => {
      const snap = await get(ref(rtdb, `batch_photos/${batchId}`));
      if (!snap.exists()) return {};
      const val = snap.val() as Record<string, unknown>;
      const result: Record<string, string> = {};
      Object.entries(val).forEach(([obsId, dataUrl]) => {
        if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/jpeg;base64,')) {
          result[obsId] = dataUrl;
        }
      });
      return result;
    },
    [],
  );

  // Batch aktif dipilih secara eksplisit dari devices/$id/active_batch_ids
  const activeBatches = useMemo<ProductionBatch[]>(() => {
    if (!device.activeBatchIds.length) return [];
    const idSet = new Set(device.activeBatchIds);
    return batches.filter((b) => idSet.has(b.id));
  }, [batches, device.activeBatchIds]);

  const activeBatch = activeBatches[0] || null;

  const activeThreshold = useMemo(
    () => findApplicableThreshold(thresholds, activeBatch),
    [thresholds, activeBatch],
  );

  const condition = useMemo(
    () =>
      evaluateSystemCondition(
        device.sensors,
        device.status?.last_seen,
        offlineTimeoutSeconds,
        activeThreshold,
        nowMs,
      ),
    [device.sensors, device.status?.last_seen, offlineTimeoutSeconds, activeThreshold, nowMs],
  );

  const toggleActiveBatchOnDevice = useCallback(
    async (batchId: string, linked: boolean) => {
      const targetRef = ref(rtdb, `devices/${deviceId}/active_batch_ids/${batchId}`);
      if (linked) {
        await set(targetRef, true);
      } else {
        await remove(targetRef);
      }
    },
    [deviceId],
  );

  const createBatch = useCallback(async (input: CreateBatchInput, authorName: string) => {
    const newRef = push(ref(rtdb, 'batches'));
    const nowIso = new Date().toISOString();
    await set(newRef, {
      code: input.code.trim().slice(0, 64),
      formula: input.formula,
      substrate_description: input.substrate_description.trim().slice(0, 240),
      substrate_weight_g: input.substrate_weight_g,
      species: input.species.trim().slice(0, 120),
      inoculum_amount_g: input.inoculum_amount_g,
      start_date: input.start_date,
      start_at: input.start_at,
      end_at: input.end_at || null,
      status: input.status,
      notes: (input.notes || '').trim().slice(0, 500),
      created_by: authorName.slice(0, 120),
      created_at: nowIso,
      updated_at: nowIso,
    });
  }, []);

  const updateBatch = useCallback(
    async (
      batchId: string,
      patch: Partial<
        Pick<
          ProductionBatch,
          'status' | 'start_at' | 'end_at' | 'notes' | 'species' | 'substrate_description'
        >
      >,
    ) => {
      await update(ref(rtdb, `batches/${batchId}`), {
        ...patch,
        updated_at: new Date().toISOString(),
      });
    },
    [],
  );

  const deleteBatch = useCallback(
    async (batchId: string) => {
      await remove(ref(rtdb, `batches/${batchId}`));
      await remove(ref(rtdb, `batch_photos/${batchId}`));
      await remove(ref(rtdb, `devices/${deviceId}/active_batch_ids/${batchId}`));
    },
    [deviceId],
  );

  const addBatchObservation = useCallback(
    async (
      batchId: string,
      note: string,
      date: string,
      authorName: string,
      photoFile: File | null,
    ) => {
      const obsRef = push(ref(rtdb, `batches/${batchId}/observations`));
      const obsId = obsRef.key;
      if (!obsId) throw new Error('Gagal membuat ID observasi.');

      let compressedDataUrl: string | null = null;
      if (photoFile) {
        compressedDataUrl = await compressObservationPhoto(photoFile);
      }

      const updates: Record<string, unknown> = {
        [`batches/${batchId}/observations/${obsId}`]: {
          date,
          note: note.trim().slice(0, 1500),
          has_photo: Boolean(compressedDataUrl),
          author: authorName.slice(0, 120),
          created_at: new Date().toISOString(),
        },
        [`batches/${batchId}/updated_at`]: new Date().toISOString(),
      };

      if (compressedDataUrl) {
        updates[`batch_photos/${batchId}/${obsId}`] = compressedDataUrl;
      }

      await update(ref(rtdb), updates);
      return { obsId, photoDataUrl: compressedDataUrl };
    },
    [],
  );

  const createMaterialTest = useCallback(
    async (input: CreateMaterialTestInput, authorName: string) => {
      const density = calculateDensityKgM3(
        input.mass_g,
        input.length_cm,
        input.width_cm,
        input.height_cm,
      );
      const newRef = push(ref(rtdb, 'material_tests'));
      await set(newRef, {
        batch_id: input.batch_id,
        batch_code: input.batch_code,
        formula: input.formula,
        test_date: input.test_date,
        colonization_days: input.colonization_days,
        mass_g: input.mass_g,
        length_cm: input.length_cm,
        width_cm: input.width_cm,
        height_cm: input.height_cm,
        density_kg_m3: density,
        compressive_strength_kpa: input.compressive_strength_kpa,
        water_absorption_pct: input.water_absorption_pct,
        biodegradability_pct: input.biodegradability_pct,
        notes: (input.notes || '').trim().slice(0, 500),
        created_by: authorName.slice(0, 120),
        created_at: new Date().toISOString(),
      });
    },
    [],
  );

  const deleteMaterialTest = useCallback(async (testId: string) => {
    await remove(ref(rtdb, `material_tests/${testId}`));
  }, []);

  const saveThreshold = useCallback(
    async (input: SaveThresholdInput, authorName: string) => {
      const targetRef = input.id
        ? ref(rtdb, `settings/thresholds/${input.id}`)
        : push(ref(rtdb, 'settings/thresholds'));
      await set(targetRef, {
        scope_type: input.scope_type,
        scope_id: input.scope_id.trim().slice(0, 120),
        scope_label: input.scope_label.trim().slice(0, 160),
        temp_min: input.temp_min,
        temp_max: input.temp_max,
        humidity_min: input.humidity_min,
        humidity_max: input.humidity_max,
        substrate_temp_min: input.substrate_temp_min,
        substrate_temp_max: input.substrate_temp_max,
        updated_by: authorName.slice(0, 120),
        updated_at: new Date().toISOString(),
      });
    },
    [],
  );

  const deleteThreshold = useCallback(async (id: string) => {
    await remove(ref(rtdb, `settings/thresholds/${id}`));
  }, []);

  const saveOfflineTimeout = useCallback(async (seconds: number) => {
    const clamped = Math.max(30, Math.min(86400, Math.round(seconds)));
    await set(ref(rtdb, 'settings/offline_timeout_seconds'), clamped);
  }, []);

  return {
    device,
    batches,
    activeBatches,
    activeBatch,
    materialTests,
    thresholds,
    activeThreshold,
    offlineTimeoutSeconds,
    condition,
    loading,
    dbError,
    fetchHistoryRange,
    fetchBatchPhotos,
    toggleActiveBatchOnDevice,
    createBatch,
    updateBatch,
    deleteBatch,
    addBatchObservation,
    createMaterialTest,
    deleteMaterialTest,
    saveThreshold,
    deleteThreshold,
    saveOfflineTimeout,
  };
}
