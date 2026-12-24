"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {useEvent} from "@/components/live/context";
import { useRealtimeGame } from "@/hooks/useRealtimeGame";
import { KillSwitchGuard } from "@/components/system/KillSwitchGuard";
import { DigitalClock } from "@/components/clock/DigitalClock";
import { ConnectionBadge } from "@/components/system/ConnectionBadge";
import { ThemeBadge } from "@/components/system/ThemeBadge";
import { ParticipantIntroSpotlight } from "@/components/stage/ParticipantIntroSpotlight";
import { PodiumReveal } from "@/components/stage/PodiumReveal";
import { LiveLeaderboardStrip } from "@/components/leaderboard/LiveLeaderboardStrip";
import { useGameStore } from "@/stores/useGameStore";

export default function StagePage() {
  const params = useParams<{ competitionId: string }>();
  return <StageInner competitionId={params.competitionId} />;
}

function StageInner({ competitionId }: { competitionId: string }) {
  const live=useEvent();
  useRealtimeGame(competitionId);
  const gameState = useGameStore((s) => s.gameState);
  const activeQuestion = useGameStore((s) => s.activeQuestion);
  const activeSession = useGameStore((s) => s.activeSession);
  const showQr = useGameStore((s) => s.showQrOnStage);
  const stageLeaderboardVisible = useGameStore((s) => s.stageLeaderboardVisible);
  const audienceUrl = useGameStore((s) => s.audienceUrl) || `/audience?comp=${encodeURIComponent(competitionId)}`;
  const audienceCount = useGameStore((s) => s.demoAudienceCount);
  const lastAnimation = useGameStore((s) => s.lastAnimation);
  const sessionConfigs = useGameStore((s) => s.sessionConfigs);
  const rapidFire = useGameStore((s) => s.rapidFire);
  const scoreAdjustments = useGameStore((s) => s.scoreAdjustments);

  const sessionConfig = activeSession ? sessionConfigs[activeSession.id] : undefined;
  const sessionCode = live?.data.competition.joinCode ?? live?.data.competition._id ?? sessionConfig?.code ?? '------';
  const activeRound = sessionConfig?.rounds.find((r) => r.id === sessionConfig.activeRoundId);
  const latestAdjustment = scoreAdjustments[0];
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const rapidSeconds = rapidFire.endsAt ? Math.max(0, Math.ceil((new Date(rapidFire.endsAt).getTime() - nowMs) / 1000)) : 0;
  const animationName = lastAnimation?.name;
  const animationFresh = !!lastAnimation && nowMs - lastAnimation.at < 3500;
  const spotlight = animationFresh && (animationName === "spotlight_pulse" || animationName === "stage_transition");
  const confetti = animationFresh && animationName === "confetti";
  // The 3-place podium is reserved for the final winners reveal only.
  const finalPodium = gameState?.phase === "podium";
  const intro = !finalPodium && !stageLeaderboardVisible && (
    gameState?.phase === "intro" || (animationFresh && (animationName === "intro" || animationName === "participant_intro"))
  );
  const scene = showQr ? "qr"
    : finalPodium ? "podium"
    : stageLeaderboardVisible ? "leaderboard"
    : intro ? "intro"
    : gameState?.isAnswerReveal ? "answer" : "question";

  return (
    <KillSwitchGuard site="stage">
      <main className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-[#0D0F0E] p-7 pb-[calc(1.75rem+env(safe-area-inset-bottom))] text-white md:p-12">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-[-10rem] h-[30rem] w-[30rem] rounded-full bg-[#2563EB]/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute right-[-8rem] top-[20%] h-[24rem] w-[24rem] rounded-full bg-[#2563EB]/20 blur-3xl" />
        <AnimatePresence>
          {spotlight && (
            <motion.div key={`spotlight-${lastAnimation?.at ?? 0}`} aria-hidden className="pointer-events-none absolute inset-0 z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="absolute left-1/2 top-[18%] h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-[#2563EB]/25 blur-3xl" initial={{ scale: 0.7, opacity: 0.2 }} animate={{ scale: [0.8, 1.15, 1], opacity: [0.2, 0.9, 0.35] }} transition={{ duration: 1.4 }} />
              <motion.div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#3B82F6]/20 to-transparent" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.35] }} transition={{ duration: 1.2 }} />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {confetti && (
            <motion.div key={`confetti-${lastAnimation?.at ?? 0}`} aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
              {Array.from({ length: 28 }).map((_, i) => (
                <motion.span
                  key={i}
                  className="absolute top-[-8%] h-3 w-2 rounded-sm"
                  style={{ left: `${(i * 100) / 28}%`, backgroundColor: ["#2563EB", "#0A08AB", "#FFFFFF", "#93C5FD"][i % 4] }}
                  initial={{ y: -20, rotate: 0, opacity: 0 }}
                  animate={{ y: "115vh", rotate: 220 + i * 18, opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 2.2 + (i % 5) * 0.12, delay: (i % 7) * 0.04, ease: "easeOut" }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#93C5FD]">AFC LNA Quiz · Stage</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p className="font-display text-lg font-extrabold tracking-tight text-white md:text-2xl">{activeSession?.title ?? competitionId}</p>
              {activeRound && (
                <span className="inline-flex items-center rounded-full bg-[#0A08AB]/45 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-[#BFDBFE] ring-1 ring-[#3B82F6]/60">
                  {activeRound.name}
                </span>
              )}
            </div>
          </div>
          <div className="inline-flex items-center gap-4 rounded-2xl bg-[#0A08AB] px-6 py-2.5 shadow-[0_10px_32px_rgba(10,8,171,0.45)] ring-2 ring-[#3B82F6]/80">
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-white/85">Session code</span>
            <span className="break-all font-mono text-3xl font-extrabold tracking-[0.26em] text-white md:text-4xl">{sessionCode}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ThemeBadge />
            <ConnectionBadge />
            <div className="rounded-2xl bg-white/10 px-4 py-2 ring-1 ring-white/15 backdrop-blur">
              <DigitalClock size="lg" className="!text-[#60A5FA]" />
            </div>
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center py-10">
          <AnimatePresence mode="wait">
            {scene === "qr" && (
              <motion.div key="qr" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ type: "spring", stiffness: 220, damping: 24 }} className="text-center">
                <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#BFDBFE]">Join the Audience Quiz</p>
                <h2 className="mt-3 font-display text-4xl font-extrabold text-white md:text-5xl">Scan to play along</h2>
                <div className="mx-auto mt-8 inline-block rounded-[32px] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.35)] ring-4 ring-[#3B82F6]">
                  <QRCodeSVG value={audienceUrl} size={340} level="M" includeMargin />
                </div>
                <p className="mt-6 font-mono text-xl text-[#93C5FD]">{live?.data.competition.joinCode ? audienceUrl.split("?")[0] : audienceUrl}</p>
                <p className="mt-3 inline-flex items-center gap-3 rounded-full bg-[#0A08AB] px-5 py-2 ring-1 ring-[#3B82F6]">
                  <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/80">Session code</span>
                  <span className="break-all font-mono text-2xl font-extrabold tracking-[0.24em] text-white">{sessionCode}</span>
                </p>
                <p className="mt-3 inline-flex rounded-full bg-[#2563EB]/20 px-4 py-2 text-sm font-semibold text-[#BFDBFE] ring-1 ring-[#3B82F6]/35">{live?"—":audienceCount} connected audience</p>
              </motion.div>
            )}

            {scene === "podium" && (
              <motion.div
                key="podium"
                className="w-full"
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 200, damping: 24 }}
              >
                <PodiumReveal />
              </motion.div>
            )}

            {scene === "leaderboard" && (
              <motion.div
                key="live-leaderboard"
                className="w-full max-w-7xl"
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.99 }}
                transition={{ type: "spring", stiffness: 220, damping: 26 }}
              >
                <div className="mb-8 text-center">
                  <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#BFDBFE]">Live standings</p>
                  <h2 className="mt-3 font-display text-4xl font-extrabold text-white md:text-6xl">Leaderboard</h2>
                  <p className="mt-2 text-sm font-semibold text-white/70 md:text-base">Scores update in real time as questions are answered</p>
                </div>
                <LiveLeaderboardStrip variant="stage" title="Live standings" max={20} />
              </motion.div>
            )}

            {scene === "intro" && (
              <motion.div
                key="intro"
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 210, damping: 24 }}
                className="w-full max-w-5xl"
              >
                <ParticipantIntroSpotlight />
              </motion.div>
            )}

            {(scene === "question" || scene === "answer") && (
              <motion.div key={activeQuestion?.id ?? scene} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ type: "spring", stiffness: 220, damping: 26 }} className="w-full max-w-6xl text-center">
                <span className="rounded-full bg-[#2563EB]/20 px-5 py-2 text-sm font-extrabold uppercase tracking-[0.2em] text-[#BFDBFE] ring-1 ring-[#3B82F6]/35">
                  {activeSession?.title ?? "Live Session"}
                </span>
                <h1 className="question-hero mx-auto mt-8 max-w-5xl text-white">
                  {activeQuestion?.prompt ?? "Stand by for the next question"}
                </h1>

                {activeQuestion && !!activeQuestion.options?.length && (
                  <div className="mx-auto mt-10 grid max-w-5xl gap-4 text-left md:grid-cols-2">
                    {activeQuestion.options.map((o) => {
                      const revealed = !!gameState?.isAnswerReveal;
                      const correct = revealed && (activeQuestion.correctAnswer === o.key || activeQuestion.correctAnswer?.toLowerCase() === o.text?.toLowerCase());
                      return (
                        <div key={o.key} className={[
                          "flex items-center gap-4 rounded-[22px] px-6 py-5 text-xl font-semibold ring-1 backdrop-blur transition",
                          revealed && correct ? "bg-[#0A08AB] text-white ring-[#3B82F6] shadow-[0_10px_30px_rgba(10,8,171,0.35)]" :
                          revealed ? "bg-white/5 text-white/55 ring-white/10" :
                          "bg-white/10 text-white ring-white/20",
                        ].join(" ")}>
                          <span className={["flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold", revealed && correct ? "bg-white/20 text-white" : "bg-[#0A08AB]/25 text-[#BFDBFE]"].join(" ")}>
                            {o.key}
                          </span>
                          <span>{o.text}</span>
                          {revealed && correct && <span className="ml-auto text-sm font-extrabold uppercase tracking-[0.16em]">Correct</span>}
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeQuestion?.answerType === "text_input" && !gameState?.isAnswerReveal && (
                  <p className="mt-10 text-2xl font-semibold text-[#BFDBFE]">Participants are submitting their answers…</p>
                )}
                {gameState?.isAnswerReveal && activeQuestion?.correctAnswer && (
                  <p className="mt-10 text-2xl font-bold text-[#BFDBFE]">
                    Answer: <span className="text-white">{activeQuestion.correctAnswer}</span>
                  </p>
                )}
                {gameState?.isAnswerReveal && activeQuestion?.explanation && (
                  <p className="mx-auto mt-6 max-w-4xl text-lg text-white/75">{activeQuestion.explanation}</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {(scene === "question" || scene === "answer" || scene === "intro") && (
          <div className="relative mb-4">
            <LiveLeaderboardStrip variant="stage" title="Live leaderboard" max={10} />
          </div>
        )}

        <AnimatePresence>
          {(latestAdjustment || rapidFire.running) && (
            <motion.div
              key="stage-live-banners"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="relative mb-4 flex flex-wrap items-center justify-center gap-3"
            >
              <AnimatePresence mode="popLayout">
                {rapidFire.running && (
                  <motion.div
                    key="rapid-fire-banner"
                    initial={{ opacity: 0, y: 18, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 12, scale: 0.95 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="inline-flex items-center gap-4 rounded-2xl bg-[#0D0F0E]/95 px-6 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)] ring-2 ring-[#3B82F6]/80 backdrop-blur"
                  >
                    <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#93C5FD]">60s Rapid-Fire</span>
                    <span className={`font-display text-3xl font-extrabold tabular-nums ${rapidSeconds <= 10 ? "text-rose-400" : "text-white"}`}>
                      {String(rapidSeconds).padStart(2, "0")}s
                    </span>
                    <span className="text-sm font-bold text-white/85">C {rapidFire.correct} · W {rapidFire.wrong} · S {rapidFire.skip}</span>
                  </motion.div>
                )}
                {latestAdjustment && (
                  <motion.div
                    key={latestAdjustment.id}
                    initial={{ opacity: 0, y: 18, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 280, damping: 24 }}
                    className="inline-flex items-center gap-3 rounded-2xl bg-[#0A08AB] px-5 py-2.5 shadow-[0_12px_32px_rgba(10,8,171,0.4)] ring-1 ring-[#3B82F6]"
                  >
                    <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/80">Score update</span>
                    <span className="rounded-lg bg-white/15 px-2.5 py-0.5 font-mono text-lg font-extrabold text-white">
                      {latestAdjustment.delta > 0 ? "+" : ""}{latestAdjustment.delta}
                    </span>
                    <span className="text-sm font-semibold text-white/95">{latestAdjustment.participantName} · {latestAdjustment.reason}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="relative flex items-center justify-between text-sm font-semibold text-white/70">
          <span className="rounded-full bg-white/10 px-4 py-2 ring-1 ring-white/15">
            {finalPodium ? "Final winners" : stageLeaderboardVisible ? "Live leaderboard on stage" : gameState?.isAnswerReveal ? "Answer revealed" : activeQuestion ? "Question live" : "Ready"}
          </span>
          <span className="rounded-full bg-white/10 px-4 py-2 ring-1 ring-white/15">AFC LNA Conference</span>
        </footer>
      </main>
    </KillSwitchGuard>
  );
}
