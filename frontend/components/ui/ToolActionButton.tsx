'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface ToolActionButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'tinted';
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  'data-testid'?: string;
  'data-api-endpoint'?: string;
}

const arrowGroupVariants = {
  rest: { x: 0 },
  hover: {
    x: 4,
    transition: { type: 'spring' as const, stiffness: 420, damping: 24 },
  },
};

const shaftVariants = {
  rest: { x1: 5, strokeWidth: 1.75 },
  hover: {
    x1: 2.5,
    strokeWidth: 2,
    transition: { duration: 0.2, ease: 'easeOut' as const },
  },
};

const headVariants = {
  rest: { scale: 1 },
  hover: {
    scale: 1.06,
    transition: { duration: 0.2, ease: 'easeOut' as const },
  },
};

export function ToolActionButton({
  children,
  variant = 'primary',
  onClick,
  className,
  'data-testid': dataTestId,
  'data-api-endpoint': dataApiEndpoint,
}: ToolActionButtonProps) {
  const shouldReduceMotion = useReducedMotion();

  const buttonVariants =
    variant === 'primary'
      ? {
          rest: {
            backgroundColor: '#3525CD',
            borderColor: '#3525CD',
            color: '#FFFFFF',
            boxShadow: '0 2px 8px rgba(53, 37, 205, 0.14)',
          },
          hover: {
            backgroundColor: '#6D28D9',
            borderColor: '#712AE2',
            color: '#FFFFFF',
            boxShadow: '0 6px 18px rgba(113, 42, 226, 0.28)',
            transition: { duration: 0.2, ease: 'easeOut' as const },
          },
          tap: {
            scale: 0.97,
            transition: { type: 'spring' as const, stiffness: 520, damping: 28 },
          },
        }
      : {
          rest: {
            backgroundColor: '#F2EEFF',
            borderColor: '#C7D2FE',
            color: '#3525CD',
            boxShadow: '0 1px 4px rgba(53, 37, 205, 0.06)',
          },
          hover: {
            backgroundColor: '#6D28D9',
            borderColor: '#712AE2',
            color: '#FFFFFF',
            boxShadow: '0 6px 18px rgba(113, 42, 226, 0.24)',
            transition: { duration: 0.2, ease: 'easeOut' as const },
          },
          tap: {
            scale: 0.97,
            transition: { type: 'spring' as const, stiffness: 520, damping: 28 },
          },
        };

  return (
    <motion.button
      type="button"
      data-testid={dataTestId}
      data-api-endpoint={dataApiEndpoint}
      onClick={onClick}
      variants={buttonVariants}
      initial="rest"
      whileHover={shouldReduceMotion ? undefined : 'hover'}
      whileTap={shouldReduceMotion ? undefined : 'tap'}
      className={cn(
        'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border',
        'font-label text-label-lg cursor-pointer select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent focus-visible:ring-offset-1',
        className
      )}
    >
      <span>{children}</span>
      <motion.span
        aria-hidden="true"
        variants={shouldReduceMotion ? undefined : arrowGroupVariants}
        className="inline-flex items-center justify-center"
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="overflow-visible"
        >
          <motion.line
            x1="5"
            y1="10"
            x2="15"
            y2="10"
            stroke="currentColor"
            strokeLinecap="round"
            variants={shouldReduceMotion ? undefined : shaftVariants}
          />
          <motion.polyline
            points="10.5 5.5 15.5 10 10.5 14.5"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ transformOrigin: '13px 10px' }}
            variants={shouldReduceMotion ? undefined : headVariants}
          />
        </svg>
      </motion.span>
    </motion.button>
  );
}
