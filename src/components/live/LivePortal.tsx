"use client";
import { Component, useEffect, useState, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import {
  useAction,
  useConvexAuth,
  useConvexConnectionState,
  useMutation,
  useQuery,
} from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "../../../convex/_generated/dataModel";
import { Host } from "./Host";
import { ConvexClientProvider } from "../providers/ConvexClientProvider";
import "./live.css";

export type Data = FunctionReturnType<typeof api.game.live>;
export type Player = Id<"users_profile">;
export type Run = (
  fn: () => Promise<unknown>,
  message?: string,
) => Promise<void>;
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <section>
        <p>
          Access interrupted. Retry after the host reopens the site, or sign out
          to switch credentials.
        </p>
        <button onClick={() => this.setState({ failed: false })}>
          Retry connection
        </button>
      </section>
    ) : (
      this.props.children
    );
  }
}
export function LivePortal({ path }: { path: string }) {
  const params = useSearchParams(),
    parts = path.split("/");
  const role =
    parts[1] === "login"
      ? params.get("role") || "participant"
      : parts[1] === "participants"
        ? "participant"
        : parts[1];
  const comp =
    params.get("comp") ||
    params.get("competitionId") ||
    (role === "stage"
      ? parts[2]
      : ["live", "play", "leaderboard"].includes(parts[2])
        ? parts[3]
        : undefined) ||
    process.env.NEXT_PUBLIC_COMPETITION_ID;
  // A projector opened by the operator can reuse that role's session.
  // Convex still authorizes every operation using the authenticated identity.
  const scope =
    role === "stage"
      ? params.get("operator") === "admin"
        ? "admin"
        : "quizmaster"
      : role;
  return (
    <ConvexClientProvider scope={scope}>
      <PortalSession key={comp} role={role} comp={comp} />
    </ConvexClientProvider>
  );
}
function PortalSession({ role, comp }: { role: string; comp?: string }) {
  const [selected, setSelected] = useState<string>();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn, signOut } = useAuthActions();
  const { isWebSocketConnected: online } = useConvexConnectionState();
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run: Run = async (fn, msg = "") => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      await fn();
      setNotice(msg);
    } catch (e) {
      const detail = e instanceof Error ? e.message : "";
      setNotice(
        !isAuthenticated
          ? "Sign-in failed. Check your event ID, name and credentials."
          : detail.match(/(?:Error: )([^\n]+)/)?.[1]?.slice(0, 120) ||
              "Action failed. Check the current round and try again.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };
  const stage = role === "stage";
  return (
    <main className="portal">
      <header>
        <div>
          <small>AFC · LNA Quiz</small>
          <h1 className="capitalize">{role}</h1>
        </div>
        <div className="row">
          <span className="tag">{online ? "Connected" : "Connecting…"}</span>
          {isAuthenticated && (
            <button className="subtle" onClick={() => run(() => signOut())}>
              Sign out
            </button>
          )}
        </div>
      </header>
      {!online && (
        <p className="notice">
          Waiting for the live connection. Answers require server confirmation.
        </p>
      )}
      {notice && (
        <p role="status" className="notice" onClick={() => setNotice("")}>
          {notice}
        </p>
      )}
      {isLoading ? (
        <p>Checking session…</p>
      ) : !isAuthenticated ? (
        <section className="mx-auto max-w-md">
          <h2>{role === "audience" ? "Join the audience" : "Sign in"}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void run(async () => {
                setSelected(String(f.get("comp")).trim());
                const result = await signIn("quiz", {
                  role: stage ? String(f.get("staff")) : role,
                  competition_id: String(f.get("comp")).trim(),
                  name: String(f.get("name")).trim(),
                  password: String(f.get("password") || ""),
                });
                if (!result.signingIn) throw Error("Invalid credentials");
              });
            }}
          >
            <label>
              Event ID
              <input name="comp" required defaultValue={comp} />
            </label>
            {stage && (
              <label>
                Stage operator
                <select name="staff">
                  <option value="quizmaster">Quizmaster</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
            )}
            <label>
              {role === "admin"
                ? "Email"
                : stage
                  ? "Full name or admin email"
                  : "Full name"}
              <input
                autoComplete="username"
                name="name"
                required
                maxLength={100}
              />
            </label>
            {role !== "audience" && (
              <label>
                Password
                <input
                  name="password"
                  required
                  type="password"
                  autoComplete="current-password"
                />
              </label>
            )}
            <button disabled={busy || !online}>
              {busy ? "Connecting…" : role === "audience" ? "Join" : "Sign in"}
            </button>
          </form>
          {role === "admin" && (
            <p>
              <a
                className="font-bold text-indigo-800 underline"
                href="/create-event"
              >
                Create an event
              </a>
            </p>
          )}
        </section>
      ) : (
        <Guard>
          <fieldset disabled={busy || !online} className="min-w-0">
            <Session
              role={role}
              comp={selected || comp}
              run={run}
              online={online}
            />
          </fieldset>
        </Guard>
      )}
    </main>
  );
}

