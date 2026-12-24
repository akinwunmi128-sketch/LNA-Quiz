"use client";
import { useState } from "react";
import { useGameStore } from "@/stores/useGameStore";
import { useLiveAction } from "@/hooks/useLiveAction";
import { ROUND_TYPE_LABELS, type RoundType, type SessionRound } from "@/lib/demo/localSyncAdapter";
import { cn } from "@/lib/utils";

/** Round and per-round timer configuration for the Quizmaster Settings tab. */
export function RoundSettings() {
  const activeSession = useGameStore((s) => s.activeSession);
  const sessionConfigs = useGameStore((s) => s.sessionConfigs);
  const run = useLiveAction();
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<RoundType>("custom_tie_breaker");

  const config = activeSession ? sessionConfigs[activeSession.id] : undefined;
  const rounds = config?.rounds ?? [];

  const updateRounds = (next: SessionRound[]) => {
    void run("SESSION_ROUNDS_UPDATED", { rounds: next }, "quizmaster");
  };
  const addRound = () => {
    const duration = newType === "rapid_fire_60s" ? 60 : newType === "speed_accuracy" ? 15 : 20;
    updateRounds([...rounds, {
      id: `round-${Date.now().toString(36)}`,
      name: newName.trim() || `Round ${rounds.length + 1}`,
      type: newType,
      durationSec: duration,
    }]);
    setNewName("");
  };
  const changeDuration = (id: string, raw: number) => {
    const durationSec = Math.max(5, Math.min(600, Math.round(raw || 0)));
    updateRounds(rounds.map((r) => (r.id === id ? { ...r, durationSec } : r)));
  };

  return (
    <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Round &amp; timer configuration</p>
      <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">
        {activeSession?.title ?? "Active session"} · {rounds.length} rounds
      </h2>
      <p className="mt-1 text-sm text-slate-500">Set the per-question countdown or rapid-fire duration used by the live console and stage.</p>

      <div className="mt-4 space-y-2">
        {rounds.map((round, index) => (
          <div key={round.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#F4F6F9] p-2.5 ring-1 ring-[#E2E8F0]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D0F0E] text-sm font-extrabold text-white">{index + 1}</span>
            <input
              key={`${round.id}-${round.name}`}
              defaultValue={round.name}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name && name !== round.name) updateRounds(rounds.map((r) => (r.id === round.id ? { ...r, name } : r)));
              }}
              aria-label={`Rename round ${index + 1}`}
              className="min-h-[40px] min-w-[140px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-semibold text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
            />
            <select
              value={round.type}
              onChange={(e) => updateRounds(rounds.map((r) => (r.id === round.id ? { ...r, type: e.target.value as RoundType } : r)))}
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
                value={round.durationSec ?? ""}
                onChange={(e) => changeDuration(round.id, Number(e.target.value))}
                aria-label={`Round ${index + 1} seconds`}
                className="min-h-[40px] w-16 bg-transparent text-base font-bold tabular-nums text-[#0D0F0E] outline-none"
                placeholder="15"
              />
            </label>
            <button
              onClick={() => void run("ACTIVE_ROUND_UPDATED", { roundId: round.id }, "quizmaster")}
              className={cn(
                "min-h-[40px] rounded-xl px-3 text-xs font-extrabold ring-1 transition-colors",
                round.id === config?.activeRoundId
                  ? "bg-[#0A08AB] text-white ring-[#0A08AB]"
                  : "bg-white text-[#0D0F0E] ring-[#CBD5E1] hover:bg-[#EEF2FF]",
              )}
            >
              {round.id === config?.activeRoundId ? "Active" : "Set active"}
            </button>
            <button
              onClick={() => updateRounds(rounds.filter((r) => r.id !== round.id))}
              aria-label={`Remove round ${index + 1}`}
              className="min-h-[40px] rounded-xl bg-white px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Round name (optional)"
          className="min-h-[44px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB]"
        />
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value as RoundType)}
          aria-label="New round type"
          className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0D0F0E]"
        >
          {(Object.keys(ROUND_TYPE_LABELS) as RoundType[]).map((type) => (
            <option key={type} value={type}>{ROUND_TYPE_LABELS[type]}</option>
          ))}
        </select>
        <button onClick={addRound} className="min-h-[44px] rounded-xl bg-[#0A08AB] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#070580]">
          Add round
        </button>
      </div>
    </div>
  );
}
