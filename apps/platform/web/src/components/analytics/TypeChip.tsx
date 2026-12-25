import type { ReactElement } from 'react';
import { cn } from '@/lib/utils';

/** Small event/page badge shared by the goals and funnels drawers. */
export function TypeChip({
  type,
  className,
}: {
  type: 'event' | 'page';
  className?: string;
}): ReactElement {
  return (
    <span
      className={cn(
        'inline-flex h-[18px] items-center rounded-[10px] px-[7px] text-[12.5px] font-medium',
        type === 'event' ? 'bg-well text-soft' : 'bg-well text-soft',
        className
      )}
    >
      {type}
    </span>
  );
}
