import { type SummaryPoint, type ToolDefinition } from './tools';

export const FASTAPI_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://127.0.0.1:8000';

export interface ToolFormInputs {
  ranges: string;
  pages: string;
  order: string;
  contrast: number;
  quality: number;
  ocrLang: string;
  htmlInput: string;
  urlInput: string;
  dpi: number;
  angle: number;
  position: string;
  fontSize: number;
  startNumber: number;
  watermarkText: string;
  opacity: number;
  watermarkAngle: number;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  editText: string;
  pageNumber: number;
  coordX: number;
  coordY: number;
  color: string;
  fieldsJson: string;
  password: string;
  signatureDataUrl: string;
  sigWidth: number;
  keywords: string;
  maxBullets: number;
  targetLanguage: string;
  workflowSteps: string[];
}

export interface DetectedFormField {
  name: string;
  value: string;
  type: string;
}

export interface ProcessDocumentRequest {
  tool: ToolDefinition;
  files: File[];
  secondFile: File | null;
  extraFile: File | null;
  inputs: ToolFormInputs;
}

export type ScanMode = 'normal' | 'deep' | 'academic';

export interface PlagiarismAnalyzeParams {
  text?: string;
  primaryFile?: File | null;
  compareFile?: File | null;
  targetUrl?: string;
  excludeQuotes: boolean;
  excludeBibliography: boolean;
  aiDetection: boolean;
  fingerprint: boolean;
  scanMode: ScanMode;
  excludeUrls?: string[];
  baseUrl?: string;
}

export interface GrammarIssue {
  original: string;
  suggestion: string;
  type: 'Spelling' | 'Grammar' | 'Punctuation' | 'Formatting' | 'Style' | string;
  explanation: string;
}

export interface GrammarCheckResult {
  original_text: string;
  corrected_text: string;
  issue_count: number;
  issues: GrammarIssue[];
  model_used?: string;
}

export interface PlagiarismMatchItem {
  primary_sentence: string;
  matched_sentence: string;
  similarity: number;
  type: 'Exact' | 'Similar' | string;
}

export interface PlagiarismAnalysisResult {
  primary_file: string;
  compare_file: string;
  overall_similarity: number;
  cosine_similarity: number;
  sentence_match_percentage: number;
  total_sentences: number;
  matched_sentences_count: number;
  word_count: number;
  matches: PlagiarismMatchItem[];
  checked_at: string;
  scan_mode?: ScanMode;
  exclude_quotes?: boolean;
  exclude_bibliography?: boolean;
  fingerprint?: boolean;
  fingerprint_matches?: string[];
  excluded_urls?: string[];
  rule_stats?: {
    excluded_quotes_count: number;
    bibliography_excluded: boolean;
    excluded_url_refs_count: number;
  };
  ai_detection?: AcademicDetectAiResult | null;
  scanned_text?: string;
}

export interface AcademicExtractTextResult {
  filename: string;
  text: string;
  word_count: number;
}

export type CitationStyle = 'APA' | 'MLA' | 'IEEE';

export interface AcademicCitationItem {
  formatted: string;
  authors: string;
  year: string;
  title: string;
  source: string;
  relevance: string;
}

export interface AcademicCitationResult {
  style: CitationStyle;
  citations: AcademicCitationItem[];
  keywords: string[];
  model_used?: string;
}

export interface AcademicHumanizeResult {
  original_word_count: number;
  humanized_word_count: number;
  humanized_text: string;
  model_used?: string;
}

export interface AcademicDetectAiResult {
  ai_probability: number;
  human_probability: number;
  verdict: string;
  burstiness_std_dev: number;
  ai_transition_markers?: number;
  lexical_diversity?: number;
  explanation: string;
  sentence_count?: number;
  avg_sentence_length?: number;
  model_used?: string;
}

export interface SentenceHighlightItem {
  id: number;
  original: string;
  ai_score: number;
  level: 'high' | 'medium' | 'low';
  flagged_phrases: string[];
  reason: string;
  humanized: string;
  replaced?: boolean;
  previous_original?: string;
}

