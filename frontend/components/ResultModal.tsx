'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  X,
} from 'lucide-react';
import { type ToolDefinition } from '@/lib/tools';
import {
  FASTAPI_BASE_URL,
  downloadPlagiarismPdfReport,
  triggerBlobDownload,
  type AcademicHumanizeResult,
  type DetectAiSentencesResult,
  type GrammarCheckResult,
  type PlagiarismAnalysisResult,
  type ProcessDocumentResult,
} from '@/lib/api';
import { cn, formatFileSize } from '@/lib/utils';
import { MagneticPrimaryButton } from './ui/MagneticPrimaryButton';
import { PlagiarismDashboardCard } from './PlagiarismDashboardCard';
import { PlagiarismLeftPanel, type LeftPanelTab } from './PlagiarismLeftPanel';

export interface PlagiarismInteractiveControls {
  activeTab: LeftPanelTab;
  onTabChange: (tab: LeftPanelTab) => void;
  sentenceAnalysis: DetectAiSentencesResult | null;
  isLoadingSentences: boolean;
  sentenceError: string | null;
  onRetrySentenceScan: () => void;
  onReplaceSentence: (sentenceId: number) => void;
  onAutoHumanizeAll: () => void;
  isBulkHumanizing: boolean;
  onResetOriginal: () => void;
  canResetOriginal: boolean;
  beforeAfterComparison: { beforeAi: number; afterAi: number } | null;
  onOpenAiHighlighter: () => void;
}

export interface ResultModalProps {
  tool: ToolDefinition;
  docName: string;
  result: ProcessDocumentResult;
  onClose?: () => void;
  isStandalone?: boolean;
  scannedText?: string;
  onHumanizedText?: (res: AcademicHumanizeResult) => void;
  apiBaseUrl?: string;
  interactiveControls?: PlagiarismInteractiveControls;
}

function PlagiarismResultContent({
  plagiarism,
  grammar,
  scannedText,
  onDownloadReport,
  isDownloadingReport,
  actionStatus,
  onHumanizedText,
  apiBaseUrl,
  interactiveControls,
}: {
  plagiarism: PlagiarismAnalysisResult;
  grammar?: GrammarCheckResult;
  scannedText?: string;
  onDownloadReport: () => void;
  isDownloadingReport: boolean;
  actionStatus: string | null;
  onHumanizedText?: (res: AcademicHumanizeResult) => void;
  apiBaseUrl?: string;
  interactiveControls?: PlagiarismInteractiveControls;
}) {
  const [fallbackTab, setFallbackTab] = useState<LeftPanelTab>('passages');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
      <PlagiarismLeftPanel
        plagiarism={plagiarism}
        grammar={grammar}
        activeTab={interactiveControls?.activeTab ?? fallbackTab}
        onTabChange={interactiveControls?.onTabChange ?? setFallbackTab}
        sentenceAnalysis={interactiveControls?.sentenceAnalysis ?? null}
        isLoadingSentences={interactiveControls?.isLoadingSentences ?? false}
        sentenceError={interactiveControls?.sentenceError ?? null}
        onRetrySentenceScan={interactiveControls?.onRetrySentenceScan}
        onReplaceSentence={interactiveControls?.onReplaceSentence ?? (() => {})}
        onAutoHumanizeAll={interactiveControls?.onAutoHumanizeAll ?? (() => {})}
        isBulkHumanizing={interactiveControls?.isBulkHumanizing ?? false}
        onResetOriginal={interactiveControls?.onResetOriginal ?? (() => {})}
        canResetOriginal={interactiveControls?.canResetOriginal ?? false}
        beforeAfterComparison={interactiveControls?.beforeAfterComparison ?? null}
        pillLayoutId="modalLeftPanelTabPill"
      />

      {/* Right: Upgraded Dual Plagiarism & AI Detection Dashboard Card */}
      <PlagiarismDashboardCard
        plagiarism={plagiarism}
        scannedText={scannedText}
        onDownloadReport={onDownloadReport}
        isDownloadingReport={isDownloadingReport}
        actionStatus={actionStatus}
        onHumanizedText={onHumanizedText}
        onOpenAiHighlighter={interactiveControls?.onOpenAiHighlighter}
        apiBaseUrl={apiBaseUrl}
        className="lg:col-span-5"
      />
    </div>
  );
}

