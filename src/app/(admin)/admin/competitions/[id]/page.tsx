'use client';
import {useEvent} from '@/components/live/context';
import { useParams } from "next/navigation";
import Link from 'next/link';
import { useGameStore } from '@/stores/useGameStore';
import { DEMO_COMPETITION_NAME } from '@/lib/demo/mode';

const LINKS = [
  { href: 'sessions', label: 'Sessions', hint: 'Session order, clocks, scoring rules' },
  { href: 'questions', label: 'Questions', hint: 'Prompts, answers, aliases and points' },
  { href: '/admin/participants', label: 'Participants', hint: 'Profiles, bios and live scores' },
];

export default function CompetitionDetailPage() {
  const params = useParams<{ id: string }>();
  const sessions = useGameStore((s) => s.demoSessions);
  const base = `/admin/competitions/${params.id}`;
  const live=useEvent();
  return (
    <main className="min-h-screen px-4 py-7 md:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="muted-label text-rose-300">Admin · Competition</p>
        <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-white">{live?.data.competition.title??DEMO_COMPETITION_NAME}</h1>
        <p className="mt-2 font-mono text-xs text-slate-500">{params.id}</p>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href.startsWith('/') ? l.href : `${base}/${l.href}`} className="min-h-[140px] rounded-3xl glass p-6 transition hover:bg-white/[0.08]">
              <h2 className="font-display text-xl font-bold text-white">{l.label}</h2>
              <p className="mt-2 text-sm text-slate-400">{l.hint}</p>
              <p className="mt-5 text-sm font-semibold text-[var(--accent)]">Open →</p>
            </Link>
          ))}
        </div>
        <div className="mt-6 rounded-3xl surface-card p-6">
          <p className="muted-label">Session order</p>
          <ol className="mt-4 space-y-2">
            {sessions.map((s, i) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sm font-bold text-white">{i + 1}</span>
                <span className="flex-1 text-sm font-semibold text-white">{s.title}</span>
                <span className="text-xs text-slate-400">{s.countdownDurationSec}s</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </main>
  );
}
