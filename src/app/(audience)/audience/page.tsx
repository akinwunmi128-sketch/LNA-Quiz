"use client";
import {useAccess,useEvent,EventField} from "@/components/live/context";
import { useEffect, useState } from "react";
import { ConnectionBadge } from "@/components/system/ConnectionBadge";
import { DigitalClock } from "@/components/clock/DigitalClock";
import { ThemeBadge } from "@/components/system/ThemeBadge";
import { KillSwitchGuard } from "@/components/system/KillSwitchGuard";
import { MalpracticeDrawer } from "@/components/participant/MalpracticeDrawer";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { useGameStore } from "@/stores/useGameStore";
import { useCountdown } from "@/hooks/useCountdown";
import { demoLogin, getDemoSession, isDemoMode, submitDemoAnswer } from "@/lib/demo/localSyncAdapter";
import { cn } from "@/lib/utils";

export default function AudiencePage() {
  const access=useAccess();
  const live=useEvent();
  const [eventId,setEventId]=useState(access?.eventId??"");
  const [sending,setSending]=useState(false);
  const [failure,setFailure]=useState("");
  const gameState = useGameStore((s) => s.gameState);
  const activeQuestion = useGameStore((s) => s.activeQuestion);
  const activeSession = useGameStore((s) => s.activeSession);
  const audienceCount = useGameStore((s) => s.demoAudienceCount);
  const controls = useGameStore((s) => s.systemControls);
  const [name, setName] = useState("");
  const [demoJoined, setJoined] = useState(false);
  const joined=access?!!live:demoJoined;
  const [tab, setTab] = useState<"play" | "leaderboard">("play");
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [lockMs, setLockMs] = useState<number | null>(null);
  const [prediction, setPrediction] = useState("");

  useEffect(() => {
    if(!isDemoMode())return;
    const session = getDemoSession();
    if (session?.fullName) setName(session.fullName);
    if (session?.role === "audience") setJoined(true);
  }, []);

  const competitionId = gameState?.competitionId || "afc-lna-conference-day-1";
  const prompt = activeQuestion?.prompt || "Waiting for the next live question...";
  const isTextInput = activeQuestion?.answerType === "text_input";
  const options = activeQuestion?.options?.length
    ? activeQuestion.options
    : activeQuestion?.answerType === "boolean"
      ? [{ key: "A" as const, text: "True" }, { key: "B" as const, text: "False" }]
      : [{ key: "A" as const, text: "Option A" }, { key: "B" as const, text: "Option B" }, { key: "C" as const, text: "Option C" }, { key: "D" as const, text: "Option D" }];
  const canPlay = !sending && (!access || access.online) && joined && tab === "play" && !!activeQuestion && !!gameState?.acceptingSubmissions && !submitted;
  const totalQ = activeSession?.totalQuestions ?? 5;
  const qNum = Math.max(1, (gameState?.activeQuestionIndex ?? 0) + 1);
  const { remainingMs, clock: timerClock } = useCountdown(gameState?.timerEndTimestamp, gameState?.isTimerRunning);
  const timerMs = remainingMs;
  const timerTotal = (gameState?.timerDurationSec ?? 10) * 1000;
  const timerPct = Math.max(0, Math.min(100, (Math.max(0, timerMs) / Math.max(1, timerTotal)) * 100));
  const timerDanger = timerMs <= 5000;
  const timerWarn = timerMs <= 10000;

  const qid = activeQuestion?.id;
  const [lastQid, setLastQid] = useState(qid);
  if (qid !== lastQid) { setLastQid(qid); setSubmitted(false); setAnswer(""); setLockMs(null); }

  const join = () => {
    if(access)return access.login(name,"",eventId);
    if (!name.trim()) return;
    if (isDemoMode()) demoLogin("audience", name.trim(), competitionId);
    setJoined(true);
  };

  const submit = async (value: string) => {
    if (!value || !canPlay) return;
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
    setSubmitted(true);
    setLockMs(Math.max(1, Math.round(performance.now() - started)));
    try {
      if (isDemoMode()) {
        submitDemoAnswer({ questionId: activeQuestion!.id, answer: value, source: "audience_play_along", competitionId, fullName: name, localId: crypto.randomUUID(), responseTimeMs: 1500 });
      }
    } catch {setSubmitted(false)}
  };

  const confirmed=live?.data.submitted;
  useEffect(()=>{
    setFailure("");
    if(confirmed!=null){
      setSubmitted(true);
      setAnswer(activeQuestion?.options.find(o=>o.text===confirmed)?.key??confirmed);
    }
  },[confirmed,qid,activeQuestion]);

  return (
    <KillSwitchGuard site="audience">
      <main className="min-h-[100dvh] overflow-x-hidden px-3.5 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 md:px-8 md:py-6">
        <div className="mx-auto max-w-6xl">
          {failure&&<p role="alert">{failure}</p>}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-slate-500">Audience Portal</p>
              <h1 className="mt-1.5 font-display text-2xl font-extrabold text-[#0D0F0E] sm:text-3xl md:text-4xl">Play Along &amp; Support</h1>
              <p className="mt-1 text-sm text-slate-500"><span className="font-bold text-[#0D0F0E]">{access?"—":audienceCount}</span> connected in this room</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3"><ThemeBadge /><ConnectionBadge /><DigitalClock /></div>
          </div>

          {!joined ? (
            <section className="mt-6 max-w-xl rounded-[28px] bg-white p-5 shadow-card sm:p-6 md:mt-8 md:p-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Join the room</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-[#0D0F0E] sm:text-3xl">Audience entry</h2>
              <p className="mt-2 text-sm text-slate-500 sm:text-base">No password required. Enter your name to play along and support competitors.</p>
              {access&&<EventField value={eventId} onChange={setEventId}/>}
              <label className="mt-5 block"><span className="text-sm font-semibold text-slate-600">Full name</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-2 min-h-[52px] w-full rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-3 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-4 focus:ring-[#0A08AB]/15" placeholder="Your name" /></label>
              <button onClick={join} disabled={!name.trim()} className="mt-4 min-h-[54px] w-full rounded-2xl bg-[#0A08AB] px-5 py-3.5 font-extrabold text-white shadow-lime ring-1 ring-[#0A08AB] transition-transform active:scale-[0.98] hover:bg-[#070580] disabled:opacity-40">Join audience</button>
            </section>
          ) : (
            <>
              <div className="mt-4 flex gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#CBD5E1] shadow-sm sm:mt-6">
                {(["play", "leaderboard"] as const).map((t) => (
                  <button key={t} onClick={() => setTab(t)} className={cn("min-h-[48px] flex-1 rounded-[14px] px-4 text-sm font-extrabold transition active:scale-[0.98]", tab === t ? "bg-[#0A08AB] text-white shadow-sm" : "text-[#0D0F0E] hover:bg-[#F1F5F9]")}>
                    {t === "play" ? "Play along" : "Leaderboard"}
                  </button>
                ))}
              </div>

              {tab === "leaderboard" ? (
                <div className="mt-5 grid gap-6 lg:grid-cols-[1.35fr_.65fr] sm:mt-6">
                  <div className="overflow-x-auto"><LeaderboardTable /></div>
                  <aside className="rounded-[28px] bg-white p-6 shadow-card">
                    <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">How scoring works</p>
                    <ul className="mt-4 space-y-3 text-sm text-slate-600">
                      <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[#0A08AB]" />MCQ and True/False: 10 points.</li>
                      <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[#0A08AB]" />Fill in the Blank: 15 points.</li>
                      <li className="flex gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-[#0A08AB]" />Ties break by lowest correct response time.</li>
                    </ul>
                    <div className="mt-6 rounded-2xl bg-[#0D0F0E] p-4 ring-1 ring-[#0D0F0E]">
                      <p className="text-sm font-bold text-white">Audience scores are separate</p>
                      <p className="mt-1 text-xs text-slate-300">Your play-along answers do not affect competitor rankings.</p>
                    </div>
                  </aside>
                </div>
              ) : (
                <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
                  <section className="rounded-[28px] bg-white p-4 shadow-card md:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 rounded-full bg-[#F1F5F9] px-4 py-2 text-sm font-extrabold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">
                        <span className="text-[#0A08AB]">◉</span> Question <span className="tabular-nums">{qNum} / {totalQ}</span>
                      </div>
                      <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 ring-1 ring-amber-100">Audience play-along</span>
                    </div>

                    <div className="relative mt-3 overflow-hidden rounded-[22px] bg-[#0D0F0E] px-4 py-5 text-white ring-1 ring-[#2A2D2C] md:mt-4 md:rounded-[24px] md:px-8 md:py-9">
                      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#0A08AB]/20" />
                      <p className="relative text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#93C5FD] sm:text-xs">{activeSession?.title ?? "Live question"}</p>
                      <h2 className="relative mt-2.5 text-xl font-extrabold leading-snug tracking-tight text-white sm:mt-4 sm:text-3xl md:text-4xl">{prompt}</h2>
                    </div>

                    <div className="mt-3 rounded-2xl bg-[#F1F5F9] px-3.5 py-3 ring-1 ring-[#CBD5E1] md:mt-5 md:px-4 md:py-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-slate-500">Time remaining</p>
                        <div className={cn("font-mono text-xl font-extrabold tabular-nums sm:text-2xl", timerDanger ? "text-rose-500" : timerWarn ? "text-amber-500" : "text-[#0D0F0E]")}>{timerClock}</div>
                      </div>
                      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#E2E8F0] sm:mt-3 sm:h-2.5">
                        <div className={cn("h-full rounded-full transition-all duration-300", timerDanger ? "bg-rose-500" : timerWarn ? "bg-amber-400" : "progress-orange")} style={{ width: `${timerPct}%` }} />
                      </div>
                    </div>

                    {isTextInput ? (
                      <div className="mt-4 sm:mt-5">
                        <input value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={!canPlay} autoComplete="off" autoCapitalize="none" enterKeyHint="send" placeholder="Type your answer" className="min-h-[56px] w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 text-base font-semibold text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-4 focus:ring-[#0A08AB]/15 disabled:opacity-60 sm:min-h-[60px] sm:px-5" />
                        <button onClick={() => void submit(answer)} disabled={!canPlay || !answer.trim()} className="mt-3 min-h-[54px] w-full rounded-2xl bg-[#0A08AB] px-6 py-3.5 text-base font-extrabold text-white shadow-lime ring-1 ring-[#0A08AB] transition-transform active:scale-[0.98] hover:bg-[#070580] disabled:opacity-40 sm:mt-4">Submit answer</button>
                      </div>
                    ) : (
                      <div className="mt-4 grid grid-cols-1 gap-3 md:mt-5 md:grid-cols-2">
                        {options.map((opt, i) => {
                          const selected = answer === opt.key;
                          return (
                            <button key={opt.key} disabled={!canPlay && !selected} onClick={() => void submit(opt.key)} className={cn("option-pill flex min-h-[56px] w-full items-center gap-3.5 px-4 py-3.5 text-left transition-transform active:scale-[0.98]", selected && "option-pill-selected", !canPlay && !selected && "opacity-70")}>
                              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold sm:h-11 sm:w-11", selected ? "bg-[#0A08AB] text-white" : "bg-[#F1F5F9] text-[#0D0F0E] ring-1 ring-[#CBD5E1]")}>{opt.key || String.fromCharCode(65 + i)}</span>
                              <span className={cn("flex-1 text-base font-semibold md:text-lg", selected ? "text-[#0A08AB]" : "text-[#0D0F0E]")}>{opt.text}</span>
                              <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2", selected ? "border-[#0A08AB] bg-[#0A08AB] text-white" : "border-slate-200 bg-white")}>{selected && <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor"><path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.42 0l-3-3a1 1 0 111.42-1.42l2.29 2.3 6.79-6.8a1 1 0 011.42 0z" clipRule="evenodd" /></svg>}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      {submitted && <span className="rounded-full bg-[#0A08AB] px-3 py-1.5 text-xs font-bold text-white ring-1 ring-[#0A08AB]">Locked in {lockMs ?? 0}ms · audience only</span>}
                      {!live && <MalpracticeDrawer enabled={!!controls?.malpracticeReportingEnabled} />}
                    </div>
                  </section>

                  <aside className="space-y-5">
                    <div className="rounded-[28px] bg-white p-6 shadow-card">
                      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Overall winner prediction</p>
                      <p className="mt-2 text-sm text-slate-500">Locks when Session 1 goes LIVE or by Admin lock.</p>
                      <input value={prediction} onChange={(e) => setPrediction(e.target.value)} autoComplete="off" placeholder="Competitor name" className="mt-4 min-h-[52px] w-full rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-3 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-4 focus:ring-[#0A08AB]/15" />
                      <button onClick={()=>live?.predict(prediction)} className="mt-3 min-h-[52px] w-full rounded-2xl bg-[#F1F5F9] px-4 py-2.5 text-sm font-extrabold text-[#0D0F0E] ring-1 ring-[#CBD5E1] transition-transform active:scale-[0.98] hover:bg-[#E2E8F0]/60">Save prediction</button>
                    </div>
                    <div className="rounded-[28px] bg-[#0D0F0E] p-6 text-white ring-1 ring-[#2A2D2C]">
                      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-500">Room pulse</p>
                      <p className="mt-3 font-display text-5xl font-extrabold tabular-nums">{access?"—":audienceCount}</p>
                      <p className="mt-1 text-sm text-slate-500">audience devices connected</p>
                    </div>
                  </aside>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </KillSwitchGuard>
  );
}



