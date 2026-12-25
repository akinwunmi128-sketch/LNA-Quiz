"use client";
import { motion, useReducedMotion } from "framer-motion";
import { useEvent } from "../live/context";
import { playerResult } from "./result";

const styles = {
  waiting: "bg-blue-50 text-blue-900 ring-blue-200",
  correct:
    "bg-emerald-50 text-emerald-900 ring-emerald-300 shadow-lg shadow-emerald-100",
  wrong: "bg-rose-50 text-rose-900 ring-rose-300",
  missed: "bg-amber-50 text-amber-900 ring-amber-300",
};
const icons = { waiting: "…", correct: "✓", wrong: "×", missed: "◷" };

export function AnswerFeedback({ questionId }: { questionId: string }) {
  const live = useEvent();
  const reduced = useReducedMotion();
  const result = live && playerResult(live.data, questionId);
  const kind = result?.kind;
  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {result && kind && (
        <motion.div
          key={questionId + kind}
          initial={reduced ? false : { x: 0, scale: 1 }}
          animate={
            reduced
              ? {}
              : kind === "wrong"
                ? { x: [0, -5, 5, -3, 3, 0] }
                : { scale: [0.97, 1.01, 1] }
          }
          transition={{ duration: 0.42 }}
          className={`relative mt-4 flex items-center gap-3 overflow-hidden rounded-2xl p-4 ring-1 ${styles[kind]}`}
        >
          {!reduced &&
            kind === "correct" &&
            Array.from({ length: 16 }, (_, i) => (
              <motion.span
                aria-hidden
                key={i}
                className="absolute top-0 h-2 w-1 rounded-sm"
                style={{
                  left: i * 6 + 3 + "%",
                  backgroundColor: ["#059669", "#2563eb", "#f59e0b"][i % 3],
                }}
                initial={{ y: -10 }}
                animate={{ y: 120, rotate: 300 + i * 29, opacity: [1, 1, 0] }}
                transition={{ duration: 0.85, delay: (i % 5) * 0.06 }}
              />
            ))}
          <motion.span
            aria-hidden
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-2xl font-bold"
            initial={
              reduced
                ? false
                : { scale: 0.6, rotate: kind === "missed" ? -160 : 0 }
            }
            animate={{ scale: 1, rotate: 0 }}
          >
            {icons[kind]}
          </motion.span>
          <div className="min-w-0 flex-1 break-words">
            <div className="flex flex-wrap items-center justify-between gap-x-2 font-extrabold">
              <span>{result.title}</span>
              {"points" in result && (
                <span>
                  {result.points ? "+" : ""}
                  {result.points} {result.points === 1 ? "point" : "points"}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm">{result.detail}</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
