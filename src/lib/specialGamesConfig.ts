export type SpecialGameId =
  | 'tannenbaum'
  | 'adventskalender'
  | 'dartsgolf'
  | 'dartsrally'
  | 'cricket'
  | 'connect4';

export interface SpecialGameDefinition {
  id: SpecialGameId;
  name: string;
  description: string;
  meta: string;
  image: string;
  route: string;
  defaultEnabled: boolean;
}

export const SPECIAL_GAMES_STORAGE_KEY = 'lions_special_games_release_v2';

export const SPECIAL_GAMES_CATALOG: SpecialGameDefinition[] = [
  {
    id: 'tannenbaum',
    name: 'Lions Tannenbaum',
    description: 'Trefft gemeinsam die leuchtenden Felder am Baum.',
    meta: 'TEAM',
    image: '/images/arena/lions-tannenbaum.png',
    route: '/special/tannenbaum',
    defaultEnabled: true,
  },
  {
    id: 'adventskalender',
    name: 'Der verflixte Adventskalender',
    description: 'Öffnet mit jedem Treffer ein neues Türchen.',
    meta: 'GESCHICK',
    image: '/images/arena/adventskalender.png',
    route: '/special/adventskalender',
    defaultEnabled: true,
  },
  {
    id: 'dartsgolf',
    name: 'Lions Darts-Golf',
    description: 'Spielt 9 oder 18 Löcher mit möglichst wenigen Würfen.',
    meta: 'GESCHICK',
    image: '/images/arena/darts-golf.png',
    route: '/special/dartsgolf',
    defaultEnabled: true,
  },
  {
    id: 'dartsrally',
    name: 'Darts Rally',
    description: 'Fahrt mit Treffern als Erste über die Ziellinie.',
    meta: '2–8 SPIELER',
    image: '/images/arena/darts-rally.png',
    route: '/special/dartsrally',
    defaultEnabled: true,
  },
  {
    id: 'cricket',
    name: 'Darts Cricket',
    description: 'Schließt 15–20 & Bull mit 3 Marks und sammelt Punkte.',
    meta: 'TAKTIK',
    image: '/images/arena/darts-cricket.webp',
    route: '/special/cricket',
    defaultEnabled: true,
  },
  {
    id: 'connect4',
    name: 'Darts Connect 4',
    description: '4 Chips in einer Reihe im 7×6 Gitter mit Zahlenwechsel.',
    meta: '2 SPIELER',
    image: '/images/arena/darts-connect4.webp',
    route: '/special/connect4',
    defaultEnabled: true,
  },
];

export function getDefaultEnabledMap(): Record<SpecialGameId, boolean> {
  const map = {} as Record<SpecialGameId, boolean>;
  for (const game of SPECIAL_GAMES_CATALOG) {
    map[game.id] = game.defaultEnabled;
  }
  return map;
}

export function loadEnabledMap(): Record<SpecialGameId, boolean> {
  const defaults = getDefaultEnabledMap();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(SPECIAL_GAMES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<SpecialGameId, unknown>>;
    const result = { ...defaults };
    for (const game of SPECIAL_GAMES_CATALOG) {
      if (typeof parsed[game.id] === 'boolean') {
        result[game.id] = parsed[game.id] as boolean;
      }
    }
    return result;
  } catch {
    return defaults;
  }
}
