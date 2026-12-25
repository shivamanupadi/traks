import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement } from 'react';
import { cn, formatCount } from '@/lib/utils';

export interface BarPoint {
  key: string;
  /** Axis label. */
  label: string;
  /** Tooltip label. */
  title: string;
  value: number;
  /** The same bucket one period earlier, drawn as a tick across the bar. */
  before?: number;
}

/** Round axis top: 1, 1.5, 2, 3, 4, 5, 7.5 or 10 times a power of ten. */
function niceMax(max: number): number {
  const e = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  const f = max / e;
  const step = [1, 1.5, 2, 3, 4, 5, 7.5].find(s => f <= s) ?? 10;
  // Counts are whole numbers, so the axis never tops out below 2.
  return Math.max(2, step * e);
}

/**
 * Bars for counts over time. Plain elements rather than a charting library:
 * it is a few hundred bytes, renders in one pass, and up to a few hundred
 * buckets stay cheap to hover because only one tooltip ever moves.
 */
export function BarChart({
  points,
  unit,
  height = 230,
  openEnded = false,
  format = formatCount,
}: {
  points: BarPoint[];
  /** What a bar counts, for the tooltip and screen readers. */
  unit: string;
  height?: number;
  /** The last bucket is still filling: draw it hatched. */
  openEnded?: boolean;
  format?: (value: number) => string;
}): ReactElement {
  const plot = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<number | null>(null);
  const top = niceMax(Math.max(...points.map(p => Math.max(p.value, p.before ?? 0)), 1));
  const last = points.length - 1;
  const every = (slots: number): number => Math.max(1, Math.ceil(points.length / slots));
  const wide = every(9);
  const narrow = every(4);
  const active = on !== null && on <= last ? points[on] : null;

  const at = (clientX: number): number => {
    const box = plot.current!.getBoundingClientRect();
    const i = Math.floor(((clientX - box.left) / box.width) * points.length);
    return Math.min(last, Math.max(0, i));
  };
  const onKey = (e: KeyboardEvent): void => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      e.preventDefault();
      setOn(i => Math.min(last, Math.max(0, (i ?? (step > 0 ? -1 : last + 1)) + step)));
    } else if (e.key === 'Escape') setOn(null);
  };

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${unit}, ${points[0]?.title} to ${points[last]?.title}. Use the arrow keys to read each one.`}
      onKeyDown={onKey}
      onBlur={() => setOn(null)}
      className="relative touch-pan-y rounded-lg pb-[26px] pr-11 pt-[26px]"
    >
      <div
        ref={plot}
        className="t-plot"
        style={{ '--h': `${height}px` } as CSSProperties}
        onPointerMove={e => setOn(at(e.clientX))}
        onPointerDown={e => setOn(at(e.clientX))}
        onPointerLeave={e => {
          // A tap keeps its tooltip; a mouse leaving takes it away.
          if (e.pointerType === 'mouse') setOn(null);
        }}
      >
        {[0, 0.5, 1].map(t => (
          <div
            key={t}
            aria-hidden
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: `${t * 100}%` }}
          >
            <span className="absolute left-full top-[-9px] pl-2 text-[12px] tabular-nums text-faint">
              {format(top * t)}
            </span>
          </div>
        ))}
        {points.map((p, i) => (
          <div
            key={p.key}
            className="t-bar"
            data-on={i === on ? '' : undefined}
            style={
              {
                '--y': (p.value / top) * 100,
                '--z': ((p.before ?? 0) / top) * 100,
              } as CSSProperties
            }
          >
            <i className={cn(openEnded && i === last && 't-hatch')} />
            {p.before !== undefined && <u />}
            {(i % wide === 0 || i % narrow === 0) && (
              <span
                aria-hidden
                className={cn(
                  'absolute top-full whitespace-nowrap pt-2 text-[12px] text-faint',
                  i === 0 ? 'left-0' : 'left-1/2 -translate-x-1/2',
                  i % narrow !== 0 && 'max-sm:hidden',
                  i % wide !== 0 && 'sm:hidden'
                )}
              >
                {p.label}
              </span>
            )}
          </div>
        ))}
        {active && on !== null && (
          <div
            className="pointer-events-none absolute -top-5 z-10 whitespace-nowrap rounded-[11px] bg-ink px-3 py-2 text-[13px] leading-snug text-canvas"
            style={
              on > last / 2
                ? { right: `calc(${((last - on + 1) / points.length) * 100}% + 8px)` }
                : { left: `calc(${((on + 1) / points.length) * 100}% + 8px)` }
            }
          >
            <span className="block opacity-75">{active.title}</span>
            <b className="block text-[15px] font-bold tabular-nums">
              {format(active.value)} {unit.toLowerCase()}
            </b>
            {active.before !== undefined && (
              <span className="block tabular-nums opacity-75">{format(active.before)} before</span>
            )}
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {active ? `${active.title}: ${format(active.value)}` : ''}
      </p>
    </div>
  );
}

/** Small bars without axes, for tiles. */
export function MiniBars({ values }: { values: number[] }): ReactElement {
  const max = Math.max(...values, 1);
  return (
    <div aria-hidden className="flex h-11 items-end gap-[2px]">
      {values.map((v, i) => (
        <span
          key={i}
          className={cn('min-h-[2px] flex-1 rounded-t-[2px]', v > 0 ? 'bg-pri' : 'bg-well2')}
          style={{ height: `${(v / max) * 100}%` }}
        />
      ))}
    </div>
  );
}
