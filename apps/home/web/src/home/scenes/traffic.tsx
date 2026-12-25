/** Scenes about reading traffic: live map, dates, page flow, filters. */
import type { ReactElement } from 'react';
import { Bookmark, X } from 'lucide-react';
import { BarRow, Mark, vars } from '../bits';
import type { Player } from '../player';
import {
  CITIES,
  DATA,
  FROM_CHATGPT,
  VISITORS_30,
  change,
  day,
  flowOf,
  fmt,
  inWords,
  onMap,
  pageName,
  pct,
  rnd,
  today,
  visitorsOnDate,
  type Dim,
  type Row,
} from '../sample';
import type { SceneSpec } from './Scene';

/* ── live ────────────────────────────────────────────────────── */

const LIVE_CITIES: [string, number][] = [
  ['New York', 6],
  ['San Francisco', 5],
  ['London', 5],
  ['Hyderabad', 4],
  ['Berlin', 3],
  ['Toronto', 2],
  ['Paris', 2],
  ['Sydney', 2],
  ['São Paulo', 2],
];
const LIVE_PAGES: [string, number][] = [
  ['/', 10],
  ['/pricing', 6],
  ['/features/booking', 5],
  ['/blog/no-show-policy', 4],
];
/** Who arrives while the scene plays. */
const ARRIVALS: [city: string, page: string][] = [
  ['Hyderabad', '/pricing'],
  ['London', '/'],
  ['São Paulo', '/features/booking'],
  ['New York', '/'],
  ['Berlin', '/blog/no-show-policy'],
  ['San Francisco', '/pricing'],
  ['Paris', '/'],
];

export const live: SceneSpec = {
  className: 'live',
  label: 'A world map with 31 people on the site now. New dots land as visitors arrive.',
  hold: 3600,
  View: () => (
    <>
      <div className="lmap">
        <div className="land" />
        {LIVE_CITIES.map(([name, n]) => {
          const [, lat, lon] = CITIES.find(c => c[0] === name)!;
          const [x, y] = onMap(lat, lon);
          return (
            <span
              key={name}
              className="pin"
              data-n={name}
              style={{ left: `${x}%`, top: `${y}%`, ...vars({ '--s': `${12 + n * 5}px` }) }}
            >
              <i />
              <u />
            </span>
          );
        })}
      </div>
      <div className="lside">
        <p className="lnow">
          <b className="num">31</b>
          <span>on the site now</span>
        </p>
        <div className="lls">
          <div data-l="p">
            {LIVE_PAGES.map(([name, n]) => (
              <BarRow key={name} name={name} value={n} share={n / 10} />
            ))}
          </div>
          <div data-l="c">
            {LIVE_CITIES.slice(0, 4).map(([name, n]) => (
              <BarRow key={name} name={name} value={n} share={n / 6} />
            ))}
          </div>
        </div>
      </div>
    </>
  ),
  async run(t) {
    const end: Record<string, number> = Object.fromEntries([...LIVE_CITIES, ...LIVE_PAGES]);
    const now = { ...end };
    ARRIVALS.flat().forEach(k => now[k]--);
    const big = t.q('.lnow b');
    const rows = new Map(t.qq('.rw').map(e => [t.q('.trunc', e).textContent!, e]));
    const pin = (city: string): HTMLElement => t.q(`.pin[data-n="${city}"]`);
    const set = (name: string, from: number): void => {
      const row = rows.get(name);
      if (!row) return;
      t.text(t.q('b', row), now[name]);
      const at = (n: number): string => `scaleX(${n / end[name]})`;
      t.go(row.lastElementChild, { transform: [at(from), at(now[name])] }, 420);
    };
    let count = 31 - ARRIVALS.length;
    t.text(big, count);
    rows.forEach((_, name) => set(name, end[name]));
    for (const [city] of ARRIVALS) {
      t.go(t.q('i', pin(city)), { transform: ['scale(1)', 'scale(.72)'] }, 400);
    }
    await t.wait(700);
    for (const [city, page] of ARRIVALS) {
      const p = pin(city);
      const drop = t.add(p, '<em></em>');
      t.go(
        drop,
        { transform: ['translate(-50%,-74px)', 'translate(-50%,-50%)'], opacity: [0, 1] },
        430,
        { easing: 'cubic-bezier(.5,0,.9,.6)' }
      );
      await t.wait(420);
      t.go(t.q('u', p), { transform: ['scale(.2)', 'scale(2.6)'], opacity: [0.9, 0] }, 900);
      t.go(t.q('i', p), { transform: ['scale(.72)', 'scale(1.18)', 'scale(1)'] }, 500);
      t.go(drop, { opacity: [1, 0] }, 500, { delay: 400 });
      t.text(big, ++count);
      t.go(big, { transform: ['translateY(-5px)', 'none'] }, 260);
      for (const name of [city, page]) {
        now[name]++;
        set(name, now[name] - 1);
      }
      await t.wait(760);
    }
  },
};

