"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useAction, useConvexConnectionState } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "../../../convex/_generated/api";
import { ConvexClientProvider } from "@/components/providers/ConvexClientProvider";
import { isConvexConfigured } from "@/lib/demo/mode";
import "@/components/live/live.css";

export default function CreateEvent() {
  return (
    <main className="portal">
      <div className="mx-auto max-w-xl">
        <Link
          href="/"
          className="text-xs font-bold uppercase tracking-widest text-indigo-800"
        >
          AFC · LNA Quiz
        </Link>
        {isConvexConfigured() ? (
          <ConvexClientProvider scope="setup">
            <Setup />
          </ConvexClientProvider>
        ) : (
          <section>
            <h1>Event setup unavailable</h1>
            <p>Open the live site to create an event.</p>
          </section>
        )}
      </div>
    </main>
  );
}

function Setup() {
  const create = useAction(api.accounts.createEvent);
  const { isWebSocketConnected } = useConvexConnectionState();
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !isWebSocketConnected) return;
    const form = new FormData(e.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "");
    setError("");
    setBusy(true);
    try {
      setId(
        await create({
          title: field("title"),
          organizerKey: field("organizerKey").trim(),
          email: field("email"),
          password: field("password"),
          quizmaster: field("quizmaster"),
          quizPassword: field("quizPassword"),
        }),
      );
    } catch (err) {
      setError(
        err instanceof ConvexError && typeof err.data === "string"
          ? err.data
          : "Could not confirm event creation. Check with the organizer before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (id)
    return (
      <section aria-live="polite">
        <h1>Event created</h1>
        <p>Save your Event ID. Both sign-in pages will fill it in for you.</p>
        <div className="my-5 rounded-xl bg-indigo-50 p-4 text-indigo-900">
          <strong>Event ID</strong>
          <code className="block select-all break-all">{id}</code>
        </div>
        <h2>Sign in to continue</h2>
        <p>
          Admins use their email. Quizmasters use their full name. Each role has
          its own password.
        </p>
        <div className="row mt-5">
          <a className="button" href={`/admin?comp=${id}`}>
            Sign in as Admin
          </a>
          <a className="button subtle" href={`/quizmaster?comp=${id}`}>
            Sign in as Quizmaster
          </a>
        </div>
      </section>
    );
  return (
    <section>
      <h1>Create an event</h1>
      <p>
        Set up both staff accounts. You’ll get one Event ID to share with your
        quizmaster.
      </p>
      <form method="post" onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>
            Event name
            <input name="title" required maxLength={120} />
          </label>
          <label>
            Organizer key
            <input
              type="password"
              name="organizerKey"
              autoComplete="off"
              required
            />
          </label>
          <p className="text-sm text-slate-600">
            Ask the platform owner for the key. Choose two different passwords
            of at least 14 characters each.
          </p>
          <label>
            Admin email
            <input type="email" name="email" required maxLength={100} />
          </label>
          <label>
            Admin password
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={14}
              maxLength={256}
              required
            />
          </label>
          <label>
            Quizmaster full name
            <input name="quizmaster" required maxLength={100} />
          </label>
          <label>
            Quizmaster password
            <input
              name="quizPassword"
              type="password"
              autoComplete="new-password"
              minLength={14}
              maxLength={256}
              required
            />
          </label>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <button className="w-full" disabled={!isWebSocketConnected || busy}>
            {busy
              ? "Creating event…"
              : isWebSocketConnected
                ? "Create event"
                : "Connecting…"}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
