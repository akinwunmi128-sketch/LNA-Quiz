import { DayCredentials } from "./DayCredentials";
import { buildJoinUrl } from "@/lib/qr/buildAudienceUrl";
import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../../../convex/_generated/api";
import type { Data, Player, Run } from "./LivePortal";
import {
  parseQuestionFile,
  parseQuestionsFromText,
  type ParsedQuestionDraft,
} from "@/lib/import/parseQuestions";
import { rosterCsv, roundFromPreview } from "@/lib/backend/quiz";
import type { FunctionArgs } from "convex/server";
type Props = { data: Data; run: Run };
const example =
  "TYPE: MCQ\nQ: Which number is even?\nA: 3\nB: 4\nANS: B\nPOINTS: 1";
export function Builder({ run }: { run: Run }) {
  const create = useMutation(api.game.create);
  const [rows, set] = useState<ParsedQuestionDraft[]>([]),
    [text, edit] = useState("");
  return (
    <div className="portal staff-inline">
      <h2>Create a round</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const el = e.currentTarget,
            f = new FormData(el);
          void run(async () => {
            await create(
              roundFromPreview(
                {
                  title: String(f.get("title")),
                  summary: String(f.get("summary")),
                  rules: String(f.get("rules")),
                  selfPaced: f.has("self"),
                  duration: Number(f.get("duration")),
                },
                rows,
              ),
            );
            set([]);
            edit("");
            el.reset();
          }, "Round created");
        }}
      >
        <label>
          Round title
          <input name="title" required />
        </label>
        <label>
          Summary
          <input name="summary" />
        </label>
        <label>
          Rules
          <input name="rules" />
        </label>
        <label>
          Seconds per question or self-paced round (0 for untimed)
          <input
            type="number"
            name="duration"
            min={0}
            max={3600}
            defaultValue={60}
            required
          />
        </label>
        <label>
          <input type="checkbox" name="self" /> Self-paced with a shared
          deadline
        </label>
        <label>
          Question bank · TXT, MD or PDF
          <input
            type="file"
            accept=".txt,.md,.pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                set([]);
                edit("");
                void run(async () => set(await parseQuestionFile(file)));
              }
            }}
          />
        </label>
        <label>
          Or paste questions separated by a blank line
          <textarea
            rows={6}
            placeholder={example}
            value={text}
            onChange={(e) => {
              edit(e.target.value);
              set([]);
            }}
          />
        </label>
        <button
          type="button"
          className="subtle"
          disabled={!text.trim()}
          onClick={() => set(parseQuestionsFromText(text))}
        >
          Preview questions
        </button>
        {rows.length > 0 && (
          <p role="status">
            {rows.length} questions ·{" "}
            {rows.reduce((sum, r) => sum + (r.points ?? 1), 0)} possible points
            · {rows.filter((r) => !r.isValid).length} invalid
          </p>
        )}
        {rows.length > 200 && (
          <p role="alert">
            Split this bank into rounds of 200 questions or fewer.
          </p>
        )}
        <ol>
          {rows.map((r, i) => (
            <li key={r.rowId}>
              {i + 1}. {r.prompt} ·{" "}
              {r.options.map((o) => o.key + ". " + o.text).join(" / ")} ·{" "}
              {r.isValid ? "Answer " + r.correctAnswer : r.errors.join(" ")}
              {r.isValid && (
                <p>
                  {r.points ?? 1} pt ·{" "}
                  {r.timeLimitSec == null
                    ? "Round timer"
                    : r.timeLimitSec + " s (host-led)"}
                  {r.acceptedAliases.length
                    ? " · Also accepted: " + r.acceptedAliases.join(", ")
                    : ""}
                </p>
              )}
              {r.warnings
                .filter((w) => !w.includes("missing;"))
                .map((w) => (
                  <p key={w}>{w}</p>
                ))}
            </li>
          ))}
        </ol>
        <button
          disabled={
            !rows.length || rows.length > 200 || rows.some((r) => !r.isValid)
          }
        >
          Save round
        </button>
      </form>
    </div>
  );
}
export function RoundControls({ data, run }: Props) {
  const control = useMutation(api.game.control),
    rounds = useQuery(api.game.rounds),
    tracker = useQuery(api.game.tracker);
  const { state: g, round } = data;
  const cmd = (
    command: FunctionArgs<typeof api.game.control>["command"],
    session_id?: NonNullable<typeof round>["_id"],
  ) => run(() => control({ command, session_id, version: g.state_version }));
  const live = g.phase === "live",
    paused = g.phase === "paused",
    locked = g.phase === "locked",
    ready = g.phase === "ready";
  const open = !!round && g.phase !== "ended";
  return (
    <section className="portal staff-card rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
      <h2 className="font-display">Round controls</h2>{" "}
      <div className="row">
        {!open && !rounds?.some((r) => !r.ended) && (
          <p>Create a round to begin.</p>
        )}
        {!open &&
          rounds
            ?.filter((r) => !r.ended)
            .map((r) => (
              <button key={r._id} onClick={() => cmd("open", r._id)}>
                Open {r.title}
              </button>
            ))}
        {open && (
          <>
            {ready && (
              <button onClick={() => cmd("start")}>Start question</button>
            )}
            {live && <button onClick={() => cmd("pause")}>Pause</button>}
            {paused && <button onClick={() => cmd("resume")}>Resume</button>}
            {(paused || live) && (
              <button onClick={() => cmd("lock")}>Lock answers</button>
            )}
            {(live || locked) && (
              <button onClick={() => cmd("reveal")}>Reveal answer</button>
            )}
            {(locked || g.phase === "revealed") &&
              !round.selfPaced &&
              g.position + 1 < round.count && (
                <button onClick={() => cmd("next")}>Next question</button>
              )}
            <button
              className="subtle"
              onClick={() =>
                confirm("End this round and release all answers?") && cmd("end")
              }
            >
              End round
            </button>
          </>
        )}
      </div>
      <p>
        Competitors answered ·{" "}
        {tracker?.filter((p) => !p.disabled && p.answered > 0).length} /{" "}
        {tracker?.filter((p) => !p.disabled).length}
      </p>
    </section>
  );
}
export function JoinLinks({ data, run }: Props) {
  const { competition: c, flags } = data;
  return (
    <section className="portal staff-card rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
      <h2 className="font-display">Join links and QR codes</h2>{" "}
      <p>
        {c.joinCode && <strong className="block text-xl">Session code · {c.joinCode}</strong>}
        Event ID · <code>{c._id}</code>
      </p>
      <p>
        Share the appropriate link with each group. Competitors still need their
        credentials.
      </p>
      <div className="options">
        {(["participants", "audience"] as const).map((portal) => {
          const enabled =
            portal === "participants"
              ? flags.participant_site_enabled
              : flags.audience_site_enabled;
          const link = buildJoinUrl(window.location.origin, portal, c._id);
          return (
            <div key={portal} className="min-w-0">
              <h2>{portal === "participants" ? "Competitors" : "Audience"}</h2>
              {!enabled ? (
                <p>Portal disabled</p>
              ) : (
                <>
                  {flags.qr_join_enabled && (
                    <QRCodeSVG
                      title={portal + " access"}
                      size={180}
                      marginSize={4}
                      value={link}
                    />
                  )}
                  <label>
                    Join URL
                    <input
                      readOnly
                      value={link}
                      onFocus={(e) => e.currentTarget.select()}
                    />
                  </label>
                  <div className="row">
                    <button
                      className="subtle"
                      onClick={() =>
                        run(
                          () => navigator.clipboard.writeText(link),
                          "Join link copied",
                        )
                      }
                    >
                      Copy link
                    </button>
                    <a
                      className="underline"
                      target="_blank"
                      rel="noreferrer"
                      href={link}
                    >
                      Open {portal}
                    </a>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
export function ParticipantScores({ run }: Pick<Props, "run">) {
  const tracker = useQuery(api.game.tracker);
  const moderate = useMutation(api.events.moderate);
  return (
    <section className="portal staff-card rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
      <h2 className="font-display">Participants and scores</h2>
      {tracker?.length === 0 && <p>No participants registered yet.</p>}
      <ul>
        {" "}
        {tracker?.map((p) => (
          <li key={p.owner} className="row">
            <strong>{p.name}</strong>
            {p.disabled ? "Disqualified" : p.answered + " answered"}
            <button
              className="subtle"
              onClick={() => {
                const delta = prompt("Points to add or subtract");
                if (!delta) return;
                const reason = prompt("Reason");
                if (reason)
                  void run(() =>
                    moderate({ target: p.owner, reason, delta: Number(delta) }),
                  );
              }}
            >
              Adjust score
            </button>
            <button
              onClick={() => {
                const reason = prompt("Reason");
                if (reason)
                  void run(() =>
                    moderate({
                      target: p.owner,
                      reason,
                      disqualify: !p.disabled,
                    }),
                  );
              }}
            >
              {p.disabled ? "Reinstate" : "Disqualify"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
export function StageDisplay({ data, run }: Props) {
  const stage = useMutation(api.events.stage);
  const tracker = useQuery(api.game.tracker);
  const fields = data.state.fields;
  if (!data.flags.stage_site_enabled)
    return (
      <section className="rounded-[28px] bg-white p-6 shadow-card">
        <h2 className="font-display text-xl font-extrabold">Stage display</h2>
        <p>Stage projector disabled by Admin.</p>
      </section>
    );
  return (
    <section className="portal staff-card rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
      <h2 className="font-display">Stage display</h2>
      <a
        className="underline"
        href={"/stage/" + data.competition._id + "?operator=" + data.role}
        target="_blank"
        rel="noreferrer"
      >
        Open projection
      </a>
      <div className="row">
        {tracker
          ?.filter((p) => !p.disabled)
          .map((p) => (
            <button
              key={p.owner}
              onClick={() => run(() => stage({ intro: p.owner, fields }))}
            >
              Introduce {p.name}
            </button>
          ))}
        {data.role === "admin" && (
          <button
            onClick={() =>
              run(() => stage({ animation: "🎉 Congratulations!" }))
            }
          >
            Celebrate
          </button>
        )}
        <button
          className="subtle"
          onClick={() => run(() => stage({ podium: [] }))}
        >
          Clear stage
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const podium = new FormData(e.currentTarget)
            .getAll("place")
            .filter(Boolean) as Player[];
          void run(() => stage({ podium }));
        }}
      >
        {[1, 2, 3].map((i) => (
          <select key={i} name="place" aria-label={"Place " + i}>
            <option value="">Place {i}</option>
            {tracker
              ?.filter((p) => !p.disabled)
              .map((p) => (
                <option key={p.owner} value={p.owner}>
                  {p.name}
                </option>
              ))}
          </select>
        ))}
        <button>Show podium</button>
      </form>
    </section>
  );
}
export function Admin({ data, run }: Props) {
  const provision = useAction(api.accounts.provision),
    cutover = useMutation(api.accounts.cutover);
  const [credentials, set] = useState<
      { name: string; password: string; participant: boolean; owner: Player }[]
    >([]),
    [participant, select] = useState(true);
  return (
    <div className="portal staff-inline">
      <h3 className="font-semibold">Accounts and credentials</h3>{" "}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const el = e.currentTarget,
            f = new FormData(el),
            name = String(f.get("name")).trim();
          if (
            f.has("rotate") &&
            !confirm("Replace credentials and revoke existing access?")
          )
            return;
          void run(async () => {
            const result = await provision({
              name,
              role: participant ? "participant" : "quizmaster",
              pastor: participant ? String(f.get("pastor")) : undefined,
              rotate: f.has("rotate"),
            });
            set((old) => [
              ...old.filter((r) => r.owner !== result.owner),
              {
                name,
                password: result.password,
                participant,
                owner: result.owner,
              },
            ]);
            el.reset();
            select(true);
          }, "Credential issued. Save it before leaving this page.");
        }}
      >
        <label>
          Account role
          <select
            value={participant ? "participant" : "quizmaster"}
            onChange={(e) => select(e.target.value === "participant")}
          >
            <option value="participant">Participant</option>
            <option value="quizmaster">Quizmaster</option>
          </select>
        </label>
        <label>
          Full name
          <input name="name" required maxLength={100} />
        </label>
        {participant && (
          <label>
            Branch pastor name
            <input name="pastor" required type="password" />
          </label>
        )}
        <label>
          <input type="checkbox" name="rotate" /> Replace existing credentials
        </label>
        <button>Issue credentials</button>
      </form>
      <DayCredentials day={data.competition.day} run={run} clearOld={() => set(old => old.filter(r => !r.participant))} />
      {credentials.length > 0 && (
        <>
          <p>Private credentials · Save now and distribute individually.</p>
          {credentials.map((r) => (
            <p key={r.owner}>
              {r.name} · {r.participant ? "Participant" : "Quizmaster"} ·{" "}
              <code>{r.password}</code>
            </p>
          ))}
          <div className="row">
            <button
              disabled={!credentials.some((r) => r.participant)}
              onClick={() => {
                const link = document.createElement("a");
                link.href = URL.createObjectURL(
                  new Blob(
                    [rosterCsv(credentials.filter((r) => r.participant))],
                    { type: "text/csv" },
                  ),
                );
                link.download = "private-roster.csv";
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 1000);
              }}
            >
              Download participant CSV
            </button>
            <button className="subtle" onClick={() => set([])}>
              Clear credentials
            </button>
          </div>
        </>
      )}
      <p>
        {data.competition.day
          ? "Quiz-day passwords active"
          : "Rehearsal passwords active"}
      </p>
      {!data.competition.day && (
        <button
          onClick={() =>
            confirm(
              "Permanently switch all participants to quiz-day passwords?",
            ) && run(() => cutover({}))
          }
        >
          Switch to quiz day
        </button>
      )}
    </div>
  );
}
export function Activity() {
  const stats = useQuery(api.events.telemetry);
  return (
    <section className="portal staff-card rounded-[28px] bg-white p-6 shadow-card ring-1 ring-[#E2E8F0]">
      <h2 className="font-display">Activity and reports</h2>{" "}
      <p>
        {stats?.active.length} recent connections · {stats?.votes.length} votes
        and predictions
      </p>
      {stats?.reports.map((r) => (
        <p key={r._id}>
          Report · {r.target} · {r.detail}
        </p>
      ))}
      <ol className="max-h-80 overflow-y-auto">
        {stats?.audit.map((a) => (
          <li key={a._id}>
            {new Date(a._creationTime).toLocaleTimeString()} · {a.event} ·{" "}
            {a.detail}
          </li>
        ))}
      </ol>
    </section>
  );
}
