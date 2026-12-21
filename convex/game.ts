import { v } from "convex/values";
import {
  mutation,
  query,
  internalMutation,
  type QueryCtx,
  type MutationCtx,
} from "./_generated/server";
import { access, check, norm, log } from "./access";
import { item, session, competition, question } from "./schema";
import type { Id, Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";
const hosts = ["admin", "quizmaster"];
async function state(ctx: QueryCtx, id: Id<"competitions">) {
  const g = await ctx.db
    .query("game_state")
    .withIndex("competition", (q) => q.eq("competition_id", id))
    .unique();
  check(g);
  return g;
}
async function at(ctx: QueryCtx, id: Id<"sessions">, position: number) {
  return ctx.db
    .query("questions")
    .withIndex("order", (q) => q.eq("session_id", id).eq("position", position))
    .unique();
}
export const create = mutation({
  args: {
    title: v.string(),
    summary: v.string(),
    rules: v.string(),
    duration: v.number(),
    selfPaced: v.boolean(),
    questions: v.array(v.object({ ...item, accepted: v.array(v.string()) })),
  },
  returns: session,
  handler: async (ctx, a) => {
    const { me, id } = await access(ctx, hosts);
    const { questions, ...config } = a;
    check(
      a.title.trim() &&
        questions.length > 0 &&
        questions.length <= 200 &&
        Number.isInteger(a.duration) &&
        a.duration >= 0 &&
        a.duration <= 3600,
      "Invalid round",
    );
    const session_id = await ctx.db.insert("sessions", {
      ...config,
      competition_id: id,
      count: questions.length,
      ended: false,
    });
    for (let position = 0; position < questions.length; position++) {
      const { accepted, ...q } = questions[position];
      check(
        q.timeLimit === undefined ||
          (Number.isInteger(q.timeLimit) &&
            q.timeLimit >= 0 &&
            q.timeLimit <= 3600),
        "Invalid question duration",
      );
      const opts = q.options.map(norm),
        answers = accepted.map(norm);
      check(
        q.prompt.trim() &&
          answers.length &&
          answers.every((x) => x && x.length <= 500) &&
          Number.isSafeInteger(q.points) &&
          q.points > 0 &&
          q.points <= 10000,
        "Invalid question",
      );
      if (q.type === "fill_in_blank") check(!opts.length, "Remove options");
      else {
        check(
          opts.length >= 2 &&
            opts.length <= 12 &&
            opts.every(Boolean) &&
            new Set(opts).size === opts.length &&
            answers.length === 1 &&
            opts.includes(answers[0]),
          "Invalid options",
        );
        if (q.type === "true_false")
          check(
            opts.length === 2 &&
              opts.includes("true") &&
              opts.includes("false"),
            "Invalid boolean",
          );
      }
      const question_id = await ctx.db.insert("questions", {
        ...q,
        session_id,
        position,
      });
      await ctx.db.insert("answer_keys", { question_id, accepted: answers });
    }
    await log(ctx, me, "create round", session_id);
    return session_id;
  },
});
type Game = Doc<"game_state">;
async function update(ctx: MutationCtx, g: Game, patch: Partial<Game>) {
  const version = g.state_version + 1;
  await ctx.db.patch(g._id, { ...patch, state_version: version });
  if (patch.phase === "live" && patch.timer_end_timestamp)
    await ctx.scheduler.runAt(patch.timer_end_timestamp, internal.game.expire, {
      id: g.competition_id,
      version,
    });
}
export const expire = internalMutation({
  args: { id: competition, version: v.number() },
  returns: v.null(),
  handler: async (ctx, a) => {
    const g = await state(ctx, a.id);
    if (
      g.state_version === a.version &&
      g.phase === "live" &&
      g.timer_end_timestamp &&
      Date.now() >= g.timer_end_timestamp
    )
      await update(ctx, g, { phase: "locked" });
  },
});
export const control = mutation({
  args: {
    version: v.number(),
    command: v.union(
      v.literal("open"),
      v.literal("start"),
      v.literal("pause"),
      v.literal("resume"),
      v.literal("lock"),
      v.literal("reveal"),
      v.literal("next"),
      v.literal("end"),
    ),
    session_id: v.optional(session),
  },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { me, id } = await access(ctx, hosts),
      g = await state(ctx, id);
    check(g.state_version === a.version, "Stale command");
    const command = a.command,
      sid = command === "open" ? a.session_id : g.session_id;
    check(sid, "Choose round");
    const round = await ctx.db.get(sid);
    check(round && round.competition_id === id && !round.ended);
    const now = Date.now(),
      fresh = {
        elapsed: 0,
        start: undefined,
        timer_end_timestamp: undefined,
        remaining: undefined,
      };
    const live = g.phase === "live",
      closed = g.phase === "locked" || g.phase === "revealed";
    switch (command) {
      case "open":
        check(!g.session_id || g.phase === "ended", "Finish current round");
        await update(ctx, g, {
          ...fresh,
          phase: "ready",
          session_id: sid,
          position: 0,
          podium: [],
          intro: undefined,
          animation: undefined,
        });
        break;
      case "start":
      case "resume": {
        const resume = command === "resume";
        check(resume ? g.phase === "paused" : g.phase === "ready");
        const duration = round.selfPaced
          ? round.duration
          : ((await at(ctx, sid, g.position))?.timeLimit ?? round.duration);
        const ms = resume ? g.remaining : duration * 1000;
        await update(ctx, g, {
          phase: "live",
          start: now,
          remaining: undefined,
          timer_end_timestamp: ms ? now + ms : undefined,
        });
        break;
      }
      case "pause":
        check(
          live &&
            g.start !== undefined &&
            (!g.timer_end_timestamp || now < g.timer_end_timestamp),
        );
        await update(ctx, g, {
          phase: "paused",
          elapsed: g.elapsed + now - g.start,
          remaining: g.timer_end_timestamp
            ? g.timer_end_timestamp - now
            : undefined,
          start: undefined,
          timer_end_timestamp: undefined,
        });
        break;
      case "lock":
        check(live || g.phase === "paused");
        await update(ctx, g, { phase: "locked" });
        break;
      case "reveal":
        check(live || g.phase === "locked");
        await update(ctx, g, { phase: "revealed" });
        break;
      case "next":
        check(closed && !round.selfPaced && g.position + 1 < round.count);
        await update(ctx, g, {
          ...fresh,
          phase: "ready",
          position: g.position + 1,
        });
        break;
      case "end":
        await ctx.db.patch(sid, { ended: true });
        await update(ctx, g, { ...fresh, phase: "ended" });
    }
    await log(ctx, me, command, sid);
  },
});
async function current(
  ctx: QueryCtx,
  g: Game,
  round: Doc<"sessions">,
  owner: Id<"users_profile">,
) {
  const progress = round.selfPaced
    ? await ctx.db
        .query("progress")
        .withIndex("player", (q) =>
          q.eq("session_id", round._id).eq("owner", owner),
        )
        .unique()
    : null;
  const position = progress?.position ?? g.position;
  return { progress, q: await at(ctx, round._id, position) };
}
async function answer(
  ctx: QueryCtx,
  qid: Id<"questions">,
  owner: Id<"users_profile">,
) {
  return ctx.db
    .query("submissions")
    .withIndex("answer", (q) => q.eq("question_id", qid).eq("owner", owner))
    .unique();
}
async function key(ctx: QueryCtx, qid: Id<"questions">) {
  const k = await ctx.db
    .query("answer_keys")
    .withIndex("question", (q) => q.eq("question_id", qid))
    .unique();
  check(k);
  return k.accepted;
}
export const submit = mutation({
  args: { question_id: question, answer: v.string() },
  returns: v.object({ accepted: v.boolean(), duplicate: v.boolean() }),
  handler: async (ctx, a) => {
    const { me, id, flags } = await access(ctx, ["participant", "audience"]);
    check(
      me.role === "participant"
        ? flags.participant_submissions_enabled
        : flags.audience_play_along_enabled,
    );
    const prior = await answer(ctx, a.question_id, me._id);
    if (prior) {
      check(prior.answer === a.answer, "Already submitted");
      return { accepted: true, duplicate: true };
    }
    const g = await state(ctx, id),
      now = Date.now();
    check(
      g.session_id &&
        g.phase === "live" &&
        g.start !== undefined &&
        now >= g.start &&
        (!g.timer_end_timestamp || now < g.timer_end_timestamp),
      "Closed",
    );
    const round = await ctx.db.get(g.session_id);
    check(round);
    const { progress, q } = await current(ctx, g, round, me._id);
    check(q && q._id === a.question_id, "Wrong question");
    const value = norm(a.answer);
    check(
      value &&
        a.answer.length <= 500 &&
        (!q.options.length || q.options.map(norm).includes(value)),
      "Invalid answer",
    );
    const points = (await key(ctx, q._id)).includes(value) ? q.points : 0;
    const elapsed = g.elapsed + now - g.start;
    await ctx.db.insert("submissions", {
      owner: me._id,
      question_id: q._id,
      answer: a.answer,
      points,
      elapsed,
    });
    if (points)
      await ctx.db.patch(me._id, {
        score: me.score + points,
        elapsed: me.elapsed + elapsed,
      });
    if (round.selfPaced) {
      const position = q.position + 1;
      if (progress) await ctx.db.patch(progress._id, { position });
      else
        await ctx.db.insert("progress", {
          owner: me._id,
          session_id: round._id,
          position,
        });
    }
    return { accepted: true, duplicate: false };
  },
});
export const live = query({
  args: {},
  handler: async (ctx) => {
    const { me, id, flags, comp } = await access(ctx),
      g = await state(ctx, id);
    const round = g.session_id ? await ctx.db.get(g.session_id) : null;
    const visible =
      round &&
      g.phase !== "ready" &&
      g.phase !== "ended" &&
      (me.role !== "audience" || flags.audience_play_along_enabled);
    const q = visible ? (await current(ctx, g, round, me._id)).q : null;
    const own = q ? await answer(ctx, q._id, me._id) : null;
    return {
      competition: comp,
      role: me.role,
      owner: me._id,
      flags,
      state: g,
      round,
      question: q,
      submitted: own?.answer ?? null,
      accepted: q && g.phase === "revealed" ? await key(ctx, q._id) : null,
    };
  },
});
export const rounds = query({
  args: {},
  handler: async (ctx) => {
    const { id } = await access(ctx, hosts);
    return ctx.db
      .query("sessions")
      .withIndex("competition", (q) => q.eq("competition_id", id))
      .take(200);
  },
});
export const tracker = query({
  args: {},
  handler: async (ctx) => {
    const { id } = await access(ctx, hosts),
      g = await state(ctx, id);
    const players = await ctx.db
      .query("users_profile")
      .withIndex("login", (q) =>
        q.eq("competition_id", id).eq("role", "participant"),
      )
      .take(100);
    const round = g.session_id ? await ctx.db.get(g.session_id) : null;
    return Promise.all(
      players.map(async (p) => {
        const q = round ? (await current(ctx, g, round, p._id)).q : null;
        return {
          owner: p._id,
          name: p.full_name,
          disabled: p.disabled,
          answered: round?.selfPaced
            ? (q?.position ?? round.count)
            : q && (await answer(ctx, q._id, p._id))
              ? 1
              : 0,
        };
      }),
    );
  },
});

