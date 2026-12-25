import type { ReactElement, ReactNode } from 'react';
import { X } from 'lucide-react';
import { parsePropsFilter } from '@traks/shared';
import type { AnalyticsFilters } from '@/lib/api';
import { FILTER_LABELS } from '@/lib/filters';
import { countryName } from './CountryFlag';

/** One chip: a filter key, or one property of the props filter. */
interface Chip {
  id: string;
  label: string;
  value: string;
  remove: () => void;
}

/** Active click-to-filter chips with per-chip remove and a clear-all. */
export function FilterChips({
  filters,
  onRemove,
  onRemoveProp,
  onClear,
  clearLabel = 'Clear all',
  alwaysShowClear = false,
  children,
}: {
  filters: AnalyticsFilters;
  onRemove: (key: keyof AnalyticsFilters) => void;
  /** Drop one property from the props filter; without it, its chips drop them all. */
  onRemoveProp?: (propKey: string) => void;
  onClear: () => void;
  clearLabel?: string;
  /** Show the clear action even with a single chip. */
  alwaysShowClear?: boolean;
  /** Extra actions between the chips and the clear button. */
  children?: ReactNode;
}): ReactElement | null {
  const entries = Object.entries(filters).filter(([, v]) => v) as [
    keyof AnalyticsFilters,
    string,
  ][];
  // The props filter shows as one chip per property ("spaceid: organizer-123").
  const chips: Chip[] = entries.flatMap(([key, value]): Chip[] =>
    key === 'props'
      ? (parsePropsFilter(value) ?? []).map(([k, v]) => ({
          id: `props.${k}`,
          label: k,
          value: v,
          remove: () => (onRemoveProp ? onRemoveProp(k) : onRemove('props')),
        }))
      : [
          {
            id: key,
            label: FILTER_LABELS[key],
            value: key === 'country' ? countryName(value) : value,
            remove: () => onRemove(key),
          },
        ]
  );
  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map(chip => (
        <span
          key={chip.id}
          className="inline-flex h-[34px] max-w-full items-center gap-1.5 rounded-[10px] bg-wash pl-3 pr-1 text-[13.5px]"
        >
          <span className="shrink-0 text-soft">{chip.label}</span>
          <span className="max-w-[220px] truncate font-semibold" title={chip.value}>
            {chip.value}
          </span>
          <button
            onClick={chip.remove}
            aria-label={`Remove ${chip.label} filter`}
            className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] hover:bg-canvas/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </span>
      ))}
      {children}
      {(alwaysShowClear || chips.length > 1) && (
        <button
          onClick={onClear}
          className="h-[34px] rounded-[10px] px-3 text-[13.5px] font-semibold text-soft hover:bg-well hover:text-ink"
        >
          {clearLabel}
        </button>
      )}
    </div>
  );
}
