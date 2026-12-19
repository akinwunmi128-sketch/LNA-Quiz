export const ROUTES = {
  home: '/',
  participant: '/participant',
  participantProfile: '/participant/profile',
  participantPlay: (competitionId: string) => `/participant/play/${competitionId}`,
  audience: (competitionId: string) => `/audience?comp=${encodeURIComponent(competitionId)}`,
  audienceLeaderboard: (competitionId: string) => `/audience/leaderboard/${competitionId}`,
  quizmaster: '/quizmaster',
  quizmasterLive: (competitionId: string) => `/quizmaster/live/${competitionId}`,
  admin: '/admin',
  adminCompetitions: '/admin/competitions',
  adminParticipants: '/admin/participants',
  stage: (competitionId: string) => `/stage/${competitionId}`,
} as const;

export const DEFAULT_POINTS = { multiple_choice: 10, true_false: 10, fill_in_blank: 15 } as const;
