'use client';
import { useGameStore } from '@/stores/useGameStore';
import { cn } from '@/lib/utils';

export default function SessionsPage() {
  const sessions = useGameStore((s) => s.demoSessions);
  const activeId = useGameStore((s) => s.activeSession?.id);
  return (
    <main className="min-h-screen px-4 py-7 md:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="muted-label text-rose-300">Admin · Sessions</p>
        <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-white">Session setup</h1>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {sessions.map((s, i) => (
            <div key={s.id} className={cn('rounded-3xl p-6 ring-1', s.id === activeId ? 'bg-accent text-slate-950 ring-transparent' : 'glass')}>
              <div className="flex items-center justify-between gap-3">
                <span className={cn('text-xs font-bold uppercase tracking-widest', s.id === activeId ? 'text-slate-800' : 'text-slate-400')}>Session {i + 1}</span>
                <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', s.id === activeId ? 'bg-slate-950/10' : 'bg-emerald-400/15 text-emerald-300')}>{s.status}</span>
              </div>
              <h2 className={cn('mt-4 font-display text-xl font-extrabold', s.id === activeId ? 'text-slate-950' : 'text-white')}>{s.title}</h2>
              <p className={cn('mt-2 text-sm', s.id === activeId ? 'text-slate-800' : 'text-slate-400')}>{s.summary}</p>
              <dl className={cn('mt-5 space-y-2 text-xs', s.id === activeId ? 'text-slate-900' : 'text-slate-300')}>
                <div className="flex justify-between"><dt>Clock</dt><dd className="font-bold">{s.countdownDurationSec}s</dd></div>
                <div className="flex justify-between"><dt>Points</dt><dd className="font-bold">{s.defaultMcqPoints} / {s.defaultFillBlankPoints}</dd></div>
                <div className="flex justify-between"><dt>Negative marking</dt><dd className="font-bold">{s.negativeMarkingEnabled ? `−${s.negativeMarkValue}` : 'Off'}</dd></div>
                <div className="flex justify-between"><dt>Self-advance</dt><dd className="font-bold">{s.allowSelfAdvance ? 'On' : 'Off'}</dd></div>
              </dl>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
