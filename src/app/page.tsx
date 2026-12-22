import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-[100dvh] px-6 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] md:px-10 lg:px-16">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
          <section className="max-w-2xl">
            <p className="inline-flex rounded-full bg-[#0A08AB]/8 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.3em] text-[#0A08AB] ring-1 ring-[#0A08AB]/15">
              AFC LNA Quiz App
            </p>
            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-[#0D0F0E] md:text-6xl text-balance">
              Join the live audience quiz.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 md:text-lg">
              Follow the session, play along in real time, and support the competitors during the AFC LNA Conference.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/audience"
                className="inline-flex min-h-[56px] items-center justify-center rounded-2xl bg-[#0A08AB] px-7 py-3 text-base font-extrabold text-white shadow-[0_10px_24px_rgba(10,8,171,0.28)] ring-1 ring-[#070580] hover:bg-[#070580]"
              >
                Join as Audience
              </Link>
              <Link href="/create-event" className="font-bold text-[#0A08AB] underline">Create an event</Link>
              <p className="text-sm text-slate-500">Use the session code on screen if you were given one.</p>
            </div>
          </section>

          <section className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0] md:p-8">
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#2563EB]">Audience access</p>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-[#0D0F0E]">Enter with the session code</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Scan the QR on the projector, or open the audience page and confirm the competition code below.
            </p>
            <form action="/audience" method="get" className="mt-6 space-y-3">
              <label htmlFor="comp" className="block text-sm font-semibold text-[#0D0F0E]">Session code</label>
              <input
                id="comp"
                name="comp"
                defaultValue={process.env.NEXT_PUBLIC_COMPETITION_ID || ""}
                className="min-h-[56px] w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-[#0D0F0E] outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-[#DBEAFE]"
                placeholder="Enter event ID"
              />
              <button
                type="submit"
                className="inline-flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#0D0F0E] px-5 py-3 text-base font-extrabold text-white hover:bg-black"
              >
                Continue to Audience
              </button>
            </form>
            <p className="mt-4 text-xs leading-5 text-slate-500">
              Private operator and projector links are shared directly by the event team.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
