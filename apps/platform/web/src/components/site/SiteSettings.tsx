import type { ReactElement } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Trash2 } from 'lucide-react';
import { trackerSnippet, type SegmentDef } from '@traks/shared';
import { api } from '@/lib/api';
import { useCollectUrl } from '@/lib/config';
import { segmentsQuery } from '@/lib/queries';
import { useSite } from '@/lib/site';
import { Button } from '@/components/ui/button';
import { CodeBlock, SettingRow } from '@/components/shell/Page';
import { SiteMark } from '@/components/shell/Sidebar';
import { ScreenHead, segmentText } from './ScreenHead';

export function SiteSettings(): ReactElement {
  const { siteId, site, canManage, openDialog } = useSite();
  const collectUrl = useCollectUrl();
  const key = site?.apiKeys?.[0]?.key;
  // Empty until the instance config resolves: never guess the collect origin.
  const snippet = key && collectUrl ? trackerSnippet(key, collectUrl) : '';

  return (
    <>
      <ScreenHead
        dated={false}
        eyebrow={<span className="truncate">{site?.domain ?? ' '}</span>}
        title={site ? `${site.name} settings` : undefined}
      />
      <SettingRow title="Site" hint="Days start and end in its time zone.">
        <div className="flex flex-wrap items-center gap-2.5">
          <SiteMark favicon={site?.favicon} className="h-11 w-11 rounded-xl" />
          <div className="min-w-0 flex-1">
            <b className="block truncate font-semibold">{site?.name}</b>
            <span className="block truncate text-soft">
              {site?.domain}
              {site?.timezone ? `, ${site.timezone.replaceAll('_', ' ')}` : ''}
            </span>
          </div>
          {canManage && (
            <Button variant="outline" onClick={() => openDialog({ kind: 'edit' })}>
              Edit
            </Button>
          )}
        </div>
      </SettingRow>
      <SettingRow title="Tracking code" hint="Goes in the head of every page.">
        <CodeBlock label="HTML" code={snippet} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => openDialog({ kind: 'install' })}>
            Guides for your platform
          </Button>
        </div>
      </SettingRow>
      {canManage && (
        <SettingRow
          title="Public page"
          hint={
            site?.public ? 'Anyone with the link can see it.' : 'Only members can see this site.'
          }
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => openDialog({ kind: 'share' })}>
              Sharing options
            </Button>
            {site?.public && (
              <Button variant="outline" asChild>
                <a href={`/share/${siteId}`} target="_blank" rel="noopener noreferrer">
                  Open it
                  <ExternalLink className="h-4 w-4" strokeWidth={1.8} />
                </a>
              </Button>
            )}
          </div>
        </SettingRow>
      )}
      <SettingRow title="Segments" hint="Saved filters for this site.">
        <Segments />
      </SettingRow>
      {canManage && (
        <SettingRow title="Delete site" hint="Removes the site and all its data.">
          <Button
            variant="outline"
            className="text-dn"
            onClick={() => openDialog({ kind: 'delete' })}
          >
            Delete {site?.name}
          </Button>
        </SettingRow>
      )}
    </>
  );
}

function Segments(): ReactElement {
  const { siteId } = useSite();
  const client = useQueryClient();
  const query = segmentsQuery(siteId);
  const segmentsQ = useQuery(query);
  const segments = ((segmentsQ.data as any)?.data ?? []) as SegmentDef[];
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteSegment(siteId, id),
    onSuccess: () => client.invalidateQueries({ queryKey: query.queryKey }),
  });

  if (segmentsQ.isPending) return <p className="text-soft">Loading…</p>;
  if (segmentsQ.isError) return <p className="text-dn">Couldn&rsquo;t load your segments.</p>;
  if (segments.length === 0) {
    return <p className="text-soft">None saved. Filter any screen, then save it as a segment.</p>;
  }
  return (
    <>
      <ul>
        {segments.map(s => (
          <li
            key={s.id}
            className="flex min-h-[58px] items-center gap-3 border-t border-line first:border-t-0"
          >
            <span className="min-w-0 flex-1">
              <b className="block truncate font-semibold">{s.name}</b>
              <small className="block truncate text-[13px] text-soft">{segmentText(s)}</small>
            </span>
            <button
              onClick={() => remove.mutate(s.id)}
              disabled={remove.isPending}
              aria-label={`Delete ${s.name}`}
              className="grid h-9 w-9 place-items-center rounded-[10px] text-soft hover:bg-well hover:text-dn"
            >
              <Trash2 className="h-[17px] w-[17px]" strokeWidth={1.8} />
            </button>
          </li>
        ))}
      </ul>
      {remove.isError && <p className="mt-2 text-[13px] text-dn">{remove.error.message}</p>}
    </>
  );
}
