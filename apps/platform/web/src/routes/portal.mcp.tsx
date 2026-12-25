import { useState, type ReactElement } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, Download, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { CodeBlock, CopyButton, PageHead, SettingRow } from '@/components/shell/Page';
import { CreateTokenModal, maskedToken, type TokenRow } from '@/components/tokens/tokens';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { api } from '@/lib/api';
import { useWorkspace } from '@/lib/workspace';
import { useCollectUrl } from '@/lib/config';
import { skillMarkdown } from '@/lib/skill';

export const Route = createFileRoute('/portal/mcp')({
  component: McpPage,
});

/* ── clients ────────────────────────────────────────────────────── */

type ClientId = 'claude-code' | 'claude-desktop' | 'cursor' | 'vscode' | 'windsurf' | 'zed';

const CLIENTS: { id: ClientId; label: string; icon: string }[] = [
  { id: 'claude-code', label: 'Claude Code', icon: '/mcp-clients/claude.svg' },
  { id: 'claude-desktop', label: 'Claude Desktop', icon: '/mcp-clients/claude.svg' },
  { id: 'cursor', label: 'Cursor', icon: '/mcp-clients/cursor.svg' },
  { id: 'vscode', label: 'VS Code', icon: '/mcp-clients/vscode.svg' },
  { id: 'windsurf', label: 'Windsurf', icon: '/mcp-clients/windsurf.svg' },
  { id: 'zed', label: 'Zed', icon: '/mcp-clients/zed.svg' },
];

/** JSON-based clients embed the URL and token in a config file; mcp-remote
 *  bridges clients that only launch stdio servers. */
function buildConfig(
  client: ClientId,
  mcpUrl: string,
  token: string
): { title: string; snippet: string; hint: string } {
  const jsonHeaders = `"headers": { "Authorization": "Bearer ${token}" }`;
  switch (client) {
    case 'claude-code':
      return {
        title: 'Add Traks to Claude Code',
        snippet: `claude mcp add --transport http traks ${mcpUrl} \\
  --header "Authorization: Bearer ${token}"`,
        hint: 'Run once in any project, then ask Claude Code "what were my top pages yesterday?".',
      };
    case 'claude-desktop':
      return {
        title: 'Add Traks to Claude Desktop',
        snippet: `{
  "mcpServers": {
    "traks": {
      "command": "npx",
      "args": [
        "-y", "mcp-remote", "${mcpUrl}",
        "--header", "Authorization: Bearer ${token}"
      ]
    }
  }
}`,
        hint: 'Settings → Developer → Edit Config (claude_desktop_config.json), then restart the app.',
      };
    case 'cursor':
      return {
        title: 'Add Traks to Cursor',
        snippet: `{
  "mcpServers": {
    "traks": {
      "url": "${mcpUrl}",
      ${jsonHeaders}
    }
  }
}`,
        hint: 'Add to .cursor/mcp.json in your project (or ~/.cursor/mcp.json for everywhere), then reload.',
      };
    case 'vscode':
      return {
        title: 'Add Traks to VS Code',
        snippet: `{
  "servers": {
    "traks": {
      "type": "http",
      "url": "${mcpUrl}",
      ${jsonHeaders}
    }
  }
}`,
        hint: 'Add to .vscode/mcp.json, then start the server from the Extensions → MCP Servers view.',
      };
    case 'windsurf':
      return {
        title: 'Add Traks to Windsurf',
        snippet: `{
  "mcpServers": {
    "traks": {
      "serverUrl": "${mcpUrl}",
      ${jsonHeaders}
    }
  }
}`,
        hint: 'Add to ~/.codeium/windsurf/mcp_config.json, then refresh plugins in Cascade.',
      };
    case 'zed':
      return {
        title: 'Add Traks to Zed',
        snippet: `{
  "context_servers": {
    "traks": {
      "command": {
        "path": "npx",
        "args": [
          "-y", "mcp-remote", "${mcpUrl}",
          "--header", "Authorization: Bearer ${token}"
        ]
      }
    }
  }
}`,
        hint: 'Add to Zed settings.json (cmd-,), then check the server under Agent Panel settings.',
      };
  }
}

/* ── tools ──────────────────────────────────────────────────────── */

/** Mirrors the tool list in api/src/routes/mcp.ts. Keep the two in step when
 *  a tool is added or renamed. */
