'use client';
import { LiveProviders } from '@/components/system/LiveProviders';
export default function ParticipantLayout({ children }: { children: React.ReactNode }) {
  return <LiveProviders site="participant">{children}</LiveProviders>;
}
