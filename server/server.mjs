// ---------------------------------------------------------------------------
// mpstrangers: real-time matchmaking, presence, games and moderation server
// Serves the built single-file frontend, a WebSocket chat endpoint (/ws),
// and a small REST API for the admin panel (/api/admin/*).
// ---------------------------------------------------------------------------
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomInt, randomUUID } from "node:crypto";
import os from "node:os";
import zlib from "node:zlib";
import { WebSocketServer } from "ws";
import { botGreeting, botReply, botShouldLeave, botBye, detectBotLanguage } from "./bot.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, "..", "dist", "index.html");
const DATA_DIR = process.env.DATA_DIR || __dirname;
const DATA = path.join(DATA_DIR, "data.json");
const CHAT_DATA = path.join(DATA_DIR, "chatstore.json");

const PORT = Number(process.env.PORT) || 3000;
const MATCH_TICK_MS = 400; // fast pairing sync (indexed queues keep this cheap)
const PRESENCE_DEBOUNCE_MS = 100;
const HEARTBEAT_MS = 25_000;
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_WS_PAYLOAD_BYTES = 16 * 1024;
const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// persistence
// ---------------------------------------------------------------------------
const DEFAULT_CONFIG = {
  adminPassword: "meherpur-admin",
  regionLock: true,
  allowedLocations: ["Meherpur", "Europe", "Bangladesh"],
  defaultLocation: "Meherpur",
  botFill: true,
  botPaused: false,
  maintenance: false,
  groupsEnabled: true,
  groupTopics: ["Music", "Gaming", "Movies", "Tech", "Study together", "Late night talks", "Language practice", "Football"],
  botWaitMs: 8000,
  graceMs: 30000,
  retentionHours: 24,
  maxMessageLength: 2000,
  msgRateLimit: 15,
  msgRateWindowSec: 5,
  branding: {
    siteName: "mpstrangers",
    heroLine1: "Two",
    heroAccent: "strangers",
    heroLine2: "One conversation.",
    heroSubtitle: "Get dropped into a live chat with someone random. No profiles, no followers. Just one real conversation. Chats are kept for 24 hours so a refresh can reconnect you, then they are deleted automatically.",
    accent: "#a855f7",
    accent2: "#d946ef",
    interestSuggestions: ["music", "games", "anime", "memes", "travel", "art", "books", "food", "night owls", "tech"],
    howItWorks: [
      { title: "Say your area", text: "Pick your area so we match you with someone nearby." },
      { title: "Get matched live", text: "We drop you into a real-time chat with one other person." },
      { title: "Talk, then let it go", text: "Your chat is saved for 24 hours so a dropped connection can reconnect you. After that it is deleted automatically. No traces, no feed." },
    ],
    houseRules: [
      { title: "Be decent", text: "No hate, no harassment, no creepy stuff. 18+ only." },
      { title: "Stay real", text: "No spam, no links, no trying to record people." },
      { title: "Respect the exit", text: "If it's awkward, leave. The chat ends for both." },
    ],
    footer: "a love letter to random conversations · 18+ · be decent · chats auto-delete after 24 hours",
    onlineLabel: "online now",
    regionNote: "This chat is currently open to a specific area only. Pick that area below to join.",
    sections: ["hero", "groups", "howItWorks", "houseRules", "footer"],
    // Everything below is admin-editable copy for the remaining screens.
    pageTitle: "mpstrangers: anonymous chat with a random stranger",
    metaDescription: "Get dropped into a chat with a random stranger from anywhere on earth. No names, no history, no traces. Say hi and vanish when you're done.",
    startButton: "Start",
    intentChatLabel: "Chat",
    intentChatText: "Just talk with a random stranger.",
    intentDatingLabel: "Dating",
    intentDatingText: "Meet someone new. Still anonymous, still instant.",
    areaLabel: "Your area",
    areaHint: "(used to match you nearby, or choose the world)",
    feedbackButtonLabel: "Report a problem or suggest an improvement",
    maintenanceText: "We're temporarily closed for maintenance. Check back soon.",
    bannedText: "You've been blocked from this chat.",
    fullText: "We're at capacity right now. Try again in a bit.",
    searchingChat: "Looking for someone in {area}...",
    searchingDating: "Looking for your match in {area}...",
    peopleLiveLabel: "people live",
    lookingNowLabel: "looking right now",
    cancelLabel: "Cancel",
    matchingFeedbackLabel: "Connection problem? Tell the admin",
    matchingTips: [
      "Tip: strangers love an opener like “what's your most useless talent?”",
      "Tip: “hot take: pineapple on pizza” starts wars (friendly ones).",
      "Tip: ask what song they'd put on a mixtape about today.",
      "Reminder: never share personal info. Mystery is the whole point.",
      "Tip: “what's keeping you up tonight?” works at any hour.",
      "Fun fact: most conversations last under 5 minutes. Make yours count.",
      "Tip: skip is one tap away. Never settle for a boring chat.",
      "Reminder: there's a human on the other side. Be kind.",
    ],
    datingTips: [
      "Tip: a warm hello beats a pickup line every time.",
      "Tip: ask about their day, their city, their favorite song.",
      "Reminder: keep it kind and keep personal details private.",
    ],
    skipLabel: "Skip",
    typingLabel: "Stranger is typing",
    reportTitle: "Report this stranger?",
    reportText: "Stranger #{number} · the chat ends immediately and you'll get a new one.",
    endTitleStranger: "Stranger has disconnected.",
    endTitleYou: "You ended the chat.",
    endSubStranger: "That is the nature of strangers. They come and go. Ready for the next one?",
    endSubYou: "No hard feelings. There are plenty more strangers out there.",
    rateChatLabel: "How was this chat?",
    newStrangerLabel: "New stranger",
    homeLabel: "Home",
    feedbackTitle: "Report a website problem",
    feedbackPlaceholder: "Example: on my phone the matching screen took a long time to connect this evening...",
    feedbackSubmit: "Send to admin",
    feedbackThanks: "Thanks, your feedback reached the admin.",
    feedbackThanksSub: "Bug reports like this are how the site gets faster and more reliable.",
    feedbackIntro: "Sent directly to the admin to help improve the website. This is separate from reporting a stranger in chat.",
    feedbackTypeLabel: "Type",
    feedbackMessageLabel: "What happened, or what would you improve?",
    feedbackDoneLabel: "Done",
    keepInTouchLabel: "Keep in touch",
    keptLabel: "Kept in touch",
    mutualKeptText: "You both kept in touch. Find each other anytime under Kept matches on the home page.",
    keptTitle: "Kept in touch",
    chatAgainLabel: "Chat again",
    waitingForText: "Waiting for Stranger #{number}...",
    groupsTitle: "Group rooms",
    groupsSubtitle: "Jump into a city or topic room and talk with everyone there live.",
    joinLabel: "Join",
    leaveLabel: "Leave",
    membersLabel: "members",
    youLabel: "You",
    groupTypingText: "#{number} is typing",
    groupEmptyText: "Be the first to say hi.",
    roomClosedText: "This room was closed by the admin.",
    feedbackCategories: {
      bug: "Bug or something broken",
      connection: "Connection problem",
      slow: "Slow or laggy",
      suggestion: "Suggestion to improve the site",
      other: "Other",
    },
  },
};

let config = { ...DEFAULT_CONFIG };
let reports = [];
let banned = [];
let profiles = {};
let feedback = [];
const feedbackLastByIp = new Map();

// Keep all published copy free of em dashes, including older saved backups.
function stripEmDashes(value) {
  if (typeof value === "string") {
    return value
      .replace(/\s*\u2014\s*/g, ". ")
      .replace(/\s+([,.!?;:])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  if (Array.isArray(value)) return value.map(stripEmDashes);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, stripEmDashes(v)]));
  }
  return value;
}

function cleanBranding(branding) {
  return stripEmDashes(branding || {});
}

// ---------------------------------------------------------------------------
// installation identity (stable per deployment: used for portable backups
// that can be transferred to a new domain / host later)
// ---------------------------------------------------------------------------
function getMac() {
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const n of ifaces[name] || []) {
        if (!n.internal && n.mac && n.mac !== "00:00:00:00:00:00") return n.mac;
      }
    }
  } catch {}
  return "unknown";
}

// install carries a stable id (and the host MAC as a hardware fingerprint).
// Everything we persist is keyed under it, so the whole data file can later be
// moved to a different domain or server without losing identity/settings.
let install = { id: "", mac: "", createdAt: "", domain: "" };
function ensureInstall() {
  if (!install.id) {
    install.id = "ts-" + randomUUID().slice(0, 8);
    install.mac = getMac();
    install.createdAt = new Date().toISOString();
    if (!install.domain) install.domain = process.env.PUBLIC_DOMAIN || "";
  }
}

