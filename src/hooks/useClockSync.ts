'use client';
import { useEffect } from 'react';
import { computeClockOffset } from '@/lib/time/clockSync';
import { useGameStore } from '@/stores/useGameStore';

export function useClockSync(enabled = true) {
  const setClockOffset = useGameStore((s) => s.setClockOffset);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const sample = async () => {
      const samples: Array<{ t0: number; t1: number; t2: number }> = [];
      for (let i = 0; i < 3; i++) {
        const t0 = Date.now();
        try {
          const res = await fetch('/api/time', { cache: 'no-store' });
          const t2 = Date.now();
          const data = await res.json();
          const t1 = typeof data.serverTs === 'number' ? data.serverTs : new Date(data.serverTs).getTime();
          if (!Number.isNaN(t1)) samples.push({ t0, t1, t2 });
        } catch {
          // offline: keep previous offset
        }
      }
      if (!cancelled && samples.length) {
        const { offsetMs, rttMs } = computeClockOffset(samples);
        setClockOffset(offsetMs, rttMs);
      }
    };
    sample();
    const id = setInterval(sample, 60000);
    return () => { cancelled = true; clearInterval(id); };
  }, [enabled, setClockOffset]);
}