const TOOLS: { name: string; desc: string; manage?: boolean }[] = [
  { name: 'list_sites', desc: 'sites in this workspace' },
  { name: 'get_tracking_snippet', desc: 'the script tag for a site' },
  { name: 'get_stats', desc: 'visitors, pageviews, breakdowns; today is live' },
  { name: 'get_paths', desc: 'pages viewed before or after a page' },
  { name: 'get_attribution', desc: 'conversions by UTM source' },
  { name: 'get_goal_stats', desc: 'conversions per goal' },
  { name: 'get_funnel_stats', desc: 'step completion and drop-off' },
  { name: 'get_custom_events', desc: 'events fired, counts and totals' },
  { name: 'get_event_props', desc: 'property breakdown for one event' },
  { name: 'get_webmcp_stats', desc: 'which WebMCP tools agents call' },
  { name: 'get_bot_stats', desc: 'bot pageviews by name' },
  { name: 'list_goals', desc: 'goals defined for a site' },
  { name: 'list_funnels', desc: 'funnels, name and steps' },
  { name: 'create_goal', desc: 'match an event or a page', manage: true },
  { name: 'update_goal', desc: 'change a goal', manage: true },
  { name: 'delete_goal', desc: 'definition only, never data', manage: true },
  { name: 'create_funnel', desc: 'define ordered steps', manage: true },
  { name: 'update_funnel', desc: 'replace name and steps', manage: true },
  { name: 'delete_funnel', desc: 'remove a funnel', manage: true },
];

/* ── page ───────────────────────────────────────────────────────── */

/**
 * MCP server: the address, then four steps (pick a client, pick or create a
 * token, paste that client's config, add the skill) and what an agent can do
 * once connected. Tokens themselves are managed on the API tokens page.
 */
