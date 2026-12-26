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
  return { host, client, live, submit, t, competition_id, identity };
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

import { readFileSync } from "node:fs";
import { parseQuestionsFromText } from "../src/lib/import/parseQuestions";

it.each([
  "POINTS: many",
  "POINTS: 1.5",
  "TIME: ten",
  "TIME: 2.5",
  "A: Blue",
  "ANSWER: A",
  "Q: Second prompt",
  "TYPE: unknown",
])("rejects bad bank field %s", (field) => {
  const rows = parseQuestionsFromText(
    "Q: Select a colour\nA: Red\nB: Green\nANS: B\n" + field,
  );
  expect(rows[0].isValid).toBe(false);
});

it("plays both imported rehearsal rounds for six competitors with a separate viewer", async () => {
  const { host, t, competition_id, identity } = await setup();
  await host.mutation(game.control, { version: 2, command: "end" });
  const players = [];
  const names = readFileSync("rehearsal/roster.csv", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(",")[0]);
  expect(new Set(names).size).toBe(6);
  const initial = (await host.query(game.tracker))[0];
  await host.mutation(api.events.moderate, {
    target: initial.owner,
    disqualify: true,
    reason: "Exclude setup fixture",
  });
  for (const name of names) {
    const { client, credential } = await identity();
    await host.mutation(internal.accounts.register, {
      role: "participant",
      name,
      first: credential,
      second: (await identity()).credential,
      rotate: false,
    });
    players.push(client);
  }
  const viewer = await identity();
  await t.mutation(internal.accounts.join, {
    competition_id,
    name: "Viewer",
    ...viewer.credential,
  });
  for (const selfPaced of [false, true]) {
    const title = selfPaced ? "sixty-seconds" : "host-led";
    const rows = parseQuestionsFromText(
      readFileSync("rehearsal/" + title + ".txt", "utf8"),
    );
    const bank = roundFromPreview(
      {
        title,
        summary: "",
        rules: "",
        duration: selfPaced ? 60 : 15,
        selfPaced,
      },
      rows,
    );
    const session_id = await host.mutation(game.create, bank);
    const control = async (
      command: "open" | "start" | "reveal" | "next" | "end",
    ) => {
      const { state } = await host.query(game.live);
      await host.mutation(game.control, {
        command,
        session_id,
        version: state.state_version,
      });
    };
    await control("open");
    const answers = selfPaced
      ? ["Noah", "Moses", "false", "12", "Cana", "Simon Peter"]
      : ["Genesis", "true", "Bethlehem of Judaea"];
    expect(rows).toHaveLength(answers.length);
    let cutoff;
    for (const [i, answer] of answers.entries()) {
      if (!i || !selfPaced) await control("start");
      const { state, question } = await players[0].query(game.live);
      expect(question?.position).toBe(i);
      if (selfPaced) {
        cutoff ??= state.start! + 60000;
        expect(state.timer_end_timestamp).toBe(cutoff);
      } else
        expect(state.timer_end_timestamp).toBe(
          state.start! + [15000, 10000, 20000][i],
        );
      vi.advanceTimersByTime(500);
      for (const player of [...players, viewer.client]) {
        await player.mutation(game.submit, {
          question_id: question!._id,
          answer,
        });
      }
      if (!selfPaced) {
        await control("reveal");
        if (i < answers.length - 1) await control("next");
      }
    }
    await control("end");
    for (const audience of [false, true]) {
      const board = await host.query(api.events.ranking, { audience });
      expect(board).toHaveLength(audience ? 1 : 6);
      expect(board.map((p) => p.score)).toEqual(
        Array(board.length).fill(selfPaced ? 10 : 4),
      );
    }
  }
});

it("restricts event setup and provisions separate staff logins", async () => {
  const t = convexTest(schema, modules);
  const args = {
    organizerKey: crypto.randomUUID(),
    title: "Practice",
    email: "admin@example.org",
    password: crypto.randomUUID(),
    quizmaster: "Quiz Host",
    quizPassword: crypto.randomUUID(),
  };
  const create = (changes = {}) =>
    t.action(api.accounts.createEvent, { ...args, ...changes });
  try {
    vi.stubEnv("EVENT_CREATION_KEY", "");
    await expect(create()).rejects.toThrow(/creation key/);
    vi.stubEnv("EVENT_CREATION_KEY", args.organizerKey);
    await expect(create({ organizerKey: "wrong" })).rejects.toThrow(
      /creation key/,
    );
    await expect(create({ password: args.quizPassword })).rejects.toThrow(
      /different passwords/,
    );
    expect(
      await t.run((ctx) => ctx.db.query("competitions").collect()),
    ).toHaveLength(0);
    const competition_id = await create();
    const admin = await t.query(internal.accounts.lookup, {
      competition_id,
      role: "admin",
      name: args.email,
    });
    const host = await t.query(internal.accounts.lookup, {
      competition_id,
      role: "quizmaster",
      name: args.quizmaster,
    });
    expect(admin?.key).toBeTruthy();
    expect(host?.key).toBeTruthy();
    expect(admin?.key).not.toBe(host?.key);
  } finally {
    vi.unstubAllEnvs();
  }
});

