import { allocateJoinCode } from "./joinCode";
import { limits } from "./limits";
import { createAccount } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  type ActionCtx,
} from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { competition, controls, staff } from "./schema";
import { access, check, log, norm, settings } from "./access";
import type { Id } from "./_generated/dataModel";

export const resolveEvent = internalQuery({
  args: { value: v.string() },
  returns: v.union(competition, v.null()),
  handler: async (ctx, { value }) => {
    if (!/^\d{6}$/.test(value)) return ctx.db.normalizeId("competitions", value);
    const event = await ctx.db.query("competitions")
      .withIndex("by_join_code", q => q.eq("joinCode", value)).unique();
    return event?._id ?? null;
  },
});

const login = { competition_id: competition, role: staff, name: v.string() };
export const lookup = internalQuery({
  args: login,
  handler: async (ctx, a) => {
    const p = await ctx.db
      .query("users_profile")
      .withIndex("login", (q) =>
        q
          .eq("competition_id", a.competition_id)
          .eq("role", a.role)
          .eq("login", norm(a.name)),
      )
      .unique();
    if (!p || p.disabled) return null;
    const day =
      a.role === "participant" && !!(await ctx.db.get(a.competition_id))?.day;
    const link = await ctx.db
      .query("bindings")
      .withIndex("owner", (q) => q.eq("owner", p._id).eq("day", day))
      .unique();
    return link ? { key: link.key, day } : null;
  },
});
const cred = { key: v.string(), user: v.id("users") };
export const join = internalMutation({
  args: { competition_id: competition, name: v.string(), ...cred },
  handler: async (ctx, a) => {
    check((await settings(ctx, a.competition_id)).audience_site_enabled);
    const owner = await ctx.db.insert("users_profile", {
      competition_id: a.competition_id,
      role: "audience",
      full_name: a.name,
      login: a.key,
      disabled: false,
      score: 0,
      elapsed: 0,
    });
    await ctx.db.insert("bindings", {
      owner,
      user: a.user,
      key: a.key,
      day: false,
    });
  },
});
async function account(ctx: ActionCtx, secret: string) {
  check(secret.trim() && secret.length <= 256, "Invalid password");
  const key = crypto.randomUUID();
  const { user } = await createAccount(ctx, {
    provider: "quiz",
    account: { id: key, secret },
    profile: {},
  });
  return { key, user: user._id };
}
export const bootstrap = internalAction({
  args: { title: v.string(), email: v.string(), password: v.string() },
  returns: competition,
  handler: async (ctx, a): Promise<Id<"competitions">> => {
    check(
      a.email.includes("@") && a.password.length >= 14 && a.title.trim(),
      "Invalid setup",
    );
    return ctx.runMutation(internal.accounts.initialize, {
      title: a.title,
      email: a.email,
      credential: await account(ctx, a.password),
    });
  },
});
export const createEvent = action({
  args: {
    organizerKey: v.string(),
    title: v.string(),
    email: v.string(),
    password: v.string(),
    quizmaster: v.string(),
    quizPassword: v.string(),
  },
  returns: competition,
  handler: async (ctx, a): Promise<Id<"competitions">> => {
    const key = process.env.EVENT_CREATION_KEY;
    if (!key || key.length < 32 || a.organizerKey !== key)
      throw new ConvexError(
        "Ask the organizer to check the event creation key.",
      );
    const title = a.title.trim(),
      email = a.email.trim(),
      name = a.quizmaster.trim();
    if (
      !title ||
      title.length > 120 ||
      !name ||
      name.length > 100 ||
      email.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    )
      throw new ConvexError(
        "Check the event name, admin email and quizmaster name.",
      );
    if (
      a.password === a.quizPassword ||
      [a.password, a.quizPassword].some(
        (p) => p.trim().length < 14 || p.length > 256,
      )
    )
      throw new ConvexError(
        "Use different passwords with at least 14 characters each.",
      );
    return ctx.runMutation(internal.accounts.initialize, {
      title,
      email,
      credential: await account(ctx, a.password),
      quizmaster: { name, credential: await account(ctx, a.quizPassword) },
    });
  },
});
export const initialize = internalMutation({
  args: {
    title: v.string(),
    email: v.string(),
    credential: v.object(cred),
    quizmaster: v.optional(
      v.object({ name: v.string(), credential: v.object(cred) }),
    ),
  },
  handler: async (ctx, a) => {
    const competition_id = await ctx.db.insert("competitions", {
      joinCode: await allocateJoinCode(ctx),
      title: a.title,
      day: false,
    });
    const owner = await ctx.db.insert("users_profile", {
      competition_id,
      role: "admin",
      login: norm(a.email),
      full_name: a.email,
      disabled: false,
      score: 0,
      elapsed: 0,
    });
    await ctx.db.insert("bindings", { owner, ...a.credential, day: false });
    if (a.quizmaster) {
      const owner = await ctx.db.insert("users_profile", {
        competition_id,
        role: "quizmaster",
        login: norm(a.quizmaster.name),
        full_name: a.quizmaster.name,
        disabled: false,
        score: 0,
        elapsed: 0,
      });
      await ctx.db.insert("bindings", {
        owner,
        ...a.quizmaster.credential,
        day: false,
      });
    }
    await ctx.db.insert("system_controls", {
      competition_id,
      ...(Object.fromEntries(
        Object.keys(controls).map((k) => [
          k,
          k !== "audience_prediction_locked",
        ]),
      ) as Record<keyof typeof controls, boolean>),
    });
    await ctx.db.insert("game_state", {
      competition_id,
      phase: "ready",
      position: 0,
      state_version: 0,
      elapsed: 0,
      fields: [],
      podium: [],
    });
    return competition_id;
  },
});
export const admin = internalQuery({
  args: {},
  handler: async (ctx) => (await access(ctx, ["admin"])).id,
});
const member = {
  name: v.string(),
  role: v.union(v.literal("participant"), v.literal("quizmaster")),
};
export const provision = action({
  args: {
    ...member,
    pastor: v.optional(v.string()),
    rotate: v.optional(v.boolean()),
  },
  returns: v.object({ owner: v.id("users_profile"), password: v.string() }),
  handler: async (
    ctx,
    a,
  ): Promise<{ owner: Id<"users_profile">; password: string }> => {
    await ctx.runQuery(internal.accounts.admin, {});
    check(a.name.trim() && a.name.length <= 100, "Invalid name");
    const password = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    const first = await account(
      ctx,
      a.role === "participant" ? norm(a.pastor ?? "") : password,
    );
    const second =
      a.role === "participant" ? await account(ctx, password) : undefined;
    const owner = await ctx.runMutation(internal.accounts.register, {
      name: a.name,
      role: a.role,
      first,
      second,
      rotate: !!a.rotate,
    });
    return { owner, password };
  },
});
export const register = internalMutation({
  args: {
    ...member,
    rotate: v.boolean(),
    first: v.object(cred),
    second: v.optional(v.object(cred)),
  },
  handler: async (ctx, a) => {
    const { id, me } = await access(ctx, ["admin"]);
    const login = norm(a.name);
    const old = await ctx.db
      .query("users_profile")
      .withIndex("login", (q) =>
        q.eq("competition_id", id).eq("role", a.role).eq("login", login),
      )
      .unique();
    check(!!old === a.rotate, "Check name and rotation setting");
    const owner = old
      ? old._id
      : await ctx.db.insert("users_profile", {
          competition_id: id,
          full_name: a.name.trim(),
          role: a.role,
          login,
          score: 0,
          elapsed: 0,
          disabled: false,
        });
    if (old)
      for (const link of await ctx.db
        .query("bindings")
        .withIndex("owner", (q) => q.eq("owner", owner))
        .collect())
        await ctx.db.delete(link._id);
    if (!old && a.second) await ctx.db.insert("participant_bios", { owner });
    await ctx.db.insert("bindings", { owner, ...a.first, day: false });
    if (a.second)
      await ctx.db.insert("bindings", { owner, ...a.second, day: true });
    await log(ctx, me, old ? "rotate" : "create", owner);
    return owner;
  },
});
export const cutover = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { id, me } = await access(ctx, ["admin"]);
    await ctx.db.patch(id, { day: true });
    await log(ctx, me, "quiz day");
  },
});

// Reject closed and unknown events before allocating any anonymous accounts.
export const admission = internalMutation({
  args: { competition_id: competition, name: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { competition_id: id, name }) => {
    const flags = await settings(ctx, id);
    if (!flags.audience_site_enabled) return false;
    const key = id + ":" + norm(name);
    if (!(await limits.limit(ctx, "name", { key })).ok) return false;
    return (await limits.limit(ctx, "entry", { key: id })).ok;
  },
});
