import type { ParsedQuestionDraft } from "../import/parseQuestions";
import type { FunctionArgs } from "convex/server";
import type { api } from "../../../convex/_generated/api";

type Round = FunctionArgs<typeof api.game.create>;

// Convert the existing parser's option letters to the text used for grading.
// Keep the preview and validation in the import workflow before publication.
export function roundFromPreview(
  config: Omit<Round, "questions">,
  rows: ParsedQuestionDraft[],
  defaultPoints = 1,
): Round {
  const questions = rows.map((row, i) => {
    if (!row.isValid || !row.type || row.errors.length)
      throw Error("Review row " + (i + 1));
    const options =
      row.type === "true_false"
        ? ["true", "false"]
        : row.type === "multiple_choice"
          ? row.options.map((o) => o.text)
          : [];
    const answer =
      row.type === "multiple_choice"
        ? row.options.find((o) => o.key === row.correctAnswer)?.text
        : row.correctAnswer;
    if (!answer) throw Error("Missing answer on row " + (i + 1));
    return {
      type: row.type,
      prompt: row.prompt,
      options,
      accepted:
        row.type === "fill_in_blank"
          ? [answer, ...row.acceptedAliases]
          : [answer],
      points: row.points ?? defaultPoints,
      timeLimit: row.timeLimitSec ?? undefined,
    };
  });
  return { ...config, questions };
}

// Invoke only on newly issued credentials. Never persist the CSV in app state.
export function rosterCsv(rows: { name: string; password: string }[]) {
  const quote = (s: string) =>
    '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  return [
    "Name,Quiz day password",
    ...rows.map((r) => quote(r.name) + "," + quote(r.password)),
  ].join("\r\n");
}
