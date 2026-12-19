export function computeClockOffset(samples: Array<{ t0: number; t1: number; t2: number }>) {
  if (!samples.length) return { offsetMs: 0, rttMs: 0 };
  const scored = samples
    .map((s) => ({ offsetMs: ((s.t1 - s.t0) + (s.t1 - s.t2)) / 2, rttMs: s.t2 - s.t0 }))
    .sort((a, b) => a.rttMs - b.rttMs);
  const best = scored.slice(0, Math.min(5, scored.length));
  const mid = Math.floor(best.length / 2);
  const offsetMs = best.length % 2 ? best[mid].offsetMs : (best[mid - 1].offsetMs + best[mid].offsetMs) / 2;
  return { offsetMs, rttMs: best[mid].rttMs };
}

export function serverNow(offsetMs: number) { return Date.now() + offsetMs; }

export function remainingMs(timerEndTimestampUtc: string | null | undefined, offsetMs: number) {
  if (!timerEndTimestampUtc) return 0;
  return Math.max(0, new Date(timerEndTimestampUtc).getTime() - serverNow(offsetMs));
}
