import type { TimeRangePreset, TimeRangeWindow } from '../types/myco';

interface TimeRangeSelectorProps {
  value: TimeRangeWindow;
  onChange: (next: TimeRangeWindow) => void;
}

const PRESETS: Array<{ id: TimeRangePreset; label: string }> = [
  { id: '24h', label: '24 jam' },
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
  { id: 'custom', label: 'Kustom' },
];

export function buildPresetWindow(preset: Exclude<TimeRangePreset, 'custom'>): TimeRangeWindow {
  const end = new Date();
  const hours = preset === '24h' ? 24 : preset === '7d' ? 24 * 7 : 24 * 30;
  const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
  return {
    preset,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

function toDateInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <div className="flex flex-wrap gap-1 p-1 bg-[#F3F1EC] rounded-lg self-start">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              if (p.id === 'custom') {
                onChange({ ...value, preset: 'custom' });
              } else {
                onChange(buildPresetWindow(p.id));
              }
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              value.preset === p.id
                ? 'bg-white text-[#1A231C] shadow-xs'
                : 'text-[#5A635C] hover:text-[#1A231C]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {value.preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            aria-label="Tanggal mulai"
            value={toDateInputValue(value.startIso)}
            onChange={(e) => {
              if (!e.target.value) return;
              onChange({
                ...value,
                startIso: new Date(`${e.target.value}T00:00:00.000Z`).toISOString(),
              });
            }}
            className="px-2.5 py-1.5 bg-white border border-[#E4E0D8] rounded-lg font-mono"
          />
          <span className="text-[#5A635C]">s/d</span>
          <input
            type="date"
            aria-label="Tanggal akhir"
            value={toDateInputValue(value.endIso)}
            onChange={(e) => {
              if (!e.target.value) return;
              onChange({
                ...value,
                endIso: new Date(`${e.target.value}T23:59:59.999Z`).toISOString(),
              });
            }}
            className="px-2.5 py-1.5 bg-white border border-[#E4E0D8] rounded-lg font-mono"
          />
        </div>
      )}
    </div>
  );
}
