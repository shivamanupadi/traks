import * as React from 'react';
import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>): React.ReactElement {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-11 w-full min-w-0 rounded-[11px] bg-canvas px-[13px] text-base text-ink shadow-[inset_0_0_0_1px_var(--well2)] outline-none transition-shadow placeholder:text-faint disabled:pointer-events-none disabled:opacity-50 md:text-[15px]',
        'focus:shadow-[inset_0_0_0_2px_var(--ink)]',
        'aria-invalid:shadow-[inset_0_0_0_2px_var(--dn)]',
        className
      )}
      {...props}
    />
  );
}

export { Input };
