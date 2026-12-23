'use client';
import { use } from 'react';
import Link from 'next/link';
import { LeaderboardTable } from '@/components/leaderboard/LeaderboardTable';
import { ThemeBadge } from '@/components/system/ThemeBadge';
import { KillSwitchGuard } from '@/components/system/KillSwitchGuard';
import { SiteTour } from '@/components/tour/SiteTour';

export default function AudienceLeaderboardCompetitionPage({ params }: { params: Promise<{ competitionId: string }> }) {
  const { competitionId } = use(params);
  return (
    <KillSwitchGuard site="audience">
    <main className="min-h-[100dvh] overflow-x-hidden px-4 py-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0" data-tour="leaderboard-competition">
            <div className="flex flex-wrap items-center gap-3">
              <p className="muted-label text-[#0A08AB]">Audience / Leaderboard</p>
              <SiteTour tourKey="audience-leaderboard-competition" />
            </div>
            <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-[#0D0F0E]">Top Competitors</h1>
            <p className="mt-2 truncate font-mono text-xs text-slate-500">{competitionId} · <Link href="/guide" className="font-semibold text-[#0A08AB] underline decoration-[#0A08AB]/30 underline-offset-4">User Guide</Link></p>
          </div>
          <ThemeBadge />
        </div>
        <div className="mt-6 overflow-x-auto"><LeaderboardTable /></div>
      </div>
    </main>
    </KillSwitchGuard>
  );
}