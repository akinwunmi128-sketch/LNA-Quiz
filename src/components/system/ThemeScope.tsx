'use client';
import { useEffect } from 'react';
import { useGameStore } from '@/stores/useGameStore';

/** Applies the live event theme to the whole document so every portal repaints together. */
export function ThemeScope() {
  const theme = useGameStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
  }, [theme]);
  return null;
}