function load() {
  try {
    const raw = fs.readFileSync(DATA, "utf8");
    const data = JSON.parse(raw);
    const saved = data.config || {};
    config = {
      ...DEFAULT_CONFIG,
      ...saved,
      branding: cleanBranding({ ...DEFAULT_CONFIG.branding, ...(saved.branding || {}) }),
    };
    // migrate legacy single-location shape
    if (!Array.isArray(config.allowedLocations) || config.allowedLocations.length === 0) {
      const legacy = saved.allowedLocation || DEFAULT_CONFIG.defaultLocation;
      config.allowedLocations = [legacy];
    }
    if (!Array.isArray(config.branding.sections) || config.branding.sections.length === 0) {
      config.branding.sections = DEFAULT_CONFIG.branding.sections;
    }
    if (!Array.isArray(config.groupTopics) || config.groupTopics.length === 0) {
      config.groupTopics = [...DEFAULT_CONFIG.groupTopics];
    }
    if (Array.isArray(config.branding.sections) && !config.branding.sections.includes("groups")) {
      const heroIdx = config.branding.sections.indexOf("hero");
      config.branding.sections.splice(heroIdx >= 0 ? heroIdx + 1 : config.branding.sections.length, 0, "groups");
    }
    if (typeof config.groupsEnabled !== "boolean") config.groupsEnabled = true;
    reports = Array.isArray(data.reports) ? data.reports : [];
    banned = Array.isArray(data.banned) ? data.banned : [];
    profiles = {};
    const savedProfiles = Array.isArray(data.profiles) ? data.profiles : Object.values(data.profiles || {});
    for (const rec of savedProfiles) if (rec && typeof rec.id === "string" && rec.id) profiles[rec.id] = rec;
    feedback = Array.isArray(data.feedback) ? data.feedback : [];
    install = data.install || install;
  } catch {
    // first run: keep defaults
  }
  ensureInstall();
}
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const tmp = `${DATA}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ install, config, reports, banned, profiles, feedback }, null, 2));
      fs.renameSync(tmp, DATA);
    } catch (e) {
      console.error("save failed", e);
    }
  }, 250);
  saveTimer.unref?.();
}
load();
// Deployment env vars seed runtime settings (admin panel can change them later;
// env values, when set, win on every restart).
if (process.env.ADMIN_PASSWORD) config.adminPassword = process.env.ADMIN_PASSWORD;
if (process.env.DISCONNECT_GRACE_MS) config.graceMs = clampInt(process.env.DISCONNECT_GRACE_MS, 1000, 120000, 30000);
save();

function clampInt(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
function graceMs() { return clampInt(config.graceMs, 1000, 120000, 30000); }
function retentionMs() { return clampInt(config.retentionHours, 1, 720, 24) * 3600000; }
function botWaitMs() { return clampInt(config.botWaitMs, 1000, 120000, 8000); }

// ---------------------------------------------------------------------------
// in-memory runtime state
// ---------------------------------------------------------------------------
/** @type {Map<string, any>} */
const clients = new Map(); // id -> client (real or bot)
/** @type {Map<string, any>} */
const rooms = new Map(); // roomId -> { id, a, b }
const searchQueues = new Map(); // pool key -> clients waiting (oldest first)
const tokens = new Map(); // admin token -> expiry timestamp (ephemeral)
const counters = { totalChats: 0, totalMessages: 0 };

// ---------------------------------------------------------------------------
// persistent chat store (rooms + messages survive refreshes and restarts)
// Retention rule: ended rooms are deleted automatically after 24 hours.
// Active rooms are never pruned. Session ids are stored only as SHA-256
// hashes, never in raw form.
// ---------------------------------------------------------------------------
// Refresh or dropped signal: the room survives config.graceMs for a rejoin
// (env DISCONNECT_GRACE_MS can seed the initial value at startup).
const MAX_MESSAGES_PER_ROOM = 2000;
/** @type {Map<string, any>} roomId -> persisted room record */
const groupLive = new Map(); // groupId -> { members: Set<client> }
const chatRooms = new Map();
const blockedPairs = new Set(); // canonical "hashA|hashB" keys, persisted below
let chatSaveTimer = null;

function hashSession(sessionId) {
  return createHash("sha256").update(String(sessionId || "")).digest("hex").slice(0, 32);
}

// ---------------------------------------------------------------------------
// Stranger device profiles (health records)
// No login: a visitor profile is keyed primarily by the browser install id
// (the existing anonymous session hash). A fingerprint hash of
// IP + user-agent + language + timezone is recorded as a secondary device
// signal only, never used to merge different installs, so people sharing
// one network or NAT do not collapse into a single record. A visitor MAC
// address is not visible over a network, so the install id is the device
// proxy. Only hashes are stored as identity; raw IP/UA kept for admin use.
// ---------------------------------------------------------------------------
function fingerprintHashOf(client, msg) {
  const parts = [
    client.ip || "",
    client.userAgent || "",
    String(msg?.language || "").slice(0, 32),
    String(msg?.timezone || "").slice(0, 64),
  ];
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 32);
}

function freshProfileNumber() {
  let n = rand6();
  while (Object.values(profiles).some((r) => r.number === n)) n = rand6();
  return n;
}

function resolveStrangerProfile(client, msg) {
  if (!client || client.isBot || !client.sessionHash) return null;
  const installHash = client.sessionHash;
  const fpHash = fingerprintHashOf(client, msg);
  // Primary lookup by install id only. The fingerprint alias is recorded
  // for context (same install seen from a new network adds a fingerprint),
  // but a matching fingerprint alone never merges two different installs.
  let rec = Object.values(profiles).find((r) => Array.isArray(r.installHashes) && r.installHashes.includes(installHash));
  const nowIso = new Date().toISOString();
  if (!rec) {
    const id = createHash("sha256").update(`${installHash}|${fpHash}`).digest("hex").slice(0, 32);
    rec = {
      id,
      number: freshProfileNumber(),
      installHashes: [],
      fingerprintHashes: [],
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      lastIp: client.ip || "",
      lastLocation: "",
      lastUserAgent: (client.userAgent || "").slice(0, 180),
      chats: 0,
      messagesSent: 0,
      good: 0,
      bad: 0,
      reports: 0,
      blocksReceived: 0,
      skipsReceived: 0,
      favorites: [],
    };
    profiles[id] = rec;
  }
  if (!Array.isArray(rec.favorites)) rec.favorites = [];
  if (!rec.installHashes.includes(installHash)) rec.installHashes.push(installHash);
  if (!rec.fingerprintHashes.includes(fpHash)) rec.fingerprintHashes.push(fpHash);
  rec.lastSeenAt = nowIso;
  if (client.ip) rec.lastIp = client.ip;
  if (client.userAgent) rec.lastUserAgent = client.userAgent.slice(0, 180);
  if (client.location) rec.lastLocation = client.location;
  client.profileId = rec.id;
  client.number = rec.number;
  save();
  return rec;
}

function profileOf(client) {
  return client && !client.isBot && client.profileId ? profiles[client.profileId] || null : null;
}

function bumpProfile(client, field, by = 1) {
  const rec = profileOf(client);
  if (!rec) return;
  rec[field] = (rec[field] || 0) + by;
  rec.lastSeenAt = new Date().toISOString();
  save();
}

function profileHealth(rec) {
  let score = 100 - (rec.bad || 0) * 4 - (rec.reports || 0) * 12 - (rec.blocksReceived || 0) * 18 + (rec.good || 0) * 2;
  score = Math.max(0, Math.min(100, score));
  const label = score >= 80 ? "Good" : score >= 55 ? "Mixed" : score >= 30 ? "Poor" : "High risk";
  return { score, label };
}

// Partner-facing summary of a stranger record: a simple qualitative label
// for the other person in a chat, never scores or counters. Profiles with
// no rating/report/block history get no label at all.
function strangerHealthLabel(client) {
  const rec = profileOf(client);
  if (!rec) return null;
  const history = (rec.good || 0) + (rec.bad || 0) + (rec.reports || 0) + (rec.blocksReceived || 0);
  if (history === 0) return null;
  const { score } = profileHealth(rec);
  return score >= 70 ? "good" : score >= 40 ? "mixed" : "bad";
}

function fileSizeBytes(p) {
  try { return fs.statSync(p).size; } catch { return 0; }
}

// Everything the admin "System & services" check needs in one payload:
// process health, storage sizes and counts, matchmaking pools, and a
// simple ok/detail verdict per service.
function adminSystemInfo() {
  const stats = computeStats();
  let storedMessages = 0;
  for (const rec of chatRooms.values()) storedMessages += rec.messages.length;
  const mem = process.memoryUsage();
  const distPath = path.join(__dirname, "..", "dist", "index.html");
  const runtimeConfigPath = path.join(__dirname, "..", "dist", "config.js");
  const distOk = fs.existsSync(distPath);
  let dataWritable = false;
  try { fs.accessSync(DATA_DIR, fs.constants.W_OK); dataWritable = true; } catch {}
  const upMin = Math.floor(process.uptime() / 60);
  return {
    uptimeSec: Math.floor(process.uptime()),
    nodeVersion: process.version,
    platform: `${os.platform()} ${os.arch()}`,
    pid: process.pid,
    memoryMb: Math.round(mem.rss / 1048576),
    heapMb: Math.round(mem.heapUsed / 1048576),
    install: { ...install },
    config: {
      regionLock: config.regionLock,
      allowedLocations: config.allowedLocations,
      defaultLocation: config.defaultLocation,
      botFill: config.botFill,
      botPaused: !!config.botPaused,
      maintenance: config.maintenance,
      botWaitMs: config.botWaitMs,
      graceMs: config.graceMs,
      retentionHours: config.retentionHours,
    },
    matchmaking: stats,
    storage: {
      dataBytes: fileSizeBytes(DATA),
      chatstoreBytes: fileSizeBytes(CHAT_DATA),
      storedRooms: chatRooms.size,
      storedMessages,
      profiles: Object.keys(profiles).length,
      reportsOpen: reports.filter((r) => r.status === "open").length,
      reportsTotal: reports.length,
      feedbackNew: feedback.filter((f) => f.status === "new").length,
      feedbackTotal: feedback.length,
      banned: banned.length,
      blockedPairs: blockedPairs.size,
      groupsActive: groupLive.size,
      groupsMembers: [...groupLive.values()].reduce((n, l) => n + l.members.size, 0),
    },
    services: [
      { name: "Chat server", ok: true, detail: `running ${upMin} min` },
      { name: "Frontend build", ok: distOk, detail: distOk ? `${Math.round(fileSizeBytes(distPath) / 1024)} KB page` : "dist/index.html missing, run npm run build" },
      { name: "Runtime config", ok: fs.existsSync(runtimeConfigPath), detail: "dist/config.js" },
      { name: "Data storage", ok: dataWritable, detail: dataWritable ? "read/write OK" : "data folder is not writable" },
      { name: "Solo-fill partner", ok: config.botFill && !config.botPaused, detail: !config.botFill ? "turned off" : config.botPaused ? "paused by admin" : "on" },
      { name: "Maintenance mode", ok: !config.maintenance, detail: config.maintenance ? "site closed to visitors" : "off" },
    ],
  };
}

function adminProfilesList() {
  return Object.values(profiles)
    .map((rec) => {
      const h = profileHealth(rec);
      return {
        id: rec.id,
        number: rec.number,
        healthScore: h.score,
        healthLabel: h.label,
        good: rec.good || 0,
        bad: rec.bad || 0,
        reports: rec.reports || 0,
        blocksReceived: rec.blocksReceived || 0,
        skipsReceived: rec.skipsReceived || 0,
        chats: rec.chats || 0,
        messagesSent: rec.messagesSent || 0,
        firstSeenAt: rec.firstSeenAt || "",
        lastSeenAt: rec.lastSeenAt || "",
        lastIp: rec.lastIp || "",
        lastLocation: rec.lastLocation || "",
      };
    })
    .sort((x, y) => x.healthScore - y.healthScore || y.reports - x.reports || y.blocksReceived - x.blocksReceived);
}
function blockedKey(a, b) {
  return [a, b].sort().join("|");
}
function pruneChatStore(now = Date.now()) {
  let pruned = 0;
  for (const [id, rec] of chatRooms) {
    if (rec.mode === "group") {
      const live = groupLive.get(rec.groupId);
      const lastAct = rec.lastActivityAt || rec.createdAt || 0;
      if ((!live || live.members.size === 0) && now - lastAct > retentionMs()) {
        chatRooms.delete(id);
        pruned++;
      }
      continue;
    }
    if (rec.endedAt && now - rec.endedAt > retentionMs()) {
      chatRooms.delete(id);
      pruned++;
    }
  }
  return pruned;
}
function loadChatStore() {
  try {
    const raw = fs.readFileSync(CHAT_DATA, "utf8");
    const data = JSON.parse(raw);
    const roomsObj = data.rooms && typeof data.rooms === "object" ? data.rooms : {};
    for (const [id, rec] of Object.entries(roomsObj)) {
      if (rec && typeof rec === "object" && Array.isArray(rec.messages) && Array.isArray(rec.participants)) {
        chatRooms.set(id, rec);
      }
    }
    if (Array.isArray(data.blocked)) {
      for (const key of data.blocked) if (typeof key === "string" && key.includes("|")) blockedPairs.add(key);
    }
  } catch {
    // first run: empty store
  }
  if (pruneChatStore() > 0) saveChatStore();
}
function saveChatStore() {
  if (chatSaveTimer) return;
  chatSaveTimer = setTimeout(() => {
    chatSaveTimer = null;
    try {
      pruneChatStore();
      const tmp = `${CHAT_DATA}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ rooms: Object.fromEntries(chatRooms), blocked: [...blockedPairs] }));
      fs.renameSync(tmp, CHAT_DATA);
    } catch (e) {
      console.error("chat store save failed", e);
    }
  }, 250);
  chatSaveTimer.unref?.();
}
loadChatStore();
setInterval(() => {
  if (pruneChatStore() > 0) saveChatStore();
}, 60 * 60 * 1000).unref?.();

function createChatRecord(roomId, mode, pool, participantHashes) {
  const rec = {
    roomId,
    participants: participantHashes,
    mode,
    pool,
    createdAt: Date.now(),
    endedAt: null,
    nextSeq: 1,
    messages: [],
    reactions: {},
  };
  chatRooms.set(roomId, rec);
  saveChatStore();
  return rec;
}
function appendChatMessage(room, senderHash, kind, text, clientMsgId) {
  const rec = chatRooms.get(room.id);
  if (!rec || rec.endedAt) return null;
  if (clientMsgId) {
    const existing = rec.messages.find((m) => m.clientMsgId === clientMsgId && m.senderSession === senderHash);
    if (existing) return existing;
  }
  const msg = {
    id: randomUUID(),
    seq: rec.nextSeq++,
    roomId: room.id,
    senderSession: senderHash,
    kind,
    text,
    clientMsgId: clientMsgId || null,
    createdAt: Date.now(), // server timestamp: both screens sort identically
    status: "sent",
    deliveredAt: null,
    readAt: null,
  };
  rec.messages.push(msg);
  if (rec.messages.length > MAX_MESSAGES_PER_ROOM) {
    rec.messages.splice(0, rec.messages.length - MAX_MESSAGES_PER_ROOM);
  }
  saveChatStore();
  return msg;
}
function appendGameEvent(room, actorHash, label) {
  // Game events are persisted alongside chat for a complete room history,
  // but are not relayed to clients as chat messages.
  return appendChatMessage(room, actorHash, "game_event", label, null);
}
function markRoomEnded(room) {
  const rec = chatRooms.get(room?.id);
  if (rec && !rec.endedAt) {
    rec.endedAt = Date.now();
    saveChatStore();
  }
}
function findMessage(roomId, seq) {
  const rec = chatRooms.get(roomId);
  if (!rec) return null;
  return rec.messages.find((m) => m.seq === seq) || null;
}
function sessionHashOf(client) {
  if (!client) return "unknown";
  if (client.sessionHash) return client.sessionHash;
  if (client.isBot) return hashSession("bot:" + client.id);
  return hashSession("ephemeral:" + client.id);
}

function issueAdminToken() {
  const token = randomUUID();
  tokens.set(token, Date.now() + ADMIN_TOKEN_TTL_MS);
  return token;
}

function hasAdminToken(token) {
  if (!token) return false;
  const expiresAt = tokens.get(token);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    tokens.delete(token);
    return false;
  }
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [token, expiresAt] of tokens) {
    if (expiresAt <= now) tokens.delete(token);
  }
}, 60 * 60 * 1000).unref?.();

