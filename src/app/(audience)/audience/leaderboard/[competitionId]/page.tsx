'use client';
import { useParams } from "next/navigation";
import { LeaderboardTable } from '@/components/leaderboard/LeaderboardTable';
import { ThemeBadge } from '@/components/system/ThemeBadge';
import { KillSwitchGuard } from '@/components/system/KillSwitchGuard';

export default function AudienceLeaderboardCompetitionPage() {
  const params = useParams<{ competitionId: string }>();
  return (
    <KillSwitchGuard site="audience">
    <main className="min-h-[100dvh] overflow-x-hidden px-4 py-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="muted-label text-[#0A08AB]">Audience · Leaderboard</p>
            <h1 className="mt-2 font-display text-3xl md:text-4xl font-extrabold text-[#0D0F0E]">Top Competitors</h1>
            <p className="mt-2 truncate font-mono text-xs text-slate-500">{params.competitionId}</p>
          </div>
          <ThemeBadge />
        </div>
        <div className="mt-6 overflow-x-auto"><LeaderboardTable /></div>
      </div>
    </main>
    </KillSwitchGuard>
  );
}
