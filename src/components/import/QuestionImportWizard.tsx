'use client';
import { useMemo, useState } from 'react';
import { parseQuestionFile, type ParsedQuestionDraft } from '@/lib/import/parseQuestions';
import { cn } from '@/lib/utils';

export function QuestionImportWizard({ onImport }: { onImport?: (rows: ParsedQuestionDraft[]) => void }) {
  const [rows, setRows] = useState<ParsedQuestionDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validCount = useMemo(() => rows.filter(r => r.isValid).length, [rows]);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true); setError(null);
    try {
      const parsed = await parseQuestionFile(file);
      setRows(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse file');
    } finally { setBusy(false); }
  };

  const update = (rowId: string, patch: Partial<ParsedQuestionDraft>) => {
    setRows((prev) => prev.map(r => r.rowId === rowId ? { ...r, ...patch, isValid: (patch.errors ?? r.errors).length === 0 } : r));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-dashed border-white/20 bg-white/5 p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Smart Document Parser & Bulk Importer</h3>
            <p className="text-sm text-slate-300">Upload <span className="font-mono">.md</span>, <span className="font-mono">.txt</span>, or <span className="font-mono">.pdf</span>. Parsed questions are validated before publish.</p>
          </div>
          <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-amber-400 px-4 py-2.5 font-semibold text-slate-950 hover:bg-amber-300">
            {busy ? 'Parsing...' : 'Upload file'}
            <input type="file" accept=".md,.txt,.pdf,text/markdown,text/plain,application/pdf" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
          </label>
        </div>
        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
      </div>

      {rows.length > 0 && (
        <div className="rounded-2xl bg-slate-900/60 ring-1 ring-white/10 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <p className="text-sm text-slate-300"><span className="font-semibold text-white">{validCount}</span> / {rows.length} valid rows</p>
            <button
              onClick={() => onImport?.(rows.filter(r => r.isValid))}
              disabled={validCount === 0}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >Import valid rows</button>
          </div>
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-white/5 text-left text-slate-300">
                <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Answer Type</th><th className="px-3 py-2">Question</th><th className="px-3 py-2">A-D</th><th className="px-3 py-2">ANS</th><th className="px-3 py-2">Points</th><th className="px-3 py-2">Status</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.rowId} className="border-t border-white/5 align-top">
                    <td className="px-3 py-2 text-slate-400">{i + 1}</td>
                    <td className="px-3 py-2"><input value={r.type ?? ''} onChange={(e) => update(r.rowId, { type: (e.target.value as ParsedQuestionDraft['type']) || null })} className="w-36 rounded bg-slate-950/60 px-2 py-1 ring-1 ring-white/10" /></td>
                    <td className="px-3 py-2"><input value={r.answerType ?? ''} onChange={(e) => update(r.rowId, { answerType: (e.target.value as ParsedQuestionDraft['answerType']) || null })} className="w-32 rounded bg-slate-950/60 px-2 py-1 ring-1 ring-white/10" /></td>
                    <td className="px-3 py-2"><textarea value={r.prompt} onChange={(e) => update(r.rowId, { prompt: e.target.value })} className="w-80 rounded bg-slate-950/60 px-2 py-1 ring-1 ring-white/10" rows={2} /></td>
                    <td className="px-3 py-2 text-slate-300 max-w-64">{r.options.map(o => `${o.key}. ${o.text}`).join(' | ') || <span className="text-slate-500">—</span>}</td>
                    <td className="px-3 py-2"><input value={r.correctAnswer} onChange={(e) => update(r.rowId, { correctAnswer: e.target.value })} className="w-24 rounded bg-slate-950/60 px-2 py-1 ring-1 ring-white/10" /></td>
                    <td className="px-3 py-2"><input value={r.points ?? ''} onChange={(e) => update(r.rowId, { points: e.target.value ? Number(e.target.value) : null })} className="w-20 rounded bg-slate-950/60 px-2 py-1 ring-1 ring-white/10" /></td>
                    <td className="px-3 py-2">
                      <span className={cn('inline-flex rounded-full px-2 py-1 text-xs font-semibold', r.isValid ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300')}>{r.isValid ? 'Valid' : 'Error'}</span>
                      {r.errors.length > 0 && <ul className="mt-1 text-xs text-rose-300 list-disc pl-4">{r.errors.map((er, idx) => <li key={idx}>{er}</li>)}</ul>}
                      {r.warnings.length > 0 && <ul className="mt-1 text-xs text-amber-300 list-disc pl-4">{r.warnings.map((w, idx) => <li key={idx}>{w}</li>)}</ul>}
                    </td>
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