// New pacing applies before the first question only. A live change would
// invalidate individual question positions and deadlines.
export const pacing = mutation({
  args: { session_id: session, selfPaced: v.boolean(), duration: v.number() },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { me, id } = await access(ctx, hosts);
    const round = await ctx.db.get(a.session_id),
      g = await state(ctx, id);
    check(round && round.competition_id === id && !round.ended);
    check(
      g.session_id !== round._id || (g.phase === "ready" && g.position === 0),
      "Already started",
    );
    check(
      Number.isInteger(a.duration) && a.duration >= 0 && a.duration <= 3600,
    );
    await ctx.db.patch(round._id, {
      selfPaced: a.selfPaced,
      duration: a.duration,
    });
    await log(ctx, me, "pacing", JSON.stringify(a));
  },
});
export const review = query({
  args: { session_id: session },
  handler: async (ctx, a) => {
    const { id, me } = await access(ctx),
      g = await state(ctx, id);
    const round = await ctx.db.get(a.session_id);
    check(round && round.competition_id === id);
    check(
      round.ended || (g.session_id === round._id && g.phase === "revealed"),
    );
    const questions = await ctx.db
      .query("questions")
      .withIndex("order", (q) => q.eq("session_id", a.session_id))
      .take(round.ended || round.selfPaced ? round.count : g.position + 1);
    return Promise.all(
      questions.map(async (q) => {
        const mine = await answer(ctx, q._id, me._id);
        return {
          question: q,
          accepted: await key(ctx, q._id),
          answer: mine?.answer ?? null,
          points: mine?.points ?? 0,
        };
      }),
    );
  },
});

// A mutation without writes always executes on the server. A reactive query
// could instead reuse a cached timestamp.
export const clock = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    await access(ctx);
    return Date.now();
  },
});
