import { useLayoutEffect, useEffect, useState, type ReactNode } from "react";
import { useAction, useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useGameStore } from "@/stores/useGameStore";
import { EventContext, type Live } from "./context";
import { type Data, type Run, Board, Review, Audience } from "./LivePortal";
import { Host } from "./Host";
import { sendPhoto } from "./photo";
import { snake, snapshot } from "./snapshot";
import type { FunctionArgs } from "convex/server";
import { roundFromPreview } from "@/lib/backend/quiz";
import type { ParsedQuestionDraft } from "@/lib/import/parseQuestions";

export function BoundPage({
  data,
  stage,
  online,
  run,
  children,
}: {
  data: Data;
  stage: boolean;
  online: boolean;
  run: Run;
  children: ReactNode;
}) {
  const { role, state: g, owner, round } = data;
  const host = role === "admin" || role === "quizmaster";
  const rounds = useQuery(api.game.rounds, host ? {} : "skip");
  const players = useQuery(api.game.tracker, host ? {} : "skip");
  const scores = useQuery(api.events.ranking, { audience: false });
  const telemetry = useQuery(
    api.events.telemetry,
    role === "admin" && !stage ? {} : "skip",
  );
  const profile = useQuery(
    api.events.biography,
    role === "participant" ? { target: owner } : "skip",
  );
  const intro = useQuery(
    api.events.biography,
    stage && g.intro ? { target: g.intro } : "skip",
  );
  const competitors = useQuery(
    api.events.competitors,
    role === "audience" ? {} : "skip",
  );
  const control = useMutation(api.game.control),
    configure = useMutation(api.events.configure),
    moderate = useMutation(api.events.moderate),
    display = useMutation(api.events.stage),
    answer = useMutation(api.game.submit),
    sync = useMutation(api.game.clock),
    saveBio = useMutation(api.events.saveBio),
    upload = useAction(api.photos.save),
    create = useMutation(api.game.create),
    vote = useMutation(api.events.vote);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    useGameStore.setState({
      ...snapshot({ data, stage, rounds, players, scores, telemetry, intro }),
      connectionStatus: online ? "live" : "reconnecting",
    });
    setReady(true);
  }, [data, stage, rounds, players, scores, telemetry, intro, online]);
  useLayoutEffect(
    () => () => {
      useGameStore.setState(useGameStore.getInitialState(), true);
    },
    [],
  );
  useEffect(() => {
    if (!online) return;
    let active = true;
    async function sample() {
      const start = Date.now();
      try {
        const server = await sync({});
        const rtt = Date.now() - start;
        if (active)
          useGameStore.getState().setClockOffset(server - start - rtt / 2, rtt);
      } catch {}
    }
    void sample();
    const timer = setInterval(sample, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [online, sync]);
  const dispatch: Live["dispatch"] = (action, p) =>
    run(
      async () => {
        if (!online) throw Error("Reconnect first");
        const version = g.state_version;
        const stageState = { fields: g.fields, intro: g.intro };
        switch (action) {
          case "KILL_SWITCH_UPDATED": {
            const flags = Object.fromEntries(
              Object.entries(data.flags).filter(
                ([, v]) => typeof v === "boolean",
              ),
            ) as FunctionArgs<typeof api.events.configure>["flags"];
            return configure({
              flags: {
                ...flags,
                ...Object.fromEntries(
                  Object.entries(p.controls as Record<string, boolean>).map(
                    ([k, v]) => [snake(k), v],
                  ),
                ),
              },
            });
          }
          case "THEME_CHANGED":
            return display({
              ...stageState,
              theme: p.theme as "standard" | "easter" | "christmas",
            });
          case "QR_MODAL_TOGGLED":
            return display({
              ...stageState,
              animation: p.showOnStage ? "qr" : "",
            });
          case "STAGE_ANIMATION":
            if (p.animation === "intro" || p.animation === "participant_intro")
              return display({
                fields: g.fields,
                intro: players?.find((x) => !x.disabled)?.owner,
                podium: [],
              });
            if (p.animation === "winner_reveal")
              return display({
                podium: scores?.slice(0, 3).map((x) => x.owner),
              });
            return display({ ...stageState, animation: String(p.animation) });
          case "INTRO_FIELDS_UPDATED":
            return display({
              intro: g.intro,
              fields: Object.entries(p.fields as Record<string, boolean>)
                .filter(
                  ([k, v]) =>
                    v &&
                    ![
                      "fullName",
                      "email",
                      "phoneNumber",
                      "dateOfBirth",
                    ].includes(k),
                )
                .map(([k]) => (k === "profileImageUrl" ? "image" : snake(k))),
            });
          case "INTRO_SPOTLIGHT_UPDATED": {
            const list = players?.filter((x) => !x.disabled) ?? [];
            const i = list.findIndex((x) => x.owner === g.intro);
            return display({
              fields: g.fields,
              intro:
                p.action === "toggle" && g.intro
                  ? undefined
                  : list[
                      (i + (p.action === "prev" ? -1 : 1) + list.length) %
                        list.length
                    ]?.owner,
              podium: [],
            });
          }
          case "SCORE_ADJUSTED":
          case "BONUS_STEAL_AWARDED": {
            const target = players?.find(
              (x) => x.owner === p.participantId,
            )?.owner;
            if (!target) throw Error("Select a participant");
            return moderate({
              target,
              delta: Number(p.delta ?? p.points),
              reason: String(p.reason || "Manual adjustment"),
            });
          }

          case "SET_PHASE":
          case "ACTIVE_SESSION_SWITCHED":
          case "ACTIVE_ROUND_UPDATED": {
            if (p.phase === "podium")
              return display({
                podium: scores?.slice(0, 3).map((x) => x.owner),
              });
            const session_id = rounds?.find(
              (r) => r._id === (p.sessionId ?? p.roundId),
            )?._id;
            if (!session_id) throw Error("Choose a round");
            return control({ version, command: "open", session_id });
          }
          case "START_TIMER":
          case "PUSH_QUESTION":
            return control({
              version,
              command: g.phase === "paused" ? "resume" : "start",
            });
          case "STOP_TIMER_REVEAL":
            return control({ version, command: "reveal" });
          case "NEXT_QUESTION":
            return control({
              version,
              command: round && g.position + 1 >= round.count ? "end" : "next",
            });
          case "QUESTIONS_IMPORTED": {
            const title = window.prompt("New round name");
            if (!title?.trim()) throw Error("Round not imported");
            return create(
              roundFromPreview(
                {
                  title,
                  summary: "",
                  rules: "",
                  duration: 15,
                  selfPaced: false,
                },
                p.questions as ParsedQuestionDraft[],
                10,
              ),
            );
          }
          default:
            throw Error("Use the live round controls for this action.");
        }
      },
      action === "QUESTIONS_IMPORTED" ? "Round saved" : "",
    );
  const live: Live = {
    data,
    run,
    dispatch,
    profile,
    name: profile?.name ?? scores?.find((x) => x.owner === owner)?.name ?? "",
    submit: async (value) => {
      const q = data.question;
      if (!online || !q) throw Error("Question unavailable");
      return answer({ question_id: q._id, answer: value });
    },
    predict: (name) =>
      run(async () => {
        const target = competitors?.find(
          (p) => p.name.toLowerCase() === name.trim().toLowerCase(),
        )?.owner;
        if (!target) throw Error("Choose a competitor by full name");
        return vote({ kind: "prediction", target });
      }, "Prediction saved"),
    save: (form, file) =>
      run(async () => {
        const fields = Object.fromEntries(
          Object.entries(form)
            .filter(([k]) => k !== "fullName")
            .map(([k, v]) => [snake(k), v]),
        );
        if (file) return sendPhoto(file, owner, fields, upload);
        return saveBio({ target: owner, data: fields });
      }, "Profile saved"),
  };
  if (!ready || (role === "participant" && !profile)) return null;
  return (
    <EventContext.Provider value={live}>
      {children}
      {!stage && (
        <div className="portal pb-24">
          {host && (
            <details id="live-tools">
              <summary>Live round controls and event tools</summary>
              <Host data={data} run={run} />
            </details>
          )}
          {role === "audience" && <Audience data={data} run={run} />}
          {(host || role === "audience") && <Board audience />}
          {round && ["ended", "revealed"].includes(g.phase) && (
            <Review id={round._id} />
          )}
        </div>
      )}
    </EventContext.Provider>
  );
}
