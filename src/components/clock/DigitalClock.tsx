"use client";
import { useCountdown } from "@/hooks/useCountdown";
import { useGameStore } from "@/stores/useGameStore";
import { cn } from "@/lib/utils";

export function DigitalClock({ className, size = "md" }: { className?: string; size?: "md" | "lg" | "xl" }) {
  const gameState = useGameStore((s) => s.gameState);
  const controls = useGameStore((s) => s.systemControls);
  const { clock, remainingMs, isExpired } = useCountdown(gameState?.timerEndTimestamp, gameState?.isTimerRunning);
  if (!controls?.globalClockEnabled) return null;

  const stopped = gameState?.isTimerRunning === false && gameState?.timerRemainingMsAtStop != null;
  const sizeCls = size === "xl" ? "text-7xl md:text-9xl" : size === "lg" ? "text-5xl md:text-7xl" : "text-3xl md:text-4xl";
  const tone = stopped
    ? "text-rose-500"
    : isExpired || remainingMs <= 5_000
      ? "text-rose-500 animate-pulse"
      : remainingMs <= 10_000
        ? "text-amber-500"
        : "text-emerald-500";

  return (
    <div
      className={cn("font-mono tabular-nums font-extrabold tracking-tight leading-none", sizeCls, tone, className)}
      aria-live="polite"
      aria-label={`Time remaining ${clock}`}
    >
      {clock}
    </div>
  );
}
