import { createLazyFileRoute } from '@tanstack/react-router';
import { BotsScreen } from '@/components/site/screens';

export const Route = createLazyFileRoute('/portal/site/$siteId/bots')({
  component: BotsScreen,
});
