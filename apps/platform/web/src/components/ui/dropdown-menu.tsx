import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface DropdownMenuContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const DropdownMenuContext = React.createContext<DropdownMenuContextType>({
  open: false,
  setOpen: () => {},
});

function DropdownMenu({
  children,
  open: controlledOpen,
  onOpenChange,
}: {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}): React.ReactNode {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  return (
    <DropdownMenuContext.Provider value={{ open, setOpen }}>
      <div className="relative">{children}</div>
    </DropdownMenuContext.Provider>
  );
}

const DropdownMenuTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }
>(({ children, asChild, onClick, ...props }, ref) => {
  const { open, setOpen } = React.useContext(DropdownMenuContext);

  const handleClick = (e: React.MouseEvent): void => {
    setOpen(!open);
    onClick?.(e as React.MouseEvent<HTMLButtonElement>);
  };

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(
      children as React.ReactElement<{ onClick?: (e: React.MouseEvent) => void }>,
      { onClick: handleClick }
    );
  }

  return (
    <button ref={ref} onClick={handleClick} {...props}>
      {children}
    </button>
  );
});
DropdownMenuTrigger.displayName = 'DropdownMenuTrigger';

const DropdownMenuContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    sideOffset?: number;
    align?: 'start' | 'center' | 'end';
  }
>(({ className, sideOffset = 4, align = 'end', children }, _ref) => {
  const { open, setOpen } = React.useContext(DropdownMenuContext);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent): void => {
      if (contentRef.current && !contentRef.current.contains(e.target as Node)) {
        const parent = contentRef.current.parentElement;
        if (parent && !parent.contains(e.target as Node)) {
          setOpen(false);
        }
      }
    };
    const handleEscape = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, setOpen]);

  // Keep the menu on screen: flip above the trigger when there is no room
  // below it, and nudge it sideways if it would cross the window's edge.
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!open || !el) return;
    const box = el.getBoundingClientRect();
    const trigger = el.parentElement!.getBoundingClientRect();
    const gap = 8;
    if (box.bottom > window.innerHeight - gap && trigger.top - box.height > gap) {
      el.style.top = 'auto';
      el.style.bottom = '100%';
      el.style.marginTop = '0';
      el.style.marginBottom = `${sideOffset}px`;
    }
    const shift =
      box.left < gap
        ? gap - box.left
        : box.right > window.innerWidth - gap
          ? window.innerWidth - gap - box.right
          : 0;
    if (shift) el.style.translate = `${shift}px 0`;
  }, [open, sideOffset]);

  if (!open) return null;

  return (
    <div
      ref={contentRef}
      className={cn(
        'min-w-[8rem] text-ink',
        className,
        'absolute z-50 max-h-[min(520px,80vh)] max-w-[calc(100vw-16px)] overflow-y-auto rounded-[15px] border-none bg-pop p-1.5 shadow-pop animate-in fade-in-0 slide-in-from-top-1 duration-100',
        align === 'end' ? 'right-0' : align === 'start' ? 'left-0' : 'left-1/2 -translate-x-1/2'
      )}
      style={{ marginTop: sideOffset }}
    >
      {children}
    </div>
  );
});
DropdownMenuContent.displayName = 'DropdownMenuContent';

const ITEM =
  'flex min-h-[38px] w-full cursor-pointer select-none items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left text-[14px] transition-colors hover:bg-well focus-visible:bg-well';

const DropdownMenuItem = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { inset?: boolean; asChild?: boolean }
>(({ className, inset, asChild, children, onClick, ...props }, ref) => {
  const { setOpen } = React.useContext(DropdownMenuContext);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    onClick?.(e);
    setOpen(false);
  };

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(
      children as React.ReactElement<{
        className?: string;
        onClick?: (e: React.MouseEvent) => void;
      }>,
      {
        className: cn(
          ITEM,
          inset && 'pl-8',
          className,
          (children as React.ReactElement<{ className?: string }>).props.className
        ),
        onClick: (e: React.MouseEvent) => {
          (
            children as React.ReactElement<{ onClick?: (e: React.MouseEvent) => void }>
          ).props.onClick?.(e);
          setOpen(false);
        },
      }
    );
  }

  return (
    <div
      ref={ref}
      role="menuitem"
      tabIndex={0}
      onKeyDown={e => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
      className={cn(ITEM, inset && 'pl-8', className)}
      onClick={handleClick}
      {...props}
    >
      {children}
    </div>
  );
});
DropdownMenuItem.displayName = 'DropdownMenuItem';

const DropdownMenuLabel = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { inset?: boolean }
>(({ className, inset, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'px-2.5 pb-1 pt-2 text-[12.5px] font-semibold text-faint',
      inset && 'pl-8',
      className
    )}
    {...props}
  />
));
DropdownMenuLabel.displayName = 'DropdownMenuLabel';

const DropdownMenuSeparator = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('mx-1 my-1.5 h-px bg-line', className)} {...props} />
));
DropdownMenuSeparator.displayName = 'DropdownMenuSeparator';

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
};
