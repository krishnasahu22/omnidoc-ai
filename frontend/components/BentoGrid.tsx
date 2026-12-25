'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Camera,
  ClipboardList,
  Clock,
  Code2,
  Crop,
  Eraser,
  FileDiff,
  FileOutput,
  FileSpreadsheet,
  FileText,
  Hash,
  ImageUp,
  Images,
  Languages,
  Layers,
  Lock,
  LockOpen,
  Minimize2,
  PenLine,
  PenTool,
  Projector,
  RotateCw,
  ScanText,
  Scissors,
  ShieldAlert,
  Sparkles,
  Stamp,
  TableProperties,
  Trash2,
  Wand2,
  Workflow,
  Wrench,
} from 'lucide-react';
import {
  CATEGORY_FILTERS,
  TOOLS,
  type IconTone,
  type ToolDefinition,
  type ToolId,
} from '@/lib/tools';
import { FASTAPI_BASE_URL } from '@/lib/api';
import { useOmniDoc } from './OmniDocContext';
import { ToolWorkspace } from './ToolWorkspace';
import { PlagiarismChecker } from './PlagiarismChecker';
import { cn } from '@/lib/utils';

const ICON_TONE_CLASSES: Record<IconTone, string> = {
  purple: 'bg-violet-50 text-violet-600 border-violet-200/80',
  coral: 'bg-orange-50 text-orange-600 border-orange-200/80',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
  blue: 'bg-blue-50 text-blue-600 border-blue-200/80',
  amber: 'bg-amber-50 text-amber-600 border-amber-200/80',
  rose: 'bg-rose-50 text-rose-600 border-rose-200/80',
};

function renderToolIcon(iconName: ToolDefinition['iconName']) {
  const cls = 'w-[18px] h-[18px]';
  switch (iconName) {
    case 'layers':
      return <Layers className={cls} aria-hidden="true" />;
    case 'scissors':
      return <Scissors className={cls} aria-hidden="true" />;
    case 'trash':
      return <Trash2 className={cls} aria-hidden="true" />;
    case 'file-output':
      return <FileOutput className={cls} aria-hidden="true" />;
    case 'arrow-up-down':
      return <ArrowUpDown className={cls} aria-hidden="true" />;
    case 'camera':
      return <Camera className={cls} aria-hidden="true" />;
    case 'minimize':
      return <Minimize2 className={cls} aria-hidden="true" />;
    case 'wrench':
      return <Wrench className={cls} aria-hidden="true" />;
    case 'scan':
      return <ScanText className={cls} aria-hidden="true" />;
    case 'image-up':
      return <ImageUp className={cls} aria-hidden="true" />;
    case 'file-spreadsheet':
      return <FileSpreadsheet className={cls} aria-hidden="true" />;
    case 'code':
      return <Code2 className={cls} aria-hidden="true" />;
    case 'images':
      return <Images className={cls} aria-hidden="true" />;
    case 'file-text':
      return <FileText className={cls} aria-hidden="true" />;
    case 'projector':
      return <Projector className={cls} aria-hidden="true" />;
    case 'table':
      return <TableProperties className={cls} aria-hidden="true" />;
    case 'archive':
      return <Archive className={cls} aria-hidden="true" />;
    case 'rotate':
      return <RotateCw className={cls} aria-hidden="true" />;
    case 'hash':
      return <Hash className={cls} aria-hidden="true" />;
    case 'stamp':
      return <Stamp className={cls} aria-hidden="true" />;
    case 'crop':
      return <Crop className={cls} aria-hidden="true" />;
    case 'pen':
      return <PenLine className={cls} aria-hidden="true" />;
    case 'clipboard':
      return <ClipboardList className={cls} aria-hidden="true" />;
    case 'unlock':
      return <LockOpen className={cls} aria-hidden="true" />;
    case 'lock':
      return <Lock className={cls} aria-hidden="true" />;
    case 'signature':
      return <PenTool className={cls} aria-hidden="true" />;
    case 'eraser':
      return <Eraser className={cls} aria-hidden="true" />;
    case 'diff':
      return <FileDiff className={cls} aria-hidden="true" />;
    case 'wand':
      return <Wand2 className={cls} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'languages':
      return <Languages className={cls} aria-hidden="true" />;
    case 'markdown':
      return <FileText className={cls} aria-hidden="true" />;
    case 'shield-alert':
      return <ShieldAlert className={cls} aria-hidden="true" />;
    case 'workflow':
      return <Workflow className={cls} aria-hidden="true" />;
  }
}

