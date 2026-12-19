'use client';
import { useCallback } from 'react';
import { isDemoMode, publishDemoAction, type DemoAction } from '@/lib/demo/localSyncAdapter';
import { DEMO_COMPETITION_ID } from '@/lib/demo/mode';
import { useGameStore } from '@/stores/useGameStore';

export type LiveAction = DemoAction | 'QR_MODAL_TOGGLED';

export function useLiveAction() {
  const competitionId = useGameStore((s) => s.competitionId) ?? DEMO_COMPETITION_ID;

  return useCallback(async (
    action: LiveAction,
    payload: Record<string, unknown> = {},
    actorRole: 'admin' | 'quizmaster' | 'system' = 'quizmaster',
  ) => {
    if (isDemoMode()) {
      const demoAction = action === 'QR_MODAL_TOGGLED' ? 'QR_TOGGLED' : action;
      return publishDemoAction(demoAction, payload, actorRole);
    }

    const response = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, competitionId, payload }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Control action failed');
    if (data.event) useGameStore.getState().applyEvent(data.event);
    return data;
  }, [competitionId]);
}
