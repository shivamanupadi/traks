import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';

export interface MenuItem {
  value: string;
  label: string;
  note?: string;
}

export interface MenuGroup {
  label?: string;
  items: MenuItem[];
}

const GAP = 8;

/** A button that opens a list to pick one value from. Arrow keys, Home, End,
 *  Escape and Tab work as in a native menu. */
export function Menu({
  groups,
  value,
  onSelect,
  className,
  labelledBy,
  children,
}: {
  groups: MenuGroup[];
  value: string;
  onSelect: (value: string) => void;
  className: string;
  labelledBy?: string;
  children: ReactNode;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const close = useCallback((refocus: boolean): void => {
    setOpen(false);
    if (refocus) button.current?.focus({ preventScroll: true });
  }, []);

  // Beside the button, or above it when there is no room below.
  useLayoutEffect(() => {
    const el = list.current;
    if (!open || !el || !button.current) return;
    const at = button.current.getBoundingClientRect();
    if (at.width > 240) el.style.width = `${Math.min(at.width, innerWidth - GAP * 2)}px`;
    const { offsetHeight: h, offsetWidth: w } = el;
    el.style.left = `${Math.max(GAP, Math.min(innerWidth - w - GAP, at.left))}px`;
    const below = at.bottom + 6;
    el.style.top = `${below + h + 6 > innerHeight ? Math.max(GAP, at.top - h - GAP) : below}px`;
    const current =
      el.querySelector<HTMLElement>('[aria-checked=true]') ?? el.querySelector<HTMLElement>('.mi');
    current?.focus({ preventScroll: true });
    if (current) el.scrollTop = Math.max(0, current.offsetTop - h / 2);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event): void => {
      const target = e.target as Node;
      if (!list.current?.contains(target) && !button.current?.contains(target)) close(false);
    };
    const scrolled = (e: Event): void => {
      if (e.target === document) close(false);
    };
    const resized = (): void => close(false);
    document.addEventListener('pointerdown', away);
    addEventListener('scroll', scrolled, true);
    addEventListener('resize', resized);
    return () => {
      document.removeEventListener('pointerdown', away);
      removeEventListener('scroll', scrolled, true);
      removeEventListener('resize', resized);
    };
  }, [open, close]);

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      close(true);
      return;
    }
    const items = [...(list.current?.querySelectorAll<HTMLElement>('.mi') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: (at + 1) % items.length,
      ArrowUp: (at - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items[next].focus();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-labelledby={labelledBy}
        onClick={() => setOpen(o => !o)}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div ref={list} className="pop" role="menu" onKeyDown={onKey}>
            {groups.map((g, i) => (
              <Fragment key={g.label ?? i}>
                {g.label && <div className="ml">{g.label}</div>}
                {g.items.map(item => (
                  <button
                    key={item.value}
                    type="button"
                    className="mi"
                    role="menuitemradio"
                    aria-checked={item.value === value}
                    onClick={() => {
                      close(true);
                      onSelect(item.value);
                    }}
                  >
                    <span>
                      {item.label}
                      {item.note && <small>{item.note}</small>}
                    </span>
                    {item.value === value && (
                      <span className="ck">
                        <Check className="i" />
                      </span>
                    )}
                  </button>
                ))}
              </Fragment>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
