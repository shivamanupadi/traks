import { createFileRoute, redirect } from '@tanstack/react-router';
import { TOC, topicPath } from '@/docs/toc';
import { TopicPage } from '@/docs/TopicPage';

export const Route = createFileRoute('/docs/')({
  // Every topic used to be a section of this page, so /docs#agents is out there
  // in links, dashboards and agents' notes.
  beforeLoad: ({ location }) => {
    const id = location.hash;
    if (id !== TOC[0].id && TOC.some(t => t.id === id)) {
      throw redirect({ to: topicPath(id), replace: true });
    }
  },
  component: () => <TopicPage id={TOC[0].id} />,
});
