"use client";
import { useGameStore } from "@/stores/useGameStore";

const THEME_META = {
  standard: { label: "Standard", icon: "✦" },
  easter: { label: "Easter", icon: "❀" },
  christmas: { label: "Christmas", icon: "✶" },
} as const;

export function ThemeBadge() {
  const theme = useGameStore((s) => s.theme);
  const meta = THEME_META[theme] ?? THEME_META.standard;
  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#0D0F0E] shadow-sm ring-1 ring-[#E5E7EB]">
      <span aria-hidden>{meta.icon}</span>
      <span>{meta.label}</span>
    </div>
  );
}

