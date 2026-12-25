import { useState, type ReactElement, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpCircle,
  Building2,
  Check,
  ChevronsUpDown,
  LayoutGrid,
  Plug,
  Plus,
  Search,
} from 'lucide-react';
import { api } from '@/lib/api';
import { updateUrl, useInstanceConfig, useLatestVersion } from '@/lib/config';
import { funnelsQuery, goalsQuery, siteQuery, sitesQuery } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { useWorkspace } from '@/lib/workspace';
import { realtimeQueryKey } from '@/lib/useRealtime';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SiteFavicon } from '@/components/sites/SiteFavicon';
import { AccountMenu } from './AccountMenu';
import { HOME_NAV, SITE_NAV, SITE_SETTINGS, type NavItem } from './nav';

/** The site in the address bar, or undefined on the other screens. */
export function useActiveSiteId(): string | undefined {
  return (useParams({ strict: false }) as { siteId?: string }).siteId;
}

export function Logo({ className }: { className?: string }): ReactElement {
  const size = cn('h-6 w-7 shrink-0', className);
  return (
    <>
      <img src="/logo.svg" alt="" className={cn(size, 'dark:hidden')} />
      <img src="/logo-dark.svg" alt="" className={cn(size, 'hidden dark:block')} />
    </>
  );
}

export function SiteMark({
  favicon,
  className,
}: {
  favicon?: string | null;
  className?: string;
}): ReactElement {
  return (
    <span
      className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-well', className)}
    >
      <SiteFavicon favicon={favicon} size={18} fallbackClassName="text-soft" />
    </span>
  );
}

/** One screen. The link keeps the period and filters between a site's screens. */
export function NavLink({
  item,
  value,
  onNavigate,
}: {
  item: NavItem;
  value?: ReactNode;
  onNavigate?: () => void;
}): ReactElement {
  const siteId = useActiveSiteId();
  const Icon = item.icon;
  const isSite = item.to.includes('$siteId');
  return (
    <Link
      to={item.to as never}
      params={(isSite ? { siteId } : {}) as never}
      search={(isSite ? (prev: unknown) => prev : {}) as never}
      activeOptions={{ exact: item.to === '/portal/site/$siteId', includeSearch: false }}
      onClick={onNavigate}
      className="group flex h-9 w-full items-center gap-2.5 rounded-[10px] pl-1.5 pr-2.5 font-semibold text-soft hover:bg-well aria-[current=page]:bg-well2 aria-[current=page]:text-ink"
    >
      <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] group-aria-[current=page]:bg-pri group-aria-[current=page]:text-onp">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </span>
      <span className="truncate">{item.label}</span>
      {value !== undefined && value !== null && (
        <span className="ml-auto text-[12.5px] font-medium tabular-nums text-faint group-aria-[current=page]:text-ink">
          {value}
        </span>
      )}
    </Link>
  );
}

/** Counts beside a site's screens, read from data the screens already load. */
function useNavValues(siteId: string | undefined): Record<string, ReactNode> {
  const id = siteId ?? '';
  // The socket (or its polling fallback) belongs to the open site; this only
  // reads what it last wrote.
  const live = useQuery<{ data?: { currentVisitors?: number } }>({
    queryKey: realtimeQueryKey(id, ''),
    queryFn: () => api.getRealtime(id),
    enabled: false,
  });
  const goals = useQuery({ ...goalsQuery(id), enabled: !!siteId });
  const funnels = useQuery({ ...funnelsQuery(id), enabled: !!siteId });
  const count = (data: unknown): number | undefined =>
    (data as { data?: unknown[] } | undefined)?.data?.length || undefined;
  return {
    '/portal/site/$siteId/live': live.data?.data?.currentVisitors,
    '/portal/site/$siteId/goals': count(goals.data),
    '/portal/site/$siteId/funnels': count(funnels.data),
  };
}

