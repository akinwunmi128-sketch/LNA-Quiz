 "use client";
import { useState } from "react";

export interface ImportedQuestion {
  type: "mcq" | "typed" | "true_false" | "buzzer";
  question: string;
  options?: string[];
  correctIndex?: number;
  correctAnswer?: string;
  acceptedAnswers?: string[];
}

export function QuestionFileUploader({
  onQuestionsImported,
}: {
  onQuestionsImported: (questions: ImportedQuestion[]) => void;
}) {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setStatus("Parsing file...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/parse-questions", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "Upload failed");
        return;
      }

      onQuestionsImported(data.questions);
      setStatus(`Imported ${data.count} questions!`);
    } catch {
      setStatus("Something went wrong while uploading.");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      <label className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
        {loading ? "Uploading..." : "Upload Questions (.md, .docx, .pdf)"}
        <input
          type="file"
          accept=".md,.txt,.docx,.pdf"
          onChange={handleFileChange}
          disabled={loading}
          className="hidden"
        />
      </label>
      {status && <span className="text-sm text-gray-500">{status}</span>}
    </div>
  );
}