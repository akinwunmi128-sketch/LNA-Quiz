"use client";
import { Builder, JoinLinks, ParticipantScores, RoundControls, StageDisplay } from "@/components/live/Host";
import {useEvent} from "@/components/live/context";
import { motion } from "framer-motion";
import { ConnectionBadge } from "@/components/system/ConnectionBadge";
import { DigitalClock } from "@/components/clock/DigitalClock";
import { ShowQrButton } from "@/components/qr/ShowQrButton";
import { ThemeBadge } from "@/components/system/ThemeBadge";
import { KillSwitchGuard } from "@/components/system/KillSwitchGuard";
import { ThemeSwitcher } from "@/components/system/ThemeSwitcher";
import { IntroFieldControls } from "@/components/stage/IntroFieldControls";
import { QuestionFileUploader } from "@/components/import/QuestionFileUploader";
import { RoundSettings } from "@/components/quizmaster/RoundSettings";
import { SiteTour } from '@/components/tour/SiteTour';
import { useGameStore } from "@/stores/useGameStore";
import { useLiveAction } from "@/hooks/useLiveAction";
import { DEMO_COMPETITION_ID, DEMO_COMPETITION_NAME, isDemoMode } from "@/lib/demo/mode";
import { ROUND_TYPE_LABELS, type RoundType } from "@/lib/demo/localSyncAdapter";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

