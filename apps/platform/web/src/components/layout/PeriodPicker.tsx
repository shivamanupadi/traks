import { lazy, Suspense, useEffect, useRef, useState, type ReactElement } from 'react';
import { Calendar, CalendarRange, Check } from 'lucide-react';
import { isPreset, type Period, type PeriodParam } from '@traks/shared';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PERIOD_NAMES, periodLabel } from '@/lib/periods';
import { cn } from '@/lib/utils';

const DateRangePanel = lazy(() =>
  import('./DateRangePanel').then(m => ({ default: m.DateRangePanel }))
);

const PRESETS = Object.keys(PERIOD_NAMES) as Period[];

/** Slides the calendar right when the button sits too far left for it. The
 *  panel arrives lazily, so its width is watched rather than read once. */
function keepInside(el: HTMLDivElement | null): (() => void) | undefined {
  if (!el) return;
  const place = (): void => {
    el.style.translate = '';
    const edge = (el.closest('main')?.getBoundingClientRect().left ?? 0) + 8;
    const short = edge - el.getBoundingClientRect().left;
    if (short > 0) el.style.translate = `${short}px 0`;
  };
  const observer = new ResizeObserver(place);
  observer.observe(el);
  window.addEventListener('resize', place);
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', place);
  };
}

/**
 * One button that names the period on screen. Its menu holds the presets, and
 * "Custom range…" swaps the menu for the range calendar (a dialog on phones).
 */
export function PeriodPicker({
  value,
  onChange,
  allowCustom = true,
}: {
  value: PeriodParam;
  onChange: (period: PeriodParam) => void;
  /** Offer the custom-range option (off on public share pages). */
  allowCustom?: boolean;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState<false | 'popover' | 'dialog'>(false);
  const anchor = useRef<HTMLDivElement>(null);
  const isCustom = !isPreset(value);
  const close = (): void => setCustom(false);
  const apply = (period: PeriodParam): void => {
    onChange(period);
    close();
  };

  useEffect(() => {
    if (custom !== 'popover') return;
    const press = (e: MouseEvent): void => {
      if (!anchor.current?.contains(e.target as Node)) setCustom(false);
    };
    const escape = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setCustom(false);
    };
    document.addEventListener('mousedown', press);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', press);
      document.removeEventListener('keydown', escape);
    };
  }, [custom]);

  // Panels mount only while open, so each opening starts from the current value.
  return (
    <div ref={anchor} className="relative">
      <DropdownMenu
        open={open}
        onOpenChange={next => {
          // Picking "Custom range…" also closes the menu; leave the calendar up.
          if (next) close();
          setOpen(next);
        }}
      >
        <DropdownMenuTrigger
          aria-label={`Dates: ${periodLabel(value)}`}
          aria-expanded={open || custom === 'popover'}
          className="inline-flex h-[38px] items-center gap-[7px] whitespace-nowrap rounded-[11px] px-3.5 font-semibold shadow-[inset_0_0_0_1px_var(--line)] hover:bg-well"
        >
          <Calendar className="h-[17px] w-[17px]" strokeWidth={1.8} />
          {periodLabel(value)}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[210px]">
          {PRESETS.map(p => (
            <DropdownMenuItem
              key={p}
              onClick={() => onChange(p)}
              className={cn('min-h-[34px]', value === p && 'font-semibold')}
            >
              <span className="flex-1">{PERIOD_NAMES[p]}</span>
              {value === p && <Check className="h-4 w-4" />}
            </DropdownMenuItem>
          ))}
          {allowCustom && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  setCustom(window.matchMedia('(min-width: 720px)').matches ? 'popover' : 'dialog')
                }
                className={cn(isCustom && 'font-semibold')}
              >
                <CalendarRange className="h-[17px] w-[17px] text-soft" strokeWidth={1.8} />
                <span className="flex-1">Custom range…</span>
                {isCustom && <Check className="h-4 w-4" />}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Suspense>
        {custom === 'popover' && (
          <div
            ref={keepInside}
            role="dialog"
            aria-label="Custom range"
            className="absolute right-0 top-full z-50 mt-1.5 overflow-hidden rounded-[15px] bg-pop shadow-pop animate-in fade-in-0 slide-in-from-top-1 duration-100"
          >
            <DateRangePanel value={value} onApply={apply} onCancel={close} />
          </div>
        )}
        {custom === 'dialog' && (
          <Dialog open onOpenChange={o => !o && close()}>
            <DialogContent onClose={close} className="max-w-sm">
              <DialogHeader>
                <DialogTitle>Custom range</DialogTitle>
              </DialogHeader>
              <div className="px-5 pb-5 pt-2">
                <DateRangePanel value={value} onApply={apply} onCancel={close} stacked />
              </div>
            </DialogContent>
          </Dialog>
        )}
      </Suspense>
    </div>
  );
}
