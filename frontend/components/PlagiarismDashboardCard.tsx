'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileCheck2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  FASTAPI_BASE_URL,
  type AcademicDetectAiResult,
  type AcademicHumanizeResult,
  type PlagiarismAnalysisResult,
  humanizeAcademicText,
} from '@/lib/api';
import { cn } from '@/lib/utils';
import { MagneticPrimaryButton } from './ui/MagneticPrimaryButton';

export function CircularSimilarityGauge({
  percentage,
}: {
  percentage: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 40 ? '#DC2626' : clamped >= 20 ? '#D97706' : '#16A34A';
  const severity = clamped >= 40 ? 'High' : clamped >= 20 ? 'Moderate' : 'Low';
  const badgeBg =
    clamped >= 40
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : clamped >= 20
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="relative inline-flex items-center justify-center w-32 h-32">
        <svg className="w-32 h-32 -rotate-90" viewBox="0 0 124 124">
          <circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            stroke="#E3E0F4"
            strokeWidth="10"
          />
          <motion.circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={
              shouldReduceMotion
                ? { strokeDashoffset: dashOffset }
                : { strokeDashoffset: circumference }
            }
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-headline text-2xl font-bold text-slate-900 tabular-nums">
            {clamped.toFixed(0)}%
          </span>
          <span className="font-mono text-[11px] text-slate-500">Match</span>
        </div>
      </div>

      <span
        className={cn(
          'inline-flex items-center px-3 py-1 rounded-full border font-mono text-xs font-medium',
          badgeBg
        )}
      >
        {severity} Similarity Risk
      </span>
    </div>
  );
}

function resolveAiMetrics(ai: AcademicDetectAiResult): {
  burstiness: number;
  markers: number;
  diversity: number;
} {
  const burstiness = Number(ai.burstiness_std_dev ?? 0);
  let markers =
    typeof ai.ai_transition_markers === 'number' ? ai.ai_transition_markers : -1;
  if (markers < 0) {
    const markerMatch = /Detected\s+(\d+)\s+formulaic/i.exec(ai.explanation || '');
    markers = markerMatch ? Number(markerMatch[1]) : 0;
  }

  let diversity =
    typeof ai.lexical_diversity === 'number' ? ai.lexical_diversity : -1;
  if (diversity < 0) {
    const divMatch = /lexical diversity\s+([0-9]+(?:\.[0-9]+)?)/i.exec(
      ai.explanation || ''
    );
    diversity = divMatch ? Number(divMatch[1]) : 0.6;
  }
  return { burstiness, markers, diversity };
}

function buildReductionTips(
  burstiness: number,
  markers: number,
  diversity: number
): string[] {
  const tips: string[] = [];
  if (burstiness < 5) {
    tips.push(
      'Vary your sentence lengths — mix short 5–8 word sentences with longer detailed ones.'
    );
  }
  if (markers > 0) {
    tips.push(
      "Replace robotic transitions (e.g., 'Moreover', 'In conclusion', 'Delve into') with natural phrasing."
    );
  }
  if (diversity < 0.6) {
    tips.push(
      'Broaden repeated vocabulary by substituting generic terms with discipline-specific phrasing.'
    );
  }
  tips.push(
    'Add personal examples, specific data points, or active voice to sound more human.'
  );
  if (tips.length < 3) {
    tips.push(
      'Split uniform declarative statements with natural analytical observations or questions.'
    );
  }
  return tips.slice(0, 4);
}

export interface PlagiarismDashboardCardProps {
  plagiarism: PlagiarismAnalysisResult;
  scannedText?: string;
  onDownloadReport: () => void;
  isDownloadingReport: boolean;
  actionStatus?: string | null;
  onHumanizedText?: (result: AcademicHumanizeResult) => void;
  onOpenAiHighlighter?: () => void;
  apiBaseUrl?: string;
  className?: string;
}

