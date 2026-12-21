/// <reference types="vite/client" />
import rateLimiter from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { expect, it, vi, afterEach } from "vitest";
import schema from "../convex/schema";
import { api, internal } from "../convex/_generated/api";
const modules = import.meta.glob("../convex/**/*.ts");
const game = api.game;
afterEach(() => vi.useRealTimers());
async function setup(selfPaced = false) {
  vi.useFakeTimers();
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  async function identity() {
    const { user, sid } = await t.run(async (ctx) => {
      const user = await ctx.db.insert("users", {});
      const sid = await ctx.db.insert("authSessions", {
        userId: user,
        expirationTime: Date.now() + 600000,
      });
      return { user, sid };
    });
    return {
      credential: { user, key: crypto.randomUUID() },
      client: t.withIdentity({ subject: user + "|" + sid }),
    };
  }
  const { client: host, credential } = await identity();
  const competition_id = await t.mutation(internal.accounts.initialize, {
    email: "test@example.invalid",
    title: "test",
    credential,
  });
  const { client, credential: first } = await identity();
  await host.mutation(internal.accounts.register, {
    role: "participant",
    name: "P",
    first,
    second: (await identity()).credential,
    rotate: false,
  });
  const item = {
    type: "fill_in_blank" as const,
    prompt: "test",
    options: [],
    points: 2,
    accepted: ["Yes"],
  };
  const session_id = await host.mutation(game.create, {
    title: "round",
    rules: "",
    summary: "",
    duration: 60,
    selfPaced,
    questions: [item, item],
  });
  await host.mutation(game.control, {
    version: 0,
    command: "open",
    session_id,
  });
  await host.mutation(game.control, { version: 1, command: "start" });
  const live = () => client.query(game.live);
  const submit = async () =>
    client.mutation(game.submit, {
      question_id: (await live()).question!._id,
      answer: " YES ",
    });
  return { host, client, live, submit, t, competition_id };
}
it("rejects at the deadline even before the scheduled lock runs", async () => {
  const { live, submit } = await setup();
  vi.setSystemTime((await live()).state.timer_end_timestamp!);
  await expect(submit()).rejects.toThrow("Closed");
});
it("uses the remaining time and ignores old lock jobs and stale commands", async () => {
  const { host, live, submit, t, competition_id } = await setup();
  const end = (await live()).state.timer_end_timestamp!;
  vi.setSystemTime(end - 5000);
  await host.mutation(game.control, { version: 2, command: "pause" });
  vi.setSystemTime(end + 5000);
  await host.mutation(game.control, { version: 3, command: "resume" });
  await t.mutation(internal.game.expire, { id: competition_id, version: 2 });
  await expect(
    host.mutation(game.control, { version: 3, command: "lock" }),
  ).rejects.toThrow("Stale");
  expect((await live()).state.timer_end_timestamp).toBe(end + 10000);
  await submit();
});
it("advances only the submitting player in a shared 60-second window", async () => {
  const { host, live, submit } = await setup(true);
  const initial = await live();
  await submit();
  expect((await live()).question?.position).toBe(1);
  expect((await host.query(game.live)).question?.position).toBe(0);
  expect((await live()).state.timer_end_timestamp).toEqual(
    initial.state.timer_end_timestamp,
  );
  await submit();
  expect((await live()).question).toBeNull();
});
it("rejects cross-competition control and unauthenticated reads", async () => {
  const { client, t, host } = await setup();
  await expect(t.query(game.live)).rejects.toThrow();
  await expect(
    client.mutation(game.control, { version: 2, command: "end" }),
  ).rejects.toThrow();
  const foreign = await t.run(async (ctx) => {
    const competition_id = await ctx.db.insert("competitions", {
      title: "other",
      day: false,
    });
    return ctx.db.insert("sessions", {
      competition_id,
      title: "other",
      duration: 20,
      summary: "",
      rules: "",
      count: 1,
      ended: false,
      selfPaced: false,
    });
  });
  await host.mutation(game.control, { version: 2, command: "end" });
  await expect(
    host.mutation(game.control, {
      version: 3,
      command: "open",
      session_id: foreign,
    }),
  ).rejects.toThrow();
});

