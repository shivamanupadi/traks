import { useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { vars } from './bits';
import { COST_DEFAULT, COST_STEPS, traksCost } from './costModel';

const short = (n: number): string => (n >= 1e6 ? `${n / 1e6}M` : `${n / 1e3}k`);
const usd = (n: number): string => {
  const cents = Math.round(n * 100) / 100;
  return `$${cents % 1 ? cents.toFixed(2) : cents}`;
};
/** Steps are in events; people think in pageviews, about two events each. */
const views = (events: number): string => short(events / 2);
const TOTALS = COST_STEPS.map(e => traksCost(e).total);
const HIGHEST = TOTALS[TOTALS.length - 1];

export function Cost(): ReactElement {
  const [step, setStep] = useState(COST_DEFAULT);
  const bars = useRef<HTMLDivElement>(null);
  const events = COST_STEPS[step];
  const { total, lines } = traksCost(events);
  const paid = lines.filter(l => l.amount >= 0.005);
  const free = lines.filter(l => l.amount < 0.005);
  const most = Math.max(...paid.map(l => l.amount));

  const onKey = (e: KeyboardEvent): void => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = (step + by + COST_STEPS.length) % COST_STEPS.length;
    setStep(next);
    (bars.current?.children[next] as HTMLElement | undefined)?.focus({ preventScroll: true });
  };

  return (
    <>
      <div
        ref={bars}
        className="cost"
        role="radiogroup"
        aria-label="Pageviews a month"
        onKeyDown={onKey}
      >
        {COST_STEPS.map((e, i) => (
          <button
            key={e}
            role="radio"
            aria-checked={i === step}
            tabIndex={i === step ? 0 : -1}
            aria-label={`${views(e)} pageviews, ${usd(TOTALS[i])} a month`}
            style={vars({ '--y': ((TOTALS[i] / HIGHEST) * 88).toFixed(2) })}
            onClick={() => setStep(i)}
          >
            <span className="num">${Math.round(TOTALS[i])}</span>
            <i />
          </button>
        ))}
      </div>
      <div className="cx num" aria-hidden="true">
        {COST_STEPS.map((e, i) => (
          <span key={e} className={i === step ? 'on' : undefined}>
            {views(e)}
          </span>
        ))}
      </div>
      <div className="bill">
        <div>
          <p className="tot num" aria-live="polite">
            {usd(total)}
            <small> a month</small>
          </p>
          <p className="soft under">
            For {views(events)} pageviews, which is about {short(events)} events. Paid to
            Cloudflare. Traks itself is free.
          </p>
          <p className="soft sm under">
            An estimate from Cloudflare list prices checked on 4 September 2026, with six months of
            history kept. Your bill also moves with how often dashboards are open.
          </p>
        </div>
        <div>
          <div className="lines" style={vars({ '--c': 1, '--m': 1 })}>
            <div className="lh">
              <span>What you pay for</span>
              <span>A month</span>
            </div>
            {paid.map(l => (
              <div
                key={l.label}
                className="ln"
                title={l.detail}
                style={vars({ '--w': ((l.amount / most) * 100).toFixed(1) })}
              >
                <span className="nm">
                  <span className="trunc">{l.label}</span>
                </span>
                <span className="n">{usd(l.amount)}</span>
              </div>
            ))}
          </div>
          {free.length > 0 && (
            <details>
              <summary>
                <ChevronRight className="i" />
                {free.length} more, inside the free allowance
              </summary>
              <ul className="facts bare">
                {free.map(l => (
                  <li key={l.label}>
                    <div>
                      <b>{l.label}</b>
                      <p>{l.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
