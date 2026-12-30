export type UserRole = 'admin' | 'peneliti' | 'tamu' | 'device';

export interface AppUserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  device_id?: string;
  createdAt?: string;
  emailVerified?: boolean;
  isGuest?: boolean;
}

/**
 * Format payload ESP32 persis sesuai MYCOPLAST.md (devices/MYCOBOX-001/sensors)
 */
export interface Esp32SensorPayload {
  device_id: string;
  temperature: number | null;
  humidity: number | null;
  substrate_temperature: number | null;
  fan_status: boolean | null;
  humidifier_status: boolean | null;
  timestamp: string;
  is_simulation?: boolean;
}

export interface DeviceStatusNode {
  online: boolean;
  /** Waktu server Firebase (epoch ms dari ServerValue.TIMESTAMP) */
  last_seen: number | null;
  firmware_version?: string;
}

export interface DeviceActuatorsNode {
  fan_status: boolean | null;
  humidifier_status: boolean | null;
  updated_at?: number | string;
}

export interface DeviceMetadataNode {
  name?: string;
  location?: string;
  microcontroller?: string;
  sensors?: string[];
}

export interface DeviceSnapshot {
  deviceId: string;
  status: DeviceStatusNode | null;
  sensors: Esp32SensorPayload | null;
  actuators: DeviceActuatorsNode | null;
  metadata: DeviceMetadataNode | null;
  activeBatchIds: string[];
  history: Esp32SensorPayload[];
}

export type FormulaType = 'Formula A' | 'Formula B' | 'Formula C';

export type BatchStatus =
  | 'Persiapan'
  | 'Inkubasi'
  | 'Pengeringan'
  | 'Pengujian'
  | 'Selesai'
  | 'Terkontaminasi';

export interface BatchObservation {
  id: string;
  date: string;
  note: string;
  has_photo?: boolean;
  author: string;
  created_at: string;
}

export interface ProductionBatch {
  id: string;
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
  created_by: string;
  created_at: string;
  updated_at: string;
  observations?: Record<string, Omit<BatchObservation, 'id'>>;
}

export interface MaterialTestRecord {
  id: string;
  batch_id: string;
  batch_code: string;
  formula: FormulaType;
  test_date: string;
  colonization_days: number | null;
  mass_g: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  density_kg_m3: number | null;
  compressive_strength_kpa: number | null;
  water_absorption_pct: number | null;
  biodegradability_pct: number | null;
  notes?: string;
  created_by: string;
  created_at: string;
}

export type ThresholdScopeType = 'species' | 'batch';

/**
 * Batas status (Normal / Perlu Perhatian) ditentukan admin di Pengaturan
 * dan dikaitkan dengan batch atau spesies. Kosong sampai diisi admin.
 */
export interface EnvironmentalThreshold {
  id: string;
  scope_type: ThresholdScopeType;
  scope_id: string;
  scope_label: string;
  temp_min: number | null;
  temp_max: number | null;
  humidity_min: number | null;
  humidity_max: number | null;
  substrate_temp_min: number | null;
  substrate_temp_max: number | null;
  updated_by: string;
  updated_at: string;
}

export type SystemConditionCode =
  | 'waiting'
  | 'offline'
  | 'sensor_error'
  | 'no_threshold'
  | 'normal'
  | 'attention';

export interface ConditionEvaluation {
  code: SystemConditionCode;
  label: string;
  detail: string;
  isOutOfRange: {
    temperature: boolean;
    humidity: boolean;
    substrate_temperature: boolean;
  };
}

export type DashboardSection =
  | 'ringkasan'
  | 'perangkat'
  | 'batch'
  | 'pengujian'
  | 'riwayat'
  | 'panduan';

export type TimeRangePreset = '24h' | '7d' | '30d' | 'custom';

export interface TimeRangeWindow {
  preset: TimeRangePreset;
  startIso: string;
  endIso: string;
}

export interface VariableStats {
  count: number;
  avg: number | null;
  min: number | null;
  max: number | null;
  outOfBoundsPct: number | null;
}

export interface BatchSensorSummary {
  totalRecords: number;
  temperature: VariableStats;
  humidity: VariableStats;
  substrateTemperature: VariableStats;
  maxGapMinutes: number | null;
  gapCount: number;
}
