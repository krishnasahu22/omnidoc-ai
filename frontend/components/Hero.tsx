'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUp,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Presentation,
  Upload,
} from 'lucide-react';
import { detectFileRouting } from '@/lib/tools';
import { FASTAPI_BASE_URL } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useOmniDoc } from './OmniDocContext';
import { MagneticPrimaryButton } from './ui/MagneticPrimaryButton';

const LEFT_FORMAT_BADGES = [
  { label: 'PDF', icon: FileText, color: 'text-rose-600 bg-rose-50 border-rose-200/70' },
  { label: 'DOCX', icon: FileText, color: 'text-blue-600 bg-blue-50 border-blue-200/70' },
  {
    label: 'XLSX',
    icon: FileSpreadsheet,
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200/70',
  },
] as const;

const RIGHT_FORMAT_BADGES = [
  {
    label: 'PPTX',
    icon: Presentation,
    color: 'text-orange-600 bg-orange-50 border-orange-200/70',
  },
  { label: 'PNG', icon: ImageIcon, color: 'text-violet-600 bg-violet-50 border-violet-200/70' },
  { label: 'JPG', icon: ImageIcon, color: 'text-amber-600 bg-amber-50 border-amber-200/70' },
] as const;

export function Hero() {
  const shouldReduceMotion = useReducedMotion();
  const { openToolModal, setUploadedFiles, isWorkspaceModalOpen } = useOmniDoc();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const windowDragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const handleIncomingFiles = (incoming: FileList | File[]) => {
    const files = Array.from(incoming);
    if (files.length === 0) return;
    const routing = detectFileRouting(files);
    setUploadedFiles(files);
    openToolModal(routing.defaultToolId);
  };

  // Global window drag detection so dragging a file anywhere illuminates the Hero dropzone
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onWindowDragEnter = (e: DragEvent) => {
      if (isWorkspaceModalOpen || !hasFiles(e)) return;
      e.preventDefault();
      windowDragDepthRef.current += 1;
      setIsDragging(true);
    };

    const onWindowDragOver = (e: DragEvent) => {
      if (isWorkspaceModalOpen || !hasFiles(e)) return;
      e.preventDefault();
      if (!isDragging) setIsDragging(true);
    };

    const onWindowDragLeave = (e: DragEvent) => {
      if (isWorkspaceModalOpen) return;
      windowDragDepthRef.current = Math.max(0, windowDragDepthRef.current - 1);
      if (windowDragDepthRef.current === 0 || e.clientX <= 0 || e.clientY <= 0) {
        windowDragDepthRef.current = 0;
        setIsDragging(false);
      }
    };

    const onWindowDrop = (e: DragEvent) => {
      windowDragDepthRef.current = 0;
      setIsDragging(false);
      if (isWorkspaceModalOpen) return;
      if (e.dataTransfer?.files?.length) {
        e.preventDefault();
        handleIncomingFiles(e.dataTransfer.files);
      }
    };

    const onWindowDragEnd = () => {
      windowDragDepthRef.current = 0;
      setIsDragging(false);
    };

    window.addEventListener('dragenter', onWindowDragEnter);
    window.addEventListener('dragover', onWindowDragOver);
    window.addEventListener('dragleave', onWindowDragLeave);
    window.addEventListener('drop', onWindowDrop);
    window.addEventListener('dragend', onWindowDragEnd);
    return () => {
      window.removeEventListener('dragenter', onWindowDragEnter);
      window.removeEventListener('dragover', onWindowDragOver);
      window.removeEventListener('dragleave', onWindowDragLeave);
      window.removeEventListener('drop', onWindowDrop);
      window.removeEventListener('dragend', onWindowDragEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWorkspaceModalOpen, isDragging]);

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative pt-gutter-lg pb-gutter-md text-center flex flex-col items-center"
    >
      {/* Editorial Headline: Plus Jakarta Sans + Instrument Serif Italic Accent */}
      <h1
        id="hero-heading"
        className="font-headline text-display-lg-mobile md:text-[48px] md:leading-[54px] md:tracking-[-1px] text-light-on-surface max-w-3xl text-balance mb-3"
      >
        Transform any document,{' '}
        <em className="font-display italic font-normal text-[1.12em] text-light-primary">
          Intelligently.
        </em>
      </h1>

      {/* Centered 2-line subtitle */}
      <p className="font-body text-body-lg text-light-on-surface-variant max-w-2xl text-balance leading-relaxed">
        Summarize contracts, lift watermarks, translate scans, and convert PDF or Office
        documents in seconds — unified in one calm editorial workspace with zero clutter.
      </p>

      {/* Expansive Frosted-Glass Drag & Drop Container */}
      <motion.div
        data-testid="hero-dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragging(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          windowDragDepthRef.current = 0;
          setIsDragging(false);
          if (e.dataTransfer?.files?.length) {
            handleIncomingFiles(e.dataTransfer.files);
          }
        }}
        className={cn(
          'w-full max-w-5xl mx-auto mt-8 rounded-3xl border-2 border-dashed p-8 md:p-12 text-center relative overflow-hidden transition-all duration-300',
          isDragging
            ? 'border-indigo-500 scale-[1.015] bg-indigo-50/40 backdrop-blur-xl shadow-2xl shadow-indigo-200/50'
            : 'border-indigo-200/80 bg-white/50 backdrop-blur-xl shadow-xl shadow-indigo-100/30'
        )}
      >
        {/* Subtle Soft Lavender / Ice-Blue Inner Ambient Radial Glow */}
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full blur-3xl transition-opacity duration-300',
            isDragging
              ? 'bg-gradient-to-r from-soft-lavender/95 via-indigo-200/80 to-ice-blue/95 opacity-100'
              : 'bg-gradient-to-r from-soft-lavender/55 via-indigo-100/40 to-ice-blue/55 opacity-80'
          )}
        />

        {/* Animated Dash-Array Marquee Overlay on Drag-Over */}
        <AnimatePresence>
          {isDragging && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-[20px]"
            >
              <svg
                className="w-full h-full overflow-visible"
                preserveAspectRatio="none"
              >
                <motion.rect
                  x="1"
                  y="1"
                  width="99%"
                  height="99%"
                  rx="20"
                  ry="20"
                  fill="none"
                  stroke="#4F46E5"
                  strokeWidth="2.5"
                  strokeDasharray="12 8"
                  initial={{ strokeDashoffset: 0 }}
                  animate={
                    shouldReduceMotion ? undefined : { strokeDashoffset: -40 }
                  }
                  transition={{
                    duration: 0.9,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />
              </svg>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hidden Multi-Format File Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.html,.htm"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              handleIncomingFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div className="relative z-10 flex flex-col items-center">
          {/* Drag-Over Overlay Banner */}
          <AnimatePresence>
            {isDragging && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                className="mb-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-600/95 text-white text-xs font-semibold shadow-lg shadow-indigo-500/25"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Drop files here to start processing</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Center Layered Glowing Upload Icon */}
          <motion.div
            animate={
              isDragging && !shouldReduceMotion
                ? { y: [0, -6, 0], scale: [1, 1.08, 1] }
                : shouldReduceMotion
                  ? undefined
                  : { y: [0, -3, 0] }
            }
            transition={
              isDragging
                ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 4, repeat: Infinity, ease: 'easeInOut' }
            }
            className="relative mb-6 inline-flex items-center justify-center"
          >
            <div
              aria-hidden="true"
              className="absolute -inset-3 rounded-3xl bg-gradient-to-br from-soft-lavender/90 via-indigo-200/70 to-ice-blue/90 blur-xl opacity-80"
            />
            <div className="relative h-20 w-20 rounded-2xl bg-gradient-to-br from-[#F3E8FF] via-[#E8ECFF] to-[#E0F2FE] border border-indigo-200/90 shadow-lg shadow-indigo-200/40 flex items-center justify-center">
              <FileText
                className="w-9 h-9 text-indigo-600/90 -translate-x-1 translate-y-0.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="absolute -right-1.5 -bottom-1.5 h-8 w-8 rounded-full bg-indigo-600 text-white shadow-md shadow-indigo-500/30 border-2 border-white flex items-center justify-center">
                <ArrowUp className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
              </span>
            </div>
          </motion.div>

          {/* Primary Dropzone Typography */}
          <h2 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight mb-2">
            Drag &amp; drop your files here, or browse
          </h2>
          <p className="text-sm text-slate-400 mb-6">Drop anywhere to begin</p>

          {/* Centered Magnetic Action Button */}
          <MagneticPrimaryButton
            data-testid="browse-local-files-hero"
            data-api-endpoint={`${FASTAPI_BASE_URL}/api/summarize-pdf`}
            icon={<Upload className="w-[18px] h-[18px]" aria-hidden="true" />}
            onClick={() => fileInputRef.current?.click()}
            className="bg-none bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3.5 rounded-full font-semibold flex items-center gap-2 mx-auto shadow-md hover:shadow-indigo-500/30"
          >
            Browse Local Files
          </MagneticPrimaryButton>

          {/* Format Badges (Left & Right Clusters) + Center Footer Metadata */}
          <div className="w-full flex flex-col lg:flex-row items-center justify-between gap-4 pt-8 mt-8 border-t border-indigo-200/60">
            {/* Left Cluster: PDF, DOCX, XLSX */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {LEFT_FORMAT_BADGES.map(({ label, icon: Icon, color }) => (
                <span
                  key={label}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-mono text-[11px] font-medium shadow-sm',
                    color
                  )}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>

            {/* Center Footer Note */}
            <p className="text-xs text-slate-400 text-center">
              Supports PDF, Word, Excel, PowerPoint, Images up to 100MB · Encrypted &amp;
              automatically purged
            </p>

            {/* Right Cluster: PPTX, PNG, JPG */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {RIGHT_FORMAT_BADGES.map(({ label, icon: Icon, color }) => (
                <span
                  key={label}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-mono text-[11px] font-medium shadow-sm',
                    color
                  )}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
