'use client';
import { useState } from 'react';
import { ConnectionBadge } from '@/components/system/ConnectionBadge';
import { DigitalClock } from '@/components/clock/DigitalClock';
import { KillSwitchGuard } from '@/components/system/KillSwitchGuard';
import { useGameStore } from '@/stores/useGameStore';
import { compressImageToWebP } from '@/lib/utils/compression';

export default function ParticipantProfilePage() {
  const controls = useGameStore((s) => s.systemControls);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    fullName: '', dateOfBirth: '', email: '', phoneNumber: '', branchChurch: '', christianExperiences: '', school: '',
    occupationSkills: '', futureAmbition: '', spiritualAmbition: '', factAboutMe: '', lifePhilosophy: '',
  });

  const onPhoto = async (file?: File | null) => {
    if (!file) return;
    const compressed = await compressImageToWebP(file, 500 * 1024);
    setPhotoName(`${compressed.name} (${Math.round(compressed.size / 1024)} KB)`);
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(p => ({ ...p, [k]: e.target.value }));

  return (
    <KillSwitchGuard site="participant">
    <main className="min-h-[100dvh] overflow-x-hidden px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-300">Participant Portal</p>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-white sm:text-3xl">Profile & Registration</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3"><ConnectionBadge /><DigitalClock /></div>
        </div>

        <form className="mt-8 rounded-3xl glass p-5 sm:p-6 md:p-8 space-y-5" onSubmit={(e) => { e.preventDefault(); setSaved(true); setTimeout(()=>setSaved(false), 2000); }}>
          <p className="text-sm text-slate-300">Complete your extended profile. PII (email/phone/DOB) is hidden from public/stage views by default.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {([['fullName','Full Name'],['dateOfBirth','Date of Birth'],['email','Email'],['phoneNumber','Phone Number'],['branchChurch','Branch Church'],['school','School'],['occupationSkills','Occupation / Skills']] as const).map(([k,label]) => (
              <label key={k} className="block"><span className="text-sm text-slate-300">{label}</span><input value={form[k]} onChange={set(k)} type={k==='dateOfBirth'?'date':k==='email'?'email':'text'} className="mt-2 min-h-[48px] w-full rounded-xl bg-slate-950/60 px-4 py-3 text-base ring-1 ring-white/10" /></label>
            ))}
          </div>
          {([['christianExperiences','Christian Experiences'],['futureAmbition','Future Ambition'],['spiritualAmbition','Spiritual Ambition'],['factAboutMe','Fact About Me'],['lifePhilosophy','Life Philosophy']] as const).map(([k,label]) => (
            <label key={k} className="block"><span className="text-sm text-slate-300">{label}</span><textarea value={form[k]} onChange={set(k)} className="mt-2 w-full rounded-xl bg-slate-950/60 px-4 py-3 text-base ring-1 ring-white/10" rows={3} /></label>
          ))}
          <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
            <label className="block"><span className="text-sm font-medium text-slate-200">Profile image (compressed to WebP &lt; 500KB)</span><input type="file" accept="image/*" onChange={(e)=>onPhoto(e.target.files?.[0])} className="mt-2 block w-full text-sm text-slate-300" /></label>
            {photoName && <p className="mt-2 text-xs text-emerald-300">Ready: {photoName}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button disabled={!controls?.participantProfileEditEnabled} className="min-h-[52px] rounded-xl bg-amber-400 px-5 py-3 font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40">Save profile</button>
            {saved && <span className="text-sm text-emerald-300">Saved (demo state).</span>}
            {!controls?.participantProfileEditEnabled && <span className="text-sm text-rose-300">Profile edits disabled by Admin.</span>}
          </div>
        </form>
      </div>
    </main>
    </KillSwitchGuard>
  );
}
