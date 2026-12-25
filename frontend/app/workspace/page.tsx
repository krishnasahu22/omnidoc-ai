'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { type ToolId } from '@/lib/tools';
import { ToolWorkspace } from '@/components/ToolWorkspace';

function WorkspaceWithParams() {
  const searchParams = useSearchParams();
  const toolParam = searchParams.get('tool') as ToolId | null;
  return <ToolWorkspace mode="page" initialToolId={toolParam} />;
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-gutter-md py-section text-center font-body text-body-md text-light-on-surface-variant">
          Loading workspace...
        </div>
      }
    >
      <WorkspaceWithParams />
    </Suspense>
  );
}