/* ── any dates, next to the ones before ──────────────────────── */

const FIRST = 3;
const LAST = 16;
const MONTH = new Date(today().getFullYear(), today().getMonth() - 1, 1);
const dateOf = (i: number): Date => new Date(MONTH.getFullYear(), MONTH.getMonth(), i);
const DAYS_IN_MONTH = new Date(MONTH.getFullYear(), MONTH.getMonth() + 1, 0).getDate();
const PICKED = Array.from({ length: LAST - FIRST + 1 }, (_, i) => FIRST + i);
const NOW = PICKED.map(i => visitorsOnDate(dateOf(i)));
const BEFORE = PICKED.map(i => visitorsOnDate(dateOf(i - PICKED.length)));
const total = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const PICKED_LABEL = `${day(dateOf(FIRST))} to ${day(dateOf(LAST))}`;
const PICKED_MAX = Math.max(...NOW, ...BEFORE) * 1.06;

export const range: SceneSpec = {
  className: 'range',
  label: `A calendar with ${PICKED_LABEL} picked, and that period charted against the two weeks before.`,
  hold: 3800,
  View: () => {
    const diff = change(total(NOW), total(BEFORE));
    return (
      <>
        <div className="rch">
          <p className="soft rl">{PICKED_LABEL}</p>
          <p className="rt">
            <b className="num">{fmt(total(NOW))}</b>{' '}
            <span>
              visitors, <span className={diff > 0 ? 'up' : 'dn'}>{inWords(diff)}</span> on the 14
              days before
            </span>
          </p>
          <div className="rb">
            {NOW.map((v, i) => (
              <span
                key={i}
                style={vars({
                  '--y': ((v / PICKED_MAX) * 100).toFixed(1),
                  '--z': ((BEFORE[i] / PICKED_MAX) * 100).toFixed(1),
                })}
              >
                <i />
                <u />
              </span>
            ))}
          </div>
        </div>
        <div className="cal">
          <p>
            <b>{MONTH.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>
          </p>
          <div className="cg">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <small key={i}>{d}</small>
            ))}
            {Array.from({ length: (MONTH.getDay() + 6) % 7 }, (_, i) => (
              <span key={`gap${i}`} />
            ))}
            {Array.from({ length: DAYS_IN_MONTH }, (_, i) => i + 1).map(i => (
              <span
                key={i}
                data-d={i}
                className={`num${i === FIRST || i === LAST ? ' e' : ''}${
                  i >= FIRST && i <= LAST ? ' ri' : ''
                }`}
              >
                <i />
                <u>{i}</u>
              </span>
            ))}
          </div>
        </div>
      </>
    );
  },
  async run(t) {
    const days = t.qq('.cg .ri');
    const first = days[0];
    const last = days[days.length - 1];
    const washes = days.slice(1).map(e => e.firstElementChild);
    const bars = t.qq('.rb i');
    const ticks = t.qq('.rb u');
    const number = t.q('.rt b');
    const rest = t.q('.rt span');
    const label = t.q('.rl');

    t.go(washes, { opacity: [1, 0] }, 250);
    t.toggle([first, last], 'e', false);
    t.go(first.firstElementChild, { opacity: [1, 0] }, 250);
    t.go(bars, { transform: ['none', 'scaleY(.02)'] }, 420, { gap: 14 });
    t.go([...ticks, rest], { opacity: [1, 0] }, 250);
    t.text(label, 'Pick the first day');
    t.text(number, '0');
    await t.wait(700);
    await t.point(first);
    t.toggle(first, 'e');
    t.go(first.firstElementChild, { opacity: [0, 1] }, 160);
    t.text(label, 'Now the last');
    await t.wait(200);
    await t.point(last, 800);
    t.toggle(last, 'e');
    t.go(washes, { opacity: [0, 1] }, 160, { gap: 28 });
    t.go(label, { opacity: [0, 1] }, 300);
    t.text(label, PICKED_LABEL);
    await t.wait(420);
    t.hidePointer();
    t.go(bars, { transform: ['scaleY(.02)', 'none'] }, 620, { gap: 42 });
    t.also(t.count(number, 0, total(NOW), 1100, fmt));
    await t.wait(700);
    t.go(ticks, { opacity: [0, 1], transform: ['translateX(-26px)', 'none'] }, 420, { gap: 32 });
    t.go(rest, { opacity: [0, 1] }, 400, { delay: 350 });
    await t.wait(1200);
  },
};

