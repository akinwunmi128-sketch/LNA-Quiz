"use client";
import {useEvent} from "@/components/live/context";
import { Admin, Builder, Activity, JoinLinks, ParticipantScores, RoundControls, StageDisplay } from "@/components/live/Host";
import { useState } from "react";
function Icon({ d, className }: { d: string; className?: string }) {
  return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true"><path d={d} /></svg>;
}
const CheckIcon = ({ className }: { className?: string }) => <Icon className={className} d="M4.5 10.5 8.2 14 15.5 6.5" />;
const CopyIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="7" y="7" width="9" height="9" rx="1.8" /><path d="M5 13H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v1" />
  </svg>
);
const DownloadIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M10 3v9" /><path d="m6.5 9.5 3.5 3.5 3.5-3.5" /><path d="M4 15.5h12" />
  </svg>
);
import { ConnectionBadge } from "@/components/system/ConnectionBadge";
import { DigitalClock } from "@/components/clock/DigitalClock";
import { ShowQrButton } from "@/components/qr/ShowQrButton";
import { QuestionImportWizard } from "@/components/import/QuestionImportWizard";
import { ThemeBadge } from "@/components/system/ThemeBadge";
import { ThemeSwitcher } from "@/components/system/ThemeSwitcher";
import { IntroFieldControls } from "@/components/stage/IntroFieldControls";
import { StageProjectorPreview } from "@/components/stage/StageProjectorPreview";
import { useGameStore } from "@/stores/useGameStore";
import { SiteTour } from '@/components/tour/SiteTour';
import { useLiveAction } from "@/hooks/useLiveAction";
import { DEMO_COMPETITION_ID, DEMO_COMPETITION_NAME } from "@/lib/demo/mode";
import { makeSessionCode, ROUND_TYPE_LABELS, type SessionRound, type RoundType } from "@/lib/demo/localSyncAdapter";
import { cn } from "@/lib/utils";
import { generateBulkPasswords, buildCredentialRoster } from "@/lib/utils/password";
import type { SystemControls } from "@/types/domain";

const CONTROL_ROWS: Array<[keyof SystemControls, string]> = [
  ["participantSiteEnabled", "Participant site"],
  ["quizmasterSiteEnabled", "Quizmaster site"],
  ["audienceSiteEnabled", "Audience site"],
  ["stageSiteEnabled", "Stage projector"],
  ["globalClockEnabled", "Global digital clock (MM:SS)"],
];

const SITE_CONTROLS: typeof CONTROL_ROWS = [
  ["audienceVotingEnabled", "Audience voting"],
  ["audiencePlayAlongEnabled", "Audience play-along"],
  ["audiencePredictionEnabled", "Audience predictions"],
  ["audiencePredictionLocked", "Lock predictions"],
  ["malpracticeReportingEnabled", "Issue reporting"],
  ["qrJoinEnabled", "QR join"],
  ["participantSubmissionsEnabled", "Participant submissions"],
  ["participantProfileEditEnabled", "Participant profile editing"],
];

