export function buildAudienceUrl(origin: string, competitionId: string) {
  const url = new URL('/audience', origin);
  url.searchParams.set('comp', competitionId);
  return url.toString();
}
export function buildShortAudienceUrl(origin: string, competitionId: string) {
  return `${origin}/audience?comp=${encodeURIComponent(competitionId)}`;
}
