import { useState } from "react";
import { useAction, useConvex, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../convex/_generated/api";
import type { Run } from "./LivePortal";
import { rosterCsv } from "@/lib/backend/quiz";

type Batch = FunctionReturnType<typeof api.accounts.generateAllDayPasswords>;

function download(blob: Blob, format: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "private-quiz-day." + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export function DayCredentials({
  day,
  run,
  clearOld,
}: {
  day: boolean;
  run: Run;
  clearOld: () => void;
}) {
  const convex = useConvex();
  const generate = useAction(api.accounts.generateAllDayPasswords);
  const [batch, setBatch] = useState<Batch>([]);
  const [busy, setBusy] = useState(false);
  const versions = useQuery(
    api.accounts.dayVersions,
    batch.length ? {} : "skip",
  );
  const current =
    batch.length > 0 &&
    versions?.length === batch.length &&
    batch.every((r, i) => r.binding === versions[i]);
  const issue = () => {
    void run(async () => {
      setBusy(true);
      try {
        const versions = await convex.query(api.accounts.dayVersions, {});
        if (!versions.length) {
          window.alert("Register participants before generating passwords.");
          return;
        }
        if (
          !confirm(
            `Replace quiz-day passwords for all ${versions.length} participants? Previous quiz-day passwords will stop working. Rehearsal passwords stay unchanged.` +
              (day
                ? " Quiz day is active. Participants will need to sign in again."
                : ""),
          )
        )
          return;
        const issued = await generate({ versions, day });
        clearOld();
        setBatch(issued);
      } finally {
        setBusy(false);
      }
    });
  };
  return (
    <div className="my-5 space-y-3 border-y border-slate-200 py-5">
      <h3 className="font-semibold">Bulk credential management</h3>
      <p>
        Generating replaces all previous quiz-day passwords. Rehearsal passwords
        stay unchanged.
      </p>
      <button disabled={busy} onClick={issue}>
        {busy ? "Generating…" : "Generate all quiz-day passwords"}
      </button>
      {batch.length > 0 && versions && (
        <p role="status">
          {current
            ? "Private roster ready. Download before leaving or refreshing this page. Share each login individually."
            : "The roster has changed. Downloads are disabled to avoid sharing outdated passwords."}
        </p>
      )}
      <div className="row">
        <button
          className="subtle"
          disabled={!current || busy}
          onClick={() =>
            download(
              new Blob(["\uFEFF", rosterCsv(batch)], {
                type: "text/csv;charset=utf-8",
              }),
              "csv",
            )
          }
        >
          Download all credentials (CSV)
        </button>
        <button
          className="subtle"
          disabled={!current || busy}
          onClick={() =>
            void run(async () => {
              const { rosterPdf } = await import("./rosterPdf");
              download(await rosterPdf(batch), "pdf");
            })
          }
        >
          Download all credentials (PDF)
        </button>
        {!!batch.length && (
          <button className="subtle" onClick={() => setBatch([])}>
            Clear bulk credentials
          </button>
        )}
      </div>
    </div>
  );
}
