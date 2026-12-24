import type * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  realtime,
  isWorldLocation,
  type GroupMember,
  type Presence,
  type ServerConfig,
  type ServerMessage,
} from "./lib/realtime";
import {
  loadIntent,
  loadInterests,
  loadKept,
  loadSound,
  loadStats,
  newId,
  saveIntent,
  saveInterests,
  saveKept,
  saveSound,
  saveStats,
  type KeptEntry,
  type Stats,
  type StoredIntent,
} from "./lib/storage";
import { sound } from "./lib/sound";
import type { Msg, MsgStatus } from "./lib/types";
import { Landing } from "./components/Landing";
import { Matching } from "./components/Matching";
import { FeedbackDialog } from "./components/FeedbackDialog";
import { ChatRoom } from "./components/ChatRoom";
import { GroupChat, type GroupUiMessage } from "./components/GroupChat";
import { Toast } from "./components/Toast";

type Screen = "landing" | "matching" | "chat" | "group";
type RejectReason = "region-locked" | "banned" | "maintenance" | "full" | null;

type ChatState = {
  roomId: string;
  intent: StoredIntent;
  partnerId: string;
  partnerNumber: number;
  subtitle: string;
  location: string;
  pool: string;
  msgs: Msg[];
  isTyping: boolean;
  partnerLeft: boolean;
  myRating: number;
  partnerHealth: "good" | "mixed" | "bad" | null;
  partnerProfileId: string | null;
  keepInTouch: boolean;
  mutualKept: boolean;
};

type GroupState = {
  groupId: string;
  label: string;
  kind: string;
  roomId: string;
  you: { number: number; location: string };
  members: GroupMember[];
  messages: GroupUiMessage[];
  typingNumber: number | null;
};

const norm = (s: string) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");

