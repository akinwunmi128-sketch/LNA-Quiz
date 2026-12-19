"use client";
import { useEffect, useState } from "react";
import { useGameStore } from "@/stores/useGameStore";
import { cn } from "@/lib/utils";

export function ConnectionBadge({ className }: { className?: string }) {
  const status = useGameStore((s) => s.connectionStatus);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const s = mounted ? status : "offline";
  const label = s === "live" ? "Live" : s === "reconnecting" ? "Reconnecting" : "Offline";
  const dot = s === "live" ? "bg-emerald-400" : s === "reconnecting" ? "bg-amber-400 animate-pulse" : "bg-rose-400";
  return (
    <div className={cn("inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm ring-1 ring-[#E5E7EB]", className)}>
      <span className={cn("h-2 w-2 rounded-full", dot)} />
      <span>{label}</span>
    </div>
  );
}

