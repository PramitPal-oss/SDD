import * as React from 'react';
import { CheckIcon, ChevronsUpDownIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface Props {
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
  id?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  /** Options that may not be picked here, with the reason shown beside them (for example "in must-have"). */
  unavailable?: Record<string, string>;
  invalid?: boolean;
  'aria-label'?: string;
}

/**
 * shadcn multi-select: a searchable, scrollable Command list in a Popover, with the picks shown as
 * removable badges (ADR-0002).
 */
export function MultiCombobox({ options, value, onChange, id, placeholder = 'Select…', searchPlaceholder = 'Search…', emptyMessage = 'Nothing matches.', unavailable = {}, invalid, ...rest }: Props) {
  const [open, setOpen] = React.useState(false);
  const toggle = (option: string) => onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);

  return (
    <div className="grid gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={rest['aria-label']} aria-invalid={invalid}
            className={cn('w-full justify-between font-normal', !value.length && 'text-muted-foreground', invalid && 'border-destructive')}>
            {value.length ? `${value.length} selected` : placeholder}
            <ChevronsUpDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          <Command>
            <CommandInput placeholder={searchPlaceholder} />
            <CommandList className="max-h-64">
              <CommandEmpty>{emptyMessage}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => {
                  const blocked = unavailable[option];
                  const picked = value.includes(option);
                  return (
                    <CommandItem key={option} value={option} disabled={!!blocked} onSelect={() => toggle(option)}>
                      <CheckIcon className={cn('size-4', picked ? 'opacity-100' : 'opacity-0')} />
                      <span className="flex-1">{option}</span>
                      {blocked && <span className="text-muted-foreground text-xs">{blocked}</span>}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((v) => (
            <Badge key={v} variant="secondary" className="gap-1 pr-1">
              {v}
              <button type="button" onClick={() => toggle(v)} aria-label={`Remove ${v}`} className="hover:bg-muted-foreground/20 rounded-sm p-0.5"><XIcon className="size-3" /></button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