export default function AdminPage() {
  const controls = useGameStore((s) => s.systemControls);
  const gameState = useGameStore((s) => s.gameState);
  const stageLeaderboardVisible = useGameStore((s) => s.stageLeaderboardVisible);
  const tracker = useGameStore((s) => s.tracker);
  const presence = useGameStore((s) => s.presenceCounts);
  const issueReports = useGameStore((s) => s.issueReports);
  const introSpotlight = useGameStore((s) => s.introSpotlight);
  const sessions = useGameStore((s) => s.demoSessions);
  const activeSession = useGameStore((s) => s.activeSession);
  const sessionConfigs = useGameStore((s) => s.sessionConfigs);
  const participants = useGameStore((s) => s.demoParticipants);
  const scoreAdjustments = useGameStore((s) => s.scoreAdjustments);
  const participantCount = participants.length;
  const run = useLiveAction();
  const live=useEvent();
  const eventId=live?.data.competition._id??DEMO_COMPETITION_ID;
  const eventName=live?.data.competition.title??DEMO_COMPETITION_NAME;
  const [roster, setRoster] = useState<string | null>(null);
  const [copiedRoster, setCopiedRoster] = useState(false);
  const [firedAnimation, setFiredAnimation] = useState<string | null>(null);
  const [newSessionTitle, setNewSessionTitle] = useState("");
  const [newRoundName, setNewRoundName] = useState("");
  const [newRoundType, setNewRoundType] = useState<RoundType>("custom_tie_breaker");
  const [scoreTarget, setScoreTarget] = useState("");
  const [scoreDelta, setScoreDelta] = useState("10");
  const [scoreReason, setScoreReason] = useState("");

  const sessionConfig = activeSession ? sessionConfigs[activeSession.id] : undefined;
  const rounds = sessionConfig?.rounds ?? [];
  const sessionCode = live?(live.data.competition.joinCode ?? eventId):sessionConfig?.code ?? "------";
  const scoreParticipantId = scoreTarget || participants[0]?.id || "";

  const enabled = (key: keyof SystemControls) => controls?.[key] !== false;
  const toggle = (key: keyof SystemControls) => {
    void run("KILL_SWITCH_UPDATED", { controls: { [key]: !enabled(key) }, target: key }, "admin");
  };
  const toggleStageLeaderboard = () => {
    void run("STAGE_LEADERBOARD_TOGGLED", { visible: !stageLeaderboardVisible }, "admin");
  };

  const generateRoster = () => {
    const passwords = generateBulkPasswords(5, 10);
    const rows = ["Adaeze Okafor", "Musa Ibrahim", "Grace Eze", "Samuel Adeyemi", "John Okafor"]
      .map((fullName, i) => ({ fullName, branchChurch: "LNA", password: passwords[i], phase: "quiz_day" as const }));
    setRoster(buildCredentialRoster(rows));
    setCopiedRoster(false);
  };

  const copyRoster = async () => {
    if (!roster) return;
    await navigator.clipboard?.writeText(roster);
    setCopiedRoster(true);
    window.setTimeout(() => setCopiedRoster(false), 1600);
  };

  const downloadRoster = () => {
    if (!roster) return;
    const blob = new Blob([roster], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "afc-lna-quiz-day-roster.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const fireAnimation = async (animation: "winner_reveal" | "intro" | "spotlight_pulse" | "confetti", label: string) => {
    await run("STAGE_ANIMATION", { animation, durationMs: 2600 }, "admin");
    setFiredAnimation(label);
    window.setTimeout(() => setFiredAnimation((cur) => (cur === label ? null : cur)), 1600);
  };

  const spotlightAction = async (action: "prev" | "toggle" | "next") => {
    await run("INTRO_SPOTLIGHT_UPDATED", { action }, "admin");
  };

  const updateRounds = (next: SessionRound[]) => {
    void run("SESSION_ROUNDS_UPDATED", { rounds: next }, "admin");
  };
  const addRound = () => {
    const name = newRoundName.trim() || `Round ${rounds.length + 1}`;
    const defaultDuration = newRoundType === 'rapid_fire_60s' ? 60 : newRoundType === 'speed_accuracy' ? 15 : 20;
    updateRounds([...rounds, { id: `round-${Date.now().toString(36)}`, name, type: newRoundType, durationSec: defaultDuration }]);
    setNewRoundName("");
  };
  const renameRound = (id: string, name: string) => {
    if (!name) return;
    updateRounds(rounds.map((r) => (r.id === id ? { ...r, name } : r)));
  };
  const changeRoundType = (id: string, type: RoundType) => {
    updateRounds(rounds.map((r) => (r.id === id ? { ...r, type } : r)));
  };
  const changeRoundDuration = (id: string, durationSec: number) => {
    const safe = Math.max(5, Math.min(600, Math.round(durationSec || 0)));
    updateRounds(rounds.map((r) => (r.id === id ? { ...r, durationSec: safe } : r)));
  };
  const moveRound = (index: number, direction: -1 | 1) => {
    const next = [...rounds];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    updateRounds(next);
  };
  const removeRound = (id: string) => updateRounds(rounds.filter((r) => r.id !== id));
  const activateRound = (id: string) => { void run("ACTIVE_ROUND_UPDATED", { roundId: id }, "admin"); };
  const createSession = () => {
    const title = newSessionTitle.trim();
    if (!title) return;
    void run("SESSION_CREATED", { title, code: makeSessionCode() }, "admin");
    setNewSessionTitle("");
  };
  const switchSession = (id: string) => { void run("ACTIVE_SESSION_SWITCHED", { sessionId: id }, "admin"); };
  const applyScore = () => {
    const delta = Number(scoreDelta);
    if (!scoreParticipantId || !delta || Number.isNaN(delta)) return;
    void run("SCORE_ADJUSTED", { participantId: scoreParticipantId, delta, reason: scoreReason }, "admin");
    setScoreReason("");
  };

  const renderSwitches = (rows: typeof CONTROL_ROWS) => (
              <div className="mt-4 space-y-3">
                {rows.map(([key, label]) => (
                  <div key={key} className="flex min-h-[56px] items-center justify-between gap-4 rounded-2xl bg-[#F8FAF9] px-4 py-3 ring-1 ring-[#CBD5E1]">
                    <span className="font-medium text-[#0D0F0E]">{label}</span>
                    <button onClick={() => toggle(key)} aria-label={`Toggle ${label}`} aria-pressed={enabled(key)} className={cn("relative h-8 w-14 shrink-0 rounded-full transition", enabled(key) ? "bg-emerald-500" : "bg-slate-300")}>
                      <span className={cn("absolute top-1 h-6 w-6 rounded-full bg-white shadow transition", enabled(key) ? "left-7" : "left-1")} />
                    </button>
                  </div>
                ))}
              </div>
  );

  const telemetry = [
    [live?"Competitors online":"Active connections", String(presence.activeCompetitorCount + presence.connectedAudienceCount)],
    ["Competitor answers", `${tracker?.answeredCount ?? 0} / ${tracker?.activeCompetitorCount ?? (live?participantCount:5)}`],
    ["Audience online", live?"—":String(presence.connectedAudienceCount)],
    ["State version", String(gameState?.stateVersion ?? 1)],
  ];

  return (
    <main className="min-h-[100dvh] px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8">
      <div className="mx-auto mb-4 flex max-w-[1600px] flex-wrap items-center gap-3" data-tour="admin-header">
        <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2563EB]">Admin Control Room</p>
        <SiteTour tourKey="admin" />
        <a href="/guide" className="text-xs font-semibold text-[#0A08AB] underline decoration-[#0A08AB]/30 underline-offset-4">User Guide</a>
      </div>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-slate-500">Admin Master Control</p>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0D0F0E] md:text-4xl">Operations Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">{eventName}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ThemeBadge />
            <ShowQrButton competitionId={eventId} competitionName={eventName} />
            <a href={"/stage/"+eventId+(live?"?operator=admin":"")} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-[44px] items-center rounded-2xl bg-[#0D0F0E] px-4 py-2 text-sm font-bold text-white ring-1 ring-[#0D0F0E] hover:bg-black">
              Open Stage Projector
            </a>
            <ConnectionBadge />
            <div className="rounded-2xl bg-white/90 px-3 py-2 ring-1 ring-[#CBD5E1] shadow-sm"><DigitalClock /></div>
          </div>
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[.92fr_1.08fr]">
          <section className="space-y-6">
            <div className="rounded-[28px] bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-extrabold text-[#0D0F0E]">Global kill-switches</h2>
              <p className="mt-1 text-sm text-slate-500">Disabled sub-sites show a locked pause screen without dropping session state.</p>
              {renderSwitches(CONTROL_ROWS)}
            </div>

            <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]" data-tour="admin-sessions">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Sessions &amp; rounds</p>
                  <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">Multi-session control</h2>
                  <p className="mt-1 text-sm text-slate-500">{live?"Create a round with questions, then select it to open it.":"Create, switch, and shape the 4-round blueprint. Each session gets a unique 6-character join code."}</p>
                </div>
                <span className="rounded-xl bg-[#0A08AB] px-4 py-2 font-mono text-lg font-extrabold break-all tracking-[0.2em] text-white shadow-sm ring-1 ring-[#070580]">{sessionCode}</span>
              </div>

              <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">Active session</p>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => switchSession(s.id)}
                    className={cn(
                      "flex min-h-[60px] items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left ring-1 transition",
                      s.id === activeSession?.id ? "bg-[#0A08AB] text-white ring-[#0A08AB] shadow-lime" : "bg-[#F4F6F9] text-[#0D0F0E] ring-[#E2E8F0] hover:bg-[#E2E8F0]/70"
                    )}
                  >
                    <span className="truncate text-sm font-bold">{s.title}</span>
                    <span className={cn("shrink-0 font-mono text-xs font-extrabold tracking-[0.14em]", s.id === activeSession?.id ? "text-white/85" : "text-[#0A08AB]")}>
                      {live?s.status:sessionConfigs[s.id]?.code ?? "------"}
                    </span>
                  </button>
                ))}
              </div>

              {live ? (
                <>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">Round builder · {sessions.length} rounds</p>
                    <span className="text-xs font-medium text-slate-500">Active: {activeSession?.title ?? "none"}</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {sessions.map((s, index) => (
                      <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#F4F6F9] p-2.5 ring-1 ring-[#E2E8F0]">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D0F0E] text-sm font-extrabold text-white">{index + 1}</span>
                        <span className="min-w-0 flex-1 break-words font-semibold">{s.title}</span>
                        <span className="text-xs">{s.allowSelfAdvance ? "Self-paced" : "Host-paced"} · {s.countdownDurationSec ? s.countdownDurationSec+"s" : "Untimed"}</span>
                        <button onClick={() => activateRound(s.id)} disabled={s.status === "ended" || (!!activeSession && activeSession.status !== "ended")} className="min-h-[40px] rounded-xl bg-[#0A08AB] px-3 text-xs font-bold text-white disabled:opacity-60">
                          {s.status === "ended" ? "Ended" : s.id === activeSession?.id ? "Active" : "Set active"}
                        </button>
                      </div>
                    ))}
                  </div>

                </>
              ) : <>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  value={newSessionTitle}
                  onChange={(e) => setNewSessionTitle(e.target.value)}
                  placeholder="New session title"
                  className="min-h-[46px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-2 focus:ring-[#0A08AB]/20"
                />
                <button onClick={createSession} disabled={!newSessionTitle.trim()} className="min-h-[46px] rounded-xl bg-[#0D0F0E] px-5 text-sm font-extrabold text-white transition-colors hover:bg-black disabled:opacity-40">
                  Create session + code
                </button>
              </div>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">Round builder · {rounds.length} rounds</p>
                <span className="text-xs font-medium text-slate-500">Active: <span className="font-semibold text-[#0D0F0E]">{rounds.find((r) => r.id === sessionConfig?.activeRoundId)?.name ?? "none"}</span></span>
              </div>
              <div className="mt-3 space-y-2">
                {rounds.map((round, index) => (
                  <div key={round.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#F4F6F9] p-2.5 ring-1 ring-[#E2E8F0]">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D0F0E] text-sm font-extrabold text-white">{index + 1}</span>
                    <input
                      key={`${round.id}-${round.name}`}
                      defaultValue={round.name}
                      onBlur={(e) => renameRound(round.id, e.target.value.trim())}
                      aria-label={`Rename round ${index + 1}`}
                      className="min-h-[40px] min-w-[140px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-semibold text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
                    />
                    <select
                      value={round.type}
                      onChange={(e) => changeRoundType(round.id, e.target.value as RoundType)}
                      aria-label={`Round ${index + 1} type`}
                      className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
                    >
                      {(Object.keys(ROUND_TYPE_LABELS) as RoundType[]).map((type) => (
                        <option key={type} value={type}>{ROUND_TYPE_LABELS[type]}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 rounded-xl bg-white px-2.5 ring-1 ring-[#CBD5E1]">
                      <span className="text-[11px] font-bold text-slate-500">Sec</span>
                      <input
                        type="number"
                        min={5}
                        max={600}
                        value={round.durationSec ?? ''}
                        onChange={(e) => changeRoundDuration(round.id, Number(e.target.value))}
                        aria-label={`Round ${index + 1} seconds`}
                        className="min-h-[40px] w-16 bg-transparent text-base font-bold tabular-nums text-[#0D0F0E] outline-none"
                        placeholder="15"
                      />
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => moveRound(index, -1)} aria-label="Move round up" className="min-h-[40px] rounded-xl bg-white px-2.5 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1] hover:bg-[#E2E8F0]/60">↑</button>
                      <button onClick={() => moveRound(index, 1)} aria-label="Move round down" className="min-h-[40px] rounded-xl bg-white px-2.5 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1] hover:bg-[#E2E8F0]/60">↓</button>
                      <button onClick={() => activateRound(round.id)} className={cn("min-h-[40px] rounded-xl px-3 text-xs font-extrabold ring-1 transition-colors", round.id === sessionConfig?.activeRoundId ? "bg-[#0A08AB] text-white ring-[#0A08AB]" : "bg-white text-[#0D0F0E] ring-[#CBD5E1] hover:bg-[#EEF2FF]")}>
                        {round.id === sessionConfig?.activeRoundId ? "Active" : "Set active"}
                      </button>
                      <button onClick={() => removeRound(round.id)} aria-label="Remove round" className="min-h-[40px] rounded-xl bg-white px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50">Remove</button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  value={newRoundName}
                  onChange={(e) => setNewRoundName(e.target.value)}
                  placeholder="Round name (optional)"
                  className="min-h-[44px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
                />
                <select
                  value={newRoundType}
                  onChange={(e) => setNewRoundType(e.target.value as RoundType)}
                  aria-label="New round type"
                  className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0D0F0E]"
                >
                  {(Object.keys(ROUND_TYPE_LABELS) as RoundType[]).map((type) => (
                    <option key={type} value={type}>{ROUND_TYPE_LABELS[type]}</option>
                  ))}
                </select>
                <button onClick={addRound} className="min-h-[44px] rounded-xl bg-[#0A08AB] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#070580]">Add round</button>
              </div></>}
            </div>

            <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Score override</p>
              <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">± Points</h2>
              <p className="mt-1 text-sm text-slate-500">Adjust a competitor live. Changes sync to Quizmaster and Stage instantly.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-[1.2fr_96px_1.2fr_auto]">
                <select
                  value={scoreParticipantId}
                  onChange={(e) => setScoreTarget(e.target.value)}
                  aria-label="Competitor"
                  className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F4F6F9] px-3 text-base font-semibold text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
                >
                  {participants.map((p) => <option key={p.id} value={p.id}>{p.fullName} · {p.totalScore} pts</option>)}
                </select>
                <input
                  type="number"
                  value={scoreDelta}
                  onChange={(e) => setScoreDelta(e.target.value)}
                  aria-label="Point adjustment"
                  className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-center text-base font-bold tabular-nums text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
                />
                <input
                  value={scoreReason}
                  onChange={(e) => setScoreReason(e.target.value)}
                  placeholder="Reason (optional)"
                  className="min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-4 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
                />
                <button onClick={applyScore} className="min-h-[46px] rounded-xl bg-[#0A08AB] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#070580]">Apply</button>
              </div>
              {scoreAdjustments.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {scoreAdjustments.slice(0, 3).map((a) => (
                    <p key={a.id} className="flex items-center gap-2 rounded-xl bg-[#F4F6F9] px-3 py-2 text-xs text-[#0D0F0E] ring-1 ring-[#E2E8F0]">
                      <span className={cn("font-mono font-extrabold", a.delta >= 0 ? "text-[#0A08AB]" : "text-rose-700")}>{a.delta > 0 ? "+" : ""}{a.delta}</span>
                      <span className="truncate">{a.participantName} · {a.reason}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>

            <ThemeSwitcher actorRole="admin" />


            <div className="rounded-[28px] bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#0D0F0E]">Stage animation controls</h2>
                  <p className="mt-1 text-sm text-slate-500">Trigger motion moments on the projector and every audience device.</p>
                </div>
                <div className={cn("min-h-[32px] rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition", firedAnimation ? "bg-[#EFF6FF] text-[#0A08AB] ring-[#BFDBFE]" : "bg-[#F8FAF9] text-slate-400 ring-[#CBD5E1]")}>
                  {firedAnimation ? <span className="inline-flex items-center gap-1.5"><CheckIcon className="h-3.5 w-3.5" />{firedAnimation} fired</span> : "Ready"}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {([
                  ["winner_reveal", "Final winners podium"],
                  ["intro", "Participant intro"],
                  ["spotlight_pulse", "Spotlight pulse"],
                  ["confetti", "Confetti burst"],
                ] as const).map(([animation, label]) => {
                  const active = firedAnimation === label;
                  return (
                    <button
                      key={animation}
                      onClick={() => void fireAnimation(animation, label)}
                      className={cn(
                        "min-h-[56px] rounded-2xl px-3 text-sm font-bold ring-1 transition",
                        active ? "bg-[#0A08AB] text-white ring-[#0A08AB] shadow-lime" : "bg-[#F4F6F9] text-[#0D0F0E] ring-[#E2E8F0] hover:bg-[#E2E8F0]/60"
                      )}
                    >
                      {active ? "Sent: " : ""}{label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[28px] bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-extrabold text-[#0D0F0E]">Credentials (two-phase)</h2>
              <p className="mt-1 text-sm text-slate-500">Phase 1: Branch Pastor&apos;s Name (rehearsal). Phase 2: Admin-generated quiz-day passwords.</p>
              {live ? (
                <Admin data={live.data} run={live.run} />
              ) : <>
              <p className="mt-3 rounded-xl bg-[#F8FAF9] px-3 py-2 text-xs text-slate-600 ring-1 ring-[#CBD5E1]">Click <span className="font-semibold text-[#0D0F0E]">Generate</span> to create fresh quiz-day login passwords for each competitor, then <span className="font-semibold text-[#0D0F0E]">Copy</span> or <span className="font-semibold text-[#0D0F0E]">Download</span> to share.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button onClick={generateRoster} className="min-h-[52px] rounded-2xl bg-[#0A08AB] px-5 py-2.5 font-extrabold text-white shadow-lime ring-1 ring-[#0A08AB] hover:bg-[#070580]">Generate quiz-day roster</button>
                <button onClick={() => void copyRoster()} disabled={!roster} className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#E2E8F0] hover:bg-[#F4F6F9] disabled:cursor-not-allowed disabled:opacity-45">
                  <CopyIcon className="h-4 w-4" />{copiedRoster ? "Copied" : "Copy CSV"}
                </button>
                <button onClick={downloadRoster} disabled={!roster} className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#D1D5DB] hover:bg-[#F8FAF9] disabled:cursor-not-allowed disabled:opacity-45">
                  <DownloadIcon className="h-4 w-4" />Download CSV
                </button>
              </div>
              {roster && (
                <div className="mt-4">
                  <textarea readOnly value={roster} className="w-full rounded-2xl bg-[#F8FAF9] px-4 py-3 font-mono text-xs text-slate-700 ring-1 ring-[#CBD5E1]" rows={7} />
                  <p className="mt-2 text-xs text-slate-500">Download or print this roster for safe cutover distribution.</p>
                </div>
              )}</>}
            </div>
            {live && <div className="rounded-[28px] bg-white p-6 shadow-card"><Builder run={live.run} /></div>}
            {live && <ParticipantScores run={live.run} />}
          </section>

          <section className="space-y-6">
            <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]" data-tour="admin-controls">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Stage projector display</p>
                  <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">Live leaderboard control</h2>
                  <p className="mt-1 text-sm text-slate-500">Flash the horizontal live leaderboard on stage, then switch back to the question view.</p>
                </div>
                <span className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] ring-1",
                  stageLeaderboardVisible
                    ? "bg-[#EEF2FF] text-[#0A08AB] ring-[#BFDBFE]"
                    : "bg-[#F4F6F9] text-slate-500 ring-[#E2E8F0]",
                )}>
                  {stageLeaderboardVisible ? "Leaderboard on stage" : "Question view"}
                </span>
              </div>
              <button
                type="button"
                onClick={toggleStageLeaderboard}
                aria-pressed={stageLeaderboardVisible}
                className={cn(
                  "mt-4 min-h-[52px] w-full rounded-2xl px-5 text-sm font-extrabold ring-1 transition",
                  stageLeaderboardVisible
                    ? "bg-[#0D0F0E] text-white ring-[#0D0F0E] hover:bg-black"
                    : "bg-[#0A08AB] text-white ring-[#0A08AB] shadow-lime hover:bg-[#070580]",
                )}
              >
                {stageLeaderboardVisible ? "Switch back to Question View" : "Show Live Leaderboard on Stage"}
              </button>
            </div>

            <StageProjectorPreview href={"/stage/" + eventId + (live ? "?operator=admin" : "")} />

            <div className="rounded-[28px] bg-white p-6 shadow-card">
              <h2 className="font-display text-xl font-extrabold text-[#0D0F0E]">Live telemetry</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {telemetry.map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-[#F4F6F9] p-4 ring-1 ring-[#E2E8F0]">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#0A08AB]">{k}</p>
                    <p className="mt-2 text-2xl font-extrabold text-[#0D0F0E] tabular-nums">{v}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Intro spotlight remote control</p>
                  <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">Control the projector spotlight</h2>
                  <p className="mt-1 text-sm text-slate-500">Previous, pause, and next update the stage in real time.</p>
                </div>
                <div className="flex items-center gap-2">
                  {introSpotlight.paused && <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] text-amber-700 ring-1 ring-amber-200">PAUSED</span>}
                  <span className="rounded-full bg-[#F4F6F9] px-3 py-1 text-xs font-semibold tabular-nums text-[#0D0F0E] ring-1 ring-[#E2E8F0]">
                    {participantCount > 0 ? (((introSpotlight.index % participantCount) + participantCount) % participantCount) + 1 : 0} / {participantCount}
                  </span>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <button onClick={() => void spotlightAction("prev")} className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#F4F6F9] px-4 text-sm font-bold text-[#0D0F0E] ring-1 ring-[#E2E8F0] transition-colors hover:bg-[#E2E8F0]/70">Previous</button>
                <button onClick={() => void spotlightAction("toggle")} className={cn("inline-flex min-h-[48px] items-center justify-center rounded-2xl px-5 text-sm font-extrabold ring-1 transition", introSpotlight.paused ? "bg-[#0A08AB] text-white ring-[#0A08AB] shadow-lime" : "bg-[#0D0F0E] text-white ring-[#0D0F0E] hover:bg-black")}>
                  {introSpotlight.paused ? "Play" : "Pause"}
                </button>
                <button onClick={() => void spotlightAction("next")} className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#0A08AB] px-4 text-sm font-bold text-white ring-1 ring-[#070580] transition-colors hover:bg-[#070580]">Next</button>
              </div>
            </div>

            <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]" data-tour="admin-people">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Integrity</p>
                  <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">Flagged issues</h2>
                </div>
                <span className="rounded-full bg-[#F4F6F9] px-3 py-1 text-xs font-bold tabular-nums text-[#0D0F0E] ring-1 ring-[#E2E8F0]">{issueReports.length}</span>
              </div>
              <div className="mt-4 space-y-2">
                {issueReports.length === 0 ? (
                  <p className="rounded-2xl bg-[#F4F6F9] px-4 py-3 text-sm text-slate-500 ring-1 ring-[#E2E8F0]">No flagged issues reported.</p>
                ) : (
                  issueReports.slice(0, 5).map((r) => (
                    <div key={r.id} className="rounded-2xl bg-[#F4F6F9] px-4 py-3 ring-1 ring-[#E2E8F0]">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#0A08AB]">{r.source}</p>
                        <p className="text-[11px] font-medium tabular-nums text-slate-400">{new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                      <p className="mt-1 text-sm font-medium text-[#0D0F0E]">{r.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
            <IntroFieldControls compact />
            <QuestionImportWizard onImport={(questions) => void run("QUESTIONS_IMPORTED",{questions},"admin")} />
            {live && <RoundControls data={live.data} run={live.run} />}
            {live && <StageDisplay data={live.data} run={live.run} />}
            {live && <JoinLinks data={live.data} run={live.run} />}
            {live && (
              <div className="rounded-[28px] bg-white p-6 shadow-card">
                <h2 className="font-display text-xl font-extrabold text-[#0D0F0E]">Site controls</h2>
                {renderSwitches(SITE_CONTROLS)}
              </div>
            )}
            {live && <Activity />}
          </section>
        </div>
      </div>
    </main>
  );
}

