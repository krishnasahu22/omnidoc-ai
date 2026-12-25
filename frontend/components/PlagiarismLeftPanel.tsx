'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Copy,
  FileSearch,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  type DetectAiSentencesResult,
  type GrammarCheckResult,
  type PlagiarismAnalysisResult,
  type SentenceHighlightItem,
} from '@/lib/api';
import { cn } from '@/lib/utils';

export type LeftPanelTab = 'passages' | 'ai-highlighter';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderSentenceWithPhrasePills(
  sentenceText: string,
  flaggedPhrases: string[]
): React.ReactNode {
  const uniquePhrases = Array.from(
    new Set(flaggedPhrases.map((p) => p.trim()).filter(Boolean))
  ).sort((a, b) => b.length - a.length);

  if (uniquePhrases.length === 0) {
    return sentenceText;
  }

  const pattern = new RegExp(
    `(${uniquePhrases.map((p) => escapeRegExp(p)).join('|')})`,
    'gi'
  );
  const parts = sentenceText.split(pattern);

  return parts.map((part, idx) => {
    const isMatch = uniquePhrases.some(
      (p) => p.toLowerCase() === part.toLowerCase()
    );
    if (!isMatch) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    return (
      <mark
        key={idx}
        className="bg-rose-200/75 text-rose-950 font-semibold rounded px-1 py-0.5 border-b border-rose-500/80"
      >
        {part}
      </mark>
    );
  });
}

export interface PlagiarismLeftPanelProps {
  plagiarism: PlagiarismAnalysisResult;
  grammar?: GrammarCheckResult;
  activeTab: LeftPanelTab;
  onTabChange: (tab: LeftPanelTab) => void;
  sentenceAnalysis: DetectAiSentencesResult | null;
  isLoadingSentences: boolean;
  sentenceError: string | null;
  onRetrySentenceScan?: () => void;
  onReplaceSentence: (sentenceId: number) => void;
  onAutoHumanizeAll: () => void;
  isBulkHumanizing: boolean;
  onResetOriginal: () => void;
  canResetOriginal: boolean;
  beforeAfterComparison: { beforeAi: number; afterAi: number } | null;
  pillLayoutId: string;
}

