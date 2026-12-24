"use client";
import { useAccess } from "./context";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { demoLogin, isDemoMode } from "@/lib/demo/localSyncAdapter";
import { DEMO_COMPETITION_ID } from "@/lib/demo/mode";

type Role = "admin" | "quizmaster" | "participant" | "audience";

export function LoginInner({ portal }: { portal?: string }) {
  const access = useAccess();
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") || "/";
  const initialRole = ((portal || sp.get("role")) as Role) || "participant";
  const [role, setRole] = useState<Role>(initialRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<"pastor_rehearsal" | "quiz_day_generated">(
    "pastor_rehearsal",
  );
  const [competitionId, setCompetitionId] = useState(
    access?.eventId ?? (sp.get("comp") || DEMO_COMPETITION_ID),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = useMemo(
    () =>
      ({
        admin: "Admin Login",
        quizmaster: "Quizmaster Login",
        participant: "Participant Login",
        audience: "Audience Entry",
      })[role],
    [role],
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // Frontend Demo Mode: no auth provider, no backend.
      if (isDemoMode()) {
        const displayName =
          role === "admin"
            ? email.trim() || "Admin"
            : role === "quizmaster"
              ? fullName.trim() || "Quiz Master"
              : fullName.trim() || "Guest";
        const session = demoLogin(
          role,
          displayName,
          competitionId || DEMO_COMPETITION_ID,
        );
        if (role === "participant")
          localStorage.setItem(
            "afc_participant_session",
            JSON.stringify(session),
          );
        if (role === "audience")
          localStorage.setItem("afc_audience_session", JSON.stringify(session));
        const destination =
          role === "admin"
            ? "/admin"
            : role === "quizmaster"
              ? "/quizmaster"
              : role === "participant"
                ? next.startsWith("/participant")
                  ? next
                  : "/participant"
                : `/audience?comp=${encodeURIComponent(competitionId || DEMO_COMPETITION_ID)}`;
        router.push(destination);
        return;
      }

      access?.login(
        role === "admin" ? email : fullName,
        password,
        competitionId,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900/70 ring-1 ring-white/10 p-6 md:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-300">
          AFC LNA Quiz
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-white">
          {title}
        </h1>
        <div className="mt-6 flex flex-wrap gap-2">
          {(["admin", "quizmaster", "participant", "audience"] as Role[]).map(
            (r) => (
              <button
                key={r}
                onClick={() =>
                  access
                    ? router.push(
                        "/" + r + "?comp=" + encodeURIComponent(competitionId),
                      )
                    : setRole(r)
                }
                className={
                  "rounded-lg px-3 py-2 text-sm ring-1 ring-white/10 " +
                  (role === r
                    ? "bg-amber-400 text-slate-950 font-semibold"
                    : "bg-white/5 text-slate-200")
                }
              >
                {r}
              </button>
            ),
          )}
        </div>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {(role === "quizmaster" ||
            role === "participant" ||
            role === "audience") && (
            <label className="block">
              <span className="text-sm text-slate-300">Full name</span>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-2 w-full rounded-xl text-white bg-slate-950/60 px-4 py-3 ring-1 ring-white/10"
                required
              />
            </label>
          )}
          {role === "admin" && (
            <label className="block">
              <span className="text-sm text-slate-300">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 w-full rounded-xl text-white bg-slate-950/60 px-4 py-3 ring-1 ring-white/10"
                required
              />
            </label>
          )}
          {(role === "admin" ||
            role === "quizmaster" ||
            role === "participant") && (
            <label className="block">
              <span className="text-sm text-slate-300">
                {role === "participant" && phase === "pastor_rehearsal"
                  ? "Branch Pastor's Name (rehearsal password)"
                  : "Password"}
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full rounded-xl text-white bg-slate-950/60 px-4 py-3 ring-1 ring-white/10"
                required
              />
            </label>
          )}
          {role === "participant" && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPhase("pastor_rehearsal")}
                className={
                  "rounded-lg px-3 py-2 text-sm " +
                  (phase === "pastor_rehearsal"
                    ? "bg-amber-400 text-slate-950"
                    : "bg-white/5 text-slate-200 ring-1 ring-white/10")
                }
              >
                Rehearsal
              </button>
              <button
                type="button"
                onClick={() => setPhase("quiz_day_generated")}
                className={
                  "rounded-lg px-3 py-2 text-sm " +
                  (phase === "quiz_day_generated"
                    ? "bg-amber-400 text-slate-950"
                    : "bg-white/5 text-slate-200 ring-1 ring-white/10")
                }
              >
                Quiz Day
              </button>
            </div>
          )}
          {(access || role === "participant" || role === "audience") && (
            <label className="block">
              <span className="text-sm text-slate-300">6-digit session code or Event ID</span>
              <input
                value={competitionId}
                onChange={(e) => setCompetitionId(e.target.value)}
                className="mt-2 w-full rounded-xl text-white bg-slate-950/60 px-4 py-3 ring-1 ring-white/10"
                required
              />
            </label>
          )}
          {error && <p className="text-sm text-rose-300">{error}</p>}
          <button
            disabled={
              loading || access?.busy || (access && !access.online) || false
            }
            className="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-slate-950 disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : role === "audience"
                ? "Join audience"
                : "Sign in"}
          </button>
        </form>
        {access && role === "admin" && (
          <a
            href="/create-event"
            className="mt-4 inline-block font-semibold text-amber-300 underline"
          >
            Create an event
          </a>
        )}
        <p className="mt-4 text-xs text-slate-400">
          Audience entry is frictionless and rate-limited. Participant rehearsal
          uses Branch Pastor&apos;s Name; quiz day uses an Admin-generated code.
        </p>
      </div>
    </main>
  );
}
