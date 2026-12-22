type Entry = { round: string; number: number; lines: string[] };

function clean(line: string) {
  return line
    .trim()
    .replace(/^#{1,6}\s*/, "")
    .replace(/^[-+*•]\s+/, "")
    .replace(/\*\*/g, "")
    .trim();
}

function entries(lines: string[]): Entry[] {
  const result: Entry[] = [];
  let round = "";
  let current: Entry | undefined;
  for (const original of lines) {
    const line = clean(original);
    if (!line || /^[-=*]{3,}$/.test(line) || /^page \d+( of \d+)?$/i.test(line))
      continue;
    const heading = line.match(/^(?:round|section|part)\s+([\w]+)\b/i);
    if (heading) {
      round = heading[1].toLowerCase();
      current = undefined;
      continue;
    }
    const item = line.match(
      /^(?:(?:question|q|answer|ans)\s*#?\s*)?\(?(\d+)(?:[.):]|[-–—])\s*(.*)$/i,
    );
    if (item) {
      current = { round, number: Number(item[1]), lines: [item[2]] };
      result.push(current);
    } else if (current && !/^#/.test(original.trim())) {
      current.lines.push(line);
    }
  }
  return result;
}

// Match by number, never by order. Numbering can restart in each round.
export function joinAnswerKey(raw: string) {
  const lines = raw.split(/\r\n?|\n/);
  const divider = lines.findIndex((line) =>
    /^(?:answer\s*key|answers|solutions|correct answers)[^\p{L}\p{N}]*$/iu.test(
      clean(line),
    ),
  );
  if (divider < 0) return null;
  const questions = entries(lines.slice(0, divider));
  const answers = entries(lines.slice(divider + 1));
  if (!questions.length || !answers.length)
    throw Error(
      "Use numbered questions and numbered answers under Answer Key.",
    );
  const index = new Map<number, Entry[]>();
  for (const answer of answers) {
    const group = index.get(answer.number) ?? [];
    group.push(answer);
    index.set(answer.number, group);
  }
  const used = new Set<Entry>();
  const rows = questions.map((q) => {
    const candidates = (index.get(q.number) ?? []).filter(
      (a) => !a.round || !q.round || a.round === q.round,
    );
    const label =
      (q.round ? "Round " + q.round + ", " : "") + "question " + q.number;
    if (!candidates.length) throw Error("Missing answer for " + label + ".");
    const answer = candidates[0];
    if (candidates.length !== 1 || used.has(answer))
      throw Error(
        "Duplicate or ambiguous numbering for " +
          label +
          ". Match the round headings in the answer key.",
      );
    used.add(answer);
    const value = answer.lines
      .join(" ")
      .replace(/^(?:answer|ans)\s*:\s*/i, "")
      .trim();
    if (!value) throw Error("Empty answer for " + label + ".");
    return {
      round: q.round,
      text: [
        q.number + ". " + q.lines[0],
        ...q.lines.slice(1),
        "ANS: " + value,
      ].join("\n"),
    };
  });
  const extra = answers.find((a) => !used.has(a));
  if (extra)
    throw Error("No matching question for answer " + extra.number + ".");
  return rows;
}

export function answerVariants(value: string) {
  // Only strip trailing scripture citations. Keep numbers and fractions intact.
  const answer = value
    .replace(/\s*\((?:[1-3]\s*)?[A-Za-z ]+\s+\d+:\d+(?:[-–,:\d\s]+)?\)\s*$/, "")
    .trim();
  const unquote = (s: string) => s.trim().replace(/^["“](.+)["”]$/, "$1");
  const variants = answer
    .split(/\s*\|\s*|\s+\/\s+/)
    .map(unquote)
    .filter(Boolean);
  const pair = variants[0]?.match(
    /^(?:(they (?:were|are)|it (?:was|is)) )?([a-z]+)\/([a-z]+)$/i,
  );
  if (pair) {
    variants.splice(0, 1, pair[2], pair[3]);
    if (pair[1])
      variants.push(pair[1] + " " + pair[2], pair[1] + " " + pair[3]);
  }
  return [...new Set(variants)];
}
