import { createLazyFileRoute } from '@tanstack/react-router';
import { FunnelsScreen } from '@/components/site/screens';

export const Route = createLazyFileRoute('/portal/site/$siteId/funnels')({
  component: FunnelsScreen,
});
