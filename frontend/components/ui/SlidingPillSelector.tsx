'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface PillOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SlidingPillSelectorProps<T extends string> {
  options: PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  fullWidthGrid?: boolean;
  className?: string;
  buttonClassName?: string;
  pillClassName?: string;
}

const PILL_SPRING = { type: 'spring' as const, stiffness: 450, damping: 34, mass: 0.8 };

export function SlidingPillSelector<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  fullWidthGrid = false,
  className,
  buttonClassName,
  pillClassName,
}: SlidingPillSelectorProps<T>) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        fullWidthGrid ? 'grid w-full' : 'inline-flex items-center',
        'p-1 rounded-full bg-light-surface-container-lowest/80 backdrop-blur-md border border-indigo-border shadow-sm',
        className
      )}
    >
      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <motion.button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.id)}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            className={cn(
              'relative inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-1.5 rounded-full',
              'font-label text-label-sm transition-colors duration-150 cursor-pointer select-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent',
              isActive
                ? 'text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-primary',
              buttonClassName
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={shouldReduceMotion ? { duration: 0 } : PILL_SPRING}
                className={cn(
                  'absolute inset-0 rounded-full bg-gradient-to-r from-light-primary to-light-primary-container shadow-sm',
                  pillClassName
                )}
              />
            )}
            <span className="relative z-10 inline-flex items-center justify-center gap-gutter-xs">
              {opt.icon && (
                <span
                  className={cn(
                    'inline-flex items-center transition-colors duration-150',
                    isActive ? 'text-white' : ''
                  )}
                >
                  {opt.icon}
                </span>
              )}
              <span>{opt.label}</span>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
