import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { findInstallGuide, guideWithSnippet } from '@traks/shared';
import { A, Article, Note, Steps } from '@/docs/ui';
import { EXAMPLE_COLLECT_URL } from '@/lib/config';
import { CodeBlock } from '@/ui/Code';

export const Route = createFileRoute('/docs/install/$slug')({
  component: GuidePage,
});

function GuidePage(): ReactElement {
  const { slug } = Route.useParams();
  const raw = findInstallGuide(slug);
  // Public pages show a placeholder key; the dashboard's install dialog
  // renders these same guides with the site's real snippet.
  const guide = raw && guideWithSnippet(raw, 'YOUR_SITE_KEY', EXAMPLE_COLLECT_URL);

  if (!guide) {
    return (
      <>
        <h1>Guide not found</h1>
        <p className="lead">
          No guide for “{slug}”. The <A to="/docs/install/html">HTML guide</A> covers any stack that
          renders a &lt;head&gt;.
        </p>
      </>
    );
  }

  return (
    <Article
      title={`Install on ${guide.name}`}
      lead={`${guide.blurb} Add the site in your dashboard first; Install there shows this same code with your real site key.`}
    >
      <Steps
        items={guide.steps.map(step => ({
          title: step.title,
          body: (
            <>
              {step.body && <p>{step.body}</p>}
              {step.code && (
                <CodeBlock title={step.code.filename ?? step.code.lang} code={step.code.code} />
              )}
            </>
          ),
        }))}
      />
      <Note>
        Then <A to="/docs/verify">check that it works</A> and add{' '}
        <A to="/docs/events">custom events</A>.
      </Note>
    </Article>
  );
}