function McpPage(): ReactElement {
  const queryClient = useQueryClient();
  const { current } = useWorkspace();
  const origin = window.location.origin;
  const collectUrl = useCollectUrl();
  const mcpUrl = `${origin}/api/mcp`;

  const [client, setClient] = useState<ClientId>('claude-code');
  const [tokenId, setTokenId] = useState('');
  /** Full secret of a token minted on this page - the only time a real token
   *  can be embedded in the snippet (stored tokens are hashed, suffix-only). */
  const [minted, setMinted] = useState<{ id: string; secret: string } | null>(null);
  const [creating, setCreating] = useState(false);

  // Only this workspace's tokens (plus legacy unscoped ones, which apply
  // everywhere and must stay revocable from somewhere).
  const tokensQ = useQuery({
    queryKey: ['api-tokens', current?.id],
    queryFn: () => api.getTokens(current!.id),
    enabled: Boolean(current),
    staleTime: 60_000,
  });
  const tokens = ((tokensQ.data as any)?.data ?? []) as TokenRow[];

  const invalidate = (): void => {
    queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
  };

  const selected = tokens.find(t => t.id === tokenId);
  const tokenDone = Boolean(minted || selected);
  const snippetToken = minted
    ? minted.secret
    : selected
      ? `${maskedToken(selected.suffix)}  ⟵ paste the full token`
      : '<token>';
  const cfg = buildConfig(client, mcpUrl, snippetToken);

  const downloadSkill = (): void => {
    const blob = new Blob([skillMarkdown(origin, collectUrl ?? origin)], {
      type: 'text/markdown',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SKILL.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const reads = TOOLS.filter(t => !t.manage);
  const changes = TOOLS.filter(t => t.manage);

  return (
    <div>
      <PageHead
        eyebrow="MCP server"
        title="Connect your AI to Traks"
        sub="It can read your numbers, set up goals and funnels, and fetch the tracking code."
      />

      <SettingRow title="Address" hint="Streamable HTTP, with a token as the bearer.">
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-[11px] bg-well px-[14px] py-[9px] font-mono text-[13px]">
            {mcpUrl}
          </code>
          <CopyButton text={mcpUrl} />
        </div>
      </SettingRow>

      <SettingRow title={<Step n={1} done text="Pick your client" />}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Client">
          {CLIENTS.map(c => (
            <button
              key={c.id}
              type="button"
              aria-pressed={client === c.id}
              onClick={() => setClient(c.id)}
              className={cn(
                'flex h-[54px] items-center gap-3 rounded-[13px] px-4 text-left font-semibold transition-shadow',
                client === c.id
                  ? 'bg-wash shadow-[inset_0_0_0_2px_var(--p)]'
                  : 'shadow-[inset_0_0_0_1px_var(--line)] hover:bg-well'
              )}
            >
              <img
                src={c.icon}
                alt=""
                className={cn(
                  'h-5 w-5 shrink-0',
                  (c.id === 'cursor' || c.id === 'windsurf') && 'dark:invert'
                )}
              />
              <span className="truncate">{c.label}</span>
            </button>
          ))}
        </div>
      </SettingRow>

      <SettingRow
        title={<Step n={2} done={tokenDone} text="Pick a token" />}
        hint={
          <Link to="/portal/tokens" className="underline-offset-2 hover:text-ink hover:underline">
            Manage tokens
          </Link>
        }
      >
        <div className="flex flex-wrap gap-2">
          <div className="min-w-0 flex-1 basis-[260px]">
            <DropdownMenu>
              <DropdownMenuTrigger
                disabled={!current}
                aria-label="Token"
                className="flex h-11 w-full items-center gap-2 rounded-[11px] px-[14px] text-left shadow-[inset_0_0_0_1px_var(--well2)] hover:bg-well disabled:opacity-50"
              >
                <span className={cn('min-w-0 flex-1 truncate', !selected && 'text-faint')}>
                  {selected
                    ? `${selected.name} (${maskedToken(selected.suffix)})`
                    : 'Select a token'}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-faint" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-full">
                {tokens.length === 0 ? (
                  <p className="px-2.5 py-2 text-soft">
                    {tokensQ.isPending
                      ? 'Loading…'
                      : tokensQ.isError
                        ? 'Couldn’t load your tokens.'
                        : 'No tokens yet. Create one.'}
                  </p>
                ) : (
                  tokens.map(t => (
                    <DropdownMenuItem
                      key={t.id}
                      onClick={() => {
                        // Picking the chosen one again clears it.
                        setTokenId(t.id === tokenId ? '' : t.id);
                        if (minted && (t.id !== minted.id || t.id === tokenId)) setMinted(null);
                      }}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{t.name}</span>
                        <span className="block truncate font-mono text-[12.5px] text-soft">
                          {maskedToken(t.suffix)}
                        </span>
                      </span>
                      {t.id === tokenId && <Check className="h-4 w-4 shrink-0" />}
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button
            variant="outline"
            size="lg"
            className="px-4"
            onClick={() => setCreating(true)}
            disabled={!current}
          >
            <Plus className="h-4 w-4" />
            Create token
          </Button>
        </div>
        {minted ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-up">
              Your new token is in the code below. It is shown only until you leave this page.
            </p>
            <CopyButton
              text={minted.secret}
              label="Copy token"
              variant="ghost"
              className="h-8 px-2.5"
            />
          </div>
        ) : (
          <p className="mt-2.5 text-soft">
            {selected
              ? 'Traks can’t show this token again, so paste it into the code yourself.'
              : 'Create one here and the code below is ready to paste.'}
          </p>
        )}
      </SettingRow>

      <SettingRow title={<Step n={3} text={cfg.title} />} hint={cfg.hint}>
        <CodeBlock
          label={client === 'claude-code' ? 'Terminal' : 'JSON'}
          code={cfg.snippet}
          wrap={client === 'claude-code'}
        />
      </SettingRow>

      <SettingRow
        title={<Step n={4} text="Give it the skill" />}
        hint="Teaches your agent to add Traks to your code."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={downloadSkill}>
            <Download className="h-4 w-4" />
            Download SKILL.md
          </Button>
          <Button asChild variant="outline">
            <Link to="/portal/skill">Read it</Link>
          </Button>
        </div>
        <p className="mt-2.5 text-soft">
          Put it in <code className="font-mono text-[13px] text-ink">.claude/skills/traks/</code> in
          your project.
        </p>
      </SettingRow>

      <SettingRow
        title={`${TOOLS.length} tools`}
        hint="What a connected agent can do, within its token."
      >
        <ToolList title="Any token" tools={reads} />
        <ToolList title="Tokens that can manage" tools={changes} />
      </SettingRow>

      {current && (
        <CreateTokenModal
          open={creating}
          onOpenChange={setCreating}
          workspaceId={current.id}
          workspaceName={current.name}
          defaultName={CLIENTS.find(c => c.id === client)?.label ?? ''}
          hint="The new token goes straight into the code on this page."
          onCreated={(token, secret) => {
            setMinted({ id: token.id, secret });
            setTokenId(token.id);
            invalidate();
          }}
        />
      )}
    </div>
  );
}

/* ── pieces ─────────────────────────────────────────────────────── */

/** A step's number and name; the number turns into a tick once it is done. */
function Step({ n, text, done }: { n: number; text: string; done?: boolean }): ReactElement {
  return (
    <span className="flex items-start gap-2.5">
      <span
        className={cn(
          'mt-px grid h-[21px] w-[21px] shrink-0 place-items-center rounded-full text-[12px] font-bold',
          done ? 'bg-pri text-onp' : 'bg-well2 text-ink'
        )}
      >
        {done ? <Check className="h-3 w-3" strokeWidth={3.2} /> : n}
      </span>
      {text}
    </span>
  );
}

function ToolList({ title, tools }: { title: string; tools: typeof TOOLS }): ReactElement {
  return (
    <div className="mb-6 last:mb-0">
      <h3 className="mb-1.5 text-[14px]">{title}</h3>
      <ul className="grid gap-x-8 lg:grid-cols-2">
        {tools.map(t => (
          <li key={t.name} className="border-t border-line py-2.5">
            <code className="block font-mono text-[13px] font-semibold">{t.name}</code>
            <span className="text-[13.5px] text-soft">{t.desc}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
