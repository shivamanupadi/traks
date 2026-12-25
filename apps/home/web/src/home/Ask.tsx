import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { MCP_COMMAND, MCP_TOOLS } from '@/lib/mcp';
import { CodeBlock } from '@/ui/Code';
import { Meter, Spark } from './bits';
import { addScene, type Scene } from './player';
import { BOTS, FUNNEL, VISITORS_30, fmt, pageName, pct, series, totals, type View } from './sample';

const WEEK: View = { period: '7d', filters: {} };
const AI_BOTS = BOTS.filter(b => b[1] === 'ai');

const Meters = ({ rows }: { rows: [string, string, number][] }): ReactElement => (
  <div className="meters sm">
    {rows.map(([name, value, share]) => (
      <div key={name}>
        <div className="row apart">
          <span>{name}</span>
          <b className="num">{value}</b>
        </div>
        <Meter share={share} />
      </div>
    ))}
  </div>
);

const QUESTIONS: { ask: string; tool: string; args: string; answer: ReactNode }[] = [
  {
    ask: 'How is the pricing page doing this week?',
    tool: 'get_stats',
    args: '{ siteId, period: "7d" }',
    answer: (
      <>
        <p>
          {fmt(totals(WEEK).visitors * 0.17)} people saw /pricing in the last 7 days, against{' '}
          {fmt(totals(WEEK, 1).visitors * 0.17)} the week before. That is 17% of everyone who
          visited, and today is not over yet.
        </p>
        <Spark values={series(WEEK).map(p => (p.value / 2400) * 100)} />
      </>
    ),
  },
  {
    ask: 'Where do people give up before paying?',
    tool: 'get_funnel_stats',
    args: '{ siteId, funnelId, period: "30d" }',
    answer: (
      <>
        <p>
          After signing up. {pct((1 - FUNNEL.rates[4] / FUNNEL.rates[3]) * 100)} of sessions that
          reach signup end before a purchase. The steps before that lose less.
        </p>
        <Meters
          rows={FUNNEL.steps.map((s, i) => [
            pageName(s),
            pct(FUNNEL.rates[i] * 100),
            FUNNEL.rates[i],
          ])}
        />
      </>
    ),
  },
  {
    ask: 'Which AI crawlers read my docs?',
    tool: 'get_bot_stats',
    args: '{ siteId, period: "30d" }',
    answer: (
      <>
        <p>
          Three came by in the last 30 days. GPTBot asked for the most pages. None of them count as
          visitors.
        </p>
        <Meters
          rows={AI_BOTS.map(([name, , share]) => [
            name,
            fmt(VISITORS_30 * 0.3 * share),
            share / AI_BOTS[0][2],
          ])}
        />
      </>
    ),
  },
  {
    ask: 'Track Team signups as a goal',
    tool: 'create_goal',
    args: '{ siteId, name: "Team signups", type: "event", target: "signup", propKey: "plan", propValue: "team" }',
    answer: (
      <p>
        Done. “Team signups” counts every signup event where plan is team. It is on your Goals page
        now.
      </p>
    ),
  },
];

const answering: Scene = {
  once: true,
  lead: 250,
  async run(t) {
    const question = t.q('.say p');
    const call = t.q('.call');
    const answer = t.q('.ans');
    const text = question.textContent ?? '';
    question.style.minHeight = `${question.offsetHeight}px`;
    t.go([call, answer], { opacity: [1, 0] }, 120);
    await t.type(question, text, 30);
    await t.wait(350);
    t.go(call, { opacity: [0, 1], transform: ['translateX(-8px)', 'none'] }, 350);
    t.toggle(call, 'wk');
    await t.wait(1000);
    t.toggle(call, 'wk', false);
    t.go(answer, { opacity: [0, 1] }, 350);
    t.go(t.qq('.sp i', answer), { transform: ['scaleY(0)', 'none'] }, 520, { gap: 60, delay: 150 });
    t.go(t.qq('.meter i', answer), { transform: ['scaleX(0)', 'none'] }, 800, {
      gap: 110,
      delay: 150,
    });
  },
};

/** One exchange. Keyed by question, so each one mounts and plays afresh. */
function Exchange({ q }: { q: (typeof QUESTIONS)[number] }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => addScene(ref.current!, answering), []);
  return (
    <div className="panel" ref={ref}>
      <div className="say">
        <p>{q.ask}</p>
      </div>
      <p className="call">
        <b>{q.tool}</b> {q.args}
      </p>
      <div className="ans">{q.answer}</div>
    </div>
  );
}

export function Ask(): ReactElement {
  const [at, setAt] = useState(0);
  return (
    <div className="wrapx two">
      <div>
        <h2>Or skip the dashboard and ask</h2>
        <p className="lead">
          Every instance has an MCP server. Give Claude Code, Cursor or any other MCP client an API
          token, and it can read your numbers and set up goals and funnels.
        </p>
        <div className="pick" role="group" aria-label="Example questions">
          {QUESTIONS.map((q, i) => (
            <button key={q.ask} aria-pressed={i === at} onClick={() => setAt(i)}>
              {q.ask}
            </button>
          ))}
        </div>
        <details>
          <summary>
            <ChevronRight className="i" />
            All {MCP_TOOLS.length} tools
          </summary>
          <p className="mono soft sm">{MCP_TOOLS.join(', ')}</p>
        </details>
      </div>
      <div className="gap20">
        <Exchange key={at} q={QUESTIONS[at]} />
        <CodeBlock title="Connect Claude Code" code={MCP_COMMAND} />
      </div>
    </div>
  );
}