it("maps the authenticated round into the original portal without leaking answers", async () => {
  const { snapshot } = await import("../src/components/live/snapshot");
  const { host, live, submit, competition_id } = await setup();
  vi.stubGlobal("window", { location: { origin: "https://example.org" } });
  try {
    const read = async () => snapshot({ data: await live(), stage: false });
    const current = await read();
    expect(current.audienceUrl).toBe("https://example.org/audience?comp=" + competition_id);
    expect(current.gameState?.acceptingSubmissions).toBe(true);
    expect(current.activeQuestion?.answerType).toBe("text_input");
    expect(current.activeQuestion?.correctAnswer).toBe("");
    await submit();
    expect((await read()).gameState?.acceptingSubmissions).toBe(false);
    await host.mutation(game.control, { version: 2, command: "reveal" });
    expect((await read()).activeQuestion?.correctAnswer).toBe("yes");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("imports numbered Markdown without requiring TYPE metadata", () => {
  const rows = parseQuestionsFromText([
    "# Christmas Bible Quiz", "", "## 1. Where was Jesus born?", "",
    "- A) Nazareth", "- B) Bethlehem", "", "**Answer:** B. Bethlehem",
    "### Question 2", "Who visited the shepherds?", "**Answer:** An angel",
    "3. Mary was the mother of Jesus.", "Answer: True"
  ].join("\n"));
  expect(rows.map(r=>[r.prompt,r.type,r.correctAnswer,r.isValid])).toEqual([
    ["Where was Jesus born?","multiple_choice","B",true],
    ["Who visited the shepherds?","fill_in_blank","An angel",true],
    ["Mary was the mother of Jesus.","true_false","true",true]
  ]);
});
it("keeps wrapped PDF lines and rejects conflicting answer keys",()=>{
  const rows=parseQuestionsFromText("1) Where was\nJesus born?\nA. Nazareth\nB. Bethlehem\nAnswer: Bethlehem\n2) Which town?\nA. Nazareth\nB. Bethlehem\nAnswer: A) Bethlehem");
  expect(rows[0]).toMatchObject({prompt:"Where was Jesus born?",correctAnswer:"B",isValid:true});
  expect(rows[1].isValid).toBe(false);
});

it("matches a separate answer key by round and number, preserving alternatives", () => {
  const rows = parseQuestionsFromText([
    "# Quiz", "Instructions here", "## Round 1: First", "1. Which place?", "2. Who?",
    "## Round 2: Last", "1. Choose", "- A) Red", "- B) Blue",
    "## Answer Key 🎁", "### Round 2", "1. B. Blue",
    "### Round 1", "2. Andrew | Andy (John 1:40)", '1. "Home"'
  ].join("\n"));
  expect(rows.map(r=>[r.round,r.correctAnswer,r.isValid])).toEqual([
    ["1","Home",true],["1","Andrew",true],["2","B",true]
  ]);
  expect(rows[1].acceptedAliases).toEqual(["Andy"]);
});
it.each(["1. First","1. First\n1. Again\n2. Last","1. First\n2. Last\n3. Extra"])("rejects incomplete or ambiguous answer keys %s", key=>{
  expect(()=>parseQuestionsFromText("1. One?\n2. Two?\nAnswers:\n"+key)).toThrow();
});
it("preserves fractions and allows alternate text answers in inline questions",()=>{
  const rows=parseQuestionsFromText("Q: Fraction?\nANS: 1/2\n\nQ: Relationship?\nAnswer: They were cousins/relatives (Luke 1:36)");
  expect(rows[0].correctAnswer).toBe("1/2");
  expect(rows[1].acceptedAliases).toContain("relatives");
});

it("resolves a stable six-digit code to the same event as its QR ID", async () => {
  const { t, competition_id, live, host } = await setup();
  const code = (await live()).competition.joinCode!;
  expect(code).toMatch(/^[1-9][0-9]{5}$/);
  for (const value of [code, competition_id]) {
    expect(await t.query(internal.accounts.resolveEvent, { value })).toBe(competition_id);
  }
  for (const value of ["000000", "12345", "abcdef"]) {
    expect(await t.query(internal.accounts.resolveEvent, { value })).toBeNull();
  }
  await host.mutation(api.events.heartbeat);
  expect((await live()).competition.joinCode).toBe(code);
});

it("assigns existing events a code on staff visit without changing their ID", async () => {
  const { t, competition_id, host, client, live } = await setup();
  await t.run(ctx => ctx.db.patch(competition_id, { joinCode: undefined }));
  await client.mutation(api.events.heartbeat);
  expect((await live()).competition.joinCode).toBeUndefined();
  await host.mutation(api.events.heartbeat);
  const event = (await live()).competition;
  expect(event.joinCode).toMatch(/^\d{6}$/);
  expect(event._id).toBe(competition_id);
});

it("shows individual feedback only after reveal on player and audience devices", async () => {
  const { playerResult } = await import("../src/components/participant/result");
  const { live, host, submit, t, competition_id, identity } = await setup();
  const viewer = await identity();
  await t.mutation(internal.accounts.join, {
    competition_id, name: "Viewer", ...viewer.credential,
  });
  const audience = () => viewer.client.query(game.live);
  const id = (await live()).question!._id;
  expect(playerResult(await live(), id)).toBeNull();
  await submit();
  await viewer.client.mutation(game.submit, { question_id: id, answer: "No" });
  for (const read of [live, audience]) {
    expect(playerResult(await read(), id)?.kind).toBe("waiting");
  }
  await host.mutation(game.control, { version: 2, command: "lock" });
  expect(playerResult(await live(), id)?.kind).toBe("waiting");
  await host.mutation(game.control, { version: 3, command: "reveal" });
  expect(playerResult(await live(), id)).toMatchObject({kind: "correct", points: 2});
  expect(playerResult(await audience(), id)).toMatchObject({kind: "wrong", points: 0, detail: "Correct answer: yes"});
  expect(playerResult(await live(), "another-question")).toBeNull();
  await host.mutation(game.control, { version: 4, command: "next" });
  expect(playerResult(await live(), id)).toBeNull();
  await host.mutation(game.control, { version: 5, command: "start" });
  await host.mutation(game.control, { version: 6, command: "reveal" });
  for (const read of [live, audience]) {
    const data = await read();
    expect(playerResult(data, data.question!._id)).toMatchObject({kind: "missed", points: 0});
  }
});

it("issues one private day roster without replacing rehearsal or staff logins", async () => {
  const {host, client, t, competition_id, identity} = await setup();
  vi.useRealTimers();
  const lookup = (name: string, role: "participant" | "admin" = "participant") =>
    t.query(internal.accounts.lookup, {competition_id, name, role});
  const admin = await lookup("test@example.invalid","admin");
  const rehearsal = await lookup("P");
  const stale = await host.query(api.accounts.dayVersions);
  await host.mutation(internal.accounts.register, {
    role: "participant", name: "Team B", rotate: false,
    first: (await identity()).credential, second: (await identity()).credential,
  });
  await expect(host.action(api.accounts.generateAllDayPasswords, {versions: stale,day:false})).rejects.toThrow();
  const versions = await host.query(api.accounts.dayVersions);
  const args = {versions, day:false};
  await expect(client.query(api.accounts.dayVersions)).rejects.toThrow();
  await expect(client.action(api.accounts.generateAllDayPasswords,args)).rejects.toThrow();
  const batch = await host.action(api.accounts.generateAllDayPasswords,args);
  expect(batch.map(r=>r.name)).toEqual(["P","Team B"]);
  expect(new Set(batch.map(r=>r.password)).size).toBe(2);
  expect(await host.query(api.accounts.dayVersions)).toEqual(batch.map(r=>r.binding));
  await expect(host.action(api.accounts.generateAllDayPasswords,args)).rejects.toThrow();
  expect(await lookup("P")).toEqual(rehearsal);
  expect(await lookup("test@example.invalid","admin")).toEqual(admin);
  await host.mutation(api.accounts.cutover);
  for (const r of batch) {
    const link = await t.run(ctx=>ctx.db.get(r.binding));
    expect(await lookup(r.name)).toEqual({key:link!.key, day:true});
  }
}, 20000);
