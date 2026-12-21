import { RateLimiter, MINUTE } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

// Leave room for the whole auditorium to enter together. Token refresh and
// reconnects reuse the existing identity and do not consume admission tokens.
export const limits = new RateLimiter(components.rateLimiter, {
  entry: {
    kind: "token bucket",
    rate: 120,
    period: MINUTE,
    capacity: 300,
    shards: 10,
  },
  name: { kind: "token bucket", rate: 4, period: MINUTE, capacity: 8 },
  photo: { kind: "token bucket", rate: 3, period: MINUTE, capacity: 5 },
});
