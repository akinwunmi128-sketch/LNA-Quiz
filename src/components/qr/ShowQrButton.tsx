"use client";
import { useState } from "react";
import { AudienceQrModal } from "./AudienceQrModal";
import { useGameStore } from "@/stores/useGameStore";
import { useLiveAction } from "@/hooks/useLiveAction";
import { isDemoMode } from "@/lib/demo/localSyncAdapter";
import { buildAudienceUrl } from "@/lib/qr/buildAudienceUrl";

export function ShowQrButton({ competitionId, competitionName }: { competitionId: string; competitionName: string }) {
  const [open, setOpen] = useState(false);
  const setShowQrOnStage = useGameStore((s) => s.setShowQrOnStage);
  const gameState = useGameStore((s) => s.gameState);
  const run = useLiveAction();

  const toggleStage = async (show: boolean) => {
    const url = typeof window !== "undefined" ? buildAudienceUrl(window.location.origin, competitionId) : "";
    if (isDemoMode()) {
      await run("QR_TOGGLED", { showOnStage: show, audienceUrl: url }, "admin");
      return;
    }
    setShowQrOnStage(show, url);
    await run("QR_MODAL_TOGGLED", { showOnStage: show, audienceUrl: url, stateVersion: (gameState?.stateVersion ?? 0) + 1 }, "admin");
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#EDF973] to-[#DDF44E] px-4 py-2.5 font-extrabold text-white shadow-lime hover:brightness-105">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M3 3h7v7H3V3zm11 0h7v7h-7V3zM3 14h7v7H3v-7zm11 3h2m3 0h2m-7 4h2m3-4v4m0-7h4"/></svg>
        Show Audience QR Code
      </button>
      <AudienceQrModal open={open} onClose={() => setOpen(false)} competitionId={competitionId} competitionName={competitionName} onToggleStage={toggleStage} />
    </>
  );
}

