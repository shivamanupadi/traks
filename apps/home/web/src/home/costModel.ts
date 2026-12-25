/** The cost model behind the calculator on the landing page. */

/** Events a month, one bar each. A pageview is about two events: the pageview
 *  and its engagement event. */
export const COST_STEPS = [
  10e3, 25e3, 50e3, 100e3, 250e3, 500e3, 1e6, 2e6, 5e6, 10e6, 20e6, 50e6, 100e6,
];
/** 500k events, a quarter of a million pageviews. */
export const COST_DEFAULT = 5;

const gb = (bytes: number): number => bytes / 1024 ** 3;
/** Metered amount above an included allowance. */
const over = (used: number, included: number): number => Math.max(0, used - included);

/**
 * Row writes billed per event by the live-stats Durable Object. Measured on
 * 4 Sep 2026 with `cursor.rowsWritten` (the number Cloudflare bills on, per
 * the SQLite storage docs) against the exact SiteLiveStore schema:
 *   INSERT: 1 events row + 2 index entries = 3
 *   DELETE (50-hour prune): 1 per row      = 1
 * The monthly usage counter is persisted once per 50 events (see
 * COUNTER_PERSIST_EVERY in the collect worker) and rounds to nothing. This is
 * the single largest line item at scale, so it is modelled explicitly rather
 * than folded into the request charge.
 */
const DO_ROWS_PER_EVENT = 4;
/** CPU per ingest event (HMAC, UA parse, bucket keys) - a pessimistic 2 ms. */
const CPU_MS_PER_EVENT = 2;

export interface CostLine {
  label: string;
  detail: string;
  amount: number;
}

/**
 * Cloudflare list prices, verified 4 Sep 2026 against developers.cloudflare.com
 * (Workers, Durable Objects, R2, Pipelines and R2 SQL pricing pages). Billing
 * for Pipelines, R2 SQL and R2 Data Catalog was switched on 3 Aug 2026, so
 * these are live charges, not beta freebies.
 *
 * Volume assumptions, deliberately on the pessimistic side: one ingest request
 * per event plus ~15% more Worker requests for tracker-script fetches and
 * dashboard use, ~800 B per raw event through the pipeline (a full record
 * measures ~580 B of JSON), ~250 B per event once written as compacted
 * Parquet, and six months of accumulated history in R2. Pipelines bills the
 * pass-through `INSERT ... SELECT *` as a SQL transform ($0.04/GB) as well as
 * the sink delivery ($0.06/GB), both on uncompressed bytes, shown as one line.
 */
export function traksCost(events: number): { total: number; lines: CostLine[] } {
  const lines: CostLine[] = [
    { label: 'Workers Paid plan', detail: 'Flat, every month', amount: 5 },
    {
      label: 'Live view writes',
      detail: `${DO_ROWS_PER_EVENT} rows per event, 50M a month included, then $1.00 per million`,
      amount: over(events * DO_ROWS_PER_EVENT, 50e6) / 1e6,
    },
    {
      label: 'Live view requests',
      detail: '1M a month included, then $0.15 per million',
      amount: (over(events, 1e6) / 1e6) * 0.15,
    },
    {
      label: 'Worker requests',
      detail: '10M a month included, then $0.30 per million',
      amount: (over(events * 1.15, 10e6) / 1e6) * 0.3,
    },
    {
      label: 'Worker CPU time',
      detail: '30M ms a month included, then $0.02 per million',
      amount: (over(events * CPU_MS_PER_EVENT, 30e6) / 1e6) * 0.02,
    },
    {
      label: 'Event pipeline',
      detail: '50 GB a month included, then $0.10 per GB',
      amount: over(gb(events * 800), 50) * 0.1,
    },
    {
      label: 'Storage',
      detail: '10 GB included, then $0.015 per GB',
      amount: over(gb(events * 250 * 6), 10) * 0.015,
    },
    {
      label: 'History queries',
      detail: '10 GB a month included, then $0.0025 per GB',
      amount: over(gb(events * 500), 10) * 0.0025,
    },
  ];
  return { total: lines.reduce((sum, l) => sum + l.amount, 0), lines };
}
