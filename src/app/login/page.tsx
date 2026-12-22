'use client';
import {Suspense} from 'react';
import {LoginInner} from '@/components/live/LoginInner';
export default function LoginPage() {
  return <Suspense fallback={<div className="min-h-screen bg-slate-950" />}><LoginInner /></Suspense>;
}