export default function App() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [interests, setInterests] = useState<string[]>(() => loadInterests());
  const [stats, setStats] = useState<Stats>(() => loadStats());
  const [soundOn, setSoundOn] = useState<boolean>(() => loadSound());
  const [presence, setPresence] = useState<Presence>({ online: 0, searching: 0, chatting: 0 });
  const [config, setConfig] = useState<ServerConfig | null>(null);
  const [connStatus, setConnStatus] = useState<"connecting" | "open" | "closed">("connecting");
  const [rejected, setRejected] = useState<RejectReason>(null);
  const [location, setLocation] = useState<string>("Meherpur");
  const [intent, setIntent] = useState<StoredIntent>(() => loadIntent());
  const [toast, setToast] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatState | null>(null);
  const [chatKey, setChatKey] = useState(0);
  const [group, setGroup] = useState<GroupState | null>(null);
  const [kept, setKept] = useState<KeptEntry[]>(() => loadKept());

  // refs to read latest values inside the (once-registered) message listener
  const configRef = useRef(config);
  const locationRef = useRef(location);
  const chatRef = useRef<ChatState | null>(null);
  const groupRef = useRef<GroupState | null>(null);
  const keptRef = useRef<KeptEntry[]>(kept);
  useEffect(() => {
    groupRef.current = group;
  }, [group]);
  useEffect(() => {
    keptRef.current = kept;
    saveKept(kept);
  }, [kept]);
  const intentRef = useRef(intent);
  useEffect(() => void (configRef.current = config), [config]);
  useEffect(() => void (locationRef.current = location), [location]);
  useEffect(() => void (chatRef.current = chat), [chat]);
  useEffect(() => void (intentRef.current = intent), [intent]);

  useEffect(() => saveInterests(interests), [interests]);
  useEffect(() => saveStats(stats), [stats]);
  useEffect(() => {
    saveSound(soundOn);
    sound.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    const reconnect = () => realtime.reconnectNow();
    const onVisible = () => {
      if (document.visibilityState === "visible") realtime.reconnectNow();
    };
    window.addEventListener("online", reconnect);
    window.addEventListener("focus", reconnect);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", reconnect);
      window.removeEventListener("focus", reconnect);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  /* realtime connection + message handling */
  useEffect(() => {
    const offStatus = realtime.onStatus(setConnStatus);
    const off = realtime.on((m: ServerMessage) => {
      switch (m.type) {
        case "welcome":
          setConfig(m.config);
          setLocation((loc) => loc || m.config.defaultLocation);
          break;
        case "config":
          setConfig(m.config);
          break;
        case "presence":
          setPresence(m.presence);
          break;
        case "searching":
          setScreen("matching");
          break;
        case "matched": {
          const currentIntent = intentRef.current;
          const sub = "online now";
          const greeting =
            currentIntent === "dating"
              ? "It's a match. Dating mode is on, be kind and say hi 👋"
              : "You're now chatting with a random stranger. Say hi 👋";
          setChat({
            roomId: m.roomId,
            intent: currentIntent,
            partnerId: m.partner.id,
            partnerNumber: m.partner.number,
            subtitle: sub,
            location: m.location,
            pool: m.pool,
            msgs: [{ id: 1, role: "system", text: greeting, ts: Date.now() }],
            isTyping: false,
            partnerLeft: false,
            myRating: 0,
            partnerHealth: m.partner.health || null,
            partnerProfileId: m.partner.profileId ?? null,
            keepInTouch: !!m.myFavorite,
            mutualKept: !!m.mutualKept,
          });
          if (m.myFavorite && m.partner.profileId) {
            const pid = m.partner.profileId;
            setKept((prev) =>
              prev.some((e) => e.profileId === pid)
                ? prev
                : [...prev, { profileId: pid, label: `#${m.partner.number}`, location: m.location, at: Date.now() }].slice(-50)
            );
          }
          setChatKey((k) => k + 1);
          setScreen("chat");
          break;
        }
        case "msg": {
          if (m.from === "partner") {
            let isNew = true;
            setChat((c) => {
              if (!c) return c;
              if (m.seq !== undefined && c.msgs.some((x) => x.seq === m.seq)) {
                isNew = false;
                return c;
              }
              return {
                ...c,
                msgs: [
                  ...c.msgs,
                  {
                    id: m.id ?? Date.now() + Math.random(),
                    role: "stranger" as const,
                    text: m.text,
                    ts: m.ts,
                    seq: m.seq,
                    serverId: m.id,
                    clientMsgId: m.clientMsgId ?? undefined,
                    status: (m.status as MsgStatus | undefined) ?? "delivered",
                  },
                ],
              };
            });
            if (m.seq !== undefined) realtime.msgRead(m.seq);
            if (isNew) {
              setStats((s) => ({ ...s, messagesReceived: s.messagesReceived + 1 }));
              sound.receive();
            }
          }
          break;
        }
        case "msgAck":
          setChat((c) => {
            if (!c) return c;
            const idx = m.clientMsgId ? c.msgs.findIndex((x) => x.clientMsgId === m.clientMsgId) : -1;
            if (idx >= 0) {
              const msgs = c.msgs.slice();
              msgs[idx] = {
                ...msgs[idx],
                id: m.id,
                serverId: m.id,
                seq: m.seq,
                ts: m.ts,
                status: (m.status as MsgStatus) ?? "sent",
              };
              return { ...c, msgs };
            }
            if (c.msgs.some((x) => x.seq === m.seq)) return c;
            return c;
          });
          break;
        case "msgStatus":
          setChat((c) =>
            c
              ? {
                  ...c,
                  msgs: c.msgs.map((x) => (x.seq === m.seq ? { ...x, status: m.status as MsgStatus } : x)),
                }
              : c
          );
          break;
        case "partnerAway":
          setChat((c) =>
            c
              ? {
                  ...c,
                  isTyping: false,
                  msgs: [
                    ...c.msgs,
                    {
                      id: Date.now() + Math.random(),
                      role: "system" as const,
                      text: `Stranger disconnected. Waiting up to ${Math.round(m.graceMs / 1000)} seconds for them to return...`,
                      ts: Date.now(),
                    },
                  ],
                }
              : c
          );
          break;
        case "partnerBack":
          setChat((c) =>
            c
              ? {
                  ...c,
                  msgs: [
                    ...c.msgs,
                    { id: Date.now() + Math.random(), role: "system" as const, text: "Stranger reconnected.", ts: Date.now() },
                  ],
                }
              : c
          );
          break;
        case "rejoined": {
          const missed: Msg[] = m.messages.map((mm) => ({
            id: mm.id,
            role: mm.from === "you" ? ("you" as const) : ("stranger" as const),
            text: mm.text,
            ts: mm.ts,
            seq: mm.seq,
            serverId: mm.id,
            clientMsgId: mm.clientMsgId ?? undefined,
            status: mm.status as MsgStatus,
            reactions: m.reactions?.[String(mm.seq)],
          }));
          for (const mm of m.messages) {
            if (mm.from === "partner") realtime.msgRead(mm.seq);
          }
          const createdNew = !(chatRef.current && chatRef.current.roomId === m.roomId);
          setChat((c) => {
            if (c && c.roomId === m.roomId) {
              const merged = c.msgs.slice();
              for (const mm of missed) {
                const bySeq = mm.seq !== undefined ? merged.findIndex((x) => x.seq === mm.seq) : -1;
                if (bySeq >= 0) {
                  merged[bySeq] = { ...merged[bySeq], ...mm };
                  continue;
                }
                const byClient = mm.clientMsgId ? merged.findIndex((x) => x.clientMsgId === mm.clientMsgId) : -1;
                if (byClient >= 0) {
                  merged[byClient] = { ...merged[byClient], ...mm };
                  continue;
                }
                merged.push(mm);
              }
              merged.sort((a, b) => (a.seq ?? Number.MAX_SAFE_INTEGER) - (b.seq ?? Number.MAX_SAFE_INTEGER) || a.ts - b.ts);
              return { ...c, msgs: merged, isTyping: false, partnerLeft: false, myRating: (m as any).myRating || 0, partnerHealth: (m as any).partner?.health || null, partnerProfileId: m.partner?.profileId ?? c.partnerProfileId, keepInTouch: !!m.myFavorite, mutualKept: !!m.mutualKept };
            }
            const sub = "online now";
            return {
              roomId: m.roomId,
              intent: chatRef.current?.intent ?? intentRef.current,
              partnerId: m.partner?.id ?? "",
              partnerNumber: m.partner?.number ?? 0,
              subtitle: sub,
              location: m.location,
              pool: m.pool,
                msgs:
                missed.length > 0
                  ? missed
                  : [{ id: 1, role: "system" as const, text: "You rejoined the chat.", ts: Date.now() }],
              isTyping: false,
              partnerLeft: false, myRating: (m as any).myRating || 0, partnerHealth: (m as any).partner?.health || null,
              partnerProfileId: m.partner?.profileId ?? null, keepInTouch: !!m.myFavorite, mutualKept: !!m.mutualKept,
                  };
          });
          if (createdNew) setChatKey((k) => k + 1);
          setScreen("chat");
          break;
        }
        case "rejoinFailed":
          setChat((c) => (c && c.roomId === m.roomId ? null : c));
          setScreen("landing");
          setToast("That chat has ended. Start a new one whenever you are ready.");
          break;
        case "typing":
          setChat((c) => (c ? { ...c, isTyping: m.value } : c));
          break;
        case "partnerLeft":
          setChat((c) => (c ? { ...c, partnerLeft: true, isTyping: false } : c));
          break;
        case "ratingAck":
          setChat((c) =>
            c
              ? {
                  ...c,
                  myRating: (m as any).value || 0,
                  partnerHealth: (m as any).partnerHealth !== undefined ? (m as any).partnerHealth : c.partnerHealth,
                }
              : c,
          );
          break;
        case "reaction": {
          setChat((c) =>
            c && c.roomId === m.roomId
              ? { ...c, msgs: c.msgs.map((x) => (x.seq === m.seq ? { ...x, reactions: { mine: m.mine, theirs: m.theirs } } : x)) }
              : c
          );
          break;
        }
        case "favoriteChanged": {
          const pid = m.profileId;
          const cur = chatRef.current;
          const g = groupRef.current;
          let label = "Stranger";
          let loc = "";
          if (cur && cur.partnerProfileId === pid) {
            label = `#${cur.partnerNumber}`;
            loc = cur.location;
          } else {
            const mem = g?.members.find((x) => x.profileId === pid);
            if (mem) {
              label = `#${mem.number}`;
              loc = mem.location;
            }
          }
          setKept((prev) => {
            const exists = prev.some((e) => e.profileId === pid);
            if (m.mine && !exists)
              return [...prev, { profileId: pid, label, location: loc, at: Date.now() }].slice(-50);
            if (!m.mine && exists) return prev.filter((e) => e.profileId !== pid);
            return prev;
          });
          setChat((c) => (c && c.partnerProfileId === pid ? { ...c, keepInTouch: m.mine, mutualKept: m.mutual } : c));
          break;
        }
        case "groupJoined": {
          const withReactions: GroupUiMessage[] = m.messages.map((gm) => ({
            id: gm.id,
            seq: gm.seq,
            clientMsgId: gm.clientMsgId ?? undefined,
            text: gm.text,
            ts: gm.ts,
            senderNumber: gm.senderNumber,
            senderLocation: gm.senderLocation,
            reactions: [],
          }));
          const bySeq = new Map<number, GroupUiMessage>();
          for (const gm of withReactions) if (gm.seq) bySeq.set(gm.seq, gm);
          for (const r of m.reactions) {
            const t = bySeq.get(r.seq);
            if (t) t.reactions.push({ number: r.number, emoji: r.emoji });
          }
          setGroup({
            groupId: m.groupId,
            label: m.label,
            kind: m.kind,
            roomId: m.roomId,
            you: m.you,
            members: m.members,
            messages: withReactions,
            typingNumber: null,
          });
          if (m.myFavorites?.length) {
            const favs = m.myFavorites;
            setKept((prev) => {
              let next = prev;
              const memByPid = new Map(
                m.members.filter((x) => x.profileId).map((x) => [x.profileId as string, x])
              );
              for (const pid of favs) {
                if (!next.some((e) => e.profileId === pid)) {
                  const mem = memByPid.get(pid);
                  next = [
                    ...next,
                    {
                      profileId: pid,
                      label: mem ? `#${mem.number}` : "Stranger",
                      location: mem?.location ?? "",
                      at: Date.now(),
                    },
                  ];
                }
              }
              return next.slice(-50);
            });
          }
          setScreen("group");
          break;
        }
        case "groupMsg": {
          const gm = m.msg;
          setGroup((g) => {
            if (!g || g.groupId !== m.groupId) return g;
            if (g.messages.some((x) => x.seq === gm.seq)) return g;
            if (gm.clientMsgId && g.messages.some((x) => x.clientMsgId === gm.clientMsgId)) return g;
            return {
              ...g,
              messages: [
                ...g.messages,
                {
                  id: gm.id,
                  seq: gm.seq,
                  clientMsgId: gm.clientMsgId ?? undefined,
                  text: gm.text,
                  ts: gm.ts,
                  senderNumber: gm.senderNumber,
                  senderLocation: gm.senderLocation,
                  reactions: [],
                },
              ],
            };
          });
          break;
        }
        case "groupMsgAck":
          setGroup((g) =>
            g && g.groupId === m.groupId
              ? {
                  ...g,
                  messages: g.messages.map((x) =>
                    x.clientMsgId === m.clientMsgId ? { ...x, id: m.id, seq: m.seq, ts: m.ts } : x
                  ),
                }
              : g
          );
          break;
        case "groupPresence":
          setGroup((g) => (g && g.groupId === m.groupId ? { ...g, members: m.members } : g));
          break;
        case "groupTyping":
          setGroup((g) => (g && g.groupId === m.groupId ? { ...g, typingNumber: m.value ? m.number : null } : g));
          break;
        case "groupReaction":
          setGroup((g) =>
            g && g.roomId === m.roomId
              ? {
                  ...g,
                  messages: g.messages.map((x) => (x.seq === m.seq ? { ...x, reactions: m.reactions } : x)),
                }
              : g
          );
          break;
        case "groupClosed":
          setGroup((g) => (g && g.groupId === m.groupId ? null : g));
          setScreen((s) => (s === "group" ? "landing" : s));
          setToast(configRef.current?.branding?.roomClosedText ?? "This room was closed.");
          break;
        case "groupError":
          setToast(m.message);
          break;
        case "rejected":
          setRejected(m.reason);
          setScreen("landing");
          setChat(null);
          break;
        case "error":
          setToast(m.message);
          break;
      }
    });
    realtime.connect(locationRef.current);
    return () => {
      off();
      offStatus();
    };
  }, []);

  const startMatching = useCallback((targetProfileId: string | null = null) => {
    const cfg = configRef.current;
    if (!cfg) {
      setToast("Connecting. Try again in a second.");
      return;
    }
    if (cfg.maintenance) {
      setRejected("maintenance");
      return;
    }
    const currentLocation = locationRef.current;
    if (cfg.regionLock && !isWorldLocation(currentLocation) && !cfg.allowedLocations.map(norm).includes(norm(currentLocation))) {
      setRejected("region-locked");
      return;
    }
    setRejected(null);
    setGroup(null);
    if (targetProfileId) {
      setToast(cfg.branding?.waitingForText ?? "Looking for them again. We will connect you when they are online.");
    }
    realtime.start(currentLocation, undefined, undefined, targetProfileId);
    setScreen("matching");
  }, []);

  const goHome = useCallback(() => {
    realtime.cancel();
    realtime.leaveGroup();
    setGroup(null);
    setScreen("landing");
    setChat(null);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const bumpStats = useCallback(
    (d: Partial<Record<keyof Stats, number>>) => {
      setStats((s) => ({
        strangersMet: s.strangersMet + (d.strangersMet ?? 0),
        messagesSent: s.messagesSent + (d.messagesSent ?? 0),
        messagesReceived: s.messagesReceived + (d.messagesReceived ?? 0),
        chatsEnded: s.chatsEnded + (d.chatsEnded ?? 0),
        secondsChatted: s.secondsChatted + (d.secondsChatted ?? 0),
      }));
    },
    []
  );

  const sendMessage = useCallback((text: string) => {
    // Optimistic UI: show the message immediately with a temporary id, then
    // the server ack swaps in the confirmed seq/id/timestamp in place.
    const clientMsgId = newId();
    setChat((c) =>
      c
        ? {
            ...c,
            msgs: [
              ...c.msgs,
              { id: clientMsgId, role: "you" as const, text, ts: Date.now(), clientMsgId, status: "sending" as const },
            ],
          }
        : c
    );
    setStats((s) => ({ ...s, messagesSent: s.messagesSent + 1 }));
    sound.send();
    realtime.message(text, clientMsgId);
  }, []);

  const sendTyping = useCallback((v: boolean) => realtime.typing(v), []);

  const handleSkip = useCallback(() => {
    realtime.skip();
    setScreen("matching");
  }, []);

  const handleReport = useCallback(
    (reason: string) => {
      if (chat) realtime.report(reason, chat.partnerNumber);
      setToast("Reported. Thanks for keeping this place decent.");
      realtime.skip();
      setScreen("matching");
    },
    [chat]
  );

  const handleBlock = useCallback(() => {
    realtime.block();
    setToast("Blocked. You will not be paired with this stranger again.");
    realtime.skip();
    setScreen("matching");
  }, []);

  const handleRate = useCallback((value: number) => {
    setChat((c) => (c ? { ...c, myRating: value } : c));
    realtime.rate(value);
  }, []);

  const handleReact = useCallback((seq: number, emoji: string) => {
    setChat((c) => {
      if (!c) return c;
      return {
        ...c,
        msgs: c.msgs.map((x) =>
          x.seq === seq
            ? { ...x, reactions: { mine: x.reactions?.mine === emoji ? null : emoji, theirs: x.reactions?.theirs ?? null } }
            : x
        ),
      };
    });
    if (chatRef.current) realtime.react(chatRef.current.roomId, seq, emoji);
  }, []);

  const handleToggleFavorite = useCallback(() => {
    const c = chatRef.current;
    if (!c?.partnerProfileId || c.partnerLeft) return;
    const pid = c.partnerProfileId;
    const next = !c.keepInTouch;
    setChat((x) => (x ? { ...x, keepInTouch: next } : x));
    setKept((prev) =>
      next
        ? prev.some((e) => e.profileId === pid)
          ? prev
          : [...prev, { profileId: pid, label: `#${c.partnerNumber}`, location: c.location, at: Date.now() }].slice(-50)
        : prev.filter((e) => e.profileId !== pid)
    );
    realtime.favorite(pid);
  }, []);

  const handleChatAgain = useCallback(
    (profileId: string) => {
      startMatching(profileId);
    },
    [startMatching]
  );

  const handleJoinGroup = useCallback((groupId: string) => {
    const cfg = configRef.current;
    if (cfg?.maintenance) {
      setRejected("maintenance");
      return;
    }
    if (cfg && cfg.groupsEnabled === false) {
      setToast("Group rooms are turned off right now.");
      return;
    }
    realtime.joinGroup(groupId);
  }, []);

  const handleLeaveGroup = useCallback(() => {
    realtime.leaveGroup();
    setGroup(null);
    setScreen("landing");
  }, []);

  const handleGroupSend = useCallback((text: string) => {
    const clientMsgId = newId();
    setGroup((g) =>
      g
        ? {
            ...g,
            messages: [
              ...g.messages,
              {
                id: clientMsgId,
                clientMsgId,
                text,
                ts: Date.now(),
                senderNumber: g.you.number,
                senderLocation: g.you.location,
                reactions: [],
              },
            ],
          }
        : g
    );
    realtime.groupMessage(text, clientMsgId);
  }, []);

  const handleGroupTyping = useCallback((v: boolean) => realtime.groupTyping(v), []);

  const handleGroupReact = useCallback((seq: number, emoji: string) => {
    const roomId = groupRef.current?.roomId;
    setGroup((g) => {
      if (!g) return g;
      return {
        ...g,
        messages: g.messages.map((x) => {
          if (x.seq !== seq) return x;
          const others = x.reactions.filter((r) => r.number !== g.you.number);
          const mineExisting = x.reactions.find((r) => r.number === g.you.number)?.emoji;
          const reactions = mineExisting === emoji ? others : [...others, { number: g.you.number, emoji }];
          return { ...x, reactions };
        }),
      };
    });
    if (roomId) realtime.react(roomId, seq, emoji);
  }, []);

  const handleGroupFavorite = useCallback((profileId: string) => {
    const mem = groupRef.current?.members.find((x) => x.profileId === profileId);
    const isKept = keptRef.current.some((e) => e.profileId === profileId);
    setKept((prev) =>
      isKept
        ? prev.filter((e) => e.profileId !== profileId)
        : [
            ...prev,
            {
              profileId,
              label: mem ? `#${mem.number}` : "Stranger",
              location: mem?.location ?? "",
              at: Date.now(),
            },
          ].slice(-50)
    );
    realtime.favorite(profileId);
  }, []);

  const handleEnd = useCallback(() => {
    realtime.cancel();
  }, []);

  const handleNext = useCallback(() => {
    const cfg = configRef.current;
    if (cfg?.maintenance) {
      setRejected("maintenance");
      setScreen("landing");
      return;
    }
    setRejected(null);
    realtime.start((chat && chat.location) || locationRef.current);
    setScreen("matching");
  }, [chat]);

  const handleLocationChange = useCallback((loc: string) => {
    setLocation(loc);
    locationRef.current = loc;
    setRejected(null);
    realtime.setLocation(loc);
  }, []);

  const handleIntentChange = useCallback((next: StoredIntent) => {
    setIntent(next);
    intentRef.current = next;
    saveIntent(next);
  }, []);

  const handleSystem = useCallback((text: string) => {
    setChat((c) =>
      c ? { ...c, msgs: [...c.msgs, { id: Date.now() + Math.random(), role: "system", text, ts: Date.now() }] } : c
    );
  }, []);

  const accent = config?.branding?.accent ?? "#a855f7";
  const accent2 = config?.branding?.accent2 ?? "#d946ef";

  // Browser tab title and SEO/social meta follow the published branding.
  useEffect(() => {
    const b = config?.branding;
    if (!b || window.location.pathname.startsWith("/admin")) return;
    if (b.pageTitle) document.title = b.pageTitle;
    if (b.metaDescription) {
      document.querySelector('meta[name="description"]')?.setAttribute("content", b.metaDescription);
      document.querySelector('meta[property="og:description"]')?.setAttribute("content", b.metaDescription);
    }
    if (b.pageTitle) document.querySelector('meta[property="og:title"]')?.setAttribute("content", b.pageTitle);
  }, [config?.branding]);

  return (
    <div
      className="min-h-dvh bg-ink text-zinc-100"
      style={{ "--accent": accent, "--accent2": accent2 } as React.CSSProperties}
    >
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      {screen === "landing" && (
        <Landing
          interests={interests}
          onInterestsChange={setInterests}
          onStart={startMatching}
          stats={stats}
          presence={presence}
          config={config}
          branding={config?.branding ?? null}
          allowedLocations={config?.allowedLocations ?? []}
          connStatus={connStatus}
          rejected={rejected}
          location={location}
          onLocationChange={handleLocationChange}
          intent={intent}
          onIntentChange={handleIntentChange}
          onFeedback={() => setFeedbackOpen(true)}
          kept={kept}
          onChatAgain={handleChatAgain}
          onJoinGroup={handleJoinGroup}
        />
      )}

      {screen === "matching" && (
        <Matching onCancel={goHome} presence={presence} location={location} intent={intent} onFeedback={() => setFeedbackOpen(true)} branding={config?.branding} />
      )}

      {screen === "chat" && chat && (
        <ChatRoom
          key={chatKey}
          intent={chat.intent}
          partnerNumber={chat.partnerNumber}
          subtitle={chat.subtitle}
          partnerLocation={chat.location}
          messages={chat.msgs}
          isTyping={chat.isTyping}
          partnerLeft={chat.partnerLeft}
          myRating={chat.myRating || 0}
          partnerHealth={chat.partnerHealth}
          partnerProfileId={chat.partnerProfileId}
          keepInTouch={chat.keepInTouch}
          mutualKept={chat.mutualKept}
          onToggleFavorite={handleToggleFavorite}
          onReact={handleReact}
          onSend={sendMessage}
          onTyping={sendTyping}
          onSkip={handleSkip}
          onReport={handleReport}
          onBlock={handleBlock}
          onRate={handleRate}
          onFeedback={() => setFeedbackOpen(true)}
          onEnd={handleEnd}
          onNext={handleNext}
          onHome={goHome}
          onStats={bumpStats}
          onSystem={handleSystem}
          soundOn={soundOn}
          onToggleSound={() => setSoundOn((s) => !s)}
          branding={config?.branding}
        />
      )}

      {screen === "group" && group && (
        <GroupChat
          label={group.label}
          kind={group.kind}
          you={group.you}
          messages={group.messages}
          members={group.members}
          typingNumber={group.typingNumber}
          favorites={kept.map((e) => e.profileId)}
          branding={config?.branding}
          onSend={handleGroupSend}
          onTyping={handleGroupTyping}
          onLeave={handleLeaveGroup}
          onReact={handleGroupReact}
          onToggleFavorite={handleGroupFavorite}
        />
      )}

      <FeedbackDialog
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        context={`screen: ${screen}, area: ${location || "Around the world"}`}
        branding={config?.branding}
      />

      <Toast text={toast} onDone={clearToast} />
    </div>
  );
}
