'use client';
import { useDemoSync } from '@/hooks/useDemoSync';
import { ThemeScope } from '@/components/system/ThemeScope';
import { DemoRoleSwitcher } from '@/components/dev/DemoRoleSwitcher';

export function AppShell({ children }: { children: React.ReactNode }) {
  useDemoSync();
  return (
    <>
      <ThemeScope />
      {children}
      <DemoRoleSwitcher />
    </>
  );
}
