import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { INSTALL_GUIDES } from '@traks/shared';
import { EXAMPLE_COLLECT_URL } from '@/lib/config';
import { MCP_COMMAND, MCP_TOOLS } from '@/lib/mcp';
import { CodeBlock } from '@/ui/Code';
import { PLAUSIBLE_SNIPPET } from './toc';
import { A, Note, Steps } from './ui';

export interface Topic {
  lead: string;
  Body: () => ReactElement;
}

/** The text of every docs page, by the id used in TOC and the address. */
export const TOPICS: Record<string, Topic> = {
  before: {
    lead: 'Traks runs inside your own Cloudflare account. You need two things, and a third if you want your own address.',
    Body: () => (
      <>
        <ul>
          <li>
            <strong>The Workers Paid plan</strong>, $5 a month. Traks uses Durable Objects, R2,
            Pipelines and R2 SQL. The $5 covers millions of events;{' '}
            <Link className="lk" to="/" hash="cost">
              see what your traffic costs
            </Link>
            .
          </li>
          <li>
            <strong>R2 turned on.</strong> If you have never used it, open R2 in the Cloudflare
            dashboard once and accept the terms. It asks for a payment method even though storage is
            free at this scale.
          </li>
          <li>
            <strong>A domain on Cloudflare</strong>, if you want one. Without it your dashboard
            lives on a <code>workers.dev</code> address, which works fine. With it you pick a
            subdomain such as <code>analytics.your-domain.com</code>, and the DNS record and
            certificate are made for you.
          </li>
        </ul>
        <Note>
          You never create anything by hand. The wizard makes every resource, and{' '}
          <A to="/destroy">destroy</A> removes them again.
        </Note>
      </>
    ),
  },

  deploy: {
    lead: 'Open traks.dev/deploy in a browser. There is nothing to install or clone, and it takes about two minutes.',
    Body: () => (
      <Steps
        items={[
          {
            title: 'Sign in with Cloudflare',
            body: 'Approve the permissions on Cloudflare’s own screen. The access ends within the hour and is never stored. If you would rather not sign in, choose Use a token instead: the button opens Cloudflare with the right permissions already picked.',
          },
          {
            title: 'Paste the storage token',
            body: 'One token lets your instance read its own history. It stays with your instance. The button opens Cloudflare with the permissions already picked. Choose Continue to summary, then Create Token, and paste the token value, not the token ID. It is checked right away.',
          },
          {
            title: 'Name it and pick an address',
            body: (
              <p>
                The name is <code>traks</code> unless you run several. Choose a workers.dev address
                or one of your domains. The dashboard goes on the subdomain you pick and the tracker
                beside it, for example <code>analytics-collect.your-domain.com</code>.
              </p>
            ),
          },
          {
            title: 'Watch it run',
            body: 'Each step is shown as it happens and the result is tested at the end. If it is interrupted, come back to the same page, enter your tokens again and deploy. Whatever exists already is used again.',
          },
          {
            title: 'Open your Traks',
            body: 'The last screen has your address, and opens it with a one-time code so you can create the owner account.',
          },
        ]}
      />
    ),
  },

  claim: {
    lead: 'A new instance has no users. The first person to sign up owns it, and only the deploy page can let them.',
    Body: () => (
      <>
        <p>
          Use the <strong>Open your Traks</strong> button on the last deploy screen. It carries a
          one-time code, so somebody who merely finds your address cannot take the instance first.
        </p>
        <p>
          If you signed in with Cloudflare, sign up with that same email. It is set as the owner.
          Once the first account exists, sign-ups close and everyone else{' '}
          <A to="/docs/team">joins by invitation</A>.
        </p>
        <p>
          Lost the link? <A to="/update">Run Update</A> on the instance and you get a new code.
        </p>
        <Note>
          Accounts live in your own instance. There is no Traks account, and traks.dev never sees
          your password.
        </Note>
      </>
    ),
  },

  site: {
    lead: 'Sites live in a workspace. Your first one was made when you created the owner account.',
    Body: () => (
      <Steps
        items={[
          {
            title: 'Choose Add site',
            body: (
              <p>
                Give it a name and the domain visitors use, such as <code>example.com</code>. Its
                subdomains are included.
              </p>
            ),
          },
          {
            title: 'Pick a time zone',
            body: 'Days and hours in the dashboard follow it, daylight saving included. You can change it later for one site or the whole workspace.',
          },
          {
            title: 'Copy the snippet',
            body: 'Your site key is already filled in. You can get the snippet again from Install on the site page.',
          },
        ]}
      />
    ),
  },

  install: {
    lead: 'One script tag in the head of every page. 1.5 KB compressed, no cookies, no build step.',
    Body: () => (
      <>
        <CodeBlock
          title="Every page, inside <head>"
          code={`<script>window.traks=window.traks||function(){(window.traks.q=window.traks.q||[]).push(arguments)}</script>\n<script defer data-site="YOUR_SITE_KEY" src="${EXAMPLE_COLLECT_URL}/t.js"></script>`}
        />
        <p>
          The first line is optional. It holds any <code>traks()</code> calls made before the script
          has loaded, then sends them in order. Your dashboard shows this snippet with your own key
          and address filled in.
        </p>
        <h2>Your site is built with</h2>
        <div className="stacks">
          {INSTALL_GUIDES.map(g => (
            <Link key={g.slug} className="btn s" to="/docs/install/$slug" params={{ slug: g.slug }}>
              {g.name}
            </Link>
          ))}
        </div>
        <h2>Counted without any more code</h2>
        <ul>
          <li>Pageviews, including page changes in single-page apps</li>
          <li>Where the visit came from, UTM tags, country, region and city</li>
          <li>Browser, system, device type and screen size</li>
          <li>How long the tab was visible, and bounce rate</li>
          <li>Clicks on outbound links, and file downloads. Both work as goals</li>
        </ul>
        <h2>Two optional attributes</h2>
        <ul>
          <li>
            <code>data-hash</code> for routers that use <code>#/route</code>, so the route becomes
            part of the path.
          </li>
          <li>
            <code>data-404</code> on the snippet in your 404 page, to record broken addresses as a{' '}
            <code>404</code> event. Open that event to see which ones.
          </li>
        </ul>
      </>
    ),
  },

  verify: {
    lead: 'Put your site live with the snippet, then open it in a normal browser tab.',
    Body: () => (
      <>
        <p>
          Your visit shows up within a few seconds, under Live now and in Today. Longer periods are
          read from storage and refreshed every few minutes.
        </p>
        <h2>If nothing shows up</h2>
        <ul>
          <li>
            <strong>The domain does not match.</strong> A site key only accepts visits from the
            domain you entered, its subdomains and localhost. Check it in Site settings.
          </li>
          <li>
            <strong>An ad blocker stopped it.</strong> Try a private window with extensions off.
          </li>
          <li>
            <strong>It looked like a bot.</strong> Headless browsers, Lighthouse and known crawlers
            are never counted as visitors. Use a real browser.
          </li>
          <li>
            <strong>The snippet is not on the live page.</strong> View the page source and look for{' '}
            <code>t.js</code>.
          </li>
        </ul>
      </>
    ),
  },

  plausible: {
    lead: 'Your collector understands Plausible’s events. Point them at your own address and keep the rest.',
    Body: () => (
      <>
        <Steps
          items={[
            {
              title: 'Add the site in Traks',
              body: (
                <p>
                  Use the exact domain in your Plausible snippet’s <code>data-domain</code>. That is
                  how events find the site, so no site key is needed.
                </p>
              ),
            },
            {
              title: 'Send the events to your collector',
              body: (
                <>
                  <p>
                    Add a <code>data-api</code> attribute to the snippet you have. For events sent
                    from a server, change the address in your SDK to the same{' '}
                    <code>/api/event</code>.
                  </p>
                  <CodeBlock title="Your page" code={PLAUSIBLE_SNIPPET} />
                </>
              ),
            },
          ]}
        />
        <p className="after">
          UTM tags, custom events, revenue amounts and properties carry over. Visits and bounce rate
          will be close to Plausible’s, not identical, because Traks works out sessions from
          30-minute gaps.
        </p>
        <Note>
          Old Plausible data is not imported; your history starts on the day you switch. For
          outbound links, downloads and 404s, move to the <A to="/docs/install">Traks snippet</A>{' '}
          when it suits you.
        </Note>
      </>
    ),
  },

  events: {
    lead: 'Record anything that matters, from anywhere in your code.',
    Body: () => (
      <>
        <CodeBlock
          title="JavaScript"
          code={`window.traks(name, props?, value?)\n\ntraks('signup', { plan: 'pro' });\ntraks('purchase', { sku: 'T100' }, 49.99);`}
        />
        <ul>
          <li>
            <code>name</code> is a short phrase in snake_case.
          </li>
          <li>
            <code>props</code> is a flat set of details you can filter by, and use in goals and
            funnels. Use few distinct values: a plan name, not a user id.
          </li>
          <li>
            <code>value</code> is an optional number, added up per event in the dashboard.
          </li>
        </ul>
      </>
    ),
  },

  goals: {
    lead: 'All set up from the dashboard. No code changes.',
    Body: () => (
      <>
        <p>
          <strong>Goals</strong> turn an event or a page visit into a conversion rate. A page goal
          can cover a whole section, such as <code>/blog/*</code>. An event goal can ask for a
          detail, such as <code>plan = pro</code>. Outbound clicks, downloads and 404s work too.
        </p>
        <p>
          <strong>Funnels</strong> put two to eight steps in order and show how many sessions reach
          each one.
        </p>
        <p>
          <strong>Filters</strong>: click any row to filter everything by it. Filters add up and
          live in the address, so a filtered view is a link you can share. Save a set of them as a
          segment, and delete it from Site settings.
        </p>
        <p>
          <strong>Properties</strong>: open an event and click one of its details to see only the
          visits that carried it. You can combine up to five, and they are saved with segments.
        </p>
        <CodeBlock
          title="In a link"
          code={`?props={"spaceid":"organizer-123","eventid":"event-456"}`}
        />
        <p>
          <strong>Dates</strong>: pick any span of whole days in the site’s time zone. It is part of
          the link too.
        </p>
        <CodeBlock title="In a link" code="?period=2026-03-01..2026-03-15" />
        <Note>
          A custom range that includes today runs a few minutes behind the live numbers. Public
          pages offer the preset periods only.
        </Note>
      </>
    ),
  },

  team: {
    lead: 'Workspaces group sites. Being a member decides who sees what.',
    Body: () => (
      <>
        <p>
          Owners open <strong>Members</strong> and invite by email. Your instance does not send
          mail, so copy the link and pass it on yourself. It works only for that address and ends
          after seven days.
        </p>
        <p>
          <strong>Owners</strong> manage sites, goals and invitations. <strong>Members</strong> see
          dashboards and cannot change them.
        </p>
      </>
    ),
  },

  agents: {
    lead: 'An MCP server and a REST API, behind the same permissions as the dashboard.',
    Body: () => (
      <>
        <Steps
          items={[
            {
              title: 'Make a token',
              body: 'Name it and choose what it can do: read, or also create and edit goals and funnels. It belongs to one workspace, is shown once, and can be revoked.',
            },
            {
              title: 'Connect your agent',
              body: (
                <>
                  <CodeBlock title="Claude Code" code={MCP_COMMAND} />
                  <p>Any MCP client that can use HTTP and a bearer header works the same way.</p>
                </>
              ),
            },
            {
              title: 'Give it the skill',
              body: (
                <p>
                  Your dashboard makes a <code>SKILL.md</code> with your addresses filled in. Put it
                  in your agent’s skills folder and it knows how to add the snippet, name events and
                  create goals.
                </p>
              ),
            },
          ]}
        />
        <h2>Tools</h2>
        <p className="tools">
          {MCP_TOOLS.map(t => (
            <code key={t}>{t}</code>
          ))}
        </p>
        <p>
          Tools that take a <code>period</code> accept a preset such as <code>7d</code>, or a range
          such as <code>2026-03-01..2026-03-15</code>. Analytics calls also take the{' '}
          <A to="/docs/goals">property filter</A>. The same token works for REST calls under{' '}
          <code>/api</code>. A token can never make other tokens or manage people.
        </p>
      </>
    ),
  },

  update: {
    lead: 'Your instance does not update itself. You decide when.',
    Body: () => (
      <>
        <p>
          When a new version is out, the dashboard says so and links to{' '}
          <A to="/update">traks.dev/update</A>. Sign in with Cloudflare and press Update next to
          your instance. Your data and settings stay. It asks for a storage token only if part of
          the instance’s storage has to be repaired.
        </p>
        <p>
          The update page lists what each version changes. Every version is in the{' '}
          <A to="/changelog">changelog</A>.
        </p>
      </>
    ),
  },

  destroy: {
    lead: 'Everything the wizard made, it can take away.',
    Body: () => (
      <>
        <p>
          <A to="/destroy">traks.dev/destroy</A> lists exactly what will be deleted and asks you to
          type the instance name.
        </p>
        <p>
          Emptying the bucket with your recorded visits takes a storage token, because signing in
          alone cannot delete stored files. You can go on without one: everything else is removed,
          and the bucket stays and keeps costing R2 storage until you delete it yourself.
        </p>
      </>
    ),
  },

  privacy: {
    lead: 'What is collected, and what is not.',
    Body: () => (
      <ul>
        <li>
          No cookies and nothing stored in the browser that outlives the tab, so no consent banner
          is needed.
        </li>
        <li>
          Visitors are counted with a scrambled id that changes every day. The same person cannot be
          linked across days.
        </li>
        <li>
          IP addresses are used in memory to find a place, then dropped. The query string of the
          page someone came from is removed before anything is stored.
        </li>
        <li>Known bots and crawlers are counted apart from people.</li>
        <li>
          All data is in your Cloudflare account. traks.dev keeps no record of your instance. It
          only holds the progress of a deploy, update or destroy, and wipes it within a day.
        </li>
      </ul>
    ),
  },
};
