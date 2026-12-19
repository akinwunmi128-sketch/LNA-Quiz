import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { gradeAnswer } from '@/lib/scoring/grade';
import { getSessionFromRequest } from '@/lib/auth/sessionToken';
import { isDemoMode, readDemoSnapshot } from '@/lib/demo/localSyncAdapter';

type SubmitBody = {
  competitionId: string;
  sessionId?: string | null;
  questionId: string;
  participantId?: string; // ignored for signed sessions; server derives identity
  source?: 'participant' | 'audience_play_along';
  answer: string;
  localId?: string;
  clientSubmittedAt?: string;
};

function ok(data: unknown, status = 200) { return NextResponse.json(data, { status }); }
function bad(message: string, status = 400) { return NextResponse.json({ ok: false, error: message }, { status }); }

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as SubmitBody | null;
  if (!body) return bad('Invalid JSON body');

  if (isDemoMode()) {
    const snap = readDemoSnapshot();
    const question = snap.questions.find((q) => q.id === body.questionId) ?? snap.activeQuestion;
    if (!question) return bad('Question not found', 404);
    const graded = gradeAnswer({
      questionType: question.questionType,
      correctAnswer: question.correctAnswer,
      acceptedAliases: question.acceptedAliases,
      answer: body.answer,
      points: question.points,
      negativeMarkingEnabled: snap.activeSession.negativeMarkingEnabled,
      negativeMarkValue: snap.activeSession.negativeMarkValue,
    });
    return ok({
      ok: true, demo: true, acknowledgedAt: new Date().toISOString(),
      graded: { isCorrect: graded.isCorrect, pointsAwarded: graded.pointsAwarded },
      tracker: snap.tracker,
      note: 'Demo submissions are graded and broadcast locally by the frontend adapter.',
    });
  }

  const session = await getSessionFromRequest(request);
  const { competitionId, questionId, answer } = body;
  const source = body.source ?? (session?.role === 'audience' ? 'audience_play_along' : 'participant');
  if (!competitionId || !questionId || typeof answer !== 'string') {
    return bad('competitionId, questionId, answer are required');
  }
  if (!session) return bad('Unauthorized: signed session required', 401);
  if (source === 'participant' && session.role !== 'participant') return bad('Forbidden: participant session required', 403);
  if (source === 'audience_play_along' && session.role !== 'audience') return bad('Forbidden: audience session required', 403);
  if (session.competitionId && session.competitionId !== competitionId) return bad('Forbidden: session competition mismatch', 403);

  // Server derives identity from signed cookie; never trust client-supplied participantId.
  const participantId = session.userId;

  const admin = createAdminClient();

  // Idempotency by localId
  if (body.localId) {
    const { data: existing } = await admin.from('submissions').select('*').eq('local_id', body.localId).maybeSingle();
    if (existing) return ok({ ok: true, submission: existing, idempotent: true, acknowledgedAt: existing.acknowledged_at });
  }

  const [{ data: question, error: qErr }, { data: gameState, error: gsErr }] = await Promise.all([
    admin.from('questions').select('*').eq('id', questionId).single(),
    admin.from('game_state').select('*').eq('competition_id', competitionId).maybeSingle(),
  ]);
  if (qErr || !question) return bad('Question not found', 404);
  if (gsErr) return bad(gsErr.message, 500);

  // Enforce active question / accepting submissions
  if (gameState?.active_question_id && gameState.active_question_id !== questionId) return bad('Question is not active', 409);
  if (gameState && gameState.accepting_submissions === false) return bad('Submissions are locked', 409);
  if (gameState?.is_timer_running === false && gameState?.is_answer_reveal === true) return bad('Timer stopped / answer revealed', 409);

  // For competitors, ensure participant is active (not disqualified/disconnected)
  if (source === 'participant') {
    const { data: bio } = await admin.from('participant_bios').select('status').eq('user_profile_id', participantId).eq('competition_id', competitionId).maybeSingle();
    if (bio && bio.status !== 'active') return bad('Participant is not active', 403);
  }

  // Calculate response time server-side against question start (timer_end_timestamp - duration)
  const submittedAtMs = Date.now();
  let responseTimeMs = 0;
  if (gameState?.timer_end_timestamp && gameState?.timer_duration_sec) {
    const startMs = new Date(gameState.timer_end_timestamp).getTime() - Number(gameState.timer_duration_sec) * 1000;
    responseTimeMs = Math.max(0, submittedAtMs - startMs);
  } else if (body.clientSubmittedAt) {
    responseTimeMs = Math.max(0, submittedAtMs - new Date(body.clientSubmittedAt).getTime());
  }
  // Clamp to timer duration when available
  if (gameState?.timer_duration_sec) responseTimeMs = Math.min(responseTimeMs, Number(gameState.timer_duration_sec) * 1000);

  // Server-side grading
  const { data: sessionRow } = await admin.from('sessions').select('negative_marking_enabled,negative_mark_value').eq('id', question.session_id).maybeSingle();
  const graded = gradeAnswer({
    questionType: question.question_type,
    correctAnswer: question.correct_answer,
    acceptedAliases: question.accepted_aliases || [],
    answer,
    points: Number(question.points ?? 0),
    negativeMarkingEnabled: Boolean(sessionRow?.negative_marking_enabled),
    negativeMarkValue: Number(sessionRow?.negative_mark_value ?? 0),
  });

  const nowIso = new Date().toISOString();
  const row = {
    competition_id: competitionId,
    session_id: body.sessionId || question.session_id,
    question_id: questionId,
    participant_id: participantId,
    source,
    answer,
    normalized_answer: graded.normalizedAnswer,
    is_correct: graded.isCorrect,
    points_awarded: graded.pointsAwarded,
    response_time_ms: Math.round(responseTimeMs),
    submitted_at: nowIso,
    client_submitted_at: body.clientSubmittedAt || null,
    acknowledged_at: nowIso,
    status: 'confirmed' as const,
    local_id: body.localId || null,
  };

  const { data: inserted, error: insErr } = await admin
    .from('submissions')
    .upsert(row, { onConflict: 'question_id,participant_id,source' })
    .select('*')
    .single();
  if (insErr) return bad(insErr.message, 500);

  // Update cumulative score for competitor bios (not audience)
  if (source === 'participant') {
    const { data: prev } = await admin.from('participant_bios').select('total_score,cumulative_correct_response_time_ms').eq('user_profile_id', participantId).eq('competition_id', competitionId).maybeSingle();
    // Simple incremental update: in production recompute from submissions for full correctness.
    const total = Number(prev?.total_score ?? 0) + Number(graded.pointsAwarded);
    const cumRt = Number(prev?.cumulative_correct_response_time_ms ?? 0) + (graded.isCorrect ? Math.round(responseTimeMs) : 0);
    await admin.from('participant_bios').update({ total_score: total, cumulative_correct_response_time_ms: cumRt }).eq('user_profile_id', participantId).eq('competition_id', competitionId);
  }

  // Compute competitor-only completion counts (X/Y excluding audience and disqualified/disconnected)
  const [{ data: activeBios }, { data: compSubs }] = await Promise.all([
    admin.from('participant_bios').select('user_profile_id,status').eq('competition_id', competitionId),
    admin.from('submissions').select('participant_id,source').eq('competition_id', competitionId).eq('question_id', questionId).eq('source', 'participant'),
  ]);
  const activeIds = new Set((activeBios || []).filter((b) => b.status === 'active').map((b) => b.user_profile_id));
  const answeredIds = new Set((compSubs || []).filter((s) => activeIds.has(s.participant_id)).map((s) => s.participant_id));
  const activeCompetitorCount = activeIds.size;
  const answeredCount = answeredIds.size;

  // Broadcast tracker update + submission accepted (authoritative)
  const { data: gs } = await admin.from('game_state').select('state_version').eq('competition_id', competitionId).maybeSingle();
  const stateVersion = Number(gs?.state_version ?? 0);
  const channel = admin.channel('competition:' + competitionId);
  try {
    await channel.send({ type: 'broadcast', event: 'game_event', payload: { type: 'SUBMISSION_ACCEPTED', eventId: crypto.randomUUID(), competitionId, stateVersion, serverTs: nowIso, actorRole: 'system', payload: { submissionId: inserted.id, participantId, questionId, acknowledgedAt: nowIso, isCorrect: graded.isCorrect, pointsAwarded: graded.pointsAwarded, source } } });
    await channel.send({ type: 'broadcast', event: 'game_event', payload: { type: 'TRACKER_UPDATED', eventId: crypto.randomUUID(), competitionId, stateVersion, serverTs: nowIso, actorRole: 'system', payload: { questionId, answeredCount, activeCompetitorCount } } });
  } catch {}

  return ok({
    ok: true,
    submission: inserted,
    acknowledgedAt: nowIso,
    graded: { isCorrect: graded.isCorrect, pointsAwarded: graded.pointsAwarded },
    tracker: { questionId, answeredCount, activeCompetitorCount, allAnswered: activeCompetitorCount > 0 && answeredCount === activeCompetitorCount },
  });
}



