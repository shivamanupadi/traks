import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import type { AnalyticsFilters } from '@/lib/api';
import { useTile } from '@/lib/site';
import { cn, formatCount } from '@/lib/utils';
import { countryName } from '@/components/analytics/CountryFlag';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { LIST_TILES } from './tiles';

/** The values one filter can take, busiest first: the same rows (and the same
 *  cached request) as that dimension's panel. */
export function FilterValues({
  dim,
  selected,
  onPick,
}: {
  dim: keyof AnalyticsFilters;
  selected?: string;
  onPick: (value: string) => void;
}): ReactElement {
  const source = LIST_TILES[dim as keyof typeof LIST_TILES];
  const tile = useTile<{ name: string; visitors: number }[]>(source.key, source.call, {
    bundled: source.bundled,
  });
  const rows = tile.data?.filter(r => r.name);

  if (tile.error) return <p className="px-2.5 py-2 text-dn">Couldn&rsquo;t load these.</p>;
  if (!rows) return <p className="px-2.5 py-2 text-soft">Loading…</p>;
  if (rows.length === 0) return <p className="px-2.5 py-2 text-soft">Nothing in these dates.</p>;
  return (
    <>
      {rows.map(r => (
        <DropdownMenuItem
          key={r.name}
          onClick={() => onPick(r.name)}
          className={cn('min-h-[34px]', selected === r.name && 'font-semibold')}
        >
          <span className="min-w-0 flex-1 truncate" title={r.name}>
            {dim === 'country' ? countryName(r.name) : r.name}
          </span>
          {selected === r.name ? (
            <Check className="h-4 w-4 shrink-0" />
          ) : (
            <span className="text-[12.5px] tabular-nums text-faint">{formatCount(r.visitors)}</span>
          )}
        </DropdownMenuItem>
      ))}
    </>
  );
}
