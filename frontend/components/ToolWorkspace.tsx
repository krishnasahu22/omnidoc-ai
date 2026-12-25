'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CloudUpload,
  FileText,
  Loader2,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  TOOLS,
  detectFileRouting,
  getToolById,
  type ToolId,
} from '@/lib/tools';
import {
  FASTAPI_BASE_URL,
  executeToolRequest,
  inspectPdfForms,
  type DetectedFormField,
  type ToolFormInputs,
} from '@/lib/api';
import { cn, formatFileSize } from '@/lib/utils';
import { useOmniDoc } from './OmniDocContext';
import { MagneticPrimaryButton } from './ui/MagneticPrimaryButton';
import { BrowseDropzoneButton } from './ui/BrowseDropzoneButton';
import { PlagiarismChecker } from './PlagiarismChecker';
import { ResultModal } from './ResultModal';

const WORKFLOW_STEP_OPTIONS: { id: string; label: string }[] = [
  { id: 'merge-pdf', label: 'Merge PDF' },
  { id: 'compress-pdf', label: 'Compress PDF' },
  { id: 'summarize-pdf', label: 'Summarize PDF' },
];

export interface ToolWorkspaceProps {
  mode?: 'page' | 'modal';
  initialToolId?: ToolId | null;
  onClose?: () => void;
}

