import { createFileRoute } from '@tanstack/react-router';
import { validateSiteSearch } from '@/lib/siteSearch';

/** Public dashboard: /share/<site id>, no sign-in (see share.$siteId.lazy). */
export const Route = createFileRoute('/share/$siteId')({
  validateSearch: validateSiteSearch,
});
