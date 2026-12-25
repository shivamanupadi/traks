import { useEffect, useState, type ReactElement } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { ArrowUpCircle, Ellipsis, Search, X } from 'lucide-react';
import { Drawer, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { AccountMenu } from './AccountMenu';
import { Logo, NavFoot, NavList, SiteSwitcher, useActiveSiteId, useUpdate } from './Sidebar';
import { HOME_NAV, HOME_TABS, SITE_NAV, SITE_TABS } from './nav';

export function PhoneTop({
  onSearch,
  onAddSite,
  onNewWorkspace,
}: {
  onSearch: () => void;
  onAddSite: () => void;
  onNewWorkspace: () => void;
}): ReactElement {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-1 border-b border-line bg-canvas px-3 desk:hidden">
      <Link to="/portal/sites" aria-label="All sites" className="grid h-10 w-10 place-items-center">
        <Logo />
      </Link>
      <div className="min-w-0">
        <SiteSwitcher compact onAddSite={onAddSite} onNewWorkspace={onNewWorkspace} />
      </div>
      <span className="min-w-0 flex-1" />
      <button
        onClick={onSearch}
        aria-label="Search"
        className="grid h-10 w-10 place-items-center rounded-[10px] text-soft"
      >
        <Search className="h-[19px] w-[19px]" strokeWidth={1.8} />
      </button>
      <AccountMenu compact />
    </header>
  );
}

const TAB =
  'flex min-w-0 flex-1 flex-col items-center gap-[3px] py-1.5 text-[12px] font-semibold text-soft aria-[current=page]:text-ink group';
const TAB_ICON =
  'grid h-[26px] w-11 place-items-center rounded-[9px] group-aria-[current=page]:bg-pri group-aria-[current=page]:text-onp';

export function PhoneTabs(): ReactElement {
  const siteId = useActiveSiteId();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  const order = siteId ? SITE_TABS : HOME_TABS;
  const all = (siteId ? SITE_NAV : HOME_NAV).flatMap(g => g.items);
  const tabs = order.map(to => all.find(i => i.to === to)!);

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-canvas px-2 pb-[max(6px,env(safe-area-inset-bottom))] pt-1 desk:hidden"
      >
        {tabs.map(item => (
          <Link
            key={item.to}
            to={item.to as never}
            params={(siteId ? { siteId } : {}) as never}
            search={(siteId ? (prev: unknown) => prev : {}) as never}
            activeOptions={{ exact: item.to === '/portal/site/$siteId', includeSearch: false }}
            className={TAB}
          >
            <span className={TAB_ICON}>
              <item.icon className="h-[19px] w-[19px]" strokeWidth={1.8} />
            </span>
            <span className="max-w-full truncate">{item.short ?? item.label}</span>
          </Link>
        ))}
        <button onClick={() => setMore(true)} aria-expanded={more} className={TAB}>
          <span className={TAB_ICON}>
            <Ellipsis className="h-[19px] w-[19px]" strokeWidth={1.8} />
          </span>
          More
        </button>
      </nav>
      <Drawer open={more} onOpenChange={setMore} className="max-w-[320px]">
        <DrawerHeader onClose={() => setMore(false)}>
          <DrawerTitle>All screens</DrawerTitle>
        </DrawerHeader>
        <div className="flex flex-1 flex-col overflow-y-auto px-4 pb-6">
          <NavList onNavigate={() => setMore(false)} />
          <div className="mt-4 border-t border-line pt-3">
            <NavFoot onNavigate={() => setMore(false)} />
          </div>
        </div>
      </Drawer>
    </>
  );
}

/** On phones the sidebar's update link is out of sight, so it is a notice
 *  above the page. Dismissal is per version. */
export function UpdateNotice(): ReactElement | null {
  const update = useUpdate();
  const key = `traks-update-dismissed-${update?.version ?? ''}`;
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  if (!update || dismissedKey === key || localStorage.getItem(key) === '1') return null;
  return (
    <div className="flex items-center gap-2.5 border-b border-line bg-wash py-1.5 pl-4 pr-2 desk:hidden">
      <ArrowUpCircle className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
      <span className="min-w-0 flex-1 truncate font-semibold">
        Traks {update.version} is available
      </span>
      <a
        href={update.href}
        target="_blank"
        rel="noopener noreferrer"
        className="grid h-9 place-items-center rounded-[10px] bg-pri px-3 text-[13.5px] font-semibold text-onp"
      >
        Update
      </a>
      <button
        onClick={() => {
          try {
            localStorage.setItem(key, '1');
          } catch {
            /* storage blocked: hidden for this visit */
          }
          setDismissedKey(key);
        }}
        aria-label="Dismiss update notice"
        className="grid h-9 w-9 place-items-center rounded-[10px] text-soft"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
