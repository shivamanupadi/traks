import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn, formatCount } from '@/lib/utils';

export interface PanelItem {
  name: string;
  visitors: number;
  pageviews?: number;
  percentage?: number;
  /** Display text when it differs from `name` (which stays the filter value). */
  label?: string;
  /** Small leading element (e.g. a country flag). */
  icon?: ReactElement;
  /** Row key when `name` alone may not be unique (e.g. city + country). */
  id?: string;
}

export interface PanelTab {
  key: string;
  label: string;
}

interface PanelCardProps {
  title: ReactNode;
  /** Column header for the item name (e.g. "Page", "Source", "Country"). */
  labelHeader: string;
  /** Column header for the primary count (defaults to "Visitors"). */
  valueHeader?: string;
  items: PanelItem[] | undefined;
  isLoading: boolean;
  isError?: boolean;
  /** Refetch handler - renders a retry action on the error state. */
  onRetry?: () => void;
  /** Still showing the last period's rows. */
  isStale?: boolean;
  tabs?: PanelTab[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  /** Optional element rendered in the header row (e.g. a back button). */
  headerAction?: ReactNode;
  showPageviews?: boolean;
  /** Adds a share column: each row over this total. */
  total?: number;
  /** Adds a share column from each row's own `percentage`. */
  showPercentage?: boolean;
  emptyText?: string;
  /** Second line of the empty state. */
  emptyHint?: string;
  /** Show at most this many rows. */
  limit?: number;
  /** Link under the rows ("See all in Pages"). */
  footer?: ReactNode;
  className?: string;
  /** Makes rows clickable (click-to-filter). Rows with empty names stay inert. */
  onItemClick?: (item: PanelItem) => void;
  /** Tooltip verb for a clickable row. */
  itemTitle?: (label: string) => string;
}

/** Segmented tab switch shared by the panels. On narrow cards the strip
 *  scrolls sideways; whichever edge hides a tab fades out to say so. */
export function PanelTabs({
  tabs,
  activeTab,
  onTabChange,
}: {
  tabs: PanelTab[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = (): void => {
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setEdges(e => (e.left === left && e.right === right ? e : { left, right }));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  const fade = 'transparent, black 24px';
  const mask =
    edges.left || edges.right
      ? `linear-gradient(to right, ${edges.left ? fade : 'black, black'}, black calc(100% - 24px), ${
          edges.right ? 'transparent' : 'black'
        })`
      : undefined;

  return (
    <div
      ref={ref}
      role="group"
      style={{ maskImage: mask, WebkitMaskImage: mask }}
      className="flex max-w-full items-center overflow-x-auto rounded-[11px] bg-well p-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map(tab => (
        <button
          key={tab.key}
          aria-pressed={activeTab === tab.key}
          onClick={e => {
            onTabChange?.(tab.key);
            e.currentTarget.scrollIntoView({
              block: 'nearest',
              inline: 'nearest',
              behavior: 'smooth',
            });
          }}
          className={cn(
            'h-7 shrink-0 whitespace-nowrap rounded-[8px] px-[11px] text-[13px] font-semibold transition-colors focus-visible:outline-offset-[-2px]',
            activeTab === tab.key
              ? 'bg-canvas text-ink shadow-[0_1px_2px_rgba(0,0,0,0.09)] dark:bg-well2'
              : 'text-soft hover:text-ink'
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** "31%", or "0.4%" where a whole number would read as nothing. */
function shareText(part: number, total: number): string {
  if (total <= 0) return '–';
  const pct = Math.min(100, (part / total) * 100);
  return `${pct >= 10 || pct === 0 ? Math.round(pct) : pct.toFixed(1)}%`;
}

export function PanelError({ onRetry }: { onRetry?: () => void }): ReactElement {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
      <p className="font-semibold">Couldn&rsquo;t load this panel</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 h-[34px] rounded-[10px] bg-well px-3 text-[13.5px] font-semibold hover:bg-well2"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/** List panel. The line under each row is also its proportional bar. */
export function PanelCard({
  title,
  labelHeader,
  valueHeader = 'Visitors',
  items,
  isLoading,
  isError,
  onRetry,
  isStale,
  tabs,
  activeTab,
  onTabChange,
  headerAction,
  showPageviews = false,
  total,
  showPercentage = false,
  emptyText = 'No data yet',
  emptyHint = 'Rows appear here once visitors arrive.',
  limit,
  footer,
  className,
  onItemClick,
  itemTitle = label => `Show only ${label}`,
}: PanelCardProps): ReactElement {
  const rows = limit ? items?.slice(0, limit) : items;
  const max = rows && rows.length > 0 ? Math.max(...rows.map(r => r.visitors), 1) : 1;
  const withShare = showPercentage || total !== undefined;
  const cols = 1 + (showPageviews ? 1 : 0) + (withShare ? 1 : 0);

  return (
    <section className={cn('t-card flex min-w-0 flex-col', className)}>
      <div className="mb-2.5 flex min-h-[34px] flex-wrap items-center justify-between gap-x-3.5 gap-y-2">
        <h2 className="min-w-0 truncate text-[16px]">{title}</h2>
        {headerAction}
        {tabs && tabs.length > 1 && (
          <PanelTabs tabs={tabs} activeTab={activeTab} onTabChange={onTabChange} />
        )}
      </div>

      {isError ? (
        <PanelError onRetry={onRetry} />
      ) : isLoading || !rows ? (
        <div aria-busy="true" className="pt-[26px]">
          {[72, 54, 61, 40, 48, 33, 26].slice(0, limit ?? 7).map((w, i) => (
            <div key={i} className="flex h-11 items-center justify-between border-t border-line">
              <div className="h-3 animate-pulse rounded bg-well" style={{ width: `${w}%` }} />
              <div className="h-3 w-9 animate-pulse rounded bg-well" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <p className="font-semibold">{emptyText}</p>
          <p className="mt-0.5 text-[13px] text-soft">{emptyHint}</p>
        </div>
      ) : (
        <div
          className={cn('transition-opacity duration-200', isStale && 'opacity-50')}
          aria-busy={isStale}
          style={{ '--cols': cols } as CSSProperties}
          data-three={cols === 3 || undefined}
        >
          <div className="t-head pb-[7px] text-[12.5px] text-faint">
            <span className="truncate">{labelHeader}</span>
            <span className="text-right">{valueHeader}</span>
            {showPageviews && <span className="text-right">Views</span>}
            {withShare && <span className="t-share text-right">Share</span>}
          </div>
          {rows.map(item => {
            const clickable = Boolean(onItemClick && item.name);
            const Row = clickable ? 'button' : 'div';
            const display = (item.label ?? item.name) || '(none)';
            return (
              <Row
                key={item.id ?? (item.name || '(none)')}
                onClick={clickable ? () => onItemClick!(item) : undefined}
                className="t-row group"
                style={{ '--w': (item.visitors / max) * 100 } as CSSProperties}
                title={clickable ? itemTitle(display) : display}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {item.icon && (
                    <span className="grid h-[18px] w-[18px] shrink-0 place-items-center">
                      {item.icon}
                    </span>
                  )}
                  <span
                    className={cn(
                      'truncate',
                      clickable && 'decoration-faint underline-offset-[3px] group-hover:underline'
                    )}
                  >
                    {display}
                  </span>
                </span>
                <span className="text-right font-semibold tabular-nums">
                  {formatCount(item.visitors)}
                </span>
                {showPageviews && (
                  <span className="text-right tabular-nums text-soft">
                    {formatCount(item.pageviews || 0)}
                  </span>
                )}
                {withShare && (
                  <span className="t-share text-right tabular-nums text-soft">
                    {total !== undefined
                      ? shareText(item.visitors, total)
                      : `${item.percentage ?? 0}%`}
                  </span>
                )}
              </Row>
            );
          })}
        </div>
      )}
      {footer && rows && rows.length > 0 && <div className="mt-auto pt-3.5">{footer}</div>}
    </section>
  );
}
