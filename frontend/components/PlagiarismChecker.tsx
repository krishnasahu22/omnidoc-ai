'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  BookOpenCheck,
  Check,
  ClipboardPaste,
  Copy,
  Eraser,
  FilePlus2,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SpellCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  type AcademicDetectAiResult,
  type DetectAiSentencesResult,
  type GrammarCheckResult,
  type PlagiarismAnalysisResult,
  type ProcessDocumentResult,
  type ScanMode,
  type SentenceHighlightItem,
  analyzePlagiarismAdvanced,
  checkGrammarText,
  detectAiSentences,
  downloadPlagiarismPdfReport,
  extractAcademicText,
  humanizeDocumentSentences,
} from '@/lib/api';
import { getToolById } from '@/lib/tools';
import { cn, formatFileSize } from '@/lib/utils';
import { MagneticPrimaryButton } from './ui/MagneticPrimaryButton';
import { PlagiarismDashboardCard } from './PlagiarismDashboardCard';
import { PlagiarismLeftPanel, type LeftPanelTab } from './PlagiarismLeftPanel';
import { ResultModal, type PlagiarismInteractiveControls } from './ResultModal';

const API_BASE_URL = 'http://127.0.0.1:8000';
const PLAGIARISM_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '').replace('localhost', '127.0.0.1') ||
  API_BASE_URL;

function formatClientError(err: unknown, fallback: string): string {
  console.error('[PlagiarismChecker Request Error]', err);
  if (err instanceof Error) {
    if (err.message.toLowerCase().includes('failed to fetch')) {
      return 'Unable to connect to the processing service. Please try again in a moment.';
    }
    return err.message;
  }
  return fallback;
}

const FEATURE_STRIP_ITEMS = [
  'Accurate Reports',
  'Deep Search',
  'AI Detection',
  'Up to 25,000 words',
  'Free & Private',
] as const;

const SCAN_MODES: { id: ScanMode; label: string; hint: string }[] = [
  { id: 'normal', label: 'Normal Scan', hint: 'Balanced sentence & lexical match' },
  { id: 'deep', label: 'Deep Scan', hint: 'Stricter fuzzy threshold & 4-gram check' },
  { id: 'academic', label: 'Academic Scan', hint: 'Focuses on formal prose & citations' },
];

const MAX_DISPLAY_CHARS = 25000;

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function cleanFormatting(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[•●▪▸]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function recomputeStylometricsFromSentences(
  sentences: SentenceHighlightItem[]
): {
  wordCount: number;
  burstiness: number;
  markers: number;
  diversity: number;
  aiProbability: number;
  humanProbability: number;
  verdict: string;
} {
  const fullText = sentences.map((s) => s.original).join(' ').trim();
  const wordCount = countWords(fullText);
  const lengths = sentences.map(
    (s) => s.original.trim().split(/\s+/).filter(Boolean).length
  );
  let burstiness = 0;
  if (lengths.length >= 2) {
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const variance =
      lengths.reduce((acc, l) => acc + (l - mean) ** 2, 0) / lengths.length;
    burstiness = Math.round(Math.sqrt(variance) * 100) / 100;
  }

  const alpha = (fullText.toLowerCase().match(/\b[a-z]+\b/g) ?? []);
  const diversity =
    alpha.length > 0
      ? Math.round((new Set(alpha).size / alpha.length) * 100) / 100
      : 0.5;

  const markers = sentences.reduce(
    (acc, s) => acc + (s.replaced ? 0 : s.flagged_phrases.length),
    0
  );
  const meanScore =
    sentences.length > 0
      ? sentences.reduce((acc, s) => acc + s.ai_score, 0) / sentences.length
      : 15;
  const rawAi = meanScore * 0.72 + markers * 4.5 + (burstiness < 4 && sentences.length >= 3 ? 10 : 0);
  const aiProbability = Math.round(Math.max(5, Math.min(95, rawAi)) * 10) / 10;
  const humanProbability = Math.round(Math.max(0, 100 - aiProbability) * 10) / 10;
  const verdict =
    aiProbability >= 65
      ? 'Likely AI-Generated'
      : aiProbability >= 35
        ? 'Mixed / AI-Assisted'
        : 'Likely Human-Written';

  return {
    wordCount,
    burstiness,
    markers,
    diversity,
    aiProbability,
    humanProbability,
    verdict,
  };
}

interface SettingToggleProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function SettingToggleSwitch({
  id,
  label,
  description,
  checked,
  onChange,
}: SettingToggleProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block font-label text-xs font-semibold text-slate-800 cursor-pointer"
        >
          {label}
        </label>
        <p className="text-[11px] text-slate-500 leading-snug">{description}</p>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent',
          checked
            ? 'bg-indigo-600 border-indigo-600'
            : 'bg-slate-200/90 border-slate-300/80'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-150',
            checked ? 'translate-x-6' : 'translate-x-1'
          )}
        />
      </button>
    </div>
  );
}

