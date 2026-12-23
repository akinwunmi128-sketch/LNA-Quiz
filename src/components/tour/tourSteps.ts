export type TourStep = {
  id: string;
  title: string;
  body: string;
  target?: string; // data-tour value
};

export type TourConfig = {
  key: string; // localStorage key suffix
  steps: TourStep[];
};

export const TOUR_CONFIGS: Record<string, TourConfig> = {
  home: {
    key: "home",
    steps: [
      {
        id: "welcome",
        title: "Welcome to the quiz app",
        body: "This is the AFC LNA Quiz home page. From here you can join the live audience quiz or sign in as a participant, quizmaster, or admin.",
        target: "home-hero",
      },
      {
        id: "join",
        title: "Join as audience",
        body: "Tap “Join audience” to enter the live play-along. You’ll pick a display name and answer along with the real quiz in real time.",
        target: "home-join-audience",
      },
      {
        id: "signin",
        title: "Sign in for other roles",
        body: "Use “Sign in” for participants, quizmasters, and admins. Your role and the competition code decide which dashboard you see.",
        target: "home-sign-in",
      },
      {
        id: "guide",
        title: "Need the full guide?",
        body: "You can replay this tour anytime with “Guide me”, or open the full User Guide for step-by-step instructions and scoring details.",
        target: "home-guide-link",
      },
    ],
  },
  login: {
    key: "login",
    steps: [
      {
        id: "role",
        title: "Choose your role",
        body: "Pick who you are: Admin, Quizmaster, Participant, or Audience. The form changes to match the role.",
        target: "login-role",
      },
      {
        id: "details",
        title: "Fill in your details",
        body: "Enter your name and the competition/session details you were given. Participants also choose a password phase (Pastor rehearsal or Quiz-day generated).",
        target: "login-form",
      },
      {
        id: "continue",
        title: "Continue to your dashboard",
        body: "Press Continue. In this demo, sign-in is stored locally on your device and takes you straight to the right page.",
        target: "login-submit",
      },
    ],
  },
  admin: {
    key: "admin",
    steps: [
      {
        id: "overview",
        title: "Admin control room",
        body: "This is the master control page. You can manage the competition, sessions, people, and safety controls from here.",
        target: "admin-header",
      },
      {
        id: "sessions",
        title: "Sessions and round setup",
        body: "Create sessions, switch the active session, edit round names/types/durations, and generate participant passwords for the selected session.",
        target: "admin-sessions",
      },
      {
        id: "controls",
        title: "Live controls and kill switches",
        body: "Use kill switches to turn sites/features on or off, change the theme, open the audience QR on stage, and trigger stage animations.",
        target: "admin-controls",
      },
      {
        id: "people",
        title: "People and reports",
        body: "Review participants, approve/reject photo requests, see issue reports from players/audience, and make manual score adjustments when needed.",
        target: "admin-people",
      },
    ],
  },
  quizmaster: {
    key: "quizmaster",
    steps: [
      {
        id: "status",
        title: "Quizmaster live console",
        body: "This screen shows the live connection, clock, and which question is currently active for the session.",
        target: "qm-header",
      },
      {
        id: "question",
        title: "Question and timer controls",
        body: "Pick a question, then use Start timer, Stop + reveal, or Next question. The timer and reveal state sync to participants, audience, and stage.",
        target: "qm-controls",
      },
      {
        id: "rounds",
        title: "Round tools",
        body: "Switch the active round type, track Pick-a-Number claims, run the 60-second rapid-fire counter, or award a 500-point bonus steal.",
        target: "qm-round-tools",
      },
      {
        id: "import",
        title: "Import questions",
        body: "Upload a .md, .docx, .pdf, or .txt question file for the active session. The importer shows a preview before replacing the session questions.",
        target: "qm-import",
      },
    ],
  },
  participant: {
    key: "participant",
    steps: [
      {
        id: "status",
        title: "Participant play screen",
        body: "This is where you answer live questions. The top shows your connection, the session, and the timer.",
        target: "participant-header",
      },
      {
        id: "question",
        title: "Answer the active question",
        body: "When the quizmaster starts a question, it appears here. Choose an option (or type your answer) and submit before time runs out.",
        target: "participant-question",
      },
      {
        id: "score",
        title: "Your score and standing",
        body: "Your points and rank for this session are shown here so you can track how you’re doing.",
        target: "participant-score",
      },
      {
        id: "help",
        title: "Profile and issue reporting",
        body: "Use “My profile” to review your details, and “Flag issues” to quietly report a problem to the organisers.",
        target: "participant-actions",
      },
    ],
  },
  "participant-profile": {
    key: "participant-profile",
    steps: [
      {
        id: "photo",
        title: "Your profile photo",
        body: "Upload a clear photo. The image is compressed before saving so it uploads faster.",
        target: "profile-photo",
      },
      {
        id: "details",
        title: "Your details",
        body: "Fill in your bio details. These can be shown on the stage intro spotlight when the admin turns those fields on.",
        target: "profile-form",
      },
      {
        id: "save",
        title: "Save your profile",
        body: "Press Save profile when you’re done. If profile editing is disabled by admin, the form will be locked.",
        target: "profile-save",
      },
    ],
  },
  audience: {
    key: "audience",
    steps: [
      {
        id: "join",
        title: "Join the audience",
        body: "Enter a display name and tap Join. You’ll get a simple audience identity for this device so you can play along.",
        target: "audience-join",
      },
      {
        id: "play",
        title: "Play along live",
        body: "When a question is live, answer here. Audience play-along is separate from competitor scoring.",
        target: "audience-play",
      },
      {
        id: "leaderboard",
        title: "See the standings",
        body: "Switch to the Leaderboard tab to see competitor standings. You can also open the full leaderboard page.",
        target: "audience-tabs",
      },
      {
        id: "report",
        title: "Report an issue",
        body: "If something looks wrong, use “Flag an issue” to send a quiet report to the organisers.",
        target: "audience-report",
      },
    ],
  },
  "audience-leaderboard": {
    key: "audience-leaderboard",
    steps: [
      {
        id: "board",
        title: "Live competitor leaderboard",
        body: "This page shows the competitor standings for the quiz. It updates as scores change.",
        target: "leaderboard-table",
      },
      {
        id: "back",
        title: "Back to play along",
        body: "Use this link to return to the audience play-along screen.",
        target: "leaderboard-back",
      },
    ],
  },
  "audience-leaderboard-competition": {
    key: "audience-leaderboard-competition",
    steps: [
      {
        id: "board",
        title: "Competition leaderboard",
        body: "This page shows the top competitors for this competition. Rankings follow points, then fastest correct response time for ties.",
        target: "leaderboard-competition",
      },
    ],
  },
};
