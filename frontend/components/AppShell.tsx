'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import { OmniDocProvider } from './OmniDocContext';
import { AmbientBackground } from './AmbientBackground';
import { Navbar } from './Navbar';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <OmniDocProvider>
        <div className="relative min-h-screen w-full overflow-x-hidden">
          <AmbientBackground />
          <Navbar />
          {children}
        </div>
      </OmniDocProvider>
    </MotionConfig>
  );
}