export interface DetectAiSentencesResult {
  sentences: SentenceHighlightItem[];
  overall_ai_score: number;
  overall_human_score: number;
  burstiness_std_dev: number;
  ai_transition_markers: number;
  lexical_diversity: number;
  verdict: string;
  flagged_count: number;
  model_used?: string;
}

export interface HumanizeDocumentResult {
  humanized_text: string;
  before_ai_score: number;
  after_ai_score: number;
  after_human_score: number;
  before_burstiness: number;
  after_burstiness: number;
  after_ai_transition_markers: number;
  after_lexical_diversity: number;
  after_verdict: string;
  replaced_count: number;
  original_word_count: number;
  humanized_word_count: number;
  sentences: SentenceHighlightItem[];
  model_used?: string;
}

export interface ProcessDocumentResult {
  endpoint: string;
  outputFilename: string;
  originalBytes: number;
  optimizedBytes: number;
  reductionPercent: number;
  pageCount?: number;
  redactedCount?: number;
  modelUsed?: string;
  summaryPoints: SummaryPoint[];
  rawTextPreview?: string;
  detectedFields?: DetectedFormField[];
  plagiarism?: PlagiarismAnalysisResult;
  grammar?: GrammarCheckResult;
  blob?: Blob;
  autoDownloaded?: boolean;
}

function parseFilenameFromDisposition(headerValue: string | null, fallback: string): string {
  if (!headerValue) return fallback;
  const utfMatch = /filename\*=UTF-8''([^;]+)/i.exec(headerValue);
  if (utfMatch?.[1]) return decodeURIComponent(utfMatch[1]);
  const plainMatch = /filename="?([^";]+)"?/i.exec(headerValue);
  if (plainMatch?.[1]) return plainMatch[1];
  return fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function formatFastApiError(errJson: unknown, fallback: string): string {
  if (errJson && typeof errJson === 'object' && 'detail' in errJson) {
    const detail = (errJson as { detail: unknown }).detail;
    if (Array.isArray(detail)) {
      const msgs = detail
        .map((d) => {
          if (d && typeof d === 'object' && 'msg' in d) {
            const loc =
              'loc' in d && Array.isArray((d as { loc: unknown }).loc)
                ? (d as { loc: unknown[] }).loc.slice(-1)[0]
                : null;
            const msg = String((d as { msg: unknown }).msg);
            return loc ? `${String(loc)}: ${msg}` : msg;
          }
          return typeof d === 'string' ? d : JSON.stringify(d);
        })
        .filter(Boolean);
      if (msgs.length > 0) return msgs.join(', ');
    }
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (detail !== undefined && detail !== null) {
      return JSON.stringify(detail);
    }
  }
  return fallback;
}

export async function inspectPdfForms(file: File): Promise<{
  fields: DetectedFormField[];
  message: string;
}> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('inspect_only', 'true');
  const res = await fetch(`${FASTAPI_BASE_URL}/api/pdf-forms`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatFastApiError(err, `Form inspection failed (${res.status})`));
  }
  const data = await res.json();
  return {
    fields: Array.isArray(data.fields) ? data.fields : [],
    message: data.message || '',
  };
}

export async function downloadPlagiarismPdfReport(
  analysis: PlagiarismAnalysisResult
): Promise<string> {
  const reportPayload = {
    primary_file: analysis.primary_file,
    compare_file: analysis.compare_file,
    overall_similarity: analysis.overall_similarity,
    cosine_similarity: analysis.cosine_similarity,
    sentence_match_percentage: analysis.sentence_match_percentage,
    total_sentences: analysis.total_sentences,
    matched_sentences_count: analysis.matched_sentences_count,
    word_count: analysis.word_count,
    matches: analysis.matches,
    checked_at: analysis.checked_at,
  };
  const response = await fetch(`${FASTAPI_BASE_URL}/api/plagiarism/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reportPayload),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(
      formatFastApiError(err, `Report generation failed (${response.status})`)
    );
  }
  const blob = await response.blob();
  const base = analysis.primary_file.replace(/\.[^.]+$/, '') || 'document';
  const filename = parseFilenameFromDisposition(
    response.headers.get('content-disposition'),
    `${base}_plagiarism_report.pdf`
  );
  triggerBlobDownload(blob, filename);
  return filename;
}

async function postAcademicJson<T>(
  path: string,
  payload: unknown,
  fallbackError: string,
  baseUrl: string = FASTAPI_BASE_URL
): Promise<T> {
  const endpoint = `${baseUrl}${path}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const rawText = await res.text().catch(() => '');
    let err: unknown = {};
    try {
      err = rawText ? JSON.parse(rawText) : {};
    } catch {
      err = { detail: rawText };
    }
    console.error('[OmniDoc API Error]', { endpoint, status: res.status, err, rawText });
    throw new Error(formatFastApiError(err, `${fallbackError} (${res.status})`));
  }
  return (await res.json()) as T;
}

