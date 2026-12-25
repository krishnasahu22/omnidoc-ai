export type ToolId =
  | 'merge-pdf'
  | 'split-pdf'
  | 'remove-pages'
  | 'extract-pages'
  | 'organize-pdf'
  | 'scan-to-pdf'
  | 'compress-pdf'
  | 'repair-pdf'
  | 'ocr-pdf'
  | 'jpg-to-pdf'
  | 'office-to-pdf'
  | 'html-to-pdf'
  | 'pdf-to-jpg'
  | 'pdf-to-word'
  | 'pdf-to-ppt'
  | 'pdf-to-excel'
  | 'pdf-to-pdfa'
  | 'rotate-pdf'
  | 'add-page-numbers'
  | 'add-watermark'
  | 'crop-pdf'
  | 'edit-pdf'
  | 'pdf-forms'
  | 'unlock-pdf'
  | 'protect-pdf'
  | 'sign-pdf'
  | 'redact-pdf'
  | 'compare-pdf'
  | 'remove-watermark'
  | 'summarize-pdf'
  | 'translate-pdf'
  | 'pdf-to-markdown'
  | 'plagiarism-checker'
  | 'workflow';

export type CategoryFilter =
  | 'All'
  | 'Organize PDF'
  | 'Optimize PDF'
  | 'Convert to PDF'
  | 'Convert from PDF'
  | 'Edit PDF'
  | 'PDF Security'
  | 'PDF Intelligence';

export type TargetFormat = 'PDF' | 'DOCX' | 'PNG' | 'PPTX';
export type NavTabId = 'tools' | 'ai-studio' | 'office-suite' | 'workspace';

export interface SummaryPoint {
  text: string;
  citation: string;
}

export type IconTone = 'purple' | 'coral' | 'emerald' | 'blue' | 'amber' | 'rose';

export interface ToolDefinition {
  id: ToolId;
  name: string;
  endpoint: string;
  category: Exclude<CategoryFilter, 'All'>;
  accept: string;
  multipleFiles?: boolean;
  requiresSecondFile?: boolean;
  allowsOptionalSecondFile?: boolean;
  responseKind: 'file' | 'json-summary' | 'json-compare' | 'json-forms' | 'json-plagiarism';
  iconName:
    | 'layers'
    | 'scissors'
    | 'trash'
    | 'file-output'
    | 'arrow-up-down'
    | 'camera'
    | 'minimize'
    | 'wrench'
    | 'scan'
    | 'image-up'
    | 'file-spreadsheet'
    | 'code'
    | 'images'
    | 'file-text'
    | 'projector'
    | 'table'
    | 'archive'
    | 'rotate'
    | 'hash'
    | 'stamp'
    | 'crop'
    | 'pen'
    | 'clipboard'
    | 'unlock'
    | 'lock'
    | 'signature'
    | 'eraser'
    | 'diff'
    | 'wand'
    | 'sparkles'
    | 'languages'
    | 'markdown'
    | 'shield-alert'
    | 'workflow';
  iconTone: IconTone;
  badge?: 'AI' | 'New!';
  isWorkflowCard?: boolean;
  description: string;
  defaultTargetFormat: TargetFormat;
  resultHeading: string;
}

export const CATEGORY_FILTERS: CategoryFilter[] = [
  'All',
  'Organize PDF',
  'Optimize PDF',
  'Convert to PDF',
  'Convert from PDF',
  'Edit PDF',
  'PDF Security',
  'PDF Intelligence',
];

export const TARGET_FORMATS: TargetFormat[] = ['PDF', 'DOCX', 'PNG', 'PPTX'];