import { roundFromPreview, rosterCsv } from "../src/lib/backend/quiz";
it("converts imported letters to option text and escapes roster cells", () => {
  const config = {
    title: "round",
    rules: "",
    summary: "",
    duration: 30,
    selfPaced: false,
  };
  const round = roundFromPreview(config, [
    {
      rowId: "one",
      isValid: true,
      errors: [],
      warnings: [],
      type: "multiple_choice",
      answerType: "options",
      options: [
        { key: "A", text: "First" },
        { key: "B", text: "Second" },
      ],
      correctAnswer: "B",
      acceptedAliases: [],
      timeLimitSec: 10,
      points: 2,
      prompt: "Select",
    },
  ]);
  expect(round.questions[0].accepted).toEqual(["Second"]);
  expect(rosterCsv([{ name: "=1", password: "pass" }])).toContain("'=1");
});

it("keeps grading private until reveal and denies review of future questions", async () => {
  const { host, client, live, submit } = await setup();
  const session_id = (await live()).round!._id;
  await submit();
  expect(await client.query(api.events.ranking, { audience: false })).toEqual(
    [],
  );
  await expect(client.query(game.review, { session_id })).rejects.toThrow();
  await host.mutation(game.control, { version: 2, command: "reveal" });
  const reviewed = await client.query(game.review, { session_id });
  expect(reviewed).toHaveLength(1);
  expect(reviewed[0].points).toBe(2);
});
it("obeys global controls and excludes disqualified competitors", async () => {
  const { host, live, submit } = await setup();
  const { flags, owner } = await live();
  const { _id, _creationTime, competition_id, ...rest } = flags;
  expect([_id, _creationTime, competition_id].every(Boolean)).toBe(true);
  await host.mutation(api.events.configure, {
    flags: { ...rest, participant_submissions_enabled: false },
  });
  await expect(submit()).rejects.toThrow();
  await host.mutation(api.events.moderate, {
    target: owner,
    reason: "test",
    disqualify: true,
  });
  await expect(live()).rejects.toThrow();
  expect(await host.query(api.events.competitors)).toHaveLength(0);
});

it("limits repeated audience enrollment per event and name, then refills", async () => {
  const { t, competition_id } = await setup();
  const enter = (name: string) =>
    t.mutation(internal.accounts.admission, { competition_id, name });
  for (let i = 0; i < 8; i++) expect(await enter("Guest")).toBe(true);
  expect(await enter("  GUEST ")).toBe(false);
  expect(await enter("Another viewer")).toBe(true);
  vi.advanceTimersByTime(16000);
  expect(await enter("Guest")).toBe(true);
});
it("rejects storage IDs from profile edits and malformed photo data", async () => {
  const { client, live, t } = await setup();
  const { owner: target } = await live();
  const image = await t.run((ctx) =>
    ctx.storage.store(new Blob(["fake"], { type: "image/jpeg" })),
  );
  const args = { target, data: {}, image };
  await expect(client.mutation(api.events.saveBio, args)).rejects.toThrow();
  await expect(
    client.action(api.photos.save, {
      target,
      data: {},
      pixels: new ArrayBuffer(2),
      width: 10,
      height: 10,
    }),
  ).rejects.toThrow("Invalid image dimensions");
});

import { signSession, verifySession } from "../src/lib/auth/sessionToken";
it("requires a private signing secret for legacy sessions", async () => {
  const claims = {
    role: "admin" as const,
    userId: "staff",
    fullName: "Operator",
  };
  try {
    vi.stubEnv("SESSION_SIGNING_SECRET", undefined);
    await expect(signSession(claims)).rejects.toThrow("signing secret");
    vi.stubEnv("SESSION_SIGNING_SECRET", crypto.randomUUID());
    const token = await signSession(claims);
    expect(await verifySession(token)).toMatchObject(claims);
    vi.stubEnv("SESSION_SIGNING_SECRET", undefined);
    expect(await verifySession(token)).toBeNull();
  } finally {
    vi.unstubAllEnvs();
  }
});
