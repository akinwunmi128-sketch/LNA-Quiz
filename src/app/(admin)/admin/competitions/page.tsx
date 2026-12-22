'use client';
import {useEvent} from '@/components/live/context';
import Link from 'next/link';
import { useGameStore } from '@/stores/useGameStore';
import { DEMO_COMPETITION_ID, DEMO_COMPETITION_NAME } from '@/lib/demo/mode';
import { ThemeBadge } from '@/components/system/ThemeBadge';

export default function CompetitionsPage() {
  const sessions = useGameStore((s) => s.demoSessions);
  const live=useEvent();
  return (
    <main className="min-h-screen px-4 py-7 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="muted-label text-rose-300">Admin · Catalogue</p>
            <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-white">Competitions</h1>
          </div>
          <ThemeBadge />
        </div>
        <Link href={`/admin/competitions/${live?.data.competition._id??DEMO_COMPETITION_ID}`} className="mt-7 block rounded-3xl glass p-6 transition hover:bg-white/[0.08] md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="muted-label text-[var(--accent)]">Active competition</p>
              <h2 className="mt-3 font-display text-2xl font-extrabold text-white md:text-3xl">{live?.data.competition.title??DEMO_COMPETITION_NAME}</h2>
              <p className="mt-2 text-sm text-slate-300">{sessions.length} sessions · live stage ready</p>
            </div>
            <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/30">LIVE</span>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {sessions.map((s) => (
              <div key={s.id} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                <p className="text-sm font-bold text-white">{s.title}</p>
                <p className="mt-1 text-xs capitalize text-slate-400">{s.questionType.replace('_', ' ')} · {s.countdownDurationSec}s</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm font-semibold text-[var(--accent)]">Open competition →</p>
        </Link>
      </div>
    </main>
  );
}
