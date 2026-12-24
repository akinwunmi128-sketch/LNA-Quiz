import type { MutationCtx } from "./_generated/server";

// Indexed reads and the write run in one transaction, including on retries.
export async function allocateJoinCode(ctx: MutationCtx) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = String(100000 + Math.floor(Math.random() * 900000));
    const existing = await ctx.db.query("competitions")
      .withIndex("by_join_code", q => q.eq("joinCode", code)).first();
    if (!existing) return code;
  }
  throw Error("Unable to allocate a join code");
}
