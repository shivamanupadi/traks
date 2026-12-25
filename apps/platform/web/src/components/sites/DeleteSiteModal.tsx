import { useEffect, useState, type ReactElement } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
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

export function DeleteSiteModal({
  open,
  onOpenChange,
  site,
  siteId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  site: { name: string; domain: string } | null;
  siteId: string;
}): ReactElement {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setConfirmText('');
      setError('');
    }
  }, [open]);

  const deleteSite = useMutation({
    mutationFn: async () => {
      return api.deleteSite(siteId);
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['site', siteId] });
      queryClient.removeQueries({ queryKey: ['site-analytics', siteId] });
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      onOpenChange(false);
      navigate({ to: '/portal/sites' });
    },
    onError: (err: Error) => setError(err.message),
  });

  // Trimmed: pasting the domain often brings a trailing space, and an exact
  // comparison then blocks deletion with nothing on screen explaining why.
  const canDelete = site !== null && confirmText.trim() === site.domain;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete {site?.name || 'this site'}?</DialogTitle>
          <DialogDescription>
            This permanently removes the site, its tracking keys, goals, segments and funnels, and
            cuts off access to all of its analytics. Raw events already collected stay in your R2
            bucket but can never be viewed from Traks again. This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-3">
            <p>
              Type <span className="font-semibold select-all">{site?.domain}</span> to confirm:
            </p>
            <Input
              placeholder={site?.domain}
              value={confirmText}
              onChange={e => {
                setConfirmText(e.target.value);
                setError('');
              }}
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter' && canDelete) deleteSite.mutate();
              }}
            />
            {error && <p className="text-[13px] text-dn">{error}</p>}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => deleteSite.mutate()}
            disabled={!canDelete}
            isLoading={deleteSite.isPending}
            variant="destructive"
          >
            Delete forever
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