function Session({
  role,
  comp,
  run,
  online,
}: {
  role: string;
  comp?: string;
  run: Run;
  online: boolean;
}) {
  const data = useQuery(api.game.live),
    beat = useMutation(api.events.heartbeat);
  useEffect(() => {
    if (!online) return;
    const ping = () => void beat({}).catch(() => {});
    ping();
    const t = setInterval(ping, 15000);
    return () => clearInterval(t);
  }, [online, beat]);
  useEffect(() => {
    document.documentElement.dataset.theme =
      data?.competition.theme || "standard";
    return () => {
      document.documentElement.dataset.theme = "standard";
    };
  }, [data?.competition.theme]);
  if (!data) return <p>Joining the event…</p>;
  const host = data.role === "admin" || data.role === "quizmaster",
    stage = role === "stage";
  if (
    (comp && data.competition._id !== comp) ||
    (stage ? !host : role !== data.role)
  )
    return (
      <section>Another role or event is signed in. Sign out to switch.</section>
    );
  if (stage && !data.flags.stage_site_enabled)
    return <section>Stage display disabled.</section>;
  const { competition, state, round, question: q } = data;
  return (
    <>
      <section>
        <div className="row">
          <span className="tag">{state.phase}</span>
          <strong>{competition.title}</strong>
          <Clock data={data} online={online} />
        </div>
        <h2>{round?.title || "Waiting for the host"}</h2>
        {round && (
          <details>
            <summary>Round rules</summary>
            {round.summary}
            <p>{round.rules}</p>
            {round.selfPaced ? "Self-paced" : "Host-paced"}
          </details>
        )}
        {q ? (
          <>
            <small>
              Question {q.position + 1} of {round?.count}
            </small>
            <h1>{q.prompt}</h1>
            {host ? (
              <div className="options">
                {q.options.map((x) => (
                  <strong key={x}>{x}</strong>
                ))}
              </div>
            ) : (
              <Answer key={q._id} data={data} run={run} />
            )}
            {data.accepted && (
              <p>Accepted answer · {data.accepted.join(" / ")}</p>
            )}
          </>
        ) : (
          <p>
            {state.phase === "ended"
              ? "Round complete"
              : round?.selfPaced && state.phase === "live"
                ? "All questions answered"
                : "Waiting for the next question"}
          </p>
        )}
      </section>
      {data.flags.stage_site_enabled && <Showcase data={data} />}
      {host && !stage && <Host data={data} run={run} />}
      {data.role === "participant" &&
        data.flags.participant_profile_edit_enabled && (
          <Profile data={data} run={run} />
        )}
      {data.role === "audience" && <Audience data={data} run={run} />}
      <Board audience={data.role === "audience"} />
      {host && !stage && <Board audience />}
      {round && ["ended", "revealed"].includes(state.phase) && (
        <Review id={round._id} />
      )}
    </>
  );
}
function Clock({ data, online }: { data: Data; online: boolean }) {
  const sync = useMutation(api.game.clock),
    [offset, setOffset] = useState<number>(),
    [now, setNow] = useState(() => performance.now());
  const { timer_end_timestamp: end, phase, remaining } = data.state;
  useEffect(() => {
    if (!online) return;
    let active = true;
    const sample = async () => {
      const t = performance.now();
      try {
        const server = await sync({});
        if (active) setOffset(server - (t + performance.now()) / 2);
      } catch {}
    };
    void sample();
    const timer = setInterval(sample, 30000);
    const resume = () => {
      if (document.visibilityState === "visible") void sample();
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [online, sync]);
  useEffect(() => {
    if (!end || phase !== "live") return;
    setNow(performance.now());
    const t = setInterval(() => setNow(performance.now()), 150);
    return () => clearInterval(t);
  }, [end, phase]);
  if (!data.flags.global_clock_enabled || !["live", "paused"].includes(phase))
    return null;
  const ms =
    phase === "paused"
      ? remaining
      : end && offset !== undefined
        ? end - now - offset
        : undefined;
  if (ms === undefined) return null;
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return (
    <span className="clock">
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:
      {String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
function Answer({ data, run }: { data: Data; run: Run }) {
  const q = data.question!,
    submit = useMutation(api.game.submit),
    [choice, setChoice] = useState("");
  if (data.submitted !== null)
    return <p>Answer confirmed · {data.submitted}</p>;
  if (
    data.state.phase !== "live" ||
    (data.role === "participant" && !data.flags.participant_submissions_enabled)
  )
    return <p>Answers closed</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          () => submit({ question_id: q._id, answer: choice }),
          "Answer confirmed",
        );
      }}
    >
      {q.options.length ? (
        <div className="options">
          {q.options.map((x, i) => (
            <button
              type="button"
              aria-pressed={choice === x}
              className={choice === x ? "" : "subtle"}
              key={x}
              onClick={() => setChoice(x)}
            >
              {String.fromCharCode(65 + i)} · {x}
            </button>
          ))}
        </div>
      ) : (
        <input
          placeholder="Your answer"
          aria-label="Your answer"
          maxLength={500}
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
        />
      )}
      <button disabled={!choice.trim()}>Submit answer</button>
    </form>
  );
}
function Board({ audience }: { audience: boolean }) {
  const rows = useQuery(api.events.ranking, { audience });
  return (
    <section>
      <h2>{audience ? "Audience" : "Competitor"} leaderboard</h2>
      <ol>
        {rows?.map((r, i) => (
          <li key={r.owner}>
            {i + 1}. {r.name}
            <strong className="float-right">{r.score} pts</strong>
          </li>
        ))}
      </ol>
      {!rows?.length && "Standings will appear here."}
    </section>
  );
}
function Review({ id }: { id: Id<"sessions"> }) {
  const list = useQuery(api.game.review, { session_id: id });
  return (
    <details>
      <summary>Review answers</summary>
      {list?.map((r) => (
        <p key={r.question._id}>
          {r.question.prompt} · {r.accepted.join(" / ")}{" "}
          {r.answer && " · Your answer " + r.answer}
        </p>
      ))}
    </details>
  );
}
function Audience({ data, run }: { data: Data; run: Run }) {
  const players = useQuery(api.events.competitors),
    vote = useMutation(api.events.vote),
    report = useMutation(api.events.report);
  const [target, set] = useState<Player>(),
    f = data.flags;
  return (
    <section>
      <h2>Support a competitor</h2>
      <select
        aria-label="Competitor"
        value={target || ""}
        onChange={(e) => set(e.target.value as Player)}
      >
        <option value="">Choose a competitor</option>
        {players?.map((p) => (
          <option key={p.owner} value={p.owner}>
            {p.name}
          </option>
        ))}
      </select>
      {target && (
        <div className="row">
          {f.audience_voting_enabled && (
            <button
              onClick={() =>
                run(() => vote({ target, kind: "support" }), "Vote recorded")
              }
            >
              Support
            </button>
          )}
          {f.audience_prediction_enabled && !f.audience_prediction_locked && (
            <button
              onClick={() =>
                run(
                  () => vote({ target, kind: "prediction" }),
                  "Prediction recorded",
                )
              }
            >
              Predict winner
            </button>
          )}
          {f.malpractice_reporting_enabled && (
            <button
              className="subtle"
              onClick={() => {
                const detail = prompt("Describe the incident for the admin");
                if (detail)
                  void run(() => report({ target, detail }), "Report sent");
              }}
            >
              Report incident
            </button>
          )}
        </div>
      )}
    </section>
  );
}
const fields = [
  "branch_church",
  "school",
  "occupation_skills",
  "future_ambition",
  "spiritual_ambition",
  "fact_about_me",
  "life_philosophy",
  "christian_experiences",
  "phone_number",
  "email",
  "date_of_birth",
];
function Profile({ data, run }: { data: Data; run: Run }) {
  const target = data.owner,
    profile = useQuery(api.events.biography, { target }),
    save = useMutation(api.events.saveBio),
    upload = useAction(api.photos.save);
  if (!profile) return null;
  const values: Record<string, unknown> = profile;
  return (
    <details>
      <summary>My profile</summary>
      {profile.image && (
        <div
          role="img"
          aria-label="Profile photo"
          className="size-32 rounded-full bg-cover bg-center"
          style={{ backgroundImage: 'url("' + profile.image + '")' }}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          void run(async () => {
            const file = form.get("photo") as File;
            const data = Object.fromEntries(
              fields.map((k) => [k, String(form.get(k) || "")]),
            );
            if (!file.size) return save({ target, data });
            if (
              file.size > 5 * 1024 * 1024 ||
              !["image/jpeg", "image/png", "image/webp"].includes(file.type)
            )
              throw Error("Select a JPG, PNG or WebP under 5 MB");
            const bitmap = await createImageBitmap(file);
            try {
              const scale = Math.min(
                1,
                448 / Math.max(bitmap.width, bitmap.height),
              );
              const canvas = document.createElement("canvas");
              const width = (canvas.width = Math.max(
                1,
                Math.round(bitmap.width * scale),
              ));
              const height = (canvas.height = Math.max(
                1,
                Math.round(bitmap.height * scale),
              ));
              const ctx = canvas.getContext("2d");
              if (!ctx) throw Error("Photo processing unavailable");
              ctx.fillStyle = "white";
              ctx.fillRect(0, 0, width, height);
              ctx.drawImage(bitmap, 0, 0, width, height);
              const pixels = ctx.getImageData(0, 0, width, height).data.buffer;
              await upload({ target, data, width, height, pixels });
            } finally {
              bitmap.close();
            }
          }, "Profile saved");
        }}
      >
        {fields.map((k) => (
          <label key={k} className="capitalize">
            {k.replaceAll("_", " ")}
            <input
              name={k}
              defaultValue={String(values[k] || "")}
              maxLength={1000}
            />
          </label>
        ))}
        <label>
          Photo
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        <button>Save profile</button>
      </form>
    </details>
  );
}
function Showcase({ data }: { data: Data }) {
  const { intro, animation, podium, fields } = data.state;
  const people = useQuery(api.events.competitors, podium.length ? {} : "skip");
  const profile = useQuery(
    api.events.biography,
    intro ? { target: intro } : "skip",
  );
  const values: Record<string, unknown> = profile || {};
  if (!intro && !animation && !podium.length) return null;
  return (
    <section key={intro || animation} className="intro">
      {animation && <h1>{animation}</h1>}
      {profile && (
        <>
          <h1>{profile.name}</h1>
          {fields.map((key) =>
            key === "image" && profile.image ? (
              <div
                className="h-56 bg-contain bg-center bg-no-repeat"
                key={key}
                style={{ backgroundImage: 'url("' + profile.image + '")' }}
              />
            ) : values[key] ? (
              <p key={key}>
                <strong>{key.replaceAll("_", " ")}</strong> ·{" "}
                {String(values[key])}
              </p>
            ) : null,
          )}
        </>
      )}
      {podium.map((id, i) => (
        <h2 key={id}>
          {i + 1}. {people?.find((p) => p.owner === id)?.name}
        </h2>
      ))}
    </section>
  );
}
