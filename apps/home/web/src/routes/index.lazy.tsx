import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createLazyFileRoute, Link } from '@tanstack/react-router';
import { Pause, Play as PlayIcon } from 'lucide-react';
import { Ask } from '@/home/Ask';
import { Skyline } from '@/home/bits';
import { Cost } from '@/home/Cost';
import { Dashboard } from '@/home/Dashboard';
import { Install } from '@/home/Install';
import { addScene, setPaused } from '@/home/player';
import { bots, event, funnel, links, source, webmcp } from '@/home/scenes/measure';
import {
  KeptTable,
  palette,
  path,
  runKept,
  share,
  team,
  theme,
  update,
} from '@/home/scenes/product';
import { Play } from '@/home/scenes/Scene';
import { filter, flow, live, range } from '@/home/scenes/traffic';
import { EVENTS, track } from '@/lib/track';
import { MoreApps } from '@/papermint/MoreApps';
import { Dialog } from '@/ui/Dialog';
import { Site, useContact } from '@/ui/Site';

export const Route = createLazyFileRoute('/')({
  component: LandingPage,
});

/** One heading, one line, and what it is about. */
function Head({
  title,
  className = '',
  children,
}: {
  title: string;
  className?: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <div className={`shd ${className}`}>
      <h2>{title}</h2>
      {children && <p className="lead">{children}</p>}
    </div>
  );
}

/** `view` is what the section is called in the section_view event. */
function Section({
  id,
  view,
  className = '',
  children,
}: {
  id?: string;
  view?: string;
  className?: string;
  children: ReactNode;
}): ReactElement {
  return (
    <section className={`sec ${className}`} id={id} data-view={view}>
      <div className="wrapx">{children}</div>
    </section>
  );
}

function PauseButton(): ReactElement {
  const [paused, set] = useState(false);
  useEffect(() => () => setPaused(false), []);
  const Icon = paused ? PlayIcon : Pause;
  return (
    <button
      className="btn s"
      onClick={() => {
        set(!paused);
        setPaused(!paused);
      }}
    >
      <Icon className="i" />
      {paused ? 'Play motion' : 'Pause motion'}
    </button>
  );
}

function Kept(): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => addScene(ref.current!, runKept), []);
  return (
    <div className="keep" ref={ref}>
      <KeptTable />
    </div>
  );
}

/** How far down the page visitors get: one event per section, the first time
 *  at least a third of it is on screen. */
