'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Search } from 'lucide-react';
import { TOOLS } from '@/lib/tools';
import { useOmniDoc } from './OmniDocContext';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const {
    searchQuery,
    setSearchQuery,
    setActiveCategory,
    setWorkspaceView,
    openToolModal,
  } = useOmniDoc();

  const inputRef = useRef<HTMLInputElement>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
        setIsSearchFocused(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const quickMatches =
    searchQuery.trim().length > 0
      ? TOOLS.filter(
          (t) =>
            t.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
            t.description.toLowerCase().includes(searchQuery.trim().toLowerCase())
        ).slice(0, 6)
      : [];

  return (
    <header className="sticky top-3 sm:top-4 z-40 mx-auto max-w-6xl px-3 sm:px-6 lg:px-8 pt-2 sm:pt-gutter-md">
      <nav
        aria-label="Primary navigation"
        className="flex items-center justify-between gap-2 sm:gap-gutter-md rounded-full bg-light-surface-container-lowest/75 backdrop-blur-md border border-indigo-border px-3.5 sm:px-gutter-xl py-2 sm:py-gutter-sm shadow-sm"
      >
        {/* Left: Custom OD Monogram + OmniDoc AI Wordmark */}
        <Link
          href="/"
          onClick={() => {
            setActiveCategory('All');
            setWorkspaceView('tools');
            setSearchQuery('');
          }}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-accent rounded-full pr-gutter-sm"
        >
          <motion.span
            initial="rest"
            whileHover={shouldReduceMotion ? undefined : 'hover'}
            whileTap={shouldReduceMotion ? undefined : 'tap'}
            className="flex items-center gap-2.5"
          >
            <motion.img
              src="/logo-od.svg"
              alt="OmniDoc AI monogram"
              variants={{
                rest: {
                  scale: 1,
                  filter: 'drop-shadow(0 0px 0px rgba(99, 102, 241, 0))',
                },
                hover: {
                  scale: 1.06,
                  filter: 'drop-shadow(0 4px 12px rgba(99, 102, 241, 0.25))',
                },
                tap: {
                  scale: 0.96,
                },
              }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className="h-9 w-auto mix-blend-multiply select-none"
            />
            <span className="flex items-baseline gap-1">
              <span className="font-headline font-bold text-[19px] tracking-tight text-light-on-surface">
                OmniDoc
              </span>
              <em className="font-display italic font-normal text-[23px] leading-none text-light-primary">
                AI
              </em>
            </span>
          </motion.span>
        </Link>

        {/* Right: Cmd+K Search Pill */}
        <div className="relative">
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                if (quickMatches[0]) {
                  setIsSearchFocused(false);
                  if (pathname === '/') {
                    openToolModal(quickMatches[0].id);
                  } else {
                    router.push(`/workspace?tool=${quickMatches[0].id}`);
                  }
                } else {
                  inputRef.current?.focus();
                }
              }}
              className="flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest/85 backdrop-blur-md border border-indigo-border focus-within:border-indigo-accent focus-within:ring-2 focus-within:ring-indigo-accent/20 transition-colors duration-state-change"
            >
              <Search
                className="w-4 h-4 text-light-on-surface-variant shrink-0"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="cmdk-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 160)}
                aria-label="Cmd+K Search"
                placeholder="Cmd+K Search"
                className="w-20 sm:w-40 bg-transparent border-0 p-0 font-body text-base sm:text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0"
              />
              <motion.button
                type="submit"
                aria-label="Trigger Cmd+K Search"
                onClick={() => inputRef.current?.focus()}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container-low border border-indigo-border text-light-on-surface-variant hover:text-light-primary hover:border-indigo-accent transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-mono text-label-sm">⌘K</span>
              </motion.button>
            </form>

            <AnimatePresence>
              {isSearchFocused && quickMatches.length > 0 && pathname !== '/' && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="absolute right-0 mt-2 w-72 rounded-lg bg-light-surface-container-lowest/95 backdrop-blur-md border border-indigo-border shadow-lg p-1.5 z-50"
                >
                  {quickMatches.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setIsSearchFocused(false);
                        router.push(`/workspace?tool=${tool.id}`);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-left hover:bg-light-surface-container-low transition-colors"
                    >
                      <span className="font-body text-body-md text-light-on-surface">
                        {tool.name}
                      </span>
                      <span className="font-mono text-label-sm text-light-primary">
                        {tool.defaultTargetFormat}
                      </span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
      </nav>
    </header>
  );
}
