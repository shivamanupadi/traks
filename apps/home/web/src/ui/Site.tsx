import { createContext, useContext, useState, type ReactElement, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { Menu as MenuIcon } from 'lucide-react';
import { ContactModal } from '@/contact/ContactModal';
import { GITHUB_URL, useLatestVersion } from '@/lib/config';
import { EVENTS, track } from '@/lib/track';
import { Dialog } from './Dialog';
import { Logo } from './Logo';

type ContactFrom = 'nav' | 'section' | 'footer';

const ContactContext = createContext<(from: ContactFrom) => void>(() => undefined);
/** Opens the contact dialog; call it with where the button is. */
export const useContact = (): ((from: ContactFrom) => void) => useContext(ContactContext);

/** A link to a landing page section: scrolls when already there. */
function SectionLink({
  id,
  className,
  onClick,
  children,
}: {
  id: string;
  className?: string;
  onClick?: () => void;
  children: ReactNode;
}): ReactElement {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <a
      href={`/#${id}`}
      className={className}
      onClick={e => {
        onClick?.();
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (pathname !== '/') {
          void navigate({ to: '/', hash: id });
          return;
        }
        history.replaceState(history.state, '', `#${id}`);
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }}
    >
      {children}
    </a>
  );
}

const GitHubLink = ({ className }: { className?: string }): ReactElement => (
  <a className={className} href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
    GitHub
  </a>
);

function Header({ home }: { home: boolean }): ReactElement {
  const contact = useContact();
  const [menu, setMenu] = useState(false);
  const close = (): void => setMenu(false);
  // The event means "a Deploy button on the landing page".
  const deployed = (): void => {
    if (home) track(EVENTS.CTA_DEPLOY, { from: 'nav' });
  };
  return (
    <>
      <header className="top">
        <div className="wrapx">
          <Link className="brand" to="/" aria-label="Traks home">
            <Logo />
            Traks
          </Link>
          <SectionLink className="nl" id="features">
            Features
          </SectionLink>
          <Link className="nl" to="/docs">
            Docs
          </Link>
          <SectionLink className="nl" id="cost">
            Cost
          </SectionLink>
          <Link className="nl" to="/changelog">
            Changelog
          </Link>
          <GitHubLink className="nl" />
          <button className="nl" onClick={() => contact('nav')}>
            Contact
          </button>
          <Link className="btn pri" to="/deploy" onClick={deployed}>
            Deploy
          </Link>
          <button className="ib burger" onClick={() => setMenu(true)} aria-label="Menu">
            <MenuIcon className="i" />
          </button>
        </div>
      </header>
      {menu && (
        <Dialog title="Menu" onClose={close}>
          <SectionLink className="nl" id="features" onClick={close}>
            Features
          </SectionLink>
          <Link className="nl" to="/docs" onClick={close}>
            Docs
          </Link>
          <SectionLink className="nl" id="cost" onClick={close}>
            Cost
          </SectionLink>
          <Link className="nl" to="/changelog" onClick={close}>
            Changelog
          </Link>
          <Link className="nl" to="/update">
            Update your instance
          </Link>
          <Link className="nl" to="/destroy">
            Destroy an instance
          </Link>
          <GitHubLink className="nl" />
          <button
            className="nl"
            onClick={() => {
              close();
              contact('nav');
            }}
          >
            Contact
          </button>
          <Link className="btn pri full" to="/deploy" onClick={deployed}>
            Deploy to Cloudflare
          </Link>
        </Dialog>
      )}
    </>
  );
}

function Footer(): ReactElement {
  const contact = useContact();
  const version = useLatestVersion();
  return (
    <footer className="foot">
      <div className="wrapx cols">
        <div>
          <Link className="brand" to="/">
            <Logo />
            Traks
          </Link>
          <p className="soft">
            Open source under the MIT license.
            <br />
            {version && (
              <>
                <Link className="lk" to="/changelog">
                  Version {version}
                </Link>
                .{' '}
              </>
            )}
            Made by{' '}
            <a
              className="lk"
              href="https://papermint.studio?ref=traks"
              target="_blank"
              rel="noopener noreferrer"
            >
              Papermint Studio
            </a>
            .
          </p>
        </div>
        <div>
          <h3>Your instance</h3>
          <ul>
            <li>
              <Link to="/deploy">Deploy</Link>
            </li>
            <li>
              <Link to="/update">Update</Link>
            </li>
            <li>
              <Link to="/destroy">Destroy</Link>
            </li>
          </ul>
        </div>
        <div>
          <h3>Learn</h3>
          <ul>
            <li>
              <Link to="/docs">Docs</Link>
            </li>
            <li>
              <Link to="/docs/$topic" params={{ topic: 'privacy' }}>
                Privacy
              </Link>
            </li>
            <li>
              <Link to="/changelog">Changelog</Link>
            </li>
          </ul>
        </div>
        <div>
          <h3>Reach us</h3>
          <ul>
            <li>
              <button onClick={() => contact('footer')}>Contact</button>
            </li>
            <li>
              <GitHubLink />
            </li>
            <li>
              <a href={`${GITHUB_URL}/issues`} target="_blank" rel="noopener noreferrer">
                Report a bug
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

/** Header, footer and the contact dialog around every page but the wizard. */
export function Site({
  home = false,
  banner,
  children,
}: {
  home?: boolean;
  banner?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const [contactOpen, setContactOpen] = useState(false);
  return (
    <ContactContext.Provider
      value={from => {
        setContactOpen(true);
        track(EVENTS.CONTACT_OPEN, { from });
      }}
    >
      {banner}
      <Header home={home} />
      {children}
      <Footer />
      {contactOpen && <ContactModal onClose={() => setContactOpen(false)} />}
    </ContactContext.Provider>
  );
}
