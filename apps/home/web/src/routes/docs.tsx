import type { ReactElement } from 'react';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { JumpMenu, Sidebar } from '@/docs/ui';
import { Site } from '@/ui/Site';

export const Route = createFileRoute('/docs')({
  component: () => (
    <Site>
      <DocsLayout />
    </Site>
  ),
});

function DocsLayout(): ReactElement {
  return (
    <div className="wrapx docs">
      <Sidebar />
      <JumpMenu />
      <main className="art">
        <Outlet />
      </main>
    </div>
  );
}
