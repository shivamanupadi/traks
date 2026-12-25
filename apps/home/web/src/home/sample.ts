/**
 * Sample numbers for the landing page: the dashboard in the hero and every
 * animated scene read from here, so they agree with each other. Nothing here is
 * real traffic. Values are deterministic per day, so the page looks the same on
 * every load of that day.
 */

export type Period = 'today' | '7d' | '30d' | '90d' | '1y';
export type Dim =
  | 'page'
  | 'entry_page'
  | 'exit_page'
  | 'referrer'
  | 'utm_source'
  | 'utm_medium'
  | 'utm_campaign'
  | 'ai'
  | 'country';
/** [name, share of visitors, flag code] */
export type Row = [name: string, share: number, flag?: string];
export interface View {
  period: Period;
  filters: Partial<Record<Dim, string>>;
}

export const PERIODS: Record<Period, string> = {
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  '1y': 'Last 12 months',
};
const LENGTH: Record<Period, number> = { today: 1, '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
export const LAST_30: View = { period: '30d', filters: {} };

export const DIM_LABEL: Record<Dim, string> = {
  page: 'Page',
  entry_page: 'Entry page',
  exit_page: 'Exit page',
  referrer: 'Source',
  utm_source: 'UTM source',
  utm_medium: 'UTM medium',
  utm_campaign: 'UTM campaign',
  ai: 'AI assistant',
  country: 'Country',
};

export const DATA: Record<Dim, Row[]> = {
  page: [
    ['/', 0.31],
    ['/pricing', 0.17],
    ['/features/booking', 0.12],
    ['/blog/no-show-policy', 0.11],
    ['/docs/getting-started', 0.09],
    ['/integrations', 0.07],
    ['/signup', 0.065],
    ['/changelog', 0.04],
  ],
  entry_page: [
    ['/', 0.42],
    ['/blog/no-show-policy', 0.21],
    ['/pricing', 0.12],
    ['/features/booking', 0.1],
    ['/docs/getting-started', 0.08],
    ['/integrations', 0.04],
  ],
  exit_page: [
    ['/pricing', 0.26],
    ['/', 0.22],
    ['/signup', 0.18],
    ['/blog/no-show-policy', 0.15],
    ['/docs/getting-started', 0.1],
    ['/changelog', 0.05],
  ],
  referrer: [
    ['Direct / None', 0.33],
    ['google.com', 0.27],
    ['chatgpt.com', 0.09],
    ['news.ycombinator.com', 0.08],
    ['reddit.com', 0.05],
    ['github.com', 0.045],
    ['duckduckgo.com', 0.035],
    ['x.com', 0.03],
  ],
  utm_source: [
    ['newsletter', 0.082],
    ['google', 0.064],
    ['producthunt', 0.031],
    ['partner-hub', 0.022],
    ['reddit', 0.012],
  ],
  utm_medium: [
    ['email', 0.085],
    ['cpc', 0.061],
    ['referral', 0.047],
    ['social', 0.02],
  ],
  utm_campaign: [
    ['autumn-launch', 0.071],
    ['weekly-digest', 0.052],
    ['brand-search', 0.036],
    ['switch-from-calendly', 0.028],
  ],
  ai: [
    ['ChatGPT', 0.09],
    ['Perplexity', 0.027],
    ['Claude', 0.021],
    ['Gemini', 0.012],
    ['Copilot', 0.006],
  ],
  country: [
    ['United States', 0.34, 'us'],
    ['India', 0.14, 'in'],
    ['United Kingdom', 0.1, 'gb'],
    ['Germany', 0.08, 'de'],
    ['Canada', 0.06, 'ca'],
    ['France', 0.05, 'fr'],
    ['Netherlands', 0.04, 'nl'],
    ['Australia', 0.035, 'au'],
  ],
};

/** What visitors from chatgpt.com look like, for the filter everyone tries. */
export const FROM_CHATGPT: Partial<Record<Dim, Row[]>> = {
  page: [
    ['/docs/getting-started', 0.31],
    ['/pricing', 0.22],
    ['/', 0.18],
    ['/features/booking', 0.12],
    ['/blog/no-show-policy', 0.08],
  ],
  country: [
    ['India', 0.29, 'in'],
    ['United States', 0.27, 'us'],
    ['Germany', 0.11, 'de'],
    ['United Kingdom', 0.09, 'gb'],
    ['Canada', 0.05, 'ca'],
  ],
};

export type BotKind = 'search' | 'ai' | 'social' | 'other';
export const BOTS: [name: string, kind: BotKind, share: number][] = [
  ['Googlebot', 'search', 0.18],
  ['GPTBot', 'ai', 0.14],
  ['ClaudeBot', 'ai', 0.09],
  ['Datacenter (AWS)', 'other', 0.08],
  ['Bingbot', 'search', 0.06],
  ['PerplexityBot', 'ai', 0.05],
  ['Slackbot', 'social', 0.04],
  ['AhrefsBot', 'other', 0.035],
  ['Twitterbot', 'social', 0.02],
  ['Automated Browser', 'other', 0.018],
];
export const AGENT_TOOLS: [name: string, share: number][] = [
  ['search_docs', 0.011],
  ['check_availability', 0.007],
  ['create_booking', 0.003],
];
export const GOALS = [
  { name: 'Signed up', target: 'signup', rate: 0.062 },
  { name: 'Created a booking', target: 'booking_created', rate: 0.048 },
  { name: 'Viewed pricing', target: '/pricing', rate: 0.17 },
  { name: 'Bought Team', target: 'purchase, plan is team', rate: 0.0068 },
];
export const FUNNEL = {
  name: 'Landing to paid',
  steps: ['/', '/pricing', '/signup', 'signup', 'purchase'],
  rates: [1, 0.46, 0.27, 0.18, 0.046],
};
/** [city, latitude, longitude, size] */
export const CITIES: [string, number, number, number][] = [
  ['New York', 40.7, -74, 5],
  ['San Francisco', 37.8, -122.4, 4],
  ['London', 51.5, -0.1, 4],
  ['Hyderabad', 17.4, 78.5, 3],
  ['Berlin', 52.5, 13.4, 2],
  ['Toronto', 43.7, -79.4, 2],
  ['Paris', 48.9, 2.4, 2],
  ['Sydney', -33.9, 151.2, 1],
  ['São Paulo', -23.5, -46.6, 1],
];
/** Where a city sits on the map, in percent. */
export const onMap = (lat: number, lon: number): [x: number, y: number] => [
  (lon + 180) / 3.6,
  (84 - lat) / 1.4,
];

/* ── numbers ─────────────────────────────────────────────────── */

/** A fixed pseudo-random value in 0..1 for a number or a name. */
export const rnd = (n: number): number => {
  const x = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return x - Math.floor(x);
};
export const rndOf = (s: string): number => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991;
  return rnd(h);
};

