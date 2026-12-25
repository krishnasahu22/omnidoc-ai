'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PlagiarismChecker } from '@/components/PlagiarismChecker';

export default function PlagiarismCheckerPage() {
  return (
    <main className="mx-auto max-w-6xl px-gutter-md pb-section pt-gutter-xl flex flex-col gap-5">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/85 border border-indigo-border font-label text-xs font-medium text-slate-700 hover:border-indigo-accent hover:text-indigo-700 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to All Tools</span>
        </Link>
      </div>
      <PlagiarismChecker />
    </main>
  );
}
