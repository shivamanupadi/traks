import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-[7px] whitespace-nowrap rounded-[11px] text-[14px] font-semibold transition-colors active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        default: 'bg-pri text-onp hover:bg-[color-mix(in_srgb,var(--p)_88%,var(--ink))]',
        dark: 'bg-ink text-canvas hover:bg-ink/85',
        destructive: 'bg-dn text-canvas hover:bg-dn/85',
        outline: 'text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:bg-well',
        secondary: 'bg-well text-ink hover:bg-well2',
        ghost: 'text-ink hover:bg-well',
        link: 'text-pt underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-[38px] px-3.5',
        sm: 'h-9 px-3 text-[13px]',
        lg: 'h-11 px-5',
        xl: 'h-[46px] px-6',
        icon: 'h-[38px] w-[38px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, isLoading, children, disabled, ...props }, ref) => {
    if (asChild) {
      return (
        <Slot className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading...</span>
          </>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants };
