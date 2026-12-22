'use client';
import {useEvent} from '@/components/live/context';
import {snake} from '@/components/live/snapshot';
import { useState } from 'react';
import { ConnectionBadge } from '@/components/system/ConnectionBadge';
import { DigitalClock } from '@/components/clock/DigitalClock';
import { KillSwitchGuard } from '@/components/system/KillSwitchGuard';
import { useGameStore } from '@/stores/useGameStore';
import { compressImageToWebP } from '@/lib/utils/compression';

export default function ParticipantProfilePage() {
  const live=useEvent();
  const [photo,setPhoto]=useState<File>();
  const controls = useGameStore((s) => s.systemControls);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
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
    const compressed = await compressImageToWebP(file, 500 * 1024);
    setPhoto(compressed);
    setPhotoName(`${compressed.name} (${Math.round(compressed.size / 1024)} KB)`);
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(p => ({ ...p, [k]: e.target.value }));

  return (
    <KillSwitchGuard site="participant">
    <main className="min-h-[100dvh] overflow-x-hidden px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CBD5E1] pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#0A08AB]">Participant Portal</p>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0D0F0E] sm:text-3xl">Profile &amp; Registration</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3"><ConnectionBadge /><DigitalClock /></div>
        </div>

        <form className="mt-8 space-y-5 rounded-3xl bg-white p-5 shadow-card ring-1 ring-[#E2E8F0] sm:p-6 md:p-8" onSubmit={(e) => { e.preventDefault(); if(live){void live.save(form,photo);return;} setSaved(true); setTimeout(()=>setSaved(false), 2000); }}>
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
            <label className="block"><span className="text-sm font-medium text-slate-700">Profile image (compressed to WebP &lt; 500KB)</span><input type="file" accept="image/*" onChange={(e)=>onPhoto(e.target.files?.[0])} className="mt-2 block w-full text-base text-slate-600" /></label>
            {photoName && <p className="mt-2 text-xs font-medium text-emerald-700">Ready: {photoName}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button disabled={!controls?.participantProfileEditEnabled} className="min-h-[52px] rounded-xl bg-amber-400 px-5 py-3 font-semibold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-40">Save profile</button>
            {saved && <span className="text-sm font-medium text-emerald-700">Saved (demo state).</span>}
            {!controls?.participantProfileEditEnabled && <span className="text-sm font-medium text-rose-600">Profile edits disabled by Admin.</span>}
          </div>
        </form>
      </div>
    </main>
    </KillSwitchGuard>
  );
}
