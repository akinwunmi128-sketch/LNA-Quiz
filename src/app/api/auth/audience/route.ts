import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createHash, randomUUID } from 'crypto';
import { signSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/auth/sessionToken';
import { demoLogin, isDemoMode } from '@/lib/demo/localSyncAdapter';

function hash(v: string) { return createHash('sha256').update(v).digest('hex'); }
const rate = new Map<string, { count: number; resetAt: number }>();

function rateLimit(key: string, limit = 20, windowMs = 60_000) {
  const now = Date.now();
  const entry = rate.get(key);
  if (!entry || entry.resetAt < now) { rate.set(key, { count: 1, resetAt: now + windowMs }); return true; }
  if (entry.count >= limit) return false;
  entry.count++; return true;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  const { fullName, competitionId } = body as { fullName: string; competitionId: string };
  if (!fullName || !competitionId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  if (isDemoMode()) {
    const session = demoLogin('audience', fullName, competitionId);
    return NextResponse.json({ ok: true, demo: true, session });
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!rateLimit(ip + ':' + competitionId)) return NextResponse.json({ error: 'Rate limited. Please wait.' }, { status: 429 });

  const admin = createAdminClient();
  const audienceMemberId = randomUUID();
  const token = randomUUID() + randomUUID();
  const deviceFingerprint = request.headers.get('x-device-fingerprint') || (ip + ':' + (request.headers.get('user-agent') || 'ua'));
  const fpHash = hash(deviceFingerprint);
  const tokenHash = hash(token);

  const { data: profile } = await admin.from('users_profile').insert({
    role: 'audience',
    full_name: fullName.trim(),
    competition_id: competitionId,
    is_active: true,
    audience_token_hash: tokenHash,
    device_fingerprint_hash: fpHash,
  }).select('id').single();

  await admin.from('audience_interactions').insert({
    competition_id: competitionId,
    interaction_type: 'join',
    display_name: fullName.trim(),
    device_fingerprint_hash: fpHash,
    session_token_hash: tokenHash,
    audience_member_id: audienceMemberId,
    metadata: { userAgent: request.headers.get('user-agent') || null },
  });

  const session = { audienceMemberId, competitionId, fullName: fullName.trim(), token, issuedAt: Date.now(), userId: profile?.id ?? audienceMemberId, role: 'audience' as const };
  const jwt = await signSession({ userId: profile?.id ?? audienceMemberId, role: 'audience', fullName: fullName.trim(), competitionId });
  const res = NextResponse.json({ ok: true, session });
  const opts = sessionCookieOptions();
  res.cookies.set(SESSION_COOKIE, jwt, opts);
  // Keep a readable cookie for client bootstrap, but trust only signed afc_session server-side.
  res.cookies.set('afc_audience_session', Buffer.from(JSON.stringify({ audienceMemberId, competitionId, fullName: fullName.trim(), userId: profile?.id ?? audienceMemberId })).toString('base64url'), { ...opts, httpOnly: false });
  return res;
}
