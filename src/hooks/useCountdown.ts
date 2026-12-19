'use client';
import { useEffect, useState } from 'react';
import { remainingMs } from '@/lib/time/clockSync';
import { useGameStore } from '@/stores/useGameStore';
import { formatClock } from '@/lib/utils';

export function useCountdown(timerEndTimestamp?: string | null, isRunning?: boolean) {
  const offsetMs = useGameStore((s) => s.clockOffsetMs);
  const frozenMs = useGameStore((s) => s.gameState?.timerRemainingMsAtStop ?? null);
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!timerEndTimestamp || !isRunning) { setMs(frozenMs ?? 0); return; }
    let raf = 0;
    const tick = () => {
      setMs(remainingMs(timerEndTimestamp, offsetMs));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [timerEndTimestamp, isRunning, offsetMs, frozenMs]);
  return { remainingMs: ms, clock: formatClock(ms), isExpired: ms <= 0 };
}
