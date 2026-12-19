'use client';
import { LiveProviders } from '@/components/system/LiveProviders';
export default function AudienceLayout({ children }: { children: React.ReactNode }) {
  return <LiveProviders site="audience">{children}</LiveProviders>;
}
