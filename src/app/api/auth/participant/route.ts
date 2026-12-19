import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createHash } from 'crypto';
import { signSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/auth/sessionToken';
import { demoLogin, isDemoMode } from '@/lib/demo/localSyncAdapter';

function hash(v: string) { return createHash('sha256').update(v).digest('hex'); }
function norm(v: string) { return v.trim().toLowerCase().replace(/\s+/g, ' '); }

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  const { fullName, password, phase, competitionId } = body as { fullName: string; password: string; phase: 'pastor_rehearsal'|'quiz_day_generated'; competitionId: string };
  if (!fullName || !password || !competitionId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  if (isDemoMode()) {
    const session = demoLogin('participant', fullName, competitionId);
    return NextResponse.json({ ok: true, demo: true, session });
  }
  const admin = createAdminClient();

  const { data: profiles } = await admin.from('users_profile').select('id,full_name,competition_id,password_phase,password_hash,quiz_day_password_hash,branch_pastor_name,role').eq('competition_id', competitionId).eq('role', 'participant');
  const match = (profiles || []).find((p) => norm(p.full_name) === norm(fullName));
  if (!match) return NextResponse.json({ error: 'Participant not found for this competition' }, { status: 404 });

  const pw = password.trim();
  let ok = false;
  if (phase === 'pastor_rehearsal') {
    const nameMatch = match.branch_pastor_name ? norm(match.branch_pastor_name) === norm(pw) : false;
    const hashMatch = match.password_hash ? match.password_hash === hash(norm(pw)) : false;
    ok = nameMatch || hashMatch;
  } else {
    ok = match.quiz_day_password_hash ? match.quiz_day_password_hash === hash(pw) : false;
  }
  if (!ok) return NextResponse.json({ error: 'Invalid credentials or wrong phase' }, { status: 401 });

  const session = { participantProfileId: match.id, competitionId, fullName: match.full_name, phase, issuedAt: Date.now() };
  const jwt = await signSession({ userId: match.id, role: 'participant', fullName: match.full_name, competitionId });
  const res = NextResponse.json({ ok: true, session: { ...session, userId: match.id, role: 'participant' } });
  const opts = sessionCookieOptions();
  res.cookies.set(SESSION_COOKIE, jwt, opts);
  res.cookies.set('afc_participant_session', Buffer.from(JSON.stringify(session)).toString('base64url'), { ...opts, httpOnly: true });
  return res;
}
