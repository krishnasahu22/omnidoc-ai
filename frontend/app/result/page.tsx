'use client';

import React from 'react';
import Link from 'next/link';
import { getToolById } from '@/lib/tools';
import { useOmniDoc } from '@/components/OmniDocContext';
import { ResultModal } from '@/components/ResultModal';

export default function ResultPage() {
  const { activeToolId, uploadedFiles, latestResult } = useOmniDoc();
  const tool = getToolById(activeToolId);

  if (!latestResult) {
    return (
      <main className="mx-auto max-w-2xl px-gutter-md py-section text-center flex flex-col items-center gap-gutter-md">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          No processed result yet.
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Select any PDF or AI tool from the dashboard to process a file and view its output.
        </p>
        <Link
          href="/"
          className="inline-flex items-center px-gutter-xl py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
        >
          Browse All 33 Tools
        </Link>
      </main>
    );
  }

  return (
    <ResultModal
      tool={tool}
      docName={uploadedFiles[0]?.name || tool.name}
      result={latestResult}
      isStandalone
    />
  );
}