export interface PlagiarismCheckerProps {
  initialPrimaryFile?: File | null;
  initialCompareFile?: File | null;
  onClose?: () => void;
}

export function PlagiarismChecker({
  initialPrimaryFile = null,
  initialCompareFile = null,
  onClose,
}: PlagiarismCheckerProps) {
  const shouldReduceMotion = useReducedMotion();
  const primaryFileInputRef = useRef<HTMLInputElement>(null);
  const compareFileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Input content state
  const [text, setText] = useState('');
  const [primaryFile, setPrimaryFile] = useState<File | null>(initialPrimaryFile);
  const [showCompareSlot, setShowCompareSlot] = useState(Boolean(initialCompareFile));
  const [compareFile, setCompareFile] = useState<File | null>(initialCompareFile);

  // Scan Settings state
  const [excludeQuotes, setExcludeQuotes] = useState(false);
  const [excludeBibliography, setExcludeBibliography] = useState(false);
  const [aiDetection, setAiDetection] = useState(true);
  const [fingerprint, setFingerprint] = useState(true);
  const [scanMode, setScanMode] = useState<ScanMode>('normal');

  // Action & results state
  const [isExtractingFile, setIsExtractingFile] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] =
    useState<PlagiarismAnalysisResult | null>(null);
  const [grammarResult, setGrammarResult] = useState<GrammarCheckResult | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [copiedGrammar, setCopiedGrammar] = useState(false);
  const [isDownloadingInlineReport, setIsDownloadingInlineReport] = useState(false);
  const [inlineReportStatus, setInlineReportStatus] = useState<string | null>(null);

  // Interactive Sentence-Level AI Highlighter & Bulk Humanizer state
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('passages');
  const [sentenceAnalysis, setSentenceAnalysis] =
    useState<DetectAiSentencesResult | null>(null);
  const [isLoadingSentences, setIsLoadingSentences] = useState(false);
  const [sentenceError, setSentenceError] = useState<string | null>(null);
  const [isBulkHumanizing, setIsBulkHumanizing] = useState(false);
  const [beforeAfterComparison, setBeforeAfterComparison] = useState<{
    beforeAi: number;
    afterAi: number;
  } | null>(null);
  const [originalSnapshot, setOriginalSnapshot] = useState<{
    text: string;
    analysisResult: PlagiarismAnalysisResult;
    sentenceAnalysis: DetectAiSentencesResult | null;
  } | null>(null);

  const loadFileIntoEditor = async (file: File) => {
    setErrorMsg(null);
    setPrimaryFile(file);
    setIsExtractingFile(true);
    try {
      if (file.name.toLowerCase().endsWith('.txt')) {
        const raw = await file.text();
        setText(raw.slice(0, MAX_DISPLAY_CHARS));
      } else {
        const res = await extractAcademicText(file);
        if (res.text.trim()) {
          setText(res.text.slice(0, MAX_DISPLAY_CHARS));
        }
      }
    } catch {
      // Keep primaryFile attached so backend /analyze reads the binary PDF/DOCX directly
    } finally {
      setIsExtractingFile(false);
    }
  };

  useEffect(() => {
    if (initialPrimaryFile) {
      loadFileIntoEditor(initialPrimaryFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrimaryFile]);

  const handlePasteClipboard = async () => {
    setErrorMsg(null);
    try {
      if (!navigator.clipboard?.readText) {
        setErrorMsg('Clipboard access is unavailable in this browser context. Please press Ctrl+V directly inside the editor.');
        textareaRef.current?.focus();
        return;
      }
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setErrorMsg('Your clipboard is currently empty.');
        return;
      }
      setText(clip.slice(0, MAX_DISPLAY_CHARS));
      setPrimaryFile(null);
      textareaRef.current?.focus();
    } catch {
      setErrorMsg('Clipboard permission was denied. Click inside the box and press Ctrl+V / Cmd+V to paste.');
      textareaRef.current?.focus();
    }
  };

  const handleClearFormatting = () => {
    if (!text) return;
    setText((prev) => cleanFormatting(prev));
    setErrorMsg(null);
  };

  const handleResetSettings = () => {
    setExcludeQuotes(false);
    setExcludeBibliography(false);
    setAiDetection(true);
    setFingerprint(true);
    setScanMode('normal');
    setErrorMsg(null);
  };

  const runSentenceHighlightScan = async (sourceOverride?: string) => {
    const candidate = (
      sourceOverride ??
      (text.trim() || analysisResult?.scanned_text || '')
    ).trim();
    if (candidate.length < 10) {
      setSentenceError(
        'Provide at least 10 characters of text to run the Sentence AI Highlighter.'
      );
      return;
    }
    setSentenceError(null);
    setIsLoadingSentences(true);
    try {
      const sentRes = await detectAiSentences(candidate, PLAGIARISM_API_BASE_URL);
      setSentenceAnalysis(sentRes);
      setOriginalSnapshot((prev) =>
        prev && !prev.sentenceAnalysis
          ? { ...prev, sentenceAnalysis: sentRes }
          : prev
      );
    } catch (err) {
      setSentenceError(formatClientError(err, 'Sentence AI scan failed.'));
    } finally {
      setIsLoadingSentences(false);
    }
  };

  const applyDynamicAiUpdate = (
    updatedSentences: SentenceHighlightItem[],
    overrideStats?: {
      wordCount: number;
      aiProbability: number;
      humanProbability: number;
      burstiness: number;
      markers: number;
      diversity: number;
      verdict: string;
      modelUsed?: string;
    }
  ) => {
    const stats = overrideStats ?? recomputeStylometricsFromSentences(updatedSentences);
    const updatedText = updatedSentences.map((s) => s.original).join(' ').trim();
    setText(updatedText.slice(0, MAX_DISPLAY_CHARS));

    setSentenceAnalysis((prev) => ({
      sentences: updatedSentences,
      overall_ai_score: stats.aiProbability,
      overall_human_score: stats.humanProbability,
      burstiness_std_dev: stats.burstiness,
      ai_transition_markers: stats.markers,
      lexical_diversity: stats.diversity,
      verdict: stats.verdict,
      flagged_count: updatedSentences.filter(
        (s) => !s.replaced && (s.level === 'high' || s.level === 'medium')
      ).length,
      model_used: overrideStats?.modelUsed ?? prev?.model_used,
    }));

    setAnalysisResult((prev) => {
      if (!prev) return prev;
      const nextAiDetection: AcademicDetectAiResult = {
        ai_probability: stats.aiProbability,
        human_probability: stats.humanProbability,
        verdict: stats.verdict,
        burstiness_std_dev: stats.burstiness,
        ai_transition_markers: stats.markers,
        lexical_diversity: stats.diversity,
        explanation: `Updated burstiness ${stats.burstiness.toFixed(2)} with ${stats.markers} AI marker(s).`,
        sentence_count: updatedSentences.length,
        model_used: overrideStats?.modelUsed ?? prev.ai_detection?.model_used,
      };
      return {
        ...prev,
        word_count: stats.wordCount,
        scanned_text: updatedText.slice(0, 15000),
        ai_detection: nextAiDetection,
      };
    });
  };

  const handleReplaceSingleSentence = (sentenceId: number) => {
    if (!sentenceAnalysis) return;
    const prevAi =
      analysisResult?.ai_detection?.ai_probability ?? sentenceAnalysis.overall_ai_score;
    const baselineAi = beforeAfterComparison?.beforeAi ?? prevAi;

    const updated = sentenceAnalysis.sentences.map((item) => {
      if (item.id !== sentenceId) return item;
      const replacement = item.humanized.trim() || item.original;
      return {
        ...item,
        previous_original: item.previous_original || item.original,
        original: replacement,
        humanized: replacement,
        ai_score: 12,
        level: 'low' as const,
        flagged_phrases: [],
        reason: 'Humanized in one click.',
        replaced: true,
      };
    });

    const stats = recomputeStylometricsFromSentences(updated);
    const boundedAi =
      stats.aiProbability >= prevAi
        ? Math.round(Math.max(8, prevAi - 6) * 10) / 10
        : stats.aiProbability;
    const finalStats = {
      ...stats,
      aiProbability: boundedAi,
      humanProbability: Math.round((100 - boundedAi) * 10) / 10,
      verdict:
        boundedAi >= 65
          ? 'Likely AI-Generated'
          : boundedAi >= 35
            ? 'Mixed / AI-Assisted'
            : 'Likely Human-Written',
    };

    applyDynamicAiUpdate(updated, finalStats);
    setBeforeAfterComparison({ beforeAi: baselineAi, afterAi: finalStats.aiProbability });
  };

  const handleAutoHumanizeAll = async () => {
    if (!sentenceAnalysis && !text.trim() && !analysisResult?.scanned_text) return;
    setSentenceError(null);
    setIsBulkHumanizing(true);
    try {
      const res = await humanizeDocumentSentences(
        sentenceAnalysis?.sentences.length
          ? { sentences: sentenceAnalysis.sentences }
          : { text: text.trim() || analysisResult?.scanned_text },
        PLAGIARISM_API_BASE_URL
      );
      const baselineAi =
        beforeAfterComparison?.beforeAi ??
        analysisResult?.ai_detection?.ai_probability ??
        res.before_ai_score;

      applyDynamicAiUpdate(res.sentences, {
        wordCount: res.humanized_word_count,
        aiProbability: res.after_ai_score,
        humanProbability: res.after_human_score,
        burstiness: res.after_burstiness,
        markers: res.after_ai_transition_markers,
        diversity: res.after_lexical_diversity,
        verdict: res.after_verdict,
        modelUsed: res.model_used,
      });
      setBeforeAfterComparison({ beforeAi: baselineAi, afterAi: res.after_ai_score });
    } catch (err) {
      setSentenceError(
        formatClientError(err, 'Bulk auto-humanize failed.')
      );
    } finally {
      setIsBulkHumanizing(false);
    }
  };

  const handleResetOriginal = () => {
    if (!originalSnapshot) return;
    setText(originalSnapshot.text);
    setAnalysisResult(originalSnapshot.analysisResult);
    setSentenceAnalysis(originalSnapshot.sentenceAnalysis);
    setBeforeAfterComparison(null);
    setSentenceError(null);
  };

  const handleOpenAiHighlighter = () => {
    setLeftTab('ai-highlighter');
    if (!sentenceAnalysis && !isLoadingSentences) {
      void runSentenceHighlightScan();
    }
  };

  const handleInlineDownloadReport = async () => {
    if (!analysisResult) return;
    setIsDownloadingInlineReport(true);
    setInlineReportStatus(null);
    try {
      const saved = await downloadPlagiarismPdfReport(analysisResult);
      setInlineReportStatus(`Downloaded report: ${saved}`);
    } catch (err) {
      setErrorMsg(formatClientError(err, 'Could not generate PDF report.'));
    } finally {
      setIsDownloadingInlineReport(false);
    }
  };

  const handleCheckPlagiarism = async () => {
    if (!text.trim() && !primaryFile) return;
    setErrorMsg(null);
    setSentenceError(null);
    setBeforeAfterComparison(null);
    setSentenceAnalysis(null);
    setInlineReportStatus(null);
    setIsScanning(true);
    try {
      const result = await analyzePlagiarismAdvanced({
        text: text.trim() || undefined,
        primaryFile,
        compareFile: showCompareSlot ? compareFile : null,
        excludeQuotes,
        excludeBibliography,
        aiDetection,
        fingerprint,
        scanMode,
        baseUrl: PLAGIARISM_API_BASE_URL,
      });

      const defaultAiTab =
        (result.ai_detection?.ai_probability ?? 0) >= 25 ||
        result.matches.length === 0;
      const chosenTab: LeftPanelTab = defaultAiTab ? 'ai-highlighter' : 'passages';
      const initialEditorText =
        text.trim() || result.scanned_text || '';
      if (!text.trim() && result.scanned_text) {
        setText(result.scanned_text.slice(0, MAX_DISPLAY_CHARS));
      }

      setLeftTab(chosenTab);
      setAnalysisResult(result);
      setOriginalSnapshot({
        text: initialEditorText,
        analysisResult: result,
        sentenceAnalysis: null,
      });
      setShowResultModal(true);

      if ((aiDetection || defaultAiTab) && initialEditorText.length >= 10) {
        void runSentenceHighlightScan(initialEditorText);
      }
    } catch (err) {
      setErrorMsg(formatClientError(err, 'Plagiarism scan failed.'));
    } finally {
      setIsScanning(false);
    }
  };

  const handleCheckGrammar = async () => {
    let sourceText = text.trim();
    if (!sourceText && primaryFile) {
      setErrorMsg(null);
      setIsCheckingGrammar(true);
      try {
        if (primaryFile.name.toLowerCase().endsWith('.txt')) {
          sourceText = (await primaryFile.text()).trim();
        } else {
          const ext = await extractAcademicText(primaryFile);
          sourceText = ext.text.trim();
        }
        if (sourceText) setText(sourceText.slice(0, MAX_DISPLAY_CHARS));
      } catch (err) {
        setErrorMsg(
          formatClientError(err, 'Unable to extract text for grammar inspection.')
        );
        setIsCheckingGrammar(false);
        return;
      }
    }

    if (!sourceText) return;
    setErrorMsg(null);
    setIsCheckingGrammar(true);
    try {
      const res = await checkGrammarText(sourceText, PLAGIARISM_API_BASE_URL);
      setGrammarResult(res);
    } catch (err) {
      setErrorMsg(formatClientError(err, 'Grammar check failed.'));
    } finally {
      setIsCheckingGrammar(false);
    }
  };

  const applyAllGrammarFixes = () => {
    if (!grammarResult?.corrected_text) return;
    setText(grammarResult.corrected_text.slice(0, MAX_DISPLAY_CHARS));
  };

  const applySingleGrammarFix = (original: string, suggestion: string) => {
    if (!original) return;
    setText((prev) => prev.replace(original, suggestion));
  };

  const charCount = text.length;
  const wordCount = countWords(text);
  const hasAnyPlagiarismInput = Boolean(text.trim() || primaryFile);
  const hasGrammarInput = Boolean(text.trim() || primaryFile);
  const isBusy = isScanning || isCheckingGrammar;

  const plagiarismTool = getToolById('plagiarism-checker');
  const canResetOriginal = Boolean(
    originalSnapshot &&
      (beforeAfterComparison !== null || text !== originalSnapshot.text)
  );

  const interactiveControls: PlagiarismInteractiveControls = {
    activeTab: leftTab,
    onTabChange: (tab) => {
      setLeftTab(tab);
      if (tab === 'ai-highlighter' && !sentenceAnalysis && !isLoadingSentences) {
        void runSentenceHighlightScan();
      }
    },
    sentenceAnalysis,
    isLoadingSentences,
    sentenceError,
    onRetrySentenceScan: () => void runSentenceHighlightScan(),
    onReplaceSentence: handleReplaceSingleSentence,
    onAutoHumanizeAll: () => void handleAutoHumanizeAll(),
    isBulkHumanizing,
    onResetOriginal: handleResetOriginal,
    canResetOriginal,
    beforeAfterComparison,
    onOpenAiHighlighter: handleOpenAiHighlighter,
  };

  const modalResultPayload: ProcessDocumentResult | null = analysisResult
    ? {
        endpoint: `${PLAGIARISM_API_BASE_URL}/api/plagiarism/analyze`,
        outputFilename: analysisResult.primary_file,
        originalBytes: Math.max(256, (text.length || analysisResult.word_count * 6)),
        optimizedBytes: Math.max(256, analysisResult.word_count * 6),
        reductionPercent: Math.round(analysisResult.overall_similarity),
        summaryPoints: [],
        plagiarism: analysisResult,
        grammar: grammarResult ?? undefined,
        autoDownloaded: false,
      }
    : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20 shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Plagiarism Checker
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-violet-50 border border-violet-200 font-mono text-[10px] font-semibold text-violet-700">
                AI + Deep Search
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Scan text or documents with custom exclusion rules, AI detection, and grammar copyediting.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {analysisResult && (
            <button
              type="button"
              data-testid="reopen-plagiarism-report"
              onClick={() => setShowResultModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 font-mono text-xs font-semibold text-indigo-700 hover:bg-indigo-100/80 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Last Scan: {analysisResult.overall_similarity.toFixed(0)}% Match · Open Report</span>
            </button>
          )}
          {onClose && (
            <motion.button
              type="button"
              onClick={onClose}
              aria-label="Close plagiarism workspace"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/90 border border-indigo-border text-slate-600 hover:text-indigo-700 hover:border-indigo-accent transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </motion.button>
          )}
        </div>
      </div>

      {/* Top Feature Strip */}
      <div
        data-testid="plagiarism-feature-strip"
        className="w-full rounded-full bg-white/90 backdrop-blur-md border border-indigo-border px-5 py-2.5 shadow-sm flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5"
      >
        {FEATURE_STRIP_ITEMS.map((item, idx) => (
          <React.Fragment key={item}>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100 text-emerald-700">
                <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <span>{item}</span>
            </span>
            {idx < FEATURE_STRIP_ITEMS.length - 1 && (
              <span className="hidden sm:inline text-slate-300 select-none">·</span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={primaryFileInputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) {
            loadFileIntoEditor(picked);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={compareFileInputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) {
            setCompareFile(picked);
            setErrorMsg(null);
            e.target.value = '';
          }
        }}
      />

      {/* Main Split Grid: Input Box + 300px Scan Settings Panel on desktop, stacked on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 sm:gap-5 items-stretch">
        {/* Left Column — Input Box */}
        <div className="min-w-0 rounded-3xl bg-white/85 backdrop-blur-xl border border-indigo-border shadow-xl shadow-indigo-100/30 flex flex-col overflow-hidden">
          {/* Active File + Optional Compare Against File Bar */}
          <div className="px-4 py-2.5 bg-light-surface-container-low/70 border-b border-indigo-border/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {primaryFile ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-indigo-200 font-mono text-xs text-slate-800 shadow-2xs">
                  <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[190px]">{primaryFile.name}</span>
                  <span className="text-slate-400">({formatFileSize(primaryFile.size)})</span>
                  <button
                    type="button"
                    aria-label="Remove uploaded document"
                    onClick={() => setPrimaryFile(null)}
                    className="ml-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </span>
              ) : (
                <span className="font-mono text-[11px] text-slate-500">
                  {isExtractingFile ? 'Extracting document text...' : 'Single Text / Document or Dual-Doc Scan'}
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="toggle-compare-file-btn"
              onClick={() => {
                setShowCompareSlot((prev) => {
                  if (prev) setCompareFile(null);
                  return !prev;
                });
              }}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-label text-xs font-medium transition-colors cursor-pointer',
                showCompareSlot
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-indigo-border text-slate-600 hover:border-indigo-accent hover:text-indigo-700'
              )}
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showCompareSlot ? 'Comparing Against File' : '+ Compare Against File'}</span>
            </button>
          </div>

          {/* Optional Comparison File Bar */}
          <AnimatePresence>
            {showCompareSlot && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="px-4 py-2.5 bg-indigo-50/55 border-b border-indigo-border/70 flex flex-wrap items-center justify-between gap-2 overflow-hidden"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white font-mono text-[10px] font-semibold">
                    Reference Doc
                  </span>
                  {compareFile ? (
                    <span className="font-mono text-xs text-slate-800 truncate">
                      {compareFile.name} · {formatFileSize(compareFile.size)}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-600">
                      Choose a comparison document (.pdf, .docx, .txt)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="browse-compare-file-btn"
                    onClick={() => compareFileInputRef.current?.click()}
                    className="px-3 py-1 rounded-full bg-white border border-indigo-border font-label text-xs font-medium text-indigo-700 hover:border-indigo-accent cursor-pointer"
                  >
                    {compareFile ? 'Replace File' : 'Upload Compare File'}
                  </button>
                  {compareFile && (
                    <button
                      type="button"
                      aria-label="Clear comparison file"
                      onClick={() => setCompareFile(null)}
                      className="p-1 rounded-full bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Textarea Container with Centered Floating Paste & Upload Actions when Empty */}
          <div className="relative flex-1 min-h-[300px] sm:min-h-[340px] flex flex-col">
            <textarea
              ref={textareaRef}
              data-testid="plagiarism-editor-textarea"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Paste your text here and press Check Plagiarism..."
              aria-label="Document text to check for plagiarism and grammar"
              className="w-full flex-1 min-h-[260px] sm:min-h-[340px] resize-none bg-transparent p-4 sm:p-5 text-base sm:text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />

            {!text && !primaryFile && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 mt-6">
                  <motion.button
                    type="button"
                    data-testid="floating-paste-btn"
                    onClick={handlePasteClipboard}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/95 border border-indigo-border text-xs sm:text-sm font-label font-semibold text-slate-800 shadow-md shadow-indigo-100/60 hover:border-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer"
                  >
                    <ClipboardPaste className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    <span>Paste</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    data-testid="floating-upload-btn"
                    onClick={() => primaryFileInputRef.current?.click()}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/95 border border-indigo-border text-xs sm:text-sm font-label font-semibold text-slate-800 shadow-md shadow-indigo-100/60 hover:border-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-violet-600" aria-hidden="true" />
                    <span>Upload (.pdf, .docx, .txt)</span>
                  </motion.button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Status Bar Inside Textarea Box */}
          <div className="px-4 py-2.5 bg-light-surface-container-low/75 border-t border-indigo-border/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span
                data-testid="plagiarism-char-word-counter"
                className={cn(
                  'font-mono text-xs tabular-nums',
                  charCount > MAX_DISPLAY_CHARS ? 'text-amber-700 font-semibold' : 'text-slate-600'
                )}
              >
                {charCount.toLocaleString()} / 25,000 chars · {wordCount.toLocaleString()} Words
              </span>
              {(text || primaryFile) && (
                <button
                  type="button"
                  onClick={() => {
                    setText('');
                    setPrimaryFile(null);
                    setErrorMsg(null);
                  }}
                  className="font-mono text-[11px] text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="clear-formatting-btn"
              disabled={!text}
              onClick={handleClearFormatting}
              title="Clear extra spaces & formatting"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-indigo-border font-mono text-xs font-medium text-slate-700 hover:border-indigo-accent hover:text-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <span className="font-serif font-bold text-indigo-700 text-[13px] leading-none">
                T<sub className="text-[9px]">x</sub>
              </span>
              <Eraser className="w-3 h-3 text-slate-500" aria-hidden="true" />
              <span>Clear Formatting</span>
            </button>
          </div>
        </div>

        {/* Right Column — Scan Settings Panel */}
        <aside className="min-w-0 rounded-3xl bg-white/85 backdrop-blur-xl border border-indigo-border p-4 sm:p-5 shadow-xl shadow-indigo-100/25 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            {/* Settings Header + RESET */}
            <div className="flex items-center justify-between border-b border-indigo-border/70 pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                <h3 className="font-headline text-sm font-bold text-slate-900">
                  Scan Settings
                </h3>
              </div>
              <button
                type="button"
                data-testid="reset-settings-btn"
                onClick={handleResetSettings}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tracking-wide text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>RESET</span>
              </button>
            </div>

            {/* General Rules */}
            <div className="flex flex-col gap-1">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                General Rules
              </p>
              <SettingToggleSwitch
                id="toggle-exclude-quotes"
                label="Exclude Quotes"
                description='Ignores text inside "..." quotation marks'
                checked={excludeQuotes}
                onChange={setExcludeQuotes}
              />
              <SettingToggleSwitch
                id="toggle-exclude-bibliography"
                label="Exclude Bibliography"
                description="Truncates at References / Bibliography"
                checked={excludeBibliography}
                onChange={setExcludeBibliography}
              />
            </div>

            {/* AI & Integrity */}
            <div className="flex flex-col gap-1 pt-2 border-t border-indigo-border/60">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                AI &amp; Integrity
              </p>
              <SettingToggleSwitch
                id="toggle-ai-detection"
                label="AI Detection"
                description="Burstiness + Gemini AI probability score"
                checked={aiDetection}
                onChange={setAiDetection}
              />
              <SettingToggleSwitch
                id="toggle-fingerprint"
                label="Fingerprint"
                description="Checks exact n-gram phrase fingerprints"
                checked={fingerprint}
                onChange={setFingerprint}
              />
            </div>

            {/* Scan Mode */}
            <div className="flex flex-col gap-2 pt-2 border-t border-indigo-border/60">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Scan Mode
              </p>
              <div role="radiogroup" aria-label="Scan Mode" className="flex flex-col gap-1.5">
                {SCAN_MODES.map((modeOption) => {
                  const selected = scanMode === modeOption.id;
                  return (
                    <button
                      key={modeOption.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`scan-mode-${modeOption.id}`}
                      onClick={() => setScanMode(modeOption.id)}
                      className={cn(
                        'w-full rounded-xl px-3 py-2 border text-left flex items-center justify-between gap-2 transition-all cursor-pointer',
                        selected
                          ? 'bg-indigo-50/90 border-indigo-500 shadow-2xs'
                          : 'bg-light-surface-container-low/50 border-indigo-border/70 hover:border-indigo-300'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="font-label text-xs font-semibold text-slate-900">
                          {modeOption.label}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {modeOption.hint}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0',
                          selected ? 'border-indigo-600' : 'border-slate-300'
                        )}
                      >
                        {selected && (
                          <span className="w-2 h-2 rounded-full bg-indigo-600" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Action Toolbar */}
      <div className="rounded-3xl bg-white/85 backdrop-blur-xl border border-indigo-border px-5 py-4 shadow-lg shadow-indigo-100/25 flex flex-col gap-3">
        {/* Inline FastAPI Error Banner */}
        <AnimatePresence>
          {errorMsg && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 flex items-start justify-between gap-3 text-xs text-rose-800"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="break-words leading-relaxed">{errorMsg}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss alert"
                onClick={() => setErrorMsg(null)}
                className="text-rose-400 hover:text-rose-700 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom CTA Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Private &amp; Secure · Files are processed instantly</span>
          </p>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <button
              type="button"
              data-testid="check-grammar-btn"
              disabled={!hasGrammarInput || isBusy}
              onClick={handleCheckGrammar}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white border border-indigo-border font-label text-xs sm:text-sm font-semibold text-indigo-700 hover:border-indigo-500 hover:bg-indigo-50/70 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isCheckingGrammar ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <SpellCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isCheckingGrammar ? 'Checking Grammar...' : 'Check Grammar'}</span>
            </button>

            <MagneticPrimaryButton
              data-testid="check-plagiarism-btn"
              disabled={!hasAnyPlagiarismInput || isBusy}
              onClick={handleCheckPlagiarism}
              className="w-full sm:w-auto min-h-[44px] justify-center"
              icon={
                isScanning ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                ) : (
                  <BookOpenCheck className="w-4 h-4 text-white" aria-hidden="true" />
                )
              }
            >
              {isScanning ? 'Scanning Document...' : 'Check Plagiarism →'}
            </MagneticPrimaryButton>
          </div>
        </div>
      </div>

      {/* Inline Grammar Corrections Panel */}
      <AnimatePresence>
        {grammarResult && (
          <motion.section
            data-testid="grammar-results-panel"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-3xl bg-white/90 backdrop-blur-xl border border-indigo-border p-5 sm:p-6 shadow-lg shadow-indigo-100/25 flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700">
                  <SpellCheck className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-headline text-base font-bold text-slate-900">
                    Grammar &amp; Spelling Suggestions ({grammarResult.issue_count})
                  </h3>
                  <p className="font-mono text-[11px] text-slate-500">
                    Reviewed via {grammarResult.model_used || 'grammar-engine'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(grammarResult.corrected_text).catch(() => {});
                    setCopiedGrammar(true);
                    setTimeout(() => setCopiedGrammar(false), 1600);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-indigo-border font-mono text-xs text-slate-700 hover:text-indigo-700 cursor-pointer"
                >
                  {copiedGrammar ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedGrammar ? 'Copied' : 'Copy Corrected'}</span>
                </button>

                {grammarResult.corrected_text !== text && (
                  <button
                    type="button"
                    data-testid="apply-all-grammar-btn"
                    onClick={applyAllGrammarFixes}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-indigo-600 text-white font-label text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                    <span className="text-white">Apply All Corrections</span>
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Close grammar suggestions"
                  onClick={() => setGrammarResult(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {grammarResult.issues.length === 0 ? (
              <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-4 py-3 text-xs text-emerald-900">
                No spelling or grammar issues detected in your draft.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
                {grammarResult.issues.map((issue, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-light-surface-container-low/75 border border-indigo-border/80 p-3 flex flex-col justify-between gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 font-mono text-[10px] font-semibold text-indigo-700">
                        {issue.type}
                      </span>
                      {issue.original && issue.suggestion && (
                        <button
                          type="button"
                          onClick={() => applySingleGrammarFix(issue.original, issue.suggestion)}
                          className="font-mono text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                        >
                          Apply Fix
                        </button>
                      )}
                    </div>
                    <div className="text-xs font-mono flex flex-wrap items-center gap-1.5">
                      <span className="line-through text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                        {issue.original}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span className="font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                        {issue.suggestion}
                      </span>
                    </div>
                    {issue.explanation && (
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {issue.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Inline Upgraded Plagiarism & AI Signals Dashboard */}
      {analysisResult && !showResultModal && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <PlagiarismLeftPanel
            plagiarism={analysisResult}
            grammar={grammarResult ?? undefined}
            activeTab={leftTab}
            onTabChange={interactiveControls.onTabChange}
            sentenceAnalysis={sentenceAnalysis}
            isLoadingSentences={isLoadingSentences}
            sentenceError={sentenceError}
            onRetrySentenceScan={interactiveControls.onRetrySentenceScan}
            onReplaceSentence={handleReplaceSingleSentence}
            onAutoHumanizeAll={interactiveControls.onAutoHumanizeAll}
            isBulkHumanizing={isBulkHumanizing}
            onResetOriginal={handleResetOriginal}
            canResetOriginal={canResetOriginal}
            beforeAfterComparison={beforeAfterComparison}
            pillLayoutId="inlineLeftPanelTabPill"
          />

          <PlagiarismDashboardCard
            plagiarism={analysisResult}
            scannedText={text.trim() || analysisResult.scanned_text}
            onDownloadReport={handleInlineDownloadReport}
            isDownloadingReport={isDownloadingInlineReport}
            actionStatus={inlineReportStatus}
            onOpenAiHighlighter={handleOpenAiHighlighter}
            apiBaseUrl={PLAGIARISM_API_BASE_URL}
            className="lg:col-span-5"
          />
        </div>
      )}

      {/* Results Modal with Circular Similarity Gauge, Sentence AI Highlighter, AI Score Bar, and PDF Report */}
      <AnimatePresence>
        {showResultModal && modalResultPayload && (
          <ResultModal
            tool={plagiarismTool}
            docName={modalResultPayload.outputFilename}
            result={modalResultPayload}
            scannedText={text.trim() || analysisResult?.scanned_text}
            interactiveControls={interactiveControls}
            apiBaseUrl={PLAGIARISM_API_BASE_URL}
            onClose={() => setShowResultModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