const norm = (s) => (s || "").toString().trim().toLowerCase().replace(/\s+/g, " ");
const isPrivateIp = (ip) => {
  const value = (ip || "").toString().trim().toLowerCase().replace(/^::ffff:/, "");
  if (value === "::1" || value.startsWith("fc") || value.startsWith("fd")) return true;
  const parts = value.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  return parts[0] === 10 || parts[0] === 127 || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || (parts[0] === 192 && parts[1] === 168) || parts[0] === 169 && parts[1] === 254;
};
const trustProxy = process.env.TRUST_PROXY === "1" || process.env.TRUST_PROXY === "true";
function clientIpFromRequest(req) {
  const remote = (req.socket?.remoteAddress || "unknown").toString().trim();
  // Only honor X-Forwarded-For from a local reverse proxy or when TRUST_PROXY=1,
  // so direct clients cannot spoof an address to evade an IP ban.
  if (trustProxy || isPrivateIp(remote)) {
    const forwarded = (req.headers?.["x-forwarded-for"]?.toString().split(",")[0] || "").trim();
    if (forwarded) return forwarded;
  }
  return remote;
}
const rand6 = () => 100000 + randomInt(0, 900000);
const rid = () => randomUUID().slice(0, 8);

const WORLD_POOL = "world";
const GAME_KINDS = new Set(["tic-tac-toe", "connect-four"]);

function cleanMode(value) {
  return value === "play" ? "play" : "chat";
}

function cleanGame(value, mode) {
  const normalizedMode = cleanMode(mode);
  return normalizedMode === "play" && GAME_KINDS.has(value) ? value : null;
}

function poolForLocation(location) {
  const value = norm(location);
  return ["world", "around the world", "global", "__world__"].includes(value) ? WORLD_POOL : value;
}

function clientPoolKey(client) {
  const mode = cleanMode(client?.mode);
  const pool = poolForLocation(client?.location);
  const game = mode === "play" ? cleanGame(client?.game, mode) || "tic-tac-toe" : "chat";
  return `${mode}:${pool}:${game}`;
}

function removeFromSearchQueue(client) {
  if (!client?.searchQueueKey) return;
  const queue = searchQueues.get(client.searchQueueKey);
  if (queue) {
    const index = queue.indexOf(client);
    if (index >= 0) queue.splice(index, 1);
    if (queue.length === 0) searchQueues.delete(client.searchQueueKey);
  }
  client.searchQueueKey = "";
}

function enqueueForSearch(client) {
  removeFromSearchQueue(client);
  if (!client || client.isBot || !client.ws || client.ws.readyState !== 1) return;
  if (client.state !== "searching" || client.room) return;
  const key = clientPoolKey(client);
  let queue = searchQueues.get(key);
  if (!queue) {
    queue = [];
    searchQueues.set(key, queue);
  }
  let index = queue.length;
  while (index > 0 && (queue[index - 1].searchStart || 0) > (client.searchStart || 0)) index--;
  queue.splice(index, 0, client);
  client.searchQueueKey = key;
}

function publicConfig() {
  return {
    regionLock: config.regionLock,
    allowedLocations: config.allowedLocations,
    defaultLocation: config.defaultLocation,
    botFill: config.botFill,
    botPaused: !!config.botPaused,
    maintenance: config.maintenance,
    botWaitMs: config.botWaitMs,
    graceMs: config.graceMs,
    retentionHours: config.retentionHours,
    maxMessageLength: config.maxMessageLength,
    msgRateLimit: config.msgRateLimit,
    msgRateWindowSec: config.msgRateWindowSec,
    groupsEnabled: config.groupsEnabled !== false,
    groupTopics: config.groupTopics,
    branding: config.branding,
  };
}

let publicConfigPayload = "";
function invalidatePublicConfigCache() {
  publicConfigPayload = "";
}
function getPublicConfigPayload() {
  if (!publicConfigPayload) {
    publicConfigPayload = JSON.stringify({ type: "config", config: publicConfig() });
  }
  return publicConfigPayload;
}

function computeStats() {
  let online = 0;
  let searching = 0;
  let searchingChat = 0;
  let searchingPlay = 0;
  let searchingWorld = 0;
  let chatting = 0;
  const waiting = {};

  for (const client of clients.values()) {
    if (client.isBot || !client.ws) continue;
    online++;
    if (client.state === "searching") {
      searching++;
      const mode = cleanMode(client.mode);
      if (mode === "play") searchingPlay++;
      else searchingChat++;
      if (poolForLocation(client.location) === WORLD_POOL) searchingWorld++;
      const key = client.searchQueueKey || clientPoolKey(client);
      waiting[key] = (waiting[key] || 0) + 1;
    } else if (client.state === "chatting") {
      chatting++;
    }
  }

  let openReports = 0;
  for (const report of reports) {
    if (report.status === "open") openReports++;
  }

  return {
    online,
    searching,
    searchingChat,
    searchingPlay,
    searchingWorld,
    waiting,
    chatting,
    totalChats: counters.totalChats,
    totalMessages: counters.totalMessages,
    openReports,
    groups: groupRoomSummaries(),
  };
}

function send(client, obj) {
  if (!client?.ws || client.ws.readyState !== 1) return;
  try {
    client.ws.send(JSON.stringify(obj));
  } catch {}
}

function sendPayload(client, payload) {
  if (!client?.ws || client.ws.readyState !== 1) return;
  try {
    client.ws.send(payload);
  } catch {}
}

let lastPresencePayload = "";
let presenceTimer = null;
function broadcastPresenceNow() {
  const payload = JSON.stringify({ type: "presence", presence: computeStats() });
  if (payload === lastPresencePayload) return;
  lastPresencePayload = payload;
  for (const client of clients.values()) {
    if (!client.isBot) sendPayload(client, payload);
  }
}

function broadcastPresence() {
  if (presenceTimer) return;
  presenceTimer = setTimeout(() => {
    presenceTimer = null;
    broadcastPresenceNow();
  }, PRESENCE_DEBOUNCE_MS);
  presenceTimer.unref?.();
}

function broadcastConfig() {
  const payload = getPublicConfigPayload();
  for (const client of clients.values()) {
    if (!client.isBot) sendPayload(client, payload);
  }
}

// ---------------------------------------------------------------------------
// matchmaking
// ---------------------------------------------------------------------------
function roomOther(room, client) {
  return room.a === client ? room.b : room.a;
}

function leaveRoom(client) {
  removeFromSearchQueue(client);
  const room = client.room;
  if (!room) return;
  const other = roomOther(room, client);
  markRoomEnded(room);
  rooms.delete(room.id);
  if (other) {
    other.room = null;
    if (other.state === "chatting") other.state = "idle";
    if (other.isBot) {
      removeBot(other);
    } else if (other.ws) {
      send(other, { type: "partnerLeft" });
    }
  }
  client.room = null;
  client.state = "idle";
}

function pair(a, b) {
  removeFromSearchQueue(a);
  removeFromSearchQueue(b);
  const roomId = randomUUID();
  const mode = cleanMode(a.mode);
  const pool = poolForLocation(a.location);
  const game = mode === "play" ? cleanGame(a.game, mode) || "tic-tac-toe" : null;
  const room = {
    id: roomId,
    a,
    b,
    mode,
    pool,
    game: null,
    gameInvite: null,
    ratings: {},
    scores: { a: 0, b: 0, draws: 0 },
  };
  rooms.set(roomId, room);
  createChatRecord(roomId, mode, pool, [sessionHashOf(a), sessionHashOf(b)]);
  a.room = room;
  b.room = room;
  a.state = "chatting";
  b.state = "chatting";
  const locationLabel = pool === WORLD_POOL ? "Around the world" : a.location;
  send(a, { type: "matched", roomId, partner: { id: b.id, profileId: b.profileId || null, number: b.number, health: strangerHealthLabel(b) }, mode, game, pool, location: locationLabel, myFavorite: isFavorite(a, b), mutualKept: isFavorite(a, b) && isFavorite(b, a) });
  send(b, { type: "matched", roomId, partner: { id: a.id, profileId: a.profileId || null, number: a.number, health: strangerHealthLabel(a) }, mode, game, pool, location: locationLabel, myFavorite: isFavorite(b, a), mutualKept: isFavorite(b, a) && isFavorite(a, b) });
  counters.totalChats++;
  if (!a.isBot && !b.isBot) {
    bumpProfile(a, "chats");
    bumpProfile(b, "chats");
    const ra = profileOf(a);
    if (ra) ra.lastLocation = a.location;
    const rb = profileOf(b);
    if (rb) rb.lastLocation = b.location;
    save();
  }
  if (mode === "play") {
    createGame(room, game);
  } else {
    // if a is the bot, greet b; if b is the bot, greet a
    if (a.isBot) scheduleBotGreet(a, b);
    if (b.isBot) scheduleBotGreet(b, a);
  }
  broadcastPresence();
}

function makeBot(loc, mode = "chat", game = null) {
  const clean = cleanMode(mode);
  const bot = {
    id: randomUUID(),
    isBot: true,
    ws: null,
    ip: "bot",
    location: loc,
    mode: clean,
    game: cleanGame(game, clean),
    state: "chatting",
    room: null,
    number: rand6(),
    // Bangladesh-area pools default to a Bengali-speaking persona; the
    // language then follows whatever script the visitor writes in.
    lang: ["bangladesh", "meherpur", "dhaka", "chattogram", "khulna", "rajshahi", "barishal", "sylhet", "rangpur", "mymensingh"].includes(poolForLocation(loc)) ? "bn" : "en",
    botTurn: 0,
    timers: [],
  };
  clients.set(bot.id, bot);
  return bot;
}

function removeBot(bot) {
  bot.timers.forEach(clearTimeout);
  bot.timers = [];
  if (bot.room) {
    const room = bot.room;
    const other = roomOther(room, bot);
    markRoomEnded(room);
    rooms.delete(room.id);
    if (other) {
      other.room = null;
      if (other.state === "chatting") other.state = "idle";
      if (other.ws) send(other, { type: "partnerLeft" });
    }
    bot.room = null;
  }
  clients.delete(bot.id);
}

// ---------------------------------------------------------------------------
// two-player games (server authoritative: both clients receive the same state)
// ---------------------------------------------------------------------------
const TIC_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function firstMark(kind) {
  return kind === "connect-four" ? "red" : "X";
}

function secondMark(kind) {
  return kind === "connect-four" ? "yellow" : "O";
}

function otherMark(kind, mark) {
  return mark === firstMark(kind) ? secondMark(kind) : firstMark(kind);
}

function markFor(room, client) {
  return room.a === client ? firstMark(room.game.kind) : secondMark(room.game.kind);
}

function sendGameState(room) {
  if (!room.game) return;
  for (const [client, partner] of [[room.a, room.b], [room.b, room.a]]) {
    send(client, {
      type: "gameState",
      game: {
        kind: room.game.kind,
        cells: [...room.game.cells],
        status: room.game.status,
        turn: room.game.status !== "playing" ? null : room.game.turnId === client.id ? "you" : "partner",
        yourMark: markFor(room, client),
        winnerMark: room.game.winnerMark,
        winningCells: [...room.game.winningCells],
        scores: {
          you: room.scores[client === room.a ? "a" : "b"],
          partner: room.scores[partner === room.a ? "a" : "b"],
          draws: room.scores.draws,
        },
      },
    });
  }
}

function createGame(room, kind) {
  const starter = Math.random() < 0.5 ? room.a : room.b;
  room.game = {
    kind,
    cells: Array(kind === "connect-four" ? 42 : 9).fill(null),
    turnId: starter.id,
    status: "playing",
    winnerMark: null,
    winnerId: null,
    winningCells: [],
    scored: false,
  };
  room.gameInvite = null;
  appendGameEvent(room, sessionHashOf(room.a), `game:${kind}:created`);
  sendGameState(room);
  scheduleBotGameMove(room);
}

function finishGame(room, winnerClient, winnerMark, winningCells) {
  const game = room.game;
  game.status = winnerClient ? "won" : "draw";
  game.winnerId = winnerClient ? winnerClient.id : null;
  game.winnerMark = winnerMark;
  game.winningCells = winningCells || [];
  if (!game.scored) {
    game.scored = true;
    if (winnerClient) room.scores[winnerClient === room.a ? "a" : "b"] += 1;
    else room.scores.draws += 1;
  }
}

function ticWinner(cells, mark) {
  return TIC_LINES.find((line) => line.every((index) => cells[index] === mark)) || null;
}

function connectWinner(cells, index, mark) {
  const row = Math.floor(index / 7);
  const col = index % 7;
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (const [dr, dc] of directions) {
    const line = [index];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < 6 && c >= 0 && c < 7 && cells[r * 7 + c] === mark) {
        line.push(r * 7 + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= 4) return line.sort((x, y) => x - y);
  }
  return null;
}

