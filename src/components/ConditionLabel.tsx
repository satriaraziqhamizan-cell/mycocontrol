import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  WifiOff,
} from 'lucide-react';
import type { SystemConditionCode } from '../types/myco';

interface ConditionLabelProps {
  code: SystemConditionCode;
  label: string;
}

export function ConditionLabel({ code, label }: ConditionLabelProps) {
  switch (code) {
    case 'normal':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#246A3E]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case 'attention':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A15C16]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case 'offline':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9B2C2C]">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case 'sensor_error':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9B2C2C]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case 'no_threshold':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8B6239]">
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case 'waiting':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A635C]">
          <Clock className="w-4 h-4 shrink-0" />
          <span>{label}</span>
        </span>
      );
  }
}
