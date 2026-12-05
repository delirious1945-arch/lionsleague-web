export const WEIHNACHTSFEIER_EVENT_ID = 'weihnachtsfeier-2026-12-11';
export const EVENT_OPPONENT_COOLDOWN = 5;

export const WEIHNACHTSFEIER_PARTICIPANTS = [
  'André Rathje',
  'Dirk Ostermann',
  'Jens Goltermann',
  'Karen Schulz',
  'Karsten Kohnert',
  'Kevin Emde',
  'Martin Thomas',
  'Martin Wolnik',
  'Michael Jochen',
  'Michael Kranz',
  'Sebastian Kirste',
] as const;

const NAME_ALIASES: Record<string, string> = {
  'jens goldermann': 'Jens Goltermann',
  'jens goltermann': 'Jens Goltermann',
  'carsten konert': 'Karsten Kohnert',
  'karsten konert': 'Karsten Kohnert',
  'karsten kohnert': 'Karsten Kohnert',
  'andre rathje': 'André Rathje',
  'andré rathje': 'André Rathje',
};

const COMPUTER_NAMES = new Set([
  'computer',
  'bot',
  'ki',
  'cpu',
  'ai',
  'gast',
  'gastspieler',
]);

export function normalizeEventPlayerName(rawName: string): string {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (NAME_ALIASES[lower]) {
    return NAME_ALIASES[lower];
  }
  const canonical = WEIHNACHTSFEIER_PARTICIPANTS.find((p) => p.toLowerCase() === lower);
  return canonical || trimmed;
}

export function isComputerOrInvalidName(name: string): boolean {
  const clean = name.trim().toLowerCase();
  if (!clean) return true;
  if (COMPUTER_NAMES.has(clean)) return true;
  if (clean.startsWith('computer') || clean.startsWith('bot ') || clean.startsWith('ki ')) {
    return true;
  }
  return false;
}

export interface EventLeaderboardEntry {
  rank: number;
  name: string;
  wins: number;
  gamesPlayed: number;
  losses: number;
  winRate: number;
  lastWinAt: string | null;
  lastWinGame: string | null;
}

export interface EventRecentMatch {
  id: number;
  gameType: string;
  gameTitle: string;
  boardId: string | null;
  isTeamGame: boolean;
  participants: string[];
  winners: string[];
  summary: string | null;
  createdAt: string;
}

export interface EventLeaderboardResponse {
  eventId: string;
  cooldownGames: number;
  leaderboard: EventLeaderboardEntry[];
  recentMatches: EventRecentMatch[];
  totalMatches: number;
}
