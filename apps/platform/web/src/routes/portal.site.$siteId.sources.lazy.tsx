import { createLazyFileRoute } from '@tanstack/react-router';
import { SourcesScreen } from '@/components/site/screens';

export const Route = createLazyFileRoute('/portal/site/$siteId/sources')({
  component: SourcesScreen,
});