export function ResultModal({
  tool,
  docName,
  result,
  onClose,
  isStandalone = false,
  scannedText,
  onHumanizedText,
  apiBaseUrl,
  interactiveControls,
}: ResultModalProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);
  const [actionStatus, setActionStatus] = useState<string | null>(
    result.autoDownloaded
      ? `Downloaded ${result.outputFilename} automatically.`
      : null
  );

  const originalSizeLabel = formatFileSize(result.originalBytes);
  const newSizeLabel = formatFileSize(result.optimizedBytes);
  const reductionPct = Math.max(0, Math.min(99, result.reductionPercent));

  const handleCopy = () => {
    const text =
      result.rawTextPreview ||
      result.summaryPoints.map((p) => `${p.text} ${p.citation}`).join('\n');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (result.blob) {
      triggerBlobDownload(result.blob, result.outputFilename);
      setActionStatus(`Downloaded ${result.outputFilename} (${newSizeLabel}).`);
    }
  };

  const handleDownloadPlagiarismReport = async () => {
    if (!result.plagiarism) return;
    setIsDownloadingReport(true);
    try {
      const savedName = await downloadPlagiarismPdfReport(result.plagiarism);
      setActionStatus(`Downloaded Turnitin-style PDF report: ${savedName}`);
    } catch (err) {
      setActionStatus(
        err instanceof Error ? err.message : 'Could not generate PDF report.'
      );
    } finally {
      setIsDownloadingReport(false);
    }
  };

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      router.push('/workspace');
    }
  };

  const cardContent = (
    <motion.section
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
      transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
      className="w-full max-w-4xl rounded-2xl bg-light-surface-container-lowest/95 backdrop-blur-md border border-indigo-border p-4 sm:p-6 shadow-lg flex flex-col gap-6 sm:gap-gutter-xl max-h-[92dvh] overflow-y-auto"
    >
      {/* Modal Header */}
      <header className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-indigo-border/60">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="inline-flex items-center justify-center px-2 py-1 rounded-full bg-white/90 border border-indigo-border shrink-0">
            <img
              src="/logo-od.svg"
              alt="OmniDoc AI"
              className="h-6 w-auto mix-blend-multiply select-none"
            />
          </span>
          <h1
            id="result-modal-title"
            className="font-headline text-headline-md text-light-on-surface truncate"
          >
            {tool.name} -{' '}
            <em className="font-display italic font-normal text-[1.12em] text-light-primary">
              {docName}
            </em>
          </h1>
        </div>

        <motion.button
          type="button"
          onClick={handleClose}
          aria-label="Close result dialog"
          whileHover={
            shouldReduceMotion
              ? undefined
              : {
                  borderColor: '#4F46E5',
                  color: '#3525CD',
                  rotate: 90,
                  transition: { duration: 0.2 },
                }
          }
          whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low border border-indigo-border text-light-on-surface cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent"
        >
          <X className="w-[18px] h-[18px]" aria-hidden="true" />
        </motion.button>
      </header>

      {result.plagiarism ? (
        <PlagiarismResultContent
          plagiarism={result.plagiarism}
          grammar={result.grammar}
          scannedText={scannedText}
          onDownloadReport={handleDownloadPlagiarismReport}
          isDownloadingReport={isDownloadingReport}
          actionStatus={actionStatus}
          onHumanizedText={onHumanizedText}
          apiBaseUrl={apiBaseUrl}
          interactiveControls={interactiveControls}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
          {/* Left: Output / Summary / Diff */}
          <article className="lg:col-span-7 rounded-xl bg-light-surface-container-low/75 backdrop-blur-md border border-indigo-border p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {tool.resultHeading}
                  </h2>
                  <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                    {result.outputFilename}
                    {result.pageCount ? ` · ${result.pageCount} page(s)` : ''}
                  </span>
                </div>

                <motion.button
                  id="copy-summary-btn"
                  type="button"
                  onClick={handleCopy}
                  whileHover={
                    shouldReduceMotion
                      ? undefined
                      : { borderColor: '#4F46E5', y: -1, transition: { duration: 0.15 } }
                  }
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-indigo-border text-light-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span className="font-mono text-label-sm">
                    {copied ? 'Copied' : 'Copy'}
                  </span>
                </motion.button>
              </div>

              <ul className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-indigo-border/60 max-h-64 overflow-y-auto pr-1">
                {result.summaryPoints.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-gutter-sm">
                    <span
                      className="mt-2 w-1.5 h-1.5 rounded-full bg-light-primary shrink-0"
                      aria-hidden="true"
                    />
                    <p className="font-body text-body-md text-light-on-surface text-pretty">
                      {point.text}
                      {point.citation ? (
                        <>
                          {' '}
                          <span className="font-mono text-label-sm text-light-primary">
                            {point.citation}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-indigo-border/60">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>Private &amp; Secure · Files are processed instantly</span>
              </span>
              {result.modelUsed && (
                <span className="text-xs text-slate-400">
                  {result.modelUsed}
                </span>
              )}
            </div>
          </article>

          {/* Right: Metrics & Download File */}
          <aside className="lg:col-span-5 rounded-xl bg-light-surface-container-lowest/90 backdrop-blur-md border border-indigo-border p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col items-center text-center gap-gutter-md pt-gutter-sm">
              <motion.div
                initial={shouldReduceMotion ? undefined : { scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 22, delay: 0.08 }}
                className="relative inline-flex items-center justify-center"
              >
                <div
                  aria-hidden="true"
                  className="absolute -inset-3 rounded-full bg-soft-lavender/90 blur-xl"
                />
                <span className="relative inline-flex items-center justify-center w-16 h-16 rounded-full bg-light-surface-container-low border border-indigo-border text-light-primary shadow-sm">
                  <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                </span>
              </motion.div>

              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-soft-lavender/60 border border-indigo-border text-light-primary">
                <span className="font-mono text-label-sm tabular-nums">
                  {reductionPct > 0
                    ? `Completed - Reduced by ${reductionPct}%`
                    : 'Completed - Ready'}
                </span>
              </span>

              <div className="w-full rounded-lg bg-light-surface-container-low/80 border border-indigo-border/80 p-gutter-md flex flex-col gap-gutter-sm">
                <span className="font-mono text-label-sm text-light-on-surface-variant">
                  File Size Comparison
                </span>
                <div className="flex items-center justify-center gap-gutter-sm">
                  <span className="font-title text-title-md text-light-on-surface-variant tabular-nums">
                    {originalSizeLabel}
                  </span>
                  <ArrowRight className="w-4 h-4 text-light-primary" aria-hidden="true" />
                  <span className="font-headline text-headline-md text-light-primary tabular-nums">
                    {newSizeLabel}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                  <motion.div
                    initial={shouldReduceMotion ? { width: '50%' } : { width: '100%' }}
                    animate={{
                      width: `${Math.max(15, Math.min(100, 100 - reductionPct))}%`,
                    }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                    className="h-full rounded-full bg-gradient-to-r from-light-primary to-light-primary-container"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <AnimatePresence>
                {actionStatus && (
                  <motion.p
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-center rounded-md bg-light-surface-container-low border border-indigo-border px-gutter-md py-gutter-xs font-body text-body-md text-light-primary"
                  >
                    {actionStatus}
                  </motion.p>
                )}
              </AnimatePresence>

              <MagneticPrimaryButton
                id="download-btn"
                data-testid="download-file-btn"
                data-api-endpoint={`${FASTAPI_BASE_URL}${tool.endpoint}`}
                onClick={handleDownload}
                disabled={!result.blob}
                icon={<Download className="w-[18px] h-[18px]" aria-hidden="true" />}
                className="w-full"
              >
                Download File
              </MagneticPrimaryButton>
            </div>
          </aside>
        </div>
      )}
    </motion.section>
  );

  if (isStandalone) {
    return (
      <main className="mx-auto max-w-6xl px-gutter-md pb-section pt-gutter-xl flex items-center justify-center">
        {cardContent}
      </main>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-gutter-md bg-light-scrim/30 backdrop-blur-sm overflow-y-auto"
    >
      {cardContent}
    </motion.div>
  );
}
