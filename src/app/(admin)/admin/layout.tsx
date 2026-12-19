'use client';
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // Admin is master control; do not lock admin behind participant/quizmaster/audience kill switches.
  return <>{children}</>;
}
