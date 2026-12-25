import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { closeOnEscape } from '@/lib/escape';
import { lockScroll } from '@/lib/scroll-lock';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  /** Close on a click beside it. Only for overlays with nothing to lose. */
  dismissable?: boolean;
}

function Dialog({ open, onOpenChange, children, dismissable }: DialogProps): React.ReactNode {
  // Through a ref: a parent that re-renders with a new callback must not move
  // this overlay above one opened after it.
  const change = useRef(onOpenChange);
  useEffect(() => {
    change.current = onOpenChange;
  });
  useEffect(() => {
    if (!open) return;
    const release = closeOnEscape(() => change.current(false));
    const unlock = lockScroll();
    return () => {
      release();
      unlock();
    };
  }, [open]);

  // Hand focus back to whatever opened the dialog once it closes.
  // Noted while rendering: by the time effects run, a field inside with
  // autoFocus has already taken it.
  const [opener, setOpener] = useState<Element | null>(() =>
    open ? document.activeElement : null
  );
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpener(document.activeElement);
  }
  useEffect(() => {
    if (!open) return;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open, opener]);

  if (!open) return null;

  // Portal to <body>: an ancestor with transform/backdrop-filter becomes the
  // containing block for fixed descendants, which would center the dialog
  // inside that element instead of the viewport.
  return createPortal(
    <>
      <div className="fixed inset-0 z-50 bg-[rgba(15,15,20,0.42)] animate-in fade-in-0 duration-150" />
      {/* Covers the backdrop: a stray click beside a form never discards it. */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
        onClick={e => {
          if (dismissable && e.target === e.currentTarget) onOpenChange(false);
        }}
      >
        {children}
      </div>
    </>,
    document.body
  );
}

const DialogContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { onClose?: () => void }
>(({ className, children, onClose, ...props }, ref) => (
  <div
    ref={ref}
    role="dialog"
    aria-modal="true"
    className={cn(
      'relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[22px] bg-pop shadow-pop animate-in fade-in-0 zoom-in-[0.98] slide-in-from-bottom-1 duration-150',
      className
    )}
    {...props}
  >
    {onClose && (
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-[10px] text-soft transition-colors hover:bg-well hover:text-ink"
      >
        <X className="h-[18px] w-[18px]" />
      </button>
    )}
    {children}
  </div>
));
DialogContent.displayName = 'DialogContent';

function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactNode {
  return <div className={cn('px-6 pb-2 pr-14 pt-6', className)} {...props} />;
}

function DialogTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>): React.ReactNode {
  return (
    <h2
      className={cn('text-[21px] font-bold tracking-[-0.025em] text-ink', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactNode {
  return <p className={cn('mt-1 text-[14px] text-soft', className)} {...props} />;
}

function DialogBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactNode {
  return <div className={cn('px-6 py-4', className)} {...props} />;
}

function DialogFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactNode {
  return (
    <div
      className={cn('flex items-center justify-end gap-2 px-6 pb-6 pt-2', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
};
