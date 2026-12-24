// Lightweight WebSocket client for the mpstrangers realtime server.
// Auto-reconnects with backoff, queues outbound messages until the socket
// is open, rejoins the active room after a drop or refresh to catch up on
// missed messages, and exposes a small typed event API consumed by App.tsx.
import { bumpRoomSeq, clearRoomSync, loadRoomSync, loadSessionId, saveRoomSync } from "./storage";

export type GroupRoomInfo = {
  id: string;
  label: string;
  kind: "city" | "topic";
  count: number;
};

export type GroupMember = {
  number: number;
  location: string;
  profileId: string | null;
};

export type GroupMessageData = {
  id: string;
  seq: number;
  clientMsgId: string | null;
  text: string;
  ts: number;
  senderNumber: number | null;
  senderLocation: string;
};

export type Presence = {
  online: number;
  searching: number;
  chatting: number;
  searchingChat?: number;
  searchingPlay?: number;
  searchingWorld?: number;
  waiting?: Record<string, number>;
  groups?: GroupRoomInfo[];
};

export type Branding = {
  siteName: string;
  heroLine1: string;
  heroAccent: string;
  heroLine2: string;
  heroSubtitle: string;
  accent: string;
  accent2: string;
  interestSuggestions: string[];
  howItWorks: { title: string; text: string }[];
  houseRules: { title: string; text: string }[];
  footer: string;
  onlineLabel: string;
  regionNote: string;
  sections: string[];
  // Admin-editable copy for the remaining screens (optional so older
  // saved configs still type-check; components merge over defaults).
  pageTitle?: string;
  metaDescription?: string;
  startButton?: string;
  intentChatLabel?: string;
  intentChatText?: string;
  intentDatingLabel?: string;
  intentDatingText?: string;
  areaLabel?: string;
  areaHint?: string;
  feedbackButtonLabel?: string;
  maintenanceText?: string;
  bannedText?: string;
  fullText?: string;
  searchingChat?: string;
  searchingDating?: string;
  peopleLiveLabel?: string;
  lookingNowLabel?: string;
  cancelLabel?: string;
  matchingFeedbackLabel?: string;
  matchingTips?: string[];
  datingTips?: string[];
  skipLabel?: string;
  typingLabel?: string;
  reportTitle?: string;
  reportText?: string;
  endTitleStranger?: string;
  endTitleYou?: string;
  endSubStranger?: string;
  endSubYou?: string;
  rateChatLabel?: string;
  newStrangerLabel?: string;
  homeLabel?: string;
  feedbackTitle?: string;
  feedbackPlaceholder?: string;
  feedbackSubmit?: string;
  feedbackThanks?: string;
  feedbackThanksSub?: string;
  feedbackIntro?: string;
  feedbackTypeLabel?: string;
  feedbackMessageLabel?: string;
  feedbackDoneLabel?: string;
  keepInTouchLabel?: string;
  keptLabel?: string;
  mutualKeptText?: string;
  keptTitle?: string;
  chatAgainLabel?: string;
  waitingForText?: string;
  groupsTitle?: string;
  groupsSubtitle?: string;
  joinLabel?: string;
  leaveLabel?: string;
  membersLabel?: string;
  youLabel?: string;
  groupTypingText?: string;
  groupEmptyText?: string;
  roomClosedText?: string;
  feedbackCategories?: Record<string, string>;
};

export type ServerConfig = {
  regionLock: boolean;
  allowedLocations: string[];
  defaultLocation: string;
  botFill: boolean;
  botPaused?: boolean;
  maintenance: boolean;
  botWaitMs?: number;
  graceMs?: number;
  retentionHours?: number;
  maxMessageLength?: number;
  msgRateLimit?: number;
  msgRateWindowSec?: number;
  groupsEnabled?: boolean;
  groupTopics?: string[];
  branding: Branding;
};

export type MatchMode = "chat" | "play";
export type GameKind = "tic-tac-toe" | "connect-four";
export type GameMark = "X" | "O" | "red" | "yellow";
export type GameMove = { index?: number; column?: number };

export type GameState = {
  kind: GameKind;
  cells: (GameMark | null)[];
  status: "playing" | "won" | "draw";
  turn: "you" | "partner" | null;
  yourMark: GameMark;
  winnerMark: GameMark | null;
  winningCells: number[];
  scores: { you: number; partner: number; draws: number };
};

