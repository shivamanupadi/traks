import { useState, type ReactElement } from 'react';
import { INSTALL_GUIDES, findInstallGuide, guideWithSnippet, trackerSnippet } from '@traks/shared';
import { Button } from '@/components/ui/button';
import { CodeBlock, CopyButton } from '@/components/shell/Page';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { PlatformSelect } from '@/components/install/PlatformSelect';
import { useCollectUrl } from '@/lib/config';

export function InstallModal({
  open,
  onOpenChange,
  site,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  site: { domain: string; apiKeys?: { key: string }[] } | null;
}): ReactElement {
  const collectUrl = useCollectUrl();
  const [platform, setPlatform] = useState('html');

  const siteKey = site?.apiKeys?.[0]?.key ?? '';
  // Empty until the instance config resolves - never guess the collect origin.
  const snippet = siteKey && collectUrl ? trackerSnippet(siteKey, collectUrl) : '';
  // The shared install guides, with THIS site's real snippet substituted in -
  // the same content traks.dev/guides shows with a placeholder key.
  const rawGuide = findInstallGuide(platform) ?? INSTALL_GUIDES[0];
  const guide = snippet ? guideWithSnippet(rawGuide, siteKey, collectUrl!) : rawGuide;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Traks to your site</DialogTitle>
          <DialogDescription>
            Pick what <span className="font-semibold text-ink">{site?.domain}</span> is built with.
            Your site key is already filled in.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-4">
            <PlatformSelect guides={INSTALL_GUIDES} value={platform} onChange={setPlatform} />

            <div className="space-y-4">
              {guide.steps.map((step, i) => (
                <div key={step.title}>
                  <p className="font-semibold">
                    {i + 1}. {step.title}
                  </p>
                  {step.body && <p className="mt-1 text-soft">{step.body}</p>}
                  {step.code && (
                    <div className="mt-2">
                      <CodeBlock label={step.code.filename ?? 'Code'} code={step.code.code} />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <p className="text-soft">
              The script is 1.5 KB, loads after your page and shows visits within seconds.
            </p>
          </div>
        </DialogBody>

        <DialogFooter>
          <CopyButton text={snippet} label="Copy code" variant="ghost" />
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
