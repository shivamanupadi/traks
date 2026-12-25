import { createLazyFileRoute } from '@tanstack/react-router';
import { AudienceScreen } from '@/components/site/screens';

export const Route = createLazyFileRoute('/portal/site/$siteId/audience')({
  component: AudienceScreen,
});
