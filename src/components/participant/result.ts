import type { Data } from "../live/LivePortal";

// Match Convex grading, including approved aliases and normalized whitespace.
const normalize = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, " ");

export function playerResult(
  {
    submitted,
    accepted,
    question,
    state,
  }: Pick<Data, "submitted" | "accepted" | "question" | "state">,
  visibleId: string,
) {
  if (!question || question._id !== visibleId) return null;
  if (state.phase !== "revealed" || !accepted?.length) {
    if (submitted != null)
      return {
        kind: "waiting",
        title: "Answer locked in",
        detail: "Waiting for the Quizmaster to reveal the answer.",
      } as const;
    if (state.phase === "locked")
      return {
        kind: "waiting",
        title: "Answers closed",
        detail: "Waiting for the reveal.",
      } as const;
    return null;
  }
  const correct = submitted != null && accepted.includes(normalize(submitted));
  const label = (value: string) =>
    question.options.find((option) => normalize(option) === normalize(value)) ??
    value;
  if (correct)
    return {
      kind: "correct",
      title: "Correct!",
      detail: "Your answer: " + label(submitted),
      points: question.points,
    } as const;
  return {
    kind: submitted == null ? "missed" : "wrong",
    title: submitted == null ? "No answer recorded" : "Incorrect",
    detail: "Correct answer: " + label(accepted[0]),
    points: 0,
  } as const;
}
