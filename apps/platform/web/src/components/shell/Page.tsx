import { useState, type ReactElement, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

/** Top of a workspace page: the same shape as a site screen's. */
export function PageHead({
  eyebrow,
  title,
  sub,
  actions,
}: {
  eyebrow: ReactNode;
  /** Undefined while the number in it loads. */
  title: ReactNode | undefined;
  sub?: ReactNode;
  actions?: ReactNode;
}): ReactElement {
  return (
    <div className="mb-[30px] flex flex-wrap items-end gap-x-5 gap-y-4">
      <div className="min-w-0 flex-[1_1_340px]">
        <div className="mb-[5px] min-h-[20px] truncate text-soft">{eyebrow}</div>
        {title === undefined ? (
          <h1 aria-busy="true">
            <span className="inline-block h-[0.8em] w-[min(340px,80%)] animate-pulse rounded-lg bg-well" />
          </h1>
        ) : (
          <h1>{title}</h1>
        )}
        {sub && <p className="mt-2.5 max-w-[60ch] text-[15px] text-soft">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** One subject per row: what it is on the left, the control on the right. */
export function SettingRow({
  title,
  hint,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <section className="grid gap-x-10 gap-y-3 border-t border-line py-[26px] first-of-type:border-t-0 first-of-type:pt-1 md:grid-cols-[240px_minmax(0,1fr)]">
      <div>
        <h2 className="text-[16px]">{title}</h2>
        {hint && <p className="mt-[3px] text-soft">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Copies `text`; `copied` stays true for two seconds. If the browser refuses
 *  the clipboard, selects `fallbackId` so the copy key works. */
export function useCopy(): {
  copied: boolean;
  copy: (text: string, fallbackId?: string) => void;
} {
  const [copied, setCopied] = useState(false);
  const copy = (text: string, fallbackId?: string): void => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        const el = fallbackId ? document.getElementById(fallbackId) : null;
        if (el) window.getSelection()?.selectAllChildren(el);
      });
  };
  return { copied, copy };
}

export function CopyButton({
  text,
  label = 'Copy',
  fallbackId,
  variant = 'outline',
  className,
}: {
  text: string;
  label?: string;
  fallbackId?: string;
  variant?: 'outline' | 'default' | 'ghost';
  className?: string;
}): ReactElement {
  const { copied, copy } = useCopy();
  return (
    <Button
      type="button"
      variant={variant}
      onClick={() => copy(text, fallbackId)}
      disabled={!text}
      className={cn('shrink-0', className)}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? 'Copied' : label}
    </Button>
  );
}

/** Code to paste somewhere, with its copy button always in reach. */
export function CodeBlock({
  code,
  label,
  wrap = true,
  className,
}: {
  code: string;
  /** File name, or what the code is. */
  label?: string;
  wrap?: boolean;
  className?: string;
}): ReactElement {
  const { copied, copy } = useCopy();
  return (
    <div className={cn('rounded-[14px] bg-well', className)}>
      <div className="flex items-center justify-between gap-3 pl-[18px] pr-2 pt-2">
        <span className="min-w-0 truncate text-[13px] text-soft">{label}</span>
        <button
          type="button"
          onClick={() => copy(code)}
          disabled={!code}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-semibold hover:bg-well2 disabled:opacity-45"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre
        className={cn(
          'select-text px-[18px] pb-4 pt-1.5 font-mono text-[13px] leading-relaxed',
          wrap ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'overflow-x-auto'
        )}
      >
        {code || ' '}
      </pre>
    </div>
  );
}

/** Two or three choices side by side, one picked. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}): ReactElement {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex h-11 rounded-[12px] bg-well p-1', className)}
    >
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 rounded-[9px] px-3.5 font-semibold transition-colors',
            value === o.value
              ? 'bg-canvas text-ink shadow-[0_1px_2px_rgba(0,0,0,0.09)] dark:bg-well2'
              : 'text-soft hover:text-ink'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