/* ── page flow ───────────────────────────────────────────────── */

const NEXT = '/features/booking';

function FlowLayer({ page, layer }: { page: string; layer: 'A' | 'B' }): ReactElement {
  const { from, to, left } = flowOf(page);
  const share = DATA.page.find(p => p[0] === page)![1];
  const list = (rows: Row[], side: 'a' | 'b'): ReactElement => (
    <ul className={`fs ${side}`}>
      {rows.map(([name, w]) => (
        <li key={name} data-n={name} data-w={w * 100}>
          <span className="nm">
            <Mark name={name} />
            <span className="trunc">{pageName(name)}</span>
          </span>
          <b className="num">{pct(w * 100)}</b>
        </li>
      ))}
    </ul>
  );
  return (
    <div className={`fl ${layer}`}>
      <svg aria-hidden="true" />
      {list(from, 'a')}
      <div className="fm">
        <b className="trunc">{page}</b>
        <strong className="num">{fmt(VISITORS_30 * share)}</strong>
        <span>{pct(left * 100)} left here</span>
      </div>
      {list(to, 'b')}
    </div>
  );
}

const ribbon = (x1: number, y1: number, x2: number, y2: number): string => {
  const mid = (x1 + x2) / 2;
  return `M${x1},${y1}C${mid},${y1} ${mid},${y2} ${x2},${y2}`;
};

