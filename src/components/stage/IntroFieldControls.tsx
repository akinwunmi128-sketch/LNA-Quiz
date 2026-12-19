'use client';
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M4.5 10.5 8.2 14 15.5 6.5" />
    </svg>
  );
}
import { useLiveAction } from '@/hooks/useLiveAction';
import { useGameStore } from '@/stores/useGameStore';
import { cn } from '@/lib/utils';
import type { IntroVisibleFields } from '@/types/domain';

const FIELD_LABELS: Array<[keyof IntroVisibleFields, string]> = [
  ['fullName', 'Full name'],
  ['branchChurch', 'Branch church'],
  ['school', 'School'],
  ['occupationSkills', 'Occupation / skills'],
  ['futureAmbition', 'Future ambition'],
  ['spiritualAmbition', 'Spiritual ambition'],
  ['christianExperiences', 'Christian experiences'],
  ['factAboutMe', 'Fact about me'],
  ['lifePhilosophy', 'Life philosophy'],
  ['profileImageUrl', 'Profile image'],
  ['dateOfBirth', 'Date of birth'],
  ['email', 'Email'],
  ['phoneNumber', 'Phone number'],
];

export function IntroFieldControls({ compact = false }: { compact?: boolean }) {
  const fields = useGameStore((s) => s.systemControls?.introVisibleFields);
  const run = useLiveAction();

  const toggle = (key: keyof IntroVisibleFields) => {
    const next = { ...(fields ?? {}), [key]: !(fields?.[key] ?? false) };
    void run('INTRO_FIELDS_UPDATED', { fields: next }, 'quizmaster');
  };

  return (
    <div className="rounded-[28px] bg-white p-5 shadow-card ring-1 ring-[#CBD5E1]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0D0F0E]">Intro spotlight fields</h3>
          <p className="mt-1 text-xs text-slate-500">Stage cards update instantly as you toggle.</p>
        </div>
        <span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-semibold text-[#0A08AB] ring-1 ring-[#0A08AB]/20">LIVE</span>
      </div>
      <div className={cn('mt-4 grid gap-2', compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3')}>
        {FIELD_LABELS.map(([key, label]) => {
          const checked = fields?.[key] ?? false;
          return (
            <button
              key={key}
              onClick={() => toggle(key)}
              aria-pressed={checked}
              className={cn(
                'flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs ring-1 transition',
                checked
                  ? 'bg-[#EEF2FF] text-[#0D0F0E] font-semibold ring-[#0A08AB]/30'
                  : 'bg-white text-slate-500 ring-[#E2E8F0] hover:bg-[#F4F6F9]',
              )}
            >
              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
                  checked ? 'border-[#0A08AB] bg-[#0A08AB] text-white' : 'border-gray-300 bg-white text-transparent',
                )}
              >
                <CheckIcon className="h-3.5 w-3.5" />
              </span>
              {label}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-slate-500">PII fields are off by default and never shown on the projector.</p>
    </div>
  );
}