export const WORLD_LOCATION = "Around the world";

export function isWorldLocation(location: string) {
  const value = (location || "").trim().toLowerCase().replace(/\s+/g, " ");
  return value === WORLD_LOCATION.toLowerCase() || value === "world" || value === "global" || value === "__world__";
}

export function gameLabel(game: GameKind | null | undefined) {
  return game === "connect-four" ? "Connect Four" : "Tic-Tac-Toe";
}

export type SyncedMessage = {
  from: "you" | "partner";
  id: string;
  seq: number;
  clientMsgId: string | null;
  text: string;
  ts: number;
  status: string;
};

export type ServerMessage =
  | { type: "welcome"; id: string; config: ServerConfig }
  | { type: "config"; config: ServerConfig }
  | { type: "presence"; presence: Presence }
  | { type: "searching" }
  | {
      type: "matched";
      roomId: string;
      partner: { id: string; profileId?: string | null; number: number; health?: "good" | "mixed" | "bad" | null };
      mode: MatchMode;
      game: GameKind | null;
      pool: string;
      location: string;
      myFavorite?: boolean;
      mutualKept?: boolean;
    }
  | { type: "rejoined"; roomId: string; partner: { id: string; profileId?: string | null; number: number; health?: "good" | "mixed" | "bad" | null } | null; mode: MatchMode; pool: string; location: string; messages: SyncedMessage[]; reactions?: Record<string, { mine: string | null; theirs: string | null }>; myFavorite?: boolean; mutualKept?: boolean; lastSeq: number }
  | { type: "rejoinFailed"; roomId: string }
  | { type: "msg"; from: "partner"; id?: string; seq?: number; roomId?: string; clientMsgId?: string | null; text: string; ts: number; status?: string }
  | { type: "msgAck"; clientMsgId: string | null; id: string; seq: number; roomId: string; ts: number; status: string }
  | { type: "msgStatus"; seq: number; status: string }
  | { type: "typing"; value: boolean }
  | { type: "partnerLeft" }
  | { type: "ratingAck"; value: number; partnerHealth?: "good" | "mixed" | "bad" | null }
  | { type: "partnerAway"; graceMs: number }
  | { type: "partnerBack" }
  | { type: "gameState"; game: GameState }
  | { type: "gameInvite"; game: GameKind }
  | { type: "gameInviteSent"; game: GameKind }
  | { type: "gameDeclined"; game: GameKind }
  | { type: "gameInviteCancelled" }
  | { type: "gameClosed" }
  | { type: "rejected"; reason: "region-locked" | "banned" | "maintenance" | "full" }
  | { type: "reaction"; roomId: string; seq: number; mine: string | null; theirs: string | null }
  | { type: "favoriteChanged"; profileId: string; mine: boolean; mutual: boolean }
  | { type: "groupJoined"; groupId: string; label: string; kind: string; roomId: string; you: { number: number; location: string }; members: GroupMember[]; messages: GroupMessageData[]; reactions: { seq: number; number: number; emoji: string }[]; myFavorites?: string[] }
  | { type: "groupMsg"; groupId: string; roomId: string; msg: GroupMessageData }
  | { type: "groupMsgAck"; groupId: string; clientMsgId: string | null; id: string; seq: number; ts: number }
  | { type: "groupPresence"; groupId: string; members: GroupMember[] }
  | { type: "groupTyping"; groupId: string; number: number; value: boolean }
  | { type: "groupReaction"; roomId: string; seq: number; byNumber: number; reactions: { seq: number; number: number; emoji: string }[] }
  | { type: "groupClosed"; groupId: string }
  | { type: "groupError"; message: string }
  | { type: "error"; message: string };

type Listener = (msg: ServerMessage) => void;
type StatusListener = (s: "connecting" | "open" | "closed") => void;

function configuredBackendUrl(): string | null {
  // Priority: runtime config.js (window.__MPSTRANGERS_WS_URL__) so a static
  // upload can point at the Node backend without a rebuild, then the
  // build-time VITE_REALTIME_URL env var, then same-origin (local dev and
  // single-server deployments).
  const win = window as unknown as { __MPSTRANGERS_WS_URL__?: string };
  const raw = (win.__MPSTRANGERS_WS_URL__ || import.meta.env.VITE_REALTIME_URL || "").trim();
  return raw ? raw.replace(/\/$/, "") : null;
}

