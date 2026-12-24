'use client';
import { useEvent } from "@/components/live/context";
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { joinOrigin, buildAudienceUrl, buildShortAudienceUrl } from '@/lib/qr/buildAudienceUrl';
import { useGameStore } from '@/stores/useGameStore';
import { isDemoMode } from '@/lib/demo/localSyncAdapter';
import { cn } from '@/lib/utils';

export function AudienceQrModal({
  open,
  onClose,
  competitionId,
  competitionName,
  onToggleStage,
}: {
  open: boolean;
  onClose: () => void;
  competitionId: string;
  competitionName: string;
  onToggleStage?: (show: boolean) => void;
}) {
  const showQrOnStage = useGameStore((s) => s.showQrOnStage);
  const activeSession = useGameStore((s) => s.activeSession);
  const sessionConfigs = useGameStore((s) => s.sessionConfigs);
  const live = useEvent();
  const sessionCode = live ? live.data.competition.joinCode ?? competitionId : (activeSession && sessionConfigs[activeSession.id]?.code) || '------';
  const storeAudienceCount = useGameStore((s) => s.demoAudienceCount);
  const [liveAudienceCount, setLiveAudienceCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const origin = typeof window !== 'undefined' ? joinOrigin(window.location.origin) : '';
  const audienceCount = isDemoMode() ? storeAudienceCount : liveAudienceCount;

  useEffect(() => {
    if (!open || !competitionId || isDemoMode()) return;
    const poll = async () => {
      try {
        const res = await fetch('/api/state?competitionId=' + encodeURIComponent(competitionId) + '&presence=1', { cache: 'no-store' });
        if (res.ok) {
          const d = await res.json();
          if (typeof d.audienceCount === 'number') setLiveAudienceCount(d.audienceCount);
        }
      } catch {
        // keep the last known count
      }
    };
    void poll();
    const id = setInterval(poll, 3000);
    const onPresence = (e: Event) => {
      const detail = (e as CustomEvent<{ audienceCount: number }>).detail;
      if (detail && typeof detail.audienceCount === 'number') setLiveAudienceCount(detail.audienceCount);
    };
    window.addEventListener('afc-presence', onPresence);
    return () => { clearInterval(id); window.removeEventListener('afc-presence', onPresence); };
  }, [open, competitionId]);

  const audienceUrl = useMemo(() => origin ? buildAudienceUrl(origin, competitionId) : `/audience?comp=${encodeURIComponent(competitionId)}`, [origin, competitionId]);
  const shortUrl = useMemo(() => origin ? buildShortAudienceUrl(origin, competitionId) : `/a/${competitionId}`, [origin, competitionId]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // selection remains copyable manually
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="Audience QR code"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl bg-slate-900 p-6 ring-1 ring-white/15 shadow-2xl md:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="muted-label text-[var(--accent)]">Join the Audience Quiz</p>
                <h2 className="mt-2 text-2xl md:text-3xl font-extrabold text-white">{competitionName || 'AFC LNA Quiz'}</h2>
                <p className="mt-1 text-slate-300">Scan or enter the code at <span className="font-mono text-[var(--accent)]">{origin}/audience</span></p>
                <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#0A08AB] px-4 py-2 ring-1 ring-[#3B82F6]">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/80">Session code</span>
                  <span className="font-mono text-xl font-extrabold tracking-[0.24em] text-white">{sessionCode}</span>
                </div>
              </div>
              <button onClick={onClose} className="min-h-[40px] rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10">Close</button>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-[auto_1fr] items-center">
              <div className="mx-auto rounded-2xl bg-white p-4 shadow-inner">
                <QRCodeSVG value={audienceUrl} size={280} level="M" bgColor="#FFFFFF" fgColor="#111111" includeMargin />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300">Short URL</label>
                <div className="mt-2 flex gap-2">
                  <input readOnly value={shortUrl} className="w-full rounded-xl bg-slate-950/70 px-4 py-3 font-mono text-sm text-white ring-1 ring-white/10" />
                  <button onClick={copy} className="min-h-[48px] rounded-xl bg-accent px-4 py-3 font-semibold text-slate-950 hover:brightness-110">{copied ? 'Copied' : 'Copy'}</button>
                </div>
                <div className="mt-5 flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-sm text-slate-200"><span className="font-bold text-white">{audienceCount}</span> connected audience</span>
                </div>
                <div className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <div>
                    <p className="font-medium text-white">Show on stage</p>
                    <p className="text-sm text-slate-400">Push this QR to the projector view.</p>
                  </div>
                  <button
                    onClick={() => onToggleStage?.(!showQrOnStage)}
                    className={cn('relative h-8 w-14 rounded-full transition', showQrOnStage ? 'bg-emerald-500' : 'bg-slate-600')}
                    aria-pressed={showQrOnStage}
                  >
                    <span className={cn('absolute top-1 h-6 w-6 rounded-full bg-white transition', showQrOnStage ? 'left-7' : 'left-1')} />
                  </button>
                </div>
                <p className="mt-4 text-xs text-slate-400">No password needed. Audience entry is rate-limited and device-bound in production.</p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