function connectLanding(cells, column) {
  for (let row = 5; row >= 0; row--) {
    const index = row * 7 + column;
    if (!cells[index]) return index;
  }
  return -1;
}

function applyGameMove(room, client, move) {
  const game = room.game;
  if (!game || game.status !== "playing" || game.turnId !== client.id) return false;
  const other = roomOther(room, client);
  const mark = markFor(room, client);
  let winningCells = null;

  if (game.kind === "tic-tac-toe") {
    const index = Number(move.index);
    if (!Number.isInteger(index) || index < 0 || index > 8 || game.cells[index]) return false;
    game.cells[index] = mark;
    winningCells = ticWinner(game.cells, mark);
    if (winningCells) finishGame(room, client, mark, winningCells);
    else if (game.cells.every(Boolean)) finishGame(room, null, null, []);
  } else {
    const column = Number(move.column);
    if (!Number.isInteger(column) || column < 0 || column > 6) return false;
    const index = connectLanding(game.cells, column);
    if (index < 0) return false;
    game.cells[index] = mark;
    winningCells = connectWinner(game.cells, index, mark);
    if (winningCells) finishGame(room, client, mark, winningCells);
    else if (game.cells.every(Boolean)) finishGame(room, null, null, []);
  }

  if (game.status === "playing") game.turnId = other.id;
  appendGameEvent(room, sessionHashOf(client), `game:${game.kind}:move:${mark}@${move.index ?? move.column}`);
  sendGameState(room);
  scheduleBotGameMove(room);
  return true;
}

function chooseBotMove(room, bot) {
  const game = room.game;
  const botMark = markFor(room, bot);
  const humanMark = otherMark(game.kind, botMark);

  if (game.kind === "tic-tac-toe") {
    const empty = game.cells.map((cell, index) => (cell ? -1 : index)).filter((index) => index >= 0);
    const winningMove = empty.find((index) => {
      const copy = [...game.cells];
      copy[index] = botMark;
      return ticWinner(copy, botMark);
    });
    if (winningMove !== undefined) return { index: winningMove };
    const blockingMove = empty.find((index) => {
      const copy = [...game.cells];
      copy[index] = humanMark;
      return ticWinner(copy, humanMark);
    });
    if (blockingMove !== undefined) return { index: blockingMove };
    if (!game.cells[4]) return { index: 4 };
    const corners = empty.filter((index) => [0, 2, 6, 8].includes(index));
    const choices = corners.length ? corners : empty;
    return { index: choices[Math.floor(Math.random() * choices.length)] };
  }

  const available = [0, 1, 2, 3, 4, 5, 6].filter((column) => connectLanding(game.cells, column) >= 0);
  const wins = available.find((column) => {
    const copy = [...game.cells];
    const index = connectLanding(copy, column);
    copy[index] = botMark;
    return connectWinner(copy, index, botMark);
  });
  if (wins !== undefined) return { column: wins };
  const blocks = available.find((column) => {
    const copy = [...game.cells];
    const index = connectLanding(copy, column);
    copy[index] = humanMark;
    return connectWinner(copy, index, humanMark);
  });
  if (blocks !== undefined) return { column: blocks };
  const preferred = [3, 2, 4, 1, 5, 0, 6].filter((column) => available.includes(column));
  return { column: preferred[Math.floor(Math.random() * preferred.length)] };
}

function scheduleBotGameMove(room) {
  const bot = [room.a, room.b].find((client) => client?.isBot);
  if (!bot || !room.game || room.game.status !== "playing" || room.game.turnId !== bot.id) return;
  const timer = setTimeout(() => {
    if (!rooms.has(room.id) || bot.room !== room || !room.game || room.game.status !== "playing" || room.game.turnId !== bot.id) return;
    const move = chooseBotMove(room, bot);
    if (move) applyGameMove(room, bot, move);
  }, 650 + Math.random() * 750);
  bot.timers.push(timer);
}

function doGameInvite(client, value) {
  if (!client.room || client.room.game || client.room.gameInvite || !GAME_KINDS.has(value)) return;
  const other = roomOther(client.room, client);
  if (!other) return;
  if (other.isBot) {
    createGame(client.room, value);
    return;
  }
  client.room.gameInvite = { kind: value, fromId: client.id };
  send(other, { type: "gameInvite", game: value });
  send(client, { type: "gameInviteSent", game: value });
}

function doGameAccept(client, value) {
  const room = client.room;
  if (!room || !room.gameInvite || room.gameInvite.fromId === client.id || room.gameInvite.kind !== value) return;
  createGame(room, value);
}

function doGameDecline(client) {
  const room = client.room;
  if (!room?.gameInvite || room.gameInvite.fromId === client.id) return;
  const invite = room.gameInvite;
  room.gameInvite = null;
  send(room.a === client ? room.b : room.a, { type: "gameDeclined", game: invite.kind });
}

function doGameInviteCancel(client) {
  const room = client.room;
  if (!room?.gameInvite || room.gameInvite.fromId !== client.id) return;
  const other = roomOther(room, client);
  room.gameInvite = null;
  send(other, { type: "gameInviteCancelled" });
}

function doGameRestart(client) {
  const room = client.room;
  if (!room?.game) return;
  const kind = room.game.kind;
  room.game = null;
  createGame(room, kind);
}

function doGameClose(client) {
  const room = client.room;
  if (!room) return;
  if (room.game) appendGameEvent(room, sessionHashOf(client), `game:${room.game.kind}:closed`);
  room.game = null;
  room.gameInvite = null;
  send(room.a, { type: "gameClosed" });
  send(room.b, { type: "gameClosed" });
}

function pruneSearchQueue(queue) {
  while (queue.length > 0) {
    const client = queue[0];
    if (
      clients.get(client.id) === client &&
      !client.isBot &&
      client.ws &&
      client.ws.readyState === 1 &&
      client.state === "searching" &&
      !client.room
    ) {
      break;
    }
    queue.shift();
    client.searchQueueKey = "";
  }
}

function tryMatch() {
  // Targeted re-match: a visitor waiting for a specific kept stranger is
  // paired with them as soon as they are free (mutual favorites only,
  // enforced when the search started in doStart).
  for (const a of [...clients.values()]) {
    if (!a.wantProfile || a.isBot || !a.ws || a.ws.readyState !== 1 || a.room || a.groupId) continue;
    const b = [...clients.values()].find(
      (c) =>
        c !== a &&
        !c.isBot &&
        c.ws &&
        c.ws.readyState === 1 &&
        !c.room &&
        !c.groupId &&
        c.profileId === a.wantProfile &&
        (c.state === "searching" || c.state === "idle"),
    );
    if (!b) continue;
    if (blockedPairs.has(blockedKey(sessionHashOf(a), sessionHashOf(b)))) continue;
    a.location = poolForLocation(b.location) === WORLD_POOL ? a.location : b.location;
    pair(a, b);
  }
  for (const [key, queue] of [...searchQueues.entries()]) {
    pruneSearchQueue(queue);

    // Real-person handover: while a real visitor waits alone in this pool
    // (or only blocked pairings remain), another visitor here may be in a
    // solo-fill room. End that fill room - the partner leaves the way a
    // stranger would - and re-queue the freed visitor with a fresh wait so
    // the pairing loop below matches the two real people in this same tick.
    if (queue.length >= 1) {
      const frontBlocked =
        queue.length >= 2 &&
        blockedPairs.has(blockedKey(sessionHashOf(queue[0]), sessionHashOf(queue[1])));
      if (queue.length === 1 || frontBlocked) {
        const waiter = queue[0];
        for (const candidate of clients.values()) {
          if (candidate.isBot || candidate === waiter || !candidate.room) continue;
          if (!candidate.ws || candidate.ws.readyState !== 1) continue;
          if (clientPoolKey(candidate) !== key) continue;
          if (blockedPairs.has(blockedKey(sessionHashOf(candidate), sessionHashOf(waiter)))) continue;
          const fillPartner = roomOther(candidate.room, candidate);
          if (!fillPartner || !fillPartner.isBot) continue;
          removeBot(fillPartner);
          candidate.state = "searching";
          candidate.searchStart = Date.now();
          enqueueForSearch(candidate);
          broadcastPresence();
          break;
        }
      }
    }

    let guard = 0;
    while (queue.length >= 2 && guard++ < 100) {
      const a = queue.shift();
      const b = queue.shift();
      if (a) a.searchQueueKey = "";
      if (b) b.searchQueueKey = "";
      if (!a || !b || a === b || a.state !== "searching" || b.state !== "searching" || a.room || b.room) {
        pruneSearchQueue(queue);
        continue;
      }
      // Respect blocks: a blocked pair is never matched together again.
      if (!a.isBot && !b.isBot && blockedPairs.has(blockedKey(sessionHashOf(a), sessionHashOf(b)))) {
        // Keep the first user at the front and rotate the second to the back
        // to try other combinations. If they are the only two waiting, stop
        // here and let bot fill pair the first user after the wait threshold.
        queue.unshift(a);
        a.searchQueueKey = key;
        queue.push(b);
        b.searchQueueKey = key;
        pruneSearchQueue(queue);
        if (queue.length <= 2) break;
        continue;
      }
      if (a.wantProfile || b.wantProfile) {
        // Someone is waiting for a specific kept stranger: hold them out
        // of random pairing until that person is free (or they cancel).
        queue.unshift(a);
        a.searchQueueKey = key;
        queue.push(b);
        b.searchQueueKey = key;
        pruneSearchQueue(queue);
        if (queue.length <= 2) break;
        continue;
      }
      pair(a, b);
      pruneSearchQueue(queue);
    }

    if (queue.length === 0) {
      searchQueues.delete(key);
      continue;
    }

    const frontBlockedOnly =
      queue.length === 2 &&
      !queue[0].isBot &&
      !queue[1].isBot &&
      blockedPairs.has(blockedKey(sessionHashOf(queue[0]), sessionHashOf(queue[1])));
    if (config.botFill && !config.botPaused && !queue[0]?.wantProfile && (queue.length === 1 || frontBlockedOnly)) {
      const a = queue[0];
      const waited = Date.now() - (a.searchStart || Date.now());
      if (waited > botWaitMs()) {
        queue.shift();
        a.searchQueueKey = "";
        pair(a, makeBot(a.location, a.mode, a.game));
      }
    }
    if (queue.length === 0) searchQueues.delete(key);
  }
}

// ---------------------------------------------------------------------------
// bot behaviour
// ---------------------------------------------------------------------------
// Human typing pace: read/pause before typing (scaled by the incoming
// message length, occasionally a longer distracted pause), then type at a
// believable per-character speed. Keeps replies from landing instantly.
function humanPauseMs(incomingText) {
  const len = (incomingText || "").length;
  let pause = 900 + Math.min(len * 18, 2600) + Math.random() * 1600;
  if (Math.random() < 0.15) pause += 1800 + Math.random() * 2200;
  return pause;
}

function humanTypingMs(line) {
  const perChar = 55 + Math.random() * 45;
  return Math.min(Math.max(line.length * perChar, 1200), 6000);
}

function scheduleBotGreet(bot, real) {
  const delay = 1800 + Math.random() * 2200;
  const t1 = setTimeout(() => {
    if (!bot.room) return;
    const line = botGreeting(bot.lang);
    send(real, { type: "typing", value: true });
    const t2 = setTimeout(() => {
      if (!bot.room) return;
      relayMessage(bot.room, bot, real, line, null);
      send(real, { type: "typing", value: false });
    }, humanTypingMs(line));
    bot.timers.push(t2);
  }, delay);
  bot.timers.push(t1);
}

function botRespondTo(bot, real, text) {
  if (bot.leaving) return;
  const detectedLang = detectBotLanguage(text);
  if (detectedLang) bot.lang = detectedLang;
  bot.botTurn++;
  const turn = bot.botTurn;
  const lines = botReply(text, turn, bot.lang);
  let delay = humanPauseMs(text);
  for (const line of lines) {
    const d = delay;
    const typeMs = humanTypingMs(line);
    delay += typeMs + 600 + Math.random() * 900;
    const t1 = setTimeout(() => {
      if (!bot.room) return;
      send(real, { type: "typing", value: true });
      const t2 = setTimeout(() => {
        if (!bot.room) return;
        relayMessage(bot.room, bot, real, line, null);
        send(real, { type: "typing", value: false });
      }, typeMs);
      bot.timers.push(t2);
    }, d);
    bot.timers.push(t1);
  }
  if (botShouldLeave(turn)) {
    const t1 = setTimeout(() => {
      if (!bot.room) return;
      bot.leaving = true;
      if (Math.random() < 0.55) {
        // Leaves with a goodbye, typed out like the rest of the chat.
        const bye = botBye(bot.lang);
        send(real, { type: "typing", value: true });
        const t2 = setTimeout(() => {
          if (!bot.room) return;
          relayMessage(bot.room, bot, real, bye, null);
          send(real, { type: "typing", value: false });
          const t3 = setTimeout(() => removeBot(bot), 1600);
          bot.timers.push(t3);
        }, humanTypingMs(bye));
        bot.timers.push(t2);
      } else {
        // Or simply vanishes mid-conversation, like a stranger who closed the tab.
        send(real, { type: "typing", value: false });
        removeBot(bot);
      }
    }, delay + 700 + Math.random() * 1600);
    bot.timers.push(t1);
  }
}

