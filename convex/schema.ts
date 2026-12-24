import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable as table } from "convex/server";
import { v } from "convex/values";
const s = v.string(),
  n = v.number(),
  b = v.boolean(),
  opt = v.optional(s);
export const competition = v.id("competitions"),
  profile = v.id("users_profile"),
  session = v.id("sessions"),
  question = v.id("questions");
export const staff = v.union(
  v.literal("admin"),
  v.literal("quizmaster"),
  v.literal("participant"),
);
export const bio = {
  branch_church: opt,
  school: opt,
  occupation_skills: opt,
  future_ambition: opt,
  spiritual_ambition: opt,
  fact_about_me: opt,
  life_philosophy: opt,
  christian_experiences: opt,
  phone_number: opt,
  email: opt,
  date_of_birth: opt,
};
export const controls = {
  participant_site_enabled: b,
  quizmaster_site_enabled: b,
  audience_site_enabled: b,
  stage_site_enabled: b,
  global_clock_enabled: b,
  audience_voting_enabled: b,
  audience_play_along_enabled: b,
  audience_prediction_enabled: b,
  audience_prediction_locked: b,
  malpractice_reporting_enabled: b,
  qr_join_enabled: b,
  participant_submissions_enabled: b,
  participant_profile_edit_enabled: b,
};
export const item = {
  timeLimit: v.optional(n),
  prompt: s,
  type: v.union(
    v.literal("multiple_choice"),
    v.literal("true_false"),
    v.literal("fill_in_blank"),
  ),
  options: v.array(s),
  points: n,
};
const scoped = { competition_id: competition };
export default defineSchema({
  ...authTables,
  competitions: table({ title: s, day: b, theme: v.optional(s), joinCode: v.optional(s) }).index("by_join_code", ["joinCode"]),
  users_profile: table({
    ...scoped,
    role: v.union(staff, v.literal("audience")),
    login: s,
    full_name: s,
    disabled: b,
    score: n,
    elapsed: n,
  })
    .index("login", ["competition_id", "role", "login"])
    .index("ranking", ["competition_id", "role", "disabled", "score"]),
  bindings: table({ user: v.id("users"), owner: profile, day: b, key: s })
    .index("user", ["user"])
    .index("owner", ["owner", "day"]),
  participant_bios: table({
    owner: profile,
    ...bio,
    image: v.optional(v.id("_storage")),
  }).index("owner", ["owner"]),
  sessions: table({
    ...scoped,
    title: s,
    rules: s,
    summary: s,
    duration: n,
    selfPaced: b,
    count: n,
    ended: b,
  }).index("competition", ["competition_id"]),
  questions: table({ session_id: session, position: n, ...item }).index(
    "order",
    ["session_id", "position"],
  ),
  answer_keys: table({ question_id: question, accepted: v.array(s) }).index(
    "question",
    ["question_id"],
  ),
  game_state: table({
    ...scoped,
    session_id: v.optional(session),
    phase: v.union(
      ...(
        ["ready", "live", "paused", "locked", "revealed", "ended"] as const
      ).map((x) => v.literal(x)),
    ),
    position: n,
    state_version: n,
    start: v.optional(n),
    timer_end_timestamp: v.optional(n),
    remaining: v.optional(n),
    elapsed: n,
    intro: v.optional(profile),
    fields: v.array(s),
    podium: v.array(profile),
    animation: opt,
  }).index("competition", ["competition_id"]),
  system_controls: table({ ...scoped, ...controls }).index("competition", [
    "competition_id",
  ]),
  submissions: table({
    question_id: question,
    owner: profile,
    answer: s,
    points: n,
    elapsed: n,
  }).index("answer", ["question_id", "owner"]),
  progress: table({ session_id: session, owner: profile, position: n }).index(
    "player",
    ["session_id", "owner"],
  ),
  audience_interactions: table({
    ...scoped,
    owner: profile,
    kind: s,
    target: profile,
  })
    .index("vote", ["owner", "kind"])
    .index("competition", ["competition_id", "kind"]),
  presence: table({ ...scoped, owner: profile, last: n })
    .index("owner", ["owner"])
    .index("active", ["competition_id", "last"]),
  score_adjustments: table({
    owner: profile,
    actor: profile,
    delta: n,
    reason: s,
  }),
  malpractice_reports: table({
    ...scoped,
    owner: profile,
    target: profile,
    detail: s,
  })
    .index("competition", ["competition_id"])
    .index("reporter", ["owner"]),
  audit_logs: table({
    ...scoped,
    actor: v.optional(profile),
    event: s,
    detail: s,
  }).index("competition", ["competition_id"]),
});