export function ToolWorkspace({
  mode = 'page',
  initialToolId,
  onClose,
}: ToolWorkspaceProps) {
  const shouldReduceMotion = useReducedMotion();
  const {
    activeToolId,
    setActiveToolId,
    uploadedFiles,
    setUploadedFiles,
    secondFile,
    setSecondFile,
    extraFile,
    setExtraFile,
    setActiveNavTab,
    latestResult,
    setLatestResult,
  } = useOmniDoc();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const secondFileRef = useRef<HTMLInputElement>(null);
  const extraFileRef = useRef<HTMLInputElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const dragDepthRef = useRef(0);

  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);

  // AcroForm detected fields state
  const [detectedFields, setDetectedFields] = useState<DetectedFormField[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [isInspectingForms, setIsInspectingForms] = useState(false);

  const [inputs, setInputs] = useState<ToolFormInputs>({
    ranges: '1-2,3',
    pages: '1',
    order: '1',
    contrast: 1.35,
    quality: 75,
    ocrLang: 'eng',
    htmlInput: '<h1>OmniDoc AI Report</h1><p>Clean HTML to PDF rendering.</p>',
    urlInput: '',
    dpi: 150,
    angle: 90,
    position: 'bottom-center',
    fontSize: 12,
    startNumber: 1,
    watermarkText: 'CONFIDENTIAL',
    opacity: 0.25,
    watermarkAngle: 45,
    cropTop: 24,
    cropRight: 24,
    cropBottom: 24,
    cropLeft: 24,
    editText: 'Approved by OmniDoc AI',
    pageNumber: 1,
    coordX: 72,
    coordY: 110,
    color: '#3525CD',
    fieldsJson: '',
    password: '',
    signatureDataUrl: '',
    sigWidth: 160,
    keywords: 'CONFIDENTIAL, DRAFT',
    maxBullets: 5,
    targetLanguage: 'es',
    workflowSteps: ['merge-pdf', 'compress-pdf', 'summarize-pdf'],
  });

  useEffect(() => {
    if (mode === 'page' && initialToolId && TOOLS.some((t) => t.id === initialToolId)) {
      setActiveToolId(initialToolId);
    }
  }, [mode, initialToolId, setActiveToolId]);

  useEffect(() => {
    setErrorMsg(null);
    setDetectedFields([]);
    setFieldValues({});
  }, [activeToolId]);

  useEffect(() => {
    const resetDrag = () => {
      dragDepthRef.current = 0;
      setIsDragOver(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode === 'modal' && e.key === 'Escape' && !showResultModal && onClose) {
        onClose();
      }
    };
    window.addEventListener('dragend', resetDrag);
    window.addEventListener('drop', resetDrag);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('dragend', resetDrag);
      window.removeEventListener('drop', resetDrag);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mode, onClose, showResultModal]);

  const activeTool = getToolById(activeToolId);
  const primaryFile = uploadedFiles[0] ?? null;
  const smartRouting = uploadedFiles.length > 0 ? detectFileRouting(uploadedFiles) : null;
  const isPlagiarism = activeTool.id === 'plagiarism-checker';
  const isSubmitDisabled = isProcessing;

  const updateInput = <K extends keyof ToolFormInputs>(key: K, val: ToolFormInputs[K]) => {
    setInputs((prev) => ({ ...prev, [key]: val }));
  };

  const handleFilesSelected = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;
    setErrorMsg(null);
    if (activeTool.multipleFiles) {
      setUploadedFiles((prev) => [...prev, ...arr]);
    } else {
      setUploadedFiles([arr[0]]);
    }
  };

  const handleSecondFileSelected = (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg(null);
    setSecondFile(file);
  };

  const removeFileAt = (idx: number) => {
    setErrorMsg(null);
    setUploadedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    if (e.dataTransfer?.files?.length) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  // Signature Pad drawing helpers
  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    isDrawingRef.current = true;
    ctx.strokeStyle = '#3525CD';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d');
    if (!ctx) return;
    const rect = sigCanvasRef.current.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawingRef.current || !sigCanvasRef.current) return;
    isDrawingRef.current = false;
    updateInput('signatureDataUrl', sigCanvasRef.current.toDataURL('image/png'));
  };

  const clearSignature = () => {
    if (sigCanvasRef.current) {
      const ctx = sigCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, sigCanvasRef.current.width, sigCanvasRef.current.height);
    }
    updateInput('signatureDataUrl', '');
    setExtraFile(null);
  };

  const handleInspectForms = async () => {
    if (!primaryFile) {
      setErrorMsg('Upload a PDF first to inspect AcroForm fields.');
      return;
    }
    setIsInspectingForms(true);
    setErrorMsg(null);
    try {
      const res = await inspectPdfForms(primaryFile);
      setDetectedFields(res.fields);
      const initialMap: Record<string, string> = {};
      res.fields.forEach((f) => {
        initialMap[f.name] = f.value;
      });
      setFieldValues(initialMap);
      updateInput('fieldsJson', JSON.stringify(initialMap, null, 2));
      if (res.fields.length === 0) {
        setErrorMsg(res.message);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Form inspection failed.');
    } finally {
      setIsInspectingForms(false);
    }
  };

  const toggleWorkflowStep = (stepId: string) => {
    setInputs((prev) => {
      const has = prev.workflowSteps.includes(stepId);
      const next = has
        ? prev.workflowSteps.length > 1
          ? prev.workflowSteps.filter((s) => s !== stepId)
          : prev.workflowSteps
        : [...prev.workflowSteps, stepId];
      return { ...prev, workflowSteps: next };
    });
  };

  const handleProcessFile = async () => {
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const effectiveInputs: ToolFormInputs =
        activeTool.id === 'pdf-forms' && Object.keys(fieldValues).length > 0
          ? { ...inputs, fieldsJson: JSON.stringify(fieldValues) }
          : inputs;

      const result = await executeToolRequest({
        tool: activeTool,
        files: uploadedFiles,
        secondFile,
        extraFile,
        inputs: effectiveInputs,
      });
      setLatestResult(result);
      setShowResultModal(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Processing failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const workspacePanel = isPlagiarism ? (
    <section
      role={mode === 'modal' ? 'dialog' : undefined}
      aria-modal={mode === 'modal' ? 'true' : undefined}
      aria-label="Plagiarism Checker Workspace"
      className={cn(
        'w-full rounded-2xl bg-light-surface-container-lowest/95 backdrop-blur-md border border-indigo-border p-4 sm:p-6 shadow-2xl flex flex-col gap-4',
        mode === 'modal' && 'max-w-6xl max-h-[92dvh] overflow-y-auto'
      )}
    >
      {mode === 'page' && (
        <div>
          <Link
            href="/"
            onClick={() => setActiveNavTab('tools')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest/90 border border-indigo-border text-light-on-surface hover:border-indigo-accent hover:text-light-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-label-lg">Back</span>
          </Link>
        </div>
      )}
      <PlagiarismChecker
        initialPrimaryFile={primaryFile}
        initialCompareFile={secondFile}
        onClose={mode === 'modal' ? onClose : undefined}
      />
    </section>
  ) : (
    <section
      role={mode === 'modal' ? 'dialog' : undefined}
      aria-modal={mode === 'modal' ? 'true' : undefined}
      aria-label="Active Tool Workspace"
      className={cn(
        'w-full rounded-2xl bg-light-surface-container-lowest/95 backdrop-blur-md border border-indigo-border p-4 sm:p-6 shadow-lg flex flex-col gap-gutter-lg',
        mode === 'modal' && 'max-w-6xl max-h-[92dvh] overflow-y-auto'
      )}
    >
      {/* Top Breadcrumb & Back / Close */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-indigo-border/60">
        <div className="flex flex-wrap items-center gap-gutter-md">
          {mode === 'modal' ? (
            <motion.button
              type="button"
              onClick={onClose}
              whileHover={shouldReduceMotion ? undefined : { x: -2 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest/90 border border-indigo-border text-light-on-surface hover:border-indigo-accent hover:text-light-primary transition-colors duration-state-change cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="font-label text-label-lg">All Tools</span>
            </motion.button>
          ) : (
            <motion.div
              whileHover={shouldReduceMotion ? undefined : { x: -2 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            >
              <Link
                href="/"
                onClick={() => setActiveNavTab('tools')}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest/90 border border-indigo-border text-light-on-surface hover:border-indigo-accent hover:text-light-primary transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span className="font-label text-label-lg">Back</span>
              </Link>
            </motion.div>
          )}

          <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-sm">
            <span className="font-mono text-label-sm text-light-primary">
              {activeTool.category}
            </span>
            <span className="text-light-on-surface-variant" aria-hidden="true">
              /
            </span>
            <span className="font-body text-body-md font-semibold text-light-on-surface">
              {activeTool.name}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low border border-indigo-border text-light-primary">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-mono text-label-sm">Encrypted Session</span>
          </span>

          {mode === 'modal' && onClose && (
            <motion.button
              type="button"
              onClick={onClose}
              aria-label="Close workspace modal"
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
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low border border-indigo-border text-light-on-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent"
            >
              <X className="w-[18px] h-[18px]" aria-hidden="true" />
            </motion.button>
          )}
        </div>
      </header>

      {/* Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
        {/* Left: Interactive Dropzone */}
        <div
            data-testid="file-dropzone"
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              'lg:col-span-7 relative flex flex-col justify-between rounded-xl p-gutter-xl border-2 border-dashed overflow-hidden transition-colors duration-200',
              isDragOver
                ? 'border-[#9333EA] bg-light-surface-container-low/95'
                : 'border-indigo-accent/50 bg-light-surface-container-low/60'
            )}
          >
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-8 rounded-full blur-3xl -z-0 transition-opacity duration-200',
              isDragOver ? 'bg-soft-lavender/95 opacity-100' : 'bg-soft-lavender/65 opacity-85'
            )}
          />

          <input
            ref={fileInputRef}
            type="file"
            accept={activeTool.accept}
            multiple={Boolean(activeTool.multipleFiles)}
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <div className="relative z-10 flex flex-col items-center justify-center text-center gap-gutter-md py-6">
            <motion.span
              animate={
                isDragOver && !shouldReduceMotion
                  ? { y: -4, scale: 1.06 }
                  : { y: 0, scale: 1 }
              }
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container-lowest border border-indigo-border text-light-primary shadow-sm"
            >
              <CloudUpload className="w-7 h-7" aria-hidden="true" />
            </motion.span>

            <div className="flex flex-col gap-gutter-xs max-w-md">
              <h2 className="font-headline text-headline-lg text-light-on-surface">
                Drop your {activeTool.multipleFiles ? 'files' : 'file'},{' '}
                <em className="font-display italic font-normal text-[1.1em] text-light-primary">
                  effortlessly.
                </em>
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {activeTool.id === 'html-to-pdf'
                  ? 'Upload an HTML file here, or paste raw HTML / URL in the right panel.'
                  : `Accepts ${activeTool.accept} ${activeTool.multipleFiles ? '(multiple files supported)' : ''}`}
              </p>
            </div>

            <BrowseDropzoneButton
              isDragOver={isDragOver}
              onClick={() => fileInputRef.current?.click()}
            />
          </div>

          {/* Second File Upload (Required for Compare PDF / Optional for Plagiarism Checker) */}
          {(activeTool.requiresSecondFile || activeTool.allowsOptionalSecondFile) && (
            <div className="relative z-10 mb-3 rounded-lg bg-white/90 border border-indigo-border p-3 flex items-center justify-between gap-3">
              <input
                ref={secondFileRef}
                type="file"
                accept={activeTool.accept}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    handleSecondFileSelected(f);
                    e.target.value = '';
                  }
                }}
              />
              <div className="min-w-0">
                <p className="font-label text-xs text-light-on-surface">
                  {activeTool.id === 'plagiarism-checker'
                    ? 'Comparison Document (PDF / DOCX / TXT)'
                    : 'Second PDF (Revised Copy)'}
                </p>
                <p className="font-mono text-xs text-light-on-surface-variant truncate">
                  {secondFile
                    ? `${secondFile.name} — ${formatFileSize(secondFile.size)}`
                    : activeTool.id === 'plagiarism-checker'
                      ? 'Select reference PDF, DOCX, or TXT to compare against'
                      : 'No second PDF selected yet'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {secondFile && (
                  <button
                    type="button"
                    onClick={() => setSecondFile(null)}
                    className="p-1 rounded-full text-slate-400 hover:text-light-error"
                    aria-label="Clear comparison file"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => secondFileRef.current?.click()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low border border-indigo-border text-xs font-label text-light-primary hover:border-indigo-accent shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {secondFile
                      ? 'Change'
                      : activeTool.id === 'plagiarism-checker'
                        ? 'Select File 2'
                        : 'Select PDF 2'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Uploaded File List */}
          <div className="relative z-10 flex flex-col gap-2 max-h-44 overflow-y-auto">
            {uploadedFiles.length === 0 ? (
              <div className="rounded-lg bg-white/75 backdrop-blur-md border border-indigo-border/70 px-4 py-3 text-center text-xs text-slate-400">
                No file queued yet — drop or browse a file to get started.
              </div>
            ) : (
              uploadedFiles.map((file, idx) => (
                <motion.div
                  key={`${file.name}-${idx}`}
                  initial={shouldReduceMotion ? undefined : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-lg bg-white/90 backdrop-blur-md border border-indigo-border px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-soft-lavender/70 border border-indigo-border text-light-primary shrink-0">
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-sm text-light-on-surface truncate">
                        {file.name}
                      </span>
                      <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                        {formatFileSize(file.size)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => removeFileAt(idx)}
                    className="p-1.5 rounded-full text-slate-400 hover:text-light-error hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Right Controls Panel: Smart Quick-Actions + Tool-Specific Inputs + Process File */}
        <aside
          aria-label="Tool settings"
          className="lg:col-span-5 rounded-xl bg-light-surface-container-lowest/85 backdrop-blur-md border border-indigo-border p-gutter-xl flex flex-col justify-between gap-gutter-lg"
        >
          <div className="flex flex-col gap-4">
            {smartRouting && (
              <div
                data-testid="smart-quick-actions"
                className="rounded-xl bg-light-surface-container-low/85 border border-indigo-border/80 p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-light-primary">
                    Detected {smartRouting.fileKind.toUpperCase()} · Suggested Actions
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {smartRouting.suggestions.map((suggestion) => {
                    const isCurrent = activeToolId === suggestion.toolId;
                    return (
                      <motion.button
                        key={suggestion.toolId}
                        type="button"
                        onClick={() => setActiveToolId(suggestion.toolId)}
                        whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                        className={cn(
                          'px-3 py-1 rounded-full border font-label text-xs cursor-pointer transition-colors',
                          isCurrent
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white text-slate-700 border-indigo-border hover:border-indigo-accent hover:text-light-primary'
                        )}
                      >
                        {suggestion.label}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}

            <header className="flex flex-col gap-1">
              <h3 className="font-headline text-headline-md text-light-on-surface">
                Tool Configuration
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {activeTool.description}
              </p>
            </header>

            {/* Tool-Specific Controls */}
            {activeTool.id === 'split-pdf' && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  Page Ranges (e.g. &ldquo;1-2,3,4-6&rdquo; or &ldquo;all&rdquo;)
                </label>
                <input
                  type="text"
                  value={inputs.ranges}
                  onChange={(e) => updateInput('ranges', e.target.value)}
                  placeholder="1-2,3"
                  className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-accent"
                />
              </div>
            )}

            {(activeTool.id === 'remove-pages' || activeTool.id === 'extract-pages') && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  {activeTool.id === 'remove-pages'
                    ? 'Pages to Remove (comma-separated, e.g. 2,4-5)'
                    : 'Pages to Extract (comma-separated, e.g. 1,3-4)'}
                </label>
                <input
                  type="text"
                  value={inputs.pages}
                  onChange={(e) => updateInput('pages', e.target.value)}
                  placeholder="1,3-4"
                  className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-accent"
                />
              </div>
            )}

            {activeTool.id === 'organize-pdf' && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  New Page Order (1-based sequence, e.g. 3,1,2)
                </label>
                <input
                  type="text"
                  value={inputs.order}
                  onChange={(e) => updateInput('order', e.target.value)}
                  placeholder="3,1,2"
                  className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-accent"
                />
              </div>
            )}

            {activeTool.id === 'scan-to-pdf' && (
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-label">
                  <span>Contrast Enhancement</span>
                  <span className="font-mono text-light-primary">
                    {inputs.contrast.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={2.2}
                  step={0.05}
                  value={inputs.contrast}
                  onChange={(e) => updateInput('contrast', Number(e.target.value))}
                  className="w-full accent-light-primary"
                />
              </div>
            )}

            {(activeTool.id === 'compress-pdf' || activeTool.id === 'workflow') && (
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-label">
                  <span>Image Quality (10–95%)</span>
                  <span className="font-mono text-light-primary tabular-nums">
                    {inputs.quality}%
                  </span>
                </div>
                <input
                  id="quality-slider"
                  type="range"
                  min={10}
                  max={95}
                  value={inputs.quality}
                  onChange={(e) => updateInput('quality', Number(e.target.value))}
                  className="w-full accent-light-primary cursor-pointer"
                />
                <div className="flex justify-between font-mono text-[11px] text-light-on-surface-variant">
                  <span>10% Max Shrink</span>
                  <span>95% High Quality</span>
                </div>
              </div>
            )}

            {activeTool.id === 'ocr-pdf' && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  OCR Recognition Language
                </label>
                <select
                  value={inputs.ocrLang}
                  onChange={(e) => updateInput('ocrLang', e.target.value)}
                  className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm"
                >
                  <option value="eng">English (eng)</option>
                  <option value="spa">Spanish (spa)</option>
                  <option value="fra">French (fra)</option>
                  <option value="deu">German (deu)</option>
                  <option value="hin">Hindi (hin)</option>
                </select>
              </div>
            )}

            {activeTool.id === 'html-to-pdf' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-label text-xs text-light-on-surface">
                    Target URL (optional)
                  </label>
                  <input
                    type="url"
                    value={inputs.urlInput}
                    onChange={(e) => updateInput('urlInput', e.target.value)}
                    placeholder="https://example.com"
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-accent"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-xs text-light-on-surface">
                    Or Raw HTML Markup
                  </label>
                  <textarea
                    rows={4}
                    value={inputs.htmlInput}
                    onChange={(e) => updateInput('htmlInput', e.target.value)}
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-xs font-mono focus:outline-none focus:border-indigo-accent"
                  />
                </div>
              </div>
            )}

            {activeTool.id === 'pdf-to-jpg' && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  Render Resolution (DPI)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[72, 150, 300].map((dpi) => (
                    <button
                      key={dpi}
                      type="button"
                      onClick={() => updateInput('dpi', dpi)}
                      className={cn(
                        'py-1.5 rounded-full border font-mono text-xs cursor-pointer',
                        inputs.dpi === dpi
                          ? 'bg-light-primary text-white border-light-primary'
                          : 'bg-light-surface-container-low border-indigo-border text-light-on-surface'
                      )}
                    >
                      {dpi} DPI
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTool.id === 'rotate-pdf' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-xs text-light-on-surface">
                    Rotation Angle
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[90, 180, 270].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => updateInput('angle', deg)}
                        className={cn(
                          'py-1.5 rounded-full border font-mono text-xs cursor-pointer',
                          inputs.angle === deg
                            ? 'bg-light-primary text-white border-light-primary'
                            : 'bg-light-surface-container-low border-indigo-border text-light-on-surface'
                        )}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-xs text-light-on-surface">
                    Target Pages (&ldquo;all&rdquo; or e.g. 1,3)
                  </label>
                  <input
                    type="text"
                    value={inputs.pages}
                    onChange={(e) => updateInput('pages', e.target.value)}
                    placeholder="all"
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-1.5 text-sm font-mono"
                  />
                </div>
              </div>
            )}

            {activeTool.id === 'add-page-numbers' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 flex flex-col gap-1">
                  <label className="font-label text-xs">Position</label>
                  <select
                    value={inputs.position}
                    onChange={(e) => updateInput('position', e.target.value)}
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm"
                  >
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-xs">Font Size</label>
                  <input
                    type="number"
                    min={8}
                    max={32}
                    value={inputs.fontSize}
                    onChange={(e) => updateInput('fontSize', Number(e.target.value))}
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label text-xs">Start Number</label>
                  <input
                    type="number"
                    min={1}
                    value={inputs.startNumber}
                    onChange={(e) => updateInput('startNumber', Number(e.target.value))}
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-1.5 text-sm font-mono"
                  />
                </div>
              </div>
            )}

            {activeTool.id === 'add-watermark' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-label text-xs">Watermark Text</label>
                  <input
                    type="text"
                    value={inputs.watermarkText}
                    onChange={(e) => updateInput('watermarkText', e.target.value)}
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-xs">
                      Opacity ({Math.round(inputs.opacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={inputs.opacity}
                      onChange={(e) => updateInput('opacity', Number(e.target.value))}
                      className="accent-light-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-xs">
                      Angle ({inputs.watermarkAngle}°)
                    </span>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      step={5}
                      value={inputs.watermarkAngle}
                      onChange={(e) =>
                        updateInput('watermarkAngle', Number(e.target.value))
                      }
                      className="accent-light-primary"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <input
                    ref={extraFileRef}
                    type="file"
                    accept=".png,.jpg,.jpeg"
                    className="hidden"
                    onChange={(e) => setExtraFile(e.target.files?.[0] ?? null)}
                  />
                  <span className="font-mono text-xs text-slate-500 truncate">
                    {extraFile ? `Image: ${extraFile.name}` : 'Optional PNG logo'}
                  </span>
                  <button
                    type="button"
                    onClick={() => extraFileRef.current?.click()}
                    className="px-3 py-1 rounded-full bg-light-surface-container-low border border-indigo-border text-xs font-label text-light-primary"
                  >
                    {extraFile ? 'Change Image' : 'Upload Image'}
                  </button>
                </div>
              </div>
            )}

            {activeTool.id === 'crop-pdf' && (
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ['cropTop', 'Top (pt)'],
                    ['cropRight', 'Right (pt)'],
                    ['cropBottom', 'Bottom (pt)'],
                    ['cropLeft', 'Left (pt)'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="flex flex-col gap-1">
                    <label className="font-label text-xs">{label}</label>
                    <input
                      type="number"
                      min={0}
                      value={inputs[field]}
                      onChange={(e) => updateInput(field, Number(e.target.value))}
                      className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTool.id === 'edit-pdf' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="font-label text-xs">Annotation Text</label>
                  <input
                    type="text"
                    value={inputs.editText}
                    onChange={(e) => updateInput('editText', e.target.value)}
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-[11px]">Page</label>
                    <input
                      type="number"
                      min={1}
                      value={inputs.pageNumber}
                      onChange={(e) => updateInput('pageNumber', Number(e.target.value))}
                      className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-[11px]">X (pt)</label>
                    <input
                      type="number"
                      value={inputs.coordX}
                      onChange={(e) => updateInput('coordX', Number(e.target.value))}
                      className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-[11px]">Y (pt)</label>
                    <input
                      type="number"
                      value={inputs.coordY}
                      onChange={(e) => updateInput('coordY', Number(e.target.value))}
                      className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-[11px]">Color</label>
                    <input
                      type="color"
                      value={inputs.color}
                      onChange={(e) => updateInput('color', e.target.value)}
                      className="w-full h-7 rounded-md border border-indigo-border cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTool.id === 'pdf-forms' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs">AcroForm Fields</span>
                  <button
                    type="button"
                    onClick={handleInspectForms}
                    disabled={isInspectingForms || !primaryFile}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-surface-container-low border border-indigo-border text-xs font-label text-light-primary hover:border-indigo-accent disabled:opacity-50"
                  >
                    <Search className="w-3 h-3" />
                    <span>{isInspectingForms ? 'Scanning...' : 'Detect Fields'}</span>
                  </button>
                </div>
                {detectedFields.length > 0 ? (
                  <div className="flex flex-col gap-2 max-h-40 overflow-y-auto pr-1">
                    {detectedFields.map((field) => (
                      <div key={field.name} className="flex flex-col gap-1">
                        <label className="font-mono text-[11px] text-slate-600">
                          {field.name}
                        </label>
                        <input
                          type="text"
                          value={fieldValues[field.name] ?? ''}
                          onChange={(e) =>
                            setFieldValues((prev) => ({
                              ...prev,
                              [field.name]: e.target.value,
                            }))
                          }
                          className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-2.5 py-1 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    value={inputs.fieldsJson}
                    onChange={(e) => updateInput('fieldsJson', e.target.value)}
                    placeholder='{"full_name": "Alex Morgan", "date": "2026-12-20"}'
                    className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-xs font-mono"
                  />
                )}
              </div>
            )}

            {(activeTool.id === 'unlock-pdf' || activeTool.id === 'protect-pdf') && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  {activeTool.id === 'unlock-pdf'
                    ? 'Current PDF Password'
                    : 'New AES-256 Encryption Password'}
                </label>
                <input
                  type="password"
                  value={inputs.password}
                  onChange={(e) => updateInput('password', e.target.value)}
                  placeholder="Enter password..."
                  className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm focus:outline-none focus:border-indigo-accent"
                />
              </div>
            )}

            {activeTool.id === 'sign-pdf' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-label text-xs">Draw Signature (or upload PNG)</span>
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="text-xs font-mono text-light-primary hover:underline"
                  >
                    Clear
                  </button>
                </div>
                <canvas
                  ref={sigCanvasRef}
                  width={340}
                  height={90}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={endDraw}
                  className="w-full h-24 rounded-lg bg-white border border-indigo-border touch-none cursor-crosshair"
                />
                <div className="flex items-center justify-between gap-2">
                  <input
                    ref={extraFileRef}
                    type="file"
                    accept=".png"
                    className="hidden"
                    onChange={(e) => setExtraFile(e.target.files?.[0] ?? null)}
                  />
                  <span className="font-mono text-[11px] text-slate-500 truncate">
                    {extraFile ? `PNG: ${extraFile.name}` : 'Optional transparent PNG'}
                  </span>
                  <button
                    type="button"
                    onClick={() => extraFileRef.current?.click()}
                    className="px-3 py-1 rounded-full bg-light-surface-container-low border border-indigo-border text-xs font-label text-light-primary"
                  >
                    Upload PNG
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-[11px]">Page</label>
                    <input
                      type="number"
                      min={1}
                      value={inputs.pageNumber}
                      onChange={(e) => updateInput('pageNumber', Number(e.target.value))}
                      className="rounded-md bg-light-surface-container-low border border-indigo-border px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-[11px]">X (pt)</label>
                    <input
                      type="number"
                      value={inputs.coordX}
                      onChange={(e) => updateInput('coordX', Number(e.target.value))}
                      className="rounded-md bg-light-surface-container-low border border-indigo-border px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-[11px]">Y (pt)</label>
                    <input
                      type="number"
                      value={inputs.coordY}
                      onChange={(e) => updateInput('coordY', Number(e.target.value))}
                      className="rounded-md bg-light-surface-container-low border border-indigo-border px-2 py-1 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {(activeTool.id === 'redact-pdf' || activeTool.id === 'remove-watermark') && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  {activeTool.id === 'redact-pdf'
                    ? 'Keywords to Permanently Redact (comma-separated)'
                    : 'Watermark Keywords to Lift (comma-separated)'}
                </label>
                <input
                  type="text"
                  value={inputs.keywords}
                  onChange={(e) => updateInput('keywords', e.target.value)}
                  placeholder="CONFIDENTIAL, DRAFT"
                  className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-accent"
                />
              </div>
            )}

            {activeTool.id === 'summarize-pdf' && (
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-label">
                  <span>Summary Bullet Count</span>
                  <span className="font-mono text-light-primary">{inputs.maxBullets}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={10}
                  value={inputs.maxBullets}
                  onChange={(e) => updateInput('maxBullets', Number(e.target.value))}
                  className="accent-light-primary"
                />
              </div>
            )}

            {activeTool.id === 'translate-pdf' && (
              <div className="flex flex-col gap-1.5">
                <label className="font-label text-xs text-light-on-surface">
                  Target Translation Language
                </label>
                <select
                  value={inputs.targetLanguage}
                  onChange={(e) => updateInput('targetLanguage', e.target.value)}
                  className="w-full rounded-md bg-light-surface-container-low border border-indigo-border px-3 py-2 text-sm"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeTool.id === 'workflow' && (
              <div className="flex flex-col gap-2">
                <span className="font-label text-xs text-light-on-surface">
                  Pipeline Steps
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WORKFLOW_STEP_OPTIONS.map((step) => {
                    const enabled = inputs.workflowSteps.includes(step.id);
                    return (
                      <motion.button
                        key={step.id}
                        type="button"
                        onClick={() => toggleWorkflowStep(step.id)}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                        className={cn(
                          'inline-flex items-center gap-1 px-3 py-1 rounded-full border font-label text-xs cursor-pointer transition-colors',
                          enabled
                            ? 'bg-light-primary text-white border-light-primary'
                            : 'bg-light-surface-container-low text-slate-600 border-indigo-border'
                        )}
                      >
                        {enabled && <Check className="w-3 h-3" aria-hidden="true" />}
                        <span>{step.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 pt-4 border-t border-indigo-border/60">
            {/* Animated Laser-Scan Progress State */}
            <AnimatePresence>
              {isProcessing && (
                <motion.div
                  data-testid="laser-scan-progress"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="relative overflow-hidden rounded-xl bg-light-surface-container-low/95 border border-indigo-border p-3.5"
                >
                  <motion.div
                    aria-hidden="true"
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : { y: ['0%', '260%', '0%'] }
                    }
                    transition={{
                      duration: 1.4,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-r from-soft-lavender/40 via-indigo-500/45 to-ice-blue/40 border-y border-indigo-500/60 blur-[1px]"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-light-primary">
                      {isPlagiarism
                        ? 'Scanning TF-IDF & fuzzy sentence similarity...'
                        : 'Processing document pipeline...'}
                    </span>
                    <Loader2 className="w-4 h-4 text-light-primary animate-spin shrink-0" />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-start justify-between gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="break-words">{errorMsg}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss error"
                    onClick={() => setErrorMsg(null)}
                    className="text-red-400 hover:text-red-700 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>Private &amp; Secure · Files are processed instantly</span>
            </div>

            <MagneticPrimaryButton
              id="process-btn"
              data-testid="process-file-btn"
              data-api-endpoint={`${FASTAPI_BASE_URL}${activeTool.endpoint}`}
              disabled={isSubmitDisabled}
              onClick={handleProcessFile}
              icon={
                isProcessing ? (
                  <Loader2 className="w-[18px] h-[18px] text-white animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-[18px] h-[18px] text-white" aria-hidden="true" />
                )
              }
              className="w-full text-white"
            >
              {isProcessing ? 'Processing with FastAPI...' : 'Process File'}
            </MagneticPrimaryButton>
          </div>
        </aside>
      </div>
    </section>
  );

  return (
    <>
      {mode === 'modal' ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && onClose) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-gutter-md bg-light-scrim/25 backdrop-blur-sm overflow-y-auto"
        >
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            className="w-full max-w-6xl"
          >
            {workspacePanel}
          </motion.div>
        </motion.div>
      ) : (
        <main className="mx-auto max-w-6xl px-gutter-md pb-section pt-gutter-xl">
          {workspacePanel}
        </main>
      )}

      <AnimatePresence>
        {showResultModal && latestResult && (
          <ResultModal
            tool={activeTool}
            docName={primaryFile?.name || activeTool.name}
            result={latestResult}
            onClose={() => setShowResultModal(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