// ---------------------------------------------------------------------------
// client message handling
// ---------------------------------------------------------------------------
function doStart(client, location, modeInput, gameInput, targetProfileInput) {
  const rawLocation = (location || client.location || "").toString();
  const pool = poolForLocation(rawLocation);
  const proposedLocation = pool === WORLD_POOL ? "Around the world" : rawLocation.trim();
  const proposedMode = cleanMode(modeInput ?? client.mode);
  const proposedGame = cleanGame(gameInput ?? client.game, proposedMode);

  if (config.maintenance) {
    send(client, { type: "rejected", reason: "maintenance" });
    return;
  }
  if (banned.includes(client.ip)) {
    send(client, { type: "rejected", reason: "banned" });
    return;
  }
  if (config.regionLock && pool !== WORLD_POOL && !config.allowedLocations.map(norm).includes(norm(proposedLocation))) {
    send(client, { type: "rejected", reason: "region-locked" });
    return;
  }

  removeFromSearchQueue(client);
  client.mode = proposedMode;
  client.game = proposedGame;
  client.location = proposedLocation;
  client.pool = pool;

  leaveRoom(client);
  leaveGroup(client);
  client.wantProfile = resolveTargetProfile(client, targetProfileInput);
  client.state = "searching";
  client.searchStart = Date.now();
  enqueueForSearch(client);
  broadcastPresence();
  tryMatch();
  if (client.state === "searching") send(client, { type: "searching" });
}

function doCancel(client) {
  removeFromSearchQueue(client);
  leaveRoom(client);
  leaveGroup(client);
  client.wantProfile = null;
  if (client.state === "searching") client.state = "idle";
  broadcastPresence();
}

function doSkip(client) {
  const other = client.room ? roomOther(client.room, client) : null;
  if (other && !other.isBot) bumpProfile(other, "skipsReceived");
  leaveRoom(client);
  client.wantProfile = null;
  client.state = "searching";
  client.searchStart = Date.now();
  enqueueForSearch(client);
  send(client, { type: "searching" });
  broadcastPresence();
  tryMatch();
}

function relayMessage(room, sender, recipient, text, clientMsgId) {
  const rec = chatRooms.get(room.id);
  let msg = null;
  let isNew = true;
  if (clientMsgId && rec) {
    const existing = rec.messages.find((m) => m.clientMsgId === clientMsgId && m.senderSession === sessionHashOf(sender));
    if (existing) {
      msg = existing;
      isNew = false;
    }
  }
  if (!msg) msg = appendChatMessage(room, sessionHashOf(sender), "chat", text, clientMsgId);
  if (!msg) return null;
  if (isNew) counters.totalMessages++;
  // Sender confirmation for optimistic UI: replace temp id with server seq/id.
  if (!sender.isBot) {
    send(sender, {
      type: "msgAck",
      clientMsgId: msg.clientMsgId,
      id: msg.id,
      seq: msg.seq,
      roomId: room.id,
      ts: msg.createdAt,
      status: msg.status,
    });
  }
  if (isNew && recipient && !recipient.isBot) {
    const online = recipient.ws && recipient.ws.readyState === 1 && clients.get(recipient.id) === recipient;
    if (online) {
      msg.status = "delivered";
      msg.deliveredAt = msg.deliveredAt || Date.now();
      send(recipient, {
        type: "msg",
        from: "partner",
        id: msg.id,
        seq: msg.seq,
        roomId: room.id,
        text: msg.text,
        ts: msg.createdAt,
        status: msg.status,
      });
      saveChatStore();
    }
    // If the partner is in the disconnect grace window, the message stays
    // "sent" and is delivered through the rejoin catch-up below.
  }
  return msg;
}

function doMessage(client, text, clientMsgId) {
  if (!client.room) return;
  // Basic rate limit: at most 15 chat messages per 5 seconds per client.
  const now = Date.now();
  const rateWindowMs = clampInt(config.msgRateWindowSec, 1, 60, 5) * 1000;
  const rateLimit = clampInt(config.msgRateLimit, 1, 200, 15);
  client.msgTimes = (client.msgTimes || []).filter((t) => now - t < rateWindowMs);
  if (client.msgTimes.length >= rateLimit) {
    send(client, { type: "error", message: "You are sending messages too fast. Slow down a moment." });
    return;
  }
  client.msgTimes.push(now);
  const other = roomOther(client.room, client);
  if (!other) return;
  bumpProfile(client, "messagesSent");
  relayMessage(client.room, client, other, text, clientMsgId || null);
  if (other.isBot) {
    botRespondTo(other, client, text);
  }
}

function doMsgRead(client, seq) {
  const room = client.room;
  if (!room || !Number.isInteger(seq)) return;
  const msg = findMessage(room.id, seq);
  if (!msg || msg.kind !== "chat") return;
  if (msg.senderSession === sessionHashOf(client)) return; // cannot mark own message read
  if (msg.status !== "read") {
    msg.status = "read";
    msg.readAt = Date.now();
    if (!msg.deliveredAt) msg.deliveredAt = msg.readAt;
    saveChatStore();
  }
  const other = roomOther(room, client);
  if (other) send(other, { type: "msgStatus", seq, status: "read" });
}

function doBlock(client) {
  const room = client.room;
  if (!room) return;
  const other = roomOther(room, client);
  if (other && !other.isBot) {
    blockedPairs.add(blockedKey(sessionHashOf(client), sessionHashOf(other)));
    saveChatStore();
    bumpProfile(other, "blocksReceived");
  }
  reports.push({
    id: rid(),
    reporterId: client.id,
    partnerId: other ? other.id : null,
    partnerNumber: other ? other.number : null,
    partnerIp: other ? other.ip : null,
    reason: "blocked",
    at: Date.now(),
    status: "open",
  });
  save();
}

function doTyping(client, value) {
  if (!client.room) return;
  const other = roomOther(client.room, client);
  if (other && other.ws) send(other, { type: "typing", value });
}

function doReport(client, msg) {
  if (!client.room) return;
  const other = roomOther(client.room, client);
  const rep = {
    id: rid(),
    reporterId: client.id,
    partnerId: other ? other.id : null,
    partnerNumber: msg.partnerNumber ?? null,
    partnerIp: other ? other.ip : null,
    reason: msg.reason || "other",
    at: Date.now(),
    status: "open",
  };
  reports.push(rep);
  if (other && !other.isBot) bumpProfile(other, "reports");
  save();
}

function doRate(client, value) {
  const room = client.room;
  if (!room || !room.ratings) return;
  const other = roomOther(room, client);
  if (!other || other.isBot || !other.profileId) return;
  const rec = profileOf(other);
  if (!rec) return;
  const v = value === 1 ? 1 : value === -1 ? -1 : 0;
  const key = sessionHashOf(client);
  const prev = room.ratings[key] || 0;
  if (prev !== v) {
    if (prev === 1) rec.good = Math.max(0, (rec.good || 0) - 1);
    if (prev === -1) rec.bad = Math.max(0, (rec.bad || 0) - 1);
    if (v === 1) rec.good = (rec.good || 0) + 1;
    if (v === -1) rec.bad = (rec.bad || 0) + 1;
    if (v === 0) delete room.ratings[key];
    else room.ratings[key] = v;
    rec.lastSeenAt = new Date().toISOString();
    save();
  }
  send(client, { type: "ratingAck", value: v, partnerHealth: strangerHealthLabel(other) });
}

// ---------------------------------------------------------------------------
// reactions, favorites (keep in touch), and group rooms
// ---------------------------------------------------------------------------
const REACTION_EMOJIS = new Set(["❤️", "😂", "😮", "👏", "🔥"]);

function profileByInstallHash(hash) {
  if (!hash) return null;
  return Object.values(profiles).find((r) => Array.isArray(r.installHashes) && r.installHashes.includes(hash)) || null;
}

function numberForHash(hash) {
  const rec = profileByInstallHash(hash);
  return rec ? rec.number : null;
}

function isFavorite(client, other) {
  const rec = profileOf(client);
  return !!(rec && other && !other.isBot && other.profileId && Array.isArray(rec.favorites) && rec.favorites.includes(other.profileId));
}

function resolveTargetProfile(client, targetId) {
  if (typeof targetId !== "string" || targetId.length < 8 || targetId.length > 64) return null;
  const mine = profileOf(client);
  if (!mine) return null;
  const target = profiles[targetId];
  if (!target || target === mine) return null;
  if (!Array.isArray(mine.favorites) || !mine.favorites.includes(targetId)) return null;
  if (!Array.isArray(target.favorites) || !target.favorites.includes(mine.id)) return null;
  return targetId;
}

function dmReactionsFor(rec, myHash, partnerHash) {
  const out = {};
  const all = rec && rec.reactions && typeof rec.reactions === "object" ? rec.reactions : {};
  for (const [seq, map] of Object.entries(all)) {
    if (!map || typeof map !== "object") continue;
    const mine = map[myHash] || null;
    const theirs = partnerHash ? map[partnerHash] || null : null;
    if (mine || theirs) out[seq] = { mine, theirs };
  }
  return out;
}

function groupSlug(label) {
  return norm(label).replace(/[^a-z0-9\u0980-\u09FF]+/g, "-").replace(/^-+|-+$/g, "");
}

function groupRoomDefs() {
  if (config.groupsEnabled === false) return [];
  const defs = [];
  for (const loc of config.allowedLocations || []) {
    defs.push({ id: `city:${groupSlug(loc)}`, label: loc, kind: "city" });
  }
  defs.push({ id: "city:around-the-world", label: "Around the world", kind: "city" });
  for (const t of config.groupTopics || []) {
    defs.push({ id: `topic:${groupSlug(t)}`, label: t, kind: "topic" });
  }
  return defs;
}

function groupRoomSummaries() {
  return groupRoomDefs().map((d) => ({ ...d, count: groupLive.get(d.id)?.members.size || 0 }));
}

function activeGroupList() {
  const defs = new Map(groupRoomDefs().map((d) => [d.id, d]));
  const out = [];
  for (const [gid, live] of groupLive) {
    const def = defs.get(gid);
    const rec = chatRooms.get(`grp:${gid}`);
    out.push({
      id: gid,
      label: def?.label || gid,
      kind: def?.kind || "group",
      members: live.members.size,
      lastActivityAt: rec?.lastActivityAt || rec?.createdAt || 0,
    });
  }
  out.sort((x, y) => y.members - x.members);
  return out;
}

function groupRecord(groupId) {
  const recId = `grp:${groupId}`;
  let rec = chatRooms.get(recId);
  if (rec && !rec.endedAt && rec.mode === "group") return rec;
  rec = createChatRecord(recId, "group", groupId, []);
  rec.groupId = groupId;
  rec.lastActivityAt = Date.now();
  return rec;
}

function groupMemberList(groupId) {
  const live = groupLive.get(groupId);
  if (!live) return [];
  const out = [];
  for (const c of live.members) {
    if (!c.ws || c.ws.readyState !== 1) continue;
    out.push({
      number: c.number,
      location: c.pool === WORLD_POOL ? "Around the world" : c.location || "",
      profileId: c.profileId || null,
    });
  }
  out.sort((x, y) => x.number - y.number);
  return out;
}

function broadcastGroupPresence(groupId) {
  const live = groupLive.get(groupId);
  if (!live) return;
  const members = groupMemberList(groupId);
  for (const c of live.members) send(c, { type: "groupPresence", groupId, members });
}

function leaveGroup(client) {
  const gid = client.groupId;
  if (!gid) return;
  client.groupId = "";
  if (client.state === "group") client.state = "idle";
  const live = groupLive.get(gid);
  if (live) {
    live.members.delete(client);
    if (live.members.size === 0) groupLive.delete(gid);
    else broadcastGroupPresence(gid);
  }
  broadcastPresence();
}

