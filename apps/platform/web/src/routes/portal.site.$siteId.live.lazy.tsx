import { createLazyFileRoute } from '@tanstack/react-router';
import { LiveView } from '@/components/site/LiveView';

export const Route = createLazyFileRoute('/portal/site/$siteId/live')({
  component: LiveView,
});
