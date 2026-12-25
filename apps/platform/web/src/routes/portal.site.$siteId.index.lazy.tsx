import { createLazyFileRoute } from '@tanstack/react-router';
import { Overview } from '@/components/site/Overview';

export const Route = createLazyFileRoute('/portal/site/$siteId/')({
  component: Overview,
});