function groupPublicMessage(m) {
  return {
    id: m.id,
    seq: m.seq,
    clientMsgId: m.clientMsgId || null,
    text: m.text,
    ts: m.createdAt,
    senderNumber: m.senderNumber ?? null,
    senderLocation: m.senderLocation || "",
  };
}

function flattenGroupReactions(rec) {
  const out = [];
  const all = rec && rec.reactions && typeof rec.reactions === "object" ? rec.reactions : {};
  for (const [seq, map] of Object.entries(all)) {
    if (!map || typeof map !== "object") continue;
    for (const [hash, emoji] of Object.entries(map)) {
      const number = numberForHash(hash);
      if (number != null && emoji) out.push({ seq: Number(seq), number, emoji });
    }
  }
  return out;
}

function doJoinGroup(client, groupId) {
  if (client.isBot) return;
  if (config.groupsEnabled === false) {
    send(client, { type: "groupError", message: "Group rooms are off right now." });
    return;
  }
  const def = groupRoomDefs().find((d) => d.id === groupId);
  if (!def) {
    send(client, { type: "groupError", message: "That room no longer exists." });
    return;
  }
  if (client.room) {
    send(client, { type: "groupError", message: "End your current chat first." });
    return;
  }
  if (client.groupId === groupId) {
    // Idempotent re-join (e.g. after a reconnect): resend the room state.
  } else {
    leaveGroup(client);
  }
  client.wantProfile = null;
  removeFromSearchQueue(client);
  let live = groupLive.get(groupId);
  if (!live) {
    live = { members: new Set() };
    groupLive.set(groupId, live);
  }
  live.members.add(client);
  client.groupId = groupId;
  client.state = "group";
  const rec = groupRecord(groupId);
  const messages = rec.messages.filter((m) => m.kind === "chat").slice(-100).map(groupPublicMessage);
  send(client, {
    type: "groupJoined",
    groupId,
    label: def.label,
    kind: def.kind,
    roomId: rec.roomId,
    you: { number: client.number, location: client.pool === WORLD_POOL ? "Around the world" : client.location || "" },
    members: groupMemberList(groupId),
    messages,
    reactions: flattenGroupReactions(rec),
    myFavorites: profileOf(client)?.favorites ? [...profileOf(client).favorites] : [],
  });
  broadcastGroupPresence(groupId);
  broadcastPresence();
}

function doGroupMessage(client, text, clientMsgId) {
  const gid = client.groupId;
  if (!gid) return;
  const live = groupLive.get(gid);
  if (!live || !live.members.has(client)) return;
  const now = Date.now();
  const rateWindowMs = clampInt(config.msgRateWindowSec, 1, 60, 5) * 1000;
  const rateLimit = clampInt(config.msgRateLimit, 1, 200, 15);
  client.msgTimes = (client.msgTimes || []).filter((t) => now - t < rateWindowMs);
  if (client.msgTimes.length >= rateLimit) {
    send(client, { type: "error", message: "You are sending messages too fast. Slow down a moment." });
    return;
  }
  client.msgTimes.push(now);
  const rec = groupRecord(gid);
  const hash = sessionHashOf(client);
  let msg = null;
  let isNew = true;
  if (clientMsgId) {
    const existing = rec.messages.find((m) => m.clientMsgId === clientMsgId && m.senderSession === hash);
    if (existing) {
      msg = existing;
      isNew = false;
    }
  }
  if (!msg) msg = appendChatMessage({ id: rec.roomId }, hash, "chat", text, clientMsgId);
  if (!msg) return;
  if (isNew) {
    counters.totalMessages++;
    msg.senderNumber = client.number;
    msg.senderLocation = client.pool === WORLD_POOL ? "Around the world" : client.location || "";
    if (!rec.participants.includes(hash)) rec.participants.push(hash);
  }
  rec.lastActivityAt = Date.now();
  saveChatStore();
  bumpProfile(client, "messagesSent");
  send(client, {
    type: "groupMsgAck",
    groupId: gid,
    clientMsgId: msg.clientMsgId,
    id: msg.id,
    seq: msg.seq,
    ts: msg.createdAt,
  });
  if (isNew) {
    const payload = { type: "groupMsg", groupId: gid, roomId: rec.roomId, msg: groupPublicMessage(msg) };
    for (const c of live.members) {
      if (c !== client) send(c, payload);
    }
  }
}

function doGroupTyping(client, value) {
  const gid = client.groupId;
  if (!gid) return;
  const live = groupLive.get(gid);
  if (!live) return;
  for (const c of live.members) {
    if (c !== client) send(c, { type: "groupTyping", groupId: gid, number: client.number, value });
  }
}

function doReact(client, msg) {
  const roomId = typeof msg.roomId === "string" ? msg.roomId : "";
  const seq = Math.floor(Number(msg.seq));
  const emoji = typeof msg.emoji === "string" ? msg.emoji : "";
  if (!roomId || !Number.isInteger(seq) || seq < 1 || !REACTION_EMOJIS.has(emoji)) return;
  const rec = chatRooms.get(roomId);
  if (!rec || rec.endedAt) return;
  const now = Date.now();
  if (client.lastReactAt && now - client.lastReactAt < 250) return;
  const isGroup = rec.mode === "group";
  if (isGroup) {
    const live = groupLive.get(rec.groupId);
    if (!live || !live.members.has(client) || client.groupId !== rec.groupId) return;
  } else if (!client.room || client.room.id !== roomId) {
    return;
  }
  if (!rec.reactions || typeof rec.reactions !== "object") rec.reactions = {};
  const map = rec.reactions[seq] || (rec.reactions[seq] = {});
  const key = sessionHashOf(client);
  if (map[key] === emoji) delete map[key];
  else map[key] = emoji;
  if (Object.keys(map).length === 0) delete rec.reactions[seq];
  client.lastReactAt = now;
  saveChatStore();
  if (isGroup) {
    const live = groupLive.get(rec.groupId);
    const payload = { type: "groupReaction", roomId, seq, byNumber: client.number, reactions: flattenGroupReactions(rec).filter((r) => r.seq === seq) };
    for (const c of live.members) send(c, payload);
  } else {
    const other = roomOther(client.room, client);
    const partnerHash = other ? sessionHashOf(other) : null;
    send(client, { type: "reaction", roomId, seq, mine: map[key] || null, theirs: partnerHash ? map[partnerHash] || null : null });
    if (other && !other.isBot) {
      send(other, { type: "reaction", roomId, seq, mine: partnerHash ? map[partnerHash] || null : null, theirs: map[key] || null });
    }
  }
}

function doFavorite(client, targetProfileId) {
  const mine = profileOf(client);
  if (!mine) return;
  let targetId = typeof targetProfileId === "string" && targetProfileId.length >= 8 && targetProfileId.length <= 64 ? targetProfileId : null;
  if (!targetId && client.room) {
    const other = roomOther(client.room, client);
    if (other && !other.isBot) targetId = other.profileId || null;
  }
  if (!targetId) return;
  const target = profiles[targetId];
  if (!target || target === mine) return;
  if (!Array.isArray(mine.favorites)) mine.favorites = [];
  if (!Array.isArray(target.favorites)) target.favorites = [];
  const wasMutual = mine.favorites.includes(targetId) && target.favorites.includes(mine.id);
  const idx = mine.favorites.indexOf(targetId);
  if (idx >= 0) mine.favorites.splice(idx, 1);
  else {
    mine.favorites.push(targetId);
    if (mine.favorites.length > 100) mine.favorites = mine.favorites.slice(-100);
  }
  save();
  const nowMine = mine.favorites.includes(targetId);
  const nowMutual = nowMine && target.favorites.includes(mine.id);
  send(client, { type: "favoriteChanged", profileId: targetId, mine: nowMine, mutual: nowMutual });
  if (nowMutual !== wasMutual) {
    for (const c of clients.values()) {
      if (c.profileId === targetId && c.ws && c.ws.readyState === 1) {
        send(c, { type: "favoriteChanged", profileId: mine.id, mine: target.favorites.includes(mine.id), mutual: nowMutual });
        break;
      }
    }
  }
}

function handleClientMessage(client, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  if (!msg || typeof msg.type !== "string") return;
  switch (msg.type) {
    case "hello":
      if (typeof msg.sessionId === "string" && msg.sessionId.length >= 8 && msg.sessionId.length <= 128) {
        client.sessionHash = hashSession(msg.sessionId);
      }
      if (client.sessionHash) resolveStrangerProfile(client, msg);
      if (client.state === "idle" || client.state === "searching") {
        const wasSearching = client.state === "searching";
        if (wasSearching) removeFromSearchQueue(client);
        if (typeof msg.location === "string") {
          client.location = poolForLocation(msg.location) === WORLD_POOL ? "Around the world" : msg.location.trim();
          client.pool = poolForLocation(msg.location);
        }
        if (msg.mode !== undefined) client.mode = cleanMode(msg.mode);
        if (msg.game !== undefined) client.game = cleanGame(msg.game, client.mode);
        if (wasSearching) {
          enqueueForSearch(client);
          broadcastPresence();
          tryMatch();
        }
      }
      break;
    case "start":
      doStart(client, msg.location, msg.mode, msg.game, msg.targetProfile);
      break;
    case "cancel":
      doCancel(client);
      break;
    case "skip":
      doSkip(client);
      break;
    case "msg":
      if (typeof msg.text === "string") {
        const clientMsgId =
          typeof msg.clientMsgId === "string" && msg.clientMsgId.length <= 64 ? msg.clientMsgId : null;
        doMessage(client, msg.text.slice(0, clampInt(config.maxMessageLength, 100, 5000, 2000)), clientMsgId);
      }
      break;
    case "msgRead":
      doMsgRead(client, Math.floor(Number(msg.seq)));
      break;
    case "rejoin":
      doRejoin(client, msg);
      break;
    case "block":
      doBlock(client);
      break;
    case "typing":
      doTyping(client, !!msg.value);
      break;
    case "rate":
      doRate(client, Math.sign(Number(msg.value) || 0));
      break;
    case "report":
      doReport(client, msg);
      break;
    case "gameInvite":
      doGameInvite(client, msg.game);
      break;
    case "gameAccept":
      doGameAccept(client, msg.game);
      break;
    case "gameDecline":
      doGameDecline(client);
      break;
    case "gameInviteCancel":
      doGameInviteCancel(client);
      break;
    case "gameMove":
      if (client.room) applyGameMove(client.room, client, msg);
      break;
    case "gameRestart":
      doGameRestart(client);
      break;
    case "gameClose":
      doGameClose(client);
      break;
    case "react":
      doReact(client, msg);
      break;
    case "favorite":
      doFavorite(client, typeof msg.profileId === "string" ? msg.profileId : null);
      break;
    case "joinGroup":
      doJoinGroup(client, typeof msg.groupId === "string" ? msg.groupId : "");
      break;
    case "leaveGroup":
      leaveGroup(client);
      break;
    case "groupMsg":
      if (typeof msg.text === "string") {
        doGroupMessage(
          client,
          msg.text.slice(0, clampInt(config.maxMessageLength, 100, 5000, 2000)),
          typeof msg.clientMsgId === "string" && msg.clientMsgId.length <= 64 ? msg.clientMsgId : null,
        );
      }
      break;
    case "groupTyping":
      doGroupTyping(client, !!msg.value);
      break;
  }
}

function endRoomAfterGrace(room, departed) {
  const other = roomOther(room, departed);
  if (other?.isBot) {
    removeBot(other);
    broadcastPresence();
    return;
  }
  markRoomEnded(room);
  rooms.delete(room.id);
  for (const c of [room.a, room.b]) {
    if (!c) continue;
    if (c.graceTimer) {
      clearTimeout(c.graceTimer);
      c.graceTimer = null;
    }
    c.room = null;
    if (c.state === "chatting") c.state = "idle";
  }
  if (other) send(other, { type: "partnerLeft" });
  broadcastPresence();
}

function removeClient(client) {
  // A socket that was swapped out by a rejoin is no longer registered.
  if (clients.get(client.id) !== client) return;
  removeFromSearchQueue(client);
  if (client.graceTimer) {
    clearTimeout(client.graceTimer);
    client.graceTimer = null;
  }
  const room = client.room;
  leaveGroup(client);
  clients.delete(client.id);
  // Grace period: a refresh or dropped signal keeps the room alive for
  // DISCONNECT_GRACE_MS so the same session can rejoin and catch up.
  if (room && client.state === "chatting" && (room.a === client || room.b === client)) {
    client.disconnectedAt = Date.now();
    const other = roomOther(room, client);
    if (other && !other.isBot && other.ws && clients.get(other.id) === other) {
      send(other, { type: "partnerAway", graceMs: graceMs() });
    }
    client.graceTimer = setTimeout(() => {
      if (client.room === room && (room.a === client || room.b === client)) {
        endRoomAfterGrace(room, client);
      }
    }, graceMs());
    client.graceTimer.unref?.();
    broadcastPresence();
    return;
  }
  if (client.timers) client.timers.forEach(clearTimeout);
  leaveRoom(client);
  broadcastPresence();
}

