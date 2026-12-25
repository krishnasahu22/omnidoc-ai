'use client';

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  FileText,
  Loader2,
  Microscope,
  Quote,
  Radar,
  Sparkles,
  Target,
  Upload,
  X,
} from 'lucide-react';
import {
  type AcademicCitationResult,
  type AcademicDetectAiResult,
  type AcademicHumanizeResult,
  type CitationStyle,
  type PlagiarismAnalysisResult,
  comparePlagiarismPair,
  detectAcademicAi,
  downloadPlagiarismPdfReport,
  extractAcademicText,
  generateAcademicCitations,
  humanizeAcademicText,
} from '@/lib/api';
import { cn, formatFileSize } from '@/lib/utils';
import { MagneticPrimaryButton } from './ui/MagneticPrimaryButton';

type PipelineStepId = 1 | 2 | 3 | 4;

const CITATION_STYLES: CitationStyle[] = ['APA', 'MLA', 'IEEE'];

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

interface UploadSlotCardProps {
  slotLabel: string;
  slotTag: string;
  testId: string;
  browseTestId: string;
  removeTestId: string;
  file: File | null;
  onSelectFile: (file: File) => void;
  onRemoveFile: () => void;
}

function DocumentUploadSlot({
  slotLabel,
  slotTag,
  testId,
  browseTestId,
  removeTestId,
  file,
  onSelectFile,
  onRemoveFile,
}: UploadSlotCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [isDragOver, setIsDragOver] = useState(false);

  return (
    <div
      data-testid={testId}
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current += 1;
        setIsDragOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0 || !e.currentTarget.contains(e.relatedTarget as Node)) {
          dragDepthRef.current = 0;
          setIsDragOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = 0;
        setIsDragOver(false);
        const dropped = e.dataTransfer?.files?.[0];
        if (dropped) onSelectFile(dropped);
      }}
      className={cn(
        'rounded-2xl border-2 border-dashed p-4 transition-all duration-150',
        isDragOver
          ? 'border-blue-500 bg-blue-50/60 shadow-md shadow-blue-100/70'
          : file
            ? 'border-emerald-300 bg-emerald-50/35'
            : 'border-indigo-border bg-light-surface-container-low/60 hover:border-indigo-accent/70'
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) {
            onSelectFile(picked);
            e.target.value = '';
          }
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={cn(
              'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
              file
                ? 'bg-emerald-100/80 border-emerald-200 text-emerald-700'
                : 'bg-white border-indigo-border text-indigo-600'
            )}
          >
            {file ? (
              <FileCheck2 className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Upload className="w-5 h-5" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-title text-sm font-semibold text-slate-900">
                {slotLabel}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/90 border border-indigo-border font-mono text-[10px] text-slate-600">
                {slotTag}
              </span>
            </div>

            {file ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 font-mono text-xs text-slate-800 max-w-full">
                  <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[200px] sm:max-w-[260px]">{file.name}</span>
                  <span className="text-slate-400">· {formatFileSize(file.size)}</span>
                </span>
              </div>
            ) : (
              <p className="mt-0.5 text-xs text-slate-500">
                Drag &amp; drop a PDF, DOCX, or TXT file here, or browse
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid={browseTestId}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-indigo-border font-label text-xs font-medium text-indigo-700 hover:border-indigo-accent hover:bg-indigo-50/60 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{file ? 'Replace' : 'Browse'}</span>
          </button>

          {file && (
            <button
              type="button"
              data-testid={removeTestId}
              aria-label={`Remove ${slotLabel}`}
              onClick={onRemoveFile}
              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CircularAiHumanGauge({
  aiProbability,
  humanProbability,
}: {
  aiProbability: number;
  humanProbability: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const aiClamped = Math.max(0, Math.min(100, aiProbability));
  const humanClamped = Math.max(0, Math.min(100, humanProbability));
  const aiOffset = circumference - (aiClamped / 100) * circumference;

  const arcColor =
    aiClamped >= 65 ? '#E11D48' : aiClamped >= 35 ? '#D97706' : '#16A34A';

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative inline-flex items-center justify-center w-40 h-40">
        <svg className="w-40 h-40 -rotate-90" viewBox="0 0 132 132">
          {/* Base Human track */}
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke="#E0E7FF"
            strokeWidth="12"
          />
          {/* AI proportion overlay arc */}
          <motion.circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke={arcColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={
              shouldReduceMotion
                ? { strokeDashoffset: aiOffset }
                : { strokeDashoffset: circumference }
            }
            animate={{ strokeDashoffset: aiOffset }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-headline text-2xl font-bold text-slate-900 tabular-nums">
            {aiClamped.toFixed(0)}% AI
          </span>
          <span className="font-mono text-[11px] font-medium text-emerald-700 tabular-nums">
            {humanClamped.toFixed(0)}% Human
          </span>
        </div>
      </div>

      {/* Dual proportion legend bar */}
      <div className="w-full max-w-[220px] flex flex-col gap-1.5">
        <div className="w-full h-2.5 rounded-full bg-emerald-100 overflow-hidden flex">
          <div
            style={{ width: `${aiClamped}%` }}
            className={cn(
              'h-full transition-all duration-500',
              aiClamped >= 65
                ? 'bg-rose-500'
                : aiClamped >= 35
                  ? 'bg-amber-500'
                  : 'bg-indigo-500'
            )}
          />
          <div
            style={{ width: `${humanClamped}%` }}
            className="h-full bg-emerald-500 transition-all duration-500"
          />
        </div>
        <div className="flex justify-between font-mono text-[11px] text-slate-600 tabular-nums">
          <span>AI: {aiClamped.toFixed(1)}%</span>
          <span>Human: {humanClamped.toFixed(1)}%</span>
        </div>
      </div>
    </div>
  );
}

export interface AcademicWorkflowProps {
  onBackToTools?: () => void;
}

export function AcademicWorkflow({ onBackToTools }: AcademicWorkflowProps) {
  const shouldReduceMotion = useReducedMotion();

  const [activeStep, setActiveStep] = useState<PipelineStepId>(1);
  const [sharedText, setSharedText] = useState('');

  // Step 1 state
  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [compareFile, setCompareFile] = useState<File | null>(null);
  const [plagiarismResult, setPlagiarismResult] =
    useState<PlagiarismAnalysisResult | null>(null);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);

  // Step 2 state
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('APA');
  const [citationResult, setCitationResult] =
    useState<AcademicCitationResult | null>(null);

  // Step 3 state
  const [humanizeResult, setHumanizeResult] =
    useState<AcademicHumanizeResult | null>(null);
  const [humanizedDraft, setHumanizedDraft] = useState('');

  // Step 4 state
  const [detectResult, setDetectResult] =
    useState<AcademicDetectAiResult | null>(null);

  // Shared UI status
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectStep = (step: PipelineStepId) => {
    setErrorMsg(null);
    setActiveStep(step);
  };

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  // Step 1: Run Plagiarism Comparison + extract primary text into sharedText
  const handleRunPlagiarismCheck = async () => {
    if (!primaryFile || !compareFile) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const comparison = await comparePlagiarismPair(primaryFile, compareFile);
      setPlagiarismResult(comparison);

      // Populate sharedText from primaryFile for Steps 2-4
      try {
        if (primaryFile.name.toLowerCase().endsWith('.txt')) {
          const raw = await primaryFile.text();
          if (raw.trim()) setSharedText(raw.trim().slice(0, 15000));
        } else {
          const extracted = await extractAcademicText(primaryFile);
          if (extracted.text.trim()) {
            setSharedText(extracted.text.trim());
          }
        }
      } catch {
        // Fallback: synthesize from matched sentences if extraction endpoint failed
        if (comparison.matches.length > 0) {
          setSharedText(
            comparison.matches.map((m) => m.primary_sentence).join(' ')
          );
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Plagiarism analysis failed.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadPlagiarismReport = async () => {
    if (!plagiarismResult) return;
    setErrorMsg(null);
    setIsDownloadingReport(true);
    try {
      await downloadPlagiarismPdfReport(plagiarismResult);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not download PDF report.'
      );
    } finally {
      setIsDownloadingReport(false);
    }
  };

  // Step 2: Generate Citations & Keywords
  const handleGenerateCitations = async () => {
    if (!sharedText.trim()) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res = await generateAcademicCitations(sharedText, citationStyle);
      setCitationResult(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Citation generation failed.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3: Humanize Text
  const handleHumanize = async () => {
    if (!sharedText.trim()) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res = await humanizeAcademicText(sharedText);
      setHumanizeResult(res);
      setHumanizedDraft(res.humanized_text);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'AI humanization failed.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendToDetector = () => {
    setErrorMsg(null);
    if (humanizedDraft.trim()) {
      setSharedText(humanizedDraft.trim());
    }
    setActiveStep(4);
  };

  // Step 4: Detect AI Patterns
  const handleDetectAi = async () => {
    if (!sharedText.trim()) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res = await detectAcademicAi(sharedText);
      setDetectResult(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'AI detection analysis failed.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const pipelineSteps: {
    id: PipelineStepId;
    title: string;
    subtitle: string;
    statusText: string | null;
  }[] = [
    {
      id: 1,
      title: 'Plagiarism Check',
      subtitle: 'TF-IDF & sentence similarity',
      statusText: plagiarismResult
        ? `${plagiarismResult.overall_similarity.toFixed(0)}% Match`
        : primaryFile && compareFile
          ? 'Files Ready'
          : null,
    },
    {
      id: 2,
      title: 'AI Citation / AI Research',
      subtitle: `${citationStyle} scholarly references`,
      statusText: citationResult
        ? `${citationResult.citations.length} Citations`
        : null,
    },
    {
      id: 3,
      title: 'AI Humanizer',
      subtitle: 'Natural academic cadence',
      statusText: humanizeResult
        ? `${humanizeResult.humanized_word_count}w`
        : null,
    },
    {
      id: 4,
      title: 'AI Detector',
      subtitle: 'Burstiness & AI verdict',
      statusText: detectResult
        ? `${detectResult.human_probability.toFixed(0)}% Human`
        : null,
    },
  ];

  const renderStepIcon = (stepId: PipelineStepId) => {
    switch (stepId) {
      case 1:
        // Green doc icon
        return (
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 shrink-0 shadow-xs">
            <FileCheck2 className="w-5 h-5" aria-hidden="true" />
          </span>
        );
      case 2:
        // Blue quote + pink microscope icon
        return (
          <span className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-blue-50 border border-blue-200 text-blue-600 shrink-0 shadow-xs">
            <Quote className="w-4 h-4 -translate-x-1 -translate-y-0.5" aria-hidden="true" />
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-pink-50 border border-pink-200 text-pink-600 flex items-center justify-center">
              <Microscope className="w-3 h-3" aria-hidden="true" />
            </span>
          </span>
        );
      case 3:
        // Soft pink head/sparkle icon
        return (
          <span className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-pink-50 border border-pink-200 text-pink-500 shrink-0 shadow-xs">
            <Brain className="w-5 h-5" aria-hidden="true" />
            <Sparkles
              className="w-3.5 h-3.5 text-pink-600 absolute -top-0.5 -right-0.5 bg-white rounded-full p-0.5 border border-pink-200"
              aria-hidden="true"
            />
          </span>
        );
      case 4:
        // Purple target/radar icon
        return (
          <span className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-violet-50 border border-violet-200 text-violet-600 shrink-0 shadow-xs">
            <Target className="w-5 h-5" aria-hidden="true" />
            <Radar
              className="w-3 h-3 text-purple-600 absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5 border border-violet-200"
              aria-hidden="true"
            />
          </span>
        );
    }
  };

  return (
    <section
      id="academic-workflow"
      aria-label="4-Step Academic AI Workflow"
      className="w-full flex flex-col gap-6"
    >
      {/* Header Bar */}
      <div className="rounded-3xl bg-white/75 backdrop-blur-xl border border-indigo-border/90 px-6 py-5 shadow-lg shadow-indigo-100/30 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-border font-mono text-[11px] font-medium text-indigo-700">
              <Sparkles className="w-3 h-3 text-purple-600" aria-hidden="true" />
              4-Step Research Suite
            </span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {countWords(sharedText)} words in shared pipeline
            </span>
          </div>
          <h2 className="font-headline text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Academic AI{' '}
            <em className="font-display italic font-normal text-light-primary text-[1.1em]">
              Integrity &amp; Writing
            </em>{' '}
            Workflow
          </h2>
        </div>

        {onBackToTools && (
          <button
            type="button"
            onClick={onBackToTools}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-indigo-border text-xs font-label font-medium text-slate-700 hover:border-indigo-accent hover:text-indigo-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to All Tools</span>
          </button>
        )}
      </div>

      {/* Main Two-Column Editorial Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Vertical Rounded Pill Pipeline with Circular Blue ↓ Connectors */}
        <nav
          aria-label="Academic workflow steps"
          className="lg:col-span-4 rounded-3xl bg-white/75 backdrop-blur-xl border border-indigo-border/90 p-5 shadow-lg shadow-indigo-100/25 flex flex-col items-center"
        >
          {pipelineSteps.map((step, index) => {
            const isSelected = activeStep === step.id;
            return (
              <React.Fragment key={step.id}>
                <motion.button
                  type="button"
                  data-testid={`academic-step-pill-${step.id}`}
                  onClick={() => selectStep(step.id)}
                  whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                  className={cn(
                    'w-full rounded-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-all duration-150 cursor-pointer',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                    isSelected
                      ? 'bg-white border-2 border-blue-500 ring-4 ring-blue-500/12 shadow-lg shadow-blue-500/10'
                      : 'bg-white/85 border border-slate-200/90 hover:border-blue-300 shadow-sm'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {renderStepIcon(step.id)}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Step {step.id}
                        </span>
                        {isSelected && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                        )}
                      </div>
                      <p className="font-headline text-sm font-semibold text-slate-900 truncate">
                        {step.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {step.subtitle}
                      </p>
                    </div>
                  </div>

                  {step.statusText && (
                    <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200/80 font-mono text-[10px] font-semibold text-indigo-700 shrink-0 tabular-nums">
                      {step.statusText}
                    </span>
                  )}
                </motion.button>

                {/* Circular Blue Downward Arrow (↓) Connector */}
                {index < pipelineSteps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="flex flex-col items-center py-1"
                  >
                    <span className="w-0.5 h-2 bg-blue-200/90" />
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-50 border border-blue-200 text-blue-600 shadow-sm">
                      <ArrowDown className="w-4 h-4" />
                    </span>
                    <span className="w-0.5 h-2 bg-blue-200/90" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {/* Right: Active Step Workspace Panel */}
        <div className="lg:col-span-8 rounded-3xl bg-white/85 backdrop-blur-xl border border-indigo-border/90 p-6 sm:p-7 shadow-xl shadow-indigo-100/30 flex flex-col gap-5">
          {/* Shared Inline FastAPI Error Alert */}
          <AnimatePresence>
            {errorMsg && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-start justify-between gap-3 text-xs text-rose-900"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss error"
                  onClick={() => setErrorMsg(null)}
                  className="p-1 rounded-full hover:bg-rose-100 text-rose-600 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {/* ================= STEP 1: PLAGIARISM CHECK ================= */}
            {activeStep === 1 && (
              <motion.div
                key="step-1"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-indigo-border/60 pb-4">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
                      Step 1 of 4 · Similarity Screening
                    </span>
                    <h3 className="font-headline text-xl font-bold text-slate-900 mt-0.5">
                      Plagiarism Check
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Upload your Primary Document and a Comparison Document to compute lexical TF-IDF and sentence-level overlap.
                    </p>
                  </div>
                </div>

                {/* Two Separate Labeled Upload Slots */}
                <div className="flex flex-col gap-3.5">
                  <DocumentUploadSlot
                    slotLabel="Slot 1 — Primary Document"
                    slotTag="primary_file"
                    testId="academic-slot-1"
                    browseTestId="academic-browse-slot-1"
                    removeTestId="academic-remove-slot-1"
                    file={primaryFile}
                    onSelectFile={(f) => {
                      setPrimaryFile(f);
                      setErrorMsg(null);
                    }}
                    onRemoveFile={() => {
                      setPrimaryFile(null);
                      setPlagiarismResult(null);
                      setErrorMsg(null);
                    }}
                  />

                  <DocumentUploadSlot
                    slotLabel="Slot 2 — Comparison Document"
                    slotTag="compare_file"
                    testId="academic-slot-2"
                    browseTestId="academic-browse-slot-2"
                    removeTestId="academic-remove-slot-2"
                    file={compareFile}
                    onSelectFile={(f) => {
                      setCompareFile(f);
                      setErrorMsg(null);
                    }}
                    onRemoveFile={() => {
                      setCompareFile(null);
                      setPlagiarismResult(null);
                      setErrorMsg(null);
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-slate-500">
                    {!primaryFile || !compareFile
                      ? 'Upload both documents to enable comparison.'
                      : 'Both documents loaded and ready.'}
                  </span>

                  <MagneticPrimaryButton
                    data-testid="academic-step1-submit"
                    disabled={!primaryFile || !compareFile || isLoading}
                    onClick={handleRunPlagiarismCheck}
                    icon={
                      isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                      ) : (
                        <FileCheck2 className="w-4 h-4 text-white" aria-hidden="true" />
                      )
                    }
                  >
                    {isLoading ? 'Comparing Documents...' : 'Analyze Plagiarism'}
                  </MagneticPrimaryButton>
                </div>

                {/* Step 1 Results + PDF Report + Next Button */}
                {plagiarismResult && (
                  <div className="mt-1 rounded-2xl bg-light-surface-container-low/80 border border-indigo-border p-5 flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div
                          className={cn(
                            'w-16 h-16 rounded-2xl flex flex-col items-center justify-center border font-headline tabular-nums',
                            plagiarismResult.overall_similarity >= 40
                              ? 'bg-rose-50 border-rose-200 text-rose-700'
                              : plagiarismResult.overall_similarity >= 20
                                ? 'bg-amber-50 border-amber-200 text-amber-700'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          )}
                        >
                          <span className="text-xl font-bold leading-none">
                            {plagiarismResult.overall_similarity.toFixed(0)}%
                          </span>
                          <span className="font-mono text-[10px] mt-1">Match</span>
                        </div>
                        <div>
                          <p className="font-title text-sm font-semibold text-slate-900">
                            Similarity Analysis Complete
                          </p>
                          <p className="font-mono text-xs text-slate-600 mt-0.5 tabular-nums">
                            Lexical TF-IDF: {plagiarismResult.cosine_similarity.toFixed(1)}% · Matched:{' '}
                            {plagiarismResult.matched_sentences_count} / {plagiarismResult.total_sentences}{' '}
                            sentences · {plagiarismResult.word_count} words
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          data-testid="academic-download-report"
                          disabled={isDownloadingReport}
                          onClick={handleDownloadPlagiarismReport}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-indigo-border text-xs font-label font-semibold text-indigo-700 hover:border-indigo-accent hover:bg-indigo-50/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          {isDownloadingReport ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Download PDF Report</span>
                        </button>

                        <MagneticPrimaryButton
                          data-testid="academic-next-citation"
                          onClick={() => selectStep(2)}
                        >
                          Next: AI Citation →
                        </MagneticPrimaryButton>
                      </div>
                    </div>

                    {plagiarismResult.matches.length > 0 && (
                      <div className="flex flex-col gap-2 max-h-44 overflow-y-auto pr-1 pt-2 border-t border-indigo-border/60">
                        {plagiarismResult.matches.slice(0, 5).map((m, idx) => (
                          <div
                            key={idx}
                            className={cn(
                              'rounded-xl border px-3 py-2 text-xs',
                              m.type === 'Exact'
                                ? 'bg-rose-50/90 border-rose-200 text-rose-950'
                                : 'bg-amber-50/90 border-amber-200 text-amber-950'
                            )}
                          >
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold mb-1">
                              <span>
                                #{idx + 1} · {m.type} Match
                              </span>
                              <span>{m.similarity.toFixed(1)}%</span>
                            </div>
                            <p className="leading-relaxed">{m.primary_sentence}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!plagiarismResult && sharedText.trim().length > 0 && (
                  <div className="flex justify-end">
                    <MagneticPrimaryButton onClick={() => selectStep(2)}>
                      Next: AI Citation →
                    </MagneticPrimaryButton>
                  </div>
                )}
              </motion.div>
            )}

            {/* ================= STEP 2: AI CITATION / AI RESEARCH ================= */}
            {activeStep === 2 && (
              <motion.div
                key="step-2"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-indigo-border/60 pb-4">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-blue-700 font-semibold">
                      Step 2 of 4 · Gemini 2.0 Flash Research Assistant
                    </span>
                    <h3 className="font-headline text-xl font-bold text-slate-900 mt-0.5">
                      AI Citation &amp; Research Discovery
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Review or paste your passage and select APA, MLA, or IEEE formatting to generate scholarly citations and search keywords.
                    </p>
                  </div>

                  {/* Citation Style Selector with Framer Motion layoutId */}
                  <div
                    role="radiogroup"
                    aria-label="Citation style"
                    className="inline-flex items-center p-1 rounded-full bg-light-surface-container-low border border-indigo-border"
                  >
                    {CITATION_STYLES.map((style) => {
                      const active = citationStyle === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`citation-style-${style}`}
                          onClick={() => {
                            setCitationStyle(style);
                            setErrorMsg(null);
                          }}
                          className={cn(
                            'relative px-3.5 py-1.5 rounded-full font-mono text-xs font-semibold cursor-pointer transition-colors',
                            active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="academicCitationStylePill"
                              transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                              className="absolute inset-0 rounded-full bg-indigo-600 shadow-sm"
                            />
                          )}
                          <span className="relative z-10">{style}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="academic-citation-textarea"
                      className="font-label font-semibold text-slate-800"
                    >
                      Document Excerpt (Shared Pipeline Text)
                    </label>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {countWords(sharedText)} words · {sharedText.length} chars
                    </span>
                  </div>
                  <textarea
                    id="academic-citation-textarea"
                    data-testid="academic-citation-textarea"
                    rows={6}
                    value={sharedText}
                    onChange={(e) => {
                      setSharedText(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Upload a document in Step 1 or paste your academic paragraph here to generate APA / MLA / IEEE citations and research keywords..."
                    className="w-full rounded-2xl bg-light-surface-container-low/65 border border-indigo-border px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-accent/40 focus:border-indigo-accent"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Style selected: <strong className="text-indigo-700">{citationStyle}</strong>
                  </span>

                  <MagneticPrimaryButton
                    data-testid="academic-step2-submit"
                    disabled={!sharedText.trim() || isLoading}
                    onClick={handleGenerateCitations}
                    icon={
                      isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                      ) : (
                        <Microscope className="w-4 h-4 text-white" aria-hidden="true" />
                      )
                    }
                  >
                    {isLoading ? 'Generating Citations...' : `Generate ${citationStyle} Citations`}
                  </MagneticPrimaryButton>
                </div>

                {citationResult && (
                  <div className="rounded-2xl bg-light-surface-container-low/80 border border-indigo-border p-5 flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-title text-sm font-semibold text-slate-900">
                        Formatted {citationResult.style} Citations ({citationResult.citations.length})
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            'all-citations',
                            citationResult.citations.map((c) => c.formatted).join('\n\n')
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-indigo-border font-mono text-[11px] font-medium text-indigo-700 hover:bg-indigo-50/50 cursor-pointer"
                      >
                        {copiedId === 'all-citations' ? (
                          <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{copiedId === 'all-citations' ? 'Copied All' : 'Copy All'}</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {citationResult.citations.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-white border border-indigo-border/80 p-3.5 flex items-start justify-between gap-3 shadow-2xs"
                        >
                          <div className="flex flex-col gap-1 min-w-0">
                            <p className="text-xs sm:text-[13px] text-slate-900 leading-relaxed font-medium">
                              {item.formatted}
                            </p>
                            {item.relevance && (
                              <p className="text-[11px] text-slate-500">
                                {item.relevance}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Copy citation ${idx + 1}`}
                            onClick={() => handleCopy(`cit-${idx}`, item.formatted)}
                            className="p-1.5 rounded-lg bg-light-surface-container-low border border-indigo-border/70 text-slate-600 hover:text-indigo-700 shrink-0 cursor-pointer"
                          >
                            {copiedId === `cit-${idx}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Supporting Research Keywords */}
                    <div className="pt-2 border-t border-indigo-border/60 flex flex-col gap-2">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Supporting Research Keywords
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {citationResult.keywords.map((kw, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1 rounded-full bg-violet-50 border border-violet-200/80 font-mono text-xs text-violet-800"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <MagneticPrimaryButton
                        data-testid="academic-next-humanizer"
                        onClick={() => selectStep(3)}
                      >
                        Next: AI Humanizer →
                      </MagneticPrimaryButton>
                    </div>
                  </div>
                )}

                {!citationResult && sharedText.trim().length > 0 && (
                  <div className="flex justify-end">
                    <MagneticPrimaryButton onClick={() => selectStep(3)}>
                      Next: AI Humanizer →
                    </MagneticPrimaryButton>
                  </div>
                )}
              </motion.div>
            )}

            {/* ================= STEP 3: AI HUMANIZER ================= */}
            {activeStep === 3 && (
              <motion.div
                key="step-3"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-indigo-border/60 pb-4">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-pink-600 font-semibold">
                      Step 3 of 4 · Natural Academic Cadence
                    </span>
                    <h3 className="font-headline text-xl font-bold text-slate-900 mt-0.5">
                      AI Humanizer
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Compare Original vs. Humanized prose side-by-side. Varies sentence length and eliminates robotic phrasing while keeping academic meaning intact.
                    </p>
                  </div>
                </div>

                {/* Side-by-side Original vs Humanized Panels */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="academic-humanize-original"
                        className="font-label font-semibold text-slate-800"
                      >
                        Original Academic Text
                      </label>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 font-mono text-[11px] text-slate-600 tabular-nums">
                        {humanizeResult
                          ? `${humanizeResult.original_word_count} words`
                          : `${countWords(sharedText)} words`}
                      </span>
                    </div>
                    <textarea
                      id="academic-humanize-original"
                      data-testid="academic-humanize-original"
                      rows={9}
                      value={sharedText}
                      onChange={(e) => {
                        setSharedText(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Paste or carry forward text to humanize..."
                      className="w-full rounded-2xl bg-light-surface-container-low/65 border border-indigo-border px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-accent/40 focus:border-indigo-accent leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="academic-humanize-output"
                        className="font-label font-semibold text-pink-700 flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Humanized Output</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-pink-50 border border-pink-200 font-mono text-[11px] text-pink-700 tabular-nums">
                          {humanizeResult
                            ? `${humanizeResult.humanized_word_count} words`
                            : `${countWords(humanizedDraft)} words`}
                        </span>
                        {humanizedDraft.trim() && (
                          <button
                            type="button"
                            onClick={() => handleCopy('humanized-out', humanizedDraft)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-indigo-border font-mono text-[10px] text-slate-700 hover:text-indigo-700 cursor-pointer"
                          >
                            {copiedId === 'humanized-out' ? (
                              <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3 h-3" aria-hidden="true" />
                            )}
                            <span>{copiedId === 'humanized-out' ? 'Copied' : 'Copy'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <textarea
                      id="academic-humanize-output"
                      data-testid="academic-humanize-output"
                      rows={9}
                      value={humanizedDraft}
                      onChange={(e) => setHumanizedDraft(e.target.value)}
                      placeholder="Click Humanize Text to generate natural human-written academic prose here..."
                      className="w-full rounded-2xl bg-pink-50/30 border border-pink-200/80 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-400/35 focus:border-pink-400 leading-relaxed"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <MagneticPrimaryButton
                    data-testid="academic-step3-submit"
                    disabled={!sharedText.trim() || isLoading}
                    onClick={handleHumanize}
                    icon={
                      isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
                      )
                    }
                  >
                    {isLoading ? 'Humanizing Draft...' : 'Humanize Text'}
                  </MagneticPrimaryButton>

                  <MagneticPrimaryButton
                    data-testid="academic-send-to-detector"
                    disabled={!humanizedDraft.trim() && !sharedText.trim()}
                    onClick={handleSendToDetector}
                  >
                    Send to AI Detector →
                  </MagneticPrimaryButton>
                </div>
              </motion.div>
            )}

            {/* ================= STEP 4: AI DETECTOR ================= */}
            {activeStep === 4 && (
              <motion.div
                key="step-4"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-indigo-border/60 pb-4">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-violet-700 font-semibold">
                      Step 4 of 4 · Stylometric &amp; Burstiness Audit
                    </span>
                    <h3 className="font-headline text-xl font-bold text-slate-900 mt-0.5">
                      AI Content Detector
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Evaluates sentence-length burstiness (std dev) paired with Gemini linguistic forensics to estimate AI vs. Human probability.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="academic-detector-textarea"
                      className="font-label font-semibold text-slate-800"
                    >
                      Passage Under Inspection
                    </label>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {countWords(sharedText)} words · {sharedText.length} chars
                    </span>
                  </div>
                  <textarea
                    id="academic-detector-textarea"
                    data-testid="academic-detector-textarea"
                    rows={6}
                    value={sharedText}
                    onChange={(e) => {
                      setSharedText(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Paste text directly or click Send to AI Detector from Step 3..."
                    className="w-full rounded-2xl bg-light-surface-container-low/65 border border-indigo-border px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => selectStep(3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-indigo-border text-xs font-label font-medium text-slate-700 hover:border-indigo-accent hover:text-indigo-700 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Refine in Humanizer</span>
                  </button>

                  <MagneticPrimaryButton
                    data-testid="academic-step4-submit"
                    disabled={!sharedText.trim() || isLoading}
                    onClick={handleDetectAi}
                    icon={
                      isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                      ) : (
                        <Radar className="w-4 h-4 text-white" aria-hidden="true" />
                      )
                    }
                  >
                    {isLoading ? 'Scanning Patterns...' : 'Run AI Detector'}
                  </MagneticPrimaryButton>
                </div>

                {detectResult && (
                  <div className="rounded-2xl bg-light-surface-container-low/80 border border-indigo-border p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    <div className="md:col-span-5 flex flex-col items-center">
                      <CircularAiHumanGauge
                        aiProbability={detectResult.ai_probability}
                        humanProbability={detectResult.human_probability}
                      />
                    </div>

                    <div className="md:col-span-7 flex flex-col gap-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-mono text-xs font-semibold',
                            detectResult.ai_probability >= 65
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : detectResult.ai_probability >= 35
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          )}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{detectResult.verdict}</span>
                        </span>

                        {detectResult.model_used && (
                          <span className="px-2.5 py-0.5 rounded-full bg-white border border-indigo-border font-mono text-[10px] text-slate-500">
                            {detectResult.model_used}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl bg-white border border-indigo-border/80 p-3">
                          <p className="font-mono text-[11px] text-slate-500">
                            Burstiness (Std Dev σ)
                          </p>
                          <p className="font-headline text-lg font-bold text-indigo-700 tabular-nums mt-0.5">
                            {detectResult.burstiness_std_dev.toFixed(2)} words
                          </p>
                        </div>
                        <div className="rounded-xl bg-white border border-indigo-border/80 p-3">
                          <p className="font-mono text-[11px] text-slate-500">
                            Human Originality
                          </p>
                          <p className="font-headline text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                            {detectResult.human_probability.toFixed(1)}%
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white border border-indigo-border/80 p-3.5">
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          Forensic Explanation
                        </p>
                        <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                          {detectResult.explanation}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
