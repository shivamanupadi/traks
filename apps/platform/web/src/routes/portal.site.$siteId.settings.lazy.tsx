import { createLazyFileRoute } from '@tanstack/react-router';
import { SiteSettings } from '@/components/site/SiteSettings';

export const Route = createLazyFileRoute('/portal/site/$siteId/settings')({
  component: SiteSettings,
});
