import { Fan, Droplets, Thermometer, Clock, Cpu } from 'lucide-react';
import { ConditionLabel } from '../ConditionLabel';
import {
  formatSensorValue,
  formatTimestampId,
  isValidNumericReading,
} from '../../lib/status';
import type { ConditionEvaluation, DeviceSnapshot } from '../../types/myco';

interface DeviceSectionProps {
  device: DeviceSnapshot;
  condition: ConditionEvaluation;
  offlineTimeoutSeconds: number;
}

export function DeviceSection({
  device,
  condition,
  offlineTimeoutSeconds,
}: DeviceSectionProps) {
  const sensors = device.sensors;
  const fanStatus =
    sensors?.fan_status !== null && sensors?.fan_status !== undefined
      ? sensors.fan_status
      : device.actuators?.fan_status ?? null;
  const humidifierStatus =
    sensors?.humidifier_status !== null && sensors?.humidifier_status !== undefined
      ? sensors.humidifier_status
      : device.actuators?.humidifier_status ?? null;

  const isWaiting = condition.code === 'waiting';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]">
            Monitoring Perangkat
          </h1>
          <p className="mt-1 text-sm text-[#5A635C]">
            Pembacaan langsung sensor, status aktuator, dan waktu pembaruan terakhir perangkat {device.deviceId}.
          </p>
        </div>
        <ConditionLabel code={condition.code} label={condition.label} />
      </div>

      {isWaiting && (
        <div className="bg-white border border-dashed border-[#E4E0D8] rounded-xl p-8 text-center">
          <Cpu className="w-8 h-8 text-[#5A635C]/60 mx-auto mb-3" />
          <h2 className="font-display text-lg font-semibold text-[#1A231C]">
            Menunggu data dari MYCOBOX
          </h2>
          <p className="mt-1.5 text-sm text-[#5A635C] max-w-lg mx-auto">
            Belum ditemukan payload ESP32 pada jalur{' '}
            <span className="font-mono text-[#244F31]">devices/{device.deviceId}/sensors</span>. Pastikan perangkat atau skrip pengujian sudah mengirim data ke Firebase Realtime Database.
          </p>
        </div>
      )}

      {/* Pembacaan sensor & aktuator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E4E0D8] rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A231C] mb-4">
            Pembacaan sensor
          </h2>
          <dl className="divide-y divide-[#E4E0D8]">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2.5 text-sm text-[#5A635C]">
                <Thermometer className="w-4 h-4 text-[#244F31]" />
                Suhu udara ruang (SHT31)
              </dt>
              <dd className="font-mono text-base font-semibold text-[#1A231C] tabular-nums">
                {sensors ? (
                  isValidNumericReading(sensors.temperature) ? (
                    `${formatSensorValue(sensors.temperature)} °C`
                  ) : (
                    <span className="text-sm font-sans text-[#9B2C2C]">Data tidak tersedia</span>
                  )
                ) : (
                  <span className="text-sm font-sans font-normal text-[#5A635C]">Menunggu data</span>
                )}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2.5 text-sm text-[#5A635C]">
                <Droplets className="w-4 h-4 text-[#4E7A44]" />
                Kelembapan relatif (SHT31)
              </dt>
              <dd className="font-mono text-base font-semibold text-[#1A231C] tabular-nums">
                {sensors ? (
                  isValidNumericReading(sensors.humidity) ? (
                    `${formatSensorValue(sensors.humidity, 0)} % RH`
                  ) : (
                    <span className="text-sm font-sans text-[#9B2C2C]">Data tidak tersedia</span>
                  )
                ) : (
                  <span className="text-sm font-sans font-normal text-[#5A635C]">Menunggu data</span>
                )}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2.5 text-sm text-[#5A635C]">
                <Thermometer className="w-4 h-4 text-[#8B6239]" />
                Suhu substrat (DS18B20)
              </dt>
              <dd className="font-mono text-base font-semibold text-[#1A231C] tabular-nums">
                {sensors ? (
                  isValidNumericReading(sensors.substrate_temperature) ? (
                    `${formatSensorValue(sensors.substrate_temperature)} °C`
                  ) : (
                    <span className="text-sm font-sans text-[#9B2C2C]">Data tidak tersedia</span>
                  )
                ) : (
                  <span className="text-sm font-sans font-normal text-[#5A635C]">Menunggu data</span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        <section className="bg-white border border-[#E4E0D8] rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A231C] mb-4">
            Status aktuator & waktu data
          </h2>
          <dl className="divide-y divide-[#E4E0D8]">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2.5 text-sm text-[#5A635C]">
                <Fan className="w-4 h-4 text-[#244F31]" />
                Kipas sirkulasi (DC Fan)
              </dt>
              <dd className="text-sm font-semibold">
                {fanStatus === null ? (
                  <span className="font-normal text-[#5A635C]">Data tidak tersedia</span>
                ) : fanStatus ? (
                  <span className="text-[#246A3E]">Aktif (Menyala)</span>
                ) : (
                  <span className="text-[#5A635C]">Nonaktif (Mati)</span>
                )}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2.5 text-sm text-[#5A635C]">
                <Droplets className="w-4 h-4 text-[#4E7A44]" />
                Mini humidifier
              </dt>
              <dd className="text-sm font-semibold">
                {humidifierStatus === null ? (
                  <span className="font-normal text-[#5A635C]">Data tidak tersedia</span>
                ) : humidifierStatus ? (
                  <span className="text-[#246A3E]">Aktif (Menyala)</span>
                ) : (
                  <span className="text-[#5A635C]">Nonaktif (Mati)</span>
                )}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2.5 text-sm text-[#5A635C]">
                <Clock className="w-4 h-4 text-[#8B6239]" />
                Waktu server terakhir
              </dt>
              <dd className="font-mono text-xs sm:text-sm text-[#1A231C] tabular-nums text-right">
                {formatTimestampId(device.status?.last_seen)}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="text-sm text-[#5A635C]">Timestamp payload ESP32</dt>
              <dd className="font-mono text-xs sm:text-sm text-[#5A635C] tabular-nums text-right">
                {formatTimestampId(sensors?.timestamp)}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <dt className="text-sm text-[#5A635C]">Batas waktu offline</dt>
              <dd className="font-mono text-xs sm:text-sm text-[#5A635C] tabular-nums">
                {offlineTimeoutSeconds} detik
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Metadata jalur Firebase */}
      <section className="bg-[#F3F1EC] border border-[#E4E0D8] rounded-xl p-5 text-sm">
        <h3 className="font-display text-base font-semibold text-[#1A231C] mb-2">
          Metadata perangkat
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
          <div>
            <p className="text-[#5A635C]">ID perangkat</p>
            <p className="font-mono text-[#1A231C] mt-0.5">{device.deviceId}</p>
          </div>
          <div>
            <p className="text-[#5A635C]">Lokasi</p>
            <p className="text-[#1A231C] mt-0.5">{device.metadata?.location || 'Belum diisi'}</p>
          </div>
          <div>
            <p className="text-[#5A635C]">Mikrokontroler</p>
            <p className="text-[#1A231C] mt-0.5">
              {device.metadata?.microcontroller || 'ESP32 DevKit (rancangan)'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
