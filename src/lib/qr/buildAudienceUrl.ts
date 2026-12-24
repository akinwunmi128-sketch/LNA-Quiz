export function joinOrigin(origin: string) {
  const host = new URL(origin).hostname;
  return host === 'lna-quiz.vercel.app' || /^lna-quiz-[a-z0-9-]+\.vercel\.app$/.test(host)
    ? 'https://quiz.afcokearo.org'
    : origin;
}

export function buildJoinUrl(origin: string, portal: 'participants' | 'audience', competitionId: string) {
  const url = new URL('/' + portal, joinOrigin(origin));
  url.searchParams.set('comp', competitionId);
  return url.toString();
}

export function buildAudienceUrl(origin: string, competitionId: string) {
  return buildJoinUrl(origin, 'audience', competitionId);
}
export const buildShortAudienceUrl = buildAudienceUrl;
