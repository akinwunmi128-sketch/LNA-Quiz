'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'getting-started', label: 'Getting started' },
  { id: 'how-quiz-works', label: 'How the quiz works' },
  { id: 'walkthrough', label: 'Page walkthrough' },
  { id: 'stage', label: 'Stage screen' },
  { id: 'question-upload', label: 'Question .md format' },
  { id: 'scoring', label: 'Scoring & calculations' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'issues', label: 'Flagging issues' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
] as const;

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="scroll-mt-24 font-display text-2xl font-extrabold tracking-tight text-[#0D0F0E]">{children}</h2>;
}
function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-6 font-display text-lg font-bold text-[#0D0F0E]">{children}</h3>;
}
function P({ children }: { children: React.ReactNode }) { return <p className="mt-3 text-sm leading-7 text-slate-700">{children}</p>; }
function Ul({ items }: { items: React.ReactNode[] }) {
  return <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-slate-700">{items.map((it, i) => <li key={i}>{it}</li>)}</ul>;
}
function Card({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-[#E2E8F0]">{children}</div>;
}
function Code({ children }: { children: string }) {
  return <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-2xl bg-[#0F172A] p-4 text-xs leading-6 text-slate-100 ring-1 ring-slate-800"><code>{children}</code></pre>;
}

export default function GuidePage() {
  const [active, setActive] = useState<string>('overview');
  const go = (id: string) => {
    setActive(id);
    if (typeof document !== 'undefined') document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const quick = useMemo(() => SECTIONS, []);

  return (
    <main className="min-h-[100dvh] bg-white px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8 print:bg-white print:px-0 print:py-0">
      <style>{`@media print { .no-print { display: none !important; } .print-break { break-before: page; } body { background: white !important; } a[href]:after { content: ''; } }`}</style>
      <div className="mx-auto max-w-5xl">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2563EB]">AFC LNA Quiz App</p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0D0F0E] md:text-4xl">User Guide</h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">Simple instructions for everyone using the quiz app: audience, participants, quizmasters, admins, and the stage screen operator.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => window.print()} className="inline-flex min-h-[44px] items-center rounded-full bg-[#0A08AB] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110">Print / Save as PDF</button>
            <Link href="/" className="inline-flex min-h-[44px] items-center rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0A08AB] ring-1 ring-[#0A08AB]/20 hover:bg-[#EEF2FF]">Back to app</Link>
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav className="no-print lg:sticky lg:top-4 lg:self-start">
            <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-[#E2E8F0]">
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-slate-500">Quick jump</p>
              <div className="mt-3 flex flex-wrap gap-2 lg:flex-col">
                {quick.map((s) => (
                  <button key={s.id} onClick={() => go(s.id)} className={("text-left rounded-xl px-3 py-2 text-sm font-semibold transition " + (active === s.id ? "bg-[#0A08AB] text-white" : "bg-white text-slate-700 ring-1 ring-[#E2E8F0] hover:bg-[#EEF2FF]"))}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </nav>

          <div className="space-y-10">
            <section>
              <H2 id="overview">Overview</H2>
              <P>The AFC LNA Quiz App runs live quiz sessions for a competition. It supports four roles: <strong>Audience</strong> (play along), <strong>Participant</strong> (compete), <strong>Quizmaster</strong> (run the live questions), and <strong>Admin</strong> (set up and control everything). There is also a <strong>Stage</strong> screen for the projector.</P>
              <Card>
                <Ul items={[
                  <>The app works in <strong>demo mode</strong> when no backend is connected. In demo mode, sign-in and quiz state are saved on this device/browser and synced across open tabs.</>,
                  <>Live actions (start timer, reveal answer, next question, theme, QR, etc.) update the shared game state so participant/audience/stage views react.</>,
                  <>The “Guide me” button on each page gives a short tour. This page is the full manual.</>,
                ]} />
              </Card>
            </section>

            <section>
              <H2 id="getting-started">Getting started</H2>
              <H3>Audience (no password)</H3>
              <Ul items={[
                <>Open the home page and tap <strong>Join audience</strong>, or go to <strong>/audience</strong>.</>,
                <>Enter a display name and tap <strong>Join</strong>.</>,
                <>Stay on the Play tab to answer live questions. Switch to Leaderboard to see standings.</>,
              ]} />
              <H3>Participant / Quizmaster / Admin</H3>
              <Ul items={[
                <>Open <strong>Sign in</strong> (or go to <strong>/login</strong>).</>,
                <>Choose your role, enter your name, and set the Competition ID (default: <code>afc-lna-conference-day-1</code>).</>,
                <>Participants/quizmasters can choose a password phase (Pastor rehearsal or Quiz-day generated). In demo mode, no real password check is required.</>,
                <>Tap <strong>Continue</strong> to open your dashboard.</>,
              ]} />
            </section>

            <section>
              <H2 id="how-quiz-works">How the quiz works (live flow)</H2>
              <Ul items={[
                <>The <strong>Quizmaster</strong> selects the active session/question and presses <strong>Start timer</strong>. The question becomes active and submissions open.</>,
                <>Participants and audience see the question and a countdown timer. They submit before time ends.</>,
                <>The Quizmaster presses <strong>Stop + reveal</strong> (or time runs out) to lock answers and show the correct answer.</>,
                <>The Quizmaster presses <strong>Next question</strong> to move on. The stage screen follows the same live state.</>,
                <>The <strong>Leaderboard</strong> updates from scores. Admin can also make manual score adjustments.</>,
              ]} />
              <Card>
                <P><strong>Timer:</strong> the timer is based on the question/session duration (seconds). The app shows a live countdown (mm:ss). When it reaches 0, the question is treated as expired for submissions.</P>
              </Card>
            </section>

            <section>
              <H2 id="walkthrough">Complete UI walkthrough (every role/page)</H2>

              <H3>Home (<code>/</code>)</H3>
              <Ul items={[
                <><strong>Join audience</strong> — opens the audience play-along page.</>,
                <><strong>Sign in</strong> — opens the login page for participant/quizmaster/admin.</>,
                <><strong>Guide me</strong> — short tour for this page. <strong>User Guide</strong> — opens this manual.</>,
              ]} />

              <H3>Login (<code>/login</code>)</H3>
              <Ul items={[
                <><strong>Role</strong> — choose Admin, Quizmaster, Participant, or Audience.</>,
                <><strong>Full name / Email</strong> — your identity (email optional in demo mode).</>,
                <><strong>Password phase</strong> (participant/quizmaster) — rehearsal or quiz-day generated.</>,
                <><strong>Competition ID</strong> — which competition to join.</>,
                <><strong>Continue</strong> — saves a local demo session and routes you to the correct dashboard.</>,
              ]} />

              <H3>Admin (<code>/admin</code>)</H3>
              <Ul items={[
                <><strong>Sessions &amp; rounds</strong> — create/switch sessions, edit round name/type/duration, set active round.</>,
                <><strong>Participant passwords</strong> — generate rehearsal/quiz-day passwords (demo display) for the active session.</>,
                <><strong>Kill switches / controls</strong> — enable/disable participant, quizmaster, audience, and stage sites; toggle features (clock, audience play-along, QR join, profile edits, submissions, malpractice reporting, etc.).</>,
                <><strong>Theme</strong> — switch Standard / Easter / Christmas theme.</>,
                <><strong>QR / Stage</strong> — show QR on stage, open audience QR modal, trigger stage animations.</>,
                <><strong>Intro spotlight</strong> — choose which participant profile fields are visible on the stage intro card (PII off by default).</>,
                <><strong>People / reports</strong> — view participants, approve/reject photo requests, review issue reports, apply manual score adjustments.</>,
              ]} />

              <H3>Quizmaster (<code>/quizmaster</code>)</H3>
              <Ul items={[
                <><strong>Top status</strong> — connection badge, theme, digital clock, and session info.</>,
                <><strong>Question controls</strong> — pick a question, <strong>Start timer</strong>, <strong>Stop + reveal</strong>, <strong>Next question</strong>. Shows answer/submission progress.</>,
                <><strong>Active round tools</strong> — switch round type (Speed/Accuracy, Pick-a-Number grid, Bonus steal, Rapid Fire 60s, Tie-breaker). Pick-a-number lets you mark claimed numbers. Rapid fire gives start/stop and correct/wrong/skip counters. Bonus steal awards 500 points.</>,
                <><strong>Score adjustment</strong> — manually add/subtract points for a participant with a reason (audit trail in demo state).</>,
                <><strong>Question import</strong> — upload a question file (.md/.docx/.pdf/.txt) for the active session, preview, then import/replace.</>,
                <><strong>Intro field controls</strong> — toggle which intro fields show on stage.</>,
              ]} />

              <H3>Participant (<code>/participant</code>)</H3>
              <Ul items={[
                <><strong>Header</strong> — shows your name, session, connection/clock, and Guide me.</>,
                <><strong>Question area</strong> — shows the active question and options/input. Submit your answer while the timer is running.</>,
                <><strong>Answer reveal</strong> — when revealed, the correct answer (and explanation, if any) is shown.</>,
                <><strong>Your score</strong> — your points and rank.</>,
                <><strong>My profile</strong> — opens your profile page. <strong>Flag issues</strong> — quietly report a problem.</>,
              ]} />

              <H3>Participant profile (<code>/participant/profile</code>)</H3>
              <Ul items={[
                <><strong>Profile photo</strong> — upload an image; it is compressed to WebP (max ~500 KB) before saving.</>,
                <><strong>Profile fields</strong> — name, contact, church/school, ambitions, experiences, etc. Some fields are PII and are hidden from stage/public by default.</>,
                <><strong>Save profile</strong> — saves your details (demo/local behavior). Admin can disable profile edits.</>,
              ]} />

              <H3>Audience (<code>/audience</code>)</H3>
              <Ul items={[
                <><strong>Join</strong> — enter a display name to join (no password).</>,
                <><strong>Play tab</strong> — answer the live question (options, true/false, or text input depending on question). Shows timer and reveal.</>,
                <><strong>Leaderboard tab</strong> — shows competitor standings (play-along is separate from competitor scores).</>,
                <><strong>Flag an issue</strong> — send a quiet report to organisers.</>,
              ]} />

              <H3>Audience leaderboard (<code>/audience/leaderboard</code> and <code>/audience/leaderboard/[competitionId]</code>)</H3>
              <Ul items={[
                <>Shows the top competitors and scores for the audience to view.</>,
                <>The competition-specific URL shows the competition ID and the same standings table.</>,
                <>Use “Back to play along” to return to the audience screen.</>,
              ]} />
            </section>

            <section className="print-break">
              <H2 id="stage">Stage screen (<code>/stage/[competitionId]</code>)</H2>
              <P>The stage screen is the projector view. It is designed to be clean (no “Guide me” popups).</P>
              <Ul items={[
                <>Shows the competition/session title, connection badge, digital clock, and theme badge.</>,
                <>When idle, it shows “Next question loading”.</>,
                <>During an active question, it shows a large question, options, and a big countdown timer.</>,
                <>When revealed/locked, it shows the correct answer on stage.</>,
                <>It can show a join QR code when the quizmaster/admin enables “Show QR on stage”.</>,
                <>During intro, it can show a participant spotlight card (fields controlled by admin/quizmaster “Intro spotlight fields”).</>,
                <>During podium phase, it shows the Top 3 podium reveal with confetti animation.</>,
              ]} />
              <Card><P><strong>Tip:</strong> Open <code>/stage/afc-lna-conference-day-1</code> (or your competition ID) on the projector browser.</P></Card>
            </section>

            <section>
              <H2 id="question-upload">Question upload (.md) format</H2>
              <P>The Quizmaster can import questions from a Markdown file (also supports .docx/.pdf/.txt in the importer). The importer expects a simple structure: a session name, then numbered questions with an <strong>Answer:</strong> line.</P>
              <H3>Rules the importer understands</H3>
              <Ul items={[
                <><strong>Session name</strong> (optional): a line like <code>Session: ...</code>.</>,
                <>Start a question with a number: <code>1. Question text</code> (or <code>1)</code> / <code>Q1.</code>).</>,
                <><strong>Options</strong>: lines like <code>A. ...</code> <code>B. ...</code> <code>C. ...</code> <code>D. ...</code>.</>,
                <><strong>Correct answer</strong>: <code>Answer: B</code> (or the full value). For typed answers you can add aliases: <code>Answer: Apostle Paul | Paul | Saul of Tarsus</code>.</>,
                <>Optional metadata: <code>Points: 10</code> and <code>Time: 20s</code> (or just a number).</>,
                <>Optional type hint: <code>Type: multiple_choice</code>, <code>fill_in_blank</code>, <code>true_false</code>, or <code>buzzer</code>.</>,
                <>Separate questions with a blank line (recommended) or <code>---</code>.</>,
              ]} />
              <H3>Example (copy/paste)</H3>
              <Code>{`Session: Bible Knowledge Round

1. Who led the children of Israel out of Egypt?
A. Joshua
B. Moses
C. Aaron
D. Joseph
Answer: B
Points: 10
Time: 20

2. The Bible has 66 books.
Answer: True
Points: 10
Time: 10

3. Who wrote most of the letters in the New Testament?
Answer: Apostle Paul | Paul | Saul of Tarsus
Type: fill_in_blank
Points: 15
Time: 25

---`}</Code>
              <P>After upload, the app shows a preview (type, points, time) and any row errors. You can then <strong>Import questions</strong> to replace the active session’s questions.</P>
            </section>

            <section>
              <H2 id="scoring">Scoring & calculations</H2>
              <H3>How an answer is marked</H3>
              <Ul items={[
                <><strong>Multiple choice:</strong> your selected option letter must match the correct answer (A–D). Correct = full points; wrong = 0 (or negative if negative marking is enabled).</>,
                <><strong>True/False:</strong> your answer is normalized (case/spacing). Yes/True/1 and No/False/0 are accepted in the expected direction.</>,
                <><strong>Typed (fill in the blank):</strong> your text is normalized (trimmed, lowercased, extra spaces removed) and compared to the correct answer and any accepted aliases.</>,
                <><strong>Timed scoring (speed/accuracy rounds):</strong> if a round is configured for speed-based scoring, the awarded points can scale down as time passes (faster correct = more points). The server/round config controls the exact window.</>,
              ]} />
              <H3>Examples</H3>
              <Card>
                <Ul items={[
                  <>Example 1 (MCQ): Question is worth <strong>10 points</strong>. You pick the correct option B before time ends → you get <strong>10 points</strong>. Wrong option → <strong>0</strong>.</>,
                  <>Example 2 (Typed): Correct answer is “Apostle Paul” with alias “Paul”. You type “  paul  ” → accepted → you get the question’s points (e.g. <strong>15</strong>).</>,
                  <>Example 3 (Negative marking on): A 10-point question with negative mark 2. Wrong answer → <strong>-2</strong> (your total can go down, but never below 0 overall in manual adjustments).</>,
                  <>Example 4 (Speed bonus idea): A 10-point question with a 20s window. Answering correctly very early gives close to 10; answering near the end gives closer to the minimum configured value.</>,
                ]} />
              </Card>
              <H3>Manual adjustments (Admin/Quizmaster)</H3>
              <P>Admins/quizmasters can add or subtract points for a participant with a reason (e.g. bonus steal +500, correction -100). Adjustments are recorded in the demo state/adjustments list.</P>
            </section>

            <section>
              <H2 id="leaderboard">Leaderboard</H2>
              <Ul items={[
                <>The leaderboard ranks competitors by <strong>total score</strong> (highest first).</>,
                <><strong>Tie-breaker:</strong> if scores are equal, the faster cumulative correct response time ranks higher (lower time wins).</>,
                <>Audience leaderboard shows competitor standings; audience play-along is for engagement and does not replace competitor scores.</>,
                <>The podium (stage) highlights the Top 3 at the end.</>,
              ]} />
            </section>

            <section>
              <H2 id="issues">Flagging issues / disputes</H2>
              <Ul items={[
                <>Participants and audience can tap <strong>Flag issues</strong> / <strong>Flag an issue</strong> to submit a short report.</>,
                <>Reports are sent quietly (no big public alert) and appear in the Admin “Reports / issues” area.</>,
                <>Include what went wrong (e.g. “timer froze”, “wrong option marked”, “could not submit”).</>,
                <>For score disputes, the Admin/Quizmaster can review and apply a manual score adjustment with a reason.</>,
              ]} />
            </section>

            <section>
              <H2 id="troubleshooting">Troubleshooting</H2>
              <Ul items={[
                <><strong>Can’t submit an answer:</strong> make sure you joined, the timer is running, and submissions are enabled. If the timer ended, wait for the next question.</>,
                <><strong>Page says site disabled:</strong> an Admin may have turned that site off with a kill switch. Ask an admin to re-enable it.</>,
                <><strong>Not seeing live updates:</strong> refresh the page. In demo mode, keep tabs in the same browser; state sync uses local browser storage/broadcast.</>,
                <><strong>Wrong session/questions:</strong> confirm the Competition ID and that the Quizmaster selected the correct active session.</>,
                <><strong>Stage not showing QR/question:</strong> confirm the stage URL competition ID matches, and that “Show QR on stage” / question push was triggered.</>,
                <><strong>Profile photo won’t save:</strong> try a smaller image; the app compresses to WebP (max ~500 KB).</>,
                <><strong>Need to reset demo:</strong> clearing the browser’s local storage for this site resets demo state (this removes local demo progress).</>,
              ]} />
              <Card>
                <P><strong>Need help during a live event?</strong> Use “Flag an issue” and tell the admin what screen you’re on and what you expected to happen.</P>
              </Card>
            </section>

            <div className="no-print border-t border-[#E2E8F0] pt-6 text-sm text-slate-500">
              <p>Tip: you can print this page or save it as PDF using the button at the top.</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
