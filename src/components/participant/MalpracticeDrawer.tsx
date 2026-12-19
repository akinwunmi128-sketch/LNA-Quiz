'use client';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLiveAction } from '@/hooks/useLiveAction';

export function MalpracticeDrawer({
  enabled = true,
  label = 'Flag issues',
}: {
  enabled?: boolean;
  label?: string;
}) {
  const run = useLiveAction();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async () => {
    const text = message.trim();
    if (!text) return;
    await run('FLAG_ISSUE_REPORTED', { message: text, source: 'participant' }, 'system');
    setSent(true);
    setOpen(false);
    setMessage('');
    window.setTimeout(() => setSent(false), 2600);
  };

  return (
    <>
      <button
        disabled={!enabled}
        onClick={() => setOpen(true)}
        className="min-h-[44px] rounded-xl bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 disabled:opacity-40"
      >
        {label}
      </button>
      {sent && <span className="text-xs text-emerald-700">Report sent silently.</span>}

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-[100] bg-slate-900/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Flag issues"
              className="fixed inset-x-0 bottom-0 z-[101] mx-auto w-full max-w-xl rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl ring-1 ring-[#CBD5E1]"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            >
              <div className="mx-auto mb-5 h-1.5 w-12 rounded-full bg-slate-200" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-rose-600">Integrity report</p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-[#0D0F0E]">Flag issues</h3>
                  <p className="mt-1 text-sm text-slate-500">Sent silently to Admin and Quizmaster. No one in the room is notified.</p>
                </div>
                <button onClick={() => setOpen(false)} className="rounded-lg bg-[#F1F5F9] px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-[#CBD5E1]">Close</button>
              </div>

              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                placeholder=""
                className="mt-5 w-full rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-base text-[#0D0F0E] outline-none focus:border-[#0A08AB] focus:ring-2 focus:ring-[#0A08AB]/20"
              />
              <button
                onClick={() => void submit()}
                disabled={!message.trim()}
                className="mt-4 min-h-[52px] w-full rounded-xl bg-[#0A08AB] font-semibold text-white transition-transform active:scale-[0.98] hover:bg-[#070580] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Submit
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
