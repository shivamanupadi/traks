import {
  useEffect,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  ArrowLeft,
  Bot,
  Calendar,
  ChartColumn,
  ChevronDown,
  Compass,
  FileText,
  Funnel,
  Radio,
  Target,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Menu } from '@/ui/Menu';
import { Mark, Meter, vars } from './bits';
import {
  AGENT_TOOLS,
  BOTS,
  CITIES,
  DATA,
  DIM_LABEL,
  FUNNEL,
  GOALS,
  PERIODS,
  campaigns,
  change,
  flowOf,
  fmt,
  inWords,
  onMap,
  pageName,
  pct,
  rndOf,
  rows,
  series,
  spanLabel,
  time,
  totals,
  type BotKind,
  type Dim,
  type Period,
  type Point,
  type Row,
  type View,
} from './sample';

type Screen = 'overview' | 'live' | 'pages' | 'sources' | 'goals' | 'funnels' | 'bots';
type Metric = 'visitors' | 'visits' | 'pageviews';

const SCREENS: [Screen, string, LucideIcon][] = [
  ['overview', 'Overview', ChartColumn],
  ['live', 'Live now', Radio],
  ['pages', 'Pages', FileText],
  ['sources', 'Sources', Compass],
  ['goals', 'Goals', Target],
  ['funnels', 'Funnels', Funnel],
  ['bots', 'Bots & agents', Bot],
];
const PER_VISITOR: Record<Metric, number> = { visitors: 1, visits: 1.23, pageviews: 2.71 };

/* ── pieces ──────────────────────────────────────────────────── */

