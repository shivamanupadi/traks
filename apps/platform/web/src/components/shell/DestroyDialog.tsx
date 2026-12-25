import { ExternalLink } from 'lucide-react';
import { destroyUrl, useInstanceConfig } from '@/lib/config';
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

/**
 * What "destroy" means, before anyone leaves for the wizard. The wizard on
 * traks.dev does the actual teardown and asks for the instance name to be
 * typed; this is the plain-language briefing so nobody arrives there
 * surprised. Opens the wizard in a new tab with this instance pre-filled.
 */
export function DestroyDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}): React.ReactNode {
  const config = useInstanceConfig();
  const name = config?.instanceName;
  const removed: { label: string; detail: string }[] = [
    { label: 'Both Workers', detail: 'collect and dashboard' },
    { label: 'Database and cache', detail: 'D1 and KV' },
    { label: 'Event pipeline', detail: 'stream, sink and catalog' },
    { label: 'Everything in the dashboard', detail: 'sites, goals, funnels, members, history' },
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {name ? (
              <>
                Destroy <span className="font-mono">{name}</span>?
              </>
            ) : (
              'Destroy this instance?'
            )}
          </DialogTitle>
          <DialogDescription>
            Everything Traks created in your Cloudflare account is removed. There is no undo.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          <div className="rounded-[14px] bg-well px-4 py-3">
            <p className="mb-2 font-semibold">Removed from your account</p>
            <ul className="flex flex-col gap-1.5">
              {removed.map(item => (
                <li key={item.label} className="flex items-baseline gap-2.5">
                  <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-faint" />
                  <span className="font-semibold">{item.label}</span>
                  <span className="text-soft">{item.detail}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[14px] bg-dn/10 px-4 py-3 text-dn">
            The raw events bucket is emptied only if you give the wizard a storage token. Without
            one it stays in your account and keeps costing R2 storage.
          </div>
          <p className="text-soft">
            Nothing is deleted yet. The wizard on traks.dev asks you to type the instance name
            before it removes anything.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              window.open(destroyUrl(config), '_blank', 'noopener,noreferrer');
              onOpenChange(false);
            }}
            variant="destructive"
          >
            Continue on traks.dev
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
