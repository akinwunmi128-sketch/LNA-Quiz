import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { signSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/auth/sessionToken';
import { demoLogin, isDemoMode, DEMO_COMPETITION_ID } from '@/lib/demo/localSyncAdapter';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  const { email, password } = body as { email: string; password: string };

  if (isDemoMode()) {
    const session = demoLogin('admin', email?.split('@')[0] || 'Admin', DEMO_COMPETITION_ID);
    return NextResponse.json({ ok: true, demo: true, session });
  }
  if (!email || !password) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  const auth = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'public-anon-key',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await auth.auth.signInWithPassword({ email, password });
  if (error || !data.user) return NextResponse.json({ error: error?.message || 'Login failed' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users_profile')
    .select('id,full_name,competition_id,role')
    .eq('auth_user_id', data.user.id)
    .eq('is_active', true)
    .maybeSingle();
  if (!profile || profile.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const jwt = await signSession({
    userId: profile.id,
    role: 'admin',
    fullName: profile.full_name || email,
    competitionId: profile.competition_id ?? null,
  });
  const res = NextResponse.json({
    ok: true,
    role: 'admin',
    userId: profile.id,
    competitionId: profile.competition_id ?? null,
  });
  res.cookies.set(SESSION_COOKIE, jwt, sessionCookieOptions());
  return res;
}