/** All the links, for the sidebar and the phone's "More" sheet. */
export function NavList({ onNavigate }: { onNavigate?: () => void }): ReactElement {
  const siteId = useActiveSiteId();
  const { current } = useWorkspace();
  const values = useNavValues(siteId);
  const groups = siteId ? SITE_NAV : HOME_NAV;
  return (
    <nav aria-label={siteId ? 'Site' : 'Traks'} className="grid gap-0.5">
      {groups.map(group => (
        <div key={group.label ?? 'top'} className="grid gap-0.5">
          {group.label && (
            <p className="px-2.5 pb-1 pt-[15px] text-[12.5px] font-semibold text-faint">
              {group.label}
            </p>
          )}
          {group.items
            .filter(item => !item.ownerOnly || current?.role === 'owner')
            .map(item => (
              <NavLink
                key={item.to}
                item={item}
                value={siteId ? values[item.to] : undefined}
                onNavigate={onNavigate}
              />
            ))}
        </div>
      ))}
    </nav>
  );
}

/** "Update to 0.1.50": only on wizard-deployed instances behind the latest. */
export function useUpdate(): { version: string; from: string; href: string } | null {
  const config = useInstanceConfig();
  const latest = useLatestVersion();
  if (!config?.version || !latest || latest === config.version) return null;
  return { version: latest, from: config.version, href: updateUrl(config) };
}

export function NavFoot({ onNavigate }: { onNavigate?: () => void }): ReactElement {
  const siteId = useActiveSiteId();
  const update = useUpdate();
  return (
    <div className="grid gap-0.5">
      {siteId && (
        <>
          <NavLink
            item={{ to: '/portal/mcp', label: 'Connect AI', icon: Plug }}
            onNavigate={onNavigate}
          />
          <NavLink item={SITE_SETTINGS} onNavigate={onNavigate} />
        </>
      )}
      {update && (
        <a
          href={update.href}
          target="_blank"
          rel="noopener noreferrer"
          title={`Traks ${update.version} is available (you're running ${update.from})`}
          className="flex h-9 items-center gap-2.5 rounded-[10px] pl-1.5 pr-2.5 font-semibold text-ink hover:bg-well"
        >
          <span className="grid h-[26px] w-[26px] place-items-center rounded-[8px] bg-pri text-onp">
            <ArrowUpCircle className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </span>
          Update to {update.version}
        </a>
      )}
    </div>
  );
}

interface SiteRow {
  id: string;
  name: string;
  domain: string;
  favicon?: string | null;
}

