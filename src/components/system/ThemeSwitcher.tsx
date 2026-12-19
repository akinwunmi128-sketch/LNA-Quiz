"use client";
import { useLiveAction } from "@/hooks/useLiveAction";
import { useGameStore } from "@/stores/useGameStore";
import { cn } from "@/lib/utils";
import type { ThemeName } from "@/types/domain";

const OPTIONS: Array<{ name: ThemeName; label: string; icon: string; hint: string }> = [
  { name: "standard", label: "Standard", icon: "✦", hint: "Lavender + orange" },
  { name: "easter", label: "Easter", icon: "❀", hint: "Blush + spring" },
  { name: "christmas", label: "Christmas", icon: "✶", hint: "Evergreen + red" },
];

export function ThemeSwitcher({ actorRole = "admin" }: { actorRole?: "admin" | "quizmaster" }) {
  const theme = useGameStore((s) => s.theme);
  const run = useLiveAction();

  return (
    <div className="rounded-[28px] bg-white p-5 shadow-card ring-1 ring-[#E5E7EB]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-extrabold text-[#0D0F0E]">Event theme</h3>
          <p className="mt-1 text-xs text-slate-500">Broadcast live to every open portal and the stage.</p>
        </div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {OPTIONS.map((o) => (
          <button
            key={o.name}
            onClick={() => void run("THEME_CHANGED", { theme: o.name }, actorRole)}
            aria-pressed={theme === o.name}
            className={cn(
              "flex items-center gap-3 rounded-2xl px-3 py-3 text-left ring-1 transition",
              theme === o.name
                ? "bg-gradient-to-r from-[#EDF973] to-[#DDF44E] text-white ring-transparent shadow-lime"
                : "bg-[#f8f7ff] text-slate-700 ring-[#E5E7EB] hover:bg-[#F4F8F7]",
            )}
          >
            <span className="text-xl" aria-hidden>{o.icon}</span>
            <span>
              <span className="block text-sm font-bold">{o.label}</span>
              <span className={cn("block text-[11px]", theme === o.name ? "text-[#3f3f2a]" : "text-slate-500")}>{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

