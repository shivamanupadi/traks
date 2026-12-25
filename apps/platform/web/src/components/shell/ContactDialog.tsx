import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Github } from 'lucide-react';
import { useInstanceConfig } from '@/lib/config';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const CONTACT_EMAIL = 'hello@traks.dev';
const ISSUES_URL = 'https://github.com/shivamanupadi/traks/issues';

/**
 * How to reach us, shown in place rather than handing off to a mail client
 * (a mailto: does nothing on machines without one configured). The address
 * is selectable text with a copy button; bug reports get the instance's
 * version and name to paste along.
 */
export function ContactDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}): React.ReactNode {
  const config = useInstanceConfig();
  const [copied, setCopied] = useState<'email' | 'details' | null>(null);
  const details = [
    config?.version && `Traks v${config.version}`,
    config?.instanceName && `instance ${config.instanceName}`,
  ]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    if (!open) setCopied(null);
  }, [open]);

  const copy = (text: string, what: 'email' | 'details', fallbackId: string): void => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(what);
        setTimeout(() => setCopied(c => (c === what ? null : c)), 2000);
      })
      .catch(() => {
        // Clipboard refused (permissions, insecure origin): select the text
        // so a manual copy is one keystroke away.
        const el = document.getElementById(fallbackId);
        if (el) window.getSelection()?.selectAllChildren(el);
      });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Contact the Traks team</DialogTitle>
          <DialogDescription>
            Questions, ideas, something broken? Write to us and we&rsquo;ll get back to you.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 rounded-[14px] bg-well py-2 pl-4 pr-2">
            <div className="min-w-0">
              <p className="text-[13px] text-soft">Email</p>
              <p
                id="contact-email"
                className="select-all truncate text-[14px] font-semibold text-ink"
              >
                {CONTACT_EMAIL}
              </p>
            </div>
            <button
              onClick={() => copy(CONTACT_EMAIL, 'email', 'contact-email')}
              className="flex shrink-0 items-center gap-1.5 rounded-[10px] bg-canvas px-3 py-1.5 text-[13px] font-semibold text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-well transition-colors cursor-pointer"
            >
              {copied === 'email' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-up" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>

          <a
            href={ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-[14px] border border-line px-4 py-3 hover:bg-well transition-colors"
          >
            <span className="flex min-w-0 items-center gap-3">
              <Github className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.8} />
              <span className="min-w-0">
                <span className="block font-semibold">Report a bug or request a feature</span>
                <span className="block truncate text-[13px] text-soft">
                  Open an issue on GitHub
                </span>
              </span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-faint" />
          </a>

          {details && (
            <div className="flex items-center justify-between gap-3 px-1">
              <p className="min-w-0 text-[13px] text-soft">
                Reporting a problem? Include{' '}
                <span id="contact-details" className="select-all font-mono text-ink">
                  {details}
                </span>
              </p>
              <button
                onClick={() => copy(details, 'details', 'contact-details')}
                className="shrink-0 text-[13px] font-semibold text-soft hover:text-ink transition-colors cursor-pointer"
              >
                {copied === 'details' ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
