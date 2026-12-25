/** Scenes about living with Traks: sharing, people, search, themes, privacy, account. */
import {
  Calendar,
  ChartColumn,
  Code,
  Database,
  GitMerge,
  Globe,
  Link as LinkIcon,
  Lock,
  Radio,
  Search,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import { BarRow, Spark, vars } from '../bits';
import type { Player } from '../player';
import { DATA, LAST_30, VISITORS_30, fmt, pageName, rnd, series } from '../sample';
import type { SceneSpec } from './Scene';

const DAILY = series(LAST_30).map(p => (p.value / 2700) * 100);

/* ── public dashboard ────────────────────────────────────────── */

const Switch = ({ on = false }: { on?: boolean }): ReactElement => (
  <span className={on ? 'sw on' : 'sw'}>
    <i />
  </span>
);

export const share: SceneSpec = {
  className: 'share',
  label: 'Public dashboard is switched on and the private page turns over to a public link.',
  View: () => (
    <>
      <div className="shp">
        <p>
          <b>Public dashboard</b>
          <Switch on />
        </p>
        <p>
          Traffic<span className="soft">Always</span>
        </p>
        <p>
          Goals
          <Switch on />
        </p>
        <p>
          Funnels
          <Switch />
        </p>
        <p>
          Events
          <Switch />
        </p>
      </div>
      <div className="flip">
        <div className="fin">
          <div className="fk f">
            <Lock className="i" />
            <b>Only your workspace</b>
          </div>
          <div className="fk k">
            <p className="mono">
              <Globe className="i" />
              <span className="trunc">your-domain.com/share/fernway</span>
            </p>
            <b className="num">{fmt(VISITORS_30)}</b>
            <span className="soft">visitors, last 30 days</span>
            <Spark values={DAILY} />
          </div>
        </div>
      </div>
    </>
  ),
  async run(t) {
    const [all, goals] = t.qq('.sw');
    const card = t.q('.fin');
    const flip = (e: Element, on: boolean): void => {
      t.toggle(e, 'on', on);
      t.go(
        e.firstElementChild,
        { transform: on ? ['none', 'translateX(18px)'] : ['translateX(18px)', 'none'] },
        200
      );
    };
    t.go(card, { transform: ['rotateY(180deg)', 'rotateY(360deg)'] }, 500);
    flip(all, false);
    flip(goals, false);
    await t.wait(1300);
    await t.point(all);
    flip(all, true);
    await t.wait(200);
    t.go(card, { transform: ['rotateY(0deg)', 'rotateY(180deg)'] }, 800, {
      easing: 'cubic-bezier(.5,.1,.2,1)',
    });
    t.go(t.qq('.sp i'), { transform: ['scaleY(0)', 'none'] }, 400, { gap: 18, delay: 500 });
    await t.wait(1300);
    await t.point(goals);
    flip(goals, true);
    await t.wait(400);
    t.hidePointer();
  },
};

/* ── workspace ───────────────────────────────────────────────── */

export const team: SceneSpec = {
  className: 'box',
  label: 'Priya opens an invite link and becomes a member of the Fernway workspace.',
  View: () => (
    <>
      <div className="wss">
        <span className="fav">F</span>
        <b>Fernway</b>
        <span className="fav b">P</span>
        <span className="soft trunc">Pebble &amp; Pine</span>
      </div>
      {[
        ['Maya', 'Owner'],
        ['Jonas', 'Member'],
        ['Priya', 'Member'],
      ].map(([name, role]) => (
        <div key={name} className="pp">
          <span className="av">{name[0]}</span>
          <b>{name}</b>
          <span className="soft">{role}</span>
        </div>
      ))}
      <div className="inv mono">
        <LinkIcon className="i" />
        <span className="trunc">/invite/8fk2…</span>
      </div>
    </>
  ),
  async run(t) {
    const person = t.qq('.pp')[2];
    const role = person.lastElementChild;
    const invite = t.q('.inv');
    t.go([person, invite], { opacity: [1, 0] }, 250);
    await t.wait(700);
    t.go(invite, { opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, 400);
    await t.wait(900);
    const a = t.at(invite);
    const b = t.at(person);
    const dot = t.add(t.el, '<i class="pk"></i>');
    t.go(
      dot,
      {
        transform: [`translate(${a.x + 14}px,${a.cy}px)`, `translate(${b.x + 18}px,${b.cy}px)`],
        opacity: [1, 1],
      },
      620
    );
    await t.wait(600);
    t.go(dot, { opacity: [1, 0] }, 120);
    t.text(role, 'Invited');
    t.go(person, { opacity: [0, 1] }, 300);
    t.go(person.firstElementChild, { transform: ['scale(.3)', 'none'] }, 420);
    await t.wait(1000);
    t.text(role, 'Member');
    t.go(role, { opacity: [0, 1] }, 350);
    await t.wait(400);
  },
};

/* ── search ──────────────────────────────────────────────────── */

const FOUND: [string, LucideIcon][] = [
  ['Last 7 days', Calendar],
  ['Last 30 days', Calendar],
  ['Last 90 days', Calendar],
];
const SUGGESTED: [string, LucideIcon][] = [
  ['Overview', ChartColumn],
  ['Live now', Radio],
  ['Pebble & Pine', Globe],
];

export const palette: SceneSpec = {
  className: 'pal',
  label:
    'Search opens with command K. Typing last finds Last 7 days, Last 30 days and Last 90 days.',
  View: () => (
    <>
      <div className="pq">
        <Search className="i" />
        <span className="pt">last</span>
        <i className="car" />
        <kbd>⌘K</kbd>
      </div>
      <div className="prs">
        {[FOUND, SUGGESTED].map((items, n) => (
          <div key={n} className={n ? 'p0' : 'p1'}>
            {items.map(([name, Icon], i) => (
              <p key={name} className={i ? undefined : 'on'}>
                <Icon className="i" />
                {name}
              </p>
            ))}
          </div>
        ))}
      </div>
    </>
  ),
  async run(t) {
    const found = t.q('.p1');
    const suggested = t.q('.p0');
    const query = t.q('.pt');
    t.go(t.q('kbd'), { transform: ['none', 'scale(.88)', 'none'] }, 300);
    t.text(query, '');
    t.go(found, { opacity: [1, 0] }, 180);
    t.go(suggested, { opacity: [0, 1] }, 260, { delay: 120 });
    await t.wait(1100);
    t.also(t.type(query, 'last', 150));
    await t.wait(330);
    t.go(suggested, { opacity: [1, 0] }, 160);
    t.go(found, { opacity: [0, 1] }, 200);
    t.go([...found.children], { transform: ['translateY(8px)', 'none'] }, 300, { gap: 50 });
    await t.wait(700);
  },
};

/* ── light and dark ──────────────────────────────────────────── */

const Miniature = (): ReactElement => (
  <div className="mn">
    <div className="ms">
      <i />
      <i />
      <i />
      <i />
    </div>
    <div className="mm">
      <p>Fernway</p>
      <b className="num">{fmt(VISITORS_30)}</b>
      <Spark values={DAILY.slice(-18)} />
      {DATA.page.slice(0, 3).map(([page, portion]) => (
        <BarRow
          key={page}
          name={pageName(page)}
          value={fmt(VISITORS_30 * portion)}
          share={portion / DATA.page[0][1]}
        />
      ))}
    </div>
  </div>
);

export const theme: SceneSpec = {
  className: 'thm',
  label: 'The dashboard, half in the light theme and half in the dark theme.',
  hold: 2600,
  View: () => (
    <>
      <div className="tl0">
        <Miniature />
      </div>
      <div className="td">
        <div>
          <Miniature />
        </div>
      </div>
    </>
  ),
  async run(t) {
    const dark = t.q('.td');
    const easing = 'cubic-bezier(.6,0,.3,1)';
    // The inner copy moves the other way, so only the edge appears to travel.
    const slide = (from: number, to: number, ms: number): void => {
      const x = (n: number): string => `translateX(${n}%)`;
      t.go(dark, { transform: [x(from), x(to)] }, ms, { easing });
      t.go(dark.firstElementChild, { transform: [x(-from), x(-to)] }, ms, { easing });
    };
    slide(50, 100, 900);
    await t.wait(1900);
    slide(100, 0, 1500);
    await t.wait(2700);
    slide(0, 50, 900);
    await t.wait(900);
  },
};

/* ── what is kept ────────────────────────────────────────────── */

const Struck = ({ children }: { children: ReactNode }): ReactElement => (
  <span className="kx">
    {children}
    <i />
  </span>
);
const KEPT: [what: string, arrives: ReactNode, kept: ReactNode][] = [
  [
    'IP address',
    <Struck key="ip">
      <span className="mono">203.0.113.24</span>
    </Struck>,
    'Used once to find the city, then dropped',
  ],
  ['Cookie', 'None is ever set', 'Nothing'],
  [
    'Visitor',
    'Nothing that names them',
    'A scrambled id that changes every day, so nobody can be followed from one day to the next',
  ],
  [
    'Came from',
    <span key="ref" className="mono">
      https://news.example/post<Struck>?id=42&amp;user=sam</Struck>
    </span>,
    <span key="kept" className="mono">
      news.example/post
    </span>,
  ],
  ['Place', 'Worked out from the IP address', 'London, England, United Kingdom'],
  ['Device', 'The full browser description', 'Chrome, macOS, desktop, screen width'],
  [
    'Page',
    <span key="page" className="mono">
      /pricing
    </span>,
    <>
      <span className="mono">/pricing</span>, and the time
    </>,
  ],
];

/** A real table of facts, so it is read as text rather than as a picture. */
export const KeptTable = (): ReactElement => (
  <>
    <div className="kh">
      <span />
      <span>Arrives with the visit</span>
      <span>Kept in your account</span>
    </div>
    {KEPT.map(([what, arrives, kept]) => (
      <div key={what} className="kr">
        <b>{what}</b>
        <span className="soft">{arrives}</span>
        <span className="kv1">{kept}</span>
      </div>
    ))}
  </>
);

export const runKept = {
  lead: 300,
  hold: 5200,
  async run(t: Player): Promise<void> {
    t.go(t.qq('.kv1'), { opacity: [1, 0] }, 200);
    t.go(t.qq('.kx > i'), { transform: ['none', 'scaleX(0)'] }, 200);
    await t.wait(700);
    for (const row of t.qq('.kr')) {
      const strike = row.querySelector('.kx > i');
      if (strike) {
        t.go(strike, { transform: ['scaleX(0)', 'none'] }, 420);
        await t.wait(380);
      }
      t.go(t.q('.kv1', row), { opacity: [0, 1], transform: ['translateX(-14px)', 'none'] }, 420);
      await t.wait(230);
    }
  },
};

/* ── the way through your account ────────────────────────────── */

type Stop = 'site' | 'wk' | 'pl' | 'r2' | 'ap';
const STOPS: [Stop, LucideIcon, string, string][] = [
  ['site', Code, 'Your site', 'One script tag'],
  ['wk', Zap, 'traks-collect', 'Worker. Takes the visit in'],
  ['pl', GitMerge, 'traks_events', 'Pipeline. Writes it down'],
  ['r2', Database, 'traks-events', 'R2 bucket. Yours to query'],
  ['ap', ChartColumn, 'traks-api', 'Your dashboard, with traks-db and a cache'],
];

export const path: SceneSpec = {
  className: 'path',
  label:
    'A visit goes from the script tag on your site to a Worker, a pipeline and an R2 bucket, all inside your own Cloudflare account. The dashboard reads today from the Worker and history from the bucket.',
  hold: 2600,
  View: () => (
    <>
      <svg aria-hidden="true" />
      <p className="own">Your Cloudflare account</p>
      {STOPS.map(([key, Icon, name, text]) => (
        <div key={key} className={`nd ${key}`}>
          <Icon className="i" />
          <b className={key === 'site' ? undefined : 'mono'}>{name}</b>
          <span>{text}</span>
          {key === 'r2' && (
            <div className="cells">
              {Array.from({ length: 18 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          )}
          {key === 'ap' && <Spark values={[38, 52, 47, 66, 58, 81, 74]} />}
        </div>
      ))}
    </>
  ),
  mount(el) {
    const box = el.getBoundingClientRect();
    const stacked = innerWidth <= 940;
    const at = (key: Stop): Record<'l' | 'r' | 't' | 'b' | 'x' | 'y', number> => {
      const r = el.querySelector(`.nd.${key}`)!.getBoundingClientRect();
      const l = r.left - box.left;
      const top = r.top - box.top;
      return {
        l,
        t: top,
        r: l + r.width,
        b: top + r.height,
        x: l + r.width / 2,
        y: top + r.height / 2,
      };
    };
    const n = { site: at('site'), wk: at('wk'), pl: at('pl'), r2: at('r2'), ap: at('ap') };
    const link = (from: Stop, to: Stop): string => {
      const a = n[from];
      const b = n[to];
      if (stacked) {
        const mid = (a.b + b.t) / 2;
        return `M${a.x},${a.b}C${a.x},${mid} ${b.x},${mid} ${b.x},${b.t}`;
      }
      const mid = (a.r + b.l) / 2;
      return `M${a.r},${a.y}C${mid},${a.y} ${mid},${b.y} ${b.l},${b.y}`;
    };
    // The live counts skip the pipeline; history comes back from the bucket.
    const live = stacked
      ? `M${n.wk.l},${n.wk.y}H${n.wk.l - 9}Q${n.wk.l - 17},${n.wk.y} ${n.wk.l - 17},${n.wk.y + 8}V${n.ap.y - 8}Q${n.ap.l - 17},${n.ap.y} ${n.ap.l - 9},${n.ap.y}H${n.ap.l}`
      : `M${n.wk.x},${n.wk.b}V${n.ap.y - 14}Q${n.wk.x},${n.ap.y} ${n.wk.x + 14},${n.ap.y}H${n.ap.l}`;
    const history = stacked
      ? link('r2', 'ap')
      : `M${n.r2.x},${n.r2.b}V${n.ap.y - 14}Q${n.r2.x},${n.ap.y} ${n.r2.x - 14},${n.ap.y}H${n.ap.r}`;
    const svg = el.querySelector('svg')!;
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.innerHTML = [
      ['a', link('site', 'wk')],
      ['b', link('wk', 'pl')],
      ['c', link('pl', 'r2')],
      ['l', live],
      ['h', history],
    ]
      .map(([key, d]) => `<path data-k="${key}" d="${d}"/>`)
      .join('');
  },
  async run(t) {
    const line = (key: string): SVGPathElement => t.q(`[data-k="${key}"]`);
    const pulse = (key: Stop): void =>
      t.go(
        t.q(`.nd.${key}`).firstElementChild,
        { transform: ['none', 'scale(1.25)', 'none'] },
        380
      );
    const visit = (): HTMLElement => t.add(t.el, '<i class="fd me"></i>');
    const easing = 'ease-in-out';
    const cells = t.qq('.cells i').slice(6);
    const bars = t.qq('.ap .sp i');
    const last = bars[bars.length - 1];
    t.go(cells, { opacity: [1, 0] }, 300, { gap: 12 });
    t.go(last, { transform: ['none', 'scaleY(.25)'] }, 300);
    await t.wait(700);
    for (let i = 0; i < 4; i++) {
      const counted = visit();
      t.along(counted, line('a'), 620, { easing });
      await t.wait(620);
      pulse('wk');
      const stored = visit();
      t.along(counted, line('l'), 900, { easing });
      t.along(stored, line('b'), 520, { easing });
      t.also(
        (async () => {
          await t.wait(520);
          pulse('pl');
          await t.wait(160);
          t.along(stored, line('c'), 520, { easing });
          await t.wait(520);
          t.go(stored, { opacity: [1, 0] }, 120);
          t.go(
            cells.slice(i * 3, i * 3 + 3),
            { opacity: [0, 1], transform: ['translateY(-10px)', 'none'] },
            320,
            { gap: 70 }
          );
        })()
      );
      await t.wait(900);
      t.go(counted, { opacity: [1, 0] }, 120);
      const grown = (k: number): string => `scaleY(${0.25 + k * 0.1875})`;
      t.go(last, { transform: [grown(i), grown(i + 1)] }, 350);
      await t.wait(260);
    }
    await t.wait(500);
    const read = visit();
    t.along(read, line('h'), 900, { easing });
    await t.wait(900);
    t.go(read, { opacity: [1, 0] }, 120);
    t.go(bars, { transform: ['scaleY(.5)', 'none'] }, 420, { gap: 45 });
    await t.wait(700);
  },
};

/* ── update ──────────────────────────────────────────────────── */

const CURRENT = 'Up to date';

export const update: SceneSpec = {
  className: 'box',
  label: 'One click takes an instance to the newest version.',
  View: () => (
    <>
      <div className="uh">
        <div>
          <b>traks</b>
          <span className="uv up">{CURRENT}</span>
        </div>
        <span className="btn s">Run again</span>
      </div>
      <div className="dep">
        {Array.from({ length: 16 }, (_, i) => (
          <span
            key={i}
            className="ok"
            style={vars({ '--y': (34 + rnd(i * 7 + 3) * 62).toFixed(0) })}
          >
            <i />
          </span>
        ))}
      </div>
    </>
  ),
  async run(t) {
    const bars = t.qq('.dep i');
    const status = t.q('.uv');
    const button = t.q('.btn');
    t.go(bars, { transform: ['none', 'scaleY(.05)'] }, 380, { gap: 12 });
    t.toggle(status, 'up', false);
    t.toggle(button, 'pri');
    t.text(button, 'Update');
    t.text(status, 'New version out');
    await t.wait(900);
    await t.point(button);
    t.go(button, { transform: ['scale(.96)', 'none'] }, 220);
    await t.wait(250);
    t.hidePointer();
    t.text(status, 'Updating');
    for (const bar of bars) {
      t.go(bar, { transform: ['scaleY(.05)', 'none'] }, 420);
      await t.wait(150);
    }
    await t.wait(300);
    t.toggle(status, 'up');
    t.toggle(button, 'pri', false);
    t.text(button, 'Run again');
    t.text(status, CURRENT);
    t.go(status, { opacity: [0, 1] }, 350);
    await t.wait(400);
  },
};
