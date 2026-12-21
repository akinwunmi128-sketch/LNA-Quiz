import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SESSION_COOKIE, verifySession } from '@/lib/auth/sessionToken';
import { isConvexConfigured, isDemoMode } from '@/lib/demo/mode';

export async function middleware(request: NextRequest) {
  if (isConvexConfigured()) return request.nextUrl.pathname.startsWith("/api/") ? new NextResponse(null,{status:404}) : NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();
  // Frontend Demo Mode: every portal is directly previewable with zero auth/env setup.
  if (isDemoMode()) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'public-anon-key',
    {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const path = request.nextUrl.pathname;
  const signed = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  const { data: { user } } = await supabase.auth.getUser();

  // Protect admin and quizmaster routes. Require signed session OR Supabase Auth + matching role.
  if (path.startsWith('/admin') || path.startsWith('/quizmaster')) {
    if (signed?.role === 'admin' && path.startsWith('/admin')) return response;
    if (signed && ['quizmaster', 'admin'].includes(signed.role) && path.startsWith('/quizmaster')) return response;

    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('next', path);
      url.searchParams.set('role', path.startsWith('/admin') ? 'admin' : 'quizmaster');
      return NextResponse.redirect(url);
    }
    try {
      const { data: profile } = await supabase.from('users_profile').select('role').eq('auth_user_id', user.id).maybeSingle();
      const role = profile?.role;
      if (path.startsWith('/admin') && role !== 'admin') {
        return NextResponse.redirect(new URL('/login?role=admin&error=forbidden', request.url));
      }
      if (path.startsWith('/quizmaster') && !['quizmaster', 'admin'].includes(role ?? '')) {
        return NextResponse.redirect(new URL('/login?role=quizmaster&error=forbidden', request.url));
      }
    } catch {
      // If profile lookup fails, still require authenticated user for these routes.
    }
  }

  // Participant play/profile requires a signed participant session cookie.
  if (path.startsWith('/participant/play') || path.startsWith('/participant/profile')) {
    if (!(signed?.role === 'participant' && signed.userId)) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('next', path);
      url.searchParams.set('role', 'participant');
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: ['/api/auth/:path*','/api/state/:path*','/api/submissions/:path*','/admin/:path*', '/quizmaster/:path*', '/participant/play/:path*', '/participant/profile'],
};
