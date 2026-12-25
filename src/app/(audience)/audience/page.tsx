'use client';
import { useEffect, useState } from "react";
import { useAccess, useEvent, EventField } from "@/components/live/context";
import Link from "next/link";
import { ConnectionBadge } from "@/components/system/ConnectionBadge";
import { DigitalClock } from "@/components/clock/DigitalClock";
import { ThemeBadge } from "@/components/system/ThemeBadge";
import { KillSwitchGuard } from "@/components/system/KillSwitchGuard";
import { MalpracticeDrawer } from "@/components/participant/MalpracticeDrawer";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { LiveLeaderboardStrip } from "@/components/leaderboard/LiveLeaderboardStrip";
import { AnswerFeedback } from "@/components/participant/AnswerFeedback";
import { SiteTour } from "@/components/tour/SiteTour";
import { useGameStore } from "@/stores/useGameStore";
import { useCountdown } from "@/hooks/useCountdown";
import { demoLogin, getDemoSession, isDemoMode, submitDemoAnswer } from "@/lib/demo/localSyncAdapter";
import { DEMO_COMPETITION_ID } from "@/lib/demo/mode";
import { cn } from "@/lib/utils";

export default function AudiencePage() {
  const gameState = useGameStore((s) => s.gameState);
  const activeQuestion = useGameStore((s) => s.activeQuestion);
  const activeSession = useGameStore((s) => s.activeSession);
  const audienceCount = useGameStore((s) => s.demoAudienceCount);
  const controls = useGameStore((s) => s.systemControls);
  const [name, setName] = useState("");
  const access = useAccess();
  const live = useEvent();
  const [eventId, setEventId] = useState(access?.eventId ?? "");
  const [demoJoined, setJoined] = useState(false);
  const joined = access ? !!live : demoJoined;
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<"play" | "leaderboard">("play");
  const [selected, setSelected] = useState("");
  const [typed, setTyped] = useState("");
  const [submittedFor, setSubmittedFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const { clock, isExpired } = useCountdown(gameState?.timerEndTimestamp, gameState?.isTimerRunning);
  const question = activeQuestion;
  const canSubmit = !sending && (!access || access.online) && live?.data.submitted == null && joined && !!question && !!gameState?.isTimerRunning && (!gameState.timerEndTimestamp || !isExpired) && !!gameState?.acceptingSubmissions && submittedFor !== question.id && (controls?.audiencePlayAlongEnabled ?? true);

  useEffect(() => {
    if (!isDemoMode()) return;
    const s = getDemoSession();
    if (s?.role === "audience" && s.fullName) { setName(s.fullName); setJoined(true); }
  }, []);

  const join = async () => {
    if (!name.trim()) return;
    if (access) return access.login(name, "", eventId);
    if (isDemoMode()) demoLogin('audience', name.trim(), gameState?.competitionId ?? DEMO_COMPETITION_ID);
    setJoined(true);
  };

  useEffect(() => {
    setSelected("");
    setTyped("");
    setConfirm(null);
  }, [question?.id]);
  const answerValue = question?.answerType === "text_input" ? typed : selected;
  const submit = async () => {
    if (!question || !answerValue.trim() || !canSubmit) return;
    if (live) {
      setSending(true);
      setConfirm(null);
      try {
        const choice = question.answerType === "options" && question.options.find(o => o.key === selected);
        await live.submit(choice ? choice.text : answerValue.trim());
        setSubmittedFor(question.id);
      } catch {
        if (useGameStore.getState().activeQuestion?.id === question.id)
          setConfirm("Answer not confirmed. Check the timer and connection.");
      } finally {
        setSending(false);
      }
      return;
    }
    await submitDemoAnswer({ questionId: question.id, answer: answerValue.trim(), responseTimeMs: 0, source: "audience_play_along" });
    setSubmittedFor(question.id); setSelected(""); setTyped(""); setConfirm("Answer received.");
    window.setTimeout(() => setConfirm(null), 2200);
  };

  return (
    <KillSwitchGuard site="audience">
      <main className="min-h-[100dvh] overflow-x-hidden px-4 py-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] md:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="muted-label text-[#2563EB]">Audience / Live</p>
                <SiteTour tourKey="audience" />
              </div>
              <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0D0F0E]">Play Along</h1>
              <p className="mt-1 text-sm text-slate-500">
                <Link href="/guide" className="font-semibold text-[#0A08AB] underline decoration-[#0A08AB]/30 underline-offset-4">User Guide</Link>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ThemeBadge /><ConnectionBadge /><DigitalClock />
            </div>
          </div>

        {!joined ? (
          <div className="card mt-8 space-y-4" data-tour="audience-join">
            <p className="text-sm text-slate-600">Enter a display name to join the play-along. No password needed.</p>
            {access && <EventField value={eventId} onChange={setEventId} />}
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Display name" className="w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB]" />
            <button disabled={!name.trim() || !!(access && (!access.online || access.busy || !eventId.trim()))} onClick={() => void join()} className="min-h-[48px] w-full rounded-full bg-[#0A08AB] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2563EB]">Join</button>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span className="min-w-0 max-w-full break-words">Joined as <span className="font-semibold text-[#0D0F0E]">{live?.name || name}</span></span>
              <span className="rounded-full bg-[#F4F6F9] px-3 py-1 text-xs font-semibold text-slate-500 ring-1 ring-[#E2E8F0]">{audienceCount} in audience</span>
              <span className="text-slate-400">{activeSession?.title ?? "Session"}</span>
            </div>

            <div className="mt-6 flex flex-wrap gap-2" data-tour="audience-tabs">
              <button onClick={() => setTab("play")} className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === "play" ? "bg-[#0A08AB] text-white" : "bg-[#F4F6F9] text-slate-600 ring-1 ring-[#E2E8F0]")}>Play</button>
              <button onClick={() => setTab("leaderboard")} className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === "leaderboard" ? "bg-[#0A08AB] text-white" : "bg-[#F4F6F9] text-slate-600 ring-1 ring-[#E2E8F0]")}>Leaderboard</button>
              <Link href="/guide" className="ml-auto inline-flex items-center text-sm font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-[#0A08AB]">User Guide</Link>
            </div>

            <div className="mt-4">
              <LiveLeaderboardStrip title="Live leaderboard" />
            </div>

            {tab === "play" ? (
              <div className="card mt-4" data-tour="audience-play">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="muted-label text-[#2563EB]">Current question</p>
                    <p className="mt-1 text-sm text-slate-500">Phase: {gameState?.phase ?? "idle"}</p>
                  </div>
                  <div className={cn("rounded-2xl px-4 py-2 font-mono text-xl font-extrabold", gameState?.isTimerRunning ? "bg-[#EEF2FF] text-[#0A08AB]" : "bg-[#F4F6F9] text-slate-400")}>{clock}</div>
                </div>

                {!question ? (
                  <p className="mt-6 text-slate-500">Waiting for the quizmaster to push a question…</p>
                ) : (
                  <>
                    <h2 className="mt-6 font-display text-2xl font-bold text-[#0D0F0E] md:text-3xl">{question.prompt}</h2>

                    {live && <AnswerFeedback questionId={question.id} />}

                    {question.answerType === "options" && (
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        {question.options.map((o) => (
                          <button key={o.key} disabled={!canSubmit} onClick={() => setSelected(o.key)} className={cn("flex min-h-[56px] w-full min-w-0 items-start gap-3 rounded-2xl px-4 py-3.5 text-left text-sm ring-1 transition", selected === o.key ? "bg-[#EEF2FF] ring-[#2563EB] font-semibold text-[#0A08AB]" : "bg-white ring-[#E2E8F0] hover:bg-[#F4F6F9]", !canSubmit && "opacity-70")}>
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#0A08AB] text-xs font-extrabold text-white">{o.key}</span>
                            <span className="min-w-0 flex-1 whitespace-normal break-words pt-1 leading-6">{o.text}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {question.answerType === "boolean" && (
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        {["True", "False"].map((v) => (
                          <button key={v} disabled={!canSubmit} onClick={() => setSelected(v.toLowerCase())} className={cn("min-h-[64px] rounded-2xl px-6 py-4 text-lg font-bold ring-1 transition", selected === v.toLowerCase() ? "bg-[#EEF2FF] ring-[#2563EB] text-[#0A08AB]" : "bg-white ring-[#E2E8F0]", !canSubmit && "opacity-70")}>{v}</button>
                        ))}
                      </div>
                    )}

                    {question.answerType === "text_input" && (
                      <input value={typed} onChange={(e) => setTyped(e.target.value)} disabled={!canSubmit} placeholder="Type your answer" className="mt-6 w-full rounded-2xl bg-[#F4F6F9] px-4 py-3 ring-1 ring-[#E2E8F0] outline-none focus:ring-2 focus:ring-[#0A08AB] disabled:opacity-60" />
                    )}

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button onClick={() => void submit()} disabled={!canSubmit || !answerValue.trim()} className="min-h-[48px] rounded-full bg-[#0A08AB] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2563EB] disabled:opacity-40">Submit answer</button>
                      {!live && submittedFor === question.id && <span className="text-sm font-medium text-emerald-700">Submitted - good luck!</span>}
                      {confirm && <span className="text-sm text-slate-500">{confirm}</span>}
                      {!live && !gameState?.isTimerRunning && question && <span className="text-sm text-slate-500">Timer not running.</span>}
                    </div>

                    {!live && gameState?.isAnswerReveal && question.correctAnswer && (
                      <div className="mt-6 rounded-2xl bg-[#F4F6F9] px-5 py-4 ring-1 ring-[#E2E8F0]">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2563EB]">Correct answer</p>
                        <p className="mt-2 text-lg font-bold text-[#0D0F0E]">{question.correctAnswer}</p>
                        {question.explanation && <p className="mt-2 text-sm text-slate-600">{question.explanation}</p>}
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="mt-4" data-tour="audience-play">
                <LeaderboardTable />
              </div>
            )}

            <div className="mt-6" data-tour="audience-report">
              {!live && <MalpracticeDrawer enabled={controls?.malpracticeReportingEnabled ?? true} label="Flag an issue" />}
            </div>
          </>
        )}
        </div>
      </main>
    </KillSwitchGuard>
  );
}

