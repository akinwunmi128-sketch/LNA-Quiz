'use client';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '@/stores/useGameStore';
import type { IntroVisibleFields, ParticipantProfile } from '@/types/domain';

const FIELD_ROWS: Array<[keyof IntroVisibleFields, string]> = [
  ['branchChurch', 'Branch church'],
  ['school', 'School'],
  ['occupationSkills', 'Occupation & skills'],
  ['futureAmbition', 'Future ambition'],
  ['spiritualAmbition', 'Spiritual ambition'],
  ['christianExperiences', 'Christian experiences'],
  ['factAboutMe', 'Fact about me'],
  ['lifePhilosophy', 'Life philosophy'],
];

function initials(name: string) {
  return name.split(/s+/).slice(0, 2).map((n) => n[0]).join('').toUpperCase();
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-6 border-b border-white/15 pb-2 last:border-0">
      <span className="muted-label shrink-0 pt-1 text-white/60">{label}</span>
      <span className="max-w-xl text-right text-lg font-medium text-white md:text-xl">{value}</span>
    </div>
  );
}

export function ParticipantIntroSpotlight({ intervalMs = 4200 }: { intervalMs?: number }) {
  const participants = useGameStore((s) => s.demoParticipants);
  const fields = useGameStore((s) => s.systemControls?.introVisibleFields);
  const introSpotlight = useGameStore((s) => s.introSpotlight);
  const setIntroSpotlight = useGameStore((s) => s.setIntroSpotlight);

  const total = participants.length;
  const safeIndex = total > 0 ? ((introSpotlight.index % total) + total) % total : 0;
  const paused = introSpotlight.paused;

  useEffect(() => {
    if (paused || total < 2) return;
    const id = window.setInterval(() => {
      const current = useGameStore.getState().introSpotlight;
      const count = useGameStore.getState().demoParticipants.length;
      if (current.paused || count < 2) return;
      useGameStore.getState().setIntroSpotlight({ index: (current.index + 1) % count });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [paused, total, intervalMs]);

  useEffect(() => {
    if (total === 0) return;
    if (introSpotlight.index !== safeIndex) setIntroSpotlight({ index: safeIndex });
  }, [introSpotlight.index, safeIndex, setIntroSpotlight, total]);

  const participant: ParticipantProfile | undefined = participants[safeIndex];
  if (!participant) return null;
  const visible = (key: keyof IntroVisibleFields) => fields?.[key] ?? false;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 200, damping: 24 }}
      className="relative w-full max-w-6xl overflow-hidden rounded-[2rem] bg-white/10 p-7 shadow-[0_24px_64px_rgba(0,0,0,0.45)] ring-1 ring-white/20 backdrop-blur md:p-12"
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#2563EB] opacity-20 blur-3xl"
        animate={{ scale: [1, 1.25, 1], opacity: [0.10, 0.22, 0.10] }}
        transition={{ duration: 4, repeat: Infinity }}
      />
      <div className="relative mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#BFDBFE]">Competitor spotlight</p>
        <div className="flex items-center gap-2">
          {paused && <span className="rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] text-amber-200 ring-1 ring-amber-300/30">PAUSED</span>}
          <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/80 ring-1 ring-white/15">{total ? safeIndex + 1 : 0} / {total}</span>
        </div>
      </div>

      <div className="relative flex flex-col gap-8 md:flex-row md:items-center">
        <div className="shrink-0">
          <AnimatePresence mode="wait">
            {visible('profileImageUrl') && participant.profileImageUrl ? (
              <motion.img
                key={`photo-${participant.id}`}
                src={participant.profileImageUrl}
                alt=""
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 180, damping: 18 }}
                className="h-44 w-44 rounded-full object-cover ring-4 ring-[#3B82F6]/70 md:h-56 md:w-56"
              />
            ) : (
              <motion.div
                key={`initials-${participant.id}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 180, damping: 18 }}
                className="flex h-44 w-44 items-center justify-center rounded-full bg-[#0A08AB]/35 font-display text-5xl font-extrabold text-white ring-4 ring-white/15 md:h-56 md:w-56"
              >
                {initials(participant.fullName)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={participant.id}
              initial={{ opacity: 0, x: 60, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -60, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 190, damping: 22 }}
            >
              {visible('fullName') && (
                <h2 className="font-display text-4xl font-extrabold tracking-tight text-white md:text-6xl">{participant.fullName}</h2>
              )}
              <div className="mt-6 space-y-2">
                {FIELD_ROWS.filter(([key]) => visible(key)).map(([key, label]) => {
                  const value = String(participant[key] ?? '').trim();
                  return value ? <ProfileRow key={key} label={label} value={value} /> : null;
                })}
                {visible('dateOfBirth') && participant.dateOfBirth && <ProfileRow label="Date of birth" value={participant.dateOfBirth} />}
                {visible('email') && participant.email && <ProfileRow label="Email" value={participant.email} />}
                {visible('phoneNumber') && participant.phoneNumber && <ProfileRow label="Phone" value={participant.phoneNumber} />}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-center gap-2">
        {participants.map((p, i) => (
          <span
            key={p.id}
            aria-hidden="true"
            className={i === safeIndex ? 'h-2 w-10 rounded-full bg-[#3B82F6] transition-all' : 'h-2 w-2 rounded-full bg-white/30 transition-all'}
          />
        ))}
      </div>
    </motion.div>
  );
}
