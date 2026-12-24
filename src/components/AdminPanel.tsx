import type * as React from "react";
import { Children, cloneElement, isValidElement, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Activity,
  Ban,
  Download,
  Eye,
  GripVertical,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessagesSquare,
  Paintbrush,
  X,
  RefreshCw,
  Pause,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wrench,
} from "lucide-react";
import { LogoMark, Wordmark } from "./Logo";
import type { Branding, ServerConfig } from "../lib/realtime";

type Report = {
  id: string;
  reporterId: string | null;
  partnerId: string | null;
  partnerNumber: number | null;
  partnerIp: string | null;
  reason: string;
  at: number;
  status: string;
};

type AdminStats = {
  online: number;
  searching: number;
  chatting: number;
  totalChats: number;
  totalMessages: number;
  openReports: number;
  storedRooms?: number;
  storedMessages?: number;
};

type LiveClient = {
  id: string;
  number: number;
  ip: string;
  location: string;
  pool: string;
  mode: string;
  state: string;
  roomId: string | null;
  connectedAt: number;
  onlineSec: number;
};

type StrangerProfile = {
  id: string;
  number: number;
  healthScore: number;
  healthLabel: string;
  good: number;
  bad: number;
  reports: number;
  blocksReceived: number;
  skipsReceived: number;
  chats: number;
  messagesSent: number;
  firstSeenAt: string;
  lastSeenAt: string;
  lastIp: string;
  lastLocation: string;
};

type FeedbackItem = {
  id: string;
  category: string;
  message: string;
  context: string;
  ip: string;
  at: number;
  status: string;
};

type SystemInfo = {
  uptimeSec: number;
  nodeVersion: string;
  platform: string;
  pid: number;
  memoryMb: number;
  heapMb: number;
  install: { id: string; mac: string; createdAt: string; domain?: string };
  config: {
    regionLock: boolean;
    allowedLocations: string[];
    defaultLocation: string;
    botFill: boolean;
    botPaused: boolean;
    maintenance: boolean;
    botWaitMs: number;
    graceMs: number;
    retentionHours: number;
  };
  matchmaking: AdminStats & { waiting?: Record<string, number> };
  storage: {
    dataBytes: number;
    chatstoreBytes: number;
    storedRooms: number;
    storedMessages: number;
    profiles: number;
    reportsOpen: number;
    reportsTotal: number;
    feedbackNew: number;
    feedbackTotal: number;
    banned: number;
    blockedPairs: number;
  };
  services: { name: string; ok: boolean; detail: string }[];
};

type AdminGroup = {
  id: string;
  label: string;
  kind: string;
  members: number;
  messages: number;
  persistent: boolean;
};

type AdminState = {
  config: ServerConfig;
  stats: AdminStats;
  reports: Report[];
  banned: string[];
  clients?: LiveClient[];
  blockedCount?: number;
  profiles?: StrangerProfile[];
  feedback?: FeedbackItem[];
  install?: { id: string; mac: string; createdAt: string; domain?: string };
  system?: SystemInfo;
  groups?: AdminGroup[];
};

type Draft = {
  siteName: string;
  heroLine1: string;
  heroAccent: string;
  heroLine2: string;
  heroSubtitle: string;
  accent: string;
  accent2: string;
  interestText: string;
  howItWorks: { title: string; text: string }[];
  houseRules: { title: string; text: string }[];
  footer: string;
  onlineLabel: string;
  regionNote: string;
  sections: string[];
  allowedLocations: string[];
  defaultLocation: string;
  pageTitle: string;
  metaDescription: string;
  startButton: string;
  intentChatLabel: string;
  intentChatText: string;
  intentDatingLabel: string;
  intentDatingText: string;
  areaLabel: string;
  areaHint: string;
  feedbackButtonLabel: string;
  maintenanceText: string;
  bannedText: string;
  fullText: string;
  searchingChat: string;
  searchingDating: string;
  peopleLiveLabel: string;
  lookingNowLabel: string;
  cancelLabel: string;
  matchingFeedbackLabel: string;
  matchingTipsText: string;
  datingTipsText: string;
  skipLabel: string;
  typingLabel: string;
  reportTitle: string;
  reportText: string;
  endTitleStranger: string;
  endTitleYou: string;
  endSubStranger: string;
  endSubYou: string;
  rateChatLabel: string;
  newStrangerLabel: string;
  homeLabel: string;
  feedbackTitle: string;
  feedbackPlaceholder: string;
  feedbackSubmit: string;
  feedbackThanks: string;
  feedbackThanksSub: string;
  feedbackIntro: string;
  feedbackTypeLabel: string;
  feedbackMessageLabel: string;
  feedbackDoneLabel: string;
  feedbackCatBug: string;
  feedbackCatConnection: string;
  feedbackCatSlow: string;
  feedbackCatSuggestion: string;
  feedbackCatOther: string;
  keepInTouchLabel: string;
  keptLabel: string;
  mutualKeptText: string;
  keptTitle: string;
  chatAgainLabel: string;
  waitingForText: string;
  groupsTitle: string;
  groupsSubtitle: string;
  joinLabel: string;
  leaveLabel: string;
  membersLabel: string;
  youLabel: string;
  groupTypingText: string;
  groupEmptyText: string;
  roomClosedText: string;
};

const SECTION_LABELS: Record<string, string> = {
  hero: "Hero",
  groups: "Group rooms",
  howItWorks: "How it works",
  houseRules: "House rules",
  footer: "Footer",
};

const REASON_LABELS: Record<string, string> = {
  harassment: "Harassment / hate",
  sexual: "Sexual content",
  spam: "Spam / scam",
  minor: "Underage",
  other: "Other",
};

const TOKEN_KEY = "ts_admin_token";
// When the frontend is hosted separately from the Node backend, point
// admin requests at the backend origin. Priority:
// runtime config.js > VITE_API_BASE env > same origin.
const API_BASE = (
  (window as unknown as { __MPSTRANGERS_API_BASE__?: string }).__MPSTRANGERS_API_BASE__ ||
  import.meta.env.VITE_API_BASE ||
  ""
).replace(/\/$/, "");

function brandingToDraft(b: Branding, allowed: string[], def: string): Draft {
  return {
    siteName: b.siteName,
    heroLine1: b.heroLine1,
    heroAccent: b.heroAccent,
    heroLine2: b.heroLine2,
    heroSubtitle: b.heroSubtitle,
    accent: b.accent,
    accent2: b.accent2,
    interestText: b.interestSuggestions.join(", "),
    howItWorks: b.howItWorks.slice(0, 3).map((x) => ({ ...x })),
    houseRules: b.houseRules.slice(0, 3).map((x) => ({ ...x })),
    footer: b.footer,
    onlineLabel: b.onlineLabel,
    regionNote: b.regionNote,
    sections: [...b.sections],
    pageTitle: b.pageTitle ?? "mpstrangers: anonymous chat with a random stranger",
    metaDescription: b.metaDescription ?? "Get dropped into a chat with a random stranger from anywhere on earth. No names, no history, no traces. Say hi and vanish when you're done.",
    startButton: b.startButton ?? "Start",
    intentChatLabel: b.intentChatLabel ?? "Chat",
    intentChatText: b.intentChatText ?? "Just talk with a random stranger.",
    intentDatingLabel: b.intentDatingLabel ?? "Dating",
    intentDatingText: b.intentDatingText ?? "Meet someone new. Still anonymous, still instant.",
    areaLabel: b.areaLabel ?? "Your area",
    areaHint: b.areaHint ?? "(used to match you nearby, or choose the world)",
    feedbackButtonLabel: b.feedbackButtonLabel ?? "Report a problem or suggest an improvement",
    maintenanceText: b.maintenanceText ?? "We're temporarily closed for maintenance. Check back soon.",
    bannedText: b.bannedText ?? "You've been blocked from this chat.",
    fullText: b.fullText ?? "We're at capacity right now. Try again in a bit.",
    searchingChat: b.searchingChat ?? "Looking for someone in {area}...",
    searchingDating: b.searchingDating ?? "Looking for your match in {area}...",
    peopleLiveLabel: b.peopleLiveLabel ?? "people live",
    lookingNowLabel: b.lookingNowLabel ?? "looking right now",
    cancelLabel: b.cancelLabel ?? "Cancel",
    matchingFeedbackLabel: b.matchingFeedbackLabel ?? "Connection problem? Tell the admin",
    matchingTipsText: b.matchingTips?.join("\n") ?? "",
    datingTipsText: b.datingTips?.join("\n") ?? "",
    skipLabel: b.skipLabel ?? "Skip",
    typingLabel: b.typingLabel ?? "Stranger is typing",
    reportTitle: b.reportTitle ?? "Report this stranger?",
    reportText: b.reportText ?? "Stranger #{number} · the chat ends immediately and you'll get a new one.",
    endTitleStranger: b.endTitleStranger ?? "Stranger has disconnected.",
    endTitleYou: b.endTitleYou ?? "You ended the chat.",
    endSubStranger: b.endSubStranger ?? "That is the nature of strangers. They come and go. Ready for the next one?",
    endSubYou: b.endSubYou ?? "No hard feelings. There are plenty more strangers out there.",
    rateChatLabel: b.rateChatLabel ?? "How was this chat?",
    newStrangerLabel: b.newStrangerLabel ?? "New stranger",
    homeLabel: b.homeLabel ?? "Home",
    feedbackTitle: b.feedbackTitle ?? "Report a website problem",
    feedbackPlaceholder: b.feedbackPlaceholder ?? "Example: on my phone the matching screen took a long time to connect this evening...",
    feedbackSubmit: b.feedbackSubmit ?? "Send to admin",
    feedbackThanks: b.feedbackThanks ?? "Thanks, your feedback reached the admin.",
    feedbackThanksSub: b.feedbackThanksSub ?? "Bug reports like this are how the site gets faster and more reliable.",
    feedbackIntro: b.feedbackIntro ?? "Sent directly to the admin to help improve the website. This is separate from reporting a stranger in chat.",
    feedbackTypeLabel: b.feedbackTypeLabel ?? "Type",
    feedbackMessageLabel: b.feedbackMessageLabel ?? "What happened, or what would you improve?",
    feedbackDoneLabel: b.feedbackDoneLabel ?? "Done",
    feedbackCatBug: b.feedbackCategories?.bug ?? "Bug or something broken",
    feedbackCatConnection: b.feedbackCategories?.connection ?? "Connection problem",
    feedbackCatSlow: b.feedbackCategories?.slow ?? "Slow or laggy",
    feedbackCatSuggestion: b.feedbackCategories?.suggestion ?? "Suggestion to improve the site",
    feedbackCatOther: b.feedbackCategories?.other ?? "Other",
    keepInTouchLabel: b.keepInTouchLabel ?? "Keep in touch",
    keptLabel: b.keptLabel ?? "Kept in touch",
    mutualKeptText: b.mutualKeptText ?? "You both kept in touch — find each other again anytime from the home screen.",
    keptTitle: b.keptTitle ?? "People you kept",
    chatAgainLabel: b.chatAgainLabel ?? "Chat again",
    waitingForText: b.waitingForText ?? "Looking for them again. We will connect you when they are online.",
    groupsTitle: b.groupsTitle ?? "Group rooms",
    groupsSubtitle: b.groupsSubtitle ?? "Jump into a public room and talk with everyone at once.",
    joinLabel: b.joinLabel ?? "Join",
    leaveLabel: b.leaveLabel ?? "Leave",
    membersLabel: b.membersLabel ?? "members",
    youLabel: b.youLabel ?? "You",
    groupTypingText: b.groupTypingText ?? "#{number} is typing",
    groupEmptyText: b.groupEmptyText ?? "Be the first to say hi.",
    roomClosedText: b.roomClosedText ?? "This room was closed.",
    allowedLocations: [...allowed],
    defaultLocation: def,
  };
}

