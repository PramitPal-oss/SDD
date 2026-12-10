import { DatePicker } from '@/components/ui/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Half-hour slots across a working day, 08:00 to 20:00. */
const SLOTS = Array.from({ length: 25 }, (_, i) => {
  const minutes = 8 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

interface Props {
  date: string;
  time: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  minDate?: string;
  'aria-label'?: string;
}

/** shadcn date picker plus a shadcn select of times (ADR-0002). The value stays local date + `HH:mm`. */
export function DateTimePicker({ date, time, onDateChange, onTimeChange, minDate, ...rest }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-56"><DatePicker value={date} onChange={onDateChange} minDate={minDate} aria-label={rest['aria-label'] ?? 'Date'} /></div>
      <Select value={time} onValueChange={onTimeChange}>
        <SelectTrigger className="w-28" aria-label="Time"><SelectValue placeholder="Time" /></SelectTrigger>
        <SelectContent>{SLOTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
