'use client';
import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '@/stores/useGameStore';
import { cn } from '@/lib/utils';

const CONFETTI_COLORS = ['#fbbf24', '#f472b6', '#34d399', '#60a5fa', '#f87171'];

export function Confetti({ count = 48 }: { count?: number }) {
  const pieces = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      id: i,
      left: (i * 37) % 100,
      delay: (i % 12) * 0.07,
      duration: 2.4 + (i % 7) * 0.18,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotate: (i * 47) % 360,
    })),
    [count],
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-[-12%] h-3 w-2 rounded-sm"
          style={{ left: `${p.left}%`, backgroundColor: p.color, rotate: p.rotate }}
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: '110vh', opacity: [0, 1, 1, 0] }}
          transition={{ duration: p.duration, delay: p.delay, ease: 'easeIn', repeat: Infinity, repeatDelay: 1.6 }}
        />
      ))}
    </div>
  );
}

export function PodiumReveal() {
  const leaderboard = useGameStore((s) => s.demoLeaderboard);
  const participants = useGameStore((s) => s.demoParticipants);

  const podium = useMemo(() => {
    const rows = leaderboard.length
      ? leaderboard
      : participants.map((p, i) => ({
          rank: i + 1, participantId: p.id, displayName: p.fullName, branchChurch: p.branchChurch,
          totalScore: p.totalScore, cumulativeCorrectResponseTimeMs: p.cumulativeCorrectResponseTimeMs,
          correctCount: 0, isDisqualified: false,
        }));
    return [...rows]
      .filter((r) => !r.isDisqualified)
      .sort((a, b) => b.totalScore - a.totalScore || a.cumulativeCorrectResponseTimeMs - b.cumulativeCorrectResponseTimeMs)
      .slice(0, 3);
  }, [leaderboard, participants]);

  const order = [1, 0, 2]; // 2nd Â· 1st Â· 3rd
  const heights = ['h-40 md:h-56', 'h-56 md:h-80', 'h-32 md:h-44'];

  return (
    <div className="relative w-full max-w-6xl">
      <Confetti />
      <motion.div
        aria-hidden
        className="absolute left-1/2 top-[-12rem] h-[28rem] w-[34rem] -translate-x-1/2 rounded-full bg-orange-300 opacity-20 blur-3xl"
        animate={{ opacity: [0.08, 0.22, 0.08], scale: [0.9, 1.15, 0.9] }}
        transition={{ duration: 2.6, repeat: Infinity }}
      />

      <div className="relative text-center">
        <p className="muted-label text-[#93C5FD]">Top 3 · Final standings</p>
        <h2 className="mt-3 font-display text-4xl font-extrabold text-white md:text-6xl">AFC LNA Champions</h2>
      </div>

      <div className="relative mt-10 flex items-end justify-center gap-3 md:gap-8">
        {order.map((position, idx) => {
          const entry = podium[position];
          if (!entry) return null;
          const place = position + 1;
          return (
            <motion.div
              key={entry.participantId}
              className="flex w-28 flex-col items-center md:w-56"
              initial={{ y: 90, opacity: 0, scale: 0.85 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 160, damping: 16, delay: idx * 0.18 }}
            >
              <div className="mb-3 text-center">
                <p className={cn('font-display text-3xl font-extrabold', place === 1 ? 'text-[#93C5FD]' : 'text-white')}>
                  {place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉'}
                </p>
                <p className="mt-1 truncate text-sm font-bold text-white md:text-lg">{entry.displayName}</p>
                <p className="hidden truncate text-xs text-slate-500 md:block">{entry.branchChurch}</p>
                <p className="mt-1 text-xs font-semibold text-slate-600">{entry.totalScore} pts</p>
              </div>
              <div className={cn(
                'flex w-full items-start justify-center rounded-t-2xl bg-white/20 pt-5 ring-1 ring-white/25',
                heights[position],
                place === 1 && 'shadow-lime ring-[#3B82F6]',
              )}>
                <motion.span
                  className="font-display text-5xl font-extrabold text-slate-500 md:text-7xl"
                  animate={place === 1 ? { scale: [1, 1.08, 1] } : {}}
                  transition={{ duration: 1.6, repeat: Infinity }}
                >
                  {place}
                </motion.span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}


