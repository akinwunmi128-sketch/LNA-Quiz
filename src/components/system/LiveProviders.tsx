'use client';
import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useRealtimeGame } from '@/hooks/useRealtimeGame';
import { KillSwitchGuard } from '@/components/system/KillSwitchGuard';

function LiveProvidersInner({ site, children, fallbackCompetitionId = 'demo-competition' }: { site: 'participant'|'audience'|'quizmaster'|'admin'|'stage'; children: React.ReactNode; fallbackCompetitionId?: string; }) {
  const params = useParams<{ competitionId?: string }>();
  const search = useSearchParams();
  const competitionId = params?.competitionId || search?.get('comp') || fallbackCompetitionId;
  const presenceRole = site === 'admin' ? 'admin' : site;
  const userId = typeof window !== 'undefined'
    ? (localStorage.getItem('afc_presence_user_id') || (() => { const id = crypto.randomUUID(); localStorage.setItem('afc_presence_user_id', id); return id; })())
    : undefined;
  useRealtimeGame(competitionId, userId ? { role: presenceRole, userId } : undefined);
  return <KillSwitchGuard site={site}>{children}</KillSwitchGuard>;
}

export function LiveProviders(props: { site: 'participant'|'audience'|'quizmaster'|'admin'|'stage'; children: React.ReactNode; fallbackCompetitionId?: string; }) {
  return <Suspense fallback={null}><LiveProvidersInner {...props} /></Suspense>;
}

