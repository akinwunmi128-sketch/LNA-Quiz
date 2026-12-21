# LNA Quiz development backend

This branch adds Convex alongside the existing application. The Next.js screens still call their previous data layer. Do not treat a working local rehearsal as a production cutover.

## Run and test

Use Node 24 and npm ci. Run npm run check:backend and npm run test:backend. These checks need no hosted project.

For an isolated rehearsal in a fresh checkout, run CONVEX_AGENT_MODE=anonymous npx convex dev. Check that .env.local points to an anonymous local deployment. Keep it running and use a second terminal. Run node scripts/local-auth.mjs once to configure fresh local signing keys. Never commit keys or .env.local.

Run npm run smoke:backend or npm run smoke:backend -- --load. Each creates a separate synthetic event with disposable users in the local database. Expected rejection tests produce error logs. The load option submits 100 audience answers concurrently over loopback. It excludes radio latency, browser rendering and hosted subscription fan-out.

For a hosted development project, authenticate with npx convex login, select the intended development project with npx convex dev --configure, and configure its own Convex Auth key pair and SITE_URL following the Convex Auth setup guide. Keep synthetic local data and local keys out of hosting. Do not run the local rehearsal script against a hosted event.

## API guide

* Run internal accounts:bootstrap once per new event from the trusted deployment dashboard. Supply title, email and a unique admin password of at least 14 characters. Retain the returned competition_id. This action always creates a new event.
* Sign in with provider quiz and params { competition_id, role, name, password }. Use the email as name for admin. Audience omits password. Use Convex Auth token refresh and signOut. Audience names are unverified. Persist the original session on reconnect because signing in again creates a new audience identity. Votes are per identity, not proof of one vote per person.
* Admin calls accounts.provision with name, role and participant pastor name. Save the generated password immediately. Format the one-time participant responses with rosterCsv in src/lib/backend/quiz.ts and distribute securely. Use rotate:true to replace credentials and revoke old profile access. Avoid duplicate full names per role. accounts.cutover switches the event to generated passwords permanently. Use a separate event for rehearsal. Avoid reusing a scored rehearsal for the competition.
* Convert validated question previews with roundFromPreview. Submit game.create with up to 200 questions. Answer options use text. Duration is seconds, zero disables the deadline. Host-paced rounds use each question's timeLimit when supplied. Self-paced rounds share one duration and advance on accepted answers. game.pacing can change settings before the first start.
* Subscribe to game.live, use its state_version as version in game.control and ignore older snapshots. Open with session_id, then start. Pause and resume preserve remaining time. Lock or reveal, then next and start for host-paced rounds. End before opening another round. End permits review of all questions, including skipped ones.
* Sample game.clock using the midpoint of the request and response to estimate server offset. Resample on reconnect. Render timer_end_timestamp relative to estimated server time. global_clock_enabled controls display only. Server receipt must precede the deadline. Never trust device timestamps. Use game.submit with question_id and answer. Retrying the identical submission returns the original confirmation. Use game.review after reveal or end.
* Use game.tracker for competitor progress, events.competitors for public names, and events.ranking for standings. Competitor and audience scores are separate. Public standings are hidden during active play. Ties use cumulative elapsed time on correct answers, then creation order. Self-paced elapsed time is measured from round start. Confirm this rule before competition.
* events.configure takes the complete flag set without system fields or competition_id. events.moderate records adjustments or disqualification with a reason. events.stage controls intro, visible fields, podium, theme and animation. Use events.biography for filtered intro data. Authorized users can call events.upload then events.saveBio with the returned storage ID. Images are limited to 5 MiB. Treat file metadata as untrusted.
* events.vote accepts support or prediction. events.report is audience-only. Send events.heartbeat every 15 seconds. Admin events.telemetry provides recent heartbeats, votes and the latest 100 reports and audit entries. Ignore heartbeats older than 45 seconds on display. Presence is approximate. Ranking and presence reads are bounded at 1,000 profiles and tracker at 100 competitors.

## Before going live

Connect the frontend to Convex Auth and subscriptions, map the backend response shapes, and disable old write paths on cutover. Validate upload content, rate-limit anonymous enrollment at the service boundary and review old application dependency advisories. Run a hosted rehearsal with actual mobile networks, concurrent subscriptions and disconnects. Verify the two-second goals, secret handling, QR entry, participant privacy and stage controls end to end. No production migration or frontend wiring is included here.
