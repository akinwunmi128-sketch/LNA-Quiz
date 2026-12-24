"use client";
import { motion } from "framer-motion";
import { useGameStore } from "@/stores/useGameStore";
import { cn } from "@/lib/utils";

type Props = {
  variant?: "stage" | "light";
  title?: string;
  max?: number;
  className?: string;
};

/** Horizontal live standings strip: rank, name, and current score side by side. */
export function LiveLeaderboardStrip({
  variant = "light",
  title = "Live leaderboard",
  max = 12,
  className,
}: Props) {
  const rows = useGameStore((s) => s.demoLeaderboard);
  const sorted = [...rows]
    .filter((row) => !row.isDisqualified)
    .sort((a, b) => a.rank - b.rank || b.totalScore - a.totalScore || a.cumulativeCorrectResponseTimeMs - b.cumulativeCorrectResponseTimeMs)
    .slice(0, max);

  const stage = variant === "stage";

  return (
    <section
      aria-label={title}
      className={cn(
        "w-full max-w-full overflow-hidden rounded-3xl",
        stage ? "bg-[#0A08AB]/20 ring-1 ring-[#3B82F6]/40 backdrop-blur" : "bg-white shadow-card ring-1 ring-[#E2E8F0]",
        className,
      )}
    >
      <div className={cn(
        "flex items-center justify-between gap-3 px-4 py-2 sm:px-5",
        stage ? "border-b border-white/10" : "border-b border-[#E2E8F0]",
      )}>
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("h-2 w-2 shrink-0 rounded-full", stage ? "bg-[#60A5FA]" : "bg-[#0A08AB]")} />
          <p className={cn("truncate text-[11px] font-extrabold uppercase tracking-[0.2em]", stage ? "text-[#BFDBFE]" : "text-[#0A08AB]")}>
            {title}
          </p>
        </div>
        <span className={cn("shrink-0 text-[10px] font-bold uppercase tracking-[0.14em]", stage ? "text-white/60" : "text-slate-400")}>
          Rank · Name · Points
        </span>
      </div>

      {sorted.length === 0 ? (
        <p className={cn("px-4 py-3 text-xs", stage ? "text-white/70" : "text-slate-500")}>
          Waiting for competitors to join…
        </p>
      ) : (
        <div className="overflow-x-auto overscroll-x-contain">
          <ul className="flex w-max min-w-full items-stretch gap-2 p-2.5 sm:gap-3 sm:p-3">
            {sorted.map((row) => (
              <motion.li
                key={row.participantId}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex min-w-[148px] flex-1 items-center gap-2.5 rounded-2xl px-3 py-2 sm:min-w-[176px] sm:px-3.5 sm:py-2.5",
                  stage
                    ? row.rank === 1
                      ? "bg-[#0A08AB] ring-1 ring-[#60A5FA]"
                      : "bg-white/10 ring-1 ring-white/15"
                    : row.rank === 1
                      ? "bg-[#EEF2FF] ring-1 ring-[#BFDBFE]"
                      : "bg-[#F8FAF9] ring-1 ring-[#E2E8F0]",
                )}
              >
                <span className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums sm:h-9 sm:w-9 sm:text-sm",
                  stage
                    ? row.rank === 1 ? "bg-white text-[#0A08AB]" : "bg-[#0A08AB] text-white"
                    : row.rank === 1 ? "bg-[#0A08AB] text-white" : "bg-white text-[#0D0F0E] ring-1 ring-[#E2E8F0]",
                )}>
                  {row.rank}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-xs font-bold sm:text-sm", stage ? "text-white" : "text-[#0D0F0E]")}>
                    {row.displayName}
                  </p>
                  <p className={cn("text-[10px] font-bold uppercase tracking-[0.12em]", stage ? "text-white/60" : "text-slate-400")}>
                    points
                  </p>
                </div>
                <p className={cn("font-display text-lg font-extrabold tabular-nums sm:text-xl", stage ? "text-white" : "text-[#0A08AB]")}>
                  {row.totalScore}
                </p>
              </motion.li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
