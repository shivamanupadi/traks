import type { ReactElement, ReactNode } from 'react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { ChevronsUpDown } from 'lucide-react';
import { useTitle } from '@/lib/title';
import { Menu } from '@/ui/Menu';
import { DOC_GROUPS } from './toc';

const PAGES = DOC_GROUPS.flatMap(g => g.pages);

/** The current docs path without a trailing slash. */
export function useDocPath(): string {
  return useLocation().pathname.replace(/\/+$/, '');
}

export function Sidebar(): ReactElement {
  return (
    <nav className="toc" aria-label="Docs">
      {DOC_GROUPS.map(g => (
        <div key={g.label}>
          <h3>{g.label}</h3>
          {g.pages.map(p => (
            <Link key={p.to} to={p.to} activeOptions={{ exact: true }}>
              {p.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** Narrow screens: a menu instead of the sidebar. */
export function JumpMenu(): ReactElement {
  const here = useDocPath();
  const navigate = useNavigate();
  return (
    <Menu
      className="in tocm"
      value={here}
      groups={DOC_GROUPS.map(g => ({
        label: g.label,
        items: g.pages.map(p => ({ value: p.to, label: p.label })),
      }))}
      onSelect={to => void navigate({ to })}
    >
      <span>{PAGES.find(p => p.to === here)?.label ?? 'All docs'}</span>
      <ChevronsUpDown className="i" />
    </Menu>
  );
}

/** One docs page: heading, lead, body, and the pages before and after. */
export function Article({
  title,
  lead,
  children,
}: {
  title: string;
  lead: ReactNode;
  children: ReactNode;
}): ReactElement {
  useTitle(title);
  const here = useDocPath();
  const at = PAGES.findIndex(p => p.to === here);
  const before = PAGES[at - 1];
  const next = at < 0 ? undefined : PAGES[at + 1];
  return (
    <>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      <div className="body">{children}</div>
      <div className="pn">
        {before ? (
          <Link className="lk" to={before.to}>
            {before.label}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link className="lk" to={next.to}>
            Next: {next.label}
          </Link>
        ) : (
          <Link className="lk" to="/deploy">
            Deploy Traks
          </Link>
        )}
      </div>
    </>
  );
}

export function Steps({ items }: { items: { title: string; body?: ReactNode }[] }): ReactElement {
  return (
    <ol className="num0">
      {items.map(s => (
        <li key={s.title}>
          <div>
            <h3>{s.title}</h3>
            {typeof s.body === 'string' ? <p>{s.body}</p> : s.body}
          </div>
        </li>
      ))}
    </ol>
  );
}

export const Note = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="note">{children}</div>
);

/** A link to another page of this site. */
export const A = ({ to, children }: { to: string; children: ReactNode }): ReactElement => (
  <Link className="lk" to={to}>
    {children}
  </Link>
);
