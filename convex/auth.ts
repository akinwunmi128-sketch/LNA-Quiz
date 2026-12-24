import {
  convexAuth,
  createAccount,
  retrieveAccount,
} from "@convex-dev/auth/server";
import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { Scrypt } from "lucia";
import { internal } from "./_generated/api";
import { norm } from "./access";
import type { Id } from "./_generated/dataModel";

const provider = "quiz";
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  session: { totalDurationMs: 12 * 3600000 },
  signIn: { maxFailedAttempsPerHour: 10 },
  providers: [
    ConvexCredentials({
      id: provider,
      crypto: {
        hashSecret: (secret) => new Scrypt().hash(secret),
        verifySecret: (secret, hash) => new Scrypt().verify(hash, secret),
      },
      authorize: async (
        params,
        ctx,
      ): Promise<{ userId: Id<"users"> } | null> => {
        const { competition_id, role, name, password } = params;
        if (
          typeof competition_id !== "string" ||
          typeof name !== "string" ||
          !name.trim() ||
          name.length > 100
        )
          return null;
        const id: Id<"competitions"> | null = await ctx.runQuery(
          internal.accounts.resolveEvent, { value: competition_id.trim() },
        );
        if (!id) return null;
        if (role === "audience") {
          if (
            !(await ctx.runMutation(internal.accounts.admission, {
              name,
              competition_id: id,
            }))
          )
            return null;
          const key = crypto.randomUUID();
          const { user } = await createAccount(ctx, {
            provider,
            account: { id: key },
            profile: { isAnonymous: true },
          });
          await ctx.runMutation(internal.accounts.join, {
            competition_id: id,
            user: user._id,
            name: name.trim(),
            key,
          });
          return { userId: user._id };
        }
        if (
          (role !== "participant" &&
            role !== "admin" &&
            role !== "quizmaster") ||
          typeof password !== "string" ||
          !password.trim() ||
          password.length > 256
        )
          return null;
        const login = await ctx.runQuery(internal.accounts.lookup, {
          competition_id: id,
          role,
          name,
        });
        if (!login) return null;
        const result = await retrieveAccount(ctx, {
          provider,
          account: {
            id: login.key,
            secret:
              role === "participant" && !login.day ? norm(password) : password,
          },
        });
        return result ? { userId: result.user._id } : null;
      },
    }),
  ],
});
