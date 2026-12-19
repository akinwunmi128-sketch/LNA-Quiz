'use client';
import { useGameStore } from '@/stores/useGameStore';
import type { ReactNode } from 'react';

export type Site = 'participant' | 'quizmaster' | 'audience' | 'stage' | 'admin';

export function KillSwitchGuard({ site, children }: { site: Site; children: ReactNode }) {
  const controls = useGameStore((s) => s.systemControls);
  if (site === 'admin') return <>{children}</>;
  const enabled =
    !controls ? true :
    site === 'participant' ? controls.participantSiteEnabled :
    site === 'quizmaster' ? controls.quizmasterSiteEnabled :
    site === 'audience' ? controls.audienceSiteEnabled :
    controls.stageSiteEnabled;

  if (enabled) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950 text-white p-6">
      <div className="max-w-xl text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/15 ring-1 ring-amber-400/40">
          <svg viewBox="0 0 24 24" className="h-10 w-10 text-amber-300" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86l-7.5 13A1 1 0 003.67 18h16.66a1 1 0 00.86-1.5l-7.5-13a1 1 0 00-1.74 0z"/></svg>
        </div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.3em] text-amber-300">AFC LNA Quiz</p>
        <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">Session Paused / Portal Disabled by Admin</h1>
        <p className="mt-5 text-slate-300 text-base md:text-lg">Please hold on. Your session state is preserved and this screen will clear automatically when access is restored.</p>
        <div className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-sm text-slate-200 ring-1 ring-white/10">
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          Waiting for admin
        </div>
      </div>
    </div>
  );
}
