import * as React from 'react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { closeOnEscape } from '@/lib/escape';
import { lockScroll } from '@/lib/scroll-lock';

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  /** Panel width; defaults to 400px (full width on small screens). */
  className?: string;
}

/**
 * Right-side sheet that slides in over the page. Sits at z-[45]: above the
 * app shell (z-40) but below Dialog (z-50), so a modal opened
 * from inside the drawer stacks on top of it. Portals to <body> for the same
 * containing-block reason as Dialog.
 */
function Drawer({ open, onOpenChange, children, className }: DrawerProps): React.ReactNode {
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

  if (!open) return null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[45] bg-[rgba(15,15,20,0.42)] animate-in fade-in-0 duration-150"
        onClick={() => onOpenChange(false)}
      />
      <aside
        role="dialog"
        aria-modal="true"
        className={cn(
          'fixed inset-y-0 right-0 z-[45] flex w-full max-w-[420px] flex-col bg-pop shadow-pop animate-in fade-in-0 slide-in-from-right-8 duration-200',
          className
        )}
      >
        {children}
      </aside>
    </>,
    document.body
  );
}

function DrawerHeader({
  className,
  onClose,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { onClose?: () => void }): React.ReactNode {
  return (
    <div
      className={cn('flex items-start justify-between gap-3 px-6 pt-6 pb-3', className)}
      {...props}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {onClose && (
        <button
          onClick={onClose}
          className="-mr-2 -mt-1 shrink-0 rounded-full p-1.5 text-faint hover:bg-muted hover:text-ink transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function DrawerTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>): React.ReactNode {
  return (
    <h2 className={cn('text-[21px] font-bold text-ink tracking-[-0.01em]', className)} {...props} />
  );
}

function DrawerDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactNode {
  return <p className={cn('mt-0.5 text-[13px] text-faint', className)} {...props} />;
}

function DrawerBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactNode {
  return <div className={cn('min-h-0 flex-1 overflow-y-auto px-6 pb-4', className)} {...props} />;
}

function DrawerFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactNode {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 border-t border-line px-6 py-3.5',
        className
      )}
      {...props}
    />
  );
}

export { Drawer, DrawerHeader, DrawerTitle, DrawerDescription, DrawerBody, DrawerFooter };