function useSectionViews(): void {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          track(EVENTS.SECTION_VIEW, { section: (entry.target as HTMLElement).dataset.view! });
        }
      },
      { threshold: 0.33 }
    );
    document.querySelectorAll('[data-view]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}

function LandingPage(): ReactElement {
  useSectionViews();
  return (
    <Site home banner={<MoreApps />}>
      <main>
        <Hero />

        <Section id="features" view="features">
          <div className="shr">
            <Head title="Watch people arrive">
              The map and the lists move the moment someone opens a page.
            </Head>
            <PauseButton />
          </div>
          <Play scene={live} />
          <p className="soft sm under">
            Everything that moves on this page uses the same sample data as the dashboard above.
          </p>
        </Section>

        <Section>
          <div className="p57">
            <Head title="Any dates, next to the ones before">
              Pick two days. Every bar carries a mark for the period before it, and the link
              remembers your choice.
            </Head>
            <Play scene={range} />
          </div>
        </Section>

        <Section>
          <Head title="Follow the path people take" className="mid">
            Choose a page to see what led there and where it led.
          </Head>
          <Play scene={flow} />
        </Section>

        <Section>
          <Head title="Click a row and everything follows">
            Sources, pages, places, devices, UTM tags or event properties. Keep the ones you use as
            segments.
          </Head>
          <Play scene={filter} />
        </Section>

        <Section>
          <div className="p64">
            <div>
              <Head title="Which campaign brought signups" className="h3" />
              <Play scene={source} />
            </div>
            <div>
              <Head title="Name an event, make it a goal" className="h3" />
              <Play scene={event} />
            </div>
          </div>
        </Section>

        <Section className="band">
          <Head title="See where they give up">Each dot is one session in a hundred.</Head>
          <Play scene={funnel} />
        </Section>

        <Section>
          <div className="p73">
            <div>
              <Head title="Bots take another line">
                Search crawlers, AI crawlers and scrapers are named and counted, never as people.
              </Head>
              <Play scene={bots} />
            </div>
            <div>
              <Head title="Agents on your site" className="h3">
                Their WebMCP tool calls are counted too.
              </Head>
              <Play scene={webmcp} />
            </div>
          </div>
        </Section>

        <section className="sec" id="agents" data-view="agents">
          <Ask />
        </section>

        <Section>
          <div className="p75">
            <div>
              <Head title="Share it, or keep it to yourself" className="h3">
                A public page shows traffic. You choose what else.
              </Head>
              <Play scene={share} />
            </div>
            <div>
              <Head title="Bring your team" className="h3">
                Invite by link, one workspace at a time.
              </Head>
              <Play scene={team} />
            </div>
          </div>
          <div className="p57 b">
            <div>
              <Head title="Jump anywhere" className="h3" />
              <Play scene={palette} />
            </div>
            <div>
              <Head title="Light or dark" className="h3" />
              <Play scene={theme} />
            </div>
          </div>
        </Section>

        <Section id="install" view="how">
          {/* The section was called "how" before; old links still land here. */}
          <span id="how" />
          <Head title="One script tag to install">It is 1.5 KB and loads after your page.</Head>
          <div className="p64 it0">
            <Install />
            <div className="lkw">
              <h3>Counted without more code</h3>
              <p className="soft sm">
                Broken addresses need one attribute, <code>data-404</code>, on your 404 page.
              </p>
              <Play scene={links} />
            </div>
          </div>
        </Section>

        <Section id="privacy">
          <Head title="What is kept about a visit">
            Enough to count people and pages. Not enough to know who anyone is.
          </Head>
          <Kept />
        </Section>

        <Section id="account">
          <Head title="Everything runs in your account">
            There is no server to look after, and traks.dev keeps no record of your instance.
          </Head>
          <Play scene={path} />
          <div className="p57 b">
            <div>
              <Head title="Update when you want to" className="h3" />
              <p className="soft">
                One click on traks.dev. Your data and settings stay. If you leave,{' '}
                <Link className="lk" to="/destroy">
                  take it all down
                </Link>{' '}
                from the same place.
              </p>
            </div>
            <Play scene={update} />
          </div>
        </Section>

        <Section id="cost" view="cost">
          <h2>You pay Cloudflare, not us</h2>
          <p className="lead">
            It stays at $5 a month until roughly a million pageviews and climbs slowly to about 6
            million. After that, live counting is most of the bill. Pick your traffic.
          </p>
          <Cost />
        </Section>

        <End />
      </main>
    </Site>
  );
}

function Hero(): ReactElement {
  const [film, setFilm] = useState(false);
  return (
    <section className="hero">
      <div className="wrapx hh">
        <h1>Web analytics in your own Cloudflare account</h1>
        <div>
          <p>
            See who visits, where they came from and what they did. No cookies, no consent banner,
            and nobody else holds the data. Free and open source.
          </p>
          <div className="row wrap">
            <Link
              className="btn pri"
              to="/deploy"
              onClick={() => track(EVENTS.CTA_DEPLOY, { from: 'hero' })}
            >
              Deploy to Cloudflare
            </Link>
            <button
              className="btn"
              onClick={() => {
                setFilm(true);
                track(EVENTS.FILM_PLAY);
              }}
            >
              <PlayIcon className="i" />
              Watch the film, 1:02
            </button>
          </div>
        </div>
      </div>
      <div className="stage">
        <Skyline />
        <div className="wrapx">
          <p className="cap">This is the dashboard, with sample data. Click anything.</p>
          <Dashboard />
        </div>
      </div>
      {film && (
        <Dialog title="The film" wide onClose={() => setFilm(false)}>
          <video
            className="film"
            src="/traks-film.mp4"
            poster="/traks-film-poster.jpg"
            controls
            autoPlay
            playsInline
            onEnded={() => track(EVENTS.FILM_END)}
          />
        </Dialog>
      )}
    </section>
  );
}

function End(): ReactElement {
  const contact = useContact();
  return (
    <section className="end" id="contact" data-view="contact">
      <div className="wrapx">
        <h2>See who is on your site today</h2>
        <div className="row wrap">
          <Link
            className="btn"
            to="/deploy"
            onClick={() => track(EVENTS.CTA_DEPLOY, { from: 'cta' })}
          >
            Deploy to Cloudflare
          </Link>
          <button className="btn g" onClick={() => contact('section')}>
            Ask us something
          </button>
        </div>
      </div>
      <Skyline seed={3} />
    </section>
  );
}
