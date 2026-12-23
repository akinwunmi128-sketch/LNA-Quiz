'use client';
import {useEvent} from '@/components/live/context';
import {snake} from '@/components/live/snapshot';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { ConnectionBadge } from '@/components/system/ConnectionBadge';
import { DigitalClock } from '@/components/clock/DigitalClock';
import { KillSwitchGuard } from '@/components/system/KillSwitchGuard';
import { SiteTour } from '@/components/tour/SiteTour';
import { useGameStore } from '@/stores/useGameStore';
import { compressImageToWebP } from '@/lib/utils/compression';

export default function ParticipantProfilePage() {
  const live=useEvent();
  const [photo,setPhoto]=useState<File>();
  const controls = useGameStore((s) => s.systemControls);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const destination = live ? '/participant?comp=' + live.data.competition._id : '/participant';

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => router.replace(destination), 3000);
    return () => window.clearTimeout(timer);
  }, [saved, destination, router]);

  const empty={
    fullName: '', dateOfBirth: '', email: '', phoneNumber: '', branchChurch: '', christianExperiences: '', school: '',
    occupationSkills: '', futureAmbition: '', spiritualAmbition: '', factAboutMe: '', lifePhilosophy: '',
  };
  const [form,setForm]=useState(()=>{
    if(live)for(const key of Object.keys(empty) as (keyof typeof empty)[])empty[key]=key==="fullName"?live.name:String(live.profile?.[snake(key)]??"");
    return empty;
  });

  const onPhoto = async (file?: File | null) => {
    if (!file) return;
    setProcessing(true);
    setError('');
    setPhoto(undefined);
    setPhotoName(null);
    try {
      const compressed = await compressImageToWebP(file, 500 * 1024);
      setPhoto(compressed);
      setPhotoName(`${compressed.name} (${Math.round(compressed.size / 1024)} KB)`);
    } catch {
      setError('Could not prepare your photo. Choose another image or save without a photo.');
    } finally {
      setProcessing(false);
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving || processing || !controls?.participantProfileEditEnabled) return;
    setSaving(true);
    setError('');
    try {
      if (live) await live.save(form, photo);
      setSaved(true);
    } catch {
      setError('Could not save your profile. Your entries are still here. Please try again.');
    } finally {
      setSaving(false);
    }
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(p => ({ ...p, [k]: e.target.value }));

  return (
    <KillSwitchGuard site="participant">
    <main className="min-h-[100dvh] overflow-x-hidden px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CBD5E1] pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#0A08AB]">Participant Portal</p>
              <SiteTour tourKey="participant-profile" />
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0D0F0E] sm:text-3xl">Profile &amp; Registration</h1>
            <p className="mt-1 text-sm text-slate-500">These details can appear on the stage intro when enabled by admin. <a href="/guide" className="font-semibold text-[#0A08AB] underline decoration-[#0A08AB]/30 underline-offset-4">User Guide</a></p>
          </div>
          <div className="flex flex-wrap items-center gap-3"><ConnectionBadge /><DigitalClock /></div>
        </div>

        {saved ? (
          <div className="fixed inset-0 z-[150] grid place-items-center bg-slate-950/35 p-5 backdrop-blur-sm">
            <motion.section
              role="status"
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-md rounded-3xl bg-white p-8 text-center text-slate-950 shadow-xl"
            >
              <svg aria-hidden="true" viewBox="0 0 64 64" className="mx-auto mb-5 size-16">
                <circle cx="32" cy="32" r="32" fill="#d1fae5" />
                <motion.path d="M17 33l10 10 20-22" stroke="#047857" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"
                  initial={reducedMotion ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.12 }} />
              </svg>
              <h2 className="break-words font-display text-2xl font-extrabold">Thank you{form.fullName.trim() ? ', ' + form.fullName.trim() : ''}!</h2>
              <p className="mt-3 text-slate-600">{live ? 'Your profile has been saved.' : 'Demo submission complete.'} Taking you back to the quiz…</p>
              <button type="button" autoFocus onClick={() => router.replace(destination)} className="mt-6 rounded-xl bg-[#0A08AB] px-6 py-3 font-bold text-white">Return to quiz now</button>
            </motion.section>
          </div>
        ) : (
        <form className="mt-8 rounded-3xl bg-white p-5 shadow-card ring-1 ring-[#E2E8F0] sm:p-6 md:p-8" data-tour="profile-form" onSubmit={submit}>
          <fieldset disabled={saving} className="min-w-0 space-y-5">
          <p className="text-sm text-slate-600">Complete your extended profile. PII (email/phone/DOB) is hidden from public/stage views by default.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {([['fullName','Full Name'],['dateOfBirth','Date of Birth'],['email','Email'],['phoneNumber','Phone Number'],['branchChurch','Branch Church'],['school','School'],['occupationSkills','Occupation / Skills']] as const).map(([k,label]) => (
              <label key={k} className="block"><span className="text-sm font-medium text-slate-700">{label}</span><input readOnly={!!live&&k==="fullName"} value={form[k]} onChange={set(k)} type={k==='dateOfBirth'?'date':k==='email'?'email':'text'} className="mt-2 min-h-[48px] w-full rounded-xl bg-white px-4 py-3 text-base text-[#0D0F0E] ring-1 ring-[#CBD5E1] outline-none focus:ring-2 focus:ring-[#0A08AB]/30" /></label>
            ))}
          </div>
          {([['christianExperiences','Christian Experiences'],['futureAmbition','Future Ambition'],['spiritualAmbition','Spiritual Ambition'],['factAboutMe','Fact About Me'],['lifePhilosophy','Life Philosophy']] as const).map(([k,label]) => (
            <label key={k} className="block"><span className="text-sm font-medium text-slate-700">{label}</span><textarea value={form[k]} onChange={set(k)} className="mt-2 w-full rounded-xl bg-white px-4 py-3 text-base text-[#0D0F0E] ring-1 ring-[#CBD5E1] outline-none focus:ring-2 focus:ring-[#0A08AB]/30" rows={3} /></label>
          ))}
          <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-[#CBD5E1]">
            <label className="block" data-tour="profile-photo"><span className="text-sm font-medium text-slate-700">Profile image (compressed to WebP &lt; 500KB)</span><input type="file" disabled={processing} accept="image/*" onChange={(e)=>onPhoto(e.target.files?.[0])} className="mt-2 block w-full text-base text-slate-600" /></label>
            {photoName && <p className="mt-2 text-xs font-medium text-emerald-700">Ready: {photoName}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3" data-tour="profile-save">
            <button disabled={processing || !controls?.participantProfileEditEnabled} className="min-h-[52px] rounded-xl bg-amber-400 px-5 py-3 font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40">{processing ? 'Preparing photo…' : saving ? 'Saving…' : 'Save profile'}</button>
            {error && <span role="alert" className="text-sm font-medium text-rose-700">{error}</span>}
            {!controls?.participantProfileEditEnabled && <span className="text-sm font-medium text-rose-600">Profile edits disabled by Admin.</span>}
          </div>
          </fieldset>
        </form>
        )}
      </div>
    </main>
    </KillSwitchGuard>
  );
}