export default function QuizmasterPage() {
  const gameState = useGameStore((s) => s.gameState);
  const activeQuestion = useGameStore((s) => s.activeQuestion);
  const activeSession = useGameStore((s) => s.activeSession);
  const participants = useGameStore((s) => s.demoParticipants);
  const sessions = useGameStore((s) => s.demoSessions);
  const tracker = useGameStore((s) => s.tracker);
  const issueReports = useGameStore((s) => s.issueReports);
  const sessionConfigs = useGameStore((s) => s.sessionConfigs);
  const claimedNumbers = useGameStore((s) => s.claimedNumbers);
  const rapidFire = useGameStore((s) => s.rapidFire);
  const scoreAdjustments = useGameStore((s) => s.scoreAdjustments);
  const stageLeaderboardVisible = useGameStore((s) => s.stageLeaderboardVisible);
  const run = useLiveAction();
  const live=useEvent();
  const eventId=live?.data.competition._id??DEMO_COMPETITION_ID;
  const eventName=live?.data.competition.title??DEMO_COMPETITION_NAME;
  const [scoreTarget, setScoreTarget] = useState("");
  const [scoreDelta, setScoreDelta] = useState("10");
  const [scoreReason, setScoreReason] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<"questions" | "settings">("questions");

  const sessionConfig = activeSession ? sessionConfigs[activeSession.id] : undefined;
  // Each published Convex round is a session. Keep the original four slots
  // visible without sending placeholder IDs to the game controller.
  const rounds = live
    ? sessions.flatMap((session) => sessionConfigs[session.id]?.rounds ?? [])
    : sessionConfig?.rounds ?? [];
  const activeRound = rounds.find((r) => r.id === sessionConfig?.activeRoundId) ?? (live ? undefined : rounds[0]);
  const roundSlots = live ? Array.from({length: Math.max(4, rounds.length)}, (_, i) => rounds[i]) : rounds;
  const canOpenRound = (index: number) => !live || (
    !!sessions[index] && sessions[index].status !== "ended" &&
    (!activeSession || activeSession.status === "ended")
  );
  const activeRoundType: RoundType = activeRound?.type ?? "speed_accuracy";
  const scoreParticipantId = scoreTarget || participants[0]?.id || "";

  useEffect(() => {
    if (!rapidFire.running) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [rapidFire.running]);
  useEffect(() => {
    const onTourStep = (e: Event) => {
      const target = (e as CustomEvent<{ target?: string }>).detail?.target;
      if (target === "qm-import" || target === "qm-settings") setTab("settings");
      if (target === "qm-controls" || target === "qm-round-tools") setTab("questions");
    };
    window.addEventListener("afc-tour-step", onTourStep);
    return () => window.removeEventListener("afc-tour-step", onTourStep);
  }, []);
  const rapidSeconds = rapidFire.endsAt ? Math.max(0, Math.ceil((new Date(rapidFire.endsAt).getTime() - nowMs) / 1000)) : (activeRound?.durationSec ?? 60);

  const claimNumber = (n: number) => { void run("NUMBER_CLAIMED", { number: n }, "quizmaster"); };
  const awardBonus = () => {
    if (!scoreParticipantId) return;
    void run("BONUS_STEAL_AWARDED", { participantId: scoreParticipantId, points: 500, reason: "Bonus steal" }, "quizmaster");
  };
  const applyScore = () => {
    const delta = Number(scoreDelta);
    if (!scoreParticipantId || !delta || Number.isNaN(delta)) return;
    void run("SCORE_ADJUSTED", { participantId: scoreParticipantId, delta, reason: scoreReason }, "quizmaster");
    setScoreReason("");
  };

  const activeIds = new Set(participants.filter((p) => p.status === "active").map((p) => p.id));
  const answeredCount = tracker?.answeredCount ?? 0;
  const totalActive = tracker?.activeCompetitorCount ?? activeIds.size;
  const allAnswered = totalActive > 0 && answeredCount >= totalActive;

  return (
    <KillSwitchGuard site="quizmaster">
      <main className="min-h-[100dvh] px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8">
        <div className="mx-auto mb-4 flex max-w-[1600px] flex-wrap items-center gap-3" data-tour="qm-header">
          <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2563EB]">Quizmaster / Live Console</p>
        </div>
        <div className="mx-auto max-w-7xl">
          <nav aria-label="Quizmaster sections" className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-2 shadow-card ring-1 ring-[#E2E8F0]" data-tour="qm-tabs">
            <button
              type="button"
              onClick={() => setTab("questions")}
              aria-pressed={tab === "questions"}
              className={cn(
                "min-h-[44px] rounded-xl px-4 py-2 text-sm font-extrabold transition",
                tab === "questions" ? "bg-[#0A08AB] text-white shadow-sm" : "text-slate-600 hover:bg-[#F4F6F9]",
              )}
            >
              Questions Control
            </button>
            <button
              type="button"
              onClick={() => setTab("settings")}
              aria-pressed={tab === "settings"}
              className={cn(
                "min-h-[44px] rounded-xl px-4 py-2 text-sm font-extrabold transition",
                tab === "settings" ? "bg-[#0A08AB] text-white shadow-sm" : "text-slate-600 hover:bg-[#F4F6F9]",
              )}
            >
              Settings
            </button>
            <div className="ml-auto flex flex-wrap items-center gap-3 pr-1">
              <SiteTour tourKey="quizmaster" />
              <a href="/guide" className="text-xs font-semibold text-[#0A08AB] underline decoration-[#0A08AB]/30 underline-offset-4">User Guide</a>
            </div>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-slate-500">Quizmaster Dashboard</p>
              <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0D0F0E] md:text-4xl">Live Control</h1>
              <p className="mt-1 text-sm text-slate-500">{eventName}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ThemeBadge />
              <ShowQrButton competitionId={eventId} competitionName={eventName} />
              <a href={"/stage/"+eventId+(live?"?operator=quizmaster":"")} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#0D0F0E] px-4 py-2 text-sm font-bold text-white ring-1 ring-[#0D0F0E] hover:bg-black">
                Open Stage Projector
              </a>
              <ConnectionBadge />
              <div className="rounded-2xl bg-white/90 px-3 py-2 ring-1 ring-[#CBD5E1] shadow-sm"><DigitalClock /></div>
            </div>
          </div>

          {tab === "questions" ? (
          <div className="mt-8 grid gap-6 xl:grid-cols-[1.18fr_.82fr]">
            <section className="space-y-6">
              <div className="rounded-[28px] bg-white p-6 shadow-card" data-tour="qm-controls">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Now running</p>
                    <h2 className="mt-2 font-display text-2xl font-extrabold text-[#0D0F0E]">{activeSession?.title ?? "Waiting for session"}</h2>
                    <p className="mt-1 text-sm text-slate-500">{activeSession?.rules ?? "Select a session to begin."}</p>
                  </div>
                  <div className="rounded-2xl bg-[#F4F6F9] px-4 py-3 ring-1 ring-[#E2E8F0]">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">Phase</p>
                    <p className="mt-1 font-bold capitalize text-[#0D0F0E]">{gameState?.phase ?? "idle"}</p>
                  </div>
                </div>

                <div className="mt-6 rounded-[24px] bg-[#0D0F0E] p-6 text-white ring-1 ring-[#2A2D2C]">
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-500">Current question preview</p>
                  <p className="mt-3 font-display text-2xl font-extrabold leading-tight md:text-4xl">{activeQuestion?.prompt ?? "Waiting for the Quizmaster to push a question."}</p>
                  {gameState?.isAnswerReveal && <p className="mt-4 inline-flex rounded-full bg-white/20 px-4 py-2 text-lg font-bold">Answer: {activeQuestion?.correctAnswer ?? "—"}</p>}
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-[#F4F6F9] p-4 ring-1 ring-[#E2E8F0]">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">Competitors answered</p>
                    <p className="mt-2 font-display text-3xl font-extrabold text-[#0D0F0E] tabular-nums">{answeredCount} / {totalActive}</p>
                    <p className="mt-1 text-[11px] text-slate-500">Active competitors only. Audience excluded.</p>
                  </div>
                  <div className="rounded-2xl bg-[#F4F6F9] p-4 ring-1 ring-[#E2E8F0]">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">Clock</p>
                    <div className="mt-2"><DigitalClock size="md" /></div>
                  </div>
                  <div className="rounded-2xl bg-[#F4F6F9] p-4 ring-1 ring-[#E2E8F0]">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">State version</p>
                    <p className="mt-2 font-display text-3xl font-extrabold text-[#0D0F0E] tabular-nums">{gameState?.stateVersion ?? 0}</p>
                    <p className="mt-1 text-[11px] text-slate-500">Monotonic version gating.</p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button onClick={() => void run("PUSH_QUESTION", { questionId: activeQuestion?.id, startNow: true }, "quizmaster")} className="min-h-[56px] rounded-2xl bg-[#0A08AB] px-5 py-3 font-bold text-white hover:bg-[#070580]">Push Question</button>
                  <button onClick={() => void run("START_TIMER", { timerDurationSec: gameState?.timerDurationSec ?? 10 }, "quizmaster")} className="min-h-[56px] rounded-2xl bg-[#F4F6F9] px-5 py-3 font-bold text-[#0D0F0E] ring-1 ring-[#E2E8F0] hover:bg-[#E2E8F0]/60">Start / Resume Timer</button>
                  <button onClick={() => void run("STOP_TIMER_REVEAL", {}, "quizmaster")} className={cn("min-h-[56px] rounded-2xl px-5 py-3 font-extrabold transition", allAnswered ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" : "bg-[#0A08AB] text-white shadow-lime hover:bg-[#070580]")}>Stop Timer &amp; Show Answer {allAnswered ? "· All answered" : ""}</button>
                  <button onClick={() => void run("NEXT_QUESTION", {}, "quizmaster")} className="min-h-[56px] rounded-2xl bg-[#F4F6F9] px-5 py-3 font-bold text-[#0D0F0E] ring-1 ring-[#E2E8F0] hover:bg-[#E2E8F0]/60">Next Question →</button>
                  {isDemoMode() && <button onClick={() => void run("SIMULATE_ALL_ANSWERED", {}, "quizmaster")} className="min-h-[56px] rounded-2xl bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100">Simulate all answered</button>}
                </div>
              </div>

              <div className="rounded-[28px] bg-white p-6 shadow-card">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Session queue</p>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {sessions.map((s, index) => (
                    <button key={s.id} disabled={!canOpenRound(index)} onClick={() => void run("SET_PHASE", { phase: "session_ready",sessionId:s.id }, "quizmaster")} className={cn("min-h-[72px] rounded-2xl px-4 py-3 text-left ring-1 transition", s.id === activeSession?.id ? "bg-[#0A08AB] text-white ring-transparent shadow-lime" : "bg-[#F4F6F9] text-[#0D0F0E] ring-[#E2E8F0] hover:bg-[#E2E8F0]/60")}>
                      <p className="text-sm font-bold">{s.title}</p>
                      <p className={cn("mt-1 text-[11px]", s.id === activeSession?.id ? "text-white/80" : "text-slate-500")}>{s.countdownDurationSec}s · {s.questionType.replace("_", " ")}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#CBD5E1]" data-tour="qm-round-tools">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">{Math.max(4, rounds.length)}-round format</p>
                    <h2 className="mt-2 font-display text-xl font-extrabold text-[#0D0F0E]">Round operator controls</h2>
                    <p className="mt-1 text-sm text-slate-500">Active round: <span className="font-bold text-[#0D0F0E]">{activeRound?.name ?? "none"}</span> · {live ? (activeSession ? activeSession.allowSelfAdvance ? "Self-paced" : "Host-paced" : "—") : ROUND_TYPE_LABELS[activeRoundType]}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roundSlots.map((r, i) => (
                      <button
                        key={r?.id ?? "empty-" + i}
                        title={r?.name ?? "Round not configured"}
                        aria-pressed={!!r && r.id === activeRound?.id}
                        disabled={!r || !canOpenRound(i)}
                        onClick={() => r && void run("ACTIVE_ROUND_UPDATED", { roundId: r.id }, "quizmaster")}
                        className={cn("min-h-[38px] rounded-lg px-3 text-xs font-extrabold ring-1 disabled:cursor-default", !r && "opacity-50", r && r.id === activeRound?.id ? "bg-[#0A08AB] text-white ring-[#0A08AB]" : "bg-[#F1F5F9] text-[#0D0F0E] ring-[#CBD5E1]")}
                      >
                        R{i + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={cn("mt-4 rounded-2xl p-4 ring-1", activeRoundType === "speed_accuracy" ? "bg-[#EFF6FF] ring-[#3B82F6]" : "bg-[#F8FAFC] ring-[#CBD5E1]")}>
                  <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0A08AB]">Rounds 1 &amp; 2 · Speed &amp; Accuracy</p>
                  <p className="mt-1 text-sm text-slate-600">{activeRound?.durationSec ?? 15}s countdown per question. First tap locks the answer.</p>
                  <button
                    onClick={() => void run("PUSH_QUESTION", { questionId: activeQuestion?.id, timerDurationSec: activeRound?.durationSec ?? 15, startNow: true, lockOnFirstTap: true }, "quizmaster")}
                    className="mt-3 min-h-[48px] rounded-xl bg-[#0A08AB] px-5 text-sm font-extrabold text-white hover:bg-[#070580]"
                  >
                    Push {activeRound?.durationSec ?? 15}s question · lock on first tap
                  </button>
                </div>

                <div className={cn("mt-3 rounded-2xl p-4 ring-1 transition-colors", activeRoundType === "pick_a_number_grid" || activeRoundType === "bonus_steal" ? "bg-[#EFF6FF] ring-[#3B82F6]" : "bg-[#F8FAFC] ring-[#E2E8F0]")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0A08AB]">Round 3 · Pick-a-Number Grid + Bonus Steal</p>
                      <p className="mt-1 text-sm font-medium text-slate-600">
                        <span className="font-bold text-[#0D0F0E] tabular-nums">{claimedNumbers.length}</span> / 30 claimed · <span className="tabular-nums">{30 - claimedNumbers.length}</span> available
                      </p>
                    </div>
                    <button disabled={!!live} onClick={() => void run("NUMBER_CLAIM_CLEARED", {}, "quizmaster")} className="min-h-[38px] rounded-xl bg-white px-3.5 text-xs font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1] transition-colors hover:bg-[#F1F5F9]">Clear grid</button>
                  </div>
                  <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-10">
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => {
                      const claimed = claimedNumbers.includes(n);
                      return (
                        <motion.button
                          key={n}
                          onClick={() => claimNumber(n)}
                          disabled={!!live || claimed}
                          whileHover={!claimed ? { scale: 1.06, y: -1 } : undefined}
                          whileTap={!claimed ? { scale: 0.94 } : undefined}
                          aria-label={claimed ? `Number ${n} claimed` : `Claim number ${n}`}
                          className={cn(
                            "min-h-[40px] rounded-xl text-xs font-extrabold tabular-nums ring-1 transition-colors",
                            claimed
                              ? "cursor-not-allowed bg-[#0D0F0E]/90 text-white/40 ring-[#0D0F0E] line-through"
                              : "bg-white text-[#0D0F0E] ring-[#CBD5E1] shadow-sm hover:bg-[#0A08AB] hover:text-white hover:ring-[#0A08AB]"
                          )}
                        >
                          {n}
                        </motion.button>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-xl bg-white p-3 ring-1 ring-[#E2E8F0]">
                    <select
                      value={scoreParticipantId}
                      onChange={(e) => setScoreTarget(e.target.value)}
                      aria-label="Bonus steal recipient"
                      className="min-h-[44px] flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-base font-semibold text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
                    >
                      {participants.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
                    </select>
                    <motion.button
                      onClick={awardBonus}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      className="min-h-[44px] rounded-xl bg-[#0D0F0E] px-5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#0A08AB]"
                    >
                      Award 500 pts · Bonus Steal
                    </motion.button>
                  </div>
                </div>

                <div className={cn("mt-3 rounded-2xl p-4 ring-1 transition-colors", activeRoundType === "rapid_fire_60s" ? "bg-[#EFF6FF] ring-[#3B82F6]" : "bg-[#F8FAFC] ring-[#E2E8F0]")}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0A08AB]">Round 4 · {activeRound?.durationSec ?? 60}s Verbal Timer</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700 ring-1 ring-emerald-200 tabular-nums">Correct {rapidFire.correct}</span>
                        <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700 ring-1 ring-rose-200 tabular-nums">Wrong {rapidFire.wrong}</span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600 ring-1 ring-slate-200 tabular-nums">Skip {rapidFire.skip}</span>
                      </div>
                    </div>
                    <span className={cn("font-display text-4xl font-extrabold tabular-nums transition-colors", rapidSeconds <= 10 && rapidFire.running ? "text-rose-600" : "text-[#0D0F0E]")}>
                      {String(rapidSeconds).padStart(2, "0")}s
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <motion.button disabled={!!live} whileTap={{ scale: 0.97 }} onClick={() => void run("RAPID_FIRE_START", { durationSec: activeRound?.durationSec ?? 60 }, "quizmaster")} className="min-h-[46px] rounded-xl bg-[#0A08AB] px-5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#070580]">Start 60s timer</motion.button>
                    <motion.button whileTap={{ scale: 0.97 }} onClick={() => void run("RAPID_FIRE_STOP", {}, "quizmaster")} disabled={!rapidFire.running} className="min-h-[46px] rounded-xl bg-white px-4 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1] transition-colors hover:bg-[#F1F5F9] disabled:opacity-40">Stop</motion.button>
                    <div className="ml-auto flex flex-wrap gap-2">
                      {(["correct", "wrong", "skip"] as const).map((outcome) => (
                        <motion.button
                          key={outcome}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => void run("RAPID_FIRE_MARK", { outcome }, "quizmaster")}
                          disabled={!rapidFire.running}
                          className={cn(
                            "min-h-[46px] rounded-xl px-5 text-sm font-extrabold transition-colors disabled:opacity-40",
                            outcome === "correct"
                              ? "bg-[#0A08AB] text-white hover:bg-[#070580]"
                              : outcome === "wrong"
                              ? "bg-[#0D0F0E] text-white hover:bg-black"
                              : "bg-white text-[#0D0F0E] ring-1 ring-[#CBD5E1] hover:bg-[#F1F5F9]"
                          )}
                        >
                          {outcome[0].toUpperCase() + outcome.slice(1)}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className={cn("mt-3 rounded-2xl p-4 ring-1", activeRoundType === "custom_tie_breaker" ? "bg-[#EFF6FF] ring-[#3B82F6]" : "bg-[#F8FAFC] ring-[#CBD5E1]")}>
                  <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#0A08AB]">Custom / Tie-Breaker</p>
                  <p className="mt-1 text-sm text-slate-600">Use the standard push controls above, then apply a ± points override for the deciding score.</p>
                </div>
              </div>

              <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#CBD5E1]">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Score override</p>
                <h2 className="mt-2 font-display text-xl font-extrabold text-[#0D0F0E]">± Points</h2>
                <p className="mt-1 text-sm text-slate-500">Optional reason note; updates Stage live.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <select
                    value={scoreParticipantId}
                    onChange={(e) => setScoreTarget(e.target.value)}
                    aria-label="Competitor"
                    className="min-h-[46px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-semibold text-[#0D0F0E]"
                  >
                    {participants.map((p) => <option key={p.id} value={p.id}>{p.fullName} · {p.totalScore} pts</option>)}
                  </select>
                  <input
                    type="number"
                    value={scoreDelta}
                    onChange={(e) => setScoreDelta(e.target.value)}
                    aria-label="Point adjustment"
                    className="min-h-[46px] w-24 rounded-xl border border-[#CBD5E1] bg-white px-3 text-center text-base font-bold text-[#0D0F0E]"
                  />
                  <input
                    value={scoreReason}
                    onChange={(e) => setScoreReason(e.target.value)}
                    placeholder="Reason (optional)"
                    className="min-h-[46px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 text-base text-[#0D0F0E]"
                  />
                  <button onClick={applyScore} className="min-h-[46px] rounded-xl bg-[#0A08AB] px-5 text-sm font-extrabold text-white hover:bg-[#070580]">Apply</button>
                </div>
                {scoreAdjustments.length > 0 && (
                  <p className="mt-3 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs text-[#0D0F0E] ring-1 ring-[#CBD5E1]">
                    Latest: <span className="font-mono font-extrabold text-[#0A08AB]">{scoreAdjustments[0].delta > 0 ? "+" : ""}{scoreAdjustments[0].delta}</span> {scoreAdjustments[0].participantName} · {scoreAdjustments[0].reason}
                  </p>
                )}
              </div>

            </section>

            <aside className="space-y-6">
              <div className="rounded-[28px] bg-white p-6 shadow-card">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Competitor tracker</p>
                <div className="mt-4 space-y-3">
                  {participants.map((p) => {
                    const answered = answeredCount >= totalActive;
                    return (
                      <div key={p.id} className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl bg-[#F8FAF9] px-4 py-3 ring-1 ring-[#CBD5E1]">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0D0F0E]">{p.fullName}</p>
                          <p className="truncate text-xs text-slate-500">{p.branchChurch} · {p.status}</p>
                        </div>
                        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", p.status !== "active" ? "bg-slate-100 text-slate-500" : answered ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-1 ring-amber-200")}>
                          {p.status !== "active" ? "Excluded" : answered ? "Answered" : "Pending"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[28px] bg-white p-6 shadow-card">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Motion stage</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button onClick={() => void run("STAGE_ANIMATION", { animation: "intro" }, "quizmaster")} className="min-h-[52px] rounded-2xl bg-[#F1F5F9] px-3 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">Intro spotlight</button>
                  <button onClick={() => void run("STAGE_ANIMATION", { animation: "winner_reveal" }, "quizmaster")} className="min-h-[52px] rounded-2xl bg-[#F1F5F9] px-3 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">Final winners podium</button>
                  <button
                    onClick={() => void run("STAGE_LEADERBOARD_TOGGLED", { visible: !stageLeaderboardVisible }, "quizmaster")}
                    aria-pressed={stageLeaderboardVisible}
                    className={cn(
                      "min-h-[52px] rounded-2xl px-3 text-sm font-bold ring-1 transition",
                      stageLeaderboardVisible ? "bg-[#0A08AB] text-white ring-[#0A08AB]" : "bg-[#F1F5F9] text-[#0D0F0E] ring-[#CBD5E1]",
                    )}
                  >
                    {stageLeaderboardVisible ? "Hide stage leaderboard" : "Show stage leaderboard"}
                  </button>
                  <button disabled={!!live} onClick={() => void run("STAGE_ANIMATION", { animation: "confetti" }, "quizmaster")} className="min-h-[52px] rounded-2xl bg-[#F1F5F9] px-3 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">Confetti</button>
                </div>
              </div>

              
            <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#CBD5E1]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Integrity</p>
                  <h2 className="mt-2 font-display text-xl font-extrabold text-[#0D0F0E]">Flagged issues</h2>
                </div>
                <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-semibold text-[#0D0F0E] ring-1 ring-[#CBD5E1]">{issueReports.length}</span>
              </div>
              <div className="mt-4 space-y-2">
                {issueReports.length === 0 ? (
                  <p className="rounded-2xl bg-[#F8FAFC] px-4 py-3 text-sm text-slate-500 ring-1 ring-[#CBD5E1]">No flagged issues reported.</p>
                ) : (
                  issueReports.slice(0, 5).map((r) => (
                    <div key={r.id} className="rounded-2xl bg-[#F8FAFC] px-4 py-3 ring-1 ring-[#CBD5E1]">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{r.source}</p>
                        <p className="text-[11px] text-slate-400">{new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                      <p className="mt-1 text-base text-[#0D0F0E]">{r.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
            </aside>
          </div>
          ) : (
          <div className="mt-8 grid gap-6 xl:grid-cols-[1.18fr_.82fr]">
            <section className="space-y-6">
              <div data-tour="qm-import">
                <QuestionFileUploader />
              </div>
              <RoundSettings />
              <ThemeSwitcher actorRole="quizmaster" />
              {live && <RoundControls data={live.data} run={live.run} />}
              {live && <div className="rounded-[28px] bg-white p-6 shadow-card"><Builder run={live.run} /></div>}
              {live && <ParticipantScores run={live.run} />}
            </section>

            <aside className="space-y-6" data-tour="qm-settings">
              <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">QR &amp; stage links</p>
                <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">Join &amp; projector tools</h2>
                <p className="mt-1 text-sm text-slate-500">Share the audience QR code or open the stage view on the projector.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ShowQrButton competitionId={eventId} competitionName={eventName} />
                  <a href={"/stage/" + eventId + (live ? "?operator=quizmaster" : "")} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#0D0F0E] px-4 py-2 text-sm font-bold text-white ring-1 ring-[#0D0F0E] hover:bg-black">
                    Open Stage Projector
                  </a>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F6F9] px-4 py-3 ring-1 ring-[#E2E8F0]">
                  <div>
                    <p className="text-sm font-bold text-[#0D0F0E]">Live leaderboard on stage</p>
                    <p className="text-xs text-slate-500">Flash horizontal standings during active rounds.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void run("STAGE_LEADERBOARD_TOGGLED", { visible: !stageLeaderboardVisible }, "quizmaster")}
                    aria-pressed={stageLeaderboardVisible}
                    className={cn(
                      "min-h-[40px] rounded-xl px-3 text-xs font-extrabold ring-1 transition",
                      stageLeaderboardVisible ? "bg-[#0D0F0E] text-white ring-[#0D0F0E]" : "bg-[#0A08AB] text-white ring-[#0A08AB]",
                    )}
                  >
                    {stageLeaderboardVisible ? "Switch to Question View" : "Show Leaderboard"}
                  </button>
                </div>
              </div>
              <IntroFieldControls compact />
              {live && <StageDisplay data={live.data} run={live.run} />}
              {live && <JoinLinks data={live.data} run={live.run} />}
            </aside>
          </div>
          )}
        </div>
      </main>
    </KillSwitchGuard>
  );
}


