import { useEffect, useState, type ReactElement } from 'react';
import { createFileRoute, Link, useLocation } from '@tanstack/react-router';
import { SECTIONS, useChangelog, type SectionKey } from '@/changelog/data';
import { Release } from '@/changelog/Release';
import { useTitle } from '@/lib/title';
import { Site } from '@/ui/Site';

export const Route = createFileRoute('/changelog')({
  component: () => (
    <Site>
      <ChangelogPage />
    </Site>
  ),
});

const FIRST = 8;

/** Every published platform release, newest first. Same data as the notes on
 *  /update; this is the shareable version, with a link per release. */
function ChangelogPage(): ReactElement {
  useTitle('Changelog');
  const entries = useChangelog();
  const { hash } = useLocation();
  const [only, setOnly] = useState<SectionKey | undefined>();
  const [all, setAll] = useState(false);

  const kinds = SECTIONS.filter(s => entries?.some(e => e.sections[s.key]?.length));
  const matching = (entries ?? []).filter(e => !only || e.sections[only]?.length);
  // A link to an older release has to show it.
  const linked = entries?.findIndex(e => `v${e.version}` === hash) ?? -1;
  const shown = all || linked >= FIRST ? matching : matching.slice(0, FIRST);

  // The notes arrive after the page, too late for the browser's own jump.
  useEffect(() => {
    if (linked >= 0) document.getElementById(hash)?.scrollIntoView();
  }, [linked, hash]);

  return (
    <main className="wrapx log0">
      <div className="lh0">
        <div>
          <h1>Changelog</h1>
          <p className="soft">
            What your instance gets when you{' '}
            <Link className="lk" to="/update">
              update
            </Link>
            .{entries && entries.length > 0 && ` The latest version is ${entries[0].version}.`}
          </p>
        </div>
        {kinds.length > 1 && (
          <div className="seg" role="group" aria-label="Show">
            {[{ key: undefined, label: 'All' }, ...kinds].map(k => (
              <button key={k.label} aria-pressed={k.key === only} onClick={() => setOnly(k.key)}>
                {k.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {entries === null && <p className="soft">Loading release notes…</p>}
      {entries?.length === 0 && <p className="soft">No release notes have been published yet.</p>}
      {shown.map(e => (
        <Release key={e.version} entry={e} only={only} />
      ))}
      {shown.length < matching.length && (
        <p className="older">
          <button className="btn" onClick={() => setAll(true)}>
            Show {matching.length - shown.length} older versions
          </button>
        </p>
      )}
    </main>
  );
}