function wsUrl() {
  const configured = configuredBackendUrl();
  if (configured) {
    if (/^wss?:\/\//i.test(configured)) {
      return /^wss?:\/\/[^/]+$/i.test(configured) ? `${configured}/ws` : configured;
    }
    if (/^https?:\/\//i.test(configured)) {
      const wsBase = configured.replace(/^http/, "ws");
      return /^wss?:\/\/[^/]+$/i.test(wsBase) ? `${wsBase}/ws` : wsBase;
    }
    return `wss://${configured}/ws`;
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const pathname = window.location.pathname || "/";
  const directory = pathname.endsWith("/") ? pathname : pathname.slice(0, pathname.lastIndexOf("/") + 1);
  const path = directory === "/" ? "/ws" : `${directory}ws`;
  return `${proto}//${window.location.host}${path}`;
}

class Realtime {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<StatusListener>();
  private outbox: string[] = [];
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private location = "";
  private mode: MatchMode = "chat";
  private game: GameKind | null = null;
  private alive = false;
  private wantSearch = false;
  private sessionId = loadSessionId();
  // The first rejoin after a full page load asks for the whole room history
  // (the in-memory transcript is gone); later reconnects in the same page
  // session ask only for messages after the stored cursor.
  private freshRejoin = true;

  noteSeq(roomId: string | undefined, seq: number | undefined) {
    if (roomId && seq !== undefined) bumpRoomSeq(roomId, seq);
  }

  clearSyncedRoom() {
    clearRoomSync();
  }

  status: "connecting" | "open" | "closed" = "connecting";

  on(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onStatus(fn: StatusListener) {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => this.statusListeners.delete(fn);
  }

  private setStatus(s: "connecting" | "open" | "closed") {
    this.status = s;
    this.statusListeners.forEach((l) => l(s));
  }

  private emit(m: ServerMessage) {
    this.listeners.forEach((l) => l(m));
  }

  connect(location: string, mode: MatchMode = this.mode, game: GameKind | null = this.game) {
    this.location = location;
    this.mode = mode;
    this.game = game;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) this.send(this.hello());
      return;
    }
    this.alive = true;
    this.setStatus("connecting");
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl());
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      if (this.retryTimer) {
        clearTimeout(this.retryTimer);
        this.retryTimer = null;
      }
      this.setStatus("open");
      this.send(this.hello());
      // Rejoin the active room before replaying queued frames so the server
      // attaches this socket to the room first, then answer with every
      // message newer than our stored cursor (full history on first load).
      const sync = loadRoomSync();
      if (sync?.roomId) {
        const lastSeq = this.freshRejoin ? 0 : sync.lastSeq;
        this.freshRejoin = false;
        this.send({ type: "rejoin", roomId: sync.roomId, lastSeq });
      }
      const out = this.outbox;
      this.outbox = [];
      const hasQueuedSearch = out.some((m) => m.includes('"type":"start"') || m.includes('"type":"skip"'));
      out.forEach((m) => {
        try {
          ws.send(m);
        } catch {}
      });
      // If the tab was searching when the network dropped, resume that search
      // on the fresh socket instead of leaving the matching screen stuck.
      if (this.wantSearch && !hasQueuedSearch && !sync?.roomId) {
        this.send({ type: "start", location: this.location, mode: this.mode, game: this.game });
      }
    };
    ws.onmessage = (ev) => {
      try {
        const m = JSON.parse(ev.data as string) as ServerMessage;
        if (m.type === "matched" || m.type === "rejected") this.wantSearch = false;
        if (m.type === "searching") this.wantSearch = true;
        if (m.type === "matched") saveRoomSync({ roomId: m.roomId, lastSeq: 0 });
        if (m.type === "rejoined") {
          this.wantSearch = false;
          this.freshRejoin = false;
          saveRoomSync({ roomId: m.roomId, lastSeq: m.lastSeq });
        }
        if (m.type === "msg") this.noteSeq(m.roomId, m.seq);
        if (m.type === "msgAck") this.noteSeq(m.roomId, m.seq);
        if (m.type === "rejoinFailed" || m.type === "partnerLeft") clearRoomSync();
        this.emit(m);
      } catch {
        /* ignore malformed frames */
      }
    };
    ws.onclose = () => {
      this.setStatus("closed");
      this.ws = null;
      if (this.alive) this.scheduleReconnect();
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch {}
    };
  }

  private hello() {
    return {
      type: "hello",
      sessionId: this.sessionId,
      location: this.location,
      mode: this.mode,
      game: this.game,
      language: typeof navigator !== "undefined" ? navigator.language : "",
      timezone: typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone || "" : "",
    };
  }

  private scheduleReconnect() {
    if (!this.alive) return;
    const baseDelay = Math.min(5000, 500 * 2 ** this.retry);
    const delay = Math.round(baseDelay * (0.75 + Math.random() * 0.5));
    this.retry++;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.connect(this.location, this.mode, this.game), delay);
  }

  private send(obj: Record<string, unknown>) {
    const data = JSON.stringify(obj);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(data);
    } else if (obj.type !== "hello" && obj.type !== "typing") {
      // Queue durable actions. Typing state is transient and not worth replaying.
      this.outbox.push(data);
      if (this.outbox.length > 100) this.outbox.shift();
    }
  }

  setSelection(location: string, mode: MatchMode = this.mode, game: GameKind | null = this.game) {
    this.location = location;
    this.mode = mode;
    this.game = game;
    this.send(this.hello());
  }

  setLocation(location: string, mode: MatchMode = this.mode, game: GameKind | null = this.game) {
    this.setSelection(location, mode, game);
  }

  start(location: string, mode: MatchMode = this.mode, game: GameKind | null = this.game, targetProfile: string | null = null) {
    this.location = location;
    this.mode = mode;
    this.game = game;
    this.wantSearch = true;
    this.send({ type: "start", location, mode, game, targetProfile });
  }

  cancel() {
    this.wantSearch = false;
    clearRoomSync();
    this.send({ type: "cancel" });
  }

  skip() {
    this.wantSearch = true;
    clearRoomSync();
    this.send({ type: "skip" });
  }

  message(text: string, clientMsgId?: string) {
    this.send({ type: "msg", text, clientMsgId: clientMsgId ?? null });
  }

  msgRead(seq: number) {
    this.send({ type: "msgRead", seq });
  }

  block() {
    this.send({ type: "block" });
  }

  rate(value: number) {
    this.send({ type: "rate", value });
  }

  typing(value: boolean) {
    this.send({ type: "typing", value });
  }

  report(reason: string, partnerNumber: number) {
    this.send({ type: "report", reason, partnerNumber });
  }

  react(roomId: string, seq: number, emoji: string) {
    this.send({ type: "react", roomId, seq, emoji });
  }

  favorite(profileId?: string | null) {
    this.send({ type: "favorite", profileId: profileId ?? null });
  }

  joinGroup(groupId: string) {
    this.send({ type: "joinGroup", groupId });
  }

  leaveGroup() {
    this.send({ type: "leaveGroup" });
  }

  groupMessage(text: string, clientMsgId: string) {
    this.send({ type: "groupMsg", text, clientMsgId });
  }

  groupTyping(value: boolean) {
    this.send({ type: "groupTyping", value });
  }

  gameInvite(game: GameKind) {
    this.game = game;
    this.send({ type: "gameInvite", game });
  }

  gameAccept(game: GameKind) {
    this.game = game;
    this.send({ type: "gameAccept", game });
  }

  gameDecline() {
    this.send({ type: "gameDecline" });
  }

  gameInviteCancel() {
    this.send({ type: "gameInviteCancel" });
  }

  gameMove(move: GameMove) {
    this.send({ type: "gameMove", ...move });
  }

  gameRestart() {
    this.send({ type: "gameRestart" });
  }

  gameClose() {
    this.send({ type: "gameClose" });
  }

  reconnectNow() {
    if (!this.alive) this.alive = true;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.connect(this.location, this.mode, this.game);
  }

  destroy() {
    this.alive = false;
    this.wantSearch = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    try {
      this.ws?.close();
    } catch {}
    this.ws = null;
  }
}

export const realtime = new Realtime();