function Segments<T extends string>({
  options,
  value,
  onChange,
}: {
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
}): ReactElement {
  return (
    <div className="seg" role="group">
      {options.map(([k, label]) => (
        <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Card({
  title,
  aside,
  children,
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <section className="card">
      {title && (
        <div className="ch">
          <h2>{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

interface Line {
  name: string;
  weight: number;
  cells: string[];
  mark?: ReactNode;
}

function Lines({
  lines,
  label,
  columns = ['Visitors', 'Share'],
  onPick,
  hint,
  onPhone = 2,
}: {
  lines: Line[];
  label: string;
  columns?: string[];
  onPick?: (name: string) => void;
  hint?: string;
  /** Columns that stay visible on a narrow dashboard. */
  onPhone?: number;
}): ReactElement {
  if (!lines.length) return <p className="soft">No visits match these filters.</p>;
  const max = Math.max(...lines.map(l => l.weight)) || 1;
  const hide = (i: number): string => (i >= onPhone ? ' x' : '');
  return (
    <div className="lines" style={vars({ '--c': columns.length, '--m': onPhone })}>
      <div className="lh">
        <span>{label}</span>
        {columns.map((c, i) => (
          <span key={i} className={hide(i)}>
            {c}
          </span>
        ))}
      </div>
      {lines.map(l => {
        const style = vars({ '--w': ((l.weight / max) * 100).toFixed(1) });
        const inner = (
          <>
            <span className="nm">
              {l.mark}
              <span className="trunc">{l.name}</span>
            </span>
            {l.cells.map((c, i) => (
              <span key={i} className={`n${hide(i)}`}>
                {c}
              </span>
            ))}
          </>
        );
        return onPick ? (
          <button
            key={l.name}
            className="ln"
            style={style}
            title={`${hint ?? 'Show only'} ${l.name}`}
            onClick={() => onPick(l.name)}
          >
            {inner}
          </button>
        ) : (
          <div key={l.name} className="ln" style={style}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

const niceMax = (m: number): number => {
  const e = 10 ** Math.floor(Math.log10(m || 1));
  return ([1, 1.5, 2, 3, 4, 5, 7.5].find(s => m / e <= s) ?? 10) * e;
};

function Chart({
  points,
  before,
  noun,
}: {
  points: Point[];
  before: Point[];
  noun: string;
}): ReactElement {
  const [at, setAt] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...points.map(p => p.value), ...before.map(p => p.value)));
  const every = Math.max(1, Math.ceil(points.length / (innerWidth < 720 ? 4 : 9)));
  const last = points.length - 1;

  const point = (e: PointerEvent<HTMLDivElement>): void => {
    const plot = e.currentTarget.firstElementChild!.getBoundingClientRect();
    const i = Math.floor(((e.clientX - plot.left) / plot.width) * points.length);
    setAt(Math.max(0, Math.min(last, i)));
  };
  const key = (e: KeyboardEvent): void => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setAt(i => Math.max(0, Math.min(last, (i ?? points.length) + step)));
  };
  const shown = at === null ? null : points[Math.min(at, last)];

  return (
    <div
      className="chart"
      tabIndex={0}
      role="img"
      aria-label={`${noun} from ${points[0].label} to ${points[last].label}${
        shown ? `. ${shown.label}: ${fmt(shown.value)}` : ''
      }`}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={key}
    >
      <div className="plot" style={vars({ '--h': '190px' })}>
        {[0, 0.5, 1].map(t => (
          <div key={t} className="gl0" style={{ bottom: `${t * 100}%` }}>
            <span>{fmt(max * t)}</span>
          </div>
        ))}
        {points.map((p, i) => (
          <div
            key={i}
            className={`bar${i ? '' : ' z0'}${i === at ? ' on' : ''}`}
            style={vars({
              '--y': ((p.value / max) * 100).toFixed(1),
              '--z': (((before[i]?.value ?? 0) / max) * 100).toFixed(1),
            })}
          >
            <i className={i === last ? 'h' : undefined} />
            {before[i] && <u />}
            {i % every === 0 && <em>{p.label}</em>}
          </div>
        ))}
        {shown && at !== null && (
          <div
            className="tip"
            style={
              at > last / 2
                ? { right: `calc(${((points.length - at - 0.5) / points.length) * 100}% + 14px)` }
                : { left: `calc(${((at + 0.5) / points.length) * 100}% + 14px)` }
            }
          >
            {shown.label}
            <br />
            <b>{fmt(shown.value)}</b> {noun}
            {before[at] && (
              <>
                <br />
                {fmt(before[at].value)} before
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Delta({
  now,
  before,
  lowIsGood,
}: {
  now: number;
  before: number;
  lowIsGood?: boolean;
}): ReactElement {
  const c = change(now, before);
  const good = lowIsGood ? c < 0 : c >= 0;
  return (
    <small className={`${good ? 'up' : 'dn'} num`}>
      {c >= 0 ? '↑' : '↓'} {Math.abs(c).toFixed(Math.abs(c) < 10 ? 1 : 0)}%
    </small>
  );
}

/* ── the dashboard ───────────────────────────────────────────── */

/** A visitor count that drifts, like a real one. */
function useLive(): number {
  const [live, setLive] = useState(31);
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.hidden) return;
      setLive(n => Math.max(22, Math.min(41, n + Math.round(Math.random() * 4 - 2))));
    }, 2500);
    return () => window.clearInterval(t);
  }, []);
  return live;
}

/** The sample dashboard in the hero. Everything in it works, on made-up data. */
export function Dashboard(): ReactElement {
  const [screen, setScreen] = useState<Screen>('overview');
  const [view, setView] = useState<View>({ period: '30d', filters: {} });
  const [metric, setMetric] = useState<Metric>('visitors');
  const [flow, setFlow] = useState(['/pricing']);
  const live = useLive();

  const filter = (dim: Dim, name: string): void =>
    setView(v => {
      const filters = { ...v.filters };
      if (filters[dim] === name) delete filters[dim];
      else filters[dim] = name;
      return { ...v, filters };
    });
  const badge: Partial<Record<Screen, ReactNode>> = {
    live,
    goals: GOALS.length,
    funnels: 1,
  };

  const head = (over: string, title: ReactNode): ReactElement => (
    <>
      <div className="dhd">
        <div>
          <p>{over}</p>
          <h2>{title}</h2>
        </div>
        {screen !== 'live' && (
          <Menu
            className="btn"
            value={view.period}
            groups={[
              { items: Object.entries(PERIODS).map(([value, label]) => ({ value, label })) },
            ]}
            onSelect={p => setView(v => ({ ...v, period: p as Period }))}
          >
            <Calendar className="i" />
            {PERIODS[view.period]}
            <ChevronDown className="i" />
          </Menu>
        )}
      </div>
      {screen !== 'live' && Object.keys(view.filters).length > 0 && (
        <div className="chips">
          {(Object.entries(view.filters) as [Dim, string][]).map(([dim, name]) => (
            <span key={dim} className="chip">
              <span>
                {DIM_LABEL[dim]} is <b>{name}</b>
              </span>
              <button
                aria-label={`Remove the ${DIM_LABEL[dim]} filter`}
                onClick={() => filter(dim, name)}
              >
                <X className="i" />
              </button>
            </span>
          ))}
        </div>
      )}
    </>
  );
  const props: ScreenProps = { view, filter, head };

  return (
    <div className="dash">
      <div className="in0">
        <nav className="side" aria-label="Sample dashboard">
          <div className="st">
            <span className="fav">F</span>
            <span>
              <b>Fernway</b>
              <small>fernway.app</small>
            </span>
          </div>
          {SCREENS.map(([k, label, Icon]) => (
            <button
              key={k}
              className="nv"
              aria-current={k === screen ? 'page' : undefined}
              onClick={() => {
                setScreen(k);
                setFlow(['/pricing']);
              }}
            >
              <span className="ic">
                <Icon className="i" />
              </span>
              {label}
              <span className="v num">{badge[k]}</span>
            </button>
          ))}
        </nav>
        <div className="dm">
          {screen === 'overview' && <Overview {...props} metric={metric} setMetric={setMetric} />}
          {screen === 'live' && <Live head={head} live={live} />}
          {screen === 'pages' && <Pages {...props} flow={flow} setFlow={setFlow} />}
          {screen === 'sources' && <Sources {...props} />}
          {screen === 'goals' && <Goals {...props} />}
          {screen === 'funnels' && <FunnelScreen {...props} />}
          {screen === 'bots' && <Bots {...props} />}
        </div>
      </div>
    </div>
  );
}

interface ScreenProps {
  view: View;
  filter: (dim: Dim, name: string) => void;
  head: (over: string, title: ReactNode) => ReactElement;
}

function DimLines({
  view,
  dim,
  count,
  filter,
}: {
  view: View;
  dim: Dim;
  count: number;
  filter: ScreenProps['filter'];
}): ReactElement {
  const all = totals(view).visitors;
  return (
    <Lines
      label={DIM_LABEL[dim]}
      onPick={dim === 'ai' ? undefined : name => filter(dim, name)}
      lines={rows(view, dim)
        .slice(0, count)
        .map(([name, n, flag]) => ({
          name,
          weight: n,
          mark: <Mark name={name} flag={flag} />,
          cells: [fmt(n), pct((n / all) * 100)],
        }))}
    />
  );
}

function DimCard({
  title,
  tabs,
  count,
  ...rest
}: {
  title: string;
  tabs: [Dim, string][];
  count: number;
  view: View;
  filter: ScreenProps['filter'];
}): ReactElement {
  const [dim, setDim] = useState(tabs[0][0]);
  return (
    <Card title={title} aside={<Segments options={tabs} value={dim} onChange={setDim} />}>
      <DimLines dim={dim} count={count} {...rest} />
    </Card>
  );
}

function Overview({
  view,
  filter,
  head,
  metric,
  setMetric,
}: ScreenProps & { metric: Metric; setMetric: (m: Metric) => void }): ReactElement {
  const now = totals(view);
  const before = totals(view, 1);
  const from = Object.values(view.filters).join(', ');
  const scale = (list: Point[]): Point[] =>
    list.map(p => ({ ...p, value: p.value * PER_VISITOR[metric] }));
  const counts: [Metric, string][] = [
    ['visitors', 'Visitors'],
    ['visits', 'Visits'],
    ['pageviews', 'Pageviews'],
  ];
  const name = counts.find(c => c[0] === metric)![1];
  return (
    <>
      {head(
        `fernway.app, ${spanLabel(view.period)}`,
        `${fmt(now.visitors)} visitors${from && ` from ${from}`}, ${inWords(
          change(now.visitors, before.visitors)
        )}`
      )}
      <Card>
        <div className="mets">
          {counts.map(([k, label]) => (
            <button
              key={k}
              className="met"
              aria-pressed={k === metric}
              onClick={() => setMetric(k)}
            >
              <span>{label}</span>
              <b className="num">{fmt(now[k])}</b>
              <Delta now={now[k]} before={before[k]} />
            </button>
          ))}
          <div className="met">
            <span>Views per visit</span>
            <b className="num">{now.perVisit.toFixed(2)}</b>
            <Delta now={now.perVisit} before={before.perVisit} />
          </div>
          <div className="met">
            <span>Bounce rate</span>
            <b className="num">{pct(now.bounce)}</b>
            <Delta now={now.bounce} before={before.bounce} lowIsGood />
          </div>
          <div className="met">
            <span>Time on site</span>
            <b className="num">{time(now.seconds)}</b>
            <Delta now={now.seconds} before={before.seconds} />
          </div>
        </div>
        <div className="leg">
          <span>
            <i />
            {name}
          </span>
          <span>
            <i className="t" />
            Period before
          </span>
          <span>
            <i className="h" />
            {view.period === 'today' ? 'This hour' : view.period === '1y' ? 'This month' : 'Today'},
            so far
          </span>
        </div>
        <Chart
          points={scale(series(view))}
          before={scale(series(view, 1))}
          noun={name.toLowerCase()}
        />
      </Card>
      <div className="g2">
        <DimCard
          title="Pages"
          tabs={[
            ['page', 'Top'],
            ['entry_page', 'Entry'],
            ['exit_page', 'Exit'],
          ]}
          count={5}
          view={view}
          filter={filter}
        />
        <DimCard
          title="Sources"
          tabs={[
            ['referrer', 'Sites'],
            ['utm_campaign', 'Campaign'],
            ['ai', 'AI'],
          ]}
          count={5}
          view={view}
          filter={filter}
        />
      </div>
    </>
  );
}

function Live({ head, live }: { head: ScreenProps['head']; live: number }): ReactElement {
  const list = (dim: Dim): ReactElement => (
    <Lines
      label={DIM_LABEL[dim]}
      columns={['Now']}
      onPhone={1}
      lines={DATA[dim].slice(0, 5).map(([name, share, flag]) => {
        const n = Math.max(1, Math.round(live * share));
        return { name, weight: n, mark: <Mark name={name} flag={flag} />, cells: [String(n)] };
      })}
    />
  );
  return (
    <>
      {head('Last 5 minutes', `${live} people are here now`)}
      <div className="card">
        <div className="map">
          <div className="land" />
          <svg viewBox="0 0 1000 389" role="img" aria-label="Map of current visitors">
            {CITIES.map(([name, lat, lon, size]) => {
              const [x, y] = onMap(lat, lon);
              return (
                <g key={name}>
                  <circle className="hal" cx={x * 10} cy={y * 3.89} r={8 + size * 4} />
                  <circle className="dot" cx={x * 10} cy={y * 3.89} r={6} />
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="g2">
        <Card title="Pages">{list('page')}</Card>
        <Card title="Countries">{list('country')}</Card>
      </div>
    </>
  );
}

function Pages({
  view,
  filter,
  head,
  flow,
  setFlow,
}: ScreenProps & { flow: string[]; setFlow: (f: string[]) => void }): ReactElement {
  const here = flow[flow.length - 1];
  const { from, to, left } = flowOf(here);
  const share = DATA.page.find(p => p[0] === here)?.[1] ?? 0.05;
  const column = (title: string, list: Row[], onPick?: (n: string) => void): ReactElement => (
    <div>
      <h3>{title}</h3>
      <Lines
        label=" "
        columns={[' ']}
        onPhone={1}
        hint="Follow"
        onPick={onPick}
        lines={list.map(([name, w]) => ({
          name,
          weight: w,
          mark: <Mark name={name} />,
          cells: [pct(w * 100)],
        }))}
      />
    </div>
  );
  return (
    <>
      {head(
        `Pages, ${spanLabel(view.period)}`,
        `${here === '/' ? 'The home page' : here} leads to ${to[0][0] === '/' ? 'the home page' : to[0][0]}`
      )}
      <Card
        title="Page flow"
        aside={
          flow.length > 1 ? (
            <button className="btn" onClick={() => setFlow(flow.slice(0, -1))}>
              <ArrowLeft className="i" />
              Back
            </button>
          ) : (
            <span className="soft">Choose a next page to follow it</span>
          )
        }
      >
        <div className="flow">
          {column('Came from', from)}
          <div className="mid">
            <span>{pageName(here)}</span>
            <b className="num">{fmt(totals(view).visitors * share)}</b>
            <span className="soft">{pct(left * 100)} left here</span>
          </div>
          {column('Went to', to, page => setFlow([...flow, page]))}
        </div>
      </Card>
      <div className="g2 one">
        <Card title="All pages">
          <Lines
            label="Page"
            columns={['Visitors', 'Views', 'Bounce', 'Time']}
            onPick={name => filter('page', name)}
            lines={rows(view, 'page')
              .slice(0, 6)
              .map(([name, n]) => {
                const h = rndOf(name);
                return {
                  name,
                  weight: n,
                  cells: [fmt(n), fmt(n * (1.2 + h * 0.6)), pct(28 + h * 34), time(40 + h * 190)],
                };
              })}
          />
        </Card>
      </div>
    </>
  );
}

function Sources({ view, filter, head }: ScreenProps): ReactElement {
  return (
    <>
      {head(`Sources, ${spanLabel(view.period)}`, 'Google sends the most people')}
      <div className="g2">
        <Card title="Sites">
          <DimLines view={view} dim="referrer" count={7} filter={filter} />
        </Card>
        <Card title="AI assistants">
          <DimLines view={view} dim="ai" count={7} filter={filter} />
        </Card>
      </div>
      <div className="g2 one">
        <DimCard
          title="Tagged links"
          tabs={[
            ['utm_source', 'Source'],
            ['utm_medium', 'Medium'],
            ['utm_campaign', 'Campaign'],
          ]}
          count={5}
          view={view}
          filter={filter}
        />
      </div>
    </>
  );
}

function Goals({ view, head }: ScreenProps): ReactElement {
  const all = totals(view).visitors;
  return (
    <>
      {head(`Goals, ${spanLabel(view.period)}`, '6.2% of visitors signed up')}
      <div className="g2">
        {GOALS.map(g => (
          <Card key={g.name}>
            <h3>{g.name}</h3>
            <span className="soft">{g.target}</span>
            <div className="row big base">
              <b className="num grow">{pct(g.rate * 100)}</b>
              <span className="soft num">{fmt(all * g.rate)} people</span>
            </div>
            <Meter share={g.rate} />
          </Card>
        ))}
      </div>
      <div className="g2 one">
        <Card title="Signups by campaign">
          <Lines
            label="UTM campaign"
            columns={['Rate', 'Signups', 'Visits']}
            lines={campaigns(view).map(([name, rate, signups, visits]) => ({
              name,
              weight: rate,
              cells: [pct(rate * 100), fmt(signups), fmt(visits)],
            }))}
          />
        </Card>
      </div>
    </>
  );
}

function FunnelScreen({ view, head }: ScreenProps): ReactElement {
  const { steps, rates, name } = FUNNEL;
  const sessions = totals(view).visitors * 0.31 * 1.23;
  return (
    <>
      {head(`Funnel: ${name}`, `${pct(rates[4] * 100)} make it all the way`)}
      <Card>
        <div className="steps" tabIndex={0} role="group" aria-label="Funnel steps">
          {steps.map((s, i) => (
            <div key={s} className="stp">
              <h3 className="trunc">{pageName(s)}</h3>
              <div className="col">
                <i style={vars({ '--w': rates[i] * 100 })} />
              </div>
              <b className="num">{fmt(sessions * rates[i])}</b>
              <div className={i === 4 ? 'dn' : 'soft'}>
                {i ? `${pct((1 - rates[i] / rates[i - 1]) * 100)} left` : 'Sessions'}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div className="g2 one">
        <Card>
          <h3>Biggest drop</h3>
          <p className="soft">
            Between signup and purchase, {fmt(sessions * (rates[3] - rates[4]))} sessions ended.
          </p>
        </Card>
      </div>
    </>
  );
}

const BOT_KINDS: [BotKind | 'all', string][] = [
  ['all', 'All'],
  ['search', 'Search'],
  ['ai', 'AI'],
  ['social', 'Social'],
  ['other', 'Other'],
];

function Bots({ view, head }: ScreenProps): ReactElement {
  const [kind, setKind] = useState<BotKind | 'all'>('all');
  const all = totals(view).visitors;
  return (
    <>
      {head(`Bots & agents, ${spanLabel(view.period)}`, 'Counted here, never as visitors')}
      <Card
        title="Who crawled"
        aside={<Segments options={BOT_KINDS} value={kind} onChange={setKind} />}
      >
        <Lines
          label="Bot"
          columns={['Requests', 'Kind']}
          lines={BOTS.filter(b => kind === 'all' || b[1] === kind)
            .slice(0, 8)
            .map(([name, k, share]) => ({
              name,
              weight: share,
              cells: [fmt(all * 0.3 * share), BOT_KINDS.find(b => b[0] === k)![1]],
            }))}
        />
      </Card>
      <div className="g2 one">
        <Card title="Tools agents used on your site" aside={<span className="soft">WebMCP</span>}>
          <Lines
            label="Tool"
            columns={['Calls', 'Worked']}
            lines={AGENT_TOOLS.map(([name, share]) => ({
              name,
              weight: share,
              cells: [fmt(all * share), pct(94 + rndOf(name) * 5)],
            }))}
          />
        </Card>
      </div>
    </>
  );
}
