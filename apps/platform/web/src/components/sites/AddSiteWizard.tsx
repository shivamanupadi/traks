import { useState, type ReactElement } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy } from 'lucide-react';
import { SiteFavicon } from './SiteFavicon';
import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/shell/Page';
import { Input } from '@/components/ui/input';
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
import { FieldError } from '@/components/ui/field-error';
import {
  domainInputError,
  normalizeDomain,
  requiredTextError,
  trackerSnippet,
} from '@traks/shared';
import { useCollectUrl } from '@/lib/config';

type WizardStep = 'details' | 'snippet';

interface CreatedSite {
  id: string;
  name: string;
  domain: string;
  key: string;
}

export function AddSiteWizard({
  open,
  onOpenChange,
  workspaceId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Workspace the new site is created in; omitted → the default workspace. */
  workspaceId?: string;
}): ReactElement {
  const queryClient = useQueryClient();
  const collectUrl = useCollectUrl();
  const [step, setStep] = useState<WizardStep>('details');
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [createdSite, setCreatedSite] = useState<CreatedSite | null>(null);
  const [copied, setCopied] = useState(false);
  const [touched, setTouched] = useState<{ name?: boolean; domain?: boolean }>({});

  // Same rules the API enforces, imported rather than restated so a value can
  // never pass here and fail there.
  const nameError = requiredTextError(name, 100, 'Site name');
  const domainErr = domainInputError(domain);

  const createSite = useMutation({
    mutationFn: async () => {
      // Site timezone drives how dashboard buckets are computed at ingest;
      // default it to the browser's zone instead of UTC.
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      // Normalized here too so the confirmation screen shows the domain that
      // was actually stored, not the URL the user pasted.
      return api.createSite({
        name: name.trim(),
        domain: normalizeDomain(domain),
        timezone,
        workspaceId,
      });
    },
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setCreatedSite({
        id: result.data.id,
        name: result.data.name,
        domain: result.data.domain,
        key: result.key,
      });
      setStep('snippet');
    },
  });

  const reset = (): void => {
    setStep('details');
    setName('');
    setDomain('');
    setCreatedSite(null);
    setCopied(false);
    setTouched({});
    // Without this a failed create left its error on screen the next time the
    // wizard was opened, blaming the new attempt for the old failure.
    createSite.reset();
  };

  const handleClose = (): void => {
    onOpenChange(false);
    // Reset after animation completes
    setTimeout(reset, 200);
  };

  // The favicon is fetched server-side right after create (waitUntil), so it
  // isn't in the create response - poll the site briefly until it lands.
  // Same query key the dashboard uses, so this also warms its cache.
  const { data: siteDetail } = useQuery({
    queryKey: ['site', createdSite?.id],
    queryFn: () => api.getSite(createdSite!.id),
    enabled: !!createdSite,
    refetchInterval: query => {
      const favicon = (query.state.data as any)?.data?.favicon;
      // Stop once it arrives, or give up after ~15s - some sites have none.
      return favicon || query.state.dataUpdateCount > 10 ? false : 1500;
    },
  });
  const favicon = ((siteDetail as any)?.data?.favicon ?? null) as string | null;

  // Empty until the instance config resolves - never guess the collect origin.
  const snippet = createdSite && collectUrl ? trackerSnippet(createdSite.key, collectUrl) : '';

  const handleCopy = async (): Promise<void> => {
    if (!snippet) return;
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const canCreate = !nameError && !domainErr;

  /** Reveal any problems at once when submission is attempted. */
  const submit = (): void => {
    setTouched({ name: true, domain: true });
    if (canCreate) createSite.mutate();
  };

  const stepIndicator = (
    <div className="flex items-center gap-1.5 mb-4">
      <div
        className={`h-1.5 rounded-full transition-all duration-300 ${
          step === 'details' ? 'w-8 bg-pri' : 'w-8 bg-well2'
        }`}
      />
      <div
        className={`h-1.5 rounded-full transition-all duration-300 ${
          step === 'snippet' ? 'w-8 bg-pri' : 'w-8 bg-well2'
        }`}
      />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent onClose={handleClose} className="max-w-md">
        <DialogHeader>
          {stepIndicator}
          {step === 'details' ? (
            <div key="details-header" className="animate-in fade-in-0 duration-150">
              <DialogTitle>Add a site</DialogTitle>
              <DialogDescription>Next you get the code to paste into it.</DialogDescription>
            </div>
          ) : (
            <div key="snippet-header" className="animate-in fade-in-0 duration-150">
              <DialogTitle className="flex items-center gap-2.5">
                <SiteFavicon favicon={favicon} size={22} fallbackClassName="text-soft" />
                {createdSite?.name} is ready
              </DialogTitle>
              <DialogDescription>
                Analytics for <span className="font-semibold text-ink">{createdSite?.domain}</span>{' '}
                starts with the first visit after you add this code.
              </DialogDescription>
            </div>
          )}
        </DialogHeader>

        <DialogBody>
          {step === 'details' ? (
            <div key="details-body" className="space-y-5 animate-in fade-in-0 duration-150">
              <div>
                <label className="mb-2 block text-[14px] font-semibold">Site name</label>
                <Input
                  placeholder="My SaaS"
                  value={name}
                  maxLength={100}
                  aria-invalid={touched.name && !!nameError}
                  onChange={e => setName(e.target.value)}
                  onBlur={() => setTouched(t => ({ ...t, name: true }))}
                  autoFocus
                />
                <FieldError message={touched.name ? nameError : null} />
              </div>
              <div>
                <label className="mb-2 block text-[14px] font-semibold">Domain</label>
                <Input
                  placeholder="example.com"
                  value={domain}
                  maxLength={253}
                  aria-invalid={touched.domain && !!domainErr}
                  onChange={e => setDomain(e.target.value)}
                  onBlur={() => setTouched(t => ({ ...t, domain: true }))}
                  onKeyDown={e => {
                    if (e.key === 'Enter') submit();
                  }}
                />
                {touched.domain && domainErr ? (
                  <FieldError message={domainErr} />
                ) : (
                  <p className="mt-2 text-[13px] text-soft">
                    {domain.trim() && normalizeDomain(domain) !== domain.trim()
                      ? `Will be saved as ${normalizeDomain(domain)}`
                      : 'Just the domain (a pasted URL works too)'}
                  </p>
                )}
              </div>
              {createSite.isError && (
                <p className="text-[13px] text-dn">{createSite.error.message}</p>
              )}
            </div>
          ) : (
            <div key="snippet-body" className="space-y-4 animate-in fade-in-0 duration-150">
              <p className="text-soft">
                Paste this into the{' '}
                <code className="font-mono text-[13px] text-ink">&lt;head&gt;</code> of every page.
                It is 1.5 KB and never slows a page down.
              </p>
              <CodeBlock label="HTML" code={snippet} />
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          {step === 'details' ? (
            <>
              <Button variant="ghost" onClick={handleClose}>
                Cancel
              </Button>
              <Button onClick={submit} isLoading={createSite.isPending}>
                Continue
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy code'}
              </Button>
              <Button onClick={handleClose}>Done</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