export const flow: SceneSpec = {
  className: 'flowx',
  label:
    'Where visits to /pricing came from and where they went next. One visitor goes from google.com to /pricing to /features/booking.',
  hold: 900,
  gap: 2600,
  View: () => (
    <>
      <FlowLayer page="/pricing" layer="A" />
      <FlowLayer page={NEXT} layer="B" />
    </>
  ),
  mount(el) {
    for (const layer of el.querySelectorAll('.fl')) {
      const box = layer.getBoundingClientRect();
      const mid = layer.querySelector('.fm')!.getBoundingClientRect();
      const svg = layer.querySelector('svg')!;
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      const lines = (side: 'a' | 'b'): string[] =>
        [...layer.querySelectorAll<HTMLElement>(`.${side} li`)].map((li, i, all) => {
          const r = li.getBoundingClientRect();
          const row = r.top - box.top + r.height / 2;
          const slot = mid.top - box.top + mid.height * (0.24 + (0.52 * i) / (all.length - 1));
          const d =
            side === 'a'
              ? ribbon(r.right - box.left, row, mid.left - box.left, slot)
              : ribbon(mid.right - box.left, slot, r.left - box.left, row);
          const width = Math.max(2, Number(li.dataset.w) * 0.62).toFixed(1);
          return `<path data-k="${side}${i}" pathLength="1" stroke-width="${width}" d="${d}"/>`;
        });
      svg.innerHTML = [...lines('a'), ...lines('b')].join('');
    }
  },
  async run(t) {
    const A = t.q('.A');
    const B = t.q('.B');
    const path = (key: string): SVGPathElement => t.q(`[data-k="${key}"]`, A);
    const to = t.qq('.b li', A);
    const target = to.findIndex(e => e.dataset.n === NEXT);
    const crowd = (side: 'a' | 'b', n: number): void => {
      for (let i = 0; i < n; i++) {
        const r = rnd(i * 5 + n);
        const lane = [0.38, 0.68, 0.89, 1].findIndex(x => r < x);
        t.along(t.add(A, '<i class="fd"></i>'), path(`${side}${lane}`), 1300, {
          delay: i * 170,
          fade: true,
          easing: 'ease-in-out',
        });
      }
    };
    crowd('a', 14);
    await t.wait(900);
    crowd('b', 10);
    await t.wait(1500);

    const visitor = t.add(A, '<i class="fd me"></i>');
    t.toggle(t.q('.a li', A), 'on');
    t.along(visitor, path('a0'), 1500, { easing: 'ease-in-out' });
    await t.wait(1500);
    t.toggle(t.q('.fm', A), 'on');
    await t.wait(500);
    t.along(visitor, path(`b${target}`), 1300, { easing: 'ease-in-out' });
    await t.wait(1300);
    t.toggle(to[target], 'on');
    await t.wait(500);

    const a = t.at(t.q('.trunc', to[target]));
    const b = t.at(t.q('.fm b', B));
    const title = t.add(t.el, `<b class="fgo">${NEXT}</b>`);
    t.go(
      title,
      {
        transform: [`translate(${a.x}px,${a.y}px)`, `translate(${b.x}px,${b.y}px)`],
        opacity: [1, 1],
      },
      700
    );
    t.go(A, { opacity: [1, 0] }, 420);
    await t.wait(420);
    t.go(B, { opacity: [0, 1] }, 460);
    t.go(t.qq('path', B), { strokeDasharray: ['0 1', '1 0'] }, 700, { gap: 50 });
    t.go(t.qq('li', B), { opacity: [0, 1] }, 380, { gap: 50 });
    await t.wait(360);
    t.go(title, { opacity: [1, 0] }, 150);
    await t.wait(3300);
    t.go(B, { opacity: [1, 0] }, 420);
    t.go(A, { opacity: [0, 1] }, 420, { delay: 300 });
    await t.wait(760);
  },
};

/* ── one filter, everywhere ──────────────────────────────────── */

interface FilterRow {
  name: string;
  flag?: string;
  /** Place, count and bar length before the filter and after; -1 when absent. */
  from: number;
  to: number;
  before: number;
  after: number;
  wBefore: number;
  wAfter: number;
}
const FILTERED = VISITORS_30 * 0.09;
const AI_SOURCE = 'chatgpt.com';

function bothWays(dim: Dim): FilterRow[] {
  const a = DATA[dim].slice(0, 5);
  const b = FROM_CHATGPT[dim]!;
  return [...new Set([...b, ...a].map(r => r[0]))].map(name => {
    const from = a.findIndex(r => r[0] === name);
    const to = b.findIndex(r => r[0] === name);
    return {
      name,
      flag: (a[from] ?? b[to])[2],
      from,
      to,
      before: from < 0 ? 0 : a[from][1] * VISITORS_30,
      after: to < 0 ? 0 : b[to][1] * FILTERED,
      wBefore: from < 0 ? 0 : a[from][1] / a[0][1],
      wAfter: to < 0 ? 0 : b[to][1] / b[0][1],
    };
  });
}
const FILTER_LISTS: [string, FilterRow[]][] = [
  [
    'Sources',
    DATA.referrer.slice(0, 5).map(([name, share], i, all) => ({
      name,
      from: i,
      to: name === AI_SOURCE ? 0 : -1,
      before: share * VISITORS_30,
      after: name === AI_SOURCE ? FILTERED : 0,
      wBefore: share / all[0][1],
      wAfter: 1,
    })),
  ],
  ['Pages', bothWays('page')],
  ['Countries', bothWays('country')],
];
const FILTER_ROWS = FILTER_LISTS.flatMap(l => l[1]);

