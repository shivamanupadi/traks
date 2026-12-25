import type { ReactElement } from 'react';
import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { TOC } from '@/docs/toc';
import { TopicPage } from '@/docs/TopicPage';

export const Route = createFileRoute('/docs/$topic')({
  beforeLoad: ({ params }) => {
    if (params.topic === TOC[0].id) throw redirect({ to: '/docs', replace: true });
    if (!TOC.some(t => t.id === params.topic)) throw notFound({ routeId: '__root__' });
  },
  component: TopicRoute,
});

function TopicRoute(): ReactElement {
  const { topic } = Route.useParams();
  return <TopicPage key={topic} id={topic} />;
}
