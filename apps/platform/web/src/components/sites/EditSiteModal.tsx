import { useState, type ReactElement } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { domainInputError, normalizeDomain, requiredTextError } from '@traks/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TimezoneSelect } from '@/components/ui/timezone-select';
import { FieldError } from '@/components/ui/field-error';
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

export function EditSiteModal({
  open,
  onOpenChange,
  site,
  siteId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  site: {
    name: string;
    domain: string;
    timezone?: string;
  } | null;
  siteId: string;
}): ReactElement {
  const queryClient = useQueryClient();
  // Mounted once per opening, so the fields start from the site as it was then
  // and a refresh behind the dialog never overwrites what is being typed.
  const [name, setName] = useState(site?.name ?? '');
  const [domain, setDomain] = useState(site?.domain ?? '');
  const [timezone, setTimezone] = useState(site?.timezone || 'UTC');
  const [error, setError] = useState('');
  const [touched, setTouched] = useState<{ name?: boolean; domain?: boolean }>({});

  const updateSite = useMutation({
    mutationFn: async () => {
      // Normalized on the way out so a pasted URL is stored as the bare host
      // the collect worker matches origins against.
      return api.updateSite(siteId, {
        name: name.trim(),
        domain: normalizeDomain(domain),
        timezone,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site', siteId] });
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      // Bucket windows depend on the timezone - refetch everything.
      queryClient.invalidateQueries({ queryKey: ['site-analytics', siteId] });
      // The API refreshes the favicon behind the response; pick it up once
      // that has had a moment to land so the new icon shows without a reload.
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['site', siteId] });
        queryClient.invalidateQueries({ queryKey: ['sites'] });
      }, 2500);
      onOpenChange(false);
    },
    // The API already sends a readable sentence for every failure it knows
    // about, including the 409 for a duplicate domain.
    onError: (err: Error) => setError(err.message),
  });

  const nameError = requiredTextError(name, 100, 'Site name');
  const domainErr = domainInputError(domain);
  const canSave = !nameError && !domainErr;

  const save = (): void => {
    setTouched({ name: true, domain: true });
    if (canSave) updateSite.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit site</DialogTitle>
          <DialogDescription>Its name, domain and time zone.</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-[14px] font-semibold">Site name</label>
              <Input
                placeholder="My SaaS"
                value={name}
                maxLength={100}
                aria-invalid={touched.name && !!nameError}
                onChange={e => {
                  setName(e.target.value);
                  setError('');
                }}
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
                onChange={e => {
                  setDomain(e.target.value);
                  setError('');
                }}
                onBlur={() => setTouched(t => ({ ...t, domain: true }))}
                onKeyDown={e => {
                  if (e.key === 'Enter') save();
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
            <div>
              <label className="mb-2 block text-[14px] font-semibold">Time zone</label>
              <TimezoneSelect
                value={timezone}
                onChange={tz => {
                  setTimezone(tz);
                  setError('');
                }}
              />
              <p className="mt-2 text-[13px] text-soft">
                Days on the dashboard start and end in this zone.
              </p>
            </div>
            {error && <p className="text-[13px] text-dn">{error}</p>}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-[13px]">
            Cancel
          </Button>
          <Button onClick={save} isLoading={updateSite.isPending}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
