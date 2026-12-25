/** Scenes about what is counted: campaigns, events, funnels, bots, agents. */
import { Check, Download, ExternalLink, FileX, type LucideIcon } from 'lucide-react';
import { BarRow, Meter } from '../bits';
import {
  AGENT_TOOLS,
  BOTS,
  FUNNEL,
  GOALS,
  LAST_30,
  VISITORS_30,
  campaigns,
  fmt,
  pageName,
  pct,
} from '../sample';
import type { SceneSpec } from './Scene';

const whole = (n: number): string => n.toLocaleString('en-US');

/* ── tagged links ────────────────────────────────────────────── */

const TAGS = [
  ['Source', 'source', 'newsletter'],
  ['Medium', 'medium', 'email'],
  ['Campaign', 'campaign', 'autumn-launch'],
];
const CAMPAIGNS = campaigns(LAST_30);

export const source: SceneSpec = {
  className: 'box',
  label:
    'A tagged link is read into its source, medium and campaign, then each campaign shows how many of its visitors signed up.',
  View: () => (
    <>
      <p className="url mono">
        fernway.app/?
        {TAGS.map(([label, key, value], i) => (
          <span key={label}>
            {i > 0 && '&'}
            <s>
              utm_{key}=<b>{value}</b>
            </s>
          </span>
        ))}
      </p>
      <dl className="tags">
        {TAGS.map(([label, , value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="soft sm cvh">
        <span>Campaign</span>
        <span>Signed up</span>
      </p>
      {CAMPAIGNS.map(([name, rate]) => (
        <BarRow key={name} name={name} value={pct(rate * 100)} share={rate / CAMPAIGNS[0][1]} />
      ))}
    </>
  ),
  async run(t) {
    const parts = t.qq('.url s');
    const tags = t.qq('.tags dd');
    const rows = t.qq('.rw');
    const bars = rows.map(e => e.lastElementChild);
    const values = rows.map(e => t.q('b', e));
    t.go(tags, { opacity: [1, 0] }, 250);
    t.go(bars, { transform: ['none', 'scaleX(0)'] }, 350);
    t.go(values, { opacity: [1, 0] }, 250);
    await t.wait(650);
    for (let i = 0; i < parts.length; i++) {
      t.toggle(parts[i], 'on');
      const a = t.at(t.q('b', parts[i]));
      const b = t.at(tags[i]);
      t.go(
        tags[i],
        { transform: [`translate(${a.x - b.x}px,${a.y - b.y}px)`, 'none'], opacity: [1, 1] },
        640
      );
      await t.wait(620);
    }
    t.toggle(rows[CAMPAIGNS.findIndex(c => c[0] === TAGS[2][2])], 'on');
    await t.wait(350);
    t.go(bars, { transform: ['scaleX(0)', 'none'] }, 700, { gap: 110 });
    t.go(values, { opacity: [0, 1] }, 400, { gap: 110, delay: 250 });
    await t.wait(1200);
  },
};

/* ── events and goals ────────────────────────────────────────── */

const PLANS: [string, number][] = [
  ['starter', 0.61],
  ['team', 0.29],
  ['studio', 0.1],
];
const SIGNUPS = VISITORS_30 * GOALS[0].rate;

export const event: SceneSpec = {
  className: 'box',
  label:
    'A signup event with plan set to team is counted under its property, and the Signed up goal fills to 6.2%.',
  View: () => (
    <>
      <pre className="ev">
        traks(<b>&apos;signup&apos;</b>, {'{ plan: '}
        <b className="pv">&apos;team&apos;</b>
        {' })'}
      </pre>
      <div className="ep">
        <div>
          <p className="soft sm">plan</p>
          {PLANS.map(([name, share]) => (
            <BarRow
              key={name}
              name={name}
              value={whole(Math.round(SIGNUPS * share))}
              share={share / PLANS[0][1]}
            />
          ))}
        </div>
        <div className="gls">
          {GOALS.map(g => (
            <div key={g.name} className="gl">
              <p>
                <span>{g.name}</span>
                <b className="num">{pct(g.rate * 100)}</b>
              </p>
              <Meter share={g.rate} />
            </div>
          ))}
        </div>
      </div>
    </>
  ),
  async run(t) {
    const hits = [1, 0, 1, 2];
    const rows = t.qq('.rw');
    const goals = t.qq('.gl').map(e => ({ bar: t.q('i', e), value: t.q('b', e) }));
    const plan = t.q('.pv');
    const counts = PLANS.map(p => Math.round(SIGNUPS * p[1]));
    hits.forEach(i => counts[i]--);
    rows.forEach((e, i) => t.text(t.q('b', e), whole(counts[i])));
    t.go(
      goals.map(g => g.bar),
      { transform: ['none', 'scaleX(0)'] },
      350
    );
    goals.forEach(g => t.text(g.value, '0.0%'));
    await t.wait(500);
    for (const i of hits) {
      const value = t.q('b', rows[i]);
      t.text(plan, `'${PLANS[i][0]}'`);
      t.go(t.q('.ev'), { transform: ['none', 'scale(.985)', 'none'] }, 240);
      const a = t.at(plan);
      const b = t.at(value);
      const dot = t.add(t.el, '<i class="pk"></i>');
      t.go(
        dot,
        {
          transform: [
            `translate(${a.cx}px,${a.cy}px) scale(1)`,
            `translate(${b.cx}px,${b.cy}px) scale(.6)`,
          ],
          opacity: [1, 1],
        },
        560,
        { easing: 'cubic-bezier(.5,0,.4,1)' }
      );
      await t.wait(560);
      t.go(dot, { opacity: [1, 0] }, 120);
      t.text(value, whole(++counts[i]));
      t.toggle(rows[i], 'on');
      await t.wait(330);
      t.toggle(rows[i], 'on', false);
    }
    goals.forEach((g, i) => {
      t.go(g.bar, { transform: ['scaleX(0)', 'none'] }, 1000, { delay: i * 160 });
      t.also(t.count(g.value, 0, GOALS[i].rate * 100, 1000 + i * 160, pct));
    });
    await t.wait(1500);
  },
};

/* ── funnel ──────────────────────────────────────────────────── */

const SESSIONS = VISITORS_30 * 0.31 * 1.23;
const PILES = FUNNEL.rates.map(r => Math.round(r * 100));

export const funnel: SceneSpec = {
  className: 'funx',
  label:
    'A five step funnel. Of every 100 sessions on the home page, 46 reach pricing, 27 the signup page, 18 sign up and about 5 buy.',
  hold: 3600,
  View: () => (
    <div className="fun">
      {FUNNEL.steps.map((step, i) => (
        <div key={step} className="fst">
          <div className="pile">
            {Array.from({ length: PILES[i] }, (_, k) => (
              <i key={k} className={k < (PILES[i + 1] ?? PILES[i]) ? undefined : 'lo'} />
            ))}
          </div>
          <b className="trunc">{pageName(step)}</b>
          <strong className="num">{fmt(SESSIONS * FUNNEL.rates[i])}</strong>
          <span className="soft sm">
            {i ? `${pct((1 - FUNNEL.rates[i] / FUNNEL.rates[i - 1]) * 100)} left` : 'Sessions'}
          </span>
        </div>
      ))}
    </div>
  ),
  mount(el) {
    const columns = innerWidth < 640 ? 5 : 10;
    el.querySelector<HTMLElement>('.fun')!.style.setProperty('--c', String(columns));
    for (const pile of el.querySelectorAll('.pile')) {
      [...pile.children].forEach((dot, k) => {
        const { style } = dot as HTMLElement;
        style.setProperty('--x', String(k % columns));
        style.setProperty('--r', String(Math.floor(k / columns)));
      });
    }
  },
  async run(t) {
    const boxes = t.qq('.pile');
    const piles = boxes.map(p => [...p.children]);
    const isLost = (e: Element): boolean => e.classList.contains('lo');
    const numbers = t.qq('strong');
    const notes = t.qq('.fst span');
    const step = t.at(boxes[1]).x - t.at(boxes[0]).x;
    piles.slice(1).forEach(dots => {
      t.go(dots.filter(isLost), { opacity: [0.3, 0] }, 220);
      t.go(
        dots.filter(d => !isLost(d)),
        { opacity: [1, 0] },
        220
      );
    });
    t.go(piles[0].filter(isLost), { opacity: [0.3, 1] }, 250);
    numbers.slice(1).forEach(e => t.text(e, '0'));
    t.go(notes.slice(1), { opacity: [1, 0] }, 220);
    await t.wait(900);
    for (let i = 1; i < piles.length; i++) {
      const lost = piles[i - 1].filter(isLost);
      t.go(
        piles[i],
        {
          transform: [`translateX(${-step}px)`, `translate(${-step / 2}px,-34px)`, 'none'],
          opacity: [1, 1, 1],
        },
        760,
        { gap: Math.min(14, 420 / piles[i].length) }
      );
      t.also(t.count(numbers[i], 0, SESSIONS * FUNNEL.rates[i], 900, fmt));
      await t.wait(380);
      t.go(lost, { transform: ['none', 'translateY(70px)'], opacity: [1, 0] }, 560, {
        gap: Math.min(12, 380 / lost.length),
        easing: 'cubic-bezier(.5,0,.9,.5)',
      });
      await t.wait(700);
      t.go(notes[i], { opacity: [0, 1] }, 300);
      t.go(lost, { transform: ['none', 'none'], opacity: [0, 0.3] }, 400, { delay: 350 });
      await t.wait(520);
    }
    await t.wait(500);
  },
};

/* ── bots: a siding off the main line ────────────────────────── */

const BOT_REQUESTS = BOTS.reduce((sum, b) => sum + b[2] * VISITORS_30 * 0.3, 0);
const BOT_NAMES = ['Googlebot', 'GPTBot', 'ClaudeBot', 'Bingbot'];
/** Who comes by, in order: 1 is a bot. */
const PASSING = [0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0];

export const bots: SceneSpec = {
  className: 'bots',
  label:
    'People stay on the main line and are counted as visitors. Googlebot, GPTBot and ClaudeBot are switched onto a siding and counted apart.',
  lead: 200,
  View: () => (
    <>
      <svg aria-hidden="true" />
      <div className="bn up1">
        <b className="num">{fmt(VISITORS_30)}</b>
        <span>visitors</span>
      </div>
      <div className="bn dn1">
        <b className="num">{fmt(BOT_REQUESTS)}</b>
        <span>requests from bots</span>
      </div>
      <div className="trs" />
    </>
  ),
  mount(el) {
    const full = el.clientWidth;
    const h = el.clientHeight;
    const w = full - el.querySelector<HTMLElement>('.bn')!.offsetWidth;
    const main = h * 0.3;
    const side = h * 0.74;
    const from = w * 0.22;
    const to = from + Math.min(190, w * 0.26);
    const mid = (from + to) / 2;
    const off = `C${mid} ${main} ${mid} ${side} ${to} ${side}H${w}`;
    const svg = el.querySelector('svg')!;
    svg.setAttribute('viewBox', `0 0 ${full} ${h}`);
    svg.innerHTML = `<path class="t0" d="M0 ${main}H${w}"/><path class="t1" d="M${from} ${main}${off}"/><path class="t2" d="M0 ${main}H${from}${off}"/>`;
    // A few parked travellers, so the finished picture is not empty track.
    const place = (track: string, f: number): string => {
      const path = svg.querySelector<SVGPathElement>(track)!;
      const p = path.getPointAtLength(path.getTotalLength() * f);
      return `transform:translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
    };
    const parked: [string, number][] =
      full < 640
        ? [['GPTBot', 0.66]]
        : [
            ['GPTBot', 0.62],
            ['Googlebot', 0.86],
          ];
    el.querySelector('.trs')!.innerHTML =
      [0.08, 0.28, 0.47, 0.64, 0.8]
        .map(f => `<i class="hu" style="${place('.t0', f)}"></i>`)
        .join('') +
      parked
        .map(([name, f]) => `<span class="bt" style="${place('.t2', f)}"><u>${name}</u></span>`)
        .join('');
  },
  async run(t) {
    const main = t.q<SVGPathElement>('.t0');
    const side = t.q<SVGPathElement>('.t2');
    const box = t.q('.trs');
    const parked = [...box.children];
    const requests = t.q('.dn1 b');
    const visitors = t.q('.up1 b');
    const narrow = t.el.clientWidth < 640;
    t.go(parked, { opacity: [1, 0] }, 300);
    let left = PASSING.filter(Boolean).length;
    let named = 0;
    let people = 0;
    t.text(requests, fmt(BOT_REQUESTS - left));
    for (const bot of PASSING) {
      if (bot) {
        const name = BOT_NAMES[named++ % BOT_NAMES.length];
        t.along(t.add(box, `<span class="bt"><u>${name}</u></span>`), side, 3000, {
          to: narrow ? 0.8 : 0.96,
          fade: true,
        });
        t.also(
          (async () => {
            await t.wait(2700);
            t.text(requests, fmt(BOT_REQUESTS - --left));
            t.go(requests, { transform: ['translateY(-4px)', 'none'] }, 240);
          })()
        );
      } else {
        t.along(t.add(box, '<i class="hu"></i>'), main, 2500, { to: 0.96, fade: true });
        if (++people % 3 === 0) {
          t.go(visitors, { transform: ['none', 'translateY(-2px)', 'none'] }, 260, { delay: 2300 });
        }
      }
      await t.wait(narrow ? 760 : 430);
    }
    await t.wait(2700);
    t.go(parked, { opacity: [0, 1] }, 400);
    await t.wait(400);
  },
};

/* ── agents using the site's own tools ───────────────────────── */

const CALLS = AGENT_TOOLS.map(a => Math.round(VISITORS_30 * a[1]));

export const webmcp: SceneSpec = {
  className: 'box',
  label:
    'An agent on the site calls check_availability and create_booking, and each call is counted.',
  View: () => (
    <>
      <div className="say">
        <p>Book a table on Friday</p>
      </div>
      {AGENT_TOOLS.map(([name], i) => (
        <div key={name} className="tl">
          <span className="tk">
            <Check className="i" />
          </span>
          <code>{name}</code>
          <b className="num">{whole(CALLS[i])}</b>
        </div>
      ))}
    </>
  ),
  async run(t) {
    const rows = t.qq('.tl').map(e => ({ e, tick: t.q('svg', e), value: t.q('b', e) }));
    const said = t.q('.say p');
    const used = [1, 2];
    t.go(said, { opacity: [1, 0] }, 200);
    t.go(
      rows.map(r => r.tick),
      { opacity: [1, 0] },
      250
    );
    used.forEach(i => t.text(rows[i].value, whole(CALLS[i] - 1)));
    await t.wait(500);
    t.go(said, { opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, 400);
    await t.wait(900);
    for (const i of used) {
      const { e, tick, value } = rows[i];
      t.toggle(e, 'on');
      await t.wait(800);
      t.go(tick, { opacity: [0, 1], transform: ['scale(.4)', 'none'] }, 300);
      t.text(value, whole(CALLS[i]));
      t.go(value, { transform: ['translateY(-5px)', 'none'] }, 260);
      await t.wait(500);
      t.toggle(e, 'on', false);
    }
    t.go(rows[0].tick, { opacity: [0, 1] }, 300);
    await t.wait(300);
  },
};

/* ── links, files, broken addresses ──────────────────────────── */

const LINKS: [text: string, target: string, share: number, icon: LucideIcon][] = [
  ['Star us on GitHub', 'github.com/fernway/sdk', 0.021, ExternalLink],
  ['Brand kit', '/files/brand-kit.zip', 0.008, Download],
  ['An old link', '/templates, not found', 0.0021, FileX],
];
const CLICKS = LINKS.map(l => Math.round(VISITORS_30 * l[2]));

export const links: SceneSpec = {
  className: 'box lks',
  label: 'Clicks on a link to GitHub, a file download and a broken address are each counted.',
  View: () => (
    <>
      <div className="lkp">
        {LINKS.map(l => (
          <span key={l[0]}>{l[0]}</span>
        ))}
      </div>
      <div>
        {LINKS.map(([, target, , Icon], i) => (
          <div key={target} className="tl">
            <span className="soft">
              <Icon className="i" />
            </span>
            <span className="trunc">{target}</span>
            <b className="num">{whole(CLICKS[i])}</b>
          </div>
        ))}
      </div>
    </>
  ),
  async run(t) {
    const words = t.qq('.lkp span');
    const rows = t.qq('.tl');
    rows.forEach((e, i) => t.text(t.q('b', e), whole(CLICKS[i] - 1)));
    await t.wait(300);
    for (let i = 0; i < words.length; i++) {
      const value = t.q('b', rows[i]);
      await t.point(words[i], 520);
      t.toggle(words[i], 'on');
      const a = t.at(words[i]);
      const b = t.at(value);
      const dot = t.add(t.el, '<i class="pk"></i>');
      t.go(
        dot,
        {
          transform: [`translate(${a.cx}px,${a.cy}px)`, `translate(${b.cx}px,${b.cy}px)`],
          opacity: [1, 1],
        },
        480
      );
      await t.wait(470);
      t.go(dot, { opacity: [1, 0] }, 120);
      t.text(value, whole(CLICKS[i]));
      t.toggle(rows[i], 'on');
      await t.wait(380);
      t.toggle([words[i], rows[i]], 'on', false);
    }
    t.hidePointer();
  },
};
