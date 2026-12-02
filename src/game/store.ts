import { CARD_MAP, OPPONENTS, STARTER_DECK } from './cards';
import { canExplore, SHORE_FINDS, type ShoreFind } from './exploration';

const KEY = 'tidal-triad-save-v1';

export interface Save {
  collection: string[]; // playable copies, duplicates allowed
  seen: string[]; // permanent binder archive, even after a card is lost
  defeated: string[];
  visited: string[];
  wins: number;
  losses: number;
}

export type MatchMode = 'stake' | 'tutorial' | 'free';
export type MatchResult = 'win' | 'lose' | 'draw';

const freshSave = (): Save => ({
  collection: [...STARTER_DECK],
  seen: [...STARTER_DECK],
  defeated: [],
  visited: [],
  wins: 0,
  losses: 0,
});

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** Migrates earlier saves while refusing corrupt or removed card ids. */
export function normalizeSave(value: unknown): Save {
  if (!value || typeof value !== 'object') return freshSave();
  const raw = value as Record<string, unknown>;
  const collection = strings(raw.collection).filter((id) => Boolean(CARD_MAP[id]));
  const validOpponents = new Set(OPPONENTS.map((o) => o.id));
  const validFinds = new Set(SHORE_FINDS.map((find) => find.id));
  const defeated = [...new Set(strings(raw.defeated).filter((id) => validOpponents.has(id)))];
  const visited = [...new Set(strings(raw.visited).filter((id) => validFinds.has(id)))];

  // Never let a damaged or unlucky save strand the player without a five-card hand.
  for (const id of STARTER_DECK) {
    if (collection.length >= 5) break;
    if (!collection.includes(id)) collection.push(id);
  }

  const seen = [...new Set([
    ...strings(raw.seen).filter((id) => Boolean(CARD_MAP[id])),
    ...collection,
    ...SHORE_FINDS.filter((find) => visited.includes(find.id)).map((find) => find.rewardId),
  ])];
  const count = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;

  return { collection, seen, defeated, visited, wins: count(raw.wins), losses: count(raw.losses) };
}

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalizeSave(JSON.parse(raw)) : freshSave();
  } catch {
    return freshSave();
  }
}

export function persist(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* Browsers with blocked storage still allow this session to be played. */ }
}

export function resetSave(): Save {
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
  return freshSave();
}

/** Visiting a shore yields one card. A lost find can be recovered, not farmed. */
export function claimFind(save: Save, find: ShoreFind): Save {
  const stop = SHORE_FINDS.find((item) => item.id === find.id);
  if (!stop || !canExplore(stop, save.defeated)) return save;
  if (save.visited.includes(stop.id) && save.collection.includes(stop.rewardId)) return save;
  return {
    ...save,
    collection: [...save.collection, stop.rewardId],
    seen: [...new Set([...save.seen, stop.rewardId])],
    visited: [...new Set([...save.visited, stop.id])],
  };
}

export function recordMatch(
  save: Save,
  result: MatchResult,
  mode: MatchMode,
  opponentId: string,
  takenId?: string,
  lostId?: string,
): Save {
  const next: Save = {
    ...save,
    collection: [...save.collection],
    seen: [...save.seen],
    defeated: [...save.defeated],
  };

  if (result === 'win') {
    next.wins++;
    if ((mode === 'stake' || mode === 'tutorial') && takenId && CARD_MAP[takenId]) {
      next.collection.push(takenId);
      next.seen = [...new Set([...next.seen, takenId])];
    }
    if (mode === 'stake' && OPPONENTS.some((o) => o.id === opponentId)) {
      next.defeated = [...new Set([...next.defeated, opponentId])];
    }
  } else if (result === 'lose') {
    next.losses++;
    if (mode === 'stake' && lostId) {
      const index = next.collection.indexOf(lostId);
      if (index >= 0) {
        next.collection.splice(index, 1);
        // The village lends a basic card if losing would leave fewer than five.
        if (next.collection.length < 5) next.collection.push('fin1');
      }
    }
  }
  return next;
}
