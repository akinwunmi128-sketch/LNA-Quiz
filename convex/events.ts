import { allocateJoinCode } from "./joinCode";
import { v } from "convex/values";
import { limits } from "./limits";
import {
  mutation,
  query,
  internalMutation,
  type MutationCtx,
} from "./_generated/server";
import { access, check, log, player } from "./access";
import { controls, profile, bio } from "./schema";
const hosts = ["admin", "quizmaster"];
export const configure = mutation({
  args: { flags: v.object(controls) },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { me, flags } = await access(ctx, ["admin"]);
    await ctx.db.patch(flags._id, a.flags);
    await log(ctx, me, "controls", JSON.stringify(a.flags));
  },
});
export const moderate = mutation({
  args: {
    target: profile,
    reason: v.string(),
    delta: v.optional(v.number()),
    disqualify: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { me, id } = await access(ctx, hosts),
      p = await player(ctx, id, a.target);
    check(
      a.reason.trim() &&
        a.reason.length <= 500 &&
        (a.delta !== undefined) !== (a.disqualify !== undefined),
      "Choose one operation and give a reason",
    );
    if (a.delta !== undefined) {
      check(Number.isSafeInteger(a.delta) && Math.abs(a.delta) <= 100000);
      await ctx.db.patch(p._id, { score: p.score + a.delta });
      await ctx.db.insert("score_adjustments", {
        actor: me._id,
        owner: p._id,
        reason: a.reason,
        delta: a.delta,
      });
    } else {
      await ctx.db.patch(p._id, { disabled: a.disqualify! });
      if (a.disqualify) {
        const g = await ctx.db
          .query("game_state")
          .withIndex("competition", (q) => q.eq("competition_id", id))
          .unique();
        if (g)
          await ctx.db.patch(g._id, {
            podium: g.podium.includes(p._id) ? [] : g.podium,
            intro: g.intro === p._id ? undefined : g.intro,
          });
      }
    }
    await log(ctx, me, "moderation", JSON.stringify(a));
  },
});
export const ranking = query({
  args: { audience: v.boolean() },
  handler: async (ctx, a) => {
    const { id, me } = await access(ctx);
    const g = await ctx.db
      .query("game_state")
      .withIndex("competition", (q) => q.eq("competition_id", id))
      .unique();
    // Do not expose grading through score changes while others can still answer.
    if (
      !hosts.includes(me.role) &&
      (g?.phase === "live" || g?.phase === "paused")
    )
      return [];
    const rows = await ctx.db
      .query("users_profile")
      .withIndex("ranking", (q) =>
        q
          .eq("competition_id", id)
          .eq("role", a.audience ? "audience" : "participant")
          .eq("disabled", false),
      )
      .order("desc")
      .take(1000);
    return rows
      .sort(
        (x, y) =>
          y.score - x.score ||
          x.elapsed - y.elapsed ||
          x._creationTime - y._creationTime,
      )
      .map((p) => ({
        owner: p._id,
        name: p.full_name,
        score: p.score,
        elapsed: p.elapsed,
      }));
  },
});
export const vote = mutation({
  args: {
    kind: v.union(v.literal("support"), v.literal("prediction")),
    target: profile,
  },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { me, id, flags: f } = await access(ctx, ["audience"]);
    check(
      a.kind === "support"
        ? f.audience_voting_enabled
        : f.audience_prediction_enabled && !f.audience_prediction_locked,
    );
    check(!(await player(ctx, id, a.target)).disabled);
    const prior = await ctx.db
      .query("audience_interactions")
      .withIndex("vote", (q) => q.eq("owner", me._id).eq("kind", a.kind))
      .unique();
    if (prior) await ctx.db.patch(prior._id, { target: a.target });
    else
      await ctx.db.insert("audience_interactions", {
        competition_id: id,
        owner: me._id,
        ...a,
      });
  },
});
export const report = mutation({
  args: { target: profile, detail: v.string() },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { id, flags, me } = await access(ctx, ["audience"]);
    check(flags.malpractice_reporting_enabled && a.detail.length <= 500);
    await player(ctx, id, a.target);
    const prior = await ctx.db
      .query("malpractice_reports")
      .withIndex("reporter", (q) => q.eq("owner", me._id))
      .order("desc")
      .first();
    check(
      !prior || Date.now() - prior._creationTime >= 30000,
      "Wait before reporting again",
    );
    await ctx.db.insert("malpractice_reports", {
      owner: me._id,
      competition_id: id,
      ...a,
    });
  },
});
export const heartbeat = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const { me, id, comp } = await access(ctx);
    // Give existing events a stable code on the next staff visit.
    if (!comp.joinCode && hosts.includes(me.role)) {
      await ctx.db.patch(id, { joinCode: await allocateJoinCode(ctx) });
    }
    const row = await ctx.db
      .query("presence")
      .withIndex("owner", (q) => q.eq("owner", me._id))
      .unique();
    const last = Date.now();
    if (!row)
      await ctx.db.insert("presence", {
        competition_id: id,
        owner: me._id,
        last,
      });
    else if (row.last + 10000 <= last) await ctx.db.patch(row._id, { last });
    return last;
  },
});
export const telemetry = query({
  args: {},
  handler: async (ctx) => {
    const { id } = await access(ctx, ["admin"]);
    const votes = await ctx.db
      .query("audience_interactions")
      .withIndex("competition", (q) => q.eq("competition_id", id))
      .take(2000);
    const reports = await ctx.db
      .query("malpractice_reports")
      .withIndex("competition", (q) => q.eq("competition_id", id))
      .order("desc")
      .take(100);
    const audit = await ctx.db
      .query("audit_logs")
      .withIndex("competition", (q) => q.eq("competition_id", id))
      .order("desc")
      .take(100);
    const active = await ctx.db
      .query("presence")
      .withIndex("active", (q) =>
        q.eq("competition_id", id).gte("last", Date.now() - 45000),
      )
      .take(1000);
    return { votes, reports, audit, active };
  },
});
async function profileEditor(
  ctx: MutationCtx,
  target: import("./_generated/dataModel").Id<"users_profile">,
) {
  const { id, me, flags } = await access(ctx, [
    "admin",
    "quizmaster",
    "participant",
  ]);
  check(
    me.role !== "participant" ||
      (me._id === target && flags.participant_profile_edit_enabled),
  );
  await player(ctx, id, target);
  const row = await ctx.db
    .query("participant_bios")
    .withIndex("owner", (q) => q.eq("owner", target))
    .unique();
  check(row);
  return { row, me };
}
export const saveBio = mutation({
  args: { target: profile, data: v.object(bio) },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { row, me } = await profileEditor(ctx, a.target);
    check(Object.values(a.data).every((x) => !x || x.length <= 1000));
    await ctx.db.patch(row._id, a.data);
    await log(ctx, me, "profile", a.target);
  },
});
export const authorizePhoto = internalMutation({
  args: { target: profile },
  returns: v.null(),
  handler: async (ctx, { target }) => {
    const { me } = await profileEditor(ctx, target);
    await limits.limit(ctx, "photo", { key: me._id, throws: true });
  },
});
// Only the server-side encoder may provide a storage ID.
export const attachPhoto = internalMutation({
  args: { target: profile, image: v.id("_storage"), data: v.object(bio) },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { row, me } = await profileEditor(ctx, a.target);
    check(Object.values(a.data).every((x) => !x || x.length <= 1000));
    await ctx.db.patch(row._id, { ...a.data, image: a.image });
    if (row.image && row.image !== a.image) await ctx.storage.delete(row.image);
    await log(ctx, me, "profile photo", a.target);
  },
});
export const stage = mutation({
  args: {
    intro: v.optional(profile),
    fields: v.optional(v.array(v.string())),
    podium: v.optional(v.array(profile)),
    animation: v.optional(v.string()),
    theme: v.optional(
      v.union(
        v.literal("standard"),
        v.literal("easter"),
        v.literal("christmas"),
      ),
    ),
  },
  returns: v.null(),
  handler: async (ctx, a) => {
    const { id, me, flags } = await access(ctx, hosts);
    check(flags.stage_site_enabled);
    const g = await ctx.db
      .query("game_state")
      .withIndex("competition", (q) => q.eq("competition_id", id))
      .unique();
    check(g);
    if (a.theme) await ctx.db.patch(id, { theme: a.theme });
    if (a.animation !== undefined)
      check(me.role === "admin" && a.animation.length <= 60);
    if (a.podium)
      check(a.podium.length <= 3 && new Set(a.podium).size === a.podium.length);
    for (const target of [...(a.podium ?? []), ...(a.intro ? [a.intro] : [])])
      check(!(await player(ctx, id, target)).disabled);
    const fields = a.fields ?? [];
    check(
      fields.every((k) =>
        [
          "branch_church",
          "school",
          "occupation_skills",
          "future_ambition",
          "spiritual_ambition",
          "fact_about_me",
          "life_philosophy",
          "christian_experiences",
          "image",
        ].includes(k),
      ),
    );
    await ctx.db.patch(g._id, {
      fields,
      intro: a.intro,
      podium: a.podium ?? g.podium,
      animation: a.animation,
    });
    await log(ctx, me, "stage", JSON.stringify(a));
  },
});
export const biography = query({
  args: { target: profile },
  handler: async (ctx, a) => {
    const { id, me, flags } = await access(ctx),
      p = await player(ctx, id, a.target);
    const g = await ctx.db
      .query("game_state")
      .withIndex("competition", (q) => q.eq("competition_id", id))
      .unique();
    const full = me.role === "admin" || me._id === p._id;
    check(
      full || (flags.stage_site_enabled && g?.intro === p._id && !p.disabled),
    );
    const row = await ctx.db
      .query("participant_bios")
      .withIndex("owner", (q) => q.eq("owner", p._id))
      .unique();
    check(row);
    const visible = Object.fromEntries(
      Object.entries(row).filter(([k]) => full || g?.fields.includes(k)),
    );
    return {
      name: p.full_name,
      ...visible,
      image:
        visible.image && row.image ? await ctx.storage.getUrl(row.image) : null,
    };
  },
});
export const competitors = query({
  args: {},
  returns: v.array(v.object({ owner: profile, name: v.string() })),
  handler: async (ctx) => {
    const { id } = await access(ctx);
    const players = await ctx.db
      .query("users_profile")
      .withIndex("login", (q) =>
        q.eq("competition_id", id).eq("role", "participant"),
      )
      .take(100);
    return players
      .filter((p) => !p.disabled)
      .map((p) => ({ owner: p._id, name: p.full_name }));
  },
});
