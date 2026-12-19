'use client';
import { useGameStore } from '@/stores/useGameStore';

export default function QuestionsPage() {
  const questions = useGameStore((s) => s.demoQuestions.length ? s.demoQuestions : []);
  const activeQuestion = useGameStore((s) => s.activeQuestion);
  return (
    <main className="min-h-screen px-4 py-7 md:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="muted-label text-rose-300">Admin · Questions</p>
        <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-white">Question bank</h1>
        <div className="mt-7 space-y-4">
          {questions.length === 0 && <p className="rounded-2xl glass p-6 text-sm text-slate-400">No demo questions available.</p>}
          {questions.map((q, i) => (
            <div key={q.id} className="rounded-3xl glass p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white">{i + 1}</span>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">{q.questionType.replace('_', ' ')}</p>
                </div>
                <div className="flex gap-2">
                  {q.id === activeQuestion?.id && <span className="rounded-full bg-sky-400/15 px-2.5 py-1 text-[11px] font-bold text-sky-200">ACTIVE</span>}
                  <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-300">{q.points} pts</span>
                  <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-300">{q.timeLimitSec ?? 10}s</span>
                </div>
              </div>
              <p className="mt-4 font-display text-xl font-bold text-white md:text-2xl">{q.prompt}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <span key={o.key} className="rounded-lg bg-white/5 px-3 py-2 text-xs text-slate-300 ring-1 ring-white/10">{o.key}. {o.text}</span>
                ))}
                {q.options.length === 0 && <span className="text-xs text-slate-500">Text input answer</span>}
              </div>
              <p className="mt-4 text-xs text-slate-400">Answer: <span className="font-semibold text-emerald-300">{q.correctAnswer}</span> · Aliases: {q.acceptedAliases.join(', ') || 'none'}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
