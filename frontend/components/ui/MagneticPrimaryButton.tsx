'use client';

import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface MagneticPrimaryButtonProps {
  children: React.ReactNode;
  icon?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'data-testid'?: string;
  'data-api-endpoint'?: string;
}

const MAGNETIC_SPRING = { stiffness: 320, damping: 22, mass: 0.45 };
const TAP_SPRING = { type: 'spring' as const, stiffness: 520, damping: 28, mass: 0.6 };

export function MagneticPrimaryButton({
  children,
  icon,
  onClick,
  type = 'button',
  disabled = false,
  className,
  id,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
  'data-api-endpoint': dataApiEndpoint,
}: MagneticPrimaryButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [hoverSweepCount, setHoverSweepCount] = useState(0);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, MAGNETIC_SPRING);
  const springY = useSpring(rawY, MAGNETIC_SPRING);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || shouldReduceMotion || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);

    const clampedX = Math.max(-10, Math.min(10, dx * 0.14));
    const clampedY = Math.max(-7, Math.min(7, dy * 0.25));
    rawX.set(clampedX);
    rawY.set(clampedY);
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const handleHoverStart = () => {
    if (disabled || shouldReduceMotion) return;
    setHoverSweepCount((count) => count + 1);
  };

  return (
    <motion.button
      ref={buttonRef}
      id={id}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      data-testid={dataTestId}
      data-api-endpoint={dataApiEndpoint}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onHoverStart={handleHoverStart}
      style={{
        x: shouldReduceMotion ? 0 : springX,
        y: shouldReduceMotion ? 0 : springY,
      }}
      initial={{
        boxShadow: '0 2px 10px rgba(53, 37, 205, 0.16)',
      }}
      whileHover={
        disabled
          ? undefined
          : {
              boxShadow: '0 8px 25px rgba(99, 102, 241, 0.35)',
              transition: { duration: 0.22, ease: 'easeOut' },
            }
      }
      whileTap={
        disabled
          ? undefined
          : {
              scale: 0.96,
              transition: TAP_SPRING,
            }
      }
      className={cn(
        'relative overflow-hidden inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-full',
        'bg-indigo-600 bg-gradient-to-r from-[#3525CD] to-[#4F46E5] text-white',
        'font-label text-label-lg cursor-pointer select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent focus-visible:ring-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
    >
      {/* Periodic 3-second diagonal white translucent shimmer sweep */}
      {!shouldReduceMotion && !disabled && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-y-3 -left-1/2 w-1/2 -skew-x-12"
          style={{
            background:
              'linear-gradient(110deg, transparent 15%, rgba(255, 255, 255, 0.36) 50%, transparent 85%)',
          }}
          initial={{ x: '-120%' }}
          animate={{ x: '420%' }}
          transition={{
            duration: 0.9,
            ease: [0.22, 1, 0.36, 1],
            repeat: Infinity,
            repeatDelay: 2.1,
          }}
        />
      )}

      {/* Immediate hover-triggered shimmer sweep */}
      {!shouldReduceMotion && !disabled && hoverSweepCount > 0 && (
        <motion.span
          key={`hover-sweep-${hoverSweepCount}`}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-y-3 -left-1/2 w-1/2 -skew-x-12"
          style={{
            background:
              'linear-gradient(110deg, transparent 15%, rgba(255, 255, 255, 0.48) 50%, transparent 85%)',
          }}
          initial={{ x: '-120%', opacity: 0.95 }}
          animate={{ x: '420%', opacity: 0.95 }}
          transition={{
            duration: 0.72,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      )}

      <span className="relative z-10 inline-flex items-center justify-center gap-gutter-sm text-white">
        {icon && <span className="inline-flex items-center shrink-0 text-white">{icon}</span>}
        <span className="text-white">{children}</span>
      </span>
    </motion.button>
  );
}
