import { lazy, Suspense, useState, type ReactElement } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Check,
  ChevronsUpDown,
  ExternalLink,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { useInstanceConfig } from '@/lib/config';
import { setTheme, useTheme, type ThemeChoice } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useWorkspace } from '@/lib/workspace';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ContactDialog = lazy(() =>
  import('./ContactDialog').then(m => ({ default: m.ContactDialog }))
);
const DestroyDialog = lazy(() =>
  import('./DestroyDialog').then(m => ({ default: m.DestroyDialog }))
);

const THEMES: { key: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { key: 'system', label: 'System', icon: Monitor },
  { key: 'light', label: 'Light', icon: Sun },
  { key: 'dark', label: 'Dark', icon: Moon },
];

const ICON = 'h-[17px] w-[17px] shrink-0 text-soft';

export function AccountMenu({ compact = false }: { compact?: boolean }): ReactElement {
  const { data: session } = authClient.useSession();
  const config = useInstanceConfig();
  const theme = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { current } = useWorkspace();
  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'contact' | 'destroy' | null>(null);
  const [open, setOpen] = useState(false);

  /** Force-refresh past every cache layer: the react-query staleTime, the
   *  browser cache, and traks.dev's 5-minute edge cache (bust param). */
  const checkForUpdates = async (): Promise<void> => {
    setChecking(true);
    setCheckNote(null);
    try {
      const res = await fetch(`https://traks.dev/api/deploy/latest-version?bust=${Date.now()}`);
      const body = (await res.json()) as { data?: { version?: string } };
      const version = body.data?.version;
      if (version) {
        queryClient.setQueryData(['latest-version'], version);
        setCheckNote(version === config?.version ? 'Up to date' : `v${version} available`);
      } else {
        setCheckNote('Check failed');
      }
    } catch {
      setCheckNote('Check failed');
    }
    setChecking(false);
    setTimeout(() => setCheckNote(null), 4000);
  };

  const signOut = async (): Promise<void> => {
    await authClient.signOut();
    window.location.href = '/';
  };

  const email = session?.user?.email;
  const name = session?.user?.name || email?.split('@')[0] || 'User';

  return (
    <>
      <Suspense>
        {dialog === 'contact' && (
          <ContactDialog open onOpenChange={o => setDialog(o ? 'contact' : null)} />
        )}
        {dialog === 'destroy' && (
          <DestroyDialog open onOpenChange={o => setDialog(o ? 'destroy' : null)} />
        )}
      </Suspense>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          aria-label={`${name}, account menu`}
          aria-expanded={open}
          className={cn(
            'flex items-center gap-2.5 text-left leading-[1.3]',
            compact
              ? 'h-10 w-10 justify-center rounded-[10px]'
              : 'w-full rounded-xl bg-canvas px-2.5 py-[9px] shadow-[inset_0_0_0_1px_var(--line)] hover:bg-well'
          )}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-well font-bold">
            {/^\p{L}/u.test(name) ? name[0].toUpperCase() : <User className="h-4 w-4" />}
          </span>
          {!compact && (
            <>
              <span className="min-w-0 flex-1">
                <b className="block truncate font-semibold">{name}</b>
                <small className="block truncate text-[12.5px] text-faint">{email}</small>
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-soft" strokeWidth={1.8} />
            </>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={compact ? 'end' : 'start'} className="w-[250px]">
          {compact && (
            <div className="px-2.5 pb-2 pt-1.5 leading-[1.3]">
              <b className="block truncate font-semibold">{name}</b>
              <small className="block truncate text-[12.5px] text-faint">{email}</small>
            </div>
          )}
          <DropdownMenuItem onClick={() => void navigate({ to: '/portal/settings' })}>
            <Building2 className={ICON} strokeWidth={1.8} />
            Workspace settings
          </DropdownMenuItem>
          {current?.role === 'owner' && (
            <DropdownMenuItem onClick={() => void navigate({ to: '/portal/members' })}>
              <Users className={ICON} strokeWidth={1.8} />
              Members
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => void navigate({ to: '/portal/tokens' })}>
            <KeyRound className={ICON} strokeWidth={1.8} />
            API tokens
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <div
            role="group"
            aria-label="Theme"
            className="m-1 grid grid-cols-3 gap-0.5 rounded-[11px] bg-well p-[3px]"
          >
            {THEMES.map(t => (
              <button
                key={t.key}
                onClick={() => setTheme(t.key)}
                aria-pressed={theme === t.key}
                aria-label={`${t.label} theme`}
                title={t.label}
                className={cn(
                  'grid h-8 place-items-center rounded-[8px]',
                  theme === t.key
                    ? 'bg-canvas text-ink shadow-[0_1px_2px_rgba(0,0,0,0.09)] dark:bg-well2'
                    : 'text-soft hover:text-ink'
                )}
              >
                <t.icon className="h-4 w-4" strokeWidth={1.8} />
              </button>
            ))}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <a href="https://traks.dev" target="_blank" rel="noopener noreferrer">
              <Globe className={ICON} strokeWidth={1.8} />
              <span className="flex-1">traks.dev</span>
              <ExternalLink className="h-3.5 w-3.5 text-faint" />
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDialog('contact')}>
            <Mail className={ICON} strokeWidth={1.8} />
            Contact us
          </DropdownMenuItem>
          {config?.version && (
            <>
              {/* Not a menu item: the menu stays open so the answer is seen. */}
              <button
                onClick={() => void checkForUpdates()}
                disabled={checking}
                className="flex min-h-[38px] w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left hover:bg-well disabled:opacity-60"
              >
                {checkNote === 'Up to date' ? (
                  <Check className={cn(ICON, 'text-up')} strokeWidth={1.8} />
                ) : (
                  <RefreshCw className={cn(ICON, checking && 'animate-spin')} strokeWidth={1.8} />
                )}
                <span className="flex-1">{checkNote ?? 'Check for updates'}</span>
                <span className="font-mono text-[12.5px] text-faint">{config.version}</span>
              </button>
              <DropdownMenuItem onClick={() => setDialog('destroy')} className="text-dn">
                <Trash2 className={cn(ICON, 'text-dn')} strokeWidth={1.8} />
                Destroy this instance…
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => void signOut()}>
            <LogOut className={ICON} strokeWidth={1.8} />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
