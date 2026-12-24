import { expect, it } from "vitest";
import { buildJoinUrl, buildShortAudienceUrl } from "../src/lib/qr/buildAudienceUrl";

it("uses the quiz domain for both Vercel join paths and preserves the event", () => {
  for (const origin of ["https://lna-quiz.vercel.app", "https://lna-quiz-preview-abc.vercel.app", "https://quiz.afcokearo.org"]) {
    for (const role of ["participants", "audience"] as const) {
      expect(buildJoinUrl(origin, role, "event-id")).toBe(
        "https://quiz.afcokearo.org/" + role + "?comp=event-id"
      );
    }
    expect(buildShortAudienceUrl(origin, "123456")).toBe("https://quiz.afcokearo.org/audience?comp=123456");
  }
  expect(buildJoinUrl("http://localhost:3000", "audience", "a&b")).toBe("http://localhost:3000/audience?comp=a%26b");
});
