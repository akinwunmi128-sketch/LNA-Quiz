import type { QuestionType, AnswerType, QuestionOption } from '@/types/domain';

export interface ParsedQuestionDraft {
  rowId: string;
  sourceLine?: number;
  type: QuestionType | null;
  answerType: AnswerType | null;
  prompt: string;
  options: QuestionOption[];
  correctAnswer: string;
  acceptedAliases: string[];
  points: number | null;
  timeLimitSec: number | null;
  errors: string[];
  warnings: string[];
  isValid: boolean;
}

function uid() { return 'q_' + Math.random().toString(36).slice(2, 10); }

export function normalizeType(raw?: string): QuestionType | null {
  const v = (raw || '').trim().toLowerCase();
  if (['multiple_choice', 'multiple choice', 'mcq', 'options'].includes(v)) return 'multiple_choice';
  if (['fill_in_blank', 'fill in the blank', 'fill-in-the-blank', 'fib', 'text'].includes(v)) return 'fill_in_blank';
  if (['true_false', 'true/false', 'true false', 'tf', 'yes/no', 'yes_no', 'boolean'].includes(v)) return 'true_false';
  return null;
}
export function normalizeAnswerType(raw?: string, qType?: QuestionType | null): AnswerType | null {
  const v = (raw || '').trim().toLowerCase();
  if (['options', 'option', 'mcq'].includes(v)) return 'options';
  if (['text_input', 'text input', 'text', 'fill_in_blank'].includes(v)) return 'text_input';
  if (['boolean', 'true_false', 'yes_no', 'yes/no'].includes(v)) return 'boolean';
  if (!v && qType === 'multiple_choice') return 'options';
  if (!v && qType === 'fill_in_blank') return 'text_input';
  if (!v && qType === 'true_false') return 'boolean';
  return null;
}

function splitBlocks(raw: string): string[] {
  return raw.replace(/\r\n/g, '\n').split(/\n\s*(?:---+|\*\*\*+)\s*\n|\n{2,}/g).map(s => s.trim()).filter(Boolean);
}

function parseBlock(block: string): Partial<ParsedQuestionDraft> {
  const lines = block.split(/\n/).map(l => l.trim()).filter(Boolean);
  const draft: Partial<ParsedQuestionDraft> = { prompt: '', options: [], acceptedAliases: [], errors: [], warnings: [] };
  const seen = new Set<string>();
  const labels: Record<string, string> = {
    'question type': 'type', 'answer type': 'answer_type', question: 'q', prompt: 'q',
    answer: 'ans', correct_answer: 'ans', 'correct answer': 'ans',
    time_limit_sec: 'time', accepted_aliases: 'aliases'
  };
  const optionMap = new Map<string, string>();
  for (const line of lines) {
    const m = line.match(/^([A-Za-z_ ]+)\s*:\s*(.*)$/);
    if (m) {
      const label = m[1].trim().toLowerCase();
      const key = labels[label] ?? label;
      if (['type','answer_type','q','a','b','c','d','ans','points','time','aliases'].includes(key)) {
        if (seen.has(key)) draft.errors?.push('Repeated ' + key.toUpperCase() + '. Separate questions with a blank line.');
        seen.add(key);
        if (!m[2].trim()) draft.errors?.push('Empty ' + key.toUpperCase() + '.');
      }
      const val = m[2].trim();
      if (key === 'type' || key === 'question type') draft.type = normalizeType(val);
      else if (key === 'answer_type' || key === 'answer type') draft.answerType = normalizeAnswerType(val, draft.type ?? null);
      else if (key === 'q' || key === 'question' || key === 'prompt') draft.prompt = val;
      else if (/^[abcd]$/.test(key)) optionMap.set(key.toUpperCase(), val);
      else if (key === 'ans' || key === 'answer' || key === 'correct_answer' || key === 'correct answer') draft.correctAnswer = val;
      else if (key === 'points') draft.points = Number(val);
      else if (key === 'time' || key === 'time_limit_sec') draft.timeLimitSec = Number(val);
      else if (key === 'aliases' || key === 'accepted_aliases') draft.acceptedAliases = val.split(/[|,]/).map(s => s.trim()).filter(Boolean);
      continue;
    }
    const qn = line.match(/^\d+[\).\-]\s*(.+)$/);
    if (qn && !draft.prompt) { draft.prompt = qn[1].trim(); continue; }
    if (!draft.prompt && !line.includes(':')) draft.prompt = line;
  }
  draft.options = (['A','B','C','D'] as const).filter(k => optionMap.has(k)).map(k => ({ key: k, text: optionMap.get(k)! }));
  if (seen.has('type') && !draft.type) draft.errors?.push('Unknown TYPE.');
  if (!draft.type) {
    if (draft.options && draft.options.length >= 2) draft.type = 'multiple_choice';
    else if (draft.correctAnswer && ['true','false','yes','no'].includes(draft.correctAnswer.toLowerCase())) draft.type = 'true_false';
    else if (draft.correctAnswer) draft.type = 'fill_in_blank';
  }
  if (!draft.answerType) draft.answerType = normalizeAnswerType(undefined, draft.type ?? null);
  return draft;
}

