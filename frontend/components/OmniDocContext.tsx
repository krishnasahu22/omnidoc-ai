'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type CategoryFilter,
  type NavTabId,
  type TargetFormat,
  type ToolId,
  TOOLS,
} from '@/lib/tools';
import { type ProcessDocumentResult } from '@/lib/api';

export type WorkspaceViewMode = 'tools' | 'plagiarism';

export const RECENT_TOOLS_STORAGE_KEY = 'omnidoc_recent_tools';
const MAX_RECENT_TOOLS = 6;

export interface RecentToolEntry {
  id: ToolId;
  timestamp: number;
}

interface OmniDocContextValue {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeCategory: CategoryFilter;
  setActiveCategory: (category: CategoryFilter) => void;
  workspaceView: WorkspaceViewMode;
  setWorkspaceView: (view: WorkspaceViewMode) => void;
  activeNavTab: NavTabId;
  setActiveNavTab: (tab: NavTabId) => void;
  activeToolId: ToolId;
  setActiveToolId: (id: ToolId) => void;
  isWorkspaceModalOpen: boolean;
  openToolModal: (toolId: ToolId) => void;
  closeToolModal: () => void;
  recentTools: RecentToolEntry[];
  clearRecentTools: () => void;
  uploadedFiles: File[];
  setUploadedFiles: React.Dispatch<React.SetStateAction<File[]>>;
  secondFile: File | null;
  setSecondFile: (file: File | null) => void;
  extraFile: File | null;
  setExtraFile: (file: File | null) => void;
  targetFormat: TargetFormat;
  setTargetFormat: (fmt: TargetFormat) => void;
  latestResult: ProcessDocumentResult | null;
  setLatestResult: (result: ProcessDocumentResult | null) => void;
}

const OmniDocContext = createContext<OmniDocContextValue | null>(null);

const VALID_TOOL_IDS = new Set<string>(TOOLS.map((t) => t.id));

export function OmniDocProvider({ children }: { children: React.ReactNode }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [workspaceView, setWorkspaceView] = useState<WorkspaceViewMode>('tools');
  const [activeNavTab, setActiveNavTab] = useState<NavTabId>('tools');
  const [activeToolId, setActiveToolId] = useState<ToolId>('summarize-pdf');
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);
  const [recentTools, setRecentTools] = useState<RecentToolEntry[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [secondFile, setSecondFile] = useState<File | null>(null);
  const [extraFile, setExtraFile] = useState<File | null>(null);
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('PDF');
  const [latestResult, setLatestResult] = useState<ProcessDocumentResult | null>(null);

  // Hydrate recent tools safely on the client to avoid SSR mismatches
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_TOOLS_STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;

      const seen = new Set<string>();
      const valid: RecentToolEntry[] = [];
      for (const item of parsed) {
        if (
          item &&
          typeof item === 'object' &&
          'id' in item &&
          typeof (item as { id: unknown }).id === 'string'
        ) {
          const id = (item as { id: string }).id;
          if (VALID_TOOL_IDS.has(id) && !seen.has(id)) {
            seen.add(id);
            const rawTs = (item as { timestamp?: unknown }).timestamp;
            valid.push({
              id: id as ToolId,
              timestamp: typeof rawTs === 'number' && Number.isFinite(rawTs) ? rawTs : Date.now(),
            });
          }
        }
        if (valid.length >= MAX_RECENT_TOOLS) break;
      }
      setRecentTools(valid);
    } catch {
      // Ignore storage access or JSON parsing errors
    }
  }, []);

  const recordRecentTool = useCallback((toolId: ToolId) => {
    if (!VALID_TOOL_IDS.has(toolId)) return;
    setRecentTools((prev) => {
      const next: RecentToolEntry[] = [
        { id: toolId, timestamp: Date.now() },
        ...prev.filter((entry) => entry.id !== toolId),
      ].slice(0, MAX_RECENT_TOOLS);
      try {
        window.localStorage.setItem(RECENT_TOOLS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota or privacy mode errors
      }
      return next;
    });
  }, []);

  const clearRecentTools = useCallback(() => {
    setRecentTools([]);
    try {
      window.localStorage.removeItem(RECENT_TOOLS_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const openToolModal = (toolId: ToolId) => {
    const tool = TOOLS.find((t) => t.id === toolId);
    setActiveToolId(toolId);
    if (tool) {
      setTargetFormat(tool.defaultTargetFormat);
    }
    recordRecentTool(toolId);
    setIsWorkspaceModalOpen(true);
  };

  const closeToolModal = () => {
    setIsWorkspaceModalOpen(false);
  };

  return (
    <OmniDocContext.Provider
      value={{
        searchQuery,
        setSearchQuery,
        activeCategory,
        setActiveCategory,
        workspaceView,
        setWorkspaceView,
        activeNavTab,
        setActiveNavTab,
        activeToolId,
        setActiveToolId,
        isWorkspaceModalOpen,
        openToolModal,
        closeToolModal,
        recentTools,
        clearRecentTools,
        uploadedFiles,
        setUploadedFiles,
        secondFile,
        setSecondFile,
        extraFile,
        setExtraFile,
        targetFormat,
        setTargetFormat,
        latestResult,
        setLatestResult,
      }}
    >
      {children}
    </OmniDocContext.Provider>
  );
}

export function useOmniDoc() {
  const ctx = useContext(OmniDocContext);
  if (!ctx) {
    throw new Error('useOmniDoc must be used inside OmniDocProvider');
  }
  return ctx;
}
