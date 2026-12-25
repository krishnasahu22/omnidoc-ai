'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FolderOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BrowseDropzoneButtonProps {
  isDragOver: boolean;
  onClick: () => void;
  className?: string;
}

export function BrowseDropzoneButton({
  isDragOver,
  onClick,
  className,
}: BrowseDropzoneButtonProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative inline-flex items-center justify-center">
      {/* Subtle pulsing lavender border ring while dragging a file over the dropzone */}
      <AnimatePresence>
        {isDragOver && (
          <motion.span
            data-testid="lavender-pulse-ring"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={
              shouldReduceMotion
                ? {
                    opacity: 0.95,
                    scale: 1,
                    boxShadow: '0 0 0 4px rgba(233, 213, 255, 0.9)',
                  }
                : {
                    opacity: [0.65, 1, 0.65],
                    scale: [1, 1.07, 1],
                    boxShadow: [
                      '0 0 0 2px rgba(216, 180, 254, 0.75), 0 0 12px rgba(192, 132, 252, 0.35)',
                      '0 0 0 6px rgba(233, 213, 255, 0.95), 0 0 24px rgba(168, 85, 247, 0.45)',
                      '0 0 0 2px rgba(216, 180, 254, 0.75), 0 0 12px rgba(192, 132, 252, 0.35)',
                    ],
                  }
            }
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
            transition={{
              duration: 1.45,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-[#C084FC]"
          />
        )}
      </AnimatePresence>

      <motion.button
        id="browse-btn"
        type="button"
        onClick={onClick}
        animate={{
          scale: isDragOver && !shouldReduceMotion ? 1.03 : 1,
          borderColor: isDragOver ? '#A855F7' : '#C7D2FE',
          backgroundColor: isDragOver ? '#F5F2FF' : '#FFFFFF',
        }}
        whileHover={
          shouldReduceMotion
            ? undefined
            : {
                borderColor: '#4F46E5',
                y: -1,
                boxShadow: '0 4px 14px rgba(79, 70, 229, 0.14)',
                transition: { duration: 0.15, ease: 'easeOut' },
              }
        }
        whileTap={
          shouldReduceMotion
            ? undefined
            : {
                scale: 0.97,
                transition: { type: 'spring', stiffness: 520, damping: 28 },
              }
        }
        className={cn(
          'relative z-10 inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full',
          'border text-light-primary font-label text-label-lg cursor-pointer select-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent focus-visible:ring-offset-2',
          className
        )}
      >
        <FolderOpen className="w-[18px] h-[18px]" aria-hidden="true" />
        <span>Browse Local Files</span>
      </motion.button>
    </div>
  );
}
