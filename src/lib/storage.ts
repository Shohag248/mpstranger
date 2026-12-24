export type Stats = {
  strangersMet: number;
  messagesSent: number;
  messagesReceived: number;
  chatsEnded: number;
  secondsChatted: number;
};

const STATS_KEY = "twostrangers.stats.v1";
const INTERESTS_KEY = "twostrangers.interests.v1";
const SOUND_KEY = "twostrangers.sound.v1";
const REPORTS_KEY = "twostrangers.reports.v1";
const MODE_KEY = "mpstrangers.mode.v1";
const GAME_KEY = "mpstrangers.game.v1";
const SESSION_KEY = "mpstrangers.session.v1";
const ROOM_SYNC_KEY = "mpstrangers.roomSync.v1";

const DEFAULT_STATS: Stats = {
  strangersMet: 0,
  messagesSent: 0,
  messagesReceived: 0,
  chatsEnded: 0,
  secondsChatted: 0,
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...(fallback as object), ...(JSON.parse(raw) as object) } as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: no-op */
  }
}

export const loadStats = (): Stats => read(STATS_KEY, DEFAULT_STATS);
export const saveStats = (s: Stats) => write(STATS_KEY, s);

export const loadInterests = (): string[] => {
  try {
    const raw = localStorage.getItem(INTERESTS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string").slice(0, 12) : [];
  } catch {
    return [];
  }
};
export const saveInterests = (list: string[]) => write(INTERESTS_KEY, list.slice(0, 12));

export const loadSound = (): boolean => {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
};
export const saveSound = (on: boolean) => {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* no-op */
  }
};

export type StoredIntent = "chat" | "dating";
const INTENT_KEY = "mpstrangers.intent.v1";
export const loadIntent = (): StoredIntent => {
  try {
    return localStorage.getItem(INTENT_KEY) === "dating" ? "dating" : "chat";
  } catch {
    return "chat";
  }
};
export const saveIntent = (intent: StoredIntent) => {
  try {
    localStorage.setItem(INTENT_KEY, intent);
  } catch {}
};

export type StoredMode = "chat" | "play";
export type StoredGame = "tic-tac-toe" | "connect-four";

export const loadMode = (): StoredMode => {
  try {
    return localStorage.getItem(MODE_KEY) === "play" ? "play" : "chat";
  } catch {
    return "chat";
  }
};

export const saveMode = (mode: StoredMode) => {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {}
};

export const loadGame = (): StoredGame => {
  try {
    return localStorage.getItem(GAME_KEY) === "connect-four" ? "connect-four" : "tic-tac-toe";
  } catch {
    return "tic-tac-toe";
  }
};

export const saveGame = (game: StoredGame) => {
  try {
    localStorage.setItem(GAME_KEY, game);
  } catch {}
};

// Anonymous identity: a random UUID generated on first visit and kept in
// localStorage. It ties this browser to its active room across refreshes
// and dropped connections, without any registration or real identity.
export function newId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  } catch {}
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export const loadSessionId = (): string => {
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = newId();
    localStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return newId();
  }
};

export type RoomSync = { roomId: string; lastSeq: number };

export const loadRoomSync = (): RoomSync | null => {
  try {
    const raw = localStorage.getItem(ROOM_SYNC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoomSync;
    if (parsed && typeof parsed.roomId === "string" && parsed.roomId) {
      return { roomId: parsed.roomId, lastSeq: Number.isFinite(parsed.lastSeq) ? parsed.lastSeq : 0 };
    }
    return null;
  } catch {
    return null;
  }
};

export const saveRoomSync = (sync: RoomSync) => write(ROOM_SYNC_KEY, sync);

export const clearRoomSync = () => {
  try {
    localStorage.removeItem(ROOM_SYNC_KEY);
  } catch {}
};

// Advance the stored catch-up cursor, never moving it backwards.
export const bumpRoomSeq = (roomId: string, seq: number) => {
  if (!roomId || !Number.isFinite(seq)) return;
  const current = loadRoomSync();
  if (current && current.roomId === roomId && current.lastSeq >= seq) return;
  saveRoomSync({ roomId, lastSeq: seq });
};

export type Report = { strangerNumber: number; reason: string; note?: string; at: number };
export const loadReports = (): Report[] => {
  try {
    const raw = localStorage.getItem(REPORTS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
};
export const addReport = (r: Report) => write(REPORTS_KEY, [...loadReports(), r]);

// People this visitor chose to keep in touch with: mutual favorites can be
// re-matched on demand from the home screen ("Chat again").
export type KeptEntry = { profileId: string; label: string; location: string; at: number };
const KEPT_KEY = "mpstrangers.kept.v1";
export const loadKept = (): KeptEntry[] => {
  try {
    const raw = localStorage.getItem(KEPT_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((e) => e && typeof e.profileId === "string" && e.profileId)
      .map((e) => ({
        profileId: e.profileId as string,
        label: typeof e.label === "string" ? e.label : "Stranger",
        location: typeof e.location === "string" ? e.location : "",
        at: Number.isFinite(e.at) ? e.at : 0,
      }))
      .slice(-50);
  } catch {
    return [];
  }
};
export const saveKept = (list: KeptEntry[]) => write(KEPT_KEY, list.slice(-50));