function doRejoin(client, msg) {
  const roomId = String(msg.roomId || "");
  const room = rooms.get(roomId);
  const rec = chatRooms.get(roomId);
  const myHash = sessionHashOf(client);
  if (!room || !rec || rec.endedAt || !rec.participants.includes(myHash)) {
    send(client, { type: "rejoinFailed", roomId });
    return;
  }
  removeFromSearchQueue(client);
  if (client.room && client.room !== room) leaveRoom(client);
  const partnerBefore = room.a && sessionHashOf(room.a) === myHash ? room.b : room.b && sessionHashOf(room.b) === myHash ? room.a : null;
  const slot = room.a && sessionHashOf(room.a) === myHash ? "a" : room.b && sessionHashOf(room.b) === myHash ? "b" : null;
  if (!slot) {
    send(client, { type: "rejoinFailed", roomId });
    return;
  }
  const oldClient = room[slot];
  const knownLocation = partnerBefore?.location || oldClient?.location || client.location || "";
  if (oldClient && oldClient !== client) {
    if (oldClient.graceTimer) {
      clearTimeout(oldClient.graceTimer);
      oldClient.graceTimer = null;
    }
    if (oldClient.timers) oldClient.timers.forEach(clearTimeout);
    if (room.game) {
      if (room.game.turnId === oldClient.id) room.game.turnId = client.id;
      if (room.game.winnerId === oldClient.id) room.game.winnerId = client.id;
    }
    if (room.gameInvite && room.gameInvite.fromId === oldClient.id) room.gameInvite.fromId = client.id;
    clients.delete(oldClient.id);
    oldClient.room = null;
    if (oldClient.state === "chatting") oldClient.state = "idle";
  }
  room[slot] = client;
  client.room = room;
  client.state = "chatting";
  client.mode = room.mode;
  client.pool = room.pool;
  client.location = room.pool === WORLD_POOL ? "Around the world" : knownLocation || client.location;
  const partner = roomOther(room, client);
  let lastSeq = Number(msg.lastSeq);
  if (!Number.isFinite(lastSeq) || lastSeq < 0) lastSeq = 0;
  lastSeq = Math.floor(lastSeq);
  let changed = false;
  const missed = rec.messages
    .filter((m) => m.seq > lastSeq && m.kind === "chat")
    .slice(-500)
    .map((m) => {
      const fromMe = m.senderSession === myHash;
      if (!fromMe && m.status === "sent") {
        m.status = "delivered";
        m.deliveredAt = Date.now();
        changed = true;
      }
      return {
        from: fromMe ? "you" : "partner",
        id: m.id,
        seq: m.seq,
        clientMsgId: m.clientMsgId,
        text: m.text,
        ts: m.createdAt,
        status: m.status,
      };
    });
  if (changed) saveChatStore();
  const locationLabel = room.pool === WORLD_POOL ? "Around the world" : client.location;
  send(client, {
    type: "rejoined",
    roomId,
    partner: partner ? { id: partner.id, profileId: partner.profileId || null, number: partner.number, health: strangerHealthLabel(partner) } : null,
    mode: room.mode,
    pool: room.pool,
    location: locationLabel,
    messages: missed,
    reactions: dmReactionsFor(rec, myHash, partner ? sessionHashOf(partner) : null),
    myFavorite: partner ? isFavorite(client, partner) : false,
    mutualKept: partner ? isFavorite(client, partner) && isFavorite(partner, client) : false,
    myRating: room.ratings?.[sessionHashOf(client)] || 0,
    lastSeq: rec.nextSeq - 1,
  });
  if (room.game) sendGameState(room);
  if (room.gameInvite) {
    if (room.gameInvite.fromId === client.id) send(client, { type: "gameInviteSent", game: room.gameInvite.kind });
    else send(client, { type: "gameInvite", game: room.gameInvite.kind });
  }
  if (partner && !partner.isBot) send(partner, { type: "partnerBack" });
  // Notify the partner about any of their messages we just marked delivered.
  broadcastPresence();
}

function disconnectByIp(ip) {
  for (const c of clients.values()) {
    if (c.ip === ip && c.ws) {
      leaveRoom(c);
      try {
        c.ws.close();
      } catch {}
    }
  }
}

function addBan(ip) {
  if (!banned.includes(ip)) {
    banned.push(ip);
    save();
    disconnectByIp(ip);
  }
}

// ---------------------------------------------------------------------------
// HTTP + WebSocket server
// ---------------------------------------------------------------------------
function parseRequestUrl(req) {
  try {
    return new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  } catch {
    return new URL("/", "http://localhost");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = parseRequestUrl(req);
    if (req.method === "OPTIONS") {
      res.writeHead(204, { ...corsHeaders(req), "Content-Length": "0" });
      res.end();
      return;
    }
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    if (url.pathname === "/ws") {
      res.writeHead(426, { "Content-Type": "text/plain" });
      res.end("Upgrade Required");
      return;
    }
    if (url.pathname === "/config.js" && req.method === "GET") {
      // Runtime frontend config (backend URLs for split deployments).
      try {
        const body = fs.readFileSync(path.join(__dirname, "..", "dist", "config.js"));
        res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" });
        res.end(body);
      } catch {
        res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" });
        res.end('window.__MPSTRANGERS_WS_URL__ = "";\nwindow.__MPSTRANGERS_API_BASE__ = "";\n');
      }
      return;
    }
    if (req.method === "GET" || req.method === "HEAD") return serveIndex(req, res);
    res.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain" });
    res.end("Method Not Allowed");
  } catch (error) {
    console.error("request failed", error);
    if (!res.headersSent) {
      res.writeHead(error?.statusCode || 500, { "Content-Type": "text/plain; charset=utf-8" });
    }
    if (!res.writableEnded) res.end("Internal Server Error");
  }
});
server.keepAliveTimeout = 5000;
server.headersTimeout = 10000;
server.requestTimeout = 30000;

let indexCache = null;
function getIndexCache() {
  try {
    const stat = fs.statSync(DIST);
    if (indexCache && indexCache.mtimeMs === stat.mtimeMs && indexCache.size === stat.size) {
      return indexCache;
    }
    const buffer = fs.readFileSync(DIST);
    const etag = `"${createHash("sha256").update(buffer).digest("hex").slice(0, 32)}"`;
    indexCache = {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      buffer,
      gzip: zlib.gzipSync(buffer, { level: 9 }),
      brotli: zlib.brotliCompressSync(buffer, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 },
      }),
      etag,
    };
    return indexCache;
  } catch {
    return null;
  }
}

function acceptsEncoding(req, encoding) {
  const header = req.headers["accept-encoding"];
  if (!header) return false;
  return header.split(",").some((part) => {
    const pieces = part.split(";").map((value) => value.trim().toLowerCase());
    if (pieces[0] !== encoding) return false;
    const quality = pieces.find((piece) => piece.startsWith("q="));
    return !quality || Number.parseFloat(quality.slice(2)) > 0;
  });
}

function serveIndex(req, res) {
  const asset = getIndexCache();
  if (!asset) {
    res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    if (req.method !== "HEAD") {
      res.end(
        "<!doctype html><html><body style='font-family:sans-serif;background:#0b0b14;color:#ddd;padding:40px'>" +
          "<h1>mpstrangers</h1><p>The app hasn't been built yet.</p>" +
          "<p>Run <code>npm install</code> then <code>npm run build</code>, then restart the server.</p></body></html>"
      );
    }
    return;
  }

  const ifNoneMatch = String(req.headers["if-none-match"] || "");
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    ETag: asset.etag,
    Vary: "Accept-Encoding",
    "Cache-Control": "public, max-age=0, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "SAMEORIGIN",
  };

  if (ifNoneMatch === "*" || ifNoneMatch.split(",").map((value) => value.trim()).includes(asset.etag)) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  let body = asset.buffer;
  if (acceptsEncoding(req, "br")) {
    body = asset.brotli;
    headers["Content-Encoding"] = "br";
  } else if (acceptsEncoding(req, "gzip")) {
    body = asset.gzip;
    headers["Content-Encoding"] = "gzip";
  }
  headers["Content-Length"] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === "HEAD" ? undefined : body);
}

// ---- REST admin API -------------------------------------------------------
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        const error = new Error("Request body too large");
        error.statusCode = 413;
        reject(error);
        req.pause();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

function authToken(req, url) {
  const a = req.headers["authorization"];
  if (a && a.startsWith("Bearer ")) return a.slice(7);
  return url.searchParams.get("token");
}
function corsHeaders(req) {
  const allowed = (process.env.CORS_ORIGIN || "*").split(",").map((v) => v.trim()).filter(Boolean);
  const origin = req?.headers?.origin || "";
  const allow = allowed.includes("*") ? "*" : allowed.includes(origin) ? origin : allowed[0] || "*";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    ...(allow !== "*" ? { Vary: "Origin" } : {}),
  };
}
function unauthorized(res, req) {
  res.writeHead(401, { "Content-Type": "application/json", ...(req ? corsHeaders(req) : {}) });
  res.end(JSON.stringify({ error: "unauthorized" }));
}
function adminClientsList() {
  const now = Date.now();
  return [...clients.values()]
    .filter((c) => !c.isBot)
    .map((c) => ({
      id: c.id,
      number: c.number,
      ip: c.ip,
      location: c.location || "",
      pool: c.pool || "",
      mode: c.mode,
      state: c.state,
      roomId: c.room ? c.room.id : null,
      connectedAt: c.connectedAt || now,
      onlineSec: Math.max(0, Math.round((now - (c.connectedAt || now)) / 1000)),
    }))
    .sort((a, b) => b.connectedAt - a.connectedAt);
}

