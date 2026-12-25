import { createLazyFileRoute } from '@tanstack/react-router';
import { EventsScreen } from '@/components/site/screens';

export const Route = createLazyFileRoute('/portal/site/$siteId/events')({
  component: EventsScreen,
});
