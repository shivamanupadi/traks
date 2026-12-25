import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { CornerDownRight, Globe, MessageCircle } from 'lucide-react';
import { BRANDS } from './brands';
import { rnd } from './sample';

/** Custom properties for the stylesheet, which draws every bar from them. */
export const vars = (values: Record<`--${string}`, string | number>): CSSProperties =>
  values as CSSProperties;

/** The little mark before a source, assistant or country. */
export function Mark({ name, flag }: { name: string; flag?: string }): ReactElement | null {
  if (flag) {
    return (
      <span className="ico flag">
        <img alt="" src={`/flags/${flag}.svg`} width={18} height={13} loading="lazy" />
      </span>
    );
  }
  if (name.startsWith('/')) return null;
  const brand = BRANDS[name] ?? BRANDS[{ google: 'google.com', reddit: 'reddit.com' }[name] ?? ''];
  if (brand) {
    return (
      <span className="ico">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill={brand.color ?? 'currentColor'}>
          <path d={brand.path} />
        </svg>
      </span>
    );
  }
  const Icon =
    name === 'Direct / None'
      ? CornerDownRight
      : /^(ChatGPT|chatgpt\.com|Copilot)$/.test(name)
        ? MessageCircle
        : name.includes('.')
          ? Globe
          : null;
  return Icon && <span className="ico">{<Icon className="i" />}</span>;
}

/** A named row with a bar under it, as the dashboard draws them. */
export function BarRow({
  name,
  value,
  share,
  mark,
  className = '',
}: {
  name: string;
  value: ReactNode;
  /** Bar length, 0..1. */
  share: number;
  mark?: ReactNode;
  className?: string;
}): ReactElement {
  return (
    <div className={`rw ${className}`}>
      <span className="nm">
        {mark}
        <span className="trunc">{name}</span>
      </span>
      <b className="num">{value}</b>
      <i style={vars({ '--w': (share * 100).toFixed(1) })} />
    </div>
  );
}

export function Meter({ share }: { share: number }): ReactElement {
  return (
    <div className="meter">
      <i style={vars({ '--w': share * 100 })} />
    </div>
  );
}

/** A row of plain bars; values are percentages of the height. */
export function Spark({ values }: { values: number[] }): ReactElement {
  return (
    <div className="sp" aria-hidden="true">
      {values.map((y, i) => (
        <i key={i} style={vars({ '--y': y.toFixed(0) })} />
      ))}
    </div>
  );
}

/** The skyline of bars behind the hero and the last call to action. */
export function Skyline({ seed = 1 }: { seed?: number }): ReactElement {
  const n = 58;
  return (
    <div className="sky" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i
          key={i}
          style={vars({
            '--y': (
              26 +
              rnd(i * seed + 5) * 34 +
              Math.sin((i / n) * 9) * 14 +
              (i % 9 === 4 ? 18 : 0)
            ).toFixed(0),
          })}
        />
      ))}
    </div>
  );
}