export async function comparePlagiarismPair(
  primaryFile: File,
  compareFile: File
): Promise<PlagiarismAnalysisResult> {
  const formData = new FormData();
  formData.append('primary_file', primaryFile);
  formData.append('compare_file', compareFile);

  const res = await fetch(`${FASTAPI_BASE_URL}/api/plagiarism/compare`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      formatFastApiError(err, `Plagiarism comparison failed (${res.status})`)
    );
  }
  return (await res.json()) as PlagiarismAnalysisResult;
}

export async function extractAcademicText(
  file: File
): Promise<AcademicExtractTextResult> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${FASTAPI_BASE_URL}/api/academic/extract-text`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      formatFastApiError(err, `Text extraction failed (${res.status})`)
    );
  }
  return (await res.json()) as AcademicExtractTextResult;
}

export async function generateAcademicCitations(
  text: string,
  style: CitationStyle
): Promise<AcademicCitationResult> {
  return postAcademicJson<AcademicCitationResult>(
    '/api/academic/citation',
    { text, style },
    'Citation generation failed'
  );
}

export async function humanizeAcademicText(
  text: string,
  baseUrl: string = FASTAPI_BASE_URL
): Promise<AcademicHumanizeResult> {
  return postAcademicJson<AcademicHumanizeResult>(
    '/api/academic/humanize',
    { text },
    'AI humanization failed',
    baseUrl
  );
}

export async function detectAiSentences(
  text: string,
  baseUrl: string = FASTAPI_BASE_URL
): Promise<DetectAiSentencesResult> {
  return postAcademicJson<DetectAiSentencesResult>(
    '/api/academic/detect-ai-sentences',
    { text },
    'Sentence AI scan failed',
    baseUrl
  );
}

export async function humanizeDocumentSentences(
  payload: { text?: string; sentences?: SentenceHighlightItem[] },
  baseUrl: string = FASTAPI_BASE_URL
): Promise<HumanizeDocumentResult> {
  return postAcademicJson<HumanizeDocumentResult>(
    '/api/academic/humanize-document',
    payload,
    'Bulk document humanization failed',
    baseUrl
  );
}

export async function detectAcademicAi(
  text: string
): Promise<AcademicDetectAiResult> {
  return postAcademicJson<AcademicDetectAiResult>(
    '/api/academic/detect-ai',
    { text },
    'AI detection failed'
  );
}

export async function analyzePlagiarismAdvanced(
  params: PlagiarismAnalyzeParams
): Promise<PlagiarismAnalysisResult> {
  const apiBase = (params.baseUrl || FASTAPI_BASE_URL).replace(/\/$/, '');
  const hasFiles = Boolean(params.primaryFile || params.compareFile);

  if (!hasFiles) {
    const jsonPayload: Record<string, unknown> = {
      text: params.text ?? '',
      exclude_quotes: params.excludeQuotes,
      exclude_bibliography: params.excludeBibliography,
      ai_detection: params.aiDetection,
      fingerprint: params.fingerprint,
      scan_mode: params.scanMode,
    };
    if (params.targetUrl) {
      jsonPayload.target_url = params.targetUrl;
    }
    if (params.excludeUrls && params.excludeUrls.length > 0) {
      jsonPayload.exclude_urls = params.excludeUrls;
    }
    return postAcademicJson<PlagiarismAnalysisResult>(
      '/api/plagiarism/analyze',
      jsonPayload,
      'Plagiarism scan failed',
      apiBase
    );
  }

  const formData = new FormData();
  if (params.text) formData.append('text', params.text);
  if (params.primaryFile) formData.append('primary_file', params.primaryFile);
  if (params.compareFile) formData.append('compare_file', params.compareFile);
  if (params.targetUrl) formData.append('target_url', params.targetUrl);
  formData.append('exclude_quotes', String(params.excludeQuotes));
  formData.append('exclude_bibliography', String(params.excludeBibliography));
  formData.append('ai_detection', String(params.aiDetection));
  formData.append('fingerprint', String(params.fingerprint));
  formData.append('scan_mode', params.scanMode);
  if (params.excludeUrls && params.excludeUrls.length > 0) {
    formData.append('exclude_urls', JSON.stringify(params.excludeUrls));
  }

  const endpoint = `${apiBase}/api/plagiarism/analyze`;
  const res = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const rawText = await res.text().catch(() => '');
    let err: unknown = {};
    try {
      err = rawText ? JSON.parse(rawText) : {};
    } catch {
      err = { detail: rawText };
    }
    console.error('[OmniDoc API Error]', { endpoint, status: res.status, err, rawText });
    throw new Error(formatFastApiError(err, `Plagiarism scan failed (${res.status})`));
  }
  return (await res.json()) as PlagiarismAnalysisResult;
}

export async function checkGrammarText(
  text: string,
  baseUrl: string = FASTAPI_BASE_URL
): Promise<GrammarCheckResult> {
  return postAcademicJson<GrammarCheckResult>(
    '/api/plagiarism/grammar',
    { text },
    'Grammar check failed',
    baseUrl
  );
}

export async function executeToolRequest(
  req: ProcessDocumentRequest
): Promise<ProcessDocumentResult> {
  const { tool, files, secondFile, extraFile, inputs } = req;
  const endpointUrl = `${FASTAPI_BASE_URL}${tool.endpoint}`;
  const formData = new FormData();

  const primaryFile = files[0] ?? null;

  // Attach file(s) matching each router's exact parameter names
  if (tool.id === 'plagiarism-checker') {
    if (!primaryFile || !secondFile) {
      throw new Error(
        'Please upload both a primary document and a comparison document.'
      );
    }
    formData.append('primary_file', primaryFile);
    formData.append('compare_file', secondFile);
  } else if (tool.requiresSecondFile) {
    if (!primaryFile || !secondFile) {
      throw new Error('Please upload both PDF files to compare.');
    }
    formData.append('file1', primaryFile);
    formData.append('file2', secondFile);
  } else if (tool.allowsOptionalSecondFile) {
    if (!primaryFile) {
      throw new Error('Please select or drop a primary document first.');
    }
    formData.append('file1', primaryFile);
    if (secondFile) {
      formData.append('file2', secondFile);
    }
  } else if (tool.multipleFiles) {
    if (files.length === 0) {
      throw new Error('Please upload at least one file.');
    }
    files.forEach((f) => formData.append('files', f));
  } else if (tool.id === 'html-to-pdf') {
    if (primaryFile) {
      formData.append('file', primaryFile);
    }
    formData.append('html', inputs.htmlInput);
    formData.append('url', inputs.urlInput);
  } else {
    if (!primaryFile) {
      throw new Error('Please select or drop a file first.');
    }
    formData.append('file', primaryFile);
  }

  // Tool-specific form parameters
  switch (tool.id) {
    case 'split-pdf':
      formData.append('ranges', inputs.ranges || 'all');
      break;
    case 'remove-pages':
    case 'extract-pages':
      formData.append('pages', inputs.pages || '1');
      break;
    case 'organize-pdf':
      formData.append('order', inputs.order || '');
      break;
    case 'scan-to-pdf':
      formData.append('contrast', String(inputs.contrast));
      break;
    case 'compress-pdf':
      formData.append('quality', String(inputs.quality));
      break;
    case 'ocr-pdf':
      formData.append('lang', inputs.ocrLang || 'eng');
      break;
    case 'pdf-to-jpg':
      formData.append('dpi', String(inputs.dpi));
      break;
    case 'rotate-pdf':
      formData.append('angle', String(inputs.angle));
      formData.append('pages', inputs.pages || 'all');
      break;
    case 'add-page-numbers':
      formData.append('position', inputs.position);
      formData.append('font_size', String(inputs.fontSize));
      formData.append('start_number', String(inputs.startNumber));
      break;
    case 'add-watermark':
      formData.append('text', inputs.watermarkText || 'CONFIDENTIAL');
      formData.append('opacity', String(inputs.opacity));
      formData.append('angle', String(inputs.watermarkAngle));
      formData.append('font_size', String(inputs.fontSize));
      if (extraFile) formData.append('image', extraFile);
      break;
    case 'crop-pdf':
      formData.append('top', String(inputs.cropTop));
      formData.append('right', String(inputs.cropRight));
      formData.append('bottom', String(inputs.cropBottom));
      formData.append('left', String(inputs.cropLeft));
      break;
    case 'edit-pdf':
      formData.append('text', inputs.editText || 'Reviewed by OmniDoc AI');
      formData.append('page_number', String(inputs.pageNumber));
      formData.append('x', String(inputs.coordX));
      formData.append('y', String(inputs.coordY));
      formData.append('font_size', String(inputs.fontSize));
      formData.append('color', inputs.color);
      break;
    case 'pdf-forms':
      formData.append('fields_json', inputs.fieldsJson);
      formData.append('inspect_only', inputs.fieldsJson.trim() ? 'false' : 'true');
      break;
    case 'unlock-pdf':
    case 'protect-pdf':
      formData.append('password', inputs.password);
      break;
    case 'sign-pdf':
      if (extraFile) formData.append('signature', extraFile);
      formData.append('signature_data_url', inputs.signatureDataUrl);
      formData.append('page_number', String(inputs.pageNumber));
      formData.append('x', String(inputs.coordX));
      formData.append('y', String(inputs.coordY));
      formData.append('width', String(inputs.sigWidth));
      break;
    case 'redact-pdf':
    case 'remove-watermark':
      formData.append('keywords', inputs.keywords || 'CONFIDENTIAL');
      break;
    case 'summarize-pdf':
      formData.append('max_bullets', String(inputs.maxBullets));
      break;
    case 'translate-pdf':
      formData.append('target_language', inputs.targetLanguage || 'es');
      break;
    case 'workflow':
      formData.append('steps', inputs.workflowSteps.join(','));
      formData.append('quality', String(inputs.quality));
      break;
    default:
      break;
  }

  let response: Response;
  try {
    response = await fetch(endpointUrl, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      `Could not reach FastAPI backend at ${FASTAPI_BASE_URL}. Make sure uvicorn is running on port 8000.`
    );
  }

  if (!response.ok) {
    let detail = `Server returned status ${response.status}`;
    try {
      const errJson = await response.json();
      detail = formatFastApiError(errJson, detail);
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }

  const contentType = response.headers.get('content-type') || '';

  // Handle JSON endpoints (/api/summarize-pdf, /api/compare-pdf, /api/pdf-forms inspect)
  if (contentType.includes('application/json')) {
    const data = await response.json();
    const originalBytes =
      Number(data.original_bytes) ||
      files.reduce((acc, f) => acc + f.size, 0) ||
      1024;
    const rawText =
      data.summary_text ||
      data.diff_text ||
      data.message ||
      (Array.isArray(data.matches)
        ? data.matches
            .map(
              (m: PlagiarismMatchItem, idx: number) =>
                `#${idx + 1} [${m.type} ${m.similarity}%] ${m.primary_sentence}`
            )
            .join('\n')
        : JSON.stringify(data.fields || [], null, 2));
    const optimizedBytes = Number(data.new_bytes) || new Blob([rawText]).size;
    const reductionPercent = Math.max(
      0,
      Math.round((1 - optimizedBytes / Math.max(1, originalBytes)) * 100)
    );
    const outName = data.output_filename || `${tool.id}_report.txt`;
    const reportBlob = new Blob([rawText], { type: 'text/plain;charset=utf-8' });

    const points: SummaryPoint[] = Array.isArray(data.summary_points)
      ? data.summary_points
      : Array.isArray(data.fields)
        ? data.fields.map((f: DetectedFormField) => ({
            text: `${f.name} (${f.type}): "${f.value || 'empty'}"`,
            citation: '[Field]',
          }))
        : [{ text: data.message || 'Operation completed.', citation: '[API]' }];

    const plagiarismPayload: PlagiarismAnalysisResult | undefined =
      tool.responseKind === 'json-plagiarism' &&
      typeof data.overall_similarity === 'number'
        ? {
            primary_file: String(data.primary_file || primaryFile?.name || 'primary.pdf'),
            compare_file: String(data.compare_file || secondFile?.name || 'compare.pdf'),
            overall_similarity: Number(data.overall_similarity),
            cosine_similarity: Number(data.cosine_similarity ?? 0),
            sentence_match_percentage: Number(data.sentence_match_percentage ?? 0),
            total_sentences: Number(data.total_sentences ?? 0),
            matched_sentences_count: Number(data.matched_sentences_count ?? 0),
            word_count: Number(data.word_count ?? 0),
            matches: Array.isArray(data.matches) ? data.matches : [],
            checked_at: String(data.checked_at || new Date().toLocaleString()),
          }
        : undefined;

    return {
      endpoint: endpointUrl,
      outputFilename: outName,
      originalBytes,
      optimizedBytes,
      reductionPercent,
      pageCount:
        data.is_pdf === false
          ? undefined
          : Number(data.page_count || data.page_counts?.file1) || undefined,
      modelUsed: data.model_used,
      summaryPoints: points,
      rawTextPreview: rawText,
      detectedFields: Array.isArray(data.fields) ? data.fields : undefined,
      plagiarism: plagiarismPayload,
      blob: reportBlob,
      autoDownloaded: false,
    };
  }

  // Handle Binary File / ZIP / Markdown responses + trigger immediate auto-download
  const blob = await response.blob();
  const fallbackName = `${tool.id}_output.pdf`;
  const filename = parseFilenameFromDisposition(
    response.headers.get('content-disposition'),
    fallbackName
  );
  const origHeader = Number(response.headers.get('x-original-size'));
  const newHeader = Number(response.headers.get('x-new-size'));
  const redHeader = Number(response.headers.get('x-reduction-percent'));
  const pageHeader = Number(response.headers.get('x-page-count'));
  const redactedHeader = Number(response.headers.get('x-redacted-count'));
  const summarySnippet = response.headers.get('x-summary-text') || undefined;

  const totalInputBytes =
    origHeader ||
    files.reduce((acc, f) => acc + f.size, 0) + (secondFile?.size || 0) ||
    blob.size;
  const newBytes = newHeader || blob.size;
  const reductionPercent = Number.isFinite(redHeader) && redHeader > 0
    ? redHeader
    : Math.max(0, Math.round((1 - newBytes / Math.max(1, totalInputBytes)) * 100));

  triggerBlobDownload(blob, filename);

  const summaryPoints: SummaryPoint[] = [
    {
      text: `Processed via ${tool.endpoint} and downloaded ${filename}.`,
      citation: '[FastAPI]',
    },
  ];
  if (pageHeader > 0) {
    summaryPoints.push({
      text: `Output contains ${pageHeader} page(s) processed cleanly.`,
      citation: `[${pageHeader}p]`,
    });
  }
  if (Number.isFinite(redactedHeader) && response.headers.has('x-redacted-count')) {
    summaryPoints.push({
      text: `Matched and removed ${redactedHeader} watermark/redaction item(s).`,
      citation: '[Security]',
    });
  }
  if (summarySnippet) {
    summaryPoints.push({
      text: summarySnippet,
      citation: '[Preview]',
    });
  }

  return {
    endpoint: endpointUrl,
    outputFilename: filename,
    originalBytes: totalInputBytes,
    optimizedBytes: newBytes,
    reductionPercent,
    pageCount: pageHeader || undefined,
    redactedCount: Number.isFinite(redactedHeader) ? redactedHeader : undefined,
    summaryPoints,
    rawTextPreview: summarySnippet,
    blob,
    autoDownloaded: true,
  };
}
