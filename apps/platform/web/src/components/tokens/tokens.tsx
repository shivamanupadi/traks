import { useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Eye, PenLine, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/shell/Page';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { api } from '@/lib/api';

/** Shared by the API tokens page and the MCP server page's token step. */

export type TokenScope = 'read' | 'manage';

/** A token as listed by the API: metadata only, never the secret. */
export interface TokenRow {
  id: string;
  name: string;
  suffix: string;
  scope: TokenScope;
  /** null = legacy token from before tokens were workspace-bound. */
  workspaceId: string | null;
  createdAt: string | null;
  lastUsedAt: string | null;
}

/** Server-side cap on tokens per person, across all their workspaces. */
export const TOKEN_LIMIT = 10;

/** A token's display form: the prefix plus the only part we keep, its suffix. */
export function maskedToken(suffix: string): string {
  return `traks_pat_…${suffix}`;
}

/**
 * Name + scope, then mint. The secret comes back once, in the create
 * response, and is handed to `onCreated` - after that only the suffix exists.
 */
export function CreateTokenModal({
  open,
  onOpenChange,
  workspaceId,
  workspaceName,
  defaultName,
  hint,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  workspaceName: string;
  /** Placeholder suggestion, e.g. the MCP client being set up. */
  defaultName?: string;
  /** Extra line under the scope choice, e.g. where the new token will go. */
  hint?: ReactNode;
  onCreated: (token: TokenRow, secret: string) => void;
}): ReactElement {
  const [name, setName] = useState('');
  const [scope, setScope] = useState<TokenScope>('manage');

  const create = useMutation({
    mutationFn: () => api.createToken({ name: name.trim(), scope, workspaceId }),
    onSuccess: (result: any) => {
      onCreated(
        { lastUsedAt: null, ...(result.data as Omit<TokenRow, 'lastUsedAt'>) },
        result.secret as string
      );
      setName('');
      setScope('manage');
      onOpenChange(false);
    },
  });

  const close = (): void => {
    create.reset();
    onOpenChange(false);
  };

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (name.trim()) create.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={o => (o ? onOpenChange(true) : close())}>
      <DialogContent onClose={close} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create a token</DialogTitle>
          <DialogDescription>
            Works with {workspaceName} only. You&rsquo;ll see the full token once, right after
            creating it.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit}>
          <DialogBody>
            <div className="space-y-4">
              <label className="block">
                <span className="mb-2 block font-semibold">Name</span>
                <Input
                  autoFocus
                  placeholder={defaultName || 'e.g. Claude Code'}
                  value={name}
                  maxLength={100}
                  onChange={e => setName(e.target.value)}
                />
              </label>
              <div>
                <span className="mb-2 block font-semibold">What it can do</span>
                <Segmented
                  label="What it can do"
                  className="flex"
                  value={scope}
                  onChange={setScope}
                  options={[
                    { value: 'manage', label: 'Manage' },
                    { value: 'read', label: 'Read-only' },
                  ]}
                />
                <p className="mt-2 text-soft">
                  Manage can create and edit goals and funnels. Read-only sees stats.
                  {hint && <> {hint}</>}
                </p>
              </div>
              {create.error && <p className="text-dn">{(create.error as Error).message}</p>}
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={name.trim().length === 0} isLoading={create.isPending}>
              <Plus className="h-4 w-4" />
              Create token
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * What a token may do: a label, so it has no box to press.
 */
export function ScopePill({ scope }: { scope: TokenScope }): ReactElement {
  return scope === 'manage' ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold">
      <PenLine className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
      Manage
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-soft">
      <Eye className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
      Read-only
    </span>
  );
}

/** "Today, 10:32" / "Yesterday" / "Sep 3" / "Sep 3, 2025". */
export function formatWhen(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return `Today, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}
