import { createLazyFileRoute } from '@tanstack/react-router';
import { PagesScreen } from '@/components/site/screens';

export const Route = createLazyFileRoute('/portal/site/$siteId/pages')({
  component: PagesScreen,
});