function normalizeDraft(partial: Partial<ParsedQuestionDraft>): ParsedQuestionDraft {
  const errors = [...(partial.errors ?? [])];
  const warnings: string[] = [];
  const type = partial.type ?? null;
  const answerType = partial.answerType ?? normalizeAnswerType(undefined, type);
  const prompt = (partial.prompt || '').trim();
  const options = (partial.options || []).filter(o => o.text.trim());
  let correctAnswer = (partial.correctAnswer || '').trim();
  const acceptedAliases = (partial.acceptedAliases || []).map(s => s.trim()).filter(Boolean);
  const points = partial.points == null || Number.isNaN(partial.points) ? null : Number(partial.points);
  const timeLimitSec = partial.timeLimitSec == null || Number.isNaN(partial.timeLimitSec) ? null : Number(partial.timeLimitSec);

  if (partial.points != null && !Number.isInteger(partial.points)) errors.push('POINTS must be a whole number.');
  if (partial.timeLimitSec != null && !Number.isInteger(partial.timeLimitSec)) errors.push('TIME must be a whole number of seconds.');
  if (!prompt) errors.push('Missing question prompt (Q).');
  if (!type) errors.push('Missing/unknown TYPE.');
  if (!answerType) errors.push('Missing/unknown ANSWER_TYPE.');

  if (type === 'multiple_choice') {
    if (options.length < 2) errors.push('MCQ requires at least 2 options (A-D).');
    const values = new Set(options.map(o => o.text.trim().toLowerCase().replace(/\s+/g, ' ')));
    if (values.size !== options.length) errors.push('Each option must have distinct text.');
    if (options.some(o => o.text.length > 500)) errors.push('Each option must fit within 500 characters.');
    const keys = new Set(options.map(o => o.key));
    if (keys.size !== options.length) errors.push('Duplicate option keys.');
    correctAnswer = correctAnswer.toUpperCase();
    if (!correctAnswer) errors.push('Missing correct answer (ANS).');
    else if (!keys.has(correctAnswer as 'A'|'B'|'C'|'D')) errors.push('ANS must match one of the provided options.');
  }
  if (type === 'true_false') {
    const v = correctAnswer.toLowerCase();
    if (!['true','false','yes','no'].includes(v)) errors.push('True/False ANS must be true, false, yes, or no.');
    else correctAnswer = (v === 'true' || v === 'yes') ? 'true' : 'false';
  }
  if (type === 'fill_in_blank') {
    if ([correctAnswer,...acceptedAliases].some(x => x.length > 500)) errors.push('Answers and aliases must fit within 500 characters.');
    if (!correctAnswer) errors.push('Fill-in-the-blank requires ANS.');
  }
  if (points != null && (points < 1 || points > 1000)) errors.push('POINTS must be between 1 and 1000.');
  if (timeLimitSec != null && (timeLimitSec < 5 || timeLimitSec > 3600)) errors.push('TIME must be between 5 and 3600 seconds.');
  if (prompt.length > 500) warnings.push('Prompt is very long (> 500 chars).');
  if (points == null) warnings.push('POINTS missing; session default will be used.');
  if (timeLimitSec == null) warnings.push('TIME missing; session default will be used.');

  return { rowId: uid(), type, answerType, prompt, options, correctAnswer, acceptedAliases, points, timeLimitSec, errors, warnings, isValid: errors.length === 0 };
}

export function parseQuestionsFromText(raw: string): ParsedQuestionDraft[] {
  const blocks = splitBlocks(raw);
  const drafts = blocks.map(parseBlock).map(normalizeDraft);
  const seen = new Map<string, number>();
  drafts.forEach((d, i) => {
    const k = d.prompt.toLowerCase();
    if (!k) return;
    if (seen.has(k)) { d.warnings.push('Duplicate prompt (same as row ' + (seen.get(k)! + 1) + ').'); d.isValid = d.errors.length === 0; }
    else seen.set(k, i);
  });
  return drafts;
}

export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lib = pdfjs as any;
  if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) {
    lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + (lib.version || '4.0.379') + '/pdf.worker.min.mjs';
  }
  const data = await file.arrayBuffer();
  const pdf = await lib.getDocument({ data }).promise;
  let out = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    out += content.items.map((it: { str?: string }) => it.str || '').join(' ') + '\n';
  }
  return out;
}

export async function parseQuestionFile(file: File): Promise<ParsedQuestionDraft[]> {
  const ext = file.name.toLowerCase().split('.').pop();
  const raw = ext === 'pdf' ? await extractPdfText(file) : await file.text();
  const drafts = parseQuestionsFromText(raw);
  if (ext === 'pdf' && drafts.length === 0) {
    return [{ rowId: uid(), type: null, answerType: null, prompt: '', options: [], correctAnswer: '', acceptedAliases: [], points: null, timeLimitSec: null, errors: ['No extractable text found in PDF. Use .md/.txt or a text-based PDF.'], warnings: [], isValid: false }];
  }
  if (ext === 'pdf') drafts.forEach(d => d.warnings.push('PDF extraction may lose formatting; review carefully.'));
  return drafts;
}


