import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createHash } from 'crypto';
import { signSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/auth/sessionToken';
import { demoLogin, isDemoMode, DEMO_COMPETITION_ID } from '@/lib/demo/localSyncAdapter';

function hash(v: string) { return createHash('sha256').update(v).digest('hex'); }
function norm(v: string) { return v.trim().toLowerCase().replace(/\s+/g, ' '); }

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  const { fullName, password } = body as { fullName: string; password: string };
  if (!fullName || !password) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  if (isDemoMode()) {
    const session = demoLogin('quizmaster', fullName, DEMO_COMPETITION_ID);
    return NextResponse.json({ ok: true, demo: true, session });
  }
  const admin = createAdminClient();
  const { data: profiles } = await admin.from('users_profile').select('id,full_name,email,role,quiz_day_password_hash,password_hash,auth_user_id,competition_id').eq('role', 'quizmaster').eq('is_active', true);
  const match = (profiles || []).find((p) => norm(p.full_name) === norm(fullName));
  if (!match) return NextResponse.json({ error: 'Quizmaster not found' }, { status: 404 });
  const ok = (match.quiz_day_password_hash && match.quiz_day_password_hash === hash(password.trim())) || (match.password_hash && match.password_hash === hash(password.trim()));
  if (!ok) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });

  const jwt = await signSession({ userId: match.id, role: 'quizmaster', fullName: match.full_name, competitionId: match.competition_id ?? null });
  const res = NextResponse.json({ ok: true, quizmasterProfileId: match.id, email: match.email, role: match.role, userId: match.id, competitionId: match.competition_id ?? null });
  const opts = sessionCookieOptions();
  res.cookies.set(SESSION_COOKIE, jwt, opts);
  res.cookies.set('afc_quizmaster_session', Buffer.from(JSON.stringify({ id: match.id, name: match.full_name, t: Date.now() })).toString('base64url'), { ...opts, httpOnly: true });
  return res;
}
