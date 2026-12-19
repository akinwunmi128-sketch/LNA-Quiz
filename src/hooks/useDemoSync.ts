'use client';
import { useEffect } from 'react';
import { readDemoSnapshot, subscribeDemoSync } from '@/lib/demo/localSyncAdapter';
import { isDemoMode } from '@/lib/demo/mode';
import { useGameStore } from '@/stores/useGameStore';

/** Hydrates the local demo snapshot and keeps every open portal tab in lockstep. */
export function useDemoSync() {
  useEffect(() => {
    if (!isDemoMode()) return;
    const hydrate = useGameStore.getState().hydrateDemoSnapshot;
    hydrate(readDemoSnapshot());
    return subscribeDemoSync((snapshot) => hydrate(snapshot));
  }, []);
}
