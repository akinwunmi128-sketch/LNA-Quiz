# LNA Quiz development backend

The live portals use Convex Auth, subscriptions and mutations when NEXT_PUBLIC_CONVEX_URL is configured at build time. Set NEXT_PUBLIC_DEMO_MODE=false. Leave the URL unset to use the original offline demo. Never ship a build with demo mode enabled to a live event.

## Open a portal

Use /admin, /quizmaster, /participants (or /participant), /audience and /stage/<competition_id>. Append ?comp=<competition_id> to prefill the event ID or set NEXT_PUBLIC_COMPETITION_ID for a single event. For a single tester, the four roles can run in separate tabs on one browser. Each role uses its own session storage namespace. Sign in again on first use after this change. Use separate browser profiles or devices for different people, including two competitors. Open projection from the signed-in host tab to share the correct operator session. Signing out of that role also signs out the linked projector. The host's Join links and QR codes panel provides participant and audience URLs with the event ID filled in. The links contain no passwords.

Start with the bootstrap step below. In Admin, open Accounts and credentials and issue a quizmaster password and one participant password per player. The participant CSV deliberately excludes staff credentials. Use a separate secure channel for the quizmaster password. In Create a round, paste a question bank or import a file, preview and save. Then open the round and start the question. Next question prepares the next prompt without revealing it to players until Start. The server controls timing, scoring and permissions.

The browser routes are implemented in src/components/live. When live mode is enabled the middleware blocks the old auth, state and submissions API routes. The Next.js build needs only public client configuration. Keep deployment keys, signing keys and staff passwords out of NEXT_PUBLIC variables.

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
* events.configure takes the complete flag set without system fields or competition_id. events.moderate records adjustments or disqualification with a reason. events.stage controls intro, visible fields, podium, theme and animation. Use events.biography for filtered intro data. Use events.saveBio for text edits and photos.save for a combined photo and profile update. The browser resizes a JPG, PNG or WebP up to 5 MiB into a maximum 448 × 448 pixel buffer. The server checks permissions and dimensions, creates a fresh JPEG, and attaches it to the selected profile. The photo quota allows five immediate attempts and refills at three per minute per editor.
* events.vote accepts support or prediction. events.report is audience-only. Send events.heartbeat every 15 seconds. Admin events.telemetry provides recent heartbeats, votes and the latest 100 reports and audit entries. Ignore heartbeats older than 45 seconds on display. Presence is approximate. Ranking and presence reads are bounded at 1,000 profiles and tracker at 100 competitors.

## Before going live

Monitor anonymous enrollment and review application dependency advisories. Each competition allows an initial burst of up to 300 anonymous admissions and refills at 120 per minute. Each normalized name allows eight attempts and refills at four per minute. Names do not prove identity. Run a hosted rehearsal with actual mobile networks, concurrent subscriptions and disconnects. Verify the two-second goals, secret handling, QR entry, participant privacy and stage controls end to end. Production rollout is a separate operation.

## Rehearsal checklist

1. Use a dedicated synthetic competition and separate browser profiles for admin, quizmaster, participant and audience. Check that an invalid password fails. Verify a participant session loses access after the quiz-day cutover and sign in again with its new password.
2. Import two questions, including a fill-in with an alias. Verify the preview and save. Open the round. Participants should see the rules without seeing a question until the host starts.
3. Check start, pause, resume and reveal across all screens. Submit different answers from the participant and audience. Disconnect and reconnect one device, then reload to verify its confirmed answer persists. Check that reveal shows correct answers and separate scores.
4. On the next question, wait for automatic locking. Confirm a late submission fails. Check the host tracker, disqualification, podium removal and the admin audit entry.
5. Test the stage in a separate tab. Select a public introduction field, verify private contact details are absent and confirm the audience QR opens the intended event. Check anonymous voting, report delivery and the audience site switch.
6. Repeat over venue mobile networks. Measure host click to rendered question and submit to visible confirmation on multiple devices. Record any result at or above two seconds and rehearse the emergency pause procedure. Keep the actual event and all credentials separate from rehearsal.
