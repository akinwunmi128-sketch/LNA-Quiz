# LNA Quiz release handoff

The hosting owner controls Vercel. Coordinate with the Convex administrator before promoting a release. Use the same Git commit for both services. The latest photo API and admission limits require the updated Convex functions and rate limiter component.

## Development preview

The Convex development backend has been updated through commit `1ceeafb`. For a frontend-only update with unchanged Convex files and dependencies, skip the backend update in step 2. No event is provisioned by the web build. Leave the optional event ID unset until an operator chooses an event.

The preview can be checked without credentials. Open /admin, /quizmaster, /participants and /audience. Look for Connected and the sign-in fields. Confirm the projector route /stage/<event-id> asks for operator access in a separate browser. These checks verify connectivity only. An event ID and role credentials are needed for gameplay.

1. Select the reviewed commit on `backend/convex`. Use Node 24, `npm ci`, `npm run test:backend`, and `npm run check:backend`. This version uses Next.js 15.
2. The Convex administrator verifies the team `daniel-aledare`, project `lna-quiz` and the development target in an authenticated checkout. For the existing development backend, confirm `CONVEX_DEPLOYMENT=dev:agreeable-pika-154` in the local environment before running `npx convex dev --once`. Confirm the dashboard shows the rate limiter component and `photos:save`. Do not rotate existing authentication keys during an ordinary release.
3. The hosting owner configures the following public variables in the Vercel preview scope and rebuilds using `npm run build`. These values are embedded in the client at build time.

| Variable | Preview setting |
| --- | --- |
| NEXT_PUBLIC_CONVEX_URL | https://agreeable-pika-154.convex.cloud |
| NEXT_PUBLIC_DEMO_MODE | false |
| NEXT_PUBLIC_COMPETITION_ID | Optional ID of an isolated rehearsal competition |

4. Use the [rehearsal checklist](convex/README.md#rehearsal-checklist) to verify the preview. Test from a signed-out phone to check whether the hosting project's access controls allow the intended testers. Verify the QR code points to the correct preview origin.
5. Confirm the legacy auth, state and submission endpoints return 404. A demo switcher, sample data or an unavailable photo action indicates a configuration or version mismatch. Stop before promotion.

## Production

The development URL above contains synthetic data. Use a separately authorized Convex production deployment, production-only signing keys, the matching public URL and a fresh event. Keep private keys and account credentials out of Vercel public variables and source control. The frontend build does not need a Convex deploy key. Have the Convex administrator bootstrap the event and deliver credentials to operators privately. Never run rehearsal scripts against production.

Before opening registration, verify the production operator login, venue connectivity, audience access, participant password phase and stage privacy. Use a separate event for final timed practice. Keep a record of the last working frontend and backend versions. If a live issue occurs, pause the round and preserve submitted answers. Coordinate compatible rollback versions with both owners before resuming.

## Organizer setup

Deploy the updated Convex functions before enabling the new page. In the matching Convex deployment settings, set EVENT_CREATION_KEY to a random secret of at least 32 characters (for example, use a password manager to generate 64 random hexadecimal characters). Share it privately only with authorized organizers. Never put it in a NEXT_PUBLIC variable. Remove it to disable web creation or rotate it to revoke the old key. Existing staff logins are unaffected.

Open /create-event from the homepage or Admin sign-in. Enter the key, event name, admin email, quizmaster name and two distinct passwords. Save the Event ID and deliver each person's credentials privately. The two sign-in links include only the Event ID. Use separate browser profiles if already signed into another event. The internal bootstrap action remains available for admin-only setup.
