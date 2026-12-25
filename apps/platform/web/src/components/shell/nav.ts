import {
  Bot,
  Building2,
  ChartColumn,
  Compass,
  FileText,
  Filter,
  Globe,
  KeyRound,
  LayoutGrid,
  MousePointerClick,
  Plug,
  Radio,
  Settings,
  Sparkles,
  Target,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  /** Tab bar label, where the full one doesn't fit. */
  short?: string;
  icon: LucideIcon;
  ownerOnly?: boolean;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

const SITE = '/portal/site/$siteId';

/** One site's screens. */
export const SITE_NAV: NavGroup[] = [
  {
    items: [
      { to: SITE, label: 'Overview', icon: ChartColumn },
      { to: `${SITE}/live`, label: 'Live now', short: 'Live', icon: Radio },
    ],
  },
  {
    label: 'Traffic',
    items: [
      { to: `${SITE}/pages`, label: 'Pages', icon: FileText },
      { to: `${SITE}/sources`, label: 'Sources', icon: Compass },
      { to: `${SITE}/audience`, label: 'Audience', icon: Globe },
      { to: `${SITE}/bots`, label: 'Bots & agents', icon: Bot },
    ],
  },
  {
    label: 'Outcomes',
    items: [
      { to: `${SITE}/goals`, label: 'Goals', icon: Target },
      { to: `${SITE}/funnels`, label: 'Funnels', icon: Filter },
      { to: `${SITE}/events`, label: 'Events', icon: MousePointerClick },
    ],
  },
];

export const SITE_SETTINGS: NavItem = {
  to: `${SITE}/settings`,
  label: 'Site settings',
  icon: Settings,
};

/** Everything that isn't about one site. */
export const HOME_NAV: NavGroup[] = [
  { items: [{ to: '/portal/sites', label: 'Sites', icon: LayoutGrid }] },
  {
    label: 'Connect AI',
    items: [
      { to: '/portal/mcp', label: 'MCP server', short: 'MCP', icon: Plug },
      { to: '/portal/skill', label: 'Agent skill', icon: Sparkles },
      { to: '/portal/tokens', label: 'API tokens', short: 'Tokens', icon: KeyRound },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/portal/members', label: 'Members', icon: Users, ownerOnly: true },
      { to: '/portal/settings', label: 'Workspace settings', short: 'Settings', icon: Building2 },
    ],
  },
];

/** The phone tab bar's four, before "More". */
export const SITE_TABS = [SITE, `${SITE}/live`, `${SITE}/sources`, `${SITE}/goals`];
export const HOME_TABS = ['/portal/sites', '/portal/mcp', '/portal/tokens', '/portal/settings'];