const DAY = 864e5;
const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);
const daysAgo = (n: number): Date => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return d;
};
export const today = (): Date => new Date(TODAY);
const agoOf = (d: Date): number => Math.round((TODAY.getTime() - d.getTime()) / DAY);

/** Share of a day's visits per hour. */
const HOURS = [
  0.3, 0.22, 0.18, 0.15, 0.16, 0.22, 0.38, 0.62, 0.9, 1.2, 1.35, 1.4, 1.32, 1.38, 1.45, 1.42, 1.36,
  1.25, 1.12, 1.02, 0.92, 0.78, 0.6, 0.44,
];
const HOURS_SUM = HOURS.reduce((a, b) => a + b, 0);
const HOUR_NOW = Math.max(2, new Date().getHours());
const WEEKDAY = [0.72, 1.08, 1.14, 1.12, 1.06, 0.9, 0.68];

function visitorsOn(ago: number, soFar = true): number {
  let v =
    ((1480 * WEEKDAY[daysAgo(ago).getDay()]) / (1 + Math.max(ago, 0) * 0.0021)) *
    (0.9 + 0.2 * rnd(ago));
  if (ago === 11) v *= 1.62;
  if (ago === 10) v *= 1.24;
  if (ago === 0 && soFar) v *= HOURS.slice(0, HOUR_NOW + 1).reduce((a, b) => a + b) / HOURS_SUM;
  return v;
}
export const visitorsOnDate = (d: Date): number => visitorsOn(agoOf(d), false);

const span = (period: Period, shift = 0): number[] => {
  const n = LENGTH[period];
  return Array.from({ length: n }, (_, i) => n - 1 - i + n * shift);
};
const filterFactor = (v: View): number =>
  Object.entries(v.filters).reduce(
    (f, [dim, name]) => f * (DATA[dim as Dim].find(r => r[0] === name)?.[1] ?? 0.05),
    1
  );

export interface Point {
  label: string;
  value: number;
}

