"use client";
import { useDemoSync } from "@/hooks/useDemoSync";
import { ThemeScope } from "@/components/system/ThemeScope";
import { DemoRoleSwitcher } from "@/components/dev/DemoRoleSwitcher";

import { isConvexConfigured } from "@/lib/demo/mode";
import { LivePortal } from "@/components/live/LivePortal";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (isConvexConfigured())
    return !/^\/(admin|quizmaster|participants?|audience|stage|login)(\/|$)/.test(
      path,
    ) ? (
      <>{children}</>
    ) : (
      <Suspense fallback={<p>Connecting…</p>}>
        <LivePortal key={path} path={path}>
          {children}
        </LivePortal>
      </Suspense>
    );
  return <DemoShell>{children}</DemoShell>;
}
function DemoShell({ children }: { children: React.ReactNode }) {
  useDemoSync();
  return (
    <>
      <ThemeScope />
      {children}
      <DemoRoleSwitcher />
    </>
  );
}
