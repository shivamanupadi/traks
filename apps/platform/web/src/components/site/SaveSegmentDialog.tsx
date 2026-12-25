import { useState, type ReactElement } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type AnalyticsFilters } from '@/lib/api';
import { describeFilter } from '@/lib/filters';
import { segmentsQuery } from '@/lib/queries';
import { useSite } from '@/lib/site';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function SaveSegmentDialog({ onClose }: { onClose: () => void }): ReactElement {
  const { siteId, filters } = useSite();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const save = useMutation({
    mutationFn: () =>
      api.createSegment(siteId, {
        name: name.trim(),
        filters: filters as Record<string, string>,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: segmentsQuery(siteId).queryKey });
      onClose();
    },
  });
  const active = Object.entries(filters).filter(([, v]) => v) as [keyof AnalyticsFilters, string][];

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent onClose={onClose} className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Save segment</DialogTitle>
          <DialogDescription>Use these filters again from the Filter menu.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {active.map(([key, value]) => (
              <span
                key={key}
                className="max-w-full truncate rounded-[10px] bg-wash px-3 py-1.5 text-[13px]"
              >
                {describeFilter(key, value)}
              </span>
            ))}
          </div>
          <Input
            aria-label="Segment name"
            placeholder="Google on phones"
            value={name}
            onChange={e => {
              setName(e.target.value);
              save.reset();
            }}
            autoFocus
            onKeyDown={e => {
              if (e.key === 'Enter' && name.trim() && !save.isPending) save.mutate();
            }}
          />
          {save.isError && <p className="mt-2 text-[13px] text-dn">{save.error.message}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => save.mutate()}
            disabled={name.trim().length === 0}
            isLoading={save.isPending}
          >
            Save segment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
