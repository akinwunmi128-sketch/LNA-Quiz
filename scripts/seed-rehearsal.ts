import { createClient } from '@supabase/supabase-js';
import { createHash, randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';

function loadEnvFile(file: string) {
  if (!fs.existsSync(file)) return;
  const content = fs.readFileSync(file, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2] ?? '';
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env'));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them in .env.local/.env or the shell.');
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

function sha256(v: string) {
  return createHash('sha256').update(v).digest('hex');
}
function norm(v: string) {
  return v.trim().toLowerCase().replace(/\s+/g, ' ');
}

async function ensureAuthUser(email: string, password: string, fullName: string) {
  const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const existing = list?.users?.find((u) => (u.email || '').toLowerCase() === email.toLowerCase());
  if (existing) {
    await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true, user_metadata: { full_name: fullName } });
    return existing.id;
  }
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) throw error;
  return data.user.id;
}

async function upsertProfile(row: Record<string, unknown>) {
  const { data, error } = await admin.from('users_profile').upsert(row, { onConflict: 'id' }).select('id').single();
  if (error) throw error;
  return data.id as string;
}

async function main() {
  console.log('Seeding AFC LNA Quiz rehearsal data...');

  // 1) Competition
  const competitionId = randomUUID();
  const { error: compErr } = await admin.from('competitions').upsert({
    id: competitionId,
    slug: 'afc-lna-conference-day-1',
    name: 'AFC LNA Conference — Day 1',
    description: 'Rehearsal/dry-run competition for auditorium setup.',
    timezone: 'Africa/Lagos',
    status: 'draft',
    is_active: true,
  }, { onConflict: 'slug' }).select('id').single();
  if (compErr) throw compErr;
  // fetch actual id by slug (in case existed)
  const { data: comp } = await admin.from('competitions').select('id').eq('slug', 'afc-lna-conference-day-1').single();
  const compId = comp?.id ?? competitionId;
  console.log('Competition:', compId);

  // 2) Admin account
  const adminPassword = 'AdminPass123!';
  const adminAuthId = await ensureAuthUser('admin@afclna.org', adminPassword, 'AFC Admin');
  const { data: existingAdmin } = await admin.from('users_profile').select('id').eq('auth_user_id', adminAuthId).maybeSingle();
  const adminProfileId = existingAdmin?.id ?? randomUUID();
  await upsertProfile({
    id: adminProfileId,
    auth_user_id: adminAuthId,
    role: 'admin',
    full_name: 'AFC Admin',
    email: 'admin@afclna.org',
    competition_id: compId,
    password_phase: 'quiz_day_generated',
    password_hash: sha256(adminPassword),
    is_active: true,
  });
  console.log('Admin: admin@afclna.org /', adminPassword);

  // 3) Quizmaster account
  const quizmasterPassword = 'QuizMaster123!';
  const quizmasterEmail = 'quizmaster@afclna.org';
  const quizmasterAuthId = await ensureAuthUser(quizmasterEmail, quizmasterPassword, 'Quiz Master');
  const { data: existingQm } = await admin.from('users_profile').select('id').eq('auth_user_id', quizmasterAuthId).maybeSingle();
  const quizmasterProfileId = existingQm?.id ?? randomUUID();
  await upsertProfile({
    id: quizmasterProfileId,
    auth_user_id: quizmasterAuthId,
    role: 'quizmaster',
    full_name: 'Quiz Master',
    email: quizmasterEmail,
    competition_id: compId,
    password_phase: 'quiz_day_generated',
    password_hash: sha256(quizmasterPassword),
    quiz_day_password_hash: sha256(quizmasterPassword),
    is_active: true,
  });
  console.log('Quizmaster: Quiz Master /', quizmasterPassword);

  // 4) Participants (5) across different branch churches
  const participants = [
    { fullName: 'Adaeze Okafor', branch: 'Lagos Mainland', pastor: 'Pastor Ade', phone: '+2348010000001', email: 'adaeze@example.com' },
    { fullName: 'Chinedu Musa', branch: 'Abuja Central', pastor: 'Pastor Musa', phone: '+2348010000002', email: 'chinedu@example.com' },
    { fullName: 'Grace Eze', branch: 'Port Harcourt', pastor: 'Pastor Eze', phone: '+2348010000003', email: 'grace@example.com' },
    { fullName: 'Samuel Ade', branch: 'Ibadan North', pastor: 'Pastor Samuel', phone: '+2348010000004', email: 'samuel@example.com' },
    { fullName: 'Ruth John', branch: 'Enugu', pastor: 'Pastor John', phone: '+2348010000005', email: 'ruth@example.com' },
  ];

  for (const p of participants) {
    const { data: existing } = await admin.from('users_profile').select('id').eq('competition_id', compId).eq('role', 'participant').ilike('full_name', p.fullName).maybeSingle();
    const id = existing?.id ?? randomUUID();
    await upsertProfile({
      id,
      role: 'participant',
      full_name: p.fullName,
      email: p.email,
      phone_number: p.phone,
      branch_church: p.branch,
      branch_pastor_name: p.pastor,
      password_phase: 'pastor_rehearsal',
      password_hash: sha256(norm(p.pastor)), // rehearsal: Branch Pastor's Name
      competition_id: compId,
      is_active: true,
    });
    await admin.from('participant_bios').upsert({
      user_profile_id: id,
      competition_id: compId,
      bio: p.fullName + ' representing ' + p.branch + ' branch.',
      intro_visible_fields: ['full_name', 'branch_church', 'bio', 'profile_picture_url'],
      status: 'active',
      total_score: 0,
      cumulative_correct_response_time_ms: 0,
    }, { onConflict: 'user_profile_id,competition_id' });
    console.log('Participant: ' + p.fullName + ' (' + p.branch + ') / rehearsal password: ' + p.pastor);
  }

  // 5) Sessions
  const sessions = [
    { id: randomUUID(), name: 'Session 1 - Multiple Choice', type: 'qualifying_speed', question_format: 'multiple_choice', answer_type: 'options', default_time_limit_sec: 10, total_questions: 5, self_paced_next: false, order_index: 1 },
    { id: randomUUID(), name: 'Session 2 - Fill in the Blank', type: 'bible_knowledge', question_format: 'fill_in_blank', answer_type: 'text_input', default_time_limit_sec: 15, total_questions: 5, self_paced_next: false, order_index: 2 },
    { id: randomUUID(), name: 'Session 3 - Round of 60 Seconds', type: 'round_of_60', question_format: 'mixed', answer_type: 'options', default_time_limit_sec: 60, total_questions: 10, self_paced_next: true, order_index: 3 },
  ];

  for (const s of sessions) {
    const { data: existing } = await admin.from('sessions').select('id').eq('competition_id', compId).eq('name', s.name).maybeSingle();
    const sid = existing?.id ?? s.id;
    const { error } = await admin.from('sessions').upsert({
      id: sid,
      competition_id: compId,
      name: s.name,
      session_type: s.type,
      status: 'draft',
      order_index: s.order_index,
      question_format: s.question_format,
      answer_type: s.answer_type,
      default_time_limit_sec: s.default_time_limit_sec,
      default_points: 10,
      total_questions: s.total_questions,
      self_paced_next: s.self_paced_next,
      allow_self_advance: s.self_paced_next,
      negative_marking_enabled: false,
      negative_mark_value: 0,
    }, { onConflict: 'id' });
    if (error) throw error;

    // sample questions
    if (s.order_index === 1) {
      const qs = [
        { prompt: 'Who led Israel across the Red Sea?', options: [{key:'A',text:'Moses'},{key:'B',text:'David'},{key:'C',text:'Joshua'},{key:'D',text:'Elijah'}], correct: 'A' },
        { prompt: 'How many days did it rain during the flood?', options: [{key:'A',text:'20'},{key:'B',text:'30'},{key:'C',text:'40'},{key:'D',text:'50'}], correct: 'C' },
        { prompt: 'Who was thrown into the lions den?', options: [{key:'A',text:'Joseph'},{key:'B',text:'Daniel'},{key:'C',text:'Peter'},{key:'D',text:'Paul'}], correct: 'B' },
      ];
      for (let i=0;i<qs.length;i++) {
        await admin.from('questions').upsert({ competition_id: compId, session_id: sid, question_type:'multiple_choice', question_format:'multiple_choice', answer_type:'options', prompt: qs[i].prompt, options: qs[i].options, correct_answer: qs[i].correct, accepted_aliases: [], points:10, time_limit_sec:10, order_index:i+1, is_active:true }, { onConflict: 'session_id,order_index' });
      }
    } else if (s.order_index === 2) {
      const qs = [
        { prompt: 'Jesus was born in the town of _____.', correct: 'Bethlehem', aliases: ['bethlehem of judea'] },
        { prompt: 'The first book of the Bible is _____.', correct: 'Genesis', aliases: ['gen'] },
        { prompt: 'The disciple who doubted Jesus resurrection was _____.', correct: 'Thomas', aliases: ['doubting thomas', 'thomas the apostle'] },
      ];
      for (let i=0;i<qs.length;i++) {
        await admin.from('questions').upsert({ competition_id: compId, session_id: sid, question_type:'fill_in_blank', question_format:'fill_in_blank', answer_type:'text_input', prompt: qs[i].prompt, options: [], correct_answer: qs[i].correct, accepted_aliases: qs[i].aliases, points:15, time_limit_sec:15, order_index:i+1, is_active:true }, { onConflict: 'session_id,order_index' });
      }
    } else {
      const qs = [
        { prompt: 'Paul wrote many letters in the New Testament. (True/False)', correct: 'true' },
        { prompt: 'David was the first king of Israel. (True/False)', correct: 'false' },
        { prompt: 'Peter walked on water toward Jesus. (True/False)', correct: 'true' },
      ];
      for (let i=0;i<qs.length;i++) {
        await admin.from('questions').upsert({ competition_id: compId, session_id: sid, question_type:'true_false', question_format:'true_false', answer_type:'options', prompt: qs[i].prompt, options: [{key:'A',text:'True'},{key:'B',text:'False'}], correct_answer: qs[i].correct, accepted_aliases: [], points:10, time_limit_sec:60, order_index:i+1, is_active:true }, { onConflict: 'session_id,order_index' });
      }
    }
    console.log('Session:', s.name);
  }

  // Ensure game_state/system_controls rows exist
  await admin.from('system_controls').upsert({ competition_id: compId }, { onConflict: 'competition_id' });
  await admin.from('game_state').upsert({ competition_id: compId, phase: 'idle', state_version: 0 }, { onConflict: 'competition_id' });

  console.log('\nSeed complete.');
  console.log('Competition ID:', compId);
  console.log('Login URL: /login');
  console.log('Admin login: admin@afclna.org / AdminPass123!');
  console.log('Quizmaster login: Quiz Master / QuizMaster123!');
  console.log('Participant rehearsal passwords: each participant uses their Branch Pastor\'s Name (e.g. "Pastor Ade").');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});