export const LANGUAGE_OPTIONS = [
  { value: 'es', label: 'Spanish (Español)' },
  { value: 'fr', label: 'French (Français)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'ja', label: 'Japanese (日本語)' },
  { value: 'de', label: 'German (Deutsch)' },
  { value: 'ar', label: 'Arabic (العربية)' },
  { value: 'zh-CN', label: 'Chinese Simplified (简体中文)' },
] as const;

export const TOOLS: ToolDefinition[] = [
  // 1. ORGANIZE PDF (6)
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    endpoint: '/api/merge-pdf',
    category: 'Organize PDF',
    accept: '.pdf',
    multipleFiles: true,
    responseKind: 'file',
    iconName: 'layers',
    iconTone: 'coral',
    description: 'Combine multiple PDFs in order into one clean unified document.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Merged PDF Ready',
  },
  {
    id: 'split-pdf',
    name: 'Split PDF',
    endpoint: '/api/split-pdf',
    category: 'Organize PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'scissors',
    iconTone: 'coral',
    description: 'Split a PDF by custom page ranges into an instant downloadable ZIP.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Split Archive Ready',
  },
  {
    id: 'remove-pages',
    name: 'Remove Pages',
    endpoint: '/api/remove-pages',
    category: 'Organize PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'trash',
    iconTone: 'coral',
    description: 'Delete comma-separated pages or ranges cleanly from any PDF.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Trimmed PDF Ready',
  },
  {
    id: 'extract-pages',
    name: 'Extract Pages',
    endpoint: '/api/extract-pages',
    category: 'Organize PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'file-output',
    iconTone: 'coral',
    description: 'Pull selected page numbers into a standalone, share-ready PDF.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Extracted PDF Ready',
  },
  {
    id: 'organize-pdf',
    name: 'Organize PDF',
    endpoint: '/api/organize-pdf',
    category: 'Organize PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'arrow-up-down',
    iconTone: 'coral',
    description: 'Reorder or duplicate pages using your exact custom page sequence.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Reordered PDF Ready',
  },
  {
    id: 'scan-to-pdf',
    name: 'Scan to PDF',
    endpoint: '/api/scan-to-pdf',
    category: 'Organize PDF',
    accept: '.png,.jpg,.jpeg,.webp',
    multipleFiles: true,
    responseKind: 'file',
    iconName: 'camera',
    iconTone: 'amber',
    description: 'Enhance camera scans with contrast filtering and export crisp PDFs.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Enhanced Scan PDF Ready',
  },

  // 2. OPTIMIZE PDF (3)
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    endpoint: '/api/compress-pdf',
    category: 'Optimize PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'minimize',
    iconTone: 'emerald',
    description: 'Downsample embedded images with a 10–95% quality slider for smaller files.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Compression Report',
  },
  {
    id: 'repair-pdf',
    name: 'Repair PDF',
    endpoint: '/api/repair-pdf',
    category: 'Optimize PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'wrench',
    iconTone: 'emerald',
    description: 'Rebuild broken xref tables and damaged PDF object structures cleanly.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Repaired PDF Ready',
  },
  {
    id: 'ocr-pdf',
    name: 'OCR PDF',
    endpoint: '/api/ocr-pdf',
    category: 'Optimize PDF',
    accept: '.pdf,.png,.jpg,.jpeg',
    responseKind: 'file',
    iconName: 'scan',
    iconTone: 'purple',
    description: 'Recognize scanned document text and embed a searchable text layer.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Searchable OCR PDF Ready',
  },

  // 3. CONVERT TO PDF (3)
  {
    id: 'jpg-to-pdf',
    name: 'JPG to PDF',
    endpoint: '/api/jpg-to-pdf',
    category: 'Convert to PDF',
    accept: '.jpg,.jpeg,.png,.webp',
    multipleFiles: true,
    responseKind: 'file',
    iconName: 'image-up',
    iconTone: 'amber',
    description: 'Convert JPG, PNG, and WebP images losslessly into paginated PDFs.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Converted Image PDF Ready',
  },
  {
    id: 'office-to-pdf',
    name: 'Office to PDF',
    endpoint: '/api/office-to-pdf',
    category: 'Convert to PDF',
    accept: '.docx,.pptx,.xlsx,.doc,.ppt,.xls',
    responseKind: 'file',
    iconName: 'file-spreadsheet',
    iconTone: 'blue',
    description: 'Convert Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) files to PDF.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Office Conversion Complete',
  },
  {
    id: 'html-to-pdf',
    name: 'HTML to PDF',
    endpoint: '/api/html-to-pdf',
    category: 'Convert to PDF',
    accept: '.html,.htm',
    responseKind: 'file',
    iconName: 'code',
    iconTone: 'blue',
    description: 'Render HTML files, raw markup, or live web URLs into clean PDFs.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'HTML Rendered to PDF',
  },

  // 4. CONVERT FROM PDF (5)
  {
    id: 'pdf-to-jpg',
    name: 'PDF to JPG',
    endpoint: '/api/pdf-to-jpg',
    category: 'Convert from PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'images',
    iconTone: 'amber',
    description: 'Render every PDF page as crisp JPG images bundled in a ZIP archive.',
    defaultTargetFormat: 'PNG',
    resultHeading: 'JPG Page Pack Ready',
  },
  {
    id: 'pdf-to-word',
    name: 'PDF to Word',
    endpoint: '/api/pdf-to-word',
    category: 'Convert from PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'file-text',
    iconTone: 'blue',
    description: 'Convert PDFs into editable .docx files preserving headings and tables.',
    defaultTargetFormat: 'DOCX',
    resultHeading: 'Editable DOCX Ready',
  },
  {
    id: 'pdf-to-ppt',
    name: 'PDF to PowerPoint',
    endpoint: '/api/pdf-to-ppt',
    category: 'Convert from PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'projector',
    iconTone: 'coral',
    description: 'Turn PDF pages into 16:9 PowerPoint (.pptx) slides with speaker notes.',
    defaultTargetFormat: 'PPTX',
    resultHeading: 'PowerPoint Deck Ready',
  },
  {
    id: 'pdf-to-excel',
    name: 'PDF to Excel',
    endpoint: '/api/pdf-to-excel',
    category: 'Convert from PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'table',
    iconTone: 'emerald',
    description: 'Extract PDF tables cleanly into multi-sheet .xlsx Excel workbooks.',
    defaultTargetFormat: 'DOCX',
    resultHeading: 'Excel Workbook Ready',
  },
  {
    id: 'pdf-to-pdfa',
    name: 'PDF to PDF/A',
    endpoint: '/api/pdf-to-pdfa',
    category: 'Convert from PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'archive',
    iconTone: 'emerald',
    description: 'Embed archival PDF/A-2b XMP conformance metadata for long-term storage.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Archival PDF/A Ready',
  },

  // 5. EDIT PDF (6)
  {
    id: 'rotate-pdf',
    name: 'Rotate PDF',
    endpoint: '/api/rotate-pdf',
    category: 'Edit PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'rotate',
    iconTone: 'blue',
    description: 'Rotate selected or all pages cleanly by 90°, 180°, or 270°.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Rotated PDF Ready',
  },
  {
    id: 'add-page-numbers',
    name: 'Add Page Numbers',
    endpoint: '/api/add-page-numbers',
    category: 'Edit PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'hash',
    iconTone: 'blue',
    description: 'Stamp crisp sequential page numbers at your chosen corner or margin.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Numbered PDF Ready',
  },
  {
    id: 'add-watermark',
    name: 'Add Watermark',
    endpoint: '/api/add-watermark',
    category: 'Edit PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'stamp',
    iconTone: 'blue',
    description: 'Overlay text or image watermarks with custom opacity and rotation angle.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Watermarked PDF Ready',
  },
  {
    id: 'crop-pdf',
    name: 'Crop PDF',
    endpoint: '/api/crop-pdf',
    category: 'Edit PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'crop',
    iconTone: 'blue',
    description: 'Trim top, right, bottom, and left page margins accurately in points.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Cropped PDF Ready',
  },
  {
    id: 'edit-pdf',
    name: 'Edit PDF',
    endpoint: '/api/edit-pdf',
    category: 'Edit PDF',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'pen',
    iconTone: 'blue',
    description: 'Insert custom text annotations at exact (x, y) coordinates on any page.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Edited PDF Ready',
  },
  {
    id: 'pdf-forms',
    name: 'PDF Forms',
    endpoint: '/api/pdf-forms',
    category: 'Edit PDF',
    accept: '.pdf',
    responseKind: 'json-forms',
    iconName: 'clipboard',
    iconTone: 'blue',
    description: 'Detect AcroForm input fields and programmatically populate values.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Form Inspection & Fill',
  },

  // 6. PDF SECURITY (6)
  {
    id: 'unlock-pdf',
    name: 'Unlock PDF',
    endpoint: '/api/unlock-pdf',
    category: 'PDF Security',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'unlock',
    iconTone: 'rose',
    description: 'Decrypt password-protected PDFs cleanly using your authorized password.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Unlocked PDF Ready',
  },
  {
    id: 'protect-pdf',
    name: 'Protect PDF',
    endpoint: '/api/protect-pdf',
    category: 'PDF Security',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'lock',
    iconTone: 'rose',
    description: 'Encrypt sensitive PDFs with AES-256 password protection.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'AES-256 Protected PDF Ready',
  },
  {
    id: 'sign-pdf',
    name: 'Sign PDF',
    endpoint: '/api/sign-pdf',
    category: 'PDF Security',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'signature',
    iconTone: 'rose',
    description: 'Draw or upload a transparent signature PNG and place it on any page.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Signed PDF Ready',
  },
  {
    id: 'redact-pdf',
    name: 'Redact PDF',
    endpoint: '/api/redact-pdf',
    category: 'PDF Security',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'eraser',
    iconTone: 'rose',
    description: 'Permanently scrub searched keywords and sensitive clauses from PDF text.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Redacted PDF Ready',
  },
  {
    id: 'compare-pdf',
    name: 'Compare PDF',
    endpoint: '/api/compare-pdf',
    category: 'PDF Security',
    accept: '.pdf',
    requiresSecondFile: true,
    responseKind: 'json-compare',
    iconName: 'diff',
    iconTone: 'rose',
    description: 'Compare two PDF revisions side by side and generate a structured diff report.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Revision Diff Report',
  },
  {
    id: 'remove-watermark',
    name: 'Watermark Remover',
    endpoint: '/api/remove-watermark',
    category: 'PDF Security',
    accept: '.pdf,.png,.jpg,.jpeg,.webp',
    responseKind: 'file',
    iconName: 'wand',
    iconTone: 'purple',
    badge: 'AI',
    description: 'Strip draft stamps and watermark text annotations while keeping clean copy.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Clean Restored PDF Ready',
  },

  // 7. PDF INTELLIGENCE (4)
  {
    id: 'summarize-pdf',
    name: 'Summarize PDF',
    endpoint: '/api/summarize-pdf',
    category: 'PDF Intelligence',
    accept: '.pdf,.docx,.xlsx,.pptx,.txt',
    responseKind: 'json-summary',
    iconName: 'sparkles',
    iconTone: 'purple',
    badge: 'AI',
    description: 'Extract text and generate cited executive summaries via Gemini AI.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Executive AI Summary',
  },
  {
    id: 'translate-pdf',
    name: 'Translate PDF',
    endpoint: '/api/translate-pdf',
    category: 'PDF Intelligence',
    accept: '.pdf,.png,.jpg,.jpeg,.webp,.docx,.pptx,.txt',
    responseKind: 'file',
    iconName: 'languages',
    iconTone: 'purple',
    badge: 'AI',
    description: 'Translate extracted PDF content into Spanish, French, Hindi, Japanese, and more.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Translated PDF Ready',
  },
  {
    id: 'pdf-to-markdown',
    name: 'PDF to Markdown',
    endpoint: '/api/pdf-to-markdown',
    category: 'PDF Intelligence',
    accept: '.pdf',
    responseKind: 'file',
    iconName: 'markdown',
    iconTone: 'purple',
    badge: 'New!',
    description: 'Convert structured PDFs and tables into clean LLM-ready .md Markdown.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Markdown Export Ready',
  },
  {
    id: 'plagiarism-checker',
    name: 'Plagiarism Checker',
    endpoint: '/api/plagiarism/analyze',
    category: 'PDF Intelligence',
    accept: '.pdf,.docx,.txt',
    responseKind: 'json-plagiarism',
    iconName: 'shield-alert',
    iconTone: 'purple',
    badge: 'AI',
    description:
      'Plagiarism & AI scanner with custom exclusion rules, sentence highlights, grammar fixes & PDF report.',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Plagiarism & Originality Analysis',
  },
  {
    id: 'workflow',
    name: 'Create a workflow',
    endpoint: '/api/workflow',
    category: 'PDF Intelligence',
    accept: '.pdf',
    multipleFiles: true,
    responseKind: 'file',
    iconName: 'workflow',
    iconTone: 'purple',
    isWorkflowCard: true,
    description: 'Chain tools together automatically (Merge → Compress → Summarize).',
    defaultTargetFormat: 'PDF',
    resultHeading: 'Workflow Pipeline Complete',
  },
];

