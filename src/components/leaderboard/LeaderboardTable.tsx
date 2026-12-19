"use client";
import { motion } from "framer-motion";
import { useGameStore } from "@/stores/useGameStore";
import { cn } from "@/lib/utils";

export function LeaderboardTable({ compact = false }: { compact?: boolean }) {
  const rows = useGameStore((s) => s.demoLeaderboard);
  const sorted = [...rows].sort((a, b) => a.rank - b.rank);

  return (
    <div className="overflow-hidden rounded-[28px] bg-white shadow-card ring-1 ring-[#E2E8F0]">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Overall standings</p>
        <p className="text-xs text-slate-500">Tie-break: fastest correct response</p>
      </div>
      {sorted.length === 0 && <p className="p-6 text-sm text-slate-500">Waiting for the scoreboard…</p>}
      <ul className="divide-y divide-[#E2E8F0]/70">
        {sorted.map((row, idx) => (
          <motion.li
            key={row.participantId}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.05 }}
            className={cn("flex items-center gap-3 px-5 py-3.5", row.rank === 1 && "bg-[#EEF2FF]/60")}
          >
            <span className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-extrabold",
              row.rank === 1 ? "bg-[#0A08AB] text-white shadow-lime" : row.rank <= 3 ? "bg-[#F4F6F9] text-[#0D0F0E]" : "bg-slate-100 text-slate-500",
            )}>
              {row.rank}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-[#0D0F0E]">{row.displayName}</p>
              {!compact && <p className="truncate text-xs text-slate-500">{row.branchChurch}</p>}
            </div>
            <div className="text-right">
              <p className="font-display text-xl font-extrabold text-[#0D0F0E] tabular-nums">{row.totalScore}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">points</p>
            </div>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

