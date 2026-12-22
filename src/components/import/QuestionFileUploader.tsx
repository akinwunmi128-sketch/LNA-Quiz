'use client';
import {useEvent} from '@/components/live/context';
import {parseQuestionFile,type ParsedQuestionDraft} from '@/lib/import/parseQuestions';
import { useMemo, useState } from 'react';
import { useLiveAction } from '@/hooks/useLiveAction';
import { useGameStore } from '@/stores/useGameStore';
import { cn } from '@/lib/utils';

type ImportedQ = {
  id?: string;
  prompt: string;
  questionType: 'multiple_choice' | 'fill_in_blank' | 'true_false' | 'buzzer';
  answerType: 'options' | 'text_input' | 'boolean';
  options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctAnswer: string;
  acceptedAliases?: string[];
  points?: number;
  timeLimitSec?: number | null;
  explanation?: string | null;
};

const TYPE_LABEL: Record<string, string> = {
  multiple_choice: 'Multiple choice',
  fill_in_blank: 'Typed answer',
  true_false: 'True / False',
  buzzer: 'Buzzer / Host-judged',
};

export function QuestionFileUploader() {
  const run = useLiveAction();
  const live = useEvent();
  const [drafts,setDrafts] = useState<ParsedQuestionDraft[]>([]);
  const activeSession = useGameStore((s) => s.activeSession);
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [questions, setQuestions] = useState<ImportedQ[]>([]);
  const [imported, setImported] = useState<string | null>(null);

  const counts = useMemo(() => {
    const byType: Record<string, number> = {};
    for (const q of questions) byType[q.questionType] = (byType[q.questionType] ?? 0) + 1;
    return byType;
  }, [questions]);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true); setError(null); setErrors([]); setImported(null); setFileName(file.name);
    try {
      if(live){
        setQuestions([]);
        const rows=await parseQuestionFile(file);
        setDrafts(rows);
        if(!rows.length || rows.some(r=>!r.isValid || !r.type || !r.answerType)){
          setErrors(rows.flatMap(r=>r.errors));
          setError("Check the file and question format before importing.");
          return;
        }
        setQuestions(rows.map(r=>({...r,questionType:r.type!,answerType:r.answerType!,points:r.points??undefined})));
        return;
      }
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/parse-questions', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setQuestions([]);
        setError(data.error || 'Failed to parse file.');
        setErrors(Array.isArray(data.errors) ? data.errors : []);
        return;
      }
      setQuestions(Array.isArray(data.questions) ? data.questions : []);
      setErrors(Array.isArray(data.errors) ? data.errors : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse file.');
      setQuestions([]);
    } finally {
      setBusy(false);
    }
  };

  const importQuestions = async () => {
    if (!questions.length) return;
    setBusy(true); setError(null);
    try {
      if(live){
        await run('QUESTIONS_IMPORTED',{questions:drafts},'quizmaster');
        return;
      }
      await run('QUESTIONS_IMPORTED', {
        sessionId: activeSession?.id ?? null,
        replace: true,
        questions,
      }, 'quizmaster');
      setImported(`Imported ${questions.length} question${questions.length === 1 ? '' : 's'} into "${activeSession?.title ?? 'active session'}".`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to import questions.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#CBD5E1]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Question bank</p>
          <h2 className="mt-2 font-display text-xl font-extrabold text-[#0D0F0E]">Upload questions file</h2>
          <p className="mt-1 text-sm text-slate-500">
            {live?"Upload a .txt, .md or text-based .pdf file.":<>Upload <span className="font-mono text-[#0D0F0E]">.md</span>, <span className="font-mono text-[#0D0F0E]">.txt</span>, <span className="font-mono text-[#0D0F0E]">.docx</span>, or <span className="font-mono text-[#0D0F0E]">.pdf</span>. Types are auto-detected (MCQ, True/False, typed, buzzer).</>}
          </p>
        </div>
        <label className={cn("inline-flex min-h-[48px] cursor-pointer items-center rounded-2xl px-5 text-sm font-extrabold text-white ring-1 transition", busy ? "bg-slate-400 ring-slate-400" : "bg-[#0A08AB] ring-[#0A08AB] hover:bg-[#070580]")}>
          {busy ? 'Processing…' : 'Choose file'}
          <input
            type="file"
            accept=".md,.txt,.docx,.pdf,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            disabled={busy}
            onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ''; }}
          />
        </label>
      </div>

      <div className="mt-4 rounded-2xl bg-[#F8FAFC] px-4 py-3 ring-1 ring-[#CBD5E1]">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-[#0D0F0E]">Target:</span> {live?'New round':activeSession?.title ?? 'Active session'}
          {fileName ? <span className="text-slate-400"> · {fileName}</span> : null}
        </p>
        {live?<p className="mt-1 text-xs text-slate-500">Use TYPE, Q, options and ANS on separate lines. Leave a blank line between questions.</p>:<p className="mt-1 text-xs text-slate-500">Format: numbered questions with <span className="font-mono">Answer:</span>. MCQ uses <span className="font-mono">A) B) C) D)</span>. Typed answers can include alternates with <span className="font-mono">|</span>. Optional <span className="font-mono">[TYPE: buzzer]</span>.</p>}
      </div>

      {error && <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200">{error}</p>}
      {errors.length > 0 && (
        <div className="mt-3 rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-amber-800">Parse notes</p>
          <ul className="mt-1 space-y-1 text-sm text-amber-900">{errors.slice(0, 6).map((er, i) => <li key={i}>• {er}</li>)}</ul>
        </div>
      )}
      {imported && <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">{imported}</p>}

      {questions.length > 0 && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-[#0A08AB] px-3 py-1 text-xs font-extrabold text-white">{questions.length} detected</span>
              {Object.entries(counts).map(([k, v]) => (
                <span key={k} className="rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-semibold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">{TYPE_LABEL[k] ?? k}: {v}</span>
              ))}
            </div>
            <button
              onClick={() => void importQuestions()}
              disabled={busy || questions.length === 0}
              className="min-h-[46px] rounded-2xl bg-[#0D0F0E] px-5 text-sm font-extrabold text-white hover:bg-black disabled:opacity-40"
            >
              {live?'Import as new round':'Import into active session'}
            </button>
          </div>

          <div className="mt-3 max-h-[320px] overflow-auto rounded-2xl ring-1 ring-[#CBD5E1]">
            <table className="min-w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#F8FAFC] text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Question</th>
                  <th className="px-3 py-2">Answer</th>
                  <th className="px-3 py-2">Pts</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q, i) => (
                  <tr key={q.id ?? i} className="border-t border-[#E2E8F0] align-top">
                    <td className="px-3 py-2 font-mono text-xs text-slate-500">{i + 1}</td>
                    <td className="px-3 py-2"><span className="rounded-md bg-[#EFF6FF] px-2 py-1 text-[11px] font-bold text-[#0A08AB] ring-1 ring-[#BFDBFE]">{TYPE_LABEL[q.questionType] ?? q.questionType}</span></td>
                    <td className="px-3 py-2 text-[#0D0F0E]">
                      <div className="font-medium">{q.prompt}</div>
                      {q.options?.length > 0 && <div className="mt-1 text-xs text-slate-500">{q.options.map((o) => `${o.key}) ${o.text}`).join('  ·  ')}</div>}
                    </td>
                    <td className="px-3 py-2 font-semibold text-[#0D0F0E]">
                      {q.correctAnswer || <span className="text-slate-400">(host-judged)</span>}
                      {q.acceptedAliases?.length ? <div className="text-[11px] font-normal text-slate-500">alts: {q.acceptedAliases.join(', ')}</div> : null}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-slate-600">{q.points ?? 10}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
