import { useState, type ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { INSTALL_GUIDES, guideWithSnippet } from '@traks/shared';
import { EXAMPLE_COLLECT_URL } from '@/lib/config';
import { PLAUSIBLE_SNIPPET } from '@/docs/toc';
import { CodeBlock } from '@/ui/Code';

const PLAUSIBLE = 'plausible';

/** The tracker snippet for whatever the site is built with. */
export function Install(): ReactElement {
  const [stack, setStack] = useState('html');
  const raw = INSTALL_GUIDES.find(g => g.slug === stack);
  const guide = raw && guideWithSnippet(raw, 'YOUR_SITE_KEY', EXAMPLE_COLLECT_URL);
  const sample = guide?.steps.find(s => s.code)?.code;
  return (
    <div>
      <div className="stacks" role="group" aria-label="Your site is built with">
        {[...INSTALL_GUIDES, { slug: PLAUSIBLE, name: 'Plausible' }].map(g => (
          <button key={g.slug} aria-pressed={g.slug === stack} onClick={() => setStack(g.slug)}>
            {g.name}
          </button>
        ))}
      </div>
      {guide && sample ? (
        <>
          <CodeBlock key={stack} title={sample.filename ?? sample.lang} code={sample.code} />
          <p className="soft under">
            {guide.blurb}{' '}
            <Link className="lk" to="/docs/install/$slug" params={{ slug: guide.slug }}>
              Full guide
            </Link>
          </p>
        </>
      ) : (
        <>
          <CodeBlock key={stack} title="Coming from Plausible" code={PLAUSIBLE_SNIPPET} />
          <p className="soft under">
            Keep the snippet you have and point it at your own collector.{' '}
            <Link className="lk" to="/docs/$topic" params={{ topic: PLAUSIBLE }}>
              How moving works
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
