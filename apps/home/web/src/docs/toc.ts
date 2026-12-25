import { INSTALL_GUIDES } from '@traks/shared';
import { EXAMPLE_COLLECT_URL } from '@/lib/config';

/** The docs, one page each at /docs/<id>. Ids are public: they were anchors on
 *  /docs before (/docs#agents), which still redirect to the page. */
export const TOC: { id: string; label: string; group: string }[] = [
  { id: 'before', label: 'Before you start', group: 'Get started' },
  { id: 'deploy', label: 'Deploy to Cloudflare', group: 'Get started' },
  { id: 'claim', label: 'Create your owner account', group: 'Get started' },
  { id: 'site', label: 'Add your first site', group: 'Get started' },
  { id: 'install', label: 'Install the tracker', group: 'Get started' },
  { id: 'verify', label: 'Check that it works', group: 'Get started' },
  { id: 'plausible', label: 'Move from Plausible', group: 'Get started' },
  { id: 'events', label: 'Custom events', group: 'Measure' },
  { id: 'goals', label: 'Goals, funnels and filters', group: 'Measure' },
  { id: 'team', label: 'Invite your team', group: 'Run it' },
  { id: 'agents', label: 'Coding agents and the API', group: 'Run it' },
  { id: 'update', label: 'Updates', group: 'Run it' },
  { id: 'destroy', label: 'Remove Traks', group: 'Run it' },
  { id: 'privacy', label: 'Privacy', group: 'Run it' },
];

export interface DocLink {
  to: string;
  label: string;
}

export const topicPath = (id: string): string => (id === TOC[0].id ? '/docs' : `/docs/${id}`);

/** Every docs page in reading order, by group, install guides last. */
export const DOC_GROUPS: { label: string; pages: DocLink[] }[] = [
  ...[...new Set(TOC.map(t => t.group))].map(group => ({
    label: group,
    pages: TOC.filter(t => t.group === group).map(t => ({ to: topicPath(t.id), label: t.label })),
  })),
  {
    label: 'Install guides',
    pages: INSTALL_GUIDES.map(g => ({ to: `/docs/install/${g.slug}`, label: g.name })),
  },
];

export const PLAUSIBLE_SNIPPET = `<script defer data-domain="yoursite.com"
  data-api="${EXAMPLE_COLLECT_URL}/api/event"
  src="https://plausible.io/js/script.js"></script>`;
