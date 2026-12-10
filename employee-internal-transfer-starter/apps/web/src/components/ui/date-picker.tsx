import * as React from 'react';
import { format, isValid, parseISO, startOfDay } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface Props {
  /** ISO `yyyy-MM-dd`, which is the format the API contract uses. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Earliest selectable day, also ISO. Earlier days are not clickable in the calendar. */
  minDate?: string;
  /** Latest selectable day, also ISO. */
  maxDate?: string;
  'aria-label'?: string;
}

/** Parses an ISO date, returning undefined for anything incomplete or invalid. */
function parseIsoDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

/**
 * shadcn/ui date picker: a text field for typing an ISO date, beside a Popover holding the shadcn
 * Calendar (ADR-0002).
 *
 * Both affordances exist on purpose. The calendar is the right way to pick a date near today; the
 * field is the right way to enter one that is far away, where clicking through months is worse than
 * typing eight characters. The field is also what makes the control drivable by a keyboard user
 * without opening a popover at all.
 *
 * The value stays an ISO `yyyy-MM-dd` string in both directions, because that is what the transfer
 * API contract specifies. Formatting with `date-fns` on the local date deliberately avoids
 * `toISOString()`, which converts to UTC and can shift the chosen day backwards — the same defect
 * the backend already guards against in `lib/dates.ts`.
 */
export function DatePicker({
  value,
  onChange,
  id,
  placeholder = 'yyyy-mm-dd',
  disabled,
  minDate,
  maxDate,
  ...rest
}: Props) {
  const [open, setOpen] = React.useState(false);

  const selected = parseIsoDate(value);
  const minimum = minDate ? parseIsoDate(minDate) : undefined;
  const maximum = maxDate ? parseIsoDate(maxDate) : undefined;
  const disabledDays = [
    ...(minimum ? [{ before: startOfDay(minimum) }] : []),
    ...(maximum ? [{ after: startOfDay(maximum) }] : [])
  ];

  return (
    <div className="flex items-center gap-2">
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        aria-label={rest['aria-label']}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={disabled}
            aria-label={
              rest['aria-label'] ? `Open calendar for ${rest['aria-label']}` : 'Open calendar'
            }
          >
            <CalendarIcon className="size-4" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="single"
            autoFocus
            selected={selected}
            defaultMonth={selected}
            disabled={disabledDays.length ? disabledDays : undefined}
            onSelect={(date) => {
              // Local-date formatting, never toISOString(): a UTC conversion can move the day.
              onChange(date ? format(date, 'yyyy-MM-dd') : '');
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>

      {/* Confirms what was typed, so an ambiguous entry is visible before submitting. */}
      {selected && (
        <span className="text-muted-foreground hidden shrink-0 text-sm sm:inline">
          {format(selected, 'd MMM yyyy')}
        </span>
      )}
    </div>
  );
}
