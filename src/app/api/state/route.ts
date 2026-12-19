import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getSessionFromRequest } from '@/lib/auth/sessionToken';
import { isDemoMode, readDemoSnapshot } from '@/lib/demo/localSyncAdapter';

export type StateAction =
  | 'PUSH_QUESTION' | 'QUESTION_PUSHED'
  | 'STOP_TIMER_REVEAL' | 'TIMER_STOPPED_REVEAL'
  | 'NEXT_QUESTION'
  | 'KILL_SWITCH_UPDATED'
  | 'INTRO_FIELDS_UPDATED'
  | 'THEME_CHANGED'
  | 'SET_PHASE'
  | 'QR_MODAL_TOGGLED'
  | 'STAGE_ANIMATION'
  | 'ROUND_60_SELF_PACE_UPDATED'
  | 'START_TIMER';

type Role = 'admin' | 'quizmaster';

function ok(data: unknown, status = 200) { return NextResponse.json(data, { status }); }
function bad(message: string, status = 400) { return NextResponse.json({ ok: false, error: message }, { status }); }

async function getActorRoleFromAuthUser(admin: ReturnType<typeof createAdminClient>, authUserId?: string | null): Promise<Role | null> {
  if (!authUserId) return null;
  const { data } = await admin.from('users_profile').select('role').eq('auth_user_id', authUserId).eq('is_active', true).maybeSingle();
  if (data?.role === 'admin' || data?.role === 'quizmaster') return data.role;
  return null;
}