export function getToolById(id: string | null | undefined): ToolDefinition {
  return TOOLS.find((t) => t.id === id) ?? TOOLS[0];
}

export interface QuickActionSuggestion {
  toolId: ToolId;
  label: string;
}

export interface FileRoutingResult {
  fileKind: 'pdf' | 'image' | 'office' | 'html' | 'other';
  defaultToolId: ToolId;
  suggestions: QuickActionSuggestion[];
}

export function detectFileRouting(files: File[]): FileRoutingResult {
  const first = files[0];
  const ext = first?.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'pdf') {
    const suggestions: QuickActionSuggestion[] = [
      { toolId: 'compress-pdf', label: 'Compress' },
      { toolId: 'summarize-pdf', label: 'Summarize' },
      { toolId: 'pdf-to-word', label: 'Convert to Word' },
      { toolId: 'sign-pdf', label: 'Sign' },
      { toolId: 'plagiarism-checker', label: 'Plagiarism Check' },
    ];
    if (files.length > 1) {
      suggestions.unshift({ toolId: 'merge-pdf', label: 'Merge PDFs' });
    }
    return {
      fileKind: 'pdf',
      defaultToolId: files.length > 1 ? 'merge-pdf' : 'summarize-pdf',
      suggestions,
    };
  }

  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    return {
      fileKind: 'image',
      defaultToolId: 'jpg-to-pdf',
      suggestions: [
        { toolId: 'jpg-to-pdf', label: 'Image to PDF' },
        { toolId: 'remove-watermark', label: 'Watermark Remover' },
        { toolId: 'translate-pdf', label: 'Translate' },
      ],
    };
  }

  if (['docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt'].includes(ext)) {
    return {
      fileKind: 'office',
      defaultToolId: 'office-to-pdf',
      suggestions: [
        { toolId: 'office-to-pdf', label: 'Convert to PDF' },
        { toolId: 'summarize-pdf', label: 'AI Summarizer' },
      ],
    };
  }

  if (['html', 'htm'].includes(ext)) {
    return {
      fileKind: 'html',
      defaultToolId: 'html-to-pdf',
      suggestions: [
        { toolId: 'html-to-pdf', label: 'Convert to PDF' },
        { toolId: 'summarize-pdf', label: 'AI Summarizer' },
      ],
    };
  }

  return {
    fileKind: 'other',
    defaultToolId: 'summarize-pdf',
    suggestions: [
      { toolId: 'summarize-pdf', label: 'Summarize' },
      { toolId: 'compress-pdf', label: 'Compress' },
      { toolId: 'office-to-pdf', label: 'Convert to PDF' },
    ],
  };
}