/** Sites and workspaces in one menu at the top of the sidebar. */
export function SiteSwitcher({
  onAddSite,
  onNewWorkspace,
  compact = false,
}: {
  onAddSite: () => void;
  onNewWorkspace: () => void;
  compact?: boolean;
}): ReactElement {
  const siteId = useActiveSiteId();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { workspaces, current, setCurrentId } = useWorkspace();
  const siteQ = useQuery({ ...siteQuery(siteId ?? ''), enabled: !!siteId });
  const sitesQ = useQuery(sitesQuery(current?.id));
  // Only the instance owner can create workspaces (server-enforced too).
  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.getMe(),
    staleTime: 5 * 60_000,
  });
  const canCreate = !!(me as any)?.data?.isInstanceOwner;
  const site = (siteQ.data as { data?: SiteRow } | undefined)?.data;
  const sites = ((sitesQ.data as { data?: SiteRow[] } | undefined)?.data ?? []) as SiteRow[];
  const isOwner = current?.role === 'owner';

  /** Another site opens on the screen this one was showing. */
  const openSite = (id: string): void => {
    const screen = siteId ? (pathname.split(`/portal/site/${siteId}`)[1] ?? '') : '';
    void navigate({
      to: `/portal/site/$siteId${screen}` as never,
      params: { siteId: id } as never,
      // The period carries over; filters name one site's pages and sources.
      search: (prev: { period?: unknown }) => ({ period: siteId ? prev.period : undefined }),
    } as never);
  };

  const title = siteId ? (site?.name ?? ' ') : (current?.name ?? ' ');
  const sub = siteId
    ? (site?.domain ?? ' ')
    : current
      ? `${current.siteCount} ${current.siteCount === 1 ? 'site' : 'sites'}`
      : ' ';

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        aria-label={`${title}, switch site or workspace`}
        aria-expanded={open}
        className={cn(
          'flex w-full min-w-0 items-center gap-2.5 rounded-xl text-left leading-[1.3]',
          compact
            ? 'h-11 px-1.5'
            : 'bg-canvas px-2.5 py-[9px] shadow-[inset_0_0_0_1px_var(--line)] hover:bg-well'
        )}
      >
        {siteId ? (
          <SiteMark favicon={site?.favicon} className={compact ? 'h-7 w-7' : undefined} />
        ) : (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-well text-soft">
            <Building2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <b className="block truncate font-semibold">{title}</b>
          {!compact && <small className="block truncate text-[12.5px] text-faint">{sub}</small>}
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-soft" strokeWidth={1.8} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[268px]">
        {sites.length > 0 && <DropdownMenuLabel>Sites</DropdownMenuLabel>}
        {sites.map(s => (
          <DropdownMenuItem key={s.id} onClick={() => openSite(s.id)}>
            <SiteMark favicon={s.favicon} className="h-7 w-7" />
            <span className="min-w-0 flex-1 truncate">{s.name || s.domain}</span>
            {s.id === siteId && <Check className="h-4 w-4 shrink-0" />}
          </DropdownMenuItem>
        ))}
        {sites.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem onClick={() => void navigate({ to: '/portal/sites' })}>
          <LayoutGrid className="h-[17px] w-[17px] text-soft" strokeWidth={1.8} />
          All sites
        </DropdownMenuItem>
        {isOwner && (
          <DropdownMenuItem onClick={onAddSite}>
            <Plus className="h-[17px] w-[17px] text-soft" strokeWidth={1.8} />
            Add site
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        {workspaces.map(ws => (
          <DropdownMenuItem
            key={ws.id}
            onClick={() => {
              setCurrentId(ws.id);
              // The open site belongs to the workspace being left.
              if (siteId && ws.id !== current?.id) void navigate({ to: '/portal/sites' });
            }}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate">{ws.name}</span>
              <span className="block text-[12.5px] text-faint">
                {ws.siteCount} {ws.siteCount === 1 ? 'site' : 'sites'}
              </span>
            </span>
            {ws.id === current?.id && <Check className="h-4 w-4 shrink-0" />}
          </DropdownMenuItem>
        ))}
        {canCreate && (
          <DropdownMenuItem onClick={onNewWorkspace}>
            <Plus className="h-[17px] w-[17px] text-soft" strokeWidth={1.8} />
            New workspace
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Sidebar({
  onSearch,
  onAddSite,
  onNewWorkspace,
}: {
  onSearch: () => void;
  onAddSite: () => void;
  onNewWorkspace: () => void;
}): ReactElement {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-side px-3 pb-3 pt-[18px] desk:flex">
      <div className="flex items-center justify-between pb-3 pl-2.5">
        <Link
          to="/portal/sites"
          className="flex items-center gap-[9px] text-[18px] font-bold tracking-[-0.03em]"
        >
          <Logo />
          Traks
        </Link>
        <button
          onClick={onSearch}
          aria-label="Search"
          title="Search (⌘K)"
          className="grid h-9 w-9 place-items-center rounded-[10px] text-soft hover:bg-well hover:text-ink"
        >
          <Search className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>
      </div>
      <SiteSwitcher onAddSite={onAddSite} onNewWorkspace={onNewWorkspace} />
      {/* The menus above and below stay put (and unclipped) while a short
          window scrolls the links between them. */}
      <div className="-mx-1 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 [scrollbar-width:none]">
        <NavList />
        <div className="mt-auto pt-4">
          <NavFoot />
        </div>
      </div>
      <div className="pt-2">
        <AccountMenu />
      </div>
    </aside>
  );
}
