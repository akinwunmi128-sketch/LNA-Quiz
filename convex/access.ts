import { getAuthUserId, getAuthSessionId } from "@convex-dev/auth/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export function check(value: unknown, message = "Forbidden"): asserts value {
  if (!value) throw Error(message);
}
export async function settings(ctx: QueryCtx, id: Id<"competitions">) {
  const flags = await ctx.db
    .query("system_controls")
    .withIndex("competition", (q) => q.eq("competition_id", id))
    .unique();
  check(flags);
  return flags;
}
export async function access(ctx: QueryCtx, roles?: string[]) {
  const user = await getAuthUserId(ctx),
    sid = await getAuthSessionId(ctx);
  check(user && sid);
  const token = await ctx.db.get(sid);
  check(token && token.userId === user && token.expirationTime > Date.now());
  const link = await ctx.db
    .query("bindings")
    .withIndex("user", (q) => q.eq("user", user))
    .unique();
  check(link);
  const me = await ctx.db.get(link.owner);
  check(me && !me.disabled && (!roles || roles.includes(me.role)));
  const id = me.competition_id,
    comp = await ctx.db.get(id),
    flags = await settings(ctx, id);
  check(comp);
  if (me.role === "participant")
    check(flags.participant_site_enabled && link.day === comp.day);
  if (me.role === "quizmaster") check(flags.quizmaster_site_enabled);
  if (me.role === "audience") check(flags.audience_site_enabled);
  return { me, id, comp, flags };
}
export async function log(
  ctx: MutationCtx,
  me: Doc<"users_profile">,
  event: string,
  detail = "",
) {
  await ctx.db.insert("audit_logs", {
    competition_id: me.competition_id,
    actor: me._id,
    event,
    detail,
  });
}
export async function player(
  ctx: QueryCtx,
  id: Id<"competitions">,
  target: Id<"users_profile">,
) {
  const p = await ctx.db.get(target);
  check(p && p.competition_id === id && p.role === "participant");
  return p;
}
