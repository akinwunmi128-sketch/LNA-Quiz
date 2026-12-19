export const DEMO_COMPETITION_ID = 'afc-lna-conference-day-1';
export const DEMO_COMPETITION_NAME = 'AFC LNA Conference — Day 1';

/**
 * Frontend Demo Mode is automatic: no .env, no Convex deployment, no database.
 * It activates whenever NEXT_PUBLIC_CONVEX_URL is missing/empty.
 * It can also be forced explicitly with NEXT_PUBLIC_DEMO_MODE=true.
 */
export function isDemoMode(): boolean {
  const forced = process.env.NEXT_PUBLIC_DEMO_MODE;
  if (forced === 'true' || forced === '1') return true;
  if (forced === 'false' || forced === '0') return false;
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  return !url || url.trim() === '';
}

export function isConvexConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  return !!url && url.trim() !== '' && !isDemoMode();
}
