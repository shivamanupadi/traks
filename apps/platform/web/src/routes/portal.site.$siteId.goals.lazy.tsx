import { createLazyFileRoute } from '@tanstack/react-router';
import { GoalsScreen } from '@/components/site/screens';

export const Route = createLazyFileRoute('/portal/site/$siteId/goals')({
  component: GoalsScreen,
});
