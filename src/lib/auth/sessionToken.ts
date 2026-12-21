import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'afc_session';
export type SessionRole = 'admin' | 'quizmaster' | 'participant' | 'audience';

export type SessionClaims = {
  userId: string; // users_profile.id or auth user id
  role: SessionRole;
  fullName: string;
  competitionId?: string | null;
};

const encoder = new TextEncoder();

function getSecret() {
  const secret = process.env.SESSION_SIGNING_SECRET;
  if (!secret || encoder.encode(secret).length < 32) {
    throw new Error('Legacy authentication requires a configured signing secret of at least 32 bytes');
  }
  return encoder.encode(secret);
}

export async function signSession(claims: SessionClaims, expiresIn = '12h') {
  return await new SignJWT({ ...claims })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .setSubject(claims.userId)
    .sign(getSecret());
}

export async function verifySession(token: string | undefined | null): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ['HS256'] });
    const role = payload.role as SessionRole | undefined;
    const userId = (payload.userId as string | undefined) || payload.sub;
    const fullName = (payload.fullName as string | undefined) || '';
    if (!role || !userId) return null;
    return { userId, role, fullName, competitionId: (payload.competitionId as string | null | undefined) ?? null };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  };
}

export async function getSessionFromRequest(request: Request): Promise<SessionClaims | null> {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/(?:^|;\\s*)afc_session=([^;]+)/);
  const token = match ? decodeURIComponent(match[1]) : null;
  return verifySession(token);
}
