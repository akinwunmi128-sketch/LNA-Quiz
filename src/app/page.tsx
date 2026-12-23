import Link from "next/link";
import { SiteTour } from "@/components/tour/SiteTour";

export default function Home() {
  return (
    <main className="min-h-[100dvh] px-6 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] md:px-10 lg:px-16">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
          <section className="max-w-2xl" data-tour="home-hero">
            <div className="flex flex-wrap items-center gap-3">
              <p className="inline-flex rounded-full bg-[#0A08AB]/8 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.3em] text-[#0A08AB] ring-1 ring-[#0A08AB]/15">
                AFC LNA Quiz App
              </p>
              <SiteTour tourKey="home" />
            </div>
            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-[#0D0F0E] md:text-6xl text-balance">
              Join the live audience quiz.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 md:text-lg">
              Follow the session, play along in real time, and support the competitors during the AFC LNA Conference.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/audience?comp=afc-lna-conference-day-1"
                data-tour="home-join-audience"
                className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-[#0A08AB] px-8 py-4 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(10,8,171,0.22)] transition hover:-translate-y-0.5 hover:bg-[#09079A]"
              >
                Join audience
              </Link>
              <Link
                href="/login?next=/participant"
                data-tour="home-sign-in"
                className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-white px-8 py-4 text-sm font-semibold text-[#0A08AB] ring-1 ring-[#0A08AB]/20 transition hover:bg-[#F4F6FF]"
              >
                Sign in
              </Link>
              <Link href="/guide" data-tour="home-guide-link" className="text-sm font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-[#0A08AB]">
                User Guide
              </Link>
            </div>
          </section>

          <section className="rounded-[32px] bg-white/90 p-7 shadow-[0_24px_60px_rgba(15,23,42,0.08)] ring-1 ring-[#E2E8F0] backdrop-blur">
            <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2563EB]">What you can do</p>
            <div className="mt-5 space-y-4 text-sm leading-7 text-slate-600">
              <p><span className="font-semibold text-[#0D0F0E]">Audience:</span> join the session, answer live questions, and watch the leaderboard.</p>
              <p><span className="font-semibold text-[#0D0F0E]">Participants:</span> sign in to access your competition screen.</p>
              <p><span className="font-semibold text-[#0D0F0E]">Quizmaster/Admin:</span> sign in to manage and run the live session.</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