async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;
  const json = (code, obj) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(req),
    });
    res.end(JSON.stringify(obj));
  };

  // login
  if (p === "/api/admin/login" && method === "POST") {
    const body = await readBody(req);
    if (typeof body.password === "string" && body.password === config.adminPassword) {
      return json(200, { token: issueAdminToken() });
    }
    return json(401, { error: "wrong password" });
  }

  // state
  if (p === "/api/admin/state" && method === "GET") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    let storedMessages = 0;
    for (const rec of chatRooms.values()) storedMessages += rec.messages.length;
    return json(200, {
      install,
      config: publicConfig(),
      stats: { ...computeStats(), storedRooms: chatRooms.size, storedMessages },
      reports,
      banned,
      clients: adminClientsList(),
      blockedCount: blockedPairs.size,
      profiles: adminProfilesList(),
      feedback: [...feedback].reverse(),
      system: adminSystemInfo(),
      groups: activeGroupList(),
    });
  }

  // config patch
  if (p === "/api/admin/config" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const numericRanges = {
      botWaitMs: [1000, 120000],
      graceMs: [1000, 120000],
      retentionHours: [1, 720],
      maxMessageLength: [100, 5000],
      msgRateLimit: [1, 200],
      msgRateWindowSec: [1, 60],
    };
    for (const [k, [lo, hi]] of Object.entries(numericRanges)) {
      if (k in body) config[k] = clampInt(body[k], lo, hi, config[k]);
    }
    if ("groupTopics" in body && Array.isArray(body.groupTopics)) {
      const cleanTopics = [
        ...new Set(body.groupTopics.map((x) => stripEmDashes(String(x || "")).slice(0, 30)).filter(Boolean)),
      ].slice(0, 12);
      if (cleanTopics.length) config.groupTopics = cleanTopics;
    }
    for (const k of [
      "regionLock",
      "allowedLocations",
      "defaultLocation",
      "botFill",
      "botPaused",
      "maintenance",
      "groupsEnabled",
      "adminPassword",
      "branding",
    ]) {
      if (k in body) {
        if (k === "branding" && body.branding && typeof body.branding === "object") {
          const merged = { ...config.branding, ...body.branding };
          if (body.branding.feedbackCategories && typeof body.branding.feedbackCategories === "object") {
            merged.feedbackCategories = {
              ...(config.branding.feedbackCategories || {}),
              ...body.branding.feedbackCategories,
            };
          }
          config.branding = cleanBranding(merged);
        } else {
          config[k] = body[k];
        }
      }
    }
    invalidatePublicConfigCache();
    save();
    broadcastConfig();
    return json(200, { config: publicConfig() });
  }

  // report resolve
  let m = p.match(/^\/api\/admin\/reports\/([^/]+)\/resolve$/);
  if (m && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const rep = reports.find((r) => r.id === m[1]);
    if (!rep) return json(404, { error: "not found" });
    rep.status = "resolved";
    save();
    return json(200, { report: rep });
  }

  // report ban (bans partner IP + marks report resolved)
  m = p.match(/^\/api\/admin\/reports\/([^/]+)\/ban$/);
  if (m && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const rep = reports.find((r) => r.id === m[1]);
    if (!rep) return json(404, { error: "not found" });
    if (rep.partnerIp) addBan(rep.partnerIp);
    rep.status = "banned";
    save();
    return json(200, { report: rep, banned });
  }

  // report delete
  m = p.match(/^\/api\/admin\/reports\/([^/]+)$/);
  if (m && method === "DELETE") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    reports = reports.filter((r) => r.id !== m[1]);
    save();
    return json(200, { ok: true });
  }

  // banned add
  if (p === "/api/admin/banned" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    if (body.ip) addBan(String(body.ip));
    return json(200, { banned });
  }

  // banned delete
  m = p.match(/^\/api\/admin\/banned\/(.+)$/);
  if (m && method === "DELETE") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    let ip = m[1];
    try {
      ip = decodeURIComponent(m[1]);
    } catch {
      return json(400, { error: "invalid address" });
    }
    banned = banned.filter((b) => b !== ip);
    save();
    return json(200, { ok: true, banned });
  }

  // live visitor disconnect
  if (p === "/api/admin/clients/disconnect" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const target = clients.get(String(body.id || ""));
    if (!target || target.isBot) return json(404, { error: "visitor not found" });
    if (target.graceTimer) { clearTimeout(target.graceTimer); target.graceTimer = null; }
    leaveRoom(target);
    clients.delete(target.id);
    try { target.ws?.close(); } catch {}
    broadcastPresence();
    return json(200, { ok: true, clients: adminClientsList() });
  }

  // live visitor ban by IP (also disconnects everyone from that IP)
  if (p === "/api/admin/clients/ban" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const target = clients.get(String(body.id || ""));
    if (!target || target.isBot) return json(404, { error: "visitor not found" });
    addBan(target.ip);
    return json(200, { ok: true, banned, clients: adminClientsList() });
  }

  // clear all blocked stranger pairs
  if (p === "/api/admin/groups/close" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const gid = typeof body.id === "string" ? body.id : "";
    const live = groupLive.get(gid);
    const rec = chatRooms.get(`grp:${gid}`);
    if (!live && !rec) return json(404, { error: "group not found" });
    if (live) {
      for (const c of [...live.members]) {
        send(c, { type: "groupClosed", groupId: gid });
        c.groupId = "";
        if (c.state === "group") c.state = "idle";
      }
      groupLive.delete(gid);
    }
    if (rec) rec.endedAt = Date.now();
    saveChatStore();
    broadcastPresence();
    return json(200, { ok: true, groups: activeGroupList() });
  }

  if (p === "/api/admin/blocked/clear" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    blockedPairs.clear();
    saveChatStore();
    return json(200, { ok: true, blockedCount: 0 });
  }

  // stranger profile: ban last-seen IP and disconnect their live clients
  if (p === "/api/admin/profiles/ban" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const rec = profiles[String(body.id || "")];
    if (!rec) return json(404, { error: "profile not found" });
    if (rec.lastIp) addBan(rec.lastIp);
    for (const c of [...clients.values()]) {
      if (!c.isBot && c.profileId === rec.id) {
        if (c.graceTimer) { clearTimeout(c.graceTimer); c.graceTimer = null; }
        leaveRoom(c);
        clients.delete(c.id);
        try { c.ws?.close(); } catch {}
      }
    }
    broadcastPresence();
    return json(200, { ok: true, banned, profiles: adminProfilesList() });
  }

  // stranger profile: delete the health record (history reset)
  if (p === "/api/admin/profiles/delete" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const id = String(body.id || "");
    if (!profiles[id]) return json(404, { error: "profile not found" });
    delete profiles[id];
    for (const c of clients.values()) {
      if (!c.isBot && c.profileId === id) c.profileId = null;
    }
    save();
    return json(200, { ok: true, profiles: adminProfilesList() });
  }

  // Kept matches: mutual favorites for a visitor session, shown on the
  // home page with online status and a chat-again action.
  if (p === "/api/kept" && method === "POST") {
    const body = await readBody(req);
    const sid = typeof body.sessionId === "string" ? body.sessionId : "";
    if (sid.length < 8 || sid.length > 128) return json(400, { error: "sessionId required" });
    const hash = hashSession(sid);
    const mine = Object.values(profiles).find((r) => Array.isArray(r.installHashes) && r.installHashes.includes(hash)) || null;
    if (!mine || !Array.isArray(mine.favorites)) return json(200, { kept: [] });
    const kept = [];
    for (const tid of mine.favorites) {
      const t = profiles[tid];
      if (!t || !Array.isArray(t.favorites) || !t.favorites.includes(mine.id)) continue;
      let online = false;
      for (const c of clients.values()) {
        if (c.profileId === tid && c.ws && c.ws.readyState === 1) {
          online = true;
          break;
        }
      }
      kept.push({ profileId: tid, number: t.number, location: t.lastLocation || "", online, lastSeenAt: t.lastSeenAt || "" });
    }
    kept.sort((x, y) => String(y.lastSeenAt).localeCompare(String(x.lastSeenAt)));
    return json(200, { kept: kept.slice(0, 50) });
  }

  // Website feedback: public inbox that goes straight to the admin panel.
  // Separate from stranger moderation reports; helps spot bugs and areas
  // to optimize. Rate limited to one message per IP per 20 seconds.
  if (p === "/api/feedback" && method === "POST") {
    const ip = clientIpFromRequest(req);
    const now = Date.now();
    if (now - (feedbackLastByIp.get(ip) || 0) < 20000) {
      return json(429, { error: "Please wait a moment before sending more feedback." });
    }
    const body = await readBody(req);
    const message = stripEmDashes(String(body?.message || "")).slice(0, 2000).trim();
    if (message.length < 3) return json(400, { error: "Please write a little more." });
    const categories = ["bug", "connection", "slow", "suggestion", "other"];
    const category = categories.includes(body?.category) ? body.category : "other";
    feedbackLastByIp.set(ip, now);
    feedback.push({
      id: rid(),
      category,
      message,
      context: stripEmDashes(String(body?.context || "")).slice(0, 120),
      ip,
      at: now,
      status: "new",
    });
    if (feedback.length > 500) feedback = feedback.slice(-500);
    save();
    return json(200, { ok: true });
  }

  // Website feedback inbox: mark reviewed (admin only)
  if (p === "/api/admin/feedback/reviewed" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const item = feedback.find((f) => f.id === String(body.id || ""));
    if (!item) return json(404, { error: "feedback not found" });
    item.status = "reviewed";
    save();
    return json(200, { ok: true, feedback: [...feedback].reverse() });
  }

  // Website feedback inbox: delete (admin only)
  if (p === "/api/admin/feedback/delete" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    const id = String(body.id || "");
    if (!feedback.some((f) => f.id === id)) return json(404, { error: "feedback not found" });
    feedback = feedback.filter((f) => f.id !== id);
    save();
    return json(200, { ok: true, feedback: [...feedback].reverse() });
  }

  // health
  if (p === "/api/health" && method === "GET") {
    let storedMessages = 0;
    for (const rec of chatRooms.values()) storedMessages += rec.messages.length;
    return json(200, {
      ok: true,
      ...computeStats(),
      storedRooms: chatRooms.size,
      storedMessages,
      retentionHours: retentionMs() / 3600000,
      disconnectGraceSeconds: graceMs() / 1000,
    });
  }

  // export full portable backup (install id + mac + config + moderation)
  if (p === "/api/admin/export" && method === "GET") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    return json(200, {
      app: "mpstrangers",
      exportedAt: new Date().toISOString(),
      install,
      config: publicConfig(),
      reports,
      banned,
      blocked: [...blockedPairs],
      profiles: Object.values(profiles),
      feedback,
    });
  }

  // import a portable backup (transfer settings to a new domain/host)
  if (p === "/api/admin/import" && method === "POST") {
    const t = authToken(req, url);
    if (!t || !hasAdminToken(t)) return unauthorized(res, req);
    const body = await readBody(req);
    if (!body || typeof body !== "object" || !body.config) {
      return json(400, { error: "invalid backup: missing config" });
    }
    const imp = body.config;
    config = {
      ...config,
      ...imp,
      branding: cleanBranding({ ...DEFAULT_CONFIG.branding, ...(imp.branding || {}) }),
    };
    if (!Array.isArray(config.allowedLocations) || config.allowedLocations.length === 0) {
      config.allowedLocations = [imp.allowedLocation || config.defaultLocation];
    }
    if (!Array.isArray(config.branding.sections) || config.branding.sections.length === 0) {
      config.branding.sections = DEFAULT_CONFIG.branding.sections;
    }
    if (typeof imp.adminPassword === "string" && imp.adminPassword) config.adminPassword = imp.adminPassword;
    if (Array.isArray(body.reports)) reports = body.reports;
    if (Array.isArray(body.banned)) banned = body.banned.map(String);
    if (Array.isArray(body.feedback)) {
      feedback = body.feedback.filter((f) => f && typeof f.id === "string" && f.id);
    }
    if (Array.isArray(body.profiles)) {
      profiles = {};
      for (const rec of body.profiles) {
        if (rec && typeof rec.id === "string" && rec.id) profiles[rec.id] = rec;
      }
    }
    if (Array.isArray(body.blocked)) {
      blockedPairs.clear();
      for (const key of body.blocked) if (typeof key === "string" && key.includes("|")) blockedPairs.add(key);
      saveChatStore();
    }
    if (body.install && body.install.id) install = { ...install, ...body.install };
    invalidatePublicConfigCache();
    save();
    broadcastConfig();
    return json(200, { install, config: publicConfig() });
  }

  json(404, { error: "not found" });
}

// ---- WebSocket -------------------------------------------------------------
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_WS_PAYLOAD_BYTES,
  perMessageDeflate: {
    threshold: 256,
    zlibDeflateOptions: { level: 6 },
  },
});

server.on("upgrade", (req, socket, head) => {
  try {
    const url = parseRequestUrl(req);
    if (url.pathname === "/ws") {
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
    } else {
      socket.destroy();
    }
  } catch {
    socket.destroy();
  }
});

wss.on("connection", (ws, req) => {
  const ip = clientIpFromRequest(req);
  const id = randomUUID();
  const client = {
    id,
    ws,
    ip,
    isBot: false,
    location: "",
    mode: "chat",
    game: null,
    pool: "",
    state: "idle",
    room: null,
    number: rand6(),
    searchStart: 0,
    searchQueueKey: "",
    isAlive: true,
    timers: [],
    sessionHash: null,
    profileId: null,
    userAgent: String(req.headers["user-agent"] || "").slice(0, 180),
    connectedAt: Date.now(),
    graceTimer: null,
    disconnectedAt: 0,
    msgTimes: [],
  };
  clients.set(id, client);

  ws.on("pong", () => {
    client.isAlive = true;
    client.missedPings = 0;
  });
  ws.on("message", (data) => {
    try {
      handleClientMessage(client, data.toString());
    } catch (error) {
      console.error("client message failed", error);
    }
  });
  ws.on("close", () => removeClient(client));
  ws.on("error", () => {
    try {
      ws.close();
    } catch {}
  });

  send(client, { type: "welcome", id, config: publicConfig() });
  lastPresencePayload = "";
  broadcastPresence();
});

// Drop half-open sockets (common on mobile and international networks) so
// searching/chatting state cannot get stuck on a connection that is gone.
setInterval(() => {
  for (const client of clients.values()) {
    if (client.isBot || !client.ws) continue;
    if (!client.isAlive) {
      client.missedPings = (client.missedPings || 0) + 1;
      if (client.missedPings >= 2) {
        try {
          client.ws.terminate();
        } catch {}
        continue;
      }
      // One missed pong can just be a slow network; ping again next cycle.
      try {
        client.ws.ping();
      } catch {
        try { client.ws.terminate(); } catch {}
      }
      continue;
    }
    client.isAlive = false;
    try {
      client.ws.ping();
    } catch {
      try {
        client.ws.terminate();
      } catch {}
    }
  }
}, HEARTBEAT_MS).unref?.();

// periodic matchmaking tick (catches bot-fill timing + stragglers)
setInterval(() => {
  tryMatch();
}, MATCH_TICK_MS).unref?.();

server.listen(PORT, "0.0.0.0", () => {
  console.log(`mpstrangers server listening on http://0.0.0.0:${PORT}`);
  console.log(`admin panel: http://localhost:${PORT}/admin  (default password: ${config.adminPassword})`);
});
