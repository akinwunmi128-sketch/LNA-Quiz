"use client";
import { Component, useEffect, useState, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import {
  useConvexAuth,
  useConvexConnectionState,
  useMutation,
  useQuery,
} from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "../../../convex/_generated/dataModel";
import { AuthContext } from "./context";
import { LoginInner } from "./LoginInner";
import { BoundPage } from "./BoundPage";
import { useGameStore } from "@/stores/useGameStore";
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
export function LivePortal({
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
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
      <PortalSession
        key={comp}
        role={role}
        comp={comp}
        scope={scope}
        path={path}
      >
        {children}
      </PortalSession>
    </ConvexClientProvider>
  );
}
function PortalSession({
  role,
  comp,
  scope,
  path,
  children,
}: {
  role: string;
  comp?: string;
  scope: string;
  path: string;
  children: ReactNode;
}) {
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
          ? "Sign-in failed. Check your six-digit code or event ID, name and credentials."
          : detail.match(/(?:Error: )([^\n]+)/)?.[1]?.slice(0, 120) ||
              "Action failed. Check the current round and try again.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };
  useEffect(() => {
    useGameStore.setState({
      connectionStatus: online ? "live" : "reconnecting",
    });
  }, [online, isAuthenticated]);
  const login = (name: string, password: string, id: string) =>
    void run(async () => {
      if (!online || !id.trim()) throw Error("Check connection and event ID");
      setSelected(id.trim());
      const result = await signIn("quiz", {
        role: scope,
        competition_id: id.trim(),
        name: name.trim(),
        password,
      });
      if (!result.signingIn) throw Error("Invalid credentials");
    });
  const nativeEntry = ["/audience", "/participant", "/participants"].includes(
    path,
  );
  return (
    <AuthContext.Provider value={{ login, online, busy, eventId: comp || "" }}>
      {(!online || notice) && (
        <button
          role="status"
          className="fixed top-2 left-1/2 z-[200] -translate-x-1/2 rounded-lg bg-amber-100 p-3 text-slate-900 shadow"
          onClick={() => setNotice("")}
        >
          {notice || "Connecting…"}
        </button>
      )}
      {isLoading ? (
        <p>Checking session…</p>
      ) : !isAuthenticated ? (
        nativeEntry ? (
          children
        ) : (
          <LoginInner portal={scope} />
        )
      ) : (
        <>
          <Guard>
            <Session
              role={role}
              comp={selected || comp}
              online={online}
              run={run}
            >
              {path === "/login" ? <Redirect role={role} /> : children}
            </Session>
          </Guard>
          <button
            className="block mx-auto my-4 text-sm font-semibold underline"
            onClick={() => run(() => signOut())}
          >
            Sign out
          </button>
        </>
      )}
    </AuthContext.Provider>
  );
}
function Redirect({ role }: { role: string }) {
  useEffect(() => {
    window.location.replace("/" + encodeURIComponent(role));
  }, [role]);
  return null;
}
function Session({
  children,
  role,
  comp,
  run,
  online,
}: {
  children: ReactNode;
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
    (comp && data.competition._id !== comp && data.competition.joinCode !== comp) ||
    (stage ? !host : role !== data.role)
  )
    return (
      <section>Another role or event is signed in. Sign out to switch.</section>
    );
  if (stage && !data.flags.stage_site_enabled)
    return <section>Stage display disabled.</section>;
  return (
    <BoundPage data={data} stage={stage} online={online} run={run}>
      {children}
    </BoundPage>
  );
}
export function Board({ audience }: { audience: boolean }) {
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
export function Review({ id, staff }: { id: Id<"sessions">; staff: boolean }) {
  const list = useQuery(api.game.review, { session_id: id });
  return (
    <details open={staff}>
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
export function Audience({ data, run }: { data: Data; run: Run }) {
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