export function AdminPanel() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [state, setState] = useState<AdminState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"dashboard" | "customize">("dashboard");

  // settings form (operational, saved immediately)
  const [regionLock, setRegionLock] = useState(true);
  const [botFill, setBotFill] = useState(true);
  const [botPaused, setBotPaused] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [botWaitSec, setBotWaitSec] = useState(8);
  const [graceSec, setGraceSec] = useState(30);
  const [retentionHours, setRetentionHours] = useState(24);
  const [maxMessageLength, setMaxMessageLength] = useState(2000);
  const [msgRateLimit, setMsgRateLimit] = useState(15);
  const [msgRateWindowSec, setMsgRateWindowSec] = useState(5);
  const [groupsEnabled, setGroupsEnabled] = useState(true);
  const [groupTopicsText, setGroupTopicsText] = useState("");
  const limitsInited = useRef(false);

  // customize draft
  const [draft, setDraft] = useState<Draft | null>(null);
  const draftInited = useRef(false);

  useEffect(() => {
    document.title = "Admin · mpstrangers";
  }, []);

  const api = useCallback(
    async (path: string, opts: RequestInit = {}) => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
      if (res.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        throw new Error("unauthorized");
      }
      return res.json().catch(() => ({}));
    },
    [token]
  );

  const load = useCallback(async () => {
    try {
      const s = (await api("/api/admin/state")) as AdminState;
      setState(s);
      setRegionLock(s.config.regionLock);
      setBotFill(s.config.botFill);
      setBotPaused(!!s.config.botPaused);
      setGroupsEnabled(s.config.groupsEnabled !== false);
      setGroupTopicsText((s.config.groupTopics ?? []).join(", "));
      setMaintenance(s.config.maintenance);
      if (!limitsInited.current) {
        setBotWaitSec(Math.round((s.config.botWaitMs ?? 8000) / 1000));
        setGraceSec(Math.round((s.config.graceMs ?? 30000) / 1000));
        setRetentionHours(s.config.retentionHours ?? 24);
        setMaxMessageLength(s.config.maxMessageLength ?? 2000);
        setMsgRateLimit(s.config.msgRateLimit ?? 15);
        setMsgRateWindowSec(s.config.msgRateWindowSec ?? 5);
        limitsInited.current = true;
      }
      if (!draftInited.current) {
        setDraft(brandingToDraft(s.config.branding, s.config.allowedLocations, s.config.defaultLocation));
        draftInited.current = true;
      }
    } catch {
      /* token invalid */
    }
  }, [api]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  useEffect(() => {
    if (!token) return;
    const id = setInterval(() => load(), 5000);
    return () => clearInterval(id);
  }, [token, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      const { token: t } = (await res.json()) as { token: string };
      localStorage.setItem(TOKEN_KEY, t);
      setToken(t);
    } else {
      setLoginError("Wrong password. Try the one you set in the server config.");
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setState(null);
    draftInited.current = false;
  };

  const closeGroup = async (groupId: string) => {
    try {
      await api("/api/admin/groups/close", { method: "POST", body: JSON.stringify({ id: groupId }) });
      setToast("Room closed.");
      await load();
    } catch {
      /* handled */
    }
  };

  const saveConfig = async () => {
    setBusy(true);
    try {
      const patch: Record<string, unknown> = {
        regionLock,
        botFill,
        botPaused,
        maintenance,
        botWaitMs: Math.round(botWaitSec * 1000),
        graceMs: Math.round(graceSec * 1000),
        retentionHours,
        maxMessageLength,
        msgRateLimit,
        msgRateWindowSec,
        groupsEnabled,
        groupTopics: groupTopicsText.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12),
      };
      if (newPassword.trim()) patch.adminPassword = newPassword.trim();
      const r = (await api("/api/admin/config", { method: "POST", body: JSON.stringify(patch) })) as {
        config: ServerConfig;
      };
      setState((st) => (st ? { ...st, config: r.config } : st));
      setNewPassword("");
      setToast("Settings saved.");
    } catch {
      /* handled */
    } finally {
      setBusy(false);
    }
  };

  const disconnectClient = async (id: string) => {
    if (!window.confirm("Disconnect this visitor now? Their chat will end.")) return;
    try {
      const r = (await api("/api/admin/clients/disconnect", { method: "POST", body: JSON.stringify({ id }) })) as { clients?: LiveClient[] };
      setState((st) => (st ? { ...st, clients: r.clients ?? st.clients } : st));
      setToast("Visitor disconnected.");
    } catch { /* handled */ }
  };

  const banClient = async (id: string) => {
    if (!window.confirm("Ban this visitor's IP address? They will be disconnected and blocked from chatting.")) return;
    try {
      const r = (await api("/api/admin/clients/ban", { method: "POST", body: JSON.stringify({ id }) })) as { banned?: string[]; clients?: LiveClient[] };
      setState((st) => (st ? { ...st, banned: r.banned ?? st.banned, clients: r.clients ?? st.clients } : st));
      setToast("Visitor IP banned.");
    } catch { /* handled */ }
  };

  const banProfile = async (id: string) => {
    if (!window.confirm("Ban this stranger profile's last IP address? They will be disconnected and blocked from chatting.")) return;
    try {
      const r = (await api("/api/admin/profiles/ban", { method: "POST", body: JSON.stringify({ id }) })) as { banned?: string[]; profiles?: StrangerProfile[] };
      setState((st) => (st ? { ...st, banned: r.banned ?? st.banned, profiles: r.profiles ?? st.profiles } : st));
      setToast("Stranger profile IP banned.");
    } catch { /* handled */ }
  };

  const deleteProfile = async (id: string, number: number) => {
    if (!window.confirm(`Delete the health record for stranger #${number}? Their ratings and report history will reset.`)) return;
    try {
      const r = (await api("/api/admin/profiles/delete", { method: "POST", body: JSON.stringify({ id }) })) as { profiles?: StrangerProfile[] };
      setState((st) => (st ? { ...st, profiles: r.profiles ?? st.profiles } : st));
      setToast("Stranger profile record deleted.");
    } catch { /* handled */ }
  };

  const markFeedbackReviewed = async (id: string) => {
    try {
      const r = (await api("/api/admin/feedback/reviewed", { method: "POST", body: JSON.stringify({ id }) })) as { feedback?: FeedbackItem[] };
      setState((st) => (st ? { ...st, feedback: r.feedback ?? st.feedback } : st));
    } catch { /* handled */ }
  };

  const deleteFeedback = async (id: string) => {
    if (!window.confirm("Delete this feedback message?")) return;
    try {
      const r = (await api("/api/admin/feedback/delete", { method: "POST", body: JSON.stringify({ id }) })) as { feedback?: FeedbackItem[] };
      setState((st) => (st ? { ...st, feedback: r.feedback ?? st.feedback } : st));
      setToast("Feedback deleted.");
    } catch { /* handled */ }
  };

  const clearBlocked = async () => {
    if (!window.confirm("Clear all blocked stranger pairs? Blocked people may be matched again.")) return;
    try {
      await api("/api/admin/blocked/clear", { method: "POST", body: "{}" });
      setState((st) => (st ? { ...st, blockedCount: 0 } : st));
      setToast("Blocked pairs cleared.");
    } catch { /* handled */ }
  };

  const publish = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const interests = draft.interestText
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      const branding: Branding = {
        siteName: draft.siteName,
        heroLine1: draft.heroLine1,
        heroAccent: draft.heroAccent,
        heroLine2: draft.heroLine2,
        heroSubtitle: draft.heroSubtitle,
        accent: draft.accent,
        accent2: draft.accent2,
        interestSuggestions: interests,
        howItWorks: draft.howItWorks.slice(0, 3),
        houseRules: draft.houseRules.slice(0, 3),
        footer: draft.footer,
        onlineLabel: draft.onlineLabel,
        regionNote: draft.regionNote,
        sections: draft.sections,
        pageTitle: draft.pageTitle,
        metaDescription: draft.metaDescription,
        startButton: draft.startButton,
        intentChatLabel: draft.intentChatLabel,
        intentChatText: draft.intentChatText,
        intentDatingLabel: draft.intentDatingLabel,
        intentDatingText: draft.intentDatingText,
        areaLabel: draft.areaLabel,
        areaHint: draft.areaHint,
        feedbackButtonLabel: draft.feedbackButtonLabel,
        maintenanceText: draft.maintenanceText,
        bannedText: draft.bannedText,
        fullText: draft.fullText,
        searchingChat: draft.searchingChat,
        searchingDating: draft.searchingDating,
        peopleLiveLabel: draft.peopleLiveLabel,
        lookingNowLabel: draft.lookingNowLabel,
        cancelLabel: draft.cancelLabel,
        matchingFeedbackLabel: draft.matchingFeedbackLabel,
        matchingTips: draft.matchingTipsText.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20),
        datingTips: draft.datingTipsText.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 10),
        skipLabel: draft.skipLabel,
        typingLabel: draft.typingLabel,
        reportTitle: draft.reportTitle,
        reportText: draft.reportText,
        endTitleStranger: draft.endTitleStranger,
        endTitleYou: draft.endTitleYou,
        endSubStranger: draft.endSubStranger,
        endSubYou: draft.endSubYou,
        rateChatLabel: draft.rateChatLabel,
        newStrangerLabel: draft.newStrangerLabel,
        homeLabel: draft.homeLabel,
        feedbackTitle: draft.feedbackTitle,
        feedbackPlaceholder: draft.feedbackPlaceholder,
        feedbackSubmit: draft.feedbackSubmit,
        feedbackThanks: draft.feedbackThanks,
        feedbackThanksSub: draft.feedbackThanksSub,
        feedbackIntro: draft.feedbackIntro,
        feedbackTypeLabel: draft.feedbackTypeLabel,
        feedbackMessageLabel: draft.feedbackMessageLabel,
        feedbackDoneLabel: draft.feedbackDoneLabel,
        keepInTouchLabel: draft.keepInTouchLabel,
        keptLabel: draft.keptLabel,
        mutualKeptText: draft.mutualKeptText,
        keptTitle: draft.keptTitle,
        chatAgainLabel: draft.chatAgainLabel,
        waitingForText: draft.waitingForText,
        groupsTitle: draft.groupsTitle,
        groupsSubtitle: draft.groupsSubtitle,
        joinLabel: draft.joinLabel,
        leaveLabel: draft.leaveLabel,
        membersLabel: draft.membersLabel,
        youLabel: draft.youLabel,
        groupTypingText: draft.groupTypingText,
        groupEmptyText: draft.groupEmptyText,
        roomClosedText: draft.roomClosedText,
        feedbackCategories: {
          bug: draft.feedbackCatBug,
          connection: draft.feedbackCatConnection,
          slow: draft.feedbackCatSlow,
          suggestion: draft.feedbackCatSuggestion,
          other: draft.feedbackCatOther,
        },
      };
      const r = (await api("/api/admin/config", {
        method: "POST",
        body: JSON.stringify({
          branding,
          allowedLocations: draft.allowedLocations,
          defaultLocation: draft.defaultLocation,
        }),
      })) as { config: ServerConfig };
      setState((st) => (st ? { ...st, config: r.config } : st));
      // keep draft in sync with what we just published
      setDraft(brandingToDraft(r.config.branding, r.config.allowedLocations, r.config.defaultLocation));
      setToast("Customization published 🎉");
    } catch {
      /* handled */
    } finally {
      setBusy(false);
    }
  };

  const resolveReport = async (id: string) => {
    try {
      const r = (await api(`/api/admin/reports/${id}/resolve`, { method: "POST" })) as { report: Report };
      setState((st) => (st ? { ...st, reports: st.reports.map((x) => (x.id === id ? r.report : x)) } : st));
      setToast("Report resolved.");
    } catch {}
  };
  const banReport = async (id: string) => {
    try {
      const r = (await api(`/api/admin/reports/${id}/ban`, { method: "POST" })) as { report: Report; banned: string[] };
      setState((st) => (st ? { ...st, reports: st.reports.map((x) => (x.id === id ? r.report : x)), banned: r.banned } : st));
      setToast("Partner banned.");
    } catch {}
  };
  const dismissReport = async (id: string) => {
    try {
      await api(`/api/admin/reports/${id}`, { method: "DELETE" });
      setState((st) => (st ? { ...st, reports: st.reports.filter((x) => x.id !== id) } : st));
    } catch {}
  };
  const removeBan = async (ip: string) => {
    try {
      const r = (await api(`/api/admin/banned/${encodeURIComponent(ip)}`, { method: "DELETE" })) as {
        ok: boolean;
        banned: string[];
      };
      setState((st) => (st ? { ...st, banned: r.banned } : st));
      setToast("Ban removed.");
    } catch {}
  };

  // portable backup: carries the install id + mac so settings can be moved
  // to a new domain / host later without losing identity.
  const exportBackup = async () => {
    try {
      const data = (await api("/api/admin/export")) as { install?: { id: string } };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mpstrangers-${data.install?.id || "backup"}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setToast("Backup downloaded.");
    } catch {
      setToast("Export failed.");
    }
  };

  const importBackup = async (file: File) => {
    try {
      const text = await file.text();
      const body = JSON.parse(text);
      setBusy(true);
      const r = (await api("/api/admin/import", {
        method: "POST",
        body: JSON.stringify(body),
      })) as { install?: { id: string } };
      setBusy(false);
      await load();
      setToast(`Backup imported · install ${r.install?.id ?? ""}`);
    } catch {
      setBusy(false);
      setToast("Import failed. Invalid file.");
    }
  };

  // ---- login screen ----
  if (!token || !state) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink px-5 text-zinc-100">
        <form onSubmit={doLogin} className="w-full max-w-sm rounded-2xl border border-edge bg-panel p-7 shadow-black/60">
          <div className="mb-6 flex items-center gap-2.5">
            <LogoMark className="h-9 w-9" />
            <div>
              <Wordmark className="text-lg" />
              <p className="text-xs text-zinc-500">Admin panel</p>
            </div>
          </div>
          <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">Password</label>
          <input
            id="admin-password"
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="admin password"
            aria-invalid={!!loginError}
            aria-describedby={loginError ? "admin-login-error" : undefined}
            className="w-full rounded-xl border border-edge bg-ink-2 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20"
          />
          {loginError && <p id="admin-login-error" role="alert" className="mt-2 text-xs text-red-300">{loginError}</p>}
          <button
            type="submit"
            className="mt-5 w-full rounded-xl btn-primary px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Sign in
          </button>
          <a href="/" className="mt-4 block text-center text-xs text-zinc-500 transition hover:text-zinc-300">
            ← Back to the site
          </a>
        </form>
      </div>
    );
  }

  const { stats, reports, banned } = state;
  const openReports = reports.filter((r) => r.status === "open");
  const accent = draft?.accent ?? state.config.branding.accent ?? "#a855f7";
  const accent2 = draft?.accent2 ?? state.config.branding.accent2 ?? "#d946ef";

  return (
    <div className="min-h-dvh bg-ink text-zinc-100" style={{ "--accent": accent, "--accent2": accent2 } as React.CSSProperties}>
      <div className="pointer-events-none fixed inset-0">
      </div>

      <a className="skip-link" href="#admin-main">
        Skip to admin content
      </a>
      <main id="admin-main" tabIndex={-1} className="relative mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <LogoMark className="h-9 w-9" />
            <div>
              <Wordmark className="text-xl" accent={accent} label={state.config.branding.siteName} />
              <p className="text-xs text-zinc-500">Admin · live moderation</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-edge bg-white/5 px-3 py-1.5 text-xs text-zinc-300 sm:inline-flex">
              <span className="relative flex h-2 w-2">
                
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {stats.online} online
            </span>
            <a href="/" className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-white/5 px-3 py-1.5 min-h-11 text-xs text-zinc-300 transition hover:bg-white/10">
              <Eye className="h-3.5 w-3.5" /> View site
            </a>
            <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10">
              <LogOut className="h-3.5 w-3.5" /> Log out
            </button>
          </div>
        </header>

        {/* tabs */}
        <div role="tablist" aria-label="Admin sections" className="mt-6 inline-flex rounded-xl border border-edge bg-white/5 p-1">
          <button
            type="button"
            role="tab"
            id="admin-tab-dashboard"
            aria-selected={tab === "dashboard"}
            aria-controls="admin-panel-dashboard"
            onClick={() => setTab("dashboard")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === "dashboard" ? "btn-primary text-white" : "text-zinc-300 hover:text-white"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" /> Dashboard
          </button>
          <button
            type="button"
            role="tab"
            id="admin-tab-customize"
            aria-selected={tab === "customize"}
            aria-controls="admin-panel-customize"
            onClick={() => setTab("customize")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === "customize" ? "btn-primary text-white" : "text-zinc-300 hover:text-white"
            }`}
          >
            <Paintbrush className="h-4 w-4" /> Customize
          </button>
        </div>

        {tab === "dashboard" ? (
          <div role="tabpanel" id="admin-panel-dashboard" aria-labelledby="admin-tab-dashboard">
          <Dashboard
            stats={stats}
            reports={reports}
            banned={banned}
            openReports={openReports.length}
            regionLock={regionLock}
            botFill={botFill}
            botPaused={botPaused}
            maintenance={maintenance}
            newPassword={newPassword}
            setRegionLock={setRegionLock}
            setBotFill={setBotFill}
            setBotPaused={setBotPaused}
            setMaintenance={setMaintenance}
            setNewPassword={setNewPassword}
            onSave={saveConfig}
            onResolve={resolveReport}
            onBan={banReport}
            onDismiss={dismissReport}
            onRemoveBan={removeBan}
            clients={state.clients ?? []}
            blockedCount={state.blockedCount ?? 0}
            botWaitSec={botWaitSec}
            graceSec={graceSec}
            retentionHours={retentionHours}
            maxMessageLength={maxMessageLength}
            msgRateLimit={msgRateLimit}
            msgRateWindowSec={msgRateWindowSec}
            setBotWaitSec={setBotWaitSec}
            setGraceSec={setGraceSec}
            setRetentionHours={setRetentionHours}
            setMaxMessageLength={setMaxMessageLength}
            setMsgRateLimit={setMsgRateLimit}
            setMsgRateWindowSec={setMsgRateWindowSec}
            groupsEnabled={groupsEnabled}
            setGroupsEnabled={setGroupsEnabled}
            groupTopicsText={groupTopicsText}
            setGroupTopicsText={setGroupTopicsText}
            groups={state.groups ?? []}
            onCloseGroup={closeGroup}
            onDisconnectClient={disconnectClient}
            onBanClient={banClient}
            onClearBlocked={clearBlocked}
            profiles={state.profiles ?? []}
            feedback={state.feedback ?? []}
            onMarkFeedbackReviewed={markFeedbackReviewed}
            onDeleteFeedback={deleteFeedback}
            onBanProfile={banProfile}
            onDeleteProfile={deleteProfile}
            install={state.install}
            system={state.system}
            categoryLabels={state.config.branding.feedbackCategories}
            onRefresh={() => load()}
            onExport={exportBackup}
            onImport={importBackup}
            busy={busy}
          />
          </div>
        ) : (
          <div role="tabpanel" id="admin-panel-customize" aria-labelledby="admin-tab-customize">
            <Customize draft={draft} setDraft={setDraft} onPublish={publish} busy={busy} />
          </div>
        )}
      </main>

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-edge bg-panel/95 px-4 py-2.5 text-sm text-zinc-200 shadow-black/60 ">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {toast}
          </span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard tab                                                       */
/* ------------------------------------------------------------------ */
function NumField({
  id,
  label,
  value,
  onChange,
  min,
  max,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={Number.isFinite(value) ? value : min}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-lg border border-edge bg-ink-2 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-violet-500/60"
      />
    </div>
  );
}

function Dashboard({
  stats,
  reports,
  banned,
  openReports,
  regionLock,
  botFill,
  botPaused,
  maintenance,
  newPassword,
  setRegionLock,
  setBotFill,
  setBotPaused,
  setMaintenance,
  setNewPassword,
  onSave,
  onResolve,
  onBan,
  onDismiss,
  onRemoveBan,
  clients,
  blockedCount,
  botWaitSec,
  graceSec,
  retentionHours,
  maxMessageLength,
  msgRateLimit,
  msgRateWindowSec,
  setBotWaitSec,
  setGraceSec,
  setRetentionHours,
  setMaxMessageLength,
  setMsgRateLimit,
  setMsgRateWindowSec,
  groupsEnabled,
  setGroupsEnabled,
  groupTopicsText,
  setGroupTopicsText,
  groups,
  onCloseGroup,
  onDisconnectClient,
  onBanClient,
  onClearBlocked,
  profiles,
  onBanProfile,
  onDeleteProfile,
  feedback,
  onMarkFeedbackReviewed,
  onDeleteFeedback,
  install,
  system,
  categoryLabels,
  onRefresh,
  onExport,
  onImport,
  busy,
}: {
  stats: AdminStats;
  reports: Report[];
  banned: string[];
  openReports: number;
  regionLock: boolean;
  botFill: boolean;
  botPaused: boolean;
  maintenance: boolean;
  newPassword: string;
  setRegionLock: (v: boolean) => void;
  setBotFill: (v: boolean) => void;
  setBotPaused: (v: boolean) => void;
  setMaintenance: (v: boolean) => void;
  setNewPassword: (v: string) => void;
  onSave: () => void;
  onResolve: (id: string) => void;
  onBan: (id: string) => void;
  onDismiss: (id: string) => void;
  onRemoveBan: (ip: string) => void;
  clients: LiveClient[];
  blockedCount: number;
  botWaitSec: number;
  graceSec: number;
  retentionHours: number;
  maxMessageLength: number;
  msgRateLimit: number;
  msgRateWindowSec: number;
  setBotWaitSec: (v: number) => void;
  setGraceSec: (v: number) => void;
  setRetentionHours: (v: number) => void;
  setMaxMessageLength: (v: number) => void;
  setMsgRateLimit: (v: number) => void;
  setMsgRateWindowSec: (v: number) => void;
  groupsEnabled: boolean;
  setGroupsEnabled: (v: boolean) => void;
  groupTopicsText: string;
  setGroupTopicsText: (v: string) => void;
  groups: AdminGroup[];
  onCloseGroup: (groupId: string) => void;
  onDisconnectClient: (id: string) => void;
  onBanClient: (id: string) => void;
  onClearBlocked: () => void;
  profiles: StrangerProfile[];
  onBanProfile: (id: string) => void;
  onDeleteProfile: (id: string, number: number) => void;
  feedback: FeedbackItem[];
  onMarkFeedbackReviewed: (id: string) => void;
  onDeleteFeedback: (id: string) => void;
  install?: { id: string; mac: string; createdAt: string; domain?: string };
  system?: SystemInfo;
  categoryLabels?: Record<string, string>;
  onRefresh: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  busy: boolean;
}) {
  const sortedReports = useMemo(() => [...reports].sort((a, b) => b.at - a.at), [reports]);
  const [profileQuery, setProfileQuery] = useState("");
  const visibleProfiles = useMemo(() => {
    const q = profileQuery.trim().toLowerCase();
    const filtered = q
      ? profiles.filter(
          (pr) =>
            String(pr.number).includes(q) ||
            pr.id.toLowerCase().includes(q) ||
            (pr.lastIp || "").toLowerCase().includes(q) ||
            (pr.lastLocation || "").toLowerCase().includes(q),
        )
      : profiles;
    return filtered.slice(0, 50);
  }, [profiles, profileQuery]);
  return (
    <div className="mt-6">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Online now" value={stats.online} tint="text-emerald-300" />
        <StatCard icon={Activity} label="Searching" value={stats.searching} tint="text-cyan-300" />
        <StatCard icon={MessagesSquare} label="In chat" value={stats.chatting} tint="text-violet-300" />
        <StatCard icon={Wrench} label="Total chats" value={stats.totalChats} tint="text-zinc-200" />
        <StatCard icon={MessagesSquare} label="Messages" value={stats.totalMessages} tint="text-zinc-200" />
        <StatCard icon={ShieldAlert} label="Open reports" value={openReports} tint="text-red-300" />
        <StatCard icon={Server} label="Stored chats" value={stats.storedRooms ?? 0} tint="text-zinc-200" />
        <StatCard icon={MessagesSquare} label="Stored messages" value={stats.storedMessages ?? 0} tint="text-zinc-200" />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="rounded-2xl border border-edge bg-panel/70 p-5">
          <div className="mb-4 flex items-center gap-2">
            <Wrench className="h-4 w-4 text-violet-400" />
            <h2 className="font-display text-lg font-semibold text-white">Settings</h2>
          </div>
          <Toggle icon={MapPin} title="Region lock" desc="Only allow the locations listed in Customize." checked={regionLock} onChange={setRegionLock} />
          <Toggle icon={Users} title="Never leave a room empty" desc="When nobody is available, start the conversation right away instead of making visitors wait. Real people are always paired first." checked={botFill} onChange={setBotFill} />
          <Toggle icon={Pause} title="Pause solo fill" desc="Temporarily stop starting solo-fill rooms. While paused, visitors simply keep searching and waiting for a real person. Turn this off to resume solo fill; the switch above turns the feature off entirely." checked={botPaused} onChange={setBotPaused} />
          <Toggle icon={ShieldAlert} title="Maintenance mode" desc="Block everyone from chatting (admins still get in)." checked={maintenance} onChange={setMaintenance} />
          <Toggle icon={Users} title="Group rooms" desc="Public city and topic rooms next to 1-on-1 chat. City rooms follow the areas you allow; topic rooms use the list below." checked={groupsEnabled} onChange={setGroupsEnabled} />
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-zinc-200">Timing &amp; limits</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <NumField id="admin-bot-wait" label="Solo fill wait (sec)" value={botWaitSec} onChange={setBotWaitSec} min={1} max={120} />
              <NumField id="admin-grace" label="Reconnect grace (sec)" value={graceSec} onChange={setGraceSec} min={1} max={120} />
              <NumField id="admin-retention" label="Chat retention (hours)" value={retentionHours} onChange={setRetentionHours} min={1} max={720} />
              <NumField id="admin-maxlen" label="Max message length" value={maxMessageLength} onChange={setMaxMessageLength} min={100} max={5000} />
              <NumField id="admin-ratelimit" label="Rate limit (msgs)" value={msgRateLimit} onChange={setMsgRateLimit} min={1} max={200} />
              <NumField id="admin-ratewindow" label="Rate window (sec)" value={msgRateWindowSec} onChange={setMsgRateWindowSec} min={1} max={60} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-600">
              Applies when you save. Retention auto-deletes ended chats after the chosen hours. Grace is how long a dropped visitor has to rejoin the same chat.
            </p>
          </div>
          <div className="mt-3">
            <label htmlFor="admin-group-topics" className="mb-1 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">Topic rooms (comma separated)</label>
            <input
              id="admin-group-topics"
              value={groupTopicsText}
              onChange={(e) => setGroupTopicsText(e.target.value)}
              placeholder="music, gaming, night owls"
              className="w-full rounded-lg border border-edge bg-ink-2 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-violet-500/60"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">Saved with the settings above. Up to 12 topic rooms.</p>
          </div>
          {groups.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-semibold text-zinc-200">Live group rooms</h3>
              <div className="space-y-2">
                {groups.map((g) => (
                  <div key={g.id} className="flex items-center gap-2 rounded-xl border border-edge bg-ink-2 px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-zinc-100">{g.label}</span>
                      <span className="block text-xs text-zinc-500">
                        {g.kind} · {g.members} in room · {g.messages} messages{g.persistent ? " · city room" : ""}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onCloseGroup(g.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <X className="h-3 w-3" aria-hidden="true" /> Close room
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-3">
            <label htmlFor="admin-new-password" className="mb-1 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">New admin password</label>
            <input
              id="admin-new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-edge bg-ink-2 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-violet-500/60"
            />
          </div>
          <button
            onClick={onSave}
            disabled={busy}
            className="mt-4 w-full rounded-xl btn-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save settings"}
          </button>
        </section>

        <section className="rounded-2xl border border-edge bg-panel/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-400" />
              <h2 className="font-display text-lg font-semibold text-white">Reports</h2>
            </div>
            <span className="rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-medium text-red-300">{openReports} open</span>
          </div>
          {reports.length === 0 ? (
            <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-zinc-500">No reports yet. Clean slate. 🎉</p>
          ) : (
            <div className="nice-scroll max-h-[26rem] space-y-2 overflow-y-auto pr-1">
              {sortedReports.map((r) => {
                const open = r.status === "open";
                return (
                  <div key={r.id} className={`rounded-xl border px-4 py-3 ${open ? "border-edge bg-ink-2" : "border-edge/50 bg-ink/40 opacity-70"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono text-xs text-zinc-500">#{r.partnerNumber ?? "?"}</span>
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-300">{REASON_LABELS[r.reason] ?? r.reason}</span>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {new Date(r.at).toLocaleString()}
                      {r.partnerIp ? ` · ${r.partnerIp}` : ""}
                    </p>
                    {open && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button onClick={() => onBan(r.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-red-600/90 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-500">
                          <Ban className="h-3.5 w-3.5" /> Ban partner
                        </button>
                        <button onClick={() => onResolve(r.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10">
                          <ShieldCheck className="h-3.5 w-3.5" /> Resolve
                        </button>
                        <button onClick={() => onDismiss(r.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-white/10">
                          <Trash2 className="h-3.5 w-3.5" /> Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-5 border-t border-edge pt-4">
            <div className="mb-2 flex items-center gap-2">
              <Ban className="h-4 w-4 text-zinc-400" />
              <h3 className="text-sm font-semibold text-zinc-200">Banned addresses</h3>
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-zinc-400">{banned.length}</span>
            </div>
            {banned.length === 0 ? (
              <p className="text-xs text-zinc-600">No one is banned.</p>
            ) : (
              <div className="nice-scroll flex max-h-32 flex-wrap gap-2 overflow-y-auto">
                {banned.map((ip) => (
                  <span key={ip} className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs text-red-200">
                    <span className="font-mono">{ip}</span>
                    <button onClick={() => onRemoveBan(ip)} aria-label={`Unban ${ip}`} className="rounded-full text-red-300/70 transition hover:text-white">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-edge bg-ink/40 px-3.5 py-2.5">
              <span className="text-xs text-zinc-400">
                Blocked stranger pairs <span className="font-semibold text-zinc-200">{blockedCount}</span>
              </span>
              <button
                onClick={onClearBlocked}
                className="rounded-lg border border-edge bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 hover:text-white"
              >
                Clear all blocks
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-edge bg-panel/70 p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-lg font-semibold text-white">Live visitors</h2>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">{clients.length} online</span>
          </div>
          <span className="text-xs text-zinc-500">Auto-refreshes every 5 seconds</span>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-zinc-500">
          Everyone connected right now. Disconnect a visitor to end their chat, or ban their IP to block them from returning.
        </p>
        {clients.length === 0 ? (
          <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-zinc-500">No visitors online right now.</p>
        ) : (
          <div className="nice-scroll max-h-[22rem] space-y-2 overflow-y-auto pr-1">
            {clients.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-edge bg-ink-2 px-4 py-3">
                <span className="rounded-full border border-edge bg-white/5 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-200">#{c.number}</span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    c.state === "chatting" ? "bg-violet-500/15 text-violet-300" : c.state === "searching" ? "bg-cyan-500/15 text-cyan-300" : "bg-white/5 text-zinc-400"
                  }`}
                >
                  {c.state === "chatting" ? "In chat" : c.state === "searching" ? "Searching" : "Idle"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-zinc-100">{c.location || "Around the world"}</span>
                  <span className="block text-xs text-zinc-500">
                    IP <span className="font-mono">{c.ip}</span> · online {Math.floor(c.onlineSec / 60)}m {c.onlineSec % 60}s
                    {c.roomId ? ` · room ${c.roomId.slice(0, 8)}` : ""}
                  </span>
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => onDisconnectClient(c.id)}
                    className="rounded-lg border border-edge bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    Disconnect
                  </button>
                  <button
                    onClick={() => onBanClient(c.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-red-200"
                  >
                    <Ban className="h-3.5 w-3.5" /> Ban IP
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-edge bg-panel/70 p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-violet-400" />
            <h2 className="font-display text-lg font-semibold text-white">Stranger profiles</h2>
            <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-300">{profiles.length} profiles</span>
          </div>
          <input
            value={profileQuery}
            onChange={(e) => setProfileQuery(e.target.value)}
            placeholder="Search number, IP, location..."
            aria-label="Search stranger profiles"
            className="w-full rounded-lg border border-edge bg-ink-2 px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-violet-500/60 sm:w-56"
          />
        </div>
        <p className="mb-4 text-xs leading-relaxed text-zinc-500">
          Device profiles built from ratings, reports and blocks. No login is required: a profile is keyed by the
          browser install id, with IP and browser fingerprint recorded as secondary device signals (people sharing
          one network do not merge into one record). Sorted worst health first. Health starts at
          100, then -4 per bad rating, -12 per report, -18 per block, +2 per good rating.
        </p>
        {profiles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-zinc-500">No stranger profiles yet. They are created automatically when visitors connect.</p>
        ) : visibleProfiles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-zinc-500">No profiles match that search.</p>
        ) : (
          <>
            <div className="nice-scroll max-h-[26rem] space-y-2 overflow-y-auto pr-1">
              {visibleProfiles.map((pr) => (
                <div key={pr.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-edge bg-ink-2 px-4 py-3">
                  <span className="rounded-full border border-edge bg-white/5 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-200">#{pr.number}</span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      pr.healthLabel === "Good"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : pr.healthLabel === "Mixed"
                          ? "bg-amber-500/15 text-amber-300"
                          : pr.healthLabel === "Poor"
                            ? "bg-orange-500/15 text-orange-300"
                            : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {pr.healthLabel} · {pr.healthScore}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-zinc-100">
                      Good {pr.good} · Bad {pr.bad} · Reports {pr.reports} · Blocks {pr.blocksReceived} · Chats {pr.chats} · Skips {pr.skipsReceived}
                    </span>
                    <span className="block text-xs text-zinc-500">
                      IP <span className="font-mono">{pr.lastIp || "-"}</span> · {pr.lastLocation || "Around the world"} · last seen{" "}
                      {pr.lastSeenAt ? new Date(pr.lastSeenAt).toLocaleString() : "-"}
                    </span>
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onBanProfile(pr.id)}
                      disabled={!pr.lastIp}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-red-200 disabled:opacity-30"
                    >
                      <Ban className="h-3.5 w-3.5" /> Ban IP
                    </button>
                    <button
                      onClick={() => onDeleteProfile(pr.id, pr.number)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {visibleProfiles.length < profiles.length && (
              <p className="mt-3 text-xs text-zinc-500">Showing {visibleProfiles.length} of {profiles.length} profiles, worst health first. Refine the search to narrow the list.</p>
            )}
          </>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-edge bg-panel/70 p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessagesSquare className="h-4 w-4 text-violet-400" />
            <h2 className="font-display text-lg font-semibold text-white">Website feedback</h2>
            <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-300">
              {feedback.filter((f) => f.status === "new").length} new
            </span>
          </div>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-zinc-500">
          Bug reports, connection problems and improvement suggestions sent straight from the site. Kept separate
          from stranger moderation reports. The context line shows which screen the visitor was on.
        </p>
        {feedback.length === 0 ? (
          <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-zinc-500">No feedback yet. Visitors can send it from the footer, the matching screen, or the chat header.</p>
        ) : (
          <div className="nice-scroll max-h-[26rem] space-y-2 overflow-y-auto pr-1">
            {feedback.map((f) => (
              <div key={f.id} className="rounded-xl border border-edge bg-ink-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      f.category === "bug"
                        ? "bg-rose-500/15 text-rose-300"
                        : f.category === "connection"
                          ? "bg-cyan-500/15 text-cyan-300"
                          : f.category === "slow"
                            ? "bg-amber-500/15 text-amber-300"
                            : f.category === "suggestion"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-white/5 text-zinc-300"
                    }`}
                  >
                    {categoryLabels?.[f.category] || f.category}
                  </span>
                  {f.status !== "new" && (
                    <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-400">reviewed</span>
                  )}
                  <span className="ml-auto flex gap-2">
                    {f.status === "new" && (
                      <button
                        onClick={() => onMarkFeedbackReviewed(f.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Mark reviewed
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteFeedback(f.id)}
                      aria-label="Delete feedback message"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-200">{f.message}</p>
                <p className="mt-1.5 text-xs text-zinc-500">
                  {new Date(f.at).toLocaleString()} · {f.context || "site"} · IP <span className="font-mono">{f.ip}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-edge bg-panel/70 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Server className="h-4 w-4 text-violet-400" />
          <h2 className="font-display text-lg font-semibold text-white">Installation &amp; backup</h2>
        </div>
        <p className="mb-4 text-[11px] text-zinc-500">
          A stable install id + this machine&apos;s MAC are saved with every setting, so you can move the
          whole site (config, branding, bans, reports) to a new domain or host later by exporting and importing this file.
        </p>
        {install ? (
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-edge bg-ink-2 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-zinc-500">Install id</p>
              <p className="font-mono text-sm text-zinc-200">{install.id}</p>
            </div>
            <div className="rounded-xl border border-edge bg-ink-2 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-zinc-500">Machine MAC</p>
              <p className="font-mono text-sm text-zinc-200">{install.mac}</p>
            </div>
            <div className="rounded-xl border border-edge bg-ink-2 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-zinc-500">Created</p>
              <p className="text-sm text-zinc-200">{install.createdAt ? new Date(install.createdAt).toLocaleDateString() : "Not set"}</p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-zinc-600">No install information loaded.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-xl btn-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            <Download className="h-4 w-4" /> Export backup
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-edge bg-white/5 px-4 py-2.5 min-h-11 text-sm font-medium text-zinc-200 transition hover:bg-white/10">
            <Upload className="h-4 w-4" /> Import backup
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImport(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-edge bg-panel/70 p-5">
        <div className="mb-1 flex items-center gap-2">
          <Activity className="h-4 w-4 text-violet-400" />
          <h2 className="font-display text-lg font-semibold text-white">System &amp; services</h2>
          <button
            onClick={onRefresh}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Check now
          </button>
        </div>
        <p className="mb-4 text-[11px] text-zinc-500">
          Live health of every part of the site. Refreshes automatically every 5 seconds.
        </p>
        {system ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              {system.services.map((svc) => (
                <div key={svc.name} className="flex items-center gap-2.5 rounded-xl border border-edge bg-ink-2 px-3.5 py-2.5">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${svc.ok ? "bg-emerald-400" : "bg-amber-400"}`} />
                  <span className="text-sm font-medium text-zinc-100">{svc.name}</span>
                  <span className="ml-auto text-right text-xs text-zinc-500">{svc.detail}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Uptime", value: fmtUptime(system.uptimeSec) },
                { label: "Node.js", value: system.nodeVersion },
                { label: "Memory", value: `${system.memoryMb} MB (heap ${system.heapMb} MB)` },
                { label: "Platform", value: `${system.platform} · pid ${system.pid}` },
                { label: "Settings file", value: fmtBytes(system.storage.dataBytes) },
                { label: "Chat store file", value: fmtBytes(system.storage.chatstoreBytes) },
                { label: "Stored chats", value: `${system.storage.storedRooms} chats · ${system.storage.storedMessages} msgs` },
                { label: "Stranger profiles", value: String(system.storage.profiles) },
                { label: "Reports", value: `${system.storage.reportsOpen} open of ${system.storage.reportsTotal}` },
                { label: "Website feedback", value: `${system.storage.feedbackNew} new of ${system.storage.feedbackTotal}` },
                { label: "Banned IPs", value: String(system.storage.banned) },
                { label: "Blocked pairs", value: String(system.storage.blockedPairs) },
              ].map((f) => (
                <div key={f.label} className="rounded-xl border border-edge bg-ink-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-zinc-500">{f.label}</p>
                  <p className="mt-0.5 text-sm font-medium text-zinc-100">{f.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-zinc-500">
              Areas: {system.config.allowedLocations.join(", ")} (default {system.config.defaultLocation}) · Region lock{" "}
              {system.config.regionLock ? "on" : "off"} · Solo fill{" "}
              {system.config.botFill ? (system.config.botPaused ? "paused" : "on") : "off"} · Maintenance{" "}
              {system.config.maintenance ? "on" : "off"} · Fill wait {Math.round(system.config.botWaitMs / 1000)}s · Grace{" "}
              {Math.round(system.config.graceMs / 1000)}s · Retention {system.config.retentionHours}h
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(system.matchmaking.waiting ?? {}).length === 0 ? (
                <span className="text-[11px] text-zinc-600">No one is waiting in any pool right now.</span>
              ) : (
                Object.entries(system.matchmaking.waiting ?? {}).map(([pool, n]) => (
                  <span key={pool} className="rounded-full border border-edge bg-white/5 px-2.5 py-1 font-mono text-[11px] text-zinc-400">
                    {pool.split(":")[1] ?? pool} · {n} waiting
                  </span>
                ))
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-zinc-600">No system information loaded yet.</p>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Customize tab (drag & drop to publish)                              */
/* ------------------------------------------------------------------ */
function Customize({
  draft,
  setDraft,
  onPublish,
  busy,
}: {
  draft: Draft | null;
  setDraft: React.Dispatch<React.SetStateAction<Draft | null>>;
  onPublish: () => void;
  busy: boolean;
}) {
  const dragIdx = useRef<number | null>(null);
  if (!draft) return <p className="mt-6 text-sm text-zinc-500">Loading…</p>;

  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setList = (key: "howItWorks" | "houseRules", i: number, patch: { title?: string; text?: string }) =>
    setDraft((d) => {
      if (!d) return d;
      const next = d[key].map((x, j) => (j === i ? { ...x, ...patch } : x));
      return { ...d, [key]: next };
    });

  const addLocation = (raw: string) => {
    const v = raw.trim();
    if (!v || draft.allowedLocations.map((x) => x.toLowerCase()).includes(v.toLowerCase())) return;
    set({ allowedLocations: [...draft.allowedLocations, v] });
  };
  const removeLocation = (loc: string) =>
    set({
      allowedLocations: draft.allowedLocations.filter((x) => x !== loc),
      defaultLocation: draft.defaultLocation === loc ? draft.allowedLocations[0] ?? "" : draft.defaultLocation,
    });

  const moveSection = (from: number, to: number) => {
    if (from === to) return;
    const next = [...draft.sections];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    set({ sections: next });
  };
  const onDrop = (i: number) => {
    const from = dragIdx.current;
    dragIdx.current = null;
    if (from === null) return;
    moveSection(from, i);
  };

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-6">
        <Card title="Branding & copy">
          <Field label="Site name">
            <input value={draft.siteName} onChange={(e) => set({ siteName: e.target.value })} className={inp} />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Hero line 1"><input value={draft.heroLine1} onChange={(e) => set({ heroLine1: e.target.value })} className={inp} /></Field>
            <Field label="Accent word"><input value={draft.heroAccent} onChange={(e) => set({ heroAccent: e.target.value })} className={inp} /></Field>
            <Field label="Hero line 2"><input value={draft.heroLine2} onChange={(e) => set({ heroLine2: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Hero subtitle">
            <textarea value={draft.heroSubtitle} onChange={(e) => set({ heroSubtitle: e.target.value })} rows={3} className={inp} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Online label"><input value={draft.onlineLabel} onChange={(e) => set({ onlineLabel: e.target.value })} className={inp} /></Field>
            <Field label="Footer line"><input value={draft.footer} onChange={(e) => set({ footer: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Region-lock note" hint="Shown when someone picks a disallowed area.">
            <input value={draft.regionNote} onChange={(e) => set({ regionNote: e.target.value })} className={inp} />
          </Field>
          <Field label="Interest suggestions" hint="Comma-separated.">
            <input value={draft.interestText} onChange={(e) => set({ interestText: e.target.value })} className={inp} />
          </Field>
        </Card>

        <Card title="Page title & SEO">
          <Field label="Browser tab title">
            <input value={draft.pageTitle} onChange={(e) => set({ pageTitle: e.target.value })} className={inp} />
          </Field>
          <Field label="Meta description" hint="Shown by Google and in social/link previews.">
            <textarea value={draft.metaDescription} onChange={(e) => set({ metaDescription: e.target.value })} rows={2} className={inp} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Start button"><input value={draft.startButton} onChange={(e) => set({ startButton: e.target.value })} className={inp} /></Field>
            <Field label="Feedback button (home footer)"><input value={draft.feedbackButtonLabel} onChange={(e) => set({ feedbackButtonLabel: e.target.value })} className={inp} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Chat card label"><input value={draft.intentChatLabel} onChange={(e) => set({ intentChatLabel: e.target.value })} className={inp} /></Field>
            <Field label="Dating card label"><input value={draft.intentDatingLabel} onChange={(e) => set({ intentDatingLabel: e.target.value })} className={inp} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Chat card text"><input value={draft.intentChatText} onChange={(e) => set({ intentChatText: e.target.value })} className={inp} /></Field>
            <Field label="Dating card text"><input value={draft.intentDatingText} onChange={(e) => set({ intentDatingText: e.target.value })} className={inp} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Area label"><input value={draft.areaLabel} onChange={(e) => set({ areaLabel: e.target.value })} className={inp} /></Field>
            <Field label="Area hint"><input value={draft.areaHint} onChange={(e) => set({ areaHint: e.target.value })} className={inp} /></Field>
          </div>
        </Card>

        <Card title="Theme colors">
          <div className="flex items-center gap-4">
            <ColorField label="Accent" value={draft.accent} onChange={(v) => set({ accent: v })} />
            <ColorField label="Accent 2" value={draft.accent2} onChange={(v) => set({ accent2: v })} />
            <div className="ml-auto flex flex-col items-center gap-1">
              <button className="btn-primary rounded-xl px-4 py-2 text-sm font-semibold text-white">Sample button</button>
              <span className="text-[11px] text-zinc-500">live preview</span>
            </div>
          </div>
        </Card>

        <Card title="Locations">
          <p className="mb-2 text-[11px] text-zinc-500">Only these areas can join when Region lock is on. Pick one as the default.</p>
          <div className="flex flex-wrap gap-2">
            {draft.allowedLocations.map((loc) => (
              <span key={loc} className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs text-violet-200">
                <MapPin className="h-3 w-3" /> {loc}
                <button onClick={() => removeLocation(loc)} aria-label={`Remove ${loc}`} className="rounded-full text-violet-300/70 transition hover:text-white">
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = (e.currentTarget.elements.namedItem("loc") as HTMLInputElement);
              addLocation(f.value);
              f.value = "";
            }}
          >
            <input name="loc" aria-label="New area name" placeholder="Add area (e.g. Dhaka)" className={inp} />
            <button type="submit" className="rounded-lg border border-edge bg-white/5 px-3 py-2 text-xs text-zinc-200 transition hover:bg-white/10">
              Add
            </button>
          </form>
          <Field label="Default location">
            <select value={draft.defaultLocation} onChange={(e) => set({ defaultLocation: e.target.value })} className={inp}>
              {draft.allowedLocations.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </Field>
        </Card>

        <Card title="Section order" hint="Drag to reorder the homepage, then Publish.">
          <div className="space-y-2">
            {draft.sections.map((s, i) => (
              <div
                key={s}
                draggable
                onDragStart={() => (dragIdx.current = i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDrop(i)}
                className="flex items-center gap-3 rounded-xl border border-edge bg-ink-2 px-3 py-2.5"
              >
                <GripVertical className="h-4 w-4 cursor-grab text-zinc-500" />
                <span className="flex-1 text-sm text-zinc-200">{SECTION_LABELS[s] ?? s}</span>
                <div className="flex gap-1">
                  <button type="button" aria-label={`Move ${SECTION_LABELS[s] ?? s} up`} onClick={() => moveSection(i, Math.max(0, i - 1))} disabled={i === 0} className="rounded-md border border-edge px-2 py-1 text-xs text-zinc-300 disabled:opacity-30"><span aria-hidden="true">↑</span></button>
                  <button type="button" aria-label={`Move ${SECTION_LABELS[s] ?? s} down`} onClick={() => moveSection(i, Math.min(draft.sections.length - 1, i + 1))} disabled={i === draft.sections.length - 1} className="rounded-md border border-edge px-2 py-1 text-xs text-zinc-300 disabled:opacity-30"><span aria-hidden="true">↓</span></button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Matching screen">
          <Field label="Searching headline (chat)" hint="Use {area} where the area name goes.">
            <input value={draft.searchingChat} onChange={(e) => set({ searchingChat: e.target.value })} className={inp} />
          </Field>
          <Field label="Searching headline (dating)" hint="Use {area} where the area name goes.">
            <input value={draft.searchingDating} onChange={(e) => set({ searchingDating: e.target.value })} className={inp} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="People live label"><input value={draft.peopleLiveLabel} onChange={(e) => set({ peopleLiveLabel: e.target.value })} className={inp} /></Field>
            <Field label="Looking right now label"><input value={draft.lookingNowLabel} onChange={(e) => set({ lookingNowLabel: e.target.value })} className={inp} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Cancel button"><input value={draft.cancelLabel} onChange={(e) => set({ cancelLabel: e.target.value })} className={inp} /></Field>
            <Field label="Feedback link under Cancel"><input value={draft.matchingFeedbackLabel} onChange={(e) => set({ matchingFeedbackLabel: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Rotating tips" hint="One tip per line, shown while searching.">
            <textarea value={draft.matchingTipsText} onChange={(e) => set({ matchingTipsText: e.target.value })} rows={6} className={inp} />
          </Field>
          <Field label="Extra dating tips" hint="One per line. Shown first for dating searches, then the tips above.">
            <textarea value={draft.datingTipsText} onChange={(e) => set({ datingTipsText: e.target.value })} rows={3} className={inp} />
          </Field>
        </Card>

        <Card title="Chat screen">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Skip button"><input value={draft.skipLabel} onChange={(e) => set({ skipLabel: e.target.value })} className={inp} /></Field>
            <Field label="Typing indicator"><input value={draft.typingLabel} onChange={(e) => set({ typingLabel: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Report dialog title"><input value={draft.reportTitle} onChange={(e) => set({ reportTitle: e.target.value })} className={inp} /></Field>
          <Field label="Report dialog text" hint="Use {number} for the stranger number.">
            <input value={draft.reportText} onChange={(e) => set({ reportText: e.target.value })} className={inp} />
          </Field>
        </Card>
      </div>

      {/* right column: editable cards + publish */}
      <div className="space-y-6">
        <Card title="How it works (3)">
          {draft.howItWorks.map((h, i) => (
            <div key={i} className="mb-3 rounded-xl border border-edge bg-ink-2 p-3">
              <input value={h.title} onChange={(e) => setList("howItWorks", i, { title: e.target.value })} aria-label={`How it works title ${i + 1}`} placeholder={`Title ${i + 1}`} className={inp + " mb-2"} />
              <textarea value={h.text} onChange={(e) => setList("howItWorks", i, { text: e.target.value })} aria-label={`How it works text ${i + 1}`} rows={2} placeholder="Text" className={inp} />
            </div>
          ))}
        </Card>

        <Card title="House rules (3)">
          {draft.houseRules.map((h, i) => (
            <div key={i} className="mb-3 rounded-xl border border-edge bg-ink-2 p-3">
              <input value={h.title} onChange={(e) => setList("houseRules", i, { title: e.target.value })} aria-label={`House rule title ${i + 1}`} placeholder={`Title ${i + 1}`} className={inp + " mb-2"} />
              <textarea value={h.text} onChange={(e) => setList("houseRules", i, { text: e.target.value })} aria-label={`House rule text ${i + 1}`} rows={2} placeholder="Text" className={inp} />
            </div>
          ))}
        </Card>

        <Card title="End of chat card">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Title when stranger leaves"><input value={draft.endTitleStranger} onChange={(e) => set({ endTitleStranger: e.target.value })} className={inp} /></Field>
            <Field label="Title when you leave"><input value={draft.endTitleYou} onChange={(e) => set({ endTitleYou: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Text when stranger leaves">
            <textarea value={draft.endSubStranger} onChange={(e) => set({ endSubStranger: e.target.value })} rows={2} className={inp} />
          </Field>
          <Field label="Text when you leave">
            <textarea value={draft.endSubYou} onChange={(e) => set({ endSubYou: e.target.value })} rows={2} className={inp} />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Rating prompt"><input value={draft.rateChatLabel} onChange={(e) => set({ rateChatLabel: e.target.value })} className={inp} /></Field>
            <Field label="Next button"><input value={draft.newStrangerLabel} onChange={(e) => set({ newStrangerLabel: e.target.value })} className={inp} /></Field>
            <Field label="Home button"><input value={draft.homeLabel} onChange={(e) => set({ homeLabel: e.target.value })} className={inp} /></Field>
          </div>
        </Card>

        <Card title="Website feedback dialog">
          <Field label="Dialog title"><input value={draft.feedbackTitle} onChange={(e) => set({ feedbackTitle: e.target.value })} className={inp} /></Field>
          <Field label="Intro text">
            <textarea value={draft.feedbackIntro} onChange={(e) => set({ feedbackIntro: e.target.value })} rows={2} className={inp} />
          </Field>
          <Field label="Message placeholder">
            <textarea value={draft.feedbackPlaceholder} onChange={(e) => set({ feedbackPlaceholder: e.target.value })} rows={2} className={inp} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Send button"><input value={draft.feedbackSubmit} onChange={(e) => set({ feedbackSubmit: e.target.value })} className={inp} /></Field>
            <Field label="Done button"><input value={draft.feedbackDoneLabel} onChange={(e) => set({ feedbackDoneLabel: e.target.value })} className={inp} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Type label"><input value={draft.feedbackTypeLabel} onChange={(e) => set({ feedbackTypeLabel: e.target.value })} className={inp} /></Field>
            <Field label="Message label"><input value={draft.feedbackMessageLabel} onChange={(e) => set({ feedbackMessageLabel: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Thanks message"><input value={draft.feedbackThanks} onChange={(e) => set({ feedbackThanks: e.target.value })} className={inp} /></Field>
          <Field label="Thanks subtext"><input value={draft.feedbackThanksSub} onChange={(e) => set({ feedbackThanksSub: e.target.value })} className={inp} /></Field>
          <p className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-zinc-400">Category labels</p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Bug"><input value={draft.feedbackCatBug} onChange={(e) => set({ feedbackCatBug: e.target.value })} className={inp} /></Field>
            <Field label="Connection"><input value={draft.feedbackCatConnection} onChange={(e) => set({ feedbackCatConnection: e.target.value })} className={inp} /></Field>
            <Field label="Slow"><input value={draft.feedbackCatSlow} onChange={(e) => set({ feedbackCatSlow: e.target.value })} className={inp} /></Field>
            <Field label="Suggestion"><input value={draft.feedbackCatSuggestion} onChange={(e) => set({ feedbackCatSuggestion: e.target.value })} className={inp} /></Field>
            <Field label="Other"><input value={draft.feedbackCatOther} onChange={(e) => set({ feedbackCatOther: e.target.value })} className={inp} /></Field>
          </div>
        </Card>

        <Card title="Groups, keep in touch & reactions">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Keep in touch button"><input value={draft.keepInTouchLabel} onChange={(e) => set({ keepInTouchLabel: e.target.value })} className={inp} /></Field>
            <Field label="Kept button"><input value={draft.keptLabel} onChange={(e) => set({ keptLabel: e.target.value })} className={inp} /></Field>
            <Field label="People you kept title"><input value={draft.keptTitle} onChange={(e) => set({ keptTitle: e.target.value })} className={inp} /></Field>
            <Field label="Chat again button"><input value={draft.chatAgainLabel} onChange={(e) => set({ chatAgainLabel: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Both kept in touch text"><input value={draft.mutualKeptText} onChange={(e) => set({ mutualKeptText: e.target.value })} className={inp} /></Field>
          <Field label="Waiting for them text"><input value={draft.waitingForText} onChange={(e) => set({ waitingForText: e.target.value })} className={inp} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Group rooms title"><input value={draft.groupsTitle} onChange={(e) => set({ groupsTitle: e.target.value })} className={inp} /></Field>
            <Field label="Join button"><input value={draft.joinLabel} onChange={(e) => set({ joinLabel: e.target.value })} className={inp} /></Field>
            <Field label="Leave button"><input value={draft.leaveLabel} onChange={(e) => set({ leaveLabel: e.target.value })} className={inp} /></Field>
            <Field label="Members label"><input value={draft.membersLabel} onChange={(e) => set({ membersLabel: e.target.value })} className={inp} /></Field>
            <Field label="You label"><input value={draft.youLabel} onChange={(e) => set({ youLabel: e.target.value })} className={inp} /></Field>
            <Field label="Typing text" hint="Use {number} for the stranger number."><input value={draft.groupTypingText} onChange={(e) => set({ groupTypingText: e.target.value })} className={inp} /></Field>
          </div>
          <Field label="Group rooms subtitle"><input value={draft.groupsSubtitle} onChange={(e) => set({ groupsSubtitle: e.target.value })} className={inp} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Empty room text"><input value={draft.groupEmptyText} onChange={(e) => set({ groupEmptyText: e.target.value })} className={inp} /></Field>
            <Field label="Room closed text"><input value={draft.roomClosedText} onChange={(e) => set({ roomClosedText: e.target.value })} className={inp} /></Field>
          </div>
        </Card>

        <Card title="Notices">
          <Field label="Maintenance notice">
            <textarea value={draft.maintenanceText} onChange={(e) => set({ maintenanceText: e.target.value })} rows={2} className={inp} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Blocked notice"><input value={draft.bannedText} onChange={(e) => set({ bannedText: e.target.value })} className={inp} /></Field>
            <Field label="Server full notice"><input value={draft.fullText} onChange={(e) => set({ fullText: e.target.value })} className={inp} /></Field>
          </div>
        </Card>

        <div className="sticky top-4 rounded-2xl border border-violet-500/30 bg-violet-500/5 p-4">
          <p className="text-sm text-zinc-300">When you're happy, hit <span className="font-semibold text-white">Publish</span>. Changes go live for everyone instantly.</p>
          <button
            onClick={onPublish}
            disabled={busy}
            className="mt-3 w-full rounded-xl btn-primary px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "Publishing…" : "🚀 Publish changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* small UI helpers                                                    */
/* ------------------------------------------------------------------ */
const inp =
  "w-full rounded-lg border border-edge bg-ink-2 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-violet-500/60";

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-edge bg-panel/70 p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
        {hint && <span className="text-[11px] text-zinc-500">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const autoId = useId();
  const onlyChild = Children.count(children) === 1 ? Children.only(children) : null;
  const control =
    onlyChild && isValidElement<{ id?: string }>(onlyChild)
      ? cloneElement(onlyChild, { id: onlyChild.props.id ?? autoId })
      : children;
  return (
    <div className="mt-3">
      <label htmlFor={autoId} className="mb-1 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">{label}</label>
      {control}
      {hint && <p className="mt-1 text-[11px] text-zinc-500">{hint}</p>}
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs text-zinc-400">
      <input type="color" aria-label={`${label} color`} value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-edge bg-transparent" />
      {label}
      <span className="font-mono text-zinc-500">{value}</span>
    </label>
  );
}

function fmtBytes(n: number): string {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

function fmtUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function StatCard({ icon: Icon, label, value, tint }: { icon: typeof Users; label: string; value: number; tint: string }) {
  return (
    <div className="rounded-2xl border border-edge bg-panel/70 p-4">
      <Icon className={`h-5 w-5 ${tint}`} />
      <p className={`mt-2 font-display text-2xl font-semibold ${tint}`}>{value.toLocaleString()}</p>
      <p className="text-[11px] tracking-wide text-zinc-500 uppercase">{label}</p>
    </div>
  );
}

function Toggle({ icon: Icon, title, desc, checked, onChange }: { icon: typeof Users; title: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={title} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-edge bg-ink-2 px-4 py-3 text-left transition hover:border-violet-500/30">
      <span className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 text-violet-400" />
        <span>
          <span className="block text-sm font-medium text-zinc-100">{title}</span>
          <span className="block text-[11px] text-zinc-500">{desc}</span>
        </span>
      </span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-violet-500" : "bg-zinc-700"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${checked ? "left-4" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    open: "bg-amber-500/15 text-amber-300",
    resolved: "bg-emerald-500/15 text-emerald-300",
    banned: "bg-red-500/15 text-red-300",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${map[status] ?? "bg-white/5 text-zinc-300"}`}>{status}</span>;
}
