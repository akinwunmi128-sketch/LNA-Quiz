'use client';
import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { demoLogin, isDemoMode } from '@/lib/demo/localSyncAdapter';
import { DEMO_COMPETITION_ID } from '@/lib/demo/mode';
import { SiteTour } from '@/components/tour/SiteTour';

type Role = 'admin' | 'quizmaster' | 'participant' | 'audience';

function LoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get('next') || '/';
  const initialRole = (sp.get('role') as Role) || 'participant';
  const [role, setRole] = useState<Role>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<'pastor_rehearsal' | 'quiz_day_generated'>('pastor_rehearsal');
  const [competitionId, setCompetitionId] = useState(sp.get('comp') || DEMO_COMPETITION_ID);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = useMemo(() => ({ admin: 'Admin Login', quizmaster: 'Quizmaster Login', participant: 'Participant Login', audience: 'Audience Entry' }[role]), [role]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      if (isDemoMode()) {
        demoLogin(role, fullName || email || role, competitionId);
        const dest = role === 'admin' ? '/admin' : role === 'quizmaster' ? '/quizmaster' : role === 'audience' ? `/audience?comp=${encodeURIComponent(competitionId)}` : '/participant';
        router.push(next && next !== '/' ? next : dest);
        return;
      }
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, fullName, email, password, phase, competitionId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      router.push(next && next !== '/' ? next : (role === 'admin' ? '/admin' : role === 'quizmaster' ? '/quizmaster' : '/participant'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally { setLoading(false); }
  }

  return (
    <main className="min-h-screen px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:py-10">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-lg items-center">
        <div className="w-full rounded-[32px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0] md:p-8" data-tour="login-form">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2563EB]">AFC LNA Quiz App</p>
              <h1 className="mt-3 font-display text-3xl font-extrabold text-[#0D0F0E]">{title}</h1>
              <p className="mt-2 text-sm text-slate-500">
                {isDemoMode() ? 'Frontend demo mode: no backend needed. Your name is stored on this device only.' : 'Sign in with your assigned credentials.'}
              </p>
            </div>
            <SiteTour tourKey="login" />
          </div>
          {isDemoMode() && <div className="mt-4 rounded-2xl bg-[#EEF2FF] px-4 py-3 text-sm font-medium text-[#0A08AB] ring-1 ring-[#0A08AB]/20">Demo mode active � no .env or database required.</div>}
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block" data-tour="login-role">
              <span className="mb-1.5 block text-sm font-medium text-slate-600">Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 text-[#0D0F0E] ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB]">
                <option value="participant">Participant</option>
                <option value="quizmaster">Quizmaster</option>
                <option value="admin">Admin</option>
                <option value="audience">Audience</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-600">Full name</span>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 text-[#0D0F0E] ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB]" placeholder="Your name" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-600">Email {isDemoMode() && <span className="text-slate-400">(optional)</span>}</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 text-[#0D0F0E] ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB]" placeholder="you@example.com" />
            </label>
            {!isDemoMode() && (
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-600">Password</span>
                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required className="w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 text-[#0D0F0E] ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB]" />
              </label>
            )}
            {(role === 'participant' || role === 'quizmaster') && (
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-600">Password phase</span>
                <select value={phase} onChange={(e) => setPhase(e.target.value as typeof phase)} className="w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 text-[#0D0F0E] ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB]">
                  <option value="pastor_rehearsal">Pastor rehearsal password</option>
                  <option value="quiz_day_generated">Quiz-day generated password</option>
                </select>
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-600">Competition ID</span>
              <input value={competitionId} onChange={(e) => setCompetitionId(e.target.value)} className="w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 text-[#0D0F0E] ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB]" />
            </label>
            {error && <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200">{error}</p>}
            <button data-tour="login-submit" disabled={loading} className="min-h-[52px] w-full rounded-full bg-[#0A08AB] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60 shadow-glow">{loading ? 'Please wait...' : 'Continue'}</button>
          </form>
          <p className="mt-4 text-xs leading-5 text-slate-500">Audience play-along does not require a password. Session passwords are managed by admin in the real backend.</p>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <Link href="/" className="font-semibold text-[#0A08AB] underline decoration-[#0A08AB]/30 underline-offset-4">Back to home</Link>
            <Link href="/guide" className="font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-[#0A08AB]">User Guide</Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div className="p-8 text-slate-500">Loading�</div>}><LoginInner /></Suspense>;
}
