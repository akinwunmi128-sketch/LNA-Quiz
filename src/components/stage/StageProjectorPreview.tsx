"use client";
import { useEffect, useRef, useState } from "react";

const DESIGN_WIDTH = 1280;
const DESIGN_HEIGHT = 720;

/** Scaled 16:9 projector preview that never overflows its container. */
export function StageProjectorPreview({ href }: { href: string }) {
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0.5);
  const frameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!visible) return;
    const el = frameRef.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.clientWidth / DESIGN_WIDTH));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0A08AB]">Stage projector preview</p>
          <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0D0F0E]">16:9 live monitor</h2>
          <p className="mt-1 text-sm text-slate-500">Preview the 16:9 projector feed here or open it full size in a new tab.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-expanded={visible}
            className="min-h-[44px] rounded-xl bg-[#0A08AB] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#070580]"
          >
            {visible ? "Hide preview" : "Show preview"}
          </button>
          <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#F4F6F9] px-4 text-xs font-extrabold text-[#0D0F0E] ring-1 ring-[#CBD5E1] transition-colors hover:bg-[#E2E8F0]/70"
          >
            Open in new tab ↗
          </a>
        </div>
      </div>
      {visible && (
        <div
          ref={frameRef}
          className="mt-4 aspect-video w-full max-w-full overflow-hidden rounded-2xl bg-[#0D0F0E] ring-1 ring-[#CBD5E1]"
        >
          <iframe
            title="Stage projector preview"
            src={href}
            loading="lazy"
            className="border-0"
            style={{
              width: DESIGN_WIDTH,
              height: DESIGN_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          />
        </div>
      )}
    </div>
  );
}
