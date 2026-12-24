"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TOUR_CONFIGS, type TourStep } from "./tourSteps";

function seenKey(key: string) {
  return `lna_tour_seen_${key}`;
}

function HelpIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M7.6 7.5a2.5 2.5 0 0 1 4.86.83c0 1.67-2.46 2.17-2.46 3.92" />
      <circle cx="10" cy="14.2" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function GuideMeButton({
  onClick,
  className = "",
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-tour="guide-me-button"
      className={
        "inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-bold text-[#0A08AB] shadow-sm ring-1 ring-[#0A08AB]/20 hover:bg-[#EEF2FF] " +
        className
      }
      aria-label="Open page guide"
      title="Guide me"
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0A08AB] text-white">
        <HelpIcon className="h-3.5 w-3.5" />
      </span>
      <span>Guide me</span>
    </button>
  );
}

export function SiteTour({ tourKey }: { tourKey: string }) {
  const config = TOUR_CONFIGS[tourKey];
  const steps: TourStep[] = useMemo(() => config?.steps ?? [], [config]);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!config || typeof window === "undefined") return;
    const key = seenKey(config.key);
    try {
      const seen = window.localStorage.getItem(key);
      if (!seen) {
        setIndex(0);
        setOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [config]);

  const markSeen = useCallback(() => {
    if (!config || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(seenKey(config.key), "1");
    } catch {
      // ignore
    }
  }, [config]);

  const close = useCallback(() => {
    markSeen();
    setOpen(false);
  }, [markSeen]);

  const start = useCallback(() => {
    setIndex(0);
    setOpen(true);
  }, []);

  const step = steps[index];

  // highlight target (retry briefly when the target lives behind a tab switch)
  useEffect(() => {
    if (!open || !step?.target || typeof document === "undefined") return;
    const target = step.target;
    window.dispatchEvent(new CustomEvent("afc-tour-step", { detail: { target } }));
    let raf = 0;
    let attempts = 0;
    let restore: (() => void) | undefined;

    const highlight = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`);
      if (!el) {
        if (attempts++ < 20) raf = window.requestAnimationFrame(highlight);
        return;
      }
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      const prevOutline = el.style.outline;
      const prevOutlineOffset = el.style.outlineOffset;
      const prevBoxShadow = el.style.boxShadow;
      const prevPosition = el.style.position;
      const prevZIndex = el.style.zIndex;
      const prevBorderRadius = el.style.borderRadius;
      el.style.outline = "3px solid #3B82F6";
      el.style.outlineOffset = "4px";
      el.style.boxShadow = "0 0 0 6px rgba(59,130,246,0.18)";
      el.style.borderRadius = el.style.borderRadius || "12px";
      // lift above overlay backdrop only if not already positioned in a way that would break; use relative fallback
      const computed = window.getComputedStyle(el).position;
      if (computed === "static") el.style.position = "relative";
      el.style.zIndex = "61";
      restore = () => {
        el.style.outline = prevOutline;
        el.style.outlineOffset = prevOutlineOffset;
        el.style.boxShadow = prevBoxShadow;
        el.style.position = prevPosition;
        el.style.zIndex = prevZIndex;
        el.style.borderRadius = prevBorderRadius;
      };
    };

    highlight();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      restore?.();
    };
  }, [open, step]);

  if (!config || steps.length === 0) return null;

  const atEnd = index >= steps.length - 1;

  return (
    <>
      <GuideMeButton onClick={start} />
      {open && step && (
        <div className="fixed inset-0 z-[60]" aria-live="polite">
          <button
            type="button"
            aria-label="Close guide overlay"
            className="absolute inset-0 bg-slate-900/35"
            onClick={close}
          />
          <div
            className="fixed left-1/2 w-[min(430px,calc(100vw-1.5rem))] -translate-x-1/2 rounded-[24px] bg-white p-5 shadow-2xl ring-1 ring-[#CBD5E1]"
            style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))", maxWidth: 430, minWidth: "min(360px, calc(100vw - 1.5rem))" }}
            role="dialog"
            aria-modal="true"
            aria-label="Page guide"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#0A08AB]">
                  Step {index + 1} of {steps.length}
                </p>
                <h2 className="mt-2 font-display text-xl font-extrabold tracking-tight text-[#0D0F0E]">
                  {step.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={close}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4F6F9] text-slate-600 ring-1 ring-[#E2E8F0] hover:bg-[#EEF2FF]"
                aria-label="Close guide"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
                  <path d="M5 5l10 10M15 5 5 15" />
                </svg>
              </button>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-700">{step.body}</p>

            {!step.target ? null : (
              <p className="mt-3 text-[11px] text-slate-500">
                {typeof document !== "undefined" && !document.querySelector(`[data-tour="${step.target}"]`)
                  ? "Tip: this part of the page may appear after you take an action."
                  : "Highlighted on the page."}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/guide"
                onClick={markSeen}
                className="text-xs font-semibold text-[#0A08AB] underline decoration-[#0A08AB]/30 underline-offset-4 hover:decoration-[#0A08AB]"
              >
                Read full guide
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={close}
                  className="min-h-[40px] rounded-full px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F4F6F9]"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  disabled={index === 0}
                  className="min-h-[40px] rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0D0F0E] ring-1 ring-[#CBD5E1] disabled:opacity-40"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (atEnd) close();
                    else setIndex((i) => Math.min(steps.length - 1, i + 1));
                  }}
                  className="min-h-[40px] rounded-full bg-[#0A08AB] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110"
                >
                  {atEnd ? "Done" : "Next"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
