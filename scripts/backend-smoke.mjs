import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const url = process.env.NEXT_PUBLIC_CONVEX_URL;
assert.equal(url, "http://127.0.0.1:3210");
assert.match(
  readFileSync(".env.local", "utf8"),
  /^CONVEX_DEPLOYMENT=anonymous:/m,
);
assert(!process.env.CONVEX_DEPLOY_KEY);
const email = "demo@example.invalid",
  password = crypto.randomUUID();
const competition_id = JSON.parse(
  execFileSync(
    "npx",
    [
      "convex",
      "run",
      "accounts:bootstrap",
      JSON.stringify({ title: "Local rehearsal", email, password }),
    ],
    { encoding: "utf8" },
  ),
);
async function login(role, name, password) {
  const c = new ConvexHttpClient(url, { logger: false });
  const r = await c.action(api.auth.signIn, {
    provider: "quiz",
    params: { competition_id, role, name, ...(password ? { password } : {}) },
  });
  assert(r.tokens);
  c.setAuth(r.tokens.token);
  await c.query(api.game.live);
  return c;
}
const admin = await login("admin", email, password);
console.log("Admin login OK");
const name = "Player One",
  pastor = "Rehearsal Only";
const issued = await admin.action(api.accounts.provision, {
  role: "participant",
  name,
  pastor,
});
const p = await login("participant", name, pastor);
assert.equal((await p.query(api.game.live)).role, "participant");
const host = await admin.action(api.accounts.provision, {
  role: "quizmaster",
  name: "Host",
});
const h = await login("quizmaster", "Host", host.password);
const viewer = await login("audience", "Viewer");
await assert.rejects(viewer.mutation(api.accounts.cutover));
await admin.mutation(api.accounts.cutover);
await assert.rejects(p.query(api.game.live));
await assert.rejects(login("participant", name, pastor));
const player = await login("participant", name, issued.password);
console.log("All roles and password cutover OK");
const live = () => player.query(api.game.live);
const events = api.events,
  game = api.game;
const session_id = await h.mutation(game.create, {
  title: "Test",
  summary: "",
  rules: "",
  duration: 30,
  selfPaced: false,
  questions: [
    {
      prompt: "Two plus two",
      options: ["3", "4"],
      accepted: ["4"],
      points: 5,
      type: "multiple_choice",
    },
  ],
});
async function control(command) {
  const { state } = await h.query(game.live);
  await h.mutation(game.control, {
    command,
    session_id,
    version: state.state_version,
  });
}
await control("open");
assert.equal((await live()).question, null);
const attendees = [];
if (process.argv.includes("--load"))
  for (let i = 0; i < 100; i += 10)
    attendees.push(
      ...(await Promise.all(
        Array.from({ length: 10 }, (_, j) =>
          login("audience", "Guest " + (i + j)),
        ),
      )),
    );
await control("start");
const q = (await live()).question;
assert(!("accepted" in q));
await control("pause");
const submit = (c, answer = "4") =>
  c.mutation(game.submit, { question_id: q._id, answer });
await assert.rejects(submit(player));
await control("resume");
const results = await Promise.all([
  submit(player),
  submit(player),
  submit(viewer),
]);
assert.equal(results.filter((r) => r.duplicate).length, 1);
await assert.rejects(submit(player, "3"));
if (attendees.length) {
  const times = await Promise.all(
    attendees.map(async (c) => {
      const start = performance.now();
      await submit(c);
      return performance.now() - start;
    }),
  );
  times.sort((a, b) => a - b);
  console.log(
    "Local 100 audience submissions p95 ms",
    Math.round(times[94]),
    "max",
    Math.round(times[99]),
  );
}
await control("reveal");
assert.deepEqual((await live()).accepted, ["4"]);
for (const audience of [true, false]) {
  const rows = await viewer.query(events.ranking, { audience });
  assert.equal(rows.length, audience ? 1 + attendees.length : 1);
  assert.equal(rows[0].score, 5);
}
const target = issued.owner;
await viewer.mutation(events.vote, { kind: "support", target });
await viewer.mutation(events.report, { target, detail: "review" });
await player.mutation(events.saveBio, {
  target,
  data: { email: "private@example.invalid", school: "Public" },
});
await h.mutation(events.stage, {
  intro: target,
  fields: ["school"],
  podium: [target],
});
const intro = await viewer.query(events.biography, { target });
assert(!intro.email && intro.school === "Public");
await h.mutation(events.moderate, { target, disqualify: true, reason: "test" });
await assert.rejects(live());
assert.equal(
  (await viewer.query(events.ranking, { audience: false })).length,
  0,
);
assert.equal((await viewer.query(game.live)).state.podium.length, 0);
assert.equal((await admin.query(events.telemetry)).reports.length, 1);
console.log(
  "Pause, duplicate retries, audience isolation, reveal, privacy, disqualification OK",
);
await assert.rejects(login("admin", email, "invalid password"));
await assert.rejects(viewer.query(events.telemetry));
const { flags } = await admin.query(game.live);
const { _id, _creationTime, competition_id: scope, ...config } = flags;
await admin.mutation(events.configure, {
  flags: { ...config, audience_site_enabled: false },
});
await assert.rejects(viewer.query(game.live));
await assert.rejects(login("audience", "New viewer"));
await admin.mutation(events.configure, { flags: config });
await admin.action(api.accounts.provision, {
  role: "quizmaster",
  name: "Host",
  rotate: true,
});
await assert.rejects(h.query(game.live));
assert(Number.isFinite(await admin.mutation(game.clock)));
console.log("Role restrictions, audience closure and host rotation OK");
await admin.mutation(events.moderate, {
  target,
  reason: "Timed round rehearsal",
  disqualify: false,
});
const transition = async (command, sid) => {
  const { state } = await admin.query(game.live);
  await admin.mutation(game.control, {
    version: state.state_version,
    command,
    session_id: sid,
  });
};
await transition("end", session_id);
const timed = await admin.mutation(game.create, {
  title: "Clock",
  summary: "",
  rules: "",
  duration: 60,
  selfPaced: false,
  questions: [
    {
      prompt: "Timed",
      type: "true_false",
      options: ["true", "false"],
      accepted: ["true"],
      points: 1,
      timeLimit: 1,
    },
  ],
});
await transition("open", timed);
await transition("start", timed);
const timedSnapshot = await live();
assert.equal(
  timedSnapshot.state.timer_end_timestamp - timedSnapshot.state.start,
  1000,
);
for (let i = 0; i < 30 && (await live()).state.phase === "live"; i++)
  await new Promise((r) => setTimeout(r, 100));
assert.equal((await live()).state.phase, "locked");
await assert.rejects(
  player.mutation(game.submit, {
    question_id: timedSnapshot.question._id,
    answer: "true",
  }),
);
console.log("Automatic timer lock and late answer rejection OK");
