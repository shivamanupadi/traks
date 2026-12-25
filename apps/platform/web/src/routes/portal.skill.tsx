import type { ReactElement } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CodeBlock, CopyButton, PageHead, SettingRow } from '@/components/shell/Page';
import { skillMarkdown } from '@/lib/skill';
import { useCollectUrl } from '@/lib/config';

export const Route = createFileRoute('/portal/skill')({
  component: SkillPage,
});

/**
 * The agent skill, front and center: the SKILL.md a coding agent reads to
 * instrument a site with Traks and configure goals/funnels over MCP, with
 * this instance's real URLs baked in. Tokens are minted in Settings.
 */
function SkillPage(): ReactElement {
  const collectUrl = useCollectUrl();
  const origin = window.location.origin;
  const markdown = skillMarkdown(origin, collectUrl ?? origin);
  const mcpCommand = `claude mcp add --transport http traks ${origin}/api/mcp --header "Authorization: Bearer <token>"`;

  const download = (): void => {
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SKILL.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHead
        eyebrow="Agent skill"
        title="Teach your coding agent Traks"
        sub="With this file and the MCP server, it adds Traks to your code and sets up matching goals and funnels in one go."
        actions={
          <>
            <CopyButton text={markdown} label="Copy text" />
            <Button onClick={download}>
              <Download className="h-4 w-4" />
              Download SKILL.md
            </Button>
          </>
        }
      />

      <SettingRow title="Save the file" hint="In your project, at this path.">
        <CodeBlock label="Path" code=".claude/skills/traks/SKILL.md" />
      </SettingRow>
      <SettingRow
        title="Connect the MCP server"
        hint={
          <>
            Get a token on the{' '}
            <Link
              to="/portal/mcp"
              className="font-semibold text-ink underline-offset-2 hover:underline"
            >
              MCP server page
            </Link>
            .
          </>
        }
      >
        <CodeBlock label="Terminal" code={mcpCommand} />
      </SettingRow>
      <SettingRow title="What it says" hint="Your own addresses are already filled in.">
        <div className="overflow-hidden rounded-[14px] shadow-float">
          <pre
            tabIndex={0}
            className="max-h-[560px] overflow-y-auto whitespace-pre-wrap px-[18px] py-4 font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere]"
          >
            {markdown}
          </pre>
        </div>
      </SettingRow>
    </div>
  );
}