export function PlagiarismDashboardCard({
  plagiarism,
  scannedText,
  onDownloadReport,
  isDownloadingReport,
  actionStatus,
  onHumanizedText,
  onOpenAiHighlighter,
  apiBaseUrl = FASTAPI_BASE_URL,
  className,
}: PlagiarismDashboardCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const [tipsExpanded, setTipsExpanded] = useState(true);
  const [isHumanizing, setIsHumanizing] = useState(false);
  const [humanizeError, setHumanizeError] = useState<string | null>(null);
  const [standaloneHumanized, setStandaloneHumanized] =
    useState<AcademicHumanizeResult | null>(null);
  const [copiedHumanized, setCopiedHumanized] = useState(false);

  const ai = plagiarism.ai_detection ?? null;
  const textToHumanize = (scannedText || plagiarism.scanned_text || '').trim();

  const metrics = ai ? resolveAiMetrics(ai) : null;
  const showReduceAiCard = Boolean(ai && ai.ai_probability >= 25);
  const tips = metrics
    ? buildReductionTips(metrics.burstiness, metrics.markers, metrics.diversity)
    : [];

  const burstinessDotClass = metrics
    ? metrics.burstiness < 4
      ? 'bg-[#EF4444]'
      : metrics.burstiness <= 7
        ? 'bg-amber-500'
        : 'bg-[#10B981]'
    : 'bg-slate-400';

  const burstinessLabel = metrics
    ? metrics.burstiness < 4
      ? 'Uniform'
      : metrics.burstiness <= 7
        ? 'Moderate'
        : 'Natural'
    : '';

  const burstinessTextClass = metrics
    ? metrics.burstiness < 4
      ? 'text-red-600'
      : metrics.burstiness <= 7
        ? 'text-amber-700'
        : 'text-emerald-700'
    : 'text-slate-600';

  const aiStatusBadgeClass = ai
    ? ai.ai_probability >= 65
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : ai.ai_probability >= 35
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : '';

  const handleHumanizeClick = async () => {
    if (onOpenAiHighlighter) {
      onOpenAiHighlighter();
      return;
    }
    if (!textToHumanize || isHumanizing) return;
    setHumanizeError(null);
    setIsHumanizing(true);
    try {
      const targetBase = apiBaseUrl.includes('localhost')
        ? 'http://127.0.0.1:8000'
        : apiBaseUrl || 'http://127.0.0.1:8000';
      const result = await humanizeAcademicText(textToHumanize, targetBase);
      if (onHumanizedText) {
        onHumanizedText(result);
      } else {
        setStandaloneHumanized(result);
      }
    } catch (err) {
      console.error('[PlagiarismDashboardCard Humanize Error]', err);
      setHumanizeError(
        err instanceof Error ? err.message : 'Unable to humanize scanned text.'
      );
    } finally {
      setIsHumanizing(false);
    }
  };

  return (
    <aside
      data-testid="plagiarism-dashboard-card"
      className={cn(
        'rounded-2xl bg-light-surface-container-lowest/90 backdrop-blur-md border border-indigo-border p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-lg shadow-indigo-100/30',
        className
      )}
    >
      <div className="flex flex-col gap-4">
        {/* 1. Dual Visual Summary (Top Section): Circular Similarity Gauge + Split AI vs Human Progress Bar */}
        <div className="flex flex-col items-center gap-4">
          <CircularSimilarityGauge percentage={plagiarism.overall_similarity} />

          {ai && (
            <div
              data-testid="ai-split-progress-card"
              className="w-full rounded-2xl bg-light-surface-container-low/75 border border-indigo-border/80 p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-xs font-semibold text-slate-800">
                  AI vs Human Content
                </span>
                <span
                  className={cn(
                    'inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-semibold whitespace-nowrap',
                    aiStatusBadgeClass
                  )}
                >
                  {ai.verdict}
                </span>
              </div>

              {/* Horizontal Split Progress Bar: #EF4444 AI vs #10B981 Human */}
              <div
                aria-label={`AI ${ai.ai_probability.toFixed(1)}% vs Human ${ai.human_probability.toFixed(1)}%`}
                className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex shadow-inner"
              >
                <motion.div
                  initial={shouldReduceMotion ? false : { width: 0 }}
                  animate={{ width: `${Math.max(0, Math.min(100, ai.ai_probability))}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{ backgroundColor: '#EF4444' }}
                  className="h-full"
                />
                <motion.div
                  initial={shouldReduceMotion ? false : { width: 0 }}
                  animate={{ width: `${Math.max(0, Math.min(100, ai.human_probability))}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{ backgroundColor: '#10B981' }}
                  className="h-full"
                />
              </div>

              <div className="flex items-center justify-between gap-2 font-headline text-xs sm:text-sm font-bold tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                  <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
                  {ai.ai_probability.toFixed(1)}% AI
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                  {ai.human_probability.toFixed(1)}% Human
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                </span>
              </div>
            </div>
          )}

          {/* Clean Lexical (TF-IDF), Sentence Match, and Total Word Count Stat Pills */}
          <div className="w-full grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white/90 border border-indigo-border/75 p-2.5 text-center shadow-2xs">
              <p className="font-mono text-[10px] text-slate-500 truncate">Lexical (TF-IDF)</p>
              <p className="font-headline text-base font-bold text-light-primary tabular-nums mt-0.5">
                {plagiarism.cosine_similarity.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl bg-white/90 border border-indigo-border/75 p-2.5 text-center shadow-2xs">
              <p className="font-mono text-[10px] text-slate-500 truncate">Sentence Match</p>
              <p className="font-headline text-base font-bold text-light-secondary tabular-nums mt-0.5">
                {plagiarism.sentence_match_percentage.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl bg-white/90 border border-indigo-border/75 p-2.5 text-center shadow-2xs">
              <p className="font-mono text-[10px] text-slate-500 truncate">Total Words</p>
              <p className="font-headline text-base font-bold text-slate-800 tabular-nums mt-0.5">
                {plagiarism.word_count.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* 2. Smart 'Burstiness & AI Signal' 3-Row Breakdown */}
        {ai && metrics && (
          <div
            data-testid="result-ai-score-card"
            className="w-full rounded-2xl bg-light-surface-container-low/75 border border-indigo-border/80 p-3.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="font-label text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                <span>Burstiness &amp; AI Signal</span>
              </span>
              {ai.model_used && (
                <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-border font-mono text-[10px] text-slate-500">
                  {ai.model_used}
                </span>
              )}
            </div>

            <div className="rounded-xl bg-white/95 border border-indigo-border/70 divide-y divide-indigo-border/50 text-xs">
              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono text-slate-600">Burstiness (σ)</span>
                <span className="inline-flex items-center gap-2 font-mono font-semibold tabular-nums">
                  <span className={cn('w-2.5 h-2.5 rounded-full', burstinessDotClass)} />
                  <span className="text-slate-900">{metrics.burstiness.toFixed(2)}</span>
                  <span className={cn('text-[11px]', burstinessTextClass)}>
                    ({burstinessLabel})
                  </span>
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono text-slate-600">AI Transition Markers</span>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold tabular-nums',
                    metrics.markers > 0
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  )}
                >
                  {metrics.markers} detected
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono text-slate-600">Lexical Diversity</span>
                <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                  {metrics.diversity.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 3. Conditional 'How to Reduce AI %' Action Card (when ai_probability >= 25%) */}
        {showReduceAiCard && (
          <div
            data-testid="reduce-ai-action-card"
            className="w-full rounded-2xl bg-gradient-to-br from-violet-50/90 via-purple-50/80 to-amber-50/80 border border-amber-200/85 p-4 flex flex-col gap-3 shadow-xs"
          >
            <button
              type="button"
              onClick={() => setTipsExpanded((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="font-headline text-xs sm:text-sm font-bold text-slate-900">
                ✨ How to Lower Your AI Score
              </span>
              {tipsExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {tipsExpanded && (
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  className="flex flex-col gap-3 overflow-hidden"
                >
                  <ul className="flex flex-col gap-1.5 text-xs text-slate-700 leading-relaxed pl-1">
                    {tips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>

                  {humanizeError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 flex items-start gap-2 text-[11px] text-rose-800"
                    >
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>{humanizeError}</span>
                    </div>
                  )}

                  {standaloneHumanized ? (
                    <div className="rounded-xl bg-white/95 border border-violet-200 p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-violet-700 font-semibold">
                          Humanized ({standaloneHumanized.original_word_count} →{' '}
                          {standaloneHumanized.humanized_word_count}w)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard
                              ?.writeText(standaloneHumanized.humanized_text)
                              .catch(() => {});
                            setCopiedHumanized(true);
                            setTimeout(() => setCopiedHumanized(false), 1600);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-violet-700 cursor-pointer"
                        >
                          {copiedHumanized ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedHumanized ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed max-h-28 overflow-y-auto">
                        {standaloneHumanized.humanized_text}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="humanize-this-text-btn"
                      disabled={(!textToHumanize && !onOpenAiHighlighter) || isHumanizing}
                      onClick={handleHumanizeClick}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] text-white font-label text-xs font-semibold shadow-sm hover:shadow-md hover:shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                    >
                      {isHumanizing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-white" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                      )}
                      <span className="text-white">
                        {isHumanizing ? 'Humanizing Text...' : '✨ Humanize This Text →'}
                      </span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* 4. Bottom CTA: Download PDF Report pinned at bottom */}
      <div className="flex flex-col gap-2 pt-2 border-t border-indigo-border/60 mt-auto">
        <AnimatePresence>
          {actionStatus && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-center rounded-lg bg-light-surface-container-low border border-indigo-border px-3 py-1.5 font-body text-xs text-light-primary"
            >
              {actionStatus}
            </motion.p>
          )}
        </AnimatePresence>

        <MagneticPrimaryButton
          id="download-plagiarism-report-btn"
          data-testid="download-plagiarism-report-btn"
          data-api-endpoint={`${apiBaseUrl}/api/plagiarism/report`}
          onClick={onDownloadReport}
          disabled={isDownloadingReport}
          icon={
            isDownloadingReport ? (
              <Loader2 className="w-[18px] h-[18px] text-white animate-spin" aria-hidden="true" />
            ) : (
              <FileCheck2 className="w-[18px] h-[18px] text-white" aria-hidden="true" />
            )
          }
          className="w-full text-white"
        >
          {isDownloadingReport ? 'Generating PDF Report...' : 'Download PDF Report'}
        </MagneticPrimaryButton>
      </div>
    </aside>
  );
}