const TOOLS_PER_PAGE = 10;

const RECOMMENDED_TOOL_IDS: ToolId[] = [
  'jpg-to-pdf',
  'pdf-to-word',
  'office-to-pdf',
  'pdf-to-jpg',
  'merge-pdf',
  'compress-pdf',
];

const FILTER_PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 450,
  damping: 34,
  mass: 0.8,
};

export function BentoGrid() {
  const shouldReduceMotion = useReducedMotion();
  const {
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    workspaceView,
    setWorkspaceView,
    isWorkspaceModalOpen,
    openToolModal,
    closeToolModal,
    recentTools,
    clearRecentTools,
  } = useOmniDoc();

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchQuery]);

  const recentToolItems = recentTools
    .map((entry) => TOOLS.find((t) => t.id === entry.id))
    .filter((t): t is ToolDefinition => Boolean(t));

  const recommendedTools = RECOMMENDED_TOOL_IDS.map((id) =>
    TOOLS.find((t) => t.id === id)
  ).filter((t): t is ToolDefinition => Boolean(t));

  const showRecommended =
    activeCategory === 'All' && searchQuery.trim().length === 0;

  const filteredTools = TOOLS.filter((tool) => {
    const matchesCategory =
      activeCategory === 'All' || tool.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q) ||
      tool.category.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const totalPages = Math.ceil(filteredTools.length / TOOLS_PER_PAGE);
  const safeCurrentPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const startIndex = (safeCurrentPage - 1) * TOOLS_PER_PAGE;
  const paginatedTools = filteredTools.slice(
    startIndex,
    startIndex + TOOLS_PER_PAGE
  );
  const displayStart = filteredTools.length === 0 ? 0 : startIndex + 1;
  const displayEnd = Math.min(
    startIndex + TOOLS_PER_PAGE,
    filteredTools.length
  );
  const pageNumbers = Array.from({ length: totalPages }, (_, idx) => idx + 1);

  const cardVariants = {
    rest: {
      y: 0,
      boxShadow: '0 2px 10px -2px rgba(15, 23, 42, 0.04)',
    },
    hover: {
      y: -4,
      boxShadow:
        '0 14px 30px -8px rgba(99, 102, 241, 0.2), 0 6px 16px -4px rgba(192, 132, 252, 0.24)',
      transition: { type: 'spring' as const, stiffness: 380, damping: 24 },
    },
    tap: {
      scale: 0.97,
      transition: { type: 'spring' as const, stiffness: 520, damping: 28 },
    },
  };

  const iconVariants = {
    rest: { scale: 1, y: 0 },
    hover: {
      scale: 1.08,
      y: -1,
      transition: { type: 'spring' as const, stiffness: 420, damping: 18 },
    },
  };

  const arrowVariants = {
    rest: { x: 0, y: 0 },
    hover: {
      x: 2,
      y: -2,
      transition: { type: 'spring' as const, stiffness: 420, damping: 20 },
    },
  };

  return (
    <section
      id="tool-grid"
      aria-label="Document processing tools"
      className="mt-gutter-md flex flex-col gap-gutter-lg scroll-mt-24"
    >
      {/* Top-Level Workspace Mode Switcher Tab */}
      <div className="flex flex-wrap items-center justify-center">
        <div
          role="tablist"
          aria-label="Workspace views"
          className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-full bg-white/85 backdrop-blur-md border border-indigo-border shadow-sm"
        >
          <button
            type="button"
            role="tab"
            data-testid="tab-all-tools"
            aria-selected={workspaceView === 'tools'}
            onClick={() => setWorkspaceView('tools')}
            className={cn(
              'relative inline-flex items-center gap-2 px-4 py-2 rounded-full font-label text-xs sm:text-sm font-semibold cursor-pointer select-none transition-colors',
              workspaceView === 'tools'
                ? 'text-white'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {workspaceView === 'tools' && (
              <motion.span
                layoutId="workspaceModePill"
                transition={shouldReduceMotion ? { duration: 0 } : FILTER_PILL_SPRING}
                className="absolute inset-0 rounded-full bg-gradient-to-r from-[#1E1B4B] to-[#3525CD] shadow-sm"
              />
            )}
            <Layers className="relative z-10 w-4 h-4" aria-hidden="true" />
            <span className="relative z-10">All Document Tools ({TOOLS.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="tab-plagiarism-checker"
            aria-selected={workspaceView === 'plagiarism'}
            onClick={() => setWorkspaceView('plagiarism')}
            className={cn(
              'relative inline-flex items-center gap-2 px-4 py-2 rounded-full font-label text-xs sm:text-sm font-semibold cursor-pointer select-none transition-colors',
              workspaceView === 'plagiarism'
                ? 'text-white'
                : 'text-slate-700 hover:text-slate-900'
            )}
          >
            {workspaceView === 'plagiarism' && (
              <motion.span
                layoutId="workspaceModePill"
                transition={shouldReduceMotion ? { duration: 0 } : FILTER_PILL_SPRING}
                className="absolute inset-0 rounded-full bg-gradient-to-r from-[#3525CD] to-[#4F46E5] shadow-sm"
              />
            )}
            <ShieldAlert className="relative z-10 w-4 h-4" aria-hidden="true" />
            <span className="relative z-10">Plagiarism Checker</span>
          </button>
        </div>
      </div>

      {workspaceView === 'plagiarism' ? (
        <section className="rounded-3xl bg-white/80 backdrop-blur-xl border border-indigo-border p-6 sm:p-8 shadow-xl shadow-indigo-100/30">
          <PlagiarismChecker onClose={() => setWorkspaceView('tools')} />
        </section>
      ) : (
        <>
      {/* Category Filter Pills with Framer Motion layoutId="activeFilterPill" */}
      <div className="w-full max-w-full overflow-x-auto no-scrollbar pb-1">
        <div
          role="tablist"
          aria-label="Tool category filters"
          className="inline-flex sm:flex sm:flex-wrap items-center justify-start sm:justify-center gap-2 sm:gap-1.5 whitespace-nowrap p-1.5 rounded-full bg-white/75 backdrop-blur-md border border-indigo-border/90 shadow-sm min-w-max sm:min-w-0 sm:mx-auto"
        >
          {CATEGORY_FILTERS.map((category) => {
            const isActive = activeCategory === category;
            return (
              <motion.button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(category)}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                className={cn(
                  'relative px-3.5 py-1.5 rounded-full font-label text-xs sm:text-sm cursor-pointer select-none',
                  'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent',
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeFilterPill"
                    transition={shouldReduceMotion ? { duration: 0 } : FILTER_PILL_SPRING}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#1E1B4B] to-[#3525CD] shadow-sm"
                  />
                )}
                <span className="relative z-10 whitespace-nowrap">{category}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Recently Used Tools (stays pinned across all pages) */}
      <AnimatePresence initial={false}>
        {recentToolItems.length > 0 && (
          <motion.div
            data-testid="recently-used-section"
            aria-label="Recently used tools"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="flex flex-col gap-2.5"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-1.5 text-slate-700">
                <Clock className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                <h2 className="font-label text-xs font-semibold tracking-wide uppercase text-slate-600">
                  Recently Used
                </h2>
              </div>
              <button
                type="button"
                data-testid="clear-recent-tools-btn"
                onClick={clearRecentTools}
                className="font-mono text-[11px] font-medium text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
              >
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {recentToolItems.map((tool) => (
                <motion.button
                  key={`recent-${tool.id}`}
                  type="button"
                  data-testid={`recent-tool-${tool.id}`}
                  onClick={() => openToolModal(tool.id)}
                  whileHover={
                    shouldReduceMotion
                      ? undefined
                      : {
                          y: -2,
                          boxShadow: '0 8px 20px -6px rgba(99, 102, 241, 0.26)',
                        }
                  }
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  className="group inline-flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-slate-200/85 hover:border-indigo-300 transition-colors cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent"
                >
                  <span
                    className={cn(
                      'inline-flex items-center justify-center w-7 h-7 rounded-full border shrink-0',
                      ICON_TONE_CLASSES[tool.iconTone]
                    )}
                  >
                    {renderToolIcon(tool.iconName)}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                    {tool.name}
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0"
                    aria-hidden="true"
                  />
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Recommended / Most Used Tools Section (stays pinned across all pages of All tab) */}
      <AnimatePresence initial={false}>
        {showRecommended && (
          <motion.div
            data-testid="recommended-tools-section"
            aria-label="Recommended tools"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            className="flex flex-col gap-3 rounded-3xl bg-gradient-to-br from-white/75 via-[#F7F4FF]/70 to-[#EEF2FF]/65 backdrop-blur-md border border-indigo-border/75 p-4 sm:p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-violet-100/90 border border-violet-200/80 text-violet-700">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <h2 className="font-headline text-sm font-semibold text-slate-900">
                  Recommended Tools
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200/80 font-mono text-[10px] font-medium tracking-wide text-violet-700">
                  Popular
                </span>
              </div>
              <span className="hidden sm:inline font-mono text-[11px] text-slate-500">
                Most used quick actions
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
              {recommendedTools.map((tool) => (
                <motion.button
                  key={`recommended-${tool.id}`}
                  type="button"
                  data-testid={`recommended-tool-${tool.id}`}
                  onClick={() => openToolModal(tool.id)}
                  variants={shouldReduceMotion ? undefined : cardVariants}
                  initial="rest"
                  whileHover={shouldReduceMotion ? undefined : 'hover'}
                  whileTap={shouldReduceMotion ? undefined : 'tap'}
                  className={cn(
                    'group relative text-left h-full rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-2 sm:gap-2.5 cursor-pointer select-none',
                    'bg-gradient-to-br from-white/95 via-white/90 to-[#F5F2FF]/80 backdrop-blur-md',
                    'border border-indigo-200/75 hover:border-indigo-300 shadow-xs transition-colors duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent focus-visible:ring-offset-1'
                  )}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <motion.span
                      variants={shouldReduceMotion ? undefined : iconVariants}
                      className={cn(
                        'inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border shrink-0',
                        ICON_TONE_CLASSES[tool.iconTone]
                      )}
                    >
                      {renderToolIcon(tool.iconName)}
                    </motion.span>
                    <ArrowRight
                      className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all mt-1 shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                      {tool.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      {tool.category}
                    </p>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Grid Section Heading when viewing All */}
      {activeCategory === 'All' && searchQuery.trim().length === 0 && (
        <div className="flex items-center justify-between gap-2 px-1 -mb-1">
          <h2 className="font-headline text-sm font-semibold text-slate-800">
            All Document Tools ({TOOLS.length})
          </h2>
          <span className="font-mono text-[11px] text-slate-500">
            Showing {displayStart}–{displayEnd} of {filteredTools.length} tools
          </span>
        </div>
      )}

      {/* 5 × 2 Systematic Paginated Tool Grid */}
      {filteredTools.length === 0 ? (
        <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-indigo-border p-10 text-center flex flex-col items-center gap-3">
          <p className="font-body text-body-md text-slate-700">
            No tools match &ldquo;{searchQuery}&rdquo; in {activeCategory}.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('All');
              setCurrentPage(1);
            }}
            className="px-4 py-1.5 rounded-full bg-light-primary text-white font-label text-xs hover:bg-light-primary-container transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <motion.div
            layout
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4"
          >
            <AnimatePresence mode="popLayout">
              {paginatedTools.map((tool) => {
                const isWorkflow = Boolean(tool.isWorkflowCard);
                return (
                  <motion.button
                    key={tool.id}
                    layout
                    type="button"
                    data-testid={`tool-card-${tool.id}`}
                    data-api-endpoint={`${FASTAPI_BASE_URL}${tool.endpoint}`}
                    onClick={() => openToolModal(tool.id)}
                    variants={shouldReduceMotion ? undefined : cardVariants}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.92, transition: { duration: 0.16 } }
                    }
                    whileHover={shouldReduceMotion ? undefined : 'hover'}
                    whileTap={shouldReduceMotion ? undefined : 'tap'}
                    transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                    className={cn(
                      'group relative text-left h-full rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3 cursor-pointer select-none',
                      'backdrop-blur-md transition-colors duration-150',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent focus-visible:ring-offset-1',
                      isWorkflow
                        ? 'bg-gradient-to-br from-[#FFF2EA]/90 via-[#F8EEFF]/90 to-[#EDE9FE]/90 border border-purple-200/80 hover:border-purple-300'
                        : 'bg-white/85 border border-slate-200/80 hover:border-indigo-border'
                    )}
                  >
                    {/* Top row: color-coded icon badge + optional AI/New! or ↗ badge */}
                    <div className="flex items-start justify-between gap-2 w-full">
                      <motion.span
                        variants={shouldReduceMotion ? undefined : iconVariants}
                        className={cn(
                          'inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border shrink-0',
                          isWorkflow
                            ? 'bg-gradient-to-br from-orange-100/90 to-violet-100/90 text-violet-700 border-purple-200/90'
                            : ICON_TONE_CLASSES[tool.iconTone]
                        )}
                      >
                        {renderToolIcon(tool.iconName)}
                      </motion.span>

                      {(tool.badge || isWorkflow) && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {tool.badge && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200/80 font-mono text-[10px] font-medium tracking-wide text-violet-700">
                              {tool.badge}
                            </span>
                          )}

                          {isWorkflow && (
                            <motion.span
                              variants={shouldReduceMotion ? undefined : arrowVariants}
                              aria-hidden="true"
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/80 border border-purple-200/80 text-violet-700"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </motion.span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Title + concise 2-line description */}
                    <div className="flex flex-col gap-1">
                      <h2 className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                        {tool.name}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </motion.div>

          {/* Clean Centered Pagination Bar (hidden when totalPages <= 1) */}
          {totalPages > 1 && (
            <nav
              aria-label="Tools pagination"
              data-testid="pagination-bar"
              className="flex flex-col items-center gap-2.5 pt-2"
            >
              <p className="font-mono text-[11px] text-slate-500">
                Showing {displayStart}–{displayEnd} of {filteredTools.length} tools
              </p>

              <div className="inline-flex flex-nowrap items-center justify-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-full bg-white/80 backdrop-blur-md border border-indigo-200/75 shadow-sm max-w-full overflow-x-auto no-scrollbar">
                <motion.button
                  type="button"
                  data-testid="pagination-prev"
                  disabled={safeCurrentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  whileTap={
                    shouldReduceMotion || safeCurrentPage === 1
                      ? undefined
                      : { scale: 0.96 }
                  }
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent',
                    safeCurrentPage === 1
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-slate-700 hover:bg-indigo-50/80 hover:text-indigo-700 cursor-pointer'
                  )}
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </motion.button>

                {pageNumbers.map((page) => {
                  const isActivePage = page === safeCurrentPage;
                  return (
                    <motion.button
                      key={page}
                      type="button"
                      data-testid={`pagination-page-${page}`}
                      aria-current={isActivePage ? 'page' : undefined}
                      onClick={() => setCurrentPage(page)}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                      className={cn(
                        'min-w-[30px] h-[30px] sm:min-w-[34px] sm:h-[34px] px-2 sm:px-2.5 rounded-full text-xs sm:text-sm font-semibold shrink-0 transition-all cursor-pointer',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent',
                        isActivePage
                          ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/30 border border-[#4F46E5]'
                          : 'bg-white text-slate-700 border border-indigo-200/80 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700'
                      )}
                    >
                      {page}
                    </motion.button>
                  );
                })}

                <motion.button
                  type="button"
                  data-testid="pagination-next"
                  disabled={safeCurrentPage === totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  whileTap={
                    shouldReduceMotion || safeCurrentPage === totalPages
                      ? undefined
                      : { scale: 0.96 }
                  }
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent',
                    safeCurrentPage === totalPages
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-slate-700 hover:bg-indigo-50/80 hover:text-indigo-700 cursor-pointer'
                  )}
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </motion.button>
              </div>
            </nav>
          )}
        </>
      )}
        </>
      )}

      {/* Active Tool Workspace Modal */}
      <AnimatePresence>
        {isWorkspaceModalOpen && (
          <ToolWorkspace mode="modal" onClose={closeToolModal} />
        )}
      </AnimatePresence>
    </section>
  );
}
