"use client";
import Link from "next/link";
import {useAccess,useEvent,EventField} from "@/components/live/context";
import { useEffect, useState } from "react";
import { ConnectionBadge } from "@/components/system/ConnectionBadge";
import { DigitalClock } from "@/components/clock/DigitalClock";
import { ThemeBadge } from "@/components/system/ThemeBadge";
import { KillSwitchGuard } from "@/components/system/KillSwitchGuard";
import { MalpracticeDrawer } from "@/components/participant/MalpracticeDrawer";
import { LiveLeaderboardStrip } from "@/components/leaderboard/LiveLeaderboardStrip";
import { AnswerFeedback } from "@/components/participant/AnswerFeedback";
import { SiteTour } from "@/components/tour/SiteTour";
import { useGameStore } from "@/stores/useGameStore";
import { useCountdown } from "@/hooks/useCountdown";
import { useLiveAction } from "@/hooks/useLiveAction";
import { demoLogin, getDemoSession, isDemoMode, submitDemoAnswer } from "@/lib/demo/localSyncAdapter";
import { DEMO_COMPETITION_ID } from "@/lib/demo/mode";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join("") || "P";
}

export default function ParticipantPage() {
  const access=useAccess();
  const live=useEvent();
  const [eventId,setEventId]=useState(access?.eventId??"");
  const [sending,setSending]=useState(false);
  const [failure,setFailure]=useState("");
  const gameState = useGameStore((s) => s.gameState);
  const activeQuestion = useGameStore((s) => s.activeQuestion);
  const activeSession = useGameStore((s) => s.activeSession);
  const sessions = useGameStore((s) => s.demoSessions);
  const leaderboard = useGameStore((s) => s.demoLeaderboard);
  const run = useLiveAction();
  const [mounted, setMounted] = useState(false);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<"rehearsal" | "quiz_day">("rehearsal");
  const [demoJoined, setJoined] = useState(false);
  const joined=access?!!live:demoJoined;
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [lockMs, setLockMs] = useState<number | null>(null);
  const [nav, setNav] = useState<"home" | "leaderboard" | "rules" | "profile">("home");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    if(!isDemoMode())return;
    const session = getDemoSession();
    if (session?.fullName) {
      setFullName(session.fullName);
      setJoined(true);
    }
  }, []);

  const displayName = (mounted ? (live?.name || fullName || (isDemoMode()?getDemoSession()?.fullName:"")) : "") || "Participant";
  const myRow = leaderboard.find((r) => r.displayName.toLowerCase() === displayName.toLowerCase()) ?? (live?undefined:leaderboard[0]);
  const score = mounted ? (myRow?.totalScore ?? 0) : 0;
  const prompt = activeQuestion?.prompt || "Waiting for the Quizmaster to push the next question...";
  const isTextInput = activeQuestion?.answerType === "text_input" || activeQuestion?.questionType === "fill_in_blank";
  const isTrueFalse = activeQuestion?.questionType === "true_false" || activeQuestion?.answerType === "boolean";
  const isBoolean = activeQuestion?.answerType === "boolean";
  const isBuzzer = (activeQuestion?.questionType as string) === "buzzer" || (activeSession?.questionType as string) === "buzzer";
  const options = activeQuestion?.options?.length
    ? activeQuestion.options
    : (isBoolean || isTrueFalse
      ? [{ key: "A" as const, text: "True" }, { key: "B" as const, text: "False" }]
      : [{ key: "A" as const, text: "Option A" }, { key: "B" as const, text: "Option B" }, { key: "C" as const, text: "Option C" }, { key: "D" as const, text: "Option D" }]);
  const displayOptions = options;

  const canSubmit = !sending && (!access || access.online) && joined && !!activeQuestion && !!gameState?.acceptingSubmissions && !submitted && !gameState?.isAnswerReveal;
  const totalQ = activeSession?.totalQuestions ?? 5;
  const qNum = Math.max(1, (gameState?.activeQuestionIndex ?? 0) + 1);
  const progress = Math.min(100, Math.round((qNum / totalQ) * 100));
  const { remainingMs, clock: timerClock } = useCountdown(gameState?.timerEndTimestamp, gameState?.isTimerRunning);
  const timerTotal = (gameState?.timerDurationSec ?? activeSession?.countdownDurationSec ?? 10) * 1000;
  const timerPct = Math.max(0, Math.min(100, (remainingMs / Math.max(1, timerTotal)) * 100));
  const timerDanger = remainingMs <= 5000;
  const timerWarn = remainingMs <= 10000;

  const submitAnswer = async (value: string) => {
    if (!value || !canSubmit) return;
    const started = performance.now();
    if(live){
      setSending(true);
      setFailure("");
      try{
        const choice=activeQuestion!.options.find(o=>o.key===value);
        await live.submit(choice?.text??value);
        if(useGameStore.getState().activeQuestion?.id===activeQuestion!.id){
          setAnswer(value);
          setSubmitted(true);
          setLockMs(Math.max(1,Math.round(performance.now()-started)));
        }
      }catch{setFailure("Answer not confirmed. Check the timer and connection.")}
      finally{setSending(false)}
      return;
    }
    setAnswer(value);
    setSubmitted(true); // optimistic <100ms lock-in
    setLockMs(Math.max(1, Math.round(performance.now() - started)));
    try {
      if (isDemoMode()) {
        submitDemoAnswer({
          questionId: activeQuestion!.id,
          answer: value,
          source: "participant",
          competitionId: gameState?.competitionId ?? DEMO_COMPETITION_ID,
          fullName: displayName,
          localId: crypto.randomUUID(),
          responseTimeMs: Math.max(900, Math.round(((gameState?.timerDurationSec ?? 10) * 1000) / 3)),
        });
      }
    } catch {setSubmitted(false)}
  };

  const join = () => {
    if(access)return access.login(fullName,password,eventId);
    if (!fullName || !password) return;
    if (isDemoMode()) demoLogin("participant", fullName, gameState?.competitionId ?? DEMO_COMPETITION_ID);
    setJoined(true);
  };

  // Reset local submission when question changes.
  const qid = activeQuestion?.id;
  const [lastQid, setLastQid] = useState(qid);
  if (qid !== lastQid) { setLastQid(qid); setSubmitted(false); setAnswer(""); setLockMs(null); }

  const confirmed=live?.data.submitted;
  useEffect(()=>{
    setFailure("");
    if(confirmed!=null){
      setSubmitted(true);
      setAnswer(activeQuestion?.options.find(o=>o.text===confirmed)?.key??confirmed);
    }
  },[confirmed,qid,activeQuestion]);

  return (
    <KillSwitchGuard site="participant">
      <main className="min-h-[100dvh] overflow-x-hidden px-3.5 py-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">
          {failure&&<p role="alert">{failure}</p>}
          {/* Top bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-base font-extrabold text-[#0D0F0E] shadow-card ring-2 ring-white/70 sm:h-14 sm:w-14 sm:text-lg">
                {initials(displayName)}
              </div>
              <div className="min-w-0" data-tour="participant-header">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">Participant Hub</p>
                  <SiteTour tourKey="participant" />
                </div>
                <h1 className="truncate font-display text-xl font-extrabold text-[#0D0F0E] sm:text-2xl md:text-3xl">{joined ? displayName : "Welcome"}</h1>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0A08AB] ring-1 ring-[#0A08AB]/20">AFC LNA Conference</span>
                  <span className="hidden rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 sm:inline">Competitor</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="pill-badge-orange flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold sm:px-4 sm:py-2 sm:text-sm">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[11px] sm:h-6 sm:w-6 sm:text-xs">★</span>
                <span className="tabular-nums">+{score} pts</span>
              </div>
              <ThemeBadge />
              <ConnectionBadge />
              <DigitalClock />
            </div>
          </div>

          {!joined ? (
            <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
              <section className="rounded-[28px] bg-white p-5 shadow-card sm:p-6 md:p-8">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Sign in</p>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-[#0D0F0E] sm:text-3xl">Join the live quiz</h2>
                <p className="mt-2 text-sm text-slate-500 sm:text-base">Use your full name and the active password for this phase.</p>
                <div className="mt-5 grid gap-4">
                  {access&&<EventField value={eventId} onChange={setEventId}/>}
                  <label className="block"><span className="text-sm font-semibold text-slate-600">Full name</span><input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" className="mt-2 min-h-[52px] w-full rounded-2xl border border-[#CBD5E1] bg-[#F1F5F9] px-4 py-3 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-4 focus:ring-[#0A08AB]/15" placeholder="Your full name" /></label>
                  <label className="block"><span className="text-sm font-semibold text-slate-600">Password</span><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="off" className="mt-2 min-h-[52px] w-full rounded-2xl border border-[#CBD5E1] bg-[#F1F5F9] px-4 py-3 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-4 focus:ring-[#0A08AB]/15" placeholder={phase === "rehearsal" ? "Branch Pastor's Name" : "Quiz day password"} /></label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["rehearsal", "quiz_day"] as const).map((p) => (
                      <button key={p} onClick={() => setPhase(p)} className={cn("min-h-[52px] rounded-2xl px-4 py-3 text-sm font-bold ring-1 transition active:scale-[0.98]", phase === p ? "bg-[#0A08AB] text-white ring-transparent shadow-lime" : "bg-[#F1F5F9] text-slate-600 ring-[#CBD5E1]")}>
                        {p === "rehearsal" ? "Rehearsal" : "Quiz Day"}
                      </button>
                    ))}
                  </div>
                  <button onClick={join} disabled={!fullName || !password || !!(access && (!access.online || access.busy || !eventId.trim()))} className="mt-2 min-h-[54px] rounded-2xl bg-[#0A08AB] px-5 py-3.5 text-base font-extrabold text-white shadow-lime ring-1 ring-[#0A08AB] transition active:scale-[0.98] hover:bg-[#070580] disabled:opacity-40">Enter competition</button>
                </div>
              </section>
              <section className="rounded-[28px] bg-white p-6 text-[#0D0F0E] ring-1 ring-[#E5E7EB] shadow-card md:p-8">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-500">Before you start</p>
                <ul className="mt-5 space-y-4 text-sm leading-6 text-slate-600">
                  <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-xs">✓</span><span>Your timer and question state sync live with the stage.</span></li>
                  <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-xs">✓</span><span>When the timer stops, submissions lock instantly.</span></li>
                  <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-xs">✓</span><span>Rehearsal password: Branch Pastor&apos;s Name. Quiz day: Admin-issued password.</span></li>
                </ul>
                <Link href="/participant/profile" className="mt-8 inline-flex min-h-[48px] items-center rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-[#0D0F0E] shadow-sm">Complete profile →</Link>
              </section>
            </div>
          ) : (
            <>
              {/* Active session feature card */}
              <section className="mt-4 rounded-[24px] bg-white p-4 text-[#0D0F0E] ring-1 ring-[#E5E7EB] shadow-card md:mt-6 md:rounded-[28px] md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-slate-500">Active session</p>
                    <h2 className="mt-1 truncate font-display text-lg font-extrabold sm:text-2xl md:text-3xl">{activeSession?.title ?? "Live Competition"}</h2>
                    <p className="mt-0.5 hidden text-sm text-slate-500 sm:block">{activeSession?.summary ?? "Stay ready — questions appear live."}</p>
                  </div>
                  <div className="shrink-0 rounded-2xl bg-[#0D0F0E] px-3.5 py-2 text-white ring-1 ring-black/10 sm:px-4 sm:py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Questions</p>
                    <p className="mt-0.5 font-display text-lg font-extrabold tabular-nums sm:text-2xl">{qNum}<span className="text-slate-400">/{totalQ}</span></p>
                  </div>
                </div>
                <div className="mt-3 md:mt-5">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Session progress</span>
                    <span className="tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#F4F6F9] sm:h-3">
                    <div className="progress-orange h-full rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              </section>

              {/* Session chips */}
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1 md:mt-5">
                {sessions.map((s) => (
                  <button key={s.id} className={cn("whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-bold ring-1 transition sm:px-4 sm:py-2.5 sm:text-sm", s.id === activeSession?.id ? "bg-white text-[#0D0F0E] ring-white shadow-sm" : "bg-white text-slate-600 ring-[#E5E7EB] hover:bg-[#F8FAF9]")}>
                    {s.title}
                  </button>
                ))}
              </div>

              {/* Horizontal live leaderboard strip */}
              <div className="mt-3 md:mt-5">
                <LiveLeaderboardStrip title="Live leaderboard" max={8} />
              </div>

              {/* Main content */}
              {nav === "leaderboard" ? (
                <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
                  <div className="rounded-[28px] bg-white p-5 shadow-card md:p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Leaderboard</p>
                        <h3 className="mt-1 font-display text-2xl font-extrabold text-[#0D0F0E]">Top competitors</h3>
                      </div>
                    </div>
                    <div className="[&_.rounded-\[28px\]]:shadow-none [&_.rounded-\[28px\]]:ring-0">
                      {/* Reuse table styling */}
                    </div>
                    <LeaderboardLite />
                  </div>
                  <aside className="rounded-[28px] bg-white p-6 shadow-card">
                    <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Your rank</p>
                    <div className="mt-5 rounded-[24px] bg-[#0D0F0E] p-6 text-center text-white ring-1 ring-[#2A2D2C]">
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/20 text-xl font-extrabold ring-2 ring-white/40">{initials(displayName)}</div>
                      <p className="mt-3 font-bold">{displayName}</p>
                      <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Rank</p>
                      <p className="font-display text-6xl font-extrabold tabular-nums">{myRow?.rank ?? "—"}</p>
                    </div>
                  </aside>
                </div>
              ) : nav === "rules" ? (
                <div className="mt-6 rounded-[28px] bg-white p-6 shadow-card md:p-8">
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Rules</p>
                  <h3 className="mt-2 font-display text-2xl font-extrabold text-[#0D0F0E]">How this session works</h3>
                  <ul className="mt-5 space-y-3 text-slate-600">
                    <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[#0A08AB]" />Tap an answer to lock it in instantly.</li>
                    <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[#0A08AB]" />“Stop Timer &amp; Show Answer” locks all submissions.</li>
                    <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[#0A08AB]" />MCQ / True-False: 10 points. Fill in the Blank: 15 points.</li>
                    <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[#0A08AB]" />If Admin pauses a portal, your session state is preserved.</li>
                  </ul>
                </div>
              ) : nav === "profile" ? (
                <div className="mt-6 rounded-[28px] bg-white p-6 shadow-card md:p-8">
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Profile</p>
                  <h3 className="mt-2 font-display text-2xl font-extrabold text-[#0D0F0E]">{displayName}</h3>
                  <p className="mt-2 text-slate-500">Manage your participant details and photo.</p>
                  <Link href="/participant/profile" className="mt-5 inline-flex min-h-[52px] items-center rounded-2xl bg-[#0A08AB] px-5 py-3 text-sm font-extrabold text-white shadow-lime ring-1 ring-[#0A08AB] hover:bg-[#070580]">Open full profile →</Link>
                </div>
              ) : (
                /* LIVE GAMEPLAY */
                <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_.6fr]">
                  <section className="rounded-[28px] bg-white p-4 shadow-card md:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 rounded-full bg-[#F1F5F9] px-4 py-2 text-sm font-extrabold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">
                        <span className="text-[#0A08AB]">◉</span> Question <span className="tabular-nums">{qNum} / {totalQ}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {!live && submitted && <span className="rounded-full bg-[#0A08AB] px-3 py-1.5 text-xs font-bold text-white ring-1 ring-[#0A08AB]">Locked in {lockMs ?? 0}ms</span>}
                        <span className="rounded-full bg-[#F1F5F9] px-3 py-1.5 text-xs font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">{activeSession?.questionType?.replace("_", " ") ?? "live"}</span>
                      </div>
                    </div>

                    {/* Question card */}
                    <div className="relative mt-3 overflow-hidden rounded-[22px] bg-[#0D0F0E] px-4 py-5 text-white ring-1 ring-[#2A2D2C] md:mt-4 md:rounded-[24px] md:px-8 md:py-9">
                      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#0A08AB]/20" />
                      <div className="absolute -left-6 bottom-0 h-28 w-28 rounded-full bg-white/10" />
                      <p className="relative text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#93C5FD] sm:text-xs">{activeSession?.title ?? "Current question"}</p>
                      <h2 className="relative mt-2.5 text-xl font-extrabold leading-snug tracking-tight text-white sm:mt-4 sm:text-3xl md:text-4xl">{prompt}</h2>
                    </div>

                    {/* Time progress row */}
                    <div className="mt-3 rounded-2xl bg-[#F1F5F9] px-3.5 py-3 ring-1 ring-[#CBD5E1] md:mt-5 md:px-4 md:py-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-slate-500">Time remaining</p>
                        <div className={cn("font-mono text-xl font-extrabold tabular-nums sm:text-2xl", timerDanger ? "text-rose-500" : timerWarn ? "text-amber-500" : "text-[#0D0F0E]")}>
                          {timerClock}
                        </div>
                      </div>
                      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#E2E8F0] sm:mt-3 sm:h-2.5">
                        <div className={cn("h-full rounded-full transition-all duration-300", timerDanger ? "bg-rose-500" : timerWarn ? "bg-amber-400" : "progress-orange")} style={{ width: `${timerPct}%` }} />
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500 sm:mt-2">{gameState?.isTimerRunning ? "Timer is live." : gameState?.isAnswerReveal ? "Timer stopped — answer revealed." : live?.data.state.phase === "locked" ? "Answers closed." : "Waiting for host to start timer."}</p>
                    </div>

                    {live && activeQuestion && <AnswerFeedback questionId={activeQuestion.id} />}

                    {/* Answer area */}
                    {isBuzzer ? (
                      <div className="mt-6 flex flex-col items-center justify-center pb-safe pt-2">
                        <button
                          type="button"
                          disabled={!canSubmit}
                          onClick={() => void submitAnswer("BUZZ")}
                          className="flex min-h-[132px] w-full max-w-xs flex-col items-center justify-center gap-1 rounded-full bg-[#0A08AB] px-6 py-5 text-white shadow-lime ring-4 ring-[#3B82F6]/30 transition-transform active:scale-[0.96] disabled:opacity-40"
                        >
                          <span className="font-display text-2xl font-extrabold tracking-tight">{submitted ? "Buzzed!" : "BUZZ IN"}</span>
                          <span className="text-xs font-semibold text-white/80">{submitted ? `Locked in ${lockMs ?? 0}ms` : "Tap to lock in first"}</span>
                        </button>
                      </div>
                    ) : (isTextInput && !isTrueFalse) ? (
                      <div className="mt-4 sm:mt-5">
                        <label className="text-sm font-semibold text-slate-600">Your answer</label>
                        <input
                          value={answer}
                          onChange={(e) => setAnswer(e.target.value)}
                          disabled={!canSubmit}
                          autoComplete="off"
                          autoCapitalize="none"
                          enterKeyHint="send"
                          placeholder="Type your answer"
                          className="mt-2 min-h-[56px] w-full rounded-2xl border border-[#CBD5E1] bg-white px-4 text-base font-semibold text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-4 focus:ring-[#0A08AB]/15 disabled:opacity-60 sm:min-h-[60px] sm:px-5"
                        />
                        <button onClick={() => void submitAnswer(answer)} disabled={!canSubmit || !answer.trim()} className="mt-3 min-h-[54px] w-full rounded-2xl bg-[#0A08AB] px-6 py-3.5 text-base font-extrabold text-white shadow-lime ring-1 ring-[#0A08AB] transition-transform active:scale-[0.98] hover:bg-[#070580] disabled:opacity-40 sm:mt-4">Submit answer</button>
                      </div>
                    ) : (
                      <div className="mt-4 grid grid-cols-1 gap-3 md:mt-5 md:grid-cols-2">
                        {displayOptions.map((opt, i) => {
                          const selected = answer === opt.key || (isTrueFalse && answer.toLowerCase() === opt.text.toLowerCase());
                          return (
                            <button
                              key={opt.key + "-" + i}
                              disabled={!canSubmit && !selected}
                              onClick={() => void submitAnswer(isTrueFalse ? opt.text : opt.key)}
                              className={cn("option-pill flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3.5 text-left transition-transform active:scale-[0.98]", selected && "option-pill-selected", !canSubmit && !selected && "opacity-70")}
                            >
                              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold sm:h-11 sm:w-11", selected ? "bg-[#0A08AB] text-white" : "bg-[#F1F5F9] text-[#0D0F0E] ring-1 ring-[#CBD5E1]")}>
                                {isTrueFalse ? (opt.text.toLowerCase() === "true" ? "T" : "F") : (opt.key || String.fromCharCode(65 + i))}
                              </span>
                              <span className={cn("flex-1 text-base font-semibold md:text-lg", selected ? "text-[#0A08AB]" : "text-[#0D0F0E]")}>{opt.text}</span>
                              <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2", selected ? "border-[#0A08AB] bg-[#0A08AB] text-white" : "border-slate-200 bg-white")}>
                                {selected && <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor"><path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.42 0l-3-3a1 1 0 111.42-1.42l2.29 2.3 6.79-6.8a1 1 0 011.42 0z" clipRule="evenodd" /></svg>}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Action strip */}
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <div className="min-h-[52px] rounded-2xl bg-white ring-1 ring-[#CBD5E1] flex items-center justify-center px-3">
                        <div data-tour="participant-actions" className="flex flex-wrap items-center gap-3"><Link href="/participant/profile" className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#0A08AB] ring-1 ring-[#0A08AB]/20 hover:bg-[#EEF2FF]">My profile</Link><a href="/guide" className="text-sm font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4">User Guide</a>{!live && <MalpracticeDrawer enabled={!!gameState?.sessionId} label="Flag issues" />}</div>
                      </div>
                      {(!live && (activeSession?.allowSelfAdvance || (isDemoMode() && (submitted || !!gameState?.isAnswerReveal)))) && (
                        <button
                          onClick={async () => { await run("NEXT_QUESTION", { competitionId: DEMO_COMPETITION_ID }, "quizmaster"); setSubmitted(false); setAnswer(""); }}
                          className="min-h-[52px] rounded-2xl bg-[#0A08AB] px-5 py-3 text-sm font-extrabold text-white shadow-lime ring-1 ring-[#070580] hover:bg-[#070580]"
                        >
                          Next Question
                        </button>
                      )}
                      <p className="text-xs text-slate-500">Need rules or another view? Use the Menu button.</p>
                    </div>
                  </section>

                  <aside className="space-y-5">
                    <div className="rounded-[28px] bg-white p-6 shadow-card">
                      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Session status</p>
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center justify-between rounded-2xl bg-[#F1F5F9] px-4 py-3 ring-1 ring-[#CBD5E1]"><span className="text-sm text-slate-500">Phase</span><span className="text-sm font-bold capitalize text-[#0D0F0E]">{gameState?.phase ?? "idle"}</span></div>
                        <div className="flex items-center justify-between rounded-2xl bg-[#F1F5F9] px-4 py-3 ring-1 ring-[#CBD5E1]"><span className="text-sm text-slate-500">Submissions</span><span className={cn("text-sm font-bold", canSubmit ? "text-emerald-600" : "text-slate-500")}>{canSubmit ? "Open" : "Locked"}</span></div>
                        <div className="flex items-center justify-between rounded-2xl bg-[#F1F5F9] px-4 py-3 ring-1 ring-[#CBD5E1]"><span className="text-sm text-slate-500">Answer reveal</span><span className="text-sm font-bold text-[#0D0F0E]">{gameState?.isAnswerReveal ? "Visible" : "Hidden"}</span></div>
                      </div>
                      {!live && gameState?.isAnswerReveal && activeQuestion?.correctAnswer && (
                        <div className="mt-4 rounded-2xl bg-[#EFF6FF] px-4 py-4 ring-1 ring-[#BFDBFE]">
                          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">Correct answer</p>
                          <p className="mt-2 text-2xl font-extrabold text-[#0D0F0E]">{activeQuestion.correctAnswer}</p>
                        </div>
                      )}
                    </div>
                    <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#CBD5E1]">
                      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Quick tips</p>
                      <ul className="mt-4 space-y-3 text-sm text-slate-600">
                        <li>Tap once to lock in your answer.</li>
                        <li>Watch the timer — it turns amber, then red.</li>
                        <li>Use the flag button if you notice an issue.</li>
                      </ul>
                    </div>
                    <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#CBD5E1]">
                      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Rules</p>
                      <ul className="mt-4 space-y-3 text-sm leading-6 text-[#0D0F0E]">
                        <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A08AB]" />No discussion once the question is live.</li>
                        <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A08AB]" />One final answer per question unless the host reopens it.</li>
                        <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A08AB]" />The visible timer and host reveal are final.</li>
                        <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A08AB]" />Malpractice flags are reviewed before scoring changes.</li>
                      </ul>
                    </div>
                  </aside>
                </div>
              )}

              {/* Subtle nav menu */}
              <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40">
                {menuOpen && (
                  <div className="mb-3 w-52 rounded-2xl border border-[#CBD5E1] bg-white p-2 shadow-[0_16px_40px_rgba(13,15,14,0.16)]">
                    <p className="px-3 pb-2 pt-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-500">Menu</p>
                    {([
                      { key: "home", label: "Home" },
                      { key: "leaderboard", label: "Leaderboard" },
                      { key: "profile", label: "Profile" },
                    ] as const).map((item) => {
                      const active = nav === item.key;
                      return (
                        <button
                          key={item.key}
                          onClick={() => { setNav(item.key); setMenuOpen(false); }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-semibold transition",
                            active ? "bg-[#0A08AB] text-white" : "text-[#0D0F0E] hover:bg-[#F1F5F9]"
                          )}
                        >
                          <span>{item.label}</span>
                          {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </button>
                      );
                    })}
                  </div>
                )}
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-label="Open navigation menu"
                  className={cn(
                    "ml-auto inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-bold shadow-lg ring-1 transition",
                    menuOpen ? "bg-[#0A08AB] text-white ring-[#0A08AB]" : "bg-[#0D0F0E]/90 text-white ring-[#0D0F0E]/20 hover:bg-[#0D0F0E]"
                  )}
                >
                  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M3 5h14M3 10h14M3 15h14" strokeLinecap="round" />
                  </svg>
                  Menu
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </KillSwitchGuard>
  );
}

function LeaderboardLite() {
  const rows = useGameStore((s) => s.demoLeaderboard);
  const sorted = [...rows].sort((a, b) => a.rank - b.rank).slice(0, 5);
  return (
    <div className="divide-y divide-violet-50">
      {sorted.map((row) => (
        <div key={row.participantId} className="flex items-center gap-3 py-3">
          <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold", row.rank === 1 ? "bg-[#0A08AB] text-white" : "bg-[#F1F5F9] text-[#0D0F0E]")}>{row.rank}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-[#0D0F0E]">{row.displayName}</p><p className="truncate text-xs text-slate-500">{row.branchChurch}</p></div>
          <p className="font-display text-lg font-extrabold tabular-nums text-[#0D0F0E]">{row.totalScore}</p>
        </div>
      ))}
    </div>
  );
}










