import * as React from 'react';
import { CheckIcon, ChevronsUpDownIcon, Loader2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface ComboboxOption {
  value: string;
  label: string;
  /** Secondary line, for example a role or a department. */
  description?: string;
  /** Extra text the local filter should match on, such as an employee code. */
  keywords?: string;
}

interface Props {
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  /** Accessible name for the trigger, matching the pattern the Select primitive uses. */
  'aria-label'?: string;
  /**
   * Supplied when the option list is produced by a server query. The component then reports what
   * the user typed and stops filtering locally, because the authoritative filter ran in SQL.
   */
  onSearchChange?: (search: string) => void;
  loading?: boolean;
  /** Shown under the list when the server matched more than it returned. */
  footnote?: string;
}

/**
 * A searchable single-select, built from the vendored shadcn/ui Command and Popover primitives
 * (ADR-0002). Radix and cmdk supply the keyboard interaction, focus management and `aria` wiring,
 * so accessibility behaviour is not re-implemented here.
 *
 * Two modes:
 *
 * - **local** (no `onSearchChange`): cmdk filters the options it was given. Right for a bounded
 *   list such as departments or locations.
 * - **server** (`onSearchChange` supplied): filtering is turned off here and the term is handed
 *   upward, because the real filter runs in SQL. Right for a list that grows with the
 *   organisation — portal users, or the employee directory — where sending every row to the browser
 *   would get slower with every employee imported.
 */
export function Combobox({
  options,
  value,
  onChange,
  id,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search…',
  emptyMessage = 'No match found.',
  disabled,
  onSearchChange,
  loading = false,
  footnote,
  ...rest
}: Props) {
  const [open, setOpen] = React.useState(false);
  const serverSide = typeof onSearchChange === 'function';
  const selected = options.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={rest['aria-label']}
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className={cn('truncate', !selected && 'text-muted-foreground')}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        {/* Server-side mode must not filter twice: SQL already decided what matches. */}
        <Command shouldFilter={!serverSide}>
          <CommandInput placeholder={searchPlaceholder} onValueChange={onSearchChange} />
          <CommandList>
            {loading && (
              <div
                className="text-muted-foreground flex items-center justify-center gap-2 py-6 text-sm"
                role="status"
              >
                <Loader2Icon className="size-4 animate-spin" />
                Searching…
              </div>
            )}
            {!loading && <CommandEmpty>{emptyMessage}</CommandEmpty>}
            {!loading && (
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={serverSide ? option.value : `${option.label} ${option.keywords ?? ''}`}
                    onSelect={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    <CheckIcon
                      className={cn('size-4', option.value === value ? 'opacity-100' : 'opacity-0')}
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{option.label}</span>
                      {option.description && (
                        <span className="text-muted-foreground truncate text-xs">
                          {option.description}
                        </span>
                      )}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {footnote && (
            <p className="text-muted-foreground border-t px-3 py-2 text-xs">{footnote}</p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
