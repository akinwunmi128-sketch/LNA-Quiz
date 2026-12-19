'use client';
import { useGameStore } from '@/stores/useGameStore';
import { cn } from '@/lib/utils';

export default function ParticipantsPage() {
  const participants = useGameStore((s) => s.demoParticipants);
  return (
    <main className="min-h-screen px-4 py-7 md:px-8">
      <div className="mx-auto max-w-7xl">
        <p className="muted-label text-rose-300">Admin · Competitors</p>
        <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-white">Participants</h1>
        <p className="mt-2 text-sm text-slate-400">PII stays hidden in public views unless an Admin enables it for the intro spotlight.</p>
        <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {participants.map((p) => (
            <div key={p.id} className="rounded-3xl glass p-5">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- data-URI avatars are generated locally */}
                {p.profileImageUrl && <img src={p.profileImageUrl} alt="" className="h-16 w-16 shrink-0 rounded-full ring-2 ring-white/15" />}
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-bold text-white">{p.fullName}</p>
                  <p className="truncate text-xs text-slate-400">{p.branchChurch}</p>
                </div>
                <span className={cn('ml-auto rounded-full px-2.5 py-1 text-[11px] font-bold', p.status === 'active' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/15 text-rose-300')}>{p.status}</span>
              </div>
              <dl className="mt-5 space-y-2 text-xs text-slate-300">
                <div className="flex justify-between gap-4"><dt className="text-slate-500">School</dt><dd className="text-right">{p.school}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Occupation</dt><dd className="text-right">{p.occupationSkills}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Score</dt><dd className="font-bold text-white">{p.totalScore} pts</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Correct response time</dt><dd>{(p.cumulativeCorrectResponseTimeMs / 1000).toFixed(1)}s</dd></div>
              </dl>
              <p className="mt-4 line-clamp-2 text-xs text-slate-400">{p.futureAmbition}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
