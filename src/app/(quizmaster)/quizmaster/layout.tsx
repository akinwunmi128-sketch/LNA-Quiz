'use client';
import { LiveProviders } from '@/components/system/LiveProviders';
export default function QuizmasterLayout({ children }: { children: React.ReactNode }) {
  return <LiveProviders site="quizmaster">{children}</LiveProviders>;
}
