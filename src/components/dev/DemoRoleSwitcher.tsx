'use client';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePathname, useRouter } from 'next/navigation';
import { DEMO_COMPETITION_ID, isDemoMode, resetDemoState } from '@/lib/demo/localSyncAdapter';
import { cn } from '@/lib/utils';

const ROLES = [
  { key: 'admin', label: 'Admin', icon: 'A', href: '/admin', tone: 'bg-rose-100 text-rose-600' },
  { key: 'quizmaster', label: 'Quizmaster', icon: 'Q', href: '/quizmaster', tone: 'bg-sky-100 text-sky-700' },
  { key: 'participant', label: 'Participant', icon: 'P', href: '/participant', tone: 'bg-[#EFF6FF] text-[#0A08AB]' },
  { key: 'audience', label: 'Audience', icon: 'U', href: `/audience?comp=${DEMO_COMPETITION_ID}`, tone: 'bg-emerald-100 text-emerald-700' },
  { key: 'stage', label: 'Stage', icon: 'S', href: `/stage/${DEMO_COMPETITION_ID}`, tone: 'bg-[#0D0F0E] text-white' },
] as const;

export function DemoRoleSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const onStage = pathname?.startsWith('/stage/');

  if (!isDemoMode()) return null;

  return (
    <div className={cn('fixed right-4 z-[120] flex flex-col items-end gap-2 transition-opacity', onStage && !open && 'opacity-20 hover:opacity-100')} style={{ bottom: 'max(1rem, calc(env(safe-area-inset-bottom) + 0.75rem))' }}>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="mb-1 w-[min(18rem,calc(100vw-2rem))] rounded-2xl bg-white/96 p-3 ring-1 ring-[#CBD5E1] shadow-2xl backdrop-blur"
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#0A08AB]">Demo mode</p>
                <p className="text-xs text-slate-500">Switch portals instantly</p>
              </div>
              <span className="rounded-full bg-white/5 px-2 py-1 text-[10px] text-slate-500">0 setup</span>
            </div>
            <div className="space-y-1">
              {ROLES.map((role) => (
                <div key={role.key} className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] px-2 py-1.5 ring-1 ring-[#CBD5E1]">
                  <button
                    onClick={() => { router.push(role.href); setOpen(false); }}
                    className="flex min-h-[40px] flex-1 items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold text-[#0D0F0E] hover:bg-[#F1F5F9]"
                  >
                    <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold', role.tone)}>{role.icon}</span>
                    {role.label}
                  </button>
                  <button
                    onClick={() => window.open(role.href, '_blank', 'noopener,noreferrer')}
                    title={`Open ${role.label} in a new tab`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-[#F1F5F9] hover:text-[#0D0F0E]"
                  >
                    â†—
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => { resetDemoState(); window.location.reload(); }}
              className="mt-3 w-full rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-600 ring-1 ring-[#CBD5E1] hover:bg-[#F1F5F9]"
            >
              Reset demo state
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-[46px] items-center gap-2 rounded-full bg-slate-950/90 px-4 text-sm font-semibold text-white ring-1 ring-[#CBD5E1] shadow-xl backdrop-blur hover:bg-slate-900"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </span>
        Demo portals
        <span className={cn('text-xs text-slate-500 transition-transform', open && 'rotate-180')}>â–²</span>
      </button>
    </div>
  );
}