async function getRoleFromSupabaseAuthCookie(request: Request, admin: ReturnType<typeof createAdminClient>): Promise<{ role: Role; userId: string } | null> {
  try {
    const { createServerClient } = await import('@supabase/ssr');
    const cookieHeader = request.headers.get('cookie') || '';
    const cookies = cookieHeader.split(';').map(v => v.trim()).filter(Boolean).map((pair) => {
      const idx = pair.indexOf('=');
      return { name: pair.slice(0, idx), value: decodeURIComponent(pair.slice(idx + 1) || '') };
    });
    const supa = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'public-anon-key',
      { cookies: { getAll() { return cookies; }, setAll() {} } }
    );
    const { data: { user } } = await supa.auth.getUser();
    if (!user) return null;
    const role = await getActorRoleFromAuthUser(admin, user.id);
    if (!role) return null;
    return { role, userId: user.id };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get('clock') === '1') return ok({ serverTs: Date.now() });
  if (isDemoMode()) {
    const snap = readDemoSnapshot();
    const competitionId = searchParams.get('competitionId') ?? snap.competitionId;
    return ok({
      serverTs: Date.now(), demo: true, competitionId,
      gameState: snap.gameState, systemControls: snap.systemControls,
      audienceCount: snap.audienceCount, ok: true,
    });
  }
  const competitionId = searchParams.get('competitionId');
  if (!competitionId) return ok({ serverTs: Date.now(), ok: true });
  const admin = createAdminClient();
  const [gs, sc, presence] = await Promise.all([
    admin.from('game_state').select('*').eq('competition_id', competitionId).maybeSingle(),
    admin.from('system_controls').select('*').eq('competition_id', competitionId).maybeSingle(),
    admin.from('audience_interactions').select('id', { count: 'exact', head: true }).eq('competition_id', competitionId).eq('interaction_type', 'join'),
  ]);
  return ok({ serverTs: Date.now(), competitionId, gameState: gs.data, systemControls: sc.data, audienceCount: presence.count ?? 0, ok: true });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return bad('Invalid JSON body');
  const { action, competitionId, expectedVersion, payload } = body as {
    action: StateAction; competitionId: string; expectedVersion?: number; payload?: Record<string, unknown>;
  };
  if (!action || !competitionId) return bad('action and competitionId are required');

  if (isDemoMode()) {
    const snap = readDemoSnapshot();
    return ok({
      ok: true, demo: true, action, competitionId,
      stateVersion: snap.gameState.stateVersion + 1,
      note: 'Demo actions are applied locally through BroadcastChannel by the frontend adapter.',
    });
  }

  const session = await getSessionFromRequest(request);
  const admin = createAdminClient();
  let role: Role | null = (session?.role === 'admin' || session?.role === 'quizmaster') ? session.role : null;
  let actorUserId: string | null = session?.userId ?? null;

  // Fallback: Supabase Auth cookie session (admin email/password login) with server-side role verification.
  if (!role) {
    const auth = await getRoleFromSupabaseAuthCookie(request, admin);
    if (auth) { role = auth.role; actorUserId = auth.userId; }
  }

  if (!role) return bad('Forbidden: Admin/Quizmaster session required', 403);
  const actorRole: Role = role;

  // Read current state
  const { data: current, error: readErr } = await admin.from('game_state').select('*').eq('competition_id', competitionId).maybeSingle();
  if (readErr) return bad(readErr.message, 500);
  const currentVersion = Number(current?.state_version ?? 0);
  if (typeof expectedVersion === 'number' && expectedVersion !== currentVersion) {
    return NextResponse.json({ ok: false, error: 'VERSION_CONFLICT', currentVersion }, { status: 409 });
  }
  const nextVersion = currentVersion + 1;
  const nowIso = new Date().toISOString();
  const eventId = crypto.randomUUID();

  let gamePatch: Record<string, unknown> = { state_version: nextVersion, last_event_id: eventId, last_actor_role: actorRole, last_actor_id: actorUserId ?? null, updated_at: nowIso };
  let controlsPatch: Record<string, unknown> | null = null;
  let eventType = 'STATE_SNAPSHOT';
  let eventPayload: Record<string, unknown> = {};

  if (action === 'PUSH_QUESTION' || action === 'QUESTION_PUSHED') {
    const questionId = String(payload?.questionId || '');
    if (!questionId) return bad('questionId required');
    const { data: q } = await admin.from('questions').select('*').eq('id', questionId).single();
    if (!q) return bad('Question not found', 404);
    const duration = Number(payload?.timerDurationSec ?? q.time_limit_sec ?? 60);
    const startNow = payload?.startNow !== false;
    const timerEnd = startNow ? new Date(Date.now() + duration * 1000).toISOString() : null;
    gamePatch = { ...gamePatch, session_id: q.session_id, active_question_id: q.id, active_question_index: q.order_index ?? 0, phase: 'question_active', timer_end_timestamp: timerEnd, timer_duration_sec: duration, timer_remaining_ms_at_stop: null, is_timer_running: startNow, is_answer_reveal: false, accepting_submissions: true };
    eventType = 'QUESTION_PUSHED';
    eventPayload = { sessionId: q.session_id, question: q };
  } else if (action === 'STOP_TIMER_REVEAL' || action === 'TIMER_STOPPED_REVEAL') {
    const remainingMs = current?.timer_end_timestamp ? Math.max(0, new Date(current.timer_end_timestamp).getTime() - Date.now()) : 0;
    gamePatch = { ...gamePatch, phase: 'revealed', is_timer_running: false, is_answer_reveal: true, accepting_submissions: false, timer_remaining_ms_at_stop: remainingMs, timer_end_timestamp: new Date().toISOString() };
    eventType = 'TIMER_STOPPED';
    // include answer reveal payload
    let correctAnswer: string | null = null;
    if (current?.active_question_id) {
      const { data: q } = await admin.from('questions').select('correct_answer,explanation').eq('id', current.active_question_id).maybeSingle();
      correctAnswer = q?.correct_answer ?? null;
      eventPayload = { reason: (payload?.reason as string) || 'manual', correctAnswer, explanation: q?.explanation ?? null };
    } else {
      eventPayload = { reason: (payload?.reason as string) || 'manual' };
    }
  } else if (action === 'NEXT_QUESTION') {
    gamePatch = { ...gamePatch, phase: 'session_ready', is_timer_running: false, is_answer_reveal: false, accepting_submissions: false, active_question_id: payload?.nextQuestionId ?? null, timer_end_timestamp: null, timer_remaining_ms_at_stop: null };
    eventType = 'NEXT_QUESTION';
    eventPayload = { nextQuestionId: payload?.nextQuestionId ?? null };
  } else if (action === 'START_TIMER') {
    const duration = Number(payload?.timerDurationSec ?? current?.timer_duration_sec ?? 60);
    const timerEnd = new Date(Date.now() + duration * 1000).toISOString();
    gamePatch = { ...gamePatch, phase: 'question_active', timer_end_timestamp: timerEnd, timer_duration_sec: duration, is_timer_running: true, accepting_submissions: true, is_answer_reveal: false };
    eventType = 'TIMER_STARTED';
  } else if (action === 'KILL_SWITCH_UPDATED') {
    const { data: sc } = await admin.from('system_controls').select('*').eq('competition_id', competitionId).maybeSingle();
    controlsPatch = { ...(sc || { competition_id: competitionId }), ...(payload?.controls as object || {}), updated_by: actorUserId ?? null, updated_at: nowIso };
    eventType = 'KILL_SWITCH_UPDATED';
  } else if (action === 'INTRO_FIELDS_UPDATED') {
    const { data: sc } = await admin.from('system_controls').select('*').eq('competition_id', competitionId).maybeSingle();
    const fields = (payload?.fields as object | undefined) ?? {};
    const existingFields = (sc?.intro_visible_fields as object | undefined) ?? {};
    controlsPatch = { ...(sc || { competition_id: competitionId }), intro_visible_fields: { ...existingFields, ...fields }, updated_by: actorUserId ?? null, updated_at: nowIso };
    eventType = 'SYSTEM_CONTROLS_UPDATED';
  } else if (action === 'THEME_CHANGED') {
    eventType = 'THEME_CHANGED';
    eventPayload = { theme: String(payload?.theme || 'standard') };
  } else if (action === 'SET_PHASE') {
    gamePatch = { ...gamePatch, phase: String(payload?.phase || 'idle') };
    eventType = 'STATE_SNAPSHOT';
  } else if (action === 'QR_MODAL_TOGGLED') {
    eventType = 'QR_TOGGLED';
    eventPayload = { showOnStage: Boolean(payload?.showOnStage), audienceUrl: String(payload?.audienceUrl || '') };
  } else if (action === 'STAGE_ANIMATION') {
    eventType = 'ANIMATION_TRIGGERED';
    eventPayload = { animation: String(payload?.animation || 'stage_transition'), durationMs: Number(payload?.durationMs || 2500) };
  } else if (action === 'ROUND_60_SELF_PACE_UPDATED') {
    const allow = Boolean(payload?.allowSelfAdvance);
    gamePatch = { ...gamePatch, allow_self_advance: allow };
    if (payload?.sessionId) {
      await admin.from('sessions').update({ allow_self_advance: allow, updated_at: nowIso }).eq('id', String(payload.sessionId));
    }
    eventType = 'STATE_SNAPSHOT';
  } else {
    return bad('Unsupported action: ' + String(action));
  }

  // Atomic version-checked update for game_state
  let updatedGame = current;
  if (current) {
    const { data: gsUpd, error: gsErr } = await admin
      .from('game_state')
      .update(gamePatch)
      .eq('competition_id', competitionId)
      .eq('state_version', currentVersion)
      .select('*')
      .maybeSingle();
    if (gsErr) return bad(gsErr.message, 500);
    if (!gsUpd) return NextResponse.json({ ok: false, error: 'VERSION_CONFLICT', currentVersion }, { status: 409 });
    updatedGame = gsUpd;
  } else {
    const { data: gsIns, error: gsErr } = await admin.from('game_state').insert({ competition_id: competitionId, ...gamePatch }).select('*').single();
    if (gsErr) return bad(gsErr.message, 500);
    updatedGame = gsIns;
  }

  let updatedControls = null;
  if (controlsPatch) {
    const { data: scUpd, error: scErr } = await admin.from('system_controls').upsert(controlsPatch).select('*').single();
    if (scErr) return bad(scErr.message, 500);
    updatedControls = scUpd;
  } else {
    const { data: sc } = await admin.from('system_controls').select('*').eq('competition_id', competitionId).maybeSingle();
    updatedControls = sc;
  }

  // Broadcast authoritative event (sub-second UI path)
  const event = {
    type: eventType,
    eventId,
    competitionId,
    stateVersion: nextVersion,
    serverTs: nowIso,
    actorRole,
    actorId: actorUserId ?? null,
    payload: {
      ...eventPayload,
      gameState: updatedGame,
      ...(updatedControls ? { systemControls: updatedControls } : {}),
    },
  };
  try {
    await admin.channel('competition:' + competitionId).send({ type: 'broadcast', event: 'game_event', payload: event });
  } catch {
    // Non-fatal: clients can resync via snapshot.
  }

  // For STOP_TIMER_REVEAL also emit ANSWER_REVEALED for clients that listen specifically
  if (action === 'STOP_TIMER_REVEAL' || action === 'TIMER_STOPPED_REVEAL') {
    try {
      const revealPayload = eventPayload as { correctAnswer?: string | null; explanation?: string | null };
      await admin.channel('competition:' + competitionId).send({ type: 'broadcast', event: 'game_event', payload: { ...event, type: 'ANSWER_REVEALED', payload: { gameState: updatedGame, correctAnswer: revealPayload.correctAnswer ?? null, explanation: revealPayload.explanation ?? null } } });
    } catch {}
  }

  return ok({ ok: true, stateVersion: nextVersion, gameState: updatedGame, systemControls: updatedControls, event });
}
