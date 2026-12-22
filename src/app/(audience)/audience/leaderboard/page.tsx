'use client';
import {useEvent} from '@/components/live/context';
import Link from 'next/link';
import { LeaderboardTable } from '@/components/leaderboard/LeaderboardTable';
import { KillSwitchGuard } from '@/components/system/KillSwitchGuard';
import { DEMO_COMPETITION_ID } from '@/lib/demo/mode';

export default function AudienceLeaderboardPage() {
  const live=useEvent();
  return (
    <KillSwitchGuard site="audience">
    <main className="min-h-[100dvh] overflow-x-hidden px-4 py-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:px-8">
      <div className="mx-auto max-w-4xl">
        <p className="muted-label text-[#0A08AB]">Audience Portal</p>
        <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-[#0D0F0E]">Leaderboard</h1>
        <p className="mt-2 text-sm text-slate-500">Audience view of the competitor standings. Play-along scores remain separate.</p>
        <div className="mt-6 overflow-x-auto"><LeaderboardTable /></div>
        <Link href={`/audience?comp=${live?.data.competition._id??DEMO_COMPETITION_ID}`} className="mt-6 inline-flex min-h-[48px] items-center text-sm font-semibold text-[#0A08AB]">← Back to play along</Link>
      </div>
    </main>
    </KillSwitchGuard>
  );
}
