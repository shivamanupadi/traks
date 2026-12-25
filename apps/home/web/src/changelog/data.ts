import { useEffect, useState } from 'react';

/**
 * Release notes as published by installer/upload-release.mjs from
 * CHANGELOG.md (see installer/changelog.mjs for the shape). Bullets are plain
 * text with `code` spans; nothing else is rendered as markup.
 */
export interface ReleaseEntry {
  version: string;
  date: string;
  sections: Record<'added' | 'changed' | 'fixed' | 'breaking', string[]>;
}

export type SectionKey = keyof ReleaseEntry['sections'];

export const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: 'breaking', label: 'Breaking' },
  { key: 'added', label: 'Added' },
  { key: 'changed', label: 'Changed' },
  { key: 'fixed', label: 'Fixed' },
];

/** Fetches the published changelog once; `null` while loading, `[]` when none is published.
 *  Cache-busted: the endpoint is edge-cached for five minutes, and a release
 *  page that lags a release by five minutes reads as broken. */
export function useChangelog(): ReleaseEntry[] | null {
  const [entries, setEntries] = useState<ReleaseEntry[] | null>(null);
  useEffect(() => {
    void fetch(`/api/deploy/changelog?bust=${Date.now()}`)
      .then(r => (r.ok ? (r.json() as Promise<{ data: ReleaseEntry[] }>) : { data: [] }))
      .then(({ data }) => setEntries(Array.isArray(data) ? data : []))
      .catch(() => setEntries([]));
  }, []);
  return entries;
}

/** Numeric semver compare: negative when a < b. Non-numeric parts sort as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(n => Number(n) || 0);
  const pb = b.split('.').map(n => Number(n) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Entries newer than `from` (exclusive) up to and including `to`. */
export function entriesBetween(
  entries: ReleaseEntry[],
  from: string | undefined,
  to: string | undefined
): ReleaseEntry[] {
  return entries.filter(
    e =>
      (!from || compareVersions(e.version, from) > 0) &&
      (!to || compareVersions(e.version, to) <= 0)
  );
}

export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
}
