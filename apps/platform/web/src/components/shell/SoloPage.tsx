import type { ReactElement, ReactNode } from 'react';
import { Logo } from './Sidebar';

const RAILS = [0, 1, 2, 3, 4, 5, 6].map(i => {
  const r = 8 + i * 6.4;
  return `M${100 - r} -6V16a${r} ${r} 0 0 0 ${r} ${r}H112`;
});

/** A page with no navigation around it: sign in, claim and invitations. */
export function SoloPage({ children }: { children: ReactNode }): ReactElement {
  return (
    <main className="flex min-h-dvh flex-col overflow-hidden lg:grid lg:grid-cols-2">
      <div className="mx-auto w-full max-w-[400px] px-5 pb-10 pt-[min(12vh,96px)] lg:my-auto lg:py-12">
        <div className="mb-8 flex items-center gap-[9px] text-[18px] font-bold tracking-[-0.03em]">
          <Logo />
          Traks
        </div>
        {children}
      </div>
      {/* Decoration. Beside the form the rails come down from the top edge;
          under it they are flipped, so they rise from the bottom one. */}
      <div aria-hidden className="relative min-h-[180px] flex-1 max-lg:-scale-y-100">
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="50 0 50 66"
          preserveAspectRatio="xMaxYMin meet"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
        >
          {RAILS.map((d, i) => (
            <g key={d}>
              <path d={d} className="stroke-wash" />
              <path
                d={d}
                className={i === 3 ? 'solo-train stroke-ink' : 'solo-train stroke-pri'}
                style={{ animationDelay: `${-((i * 2.7) % 7)}s` }}
              />
            </g>
          ))}
        </svg>
      </div>
    </main>
  );
}
