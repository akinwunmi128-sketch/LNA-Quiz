import { NextResponse } from "next/server";

export const runtime = "nodejs";

type QType = "multiple_choice" | "fill_in_blank" | "true_false" | "buzzer";
type ParsedQ = {
  id: string;
  prompt: string;
  questionType: QType;
  answerType: "options" | "text_input" | "boolean";
  options: Array<{ key: "A" | "B" | "C" | "D"; text: string }>;
  correctAnswer: string;
  acceptedAliases: string[];
  points: number;
  timeLimitSec: number | null;
  explanation: string | null;
  isActive: boolean;
  orderIndex: number;
};

function uid() {
  return `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function splitBlocks(text: string): string[] {
  // Split on numbered question starts or blank-line-separated blocks that contain a question marker
  const norm = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  const byNumber = norm.split(/\n(?=\s*\d+[\).\-\:]\s+)/g).map((s) => s.trim()).filter(Boolean);
  if (byNumber.length > 1) return byNumber;
  return norm.split(/\n{2,}/g).map((s) => s.trim()).filter(Boolean);
}

function clean(s: string) {
  return s.replace(/\s+/g, " ").trim();
}

function parsePoints(block: string): number {
  const m = block.match(/(?:points?|pts)\s*[:=]\s*(\d+)/i);
  return m ? Math.max(1, Number(m[1])) : 10;
}
function parseTime(block: string): number | null {
  const m = block.match(/(?:time|seconds?|secs?)\s*[:=]\s*(\d+)/i);
  return m ? Math.max(5, Number(m[1])) : null;
}
function parseExplanation(block: string): string | null {
  const m = block.match(/(?:explanation|note)\s*[:=]\s*(.+)/i);
  return m ? clean(m[1]) : null;
}
function parseTypeTag(block: string): QType | null {
  const m = block.match(/\[\s*type\s*[:=]\s*([a-z_\-\s]+)\s*\]/i) || block.match(/(?:type|question\s*type)\s*[:=]\s*([a-z_\-\s]+)/i);
  if (!m) return null;
  const v = m[1].toLowerCase().replace(/[\s\-]+/g, "_");
  if (v.includes("buzzer")) return "buzzer";
  if (v.includes("true") || v.includes("false") || v.includes("boolean")) return "true_false";
  if (v.includes("fill") || v.includes("blank") || v.includes("text") || v.includes("typed")) return "fill_in_blank";
  if (v.includes("mcq") || v.includes("multiple") || v.includes("option") || v.includes("choice")) return "multiple_choice";
  return null;
}

function parseOptions(block: string): Array<{ key: "A" | "B" | "C" | "D"; text: string }> {
  const opts: Array<{ key: "A" | "B" | "C" | "D"; text: string }> = [];
  const re = /(?:^|\n)\s*([A-D])[)\.\:\-]\s*([\s\S]+?)(?=\n\s*[A-D][)\.\:\-]\s+|\n\s*(?:answer|ans|correct|explanation|points?|time|type)\b|$)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(block))) {
    const key = m[1].toUpperCase() as "A" | "B" | "C" | "D";
    const text = clean(m[2]);
    if (text && !opts.find((o) => o.key === key)) opts.push({ key, text });
  }
  return opts;
}

function parseAnswer(block: string): { answer: string; aliases: string[] } {
  const m = block.match(/(?:^|\n)\s*(?:correct\s*answer|answer|ans)\s*[:=]\s*([\s\S]+?)(?=\n\s*(?:explanation|points?|time|type|aliases|accepted)\b|$)/i);
  const raw = m ? m[1].trim() : "";
  // split aliases by | or ,
  const parts = raw.split(/\s*\|\s*|\s*,\s*/).map((s) => clean(s.replace(/^["']|["']$/g, ""))).filter(Boolean);
  const answer = parts[0] ?? "";
  // normalize letter-only answer like "B" or "B) Lagos"
  const letter = answer.match(/^([A-D])\b/i);
  const normalized = letter ? letter[1].toUpperCase() : answer;
  const aliases = parts.slice(1);
  if (letter && parts[0].length > 2) aliases.unshift(parts[0].replace(/^[A-D][)\.\:\-\s]+/i, "").trim());
  return { answer: normalized, aliases: aliases.filter(Boolean) };
}

function parsePrompt(block: string): string {
  // remove option lines, answer/explanation/meta lines, type tag
  const lines = block.replace(/\r/g, "").split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    if (/^\s*[A-D][)\.\:\-]\s+/i.test(line)) continue;
    if (/^\s*(?:correct\s*answer|answer|ans|explanation|points?|pts|time|seconds?|type|question\s*type|aliases|accepted)\s*[:=]/i.test(line)) continue;
    if (/^\s*\[\s*type\s*[:=].+\]\s*$/i.test(line)) continue;
    kept.push(line);
  }
  let prompt = kept.join(" ").trim();
  prompt = prompt.replace(/^\s*\d+[\).\-\:]\s*/, "").trim(); // strip leading number
  prompt = prompt.replace(/^\s*Q\s*\d*[\).\-\:]\s*/i, "").trim();
  return clean(prompt);
}

function detectQuestion(block: string, orderIndex: number): { q: ParsedQ | null; error?: string } {
  const prompt = parsePrompt(block);
  if (!prompt || prompt.length < 3) return { q: null, error: "Skipped a block with no question text." };

  const options = parseOptions(block);
  const { answer, aliases } = parseAnswer(block);
  const tag = parseTypeTag(block);

  let questionType: QType;
  if (tag) questionType = tag;
  else if (options.length >= 2) questionType = "multiple_choice";
  else if (/^(true|false|yes|no|t|f)$/i.test(answer)) questionType = "true_false";
  else questionType = "fill_in_blank";

  let answerType: ParsedQ["answerType"] = "text_input";
  let finalOptions = options;
  let correctAnswer = answer;
  const acceptedAliases = aliases;

  if (questionType === "multiple_choice") {
    answerType = "options";
    if (finalOptions.length < 2) return { q: null, error: `MCQ missing options: "${prompt.slice(0, 60)}"` };
    // ensure A-D keys
    const keyed = (["A", "B", "C", "D"] as const).map((k, i) => finalOptions[i] ? { key: k, text: finalOptions[i].text } : null).filter(Boolean) as ParsedQ["options"];
    finalOptions = keyed;
    if (!/^[A-D]$/.test(correctAnswer)) {
      // try to match answer text to option
      const match = keyed.find((o) => o.text.toLowerCase() === correctAnswer.toLowerCase());
      if (match) correctAnswer = match.key;
    }
    if (!/^[A-D]$/.test(correctAnswer)) return { q: null, error: `MCQ answer must be A-D: "${prompt.slice(0, 60)}"` };
  } else if (questionType === "true_false") {
    answerType = "boolean";
    const norm = correctAnswer.toLowerCase();
    correctAnswer = (norm === "true" || norm === "yes" || norm === "t" || norm === "a") ? "True" : "False";
    finalOptions = [{ key: "A", text: "True" }, { key: "B", text: "False" }];
  } else {
    // fill_in_blank or buzzer
    answerType = "text_input";
    finalOptions = [];
    if (!correctAnswer && questionType === "buzzer") correctAnswer = ""; // buzzer may be host-judged
    if (!correctAnswer && questionType !== "buzzer") return { q: null, error: `Typed question missing answer: "${prompt.slice(0, 60)}"` };
  }

  const points = questionType === "fill_in_blank" ? Math.max(parsePoints(block), 15) : parsePoints(block);
  return {
    q: {
      id: uid(),
      prompt,
      questionType,
      answerType,
      options: finalOptions,
      correctAnswer,
      acceptedAliases,
      points,
      timeLimitSec: parseTime(block),
      explanation: parseExplanation(block),
      isActive: false,
      orderIndex,
    },
  };
}

async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  if (name.endsWith(".md") || name.endsWith(".txt")) {
    return buf.toString("utf-8");
  }
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer: buf });
    return result.value || "";
  }
  if (name.endsWith(".pdf")) {
    const mod = await import("pdf-parse");
    // pdf-parse v2 exports PDFParse class
    const PDFParse = (mod as { PDFParse?: new (opts: { data: Uint8Array }) => { getText(): Promise<{ text?: string }>; destroy?: () => Promise<void> } }).PDFParse;
    if (PDFParse) {
      const parser = new PDFParse({ data: new Uint8Array(buf) });
      const result = await parser.getText();
      await parser.destroy?.();
      return (result?.text as string) || "";
    }
    // fallback for v1 style
    const fn = (mod as { default?: (buf: Buffer) => Promise<{ text?: string }> }).default ?? (mod as unknown as (buf: Buffer) => Promise<{ text?: string }>);
    if (typeof fn === "function") {
      const data = await fn(buf);
      return data?.text || "";
    }
    throw new Error("Unsupported pdf-parse export shape");
  }
  throw new Error("Unsupported file type. Use .md, .txt, .docx, or .pdf");
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    const name = file.name.toLowerCase();
    if (!/\.(md|txt|docx|pdf)$/.test(name)) {
      return NextResponse.json({ error: "Unsupported file type. Use .md, .txt, .docx, or .pdf" }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large (max 10MB)." }, { status: 400 });
    }

    const text = await extractText(file);
    if (!text.trim()) {
      return NextResponse.json({ error: "No readable text found in the file." }, { status: 400 });
    }

    const blocks = splitBlocks(text);
    const questions: ParsedQ[] = [];
    const errors: string[] = [];
    for (const block of blocks) {
      // skip blocks that clearly aren't questions
      if (!/(answer|ans|[A-D][)\.\:])/i.test(block) && !/\?/.test(block)) continue;
      const { q, error } = detectQuestion(block, questions.length);
      if (q) questions.push(q);
      else if (error) errors.push(error);
    }

    if (questions.length === 0) {
      return NextResponse.json({ error: "No questions detected. Use numbered questions with 'Answer:' lines (and A-D options for MCQ).", errors, detectedBlocks: blocks.length }, { status: 400 });
    }

    return NextResponse.json({ questions, errors, detectedBlocks: blocks.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