export const filter: SceneSpec = {
  className: 'filt',
  label: `Choosing ${AI_SOURCE} in Sources filters pages and countries too: ${fmt(FILTERED)} visitors, most reading the docs. The filter is saved as a segment.`,
  hold: 3600,
  View: () => (
    <>
      <div className="fh">
        <p>
          <b className="num ft">{fmt(FILTERED)}</b> <span>visitors</span>
        </p>
        <span className="chip fc">
          <span>
            Source is <b>{AI_SOURCE}</b>
          </span>
          <X className="i" />
        </span>
        <span className="btn s fsv">
          <Bookmark className="i" />
          <span>AI readers</span>
        </span>
      </div>
      <div className="f3">
        {FILTER_LISTS.map(([title, rows]) => (
          <div key={title}>
            <h3>{title}</h3>
            <div className="fr">
              {rows.map(r => {
                const gone = r.to < 0;
                return (
                  <div
                    key={r.name}
                    className="rw"
                    style={{
                      ...vars({ '--j': gone ? r.from : r.to }),
                      opacity: gone ? 0 : undefined,
                    }}
                  >
                    <span className="nm">
                      <Mark name={r.name} flag={r.flag} />
                      <span className="trunc">{pageName(r.name)}</span>
                    </span>
                    <b className="num">{fmt(gone ? r.before : r.after)}</b>
                    <i style={vars({ '--w': ((gone ? r.wBefore : r.wAfter) * 100).toFixed(1) })} />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  ),
  async run(t: Player) {
    const els = t.qq('.rw');
    const height = els[0].offsetHeight;
    const chip = t.q('.fc');
    const save = t.q('.fsv');
    const saveText = t.q('span', save);
    const count = t.q('.ft');
    const all = els.map((e, i) => ({ e, r: FILTER_ROWS[i], bar: e.lastElementChild }));

    // Rewind to the unfiltered lists.
    t.go([chip, save], { opacity: [1, 0] }, 260);
    t.text(count, fmt(VISITORS_30));
    for (const { e, r, bar } of all) {
      if (r.to < 0) t.go(e, { opacity: [0, 1] }, 420);
      else if (r.from < 0) t.go(e, { opacity: [1, 0] }, 260);
      else {
        t.go(e, { transform: ['none', `translateY(${(r.from - r.to) * height}px)`] }, 520);
        t.go(bar, { transform: ['none', `scaleX(${r.wBefore / r.wAfter})`] }, 520);
        t.text(t.q('b', e), fmt(r.before));
      }
    }
    await t.wait(1500);

    const picked = all.find(x => x.r.name === AI_SOURCE)!.e;
    await t.point(picked, 750, 0.3);
    t.toggle(picked, 'on');
    const a = t.at(t.q('.nm', picked));
    const b = t.at(chip);
    t.go(
      chip,
      {
        transform: [`translate(${a.x - b.x}px,${a.y - b.y}px) scale(.92)`, 'none'],
        opacity: [0.4, 1],
      },
      620
    );
    await t.wait(330);
    t.hidePointer();
    t.also(t.count(count, VISITORS_30, FILTERED, 800, fmt));
    all.forEach(({ e, r, bar }, n) => {
      const delay = (n % 6) * 45;
      if (r.to < 0) t.go(e, { opacity: [1, 0] }, 280, { delay });
      else if (r.from < 0) {
        t.go(e, { opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, 480, {
          delay: delay + 220,
        });
      } else {
        const y = (r.from - r.to) * height;
        t.go(e, { transform: [`translateY(${y}px)`, 'none'] }, 700, { delay });
        t.go(bar, { transform: [`scaleX(${r.wBefore / r.wAfter})`, 'none'] }, 700, { delay });
      }
    });
    await t.wait(320);
    for (const { e, r } of all) if (r.from >= 0 && r.to >= 0) t.text(t.q('b', e), fmt(r.after));
    await t.wait(1300);

    t.text(saveText, 'Save');
    t.go(save, { opacity: [0, 1] }, 300);
    await t.wait(350);
    await t.point(save, 700);
    t.text(saveText, 'AI readers');
    t.go(save, { transform: ['scale(.96)', 'none'] }, 260);
    await t.wait(400);
    t.hidePointer();
  },
};