export function PlagiarismLeftPanel({
  plagiarism,
  grammar,
  activeTab,
  onTabChange,
  sentenceAnalysis,
  isLoadingSentences,
  sentenceError,
  onRetrySentenceScan,
  onReplaceSentence,
  onAutoHumanizeAll,
  isBulkHumanizing,
  onResetOriginal,
  canResetOriginal,
  beforeAfterComparison,
  pillLayoutId,
}: PlagiarismLeftPanelProps) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedSentenceId, setSelectedSentenceId] = useState<number | null>(null);
  const [copiedDoc, setCopiedDoc] = useState(false);

  const exactCnt = plagiarism.matches.filter((m) => m.type === 'Exact').length;
  const similarCnt = plagiarism.matches.filter((m) => m.type !== 'Exact').length;
  const originalCnt = Math.max(
    0,
    plagiarism.total_sentences - plagiarism.matched_sentences_count
  );
  const totalCnt = Math.max(1, plagiarism.total_sentences);

  const sentences = sentenceAnalysis?.sentences ?? [];
  const flaggedCount = useMemo(
    () =>
      sentences.filter(
        (s) => !s.replaced && (s.level === 'high' || s.level === 'medium')
      ).length,
    [sentences]
  );

  const activeSentence: SentenceHighlightItem | null = useMemo(
    () => sentences.find((s) => s.id === selectedSentenceId) ?? null,
    [sentences, selectedSentenceId]
  );

  const handleCopyCurrentText = () => {
    const content =
      sentences.length > 0
        ? sentences.map((s) => s.original).join(' ')
        : plagiarism.scanned_text || '';
    if (!content) return;
    navigator.clipboard?.writeText(content).catch(() => {});
    setCopiedDoc(true);
    setTimeout(() => setCopiedDoc(false), 1600);
  };

  return (
    <article className="lg:col-span-7 rounded-2xl bg-light-surface-container-low/80 backdrop-blur-md border border-indigo-border p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-lg shadow-indigo-100/20">
      <div className="flex flex-col gap-4">
        {/* Top Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-border/60 pb-3">
          <div
            role="tablist"
            aria-label="Analysis panel views"
            className="inline-flex items-center p-1 rounded-full bg-white/90 border border-indigo-border shadow-2xs"
          >
            <button
              type="button"
              role="tab"
              data-testid="tab-matched-passages"
              aria-selected={activeTab === 'passages'}
              onClick={() => onTabChange('passages')}
              className={cn(
                'relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold cursor-pointer transition-colors',
                activeTab === 'passages'
                  ? 'text-white'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              {activeTab === 'passages' && (
                <motion.span
                  layoutId={pillLayoutId}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 440, damping: 32 }
                  }
                  className="absolute inset-0 rounded-full bg-indigo-600 shadow-xs"
                />
              )}
              <FileSearch className="relative z-10 w-3.5 h-3.5" aria-hidden="true" />
              <span className="relative z-10">
                Matched Passages ({plagiarism.matches.length})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="tab-ai-highlighter"
              aria-selected={activeTab === 'ai-highlighter'}
              onClick={() => onTabChange('ai-highlighter')}
              className={cn(
                'relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold cursor-pointer transition-colors',
                activeTab === 'ai-highlighter'
                  ? 'text-white'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              {activeTab === 'ai-highlighter' && (
                <motion.span
                  layoutId={pillLayoutId}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 440, damping: 32 }
                  }
                  className="absolute inset-0 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] shadow-xs"
                />
              )}
              <Sparkles className="relative z-10 w-3.5 h-3.5" aria-hidden="true" />
              <span className="relative z-10">AI Signals &amp; Highlighter</span>
              {sentences.length > 0 && (
                <span
                  className={cn(
                    'relative z-10 px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold tabular-nums',
                    activeTab === 'ai-highlighter'
                      ? 'bg-white/20 text-white'
                      : flaggedCount > 0
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-700'
                  )}
                >
                  {flaggedCount}
                </span>
              )}
            </button>
          </div>

          <span className="font-mono text-[11px] text-slate-500 truncate max-w-[230px]">
            {plagiarism.primary_file}
          </span>
        </div>

        {/* ================= TAB 1: MATCHED PASSAGES ================= */}
        {activeTab === 'passages' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-title text-base font-semibold text-light-on-surface">
                  Highlighted Matched Passages
                </h3>
                <p className="font-mono text-[11px] text-light-on-surface-variant">
                  Comparing {plagiarism.primary_file} vs {plagiarism.compare_file}
                </p>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[10px]">
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  Exact {exactCnt}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  Similar {similarCnt}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                  Original {originalCnt}
                </span>
              </div>
            </div>

            {/* Breakdown Bar */}
            <div className="w-full h-2.5 rounded-full bg-slate-200/70 overflow-hidden flex">
              {exactCnt > 0 && (
                <div
                  style={{ width: `${(exactCnt / totalCnt) * 100}%` }}
                  className="bg-rose-500 h-full"
                />
              )}
              {similarCnt > 0 && (
                <div
                  style={{ width: `${(similarCnt / totalCnt) * 100}%` }}
                  className="bg-amber-400 h-full"
                />
              )}
              {originalCnt > 0 && (
                <div
                  style={{ width: `${(originalCnt / totalCnt) * 100}%` }}
                  className="bg-emerald-500 h-full"
                />
              )}
            </div>

            {/* Matched Sentences List */}
            <div className="flex flex-col gap-2 pt-2 border-t border-indigo-border/60 max-h-80 overflow-y-auto pr-1">
              {plagiarism.matches.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 text-xs text-emerald-900">
                  No significant matching passages were detected across{' '}
                  {plagiarism.total_sentences} analyzed sentence(s).
                </div>
              ) : (
                plagiarism.matches.map((item, idx) => {
                  const isExact = item.type === 'Exact';
                  return (
                    <div
                      key={idx}
                      className={cn(
                        'rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed',
                        isExact
                          ? 'bg-rose-50/95 border-rose-200 text-rose-950'
                          : 'bg-amber-50/95 border-amber-200 text-amber-950'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-body">
                          <span className="font-semibold">#{idx + 1}:</span>{' '}
                          {item.primary_sentence}
                        </p>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold shrink-0 tabular-nums',
                            isExact
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                          )}
                        >
                          {item.type} · {item.similarity.toFixed(1)}%
                        </span>
                      </div>
                      <p className="mt-1 pt-1 border-t border-current/10 font-mono text-[11px] opacity-80">
                        Source: &ldquo;{item.matched_sentence}&rdquo;
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* N-Gram Fingerprints & Scan Rule Badges */}
            {(plagiarism.fingerprint_matches?.length ||
              plagiarism.scan_mode ||
              plagiarism.exclude_quotes ||
              plagiarism.exclude_bibliography ||
              plagiarism.excluded_urls?.length) && (
              <div className="flex flex-col gap-2 pt-2 border-t border-indigo-border/60">
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                  {plagiarism.scan_mode && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 capitalize">
                      {plagiarism.scan_mode} scan
                    </span>
                  )}
                  {plagiarism.exclude_quotes && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      Quotes excluded ({plagiarism.rule_stats?.excluded_quotes_count ?? 0})
                    </span>
                  )}
                  {plagiarism.exclude_bibliography && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      Bibliography{' '}
                      {plagiarism.rule_stats?.bibliography_excluded ? 'excluded' : 'rule active'}
                    </span>
                  )}
                  {Boolean(plagiarism.excluded_urls?.length) && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {plagiarism.excluded_urls?.length} URL(s) excluded
                    </span>
                  )}
                </div>

                {plagiarism.fingerprint_matches &&
                  plagiarism.fingerprint_matches.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-violet-700">
                        Fingerprints:
                      </span>
                      {plagiarism.fingerprint_matches.slice(0, 6).map((fp, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md bg-violet-50 border border-violet-200/80 font-mono text-[10px] text-violet-800"
                        >
                          &ldquo;{fp}&rdquo;
                        </span>
                      ))}
                    </div>
                  )}
              </div>
            )}

            {/* Optional Grammar Corrections Summary */}
            {grammar && grammar.issues.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-2 border-t border-indigo-border/60">
                <span className="font-mono text-[11px] font-semibold text-indigo-700">
                  Grammar &amp; Spelling Corrections ({grammar.issues.length})
                </span>
                <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {grammar.issues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-white border border-indigo-border/80 px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="line-through text-rose-600">{issue.original}</span>
                        <span className="text-slate-400">→</span>
                        <span className="font-semibold text-emerald-700">
                          {issue.suggestion}
                        </span>
                        <span className="ml-auto px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px]">
                          {issue.type}
                        </span>
                      </div>
                      {issue.explanation && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{issue.explanation}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: AI SIGNALS & HIGHLIGHTER ================= */}
        {activeTab === 'ai-highlighter' && (
          <div
            data-testid="ai-signals-highlighter-view"
            className="flex flex-col gap-3.5"
          >
            {/* Top Bulk Action Bar */}
            <div className="rounded-2xl bg-white/95 border border-indigo-border/90 p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="flagged-sentences-count"
                  className="font-label text-xs font-semibold text-slate-800"
                >
                  {isLoadingSentences
                    ? 'Scanning sentence signals...'
                    : `${flaggedCount} AI-flagged sentence${flaggedCount === 1 ? '' : 's'} found`}
                </span>

                {beforeAfterComparison && (
                  <span
                    data-testid="before-after-ai-pill"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 font-mono text-[11px] font-semibold text-emerald-800 tabular-nums"
                  >
                    AI Score: {beforeAfterComparison.beforeAi.toFixed(0)}% →{' '}
                    {beforeAfterComparison.afterAi.toFixed(0)}%
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="copy-highlighted-doc-btn"
                  disabled={sentences.length === 0 && !plagiarism.scanned_text}
                  onClick={handleCopyCurrentText}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-indigo-border font-mono text-[11px] text-slate-700 hover:border-indigo-400 hover:text-indigo-700 disabled:opacity-45 cursor-pointer"
                >
                  {copiedDoc ? (
                    <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{copiedDoc ? 'Copied' : 'Copy Text'}</span>
                </button>

                <button
                  type="button"
                  data-testid="undo-reset-original-btn"
                  disabled={!canResetOriginal || isBulkHumanizing || isLoadingSentences}
                  onClick={() => {
                    setSelectedSentenceId(null);
                    onResetOriginal();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-indigo-border font-label text-xs font-medium text-slate-700 hover:border-rose-300 hover:text-rose-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Undo / Reset Original</span>
                </button>

                <button
                  type="button"
                  data-testid="auto-humanize-all-btn"
                  disabled={flaggedCount === 0 || isBulkHumanizing || isLoadingSentences}
                  onClick={() => {
                    setSelectedSentenceId(null);
                    onAutoHumanizeAll();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] text-white font-label text-xs font-semibold shadow-sm hover:shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {isBulkHumanizing && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-white" aria-hidden="true" />
                  )}
                  <span className="text-white">
                    {isBulkHumanizing
                      ? 'Humanizing All Flagged...'
                      : '✨ Auto-Humanize All Flagged'}
                  </span>
                </button>
              </div>
            </div>

            {/* Error State */}
            {sentenceError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-800"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{sentenceError}</span>
                </div>
                {onRetrySentenceScan && (
                  <button
                    type="button"
                    onClick={onRetrySentenceScan}
                    className="px-3 py-1 rounded-full bg-white border border-rose-200 font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            {/* Loading State */}
            {isLoadingSentences ? (
              <div className="rounded-2xl bg-white/90 border border-indigo-border p-8 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
                <p className="font-mono text-xs text-slate-600">
                  Analyzing sentence burstiness, formulaic transitions, and generating rewrites...
                </p>
              </div>
            ) : sentences.length === 0 ? (
              <div className="rounded-2xl bg-white/90 border border-indigo-border p-6 flex flex-col items-center gap-3 text-center">
                <p className="text-xs text-slate-600">
                  Run a sentence-level AI highlight scan on your document text to inspect flagged phrases and apply one-click rewrites.
                </p>
                {onRetrySentenceScan && (
                  <button
                    type="button"
                    onClick={onRetrySentenceScan}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                    <span className="text-white">Scan Sentences for AI Signals</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Highlighted Interactive Document Canvas */}
                <div
                  data-testid="interactive-sentence-canvas"
                  className="rounded-2xl bg-white/95 border border-indigo-border/80 p-5 max-h-72 overflow-y-auto shadow-2xs"
                >
                  <p className="text-sm leading-8 text-slate-900">
                    {sentences.map((sent, idx) => {
                      const isSelected = selectedSentenceId === sent.id;
                      const highlightClass = sent.replaced
                        ? 'bg-emerald-50/90 border-b-2 border-emerald-400 text-emerald-950'
                        : sent.level === 'high' || sent.ai_score >= 65
                          ? 'bg-rose-100/80 border-b-2 border-rose-400 hover:bg-rose-100'
                          : sent.level === 'medium' || sent.ai_score >= 35
                            ? 'bg-amber-100/80 border-b-2 border-amber-400 hover:bg-amber-100'
                            : 'hover:bg-emerald-50/50 border-b border-transparent';

                      return (
                        <React.Fragment key={sent.id}>
                          <span
                            role="button"
                            tabIndex={0}
                            data-testid={`ai-sentence-${sent.id}`}
                            onClick={() =>
                              setSelectedSentenceId((curr) =>
                                curr === sent.id ? null : sent.id
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedSentenceId((curr) =>
                                  curr === sent.id ? null : sent.id
                                );
                              }
                            }}
                            title={`Click to inspect · ${sent.ai_score}% AI`}
                            className={cn(
                              'inline rounded-sm px-1 py-0.5 cursor-pointer transition-all',
                              highlightClass,
                              isSelected &&
                                'ring-2 ring-indigo-600/60 ring-offset-1'
                            )}
                          >
                            {renderSentenceWithPhrasePills(
                              sent.original,
                              sent.replaced ? [] : sent.flagged_phrases
                            )}
                          </span>
                          {idx < sentences.length - 1 ? ' ' : ''}
                        </React.Fragment>
                      );
                    })}
                  </p>
                </div>

                {/* Color Legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-mono text-slate-600">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-rose-200 border border-rose-400" />
                      High AI (≥65%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-200 border border-amber-400" />
                      Medium AI (35–64%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-100 border border-emerald-400" />
                      Human / Replaced (&lt;35%)
                    </span>
                  </div>
                  <span className="text-indigo-700">Click any sentence to rewrite</span>
                </div>

                {/* One-Click Replace Popover / Inline Action Card */}
                <AnimatePresence>
                  {activeSentence && (
                    <motion.div
                      data-testid="sentence-replace-popover"
                      initial={
                        shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      className="rounded-2xl bg-gradient-to-br from-white via-violet-50/45 to-indigo-50/55 border border-indigo-300/80 p-4 shadow-md flex flex-col gap-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-indigo-border/60 pb-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-bold tabular-nums',
                              activeSentence.replaced
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : activeSentence.ai_score >= 65
                                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                                  : activeSentence.ai_score >= 35
                                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            )}
                          >
                            {activeSentence.replaced
                              ? 'Humanized ✓'
                              : `${activeSentence.ai_score}% AI`}
                          </span>
                          <span className="text-xs text-slate-600 font-medium">
                            {activeSentence.reason}
                          </span>
                        </div>

                        <button
                          type="button"
                          aria-label="Close sentence inspector"
                          onClick={() => setSelectedSentenceId(null)}
                          className="p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl bg-white/90 border border-slate-200 p-3 flex flex-col gap-1">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Original Sentence
                          </span>
                          <p className="text-slate-700 leading-relaxed">
                            {activeSentence.previous_original || activeSentence.original}
                          </p>
                        </div>

                        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 flex flex-col gap-1">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                            Suggested Humanized Rewrite
                          </span>
                          <p className="text-slate-900 leading-relaxed font-medium">
                            {activeSentence.humanized}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          data-testid="keep-original-sentence-btn"
                          onClick={() => setSelectedSentenceId(null)}
                          className="px-3.5 py-1.5 rounded-full bg-white border border-indigo-border font-label text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer"
                        >
                          Keep Original
                        </button>

                        {!activeSentence.replaced &&
                          activeSentence.humanized.trim() !==
                            activeSentence.original.trim() && (
                            <button
                              type="button"
                              data-testid="replace-sentence-btn"
                              onClick={() => {
                                onReplaceSentence(activeSentence.id);
                                setSelectedSentenceId(null);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 text-white font-label text-xs font-semibold hover:bg-emerald-700 shadow-xs transition-colors cursor-pointer"
                            >
                              <span className="text-white">✓ Replace Sentence</span>
                            </button>
                          )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-border/60 font-mono text-xs text-light-on-surface-variant">
        <span>
          {plagiarism.word_count} words · {plagiarism.matched_sentences_count} /{' '}
          {plagiarism.total_sentences} matched sentences
        </span>
        <span className="text-light-primary">{plagiarism.checked_at}</span>
      </div>
    </article>
  );
}