/** Visitors over the period; `shift` 1 is the period before. */
export function series(v: View, shift = 0): Point[] {
  const list = span(v.period, shift);
  const f = filterFactor(v);
  if (v.period === 'today') {
    return HOURS.map((h, i) => ({
      label: (i % 12 || 12) + (i < 12 ? 'am' : 'pm'),
      value:
        ((visitorsOn(list[0], false) * h) / HOURS_SUM) * (0.86 + 0.28 * rnd(i + list[0] * 31)) * f,
    })).slice(0, HOUR_NOW + 1);
  }
  if (list.length <= 92) {
    return list.map(a => ({ label: day(daysAgo(a)), value: visitorsOn(a) * f }));
  }
  const months = new Map<string, Point>();
  for (const a of list) {
    const d = daysAgo(a);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const at = months.get(key) ?? {
      label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      value: 0,
    };
    at.value += visitorsOn(a) * f;
    months.set(key, at);
  }
  return [...months.values()];
}

export interface Totals {
  visitors: number;
  visits: number;
  pageviews: number;
  perVisit: number;
  bounce: number;
  seconds: number;
}
export function totals(v: View, shift = 0): Totals {
  const visitors = series(v, shift).reduce((s, p) => s + p.value, 0);
  const before = shift ? 1 : 0;
  return {
    visitors,
    visits: visitors * (1.23 - before * 0.02),
    pageviews: visitors * (2.71 - before * 0.09),
    perVisit: (2.71 - before * 0.09) / (1.23 - before * 0.02),
    bounce: 41.8 + before * 1.9,
    seconds: 168 - before * 11,
  };
}

/** Rows of one panel as visitor counts. */
export function rows(v: View, dim: Dim): Row[] {
  const only = v.filters[dim];
  const all = totals(v).visitors;
  const source = (v.filters.referrer === 'chatgpt.com' && !only && FROM_CHATGPT[dim]) || DATA[dim];
  return source.filter(r => !only || r[0] === only).map(r => [r[0], only ? all : all * r[1], r[2]]);
}

/** Pages before and after one page. */
export function flowOf(page: string): { from: Row[]; to: Row[]; left: number } {
  const next = DATA.page
    .filter(p => p[0] !== page)
    .map((p): Row => [p[0], p[1] * (0.4 + rndOf(p[0] + page))])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const sum = next.reduce((a, b) => a + b[1], 0) / (0.55 + rndOf(page) * 0.15);
  const to = next.map((r): Row => [r[0], r[1] / sum]);
  return {
    from: [
      ['google.com', 0.31],
      [page === '/' ? '/pricing' : '/', 0.24],
      ['Direct / None', 0.17],
      ['chatgpt.com', 0.09],
    ],
    to,
    left: 1 - to.reduce((a, b) => a + b[1], 0),
  };
}

/** Signups per campaign, best first: [campaign, rate, signups, visits]. */
export const campaigns = (v: View): [string, number, number, number][] =>
  rows(v, 'utm_campaign')
    .map((r): [string, number, number, number] => {
      const rate = 0.03 + rndOf(r[0]) * 0.09;
      return [r[0], rate, r[1] * rate, r[1] * 1.2];
    })
    .sort((a, b) => b[1] - a[1]);

/* ── formatting ──────────────────────────────────────────────── */

export const fmt = (n: number): string => {
  const r = Math.round(n);
  if (r >= 1e6) return `${(r / 1e6).toFixed(2)}M`;
  return r >= 1e4 ? `${(r / 1e3).toFixed(1)}k` : r.toLocaleString('en-US');
};
export const pct = (n: number): string => `${n.toFixed(1)}%`;
export const time = (s: number): string =>
  `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s`;
export const day = (d: Date): string =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const spanLabel = (period: Period): string => {
  const list = span(period);
  const end = day(daysAgo(list[list.length - 1]));
  return list.length > 1 ? `${day(daysAgo(list[0]))} to ${end}` : end;
};
export const change = (now: number, before: number): number =>
  before ? ((now - before) / before) * 100 : 0;
export const inWords = (c: number): string =>
  Math.abs(c) < 1 ? 'about the same' : `${c > 0 ? 'up' : 'down'} ${Math.abs(c).toFixed(0)}%`;
export const pageName = (p: string): string => (p === '/' ? 'Home page' : p);

/** Visitors in the last 30 days, the number the scenes agree on. Last in the
 *  file: it needs everything above. */
export const VISITORS_30 = totals(LAST_30).visitors;
