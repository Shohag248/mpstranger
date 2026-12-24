import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import {
  Ban,
  Bookmark,
  Bug,
  Check,
  CheckCheck,
  Clock,
  Flag,
  Heart,
  MapPin,
  MessagesSquare,
  Send,
  ShieldCheck,
  Shuffle,
  Smile,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { sound } from "../lib/sound";
import type { StoredIntent } from "../lib/storage";
import type { Msg } from "../lib/types";
import type { Branding } from "../lib/realtime";
import { MaskAvatar } from "./Logo";
import { ReactionBadges, ReactionButton } from "./Reactions";
import { EndCard, type EndReason } from "./EndCard";

const EMOJIS = ["😂", "👀", "💀", "🙏", "😌", "🔥", "🫡", "🤝", "🍿", "✨", "😭", "🤔", "❤️", "🍜", "🎧", "🌙"];

const REPORT_REASONS = [
  { id: "harassment", label: "Harassment, hate or threats" },
  { id: "sexual", label: "Sexual content or advances" },
  { id: "spam", label: "Spam, scam or bot-like behavior" },
  { id: "minor", label: "User seems underage" },
  { id: "other", label: "Something else" },
];

function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const MessageRow = memo(function MessageRow({
  message: m,
  first,
  last,
  ended,
  reactionBadges,
  reactionButton,
}: {
  message: Msg;
  first: boolean;
  last: boolean;
  ended: boolean;
  reactionBadges: ReactNode;
  reactionButton: ReactNode;
}) {
  if (m.role === "system") {
    return (
      <div className="flex justify-center py-2.5">
        <span className="rounded-full border border-edge bg-white/[0.04] px-3.5 py-1 text-[11px] font-medium tracking-wide text-zinc-400">
          {m.text}
        </span>
      </div>
    );
  }

  if (m.role === "stranger") {
    return (
      <div className={`flex items-end gap-2.5 ${first ? "mt-3" : ""}`}>
        {first ? <MaskAvatar size={30} state={ended ? "gone" : "live"} /> : <span className="w-[30px] shrink-0" />}
        <div className="min-w-0">
          <div className="flex max-w-full items-start gap-1">
            <div className="max-w-[78%] rounded-2xl rounded-tl-md border border-edge bg-ink-2 px-4 py-2.5 text-[13.5px] leading-relaxed text-zinc-100 sm:max-w-[75%]">
              {m.text}
            </div>
            {!ended && reactionButton}
          </div>
          {reactionBadges}
          {last && <p className="mt-1 ml-1 text-[10px] text-zinc-500">Stranger · {fmtTime(m.ts)}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex justify-end ${first ? "mt-3" : ""}`}>
      <div className="flex min-w-0 flex-col items-end">
        <div className="flex max-w-full items-start gap-1">
          {!ended && reactionButton}
          <div className="max-w-[78%] rounded-2xl rounded-tr-md bg-violet-600 px-4 py-2.5 text-[13.5px] leading-relaxed text-white sm:max-w-[75%]">
            {m.text}
          </div>
        </div>
        {reactionBadges}
        {last && (
          <p className="mt-1 mr-1 flex items-center gap-1 text-[10px] text-zinc-500">
            {fmtTime(m.ts)}
            {m.status === "read" ? (
              <span aria-label="Read" title="Read"><CheckCheck className="h-3 w-3 text-violet-400" /></span>
            ) : m.status === "delivered" ? (
              <span aria-label="Delivered" title="Delivered"><CheckCheck className="h-3 w-3 text-zinc-400" /></span>
            ) : m.status === "sent" ? (
              <span aria-label="Sent" title="Sent"><Check className="h-3 w-3 text-zinc-400" /></span>
            ) : (
              <span aria-label="Sending" title="Sending"><Clock className="h-3 w-3 text-zinc-500" /></span>
            )}
          </p>
        )}
      </div>
    </div>
  );
});

export function ChatRoom({
  intent = "chat",
  partnerNumber,
  subtitle,
  partnerLocation,
  messages,
  isTyping,
  partnerLeft,
  myRating,
  partnerHealth,
  partnerProfileId,
  keepInTouch,
  mutualKept,
  onToggleFavorite,
  onReact,
  onSend,
  onTyping,
  onSkip,
  onReport,
  onBlock,
  onRate,
  onFeedback,
  onEnd,
  onNext,
  onHome,
  onStats,
  onSystem,
  soundOn,
  onToggleSound,
  branding,
}: {
  intent?: StoredIntent;
  partnerNumber: number;
  subtitle: string;
  partnerLocation?: string;
  messages: Msg[];
  isTyping: boolean;
  partnerLeft: boolean;
  myRating: number;
  partnerHealth: "good" | "mixed" | "bad" | null;
  partnerProfileId?: string | null;
  keepInTouch: boolean;
  mutualKept: boolean;
  onToggleFavorite: () => void;
  onReact: (seq: number, emoji: string) => void;
  onSend: (text: string) => void;
  onTyping: (value: boolean) => void;
  onSkip: () => void;
  onReport: (reason: string) => void;
  onBlock: () => void;
  onRate: (value: number) => void;
  onFeedback: () => void;
  onEnd: () => void;
  onNext: () => void;
  onHome: () => void;
  onStats: (delta: Partial<Record<"strangersMet" | "messagesSent" | "messagesReceived" | "chatsEnded" | "secondsChatted", number>>) => void;
  onSystem: (text: string) => void;
  soundOn: boolean;
  onToggleSound: () => void;
  branding?: Partial<Branding>;
}) {
  const [input, setInput] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0].id);
  const [ended, setEnded] = useState<{ reason: EndReason; msgs: number; seconds: number } | null>(null);

  const msgsRef = useRef<Msg[]>(messages);
  const youCountRef = useRef(0);
  const startedAt = useRef(Date.now());
  const endedRef = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingSentRef = useRef(false);
  const lastTypingSentRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reportCloseRef = useRef<HTMLButtonElement>(null);
  const reportDialogRef = useRef<HTMLDivElement>(null);

  function trapReportFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const root = reportDialogRef.current;
    if (!root) return;
    const focusable = Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'))
      .filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  useEffect(() => {
    msgsRef.current = messages;
  }, [messages]);

  useEffect(() => {
    const scroller = scrollRef.current;
    const nearBottom = !scroller || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 160;
    if (!nearBottom) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    bottomRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "end" });
  }, [messages, isTyping]);


  useEffect(() => {
    if (reportOpen) reportCloseRef.current?.focus();
  }, [reportOpen]);

  useEffect(() => {
    sound.connect();
    onStats({ strangersMet: 1 });
    inputRef.current?.focus();
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      const secs = Math.floor((Date.now() - startedAt.current) / 1000);
      const n = msgsRef.current.filter((m) => m.role !== "system").length;
      if (n > 0 && !endedRef.current) onStats({ chatsEnded: 1, secondsChatted: secs });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* the server told us the partner disconnected */
  useEffect(() => {
    if (partnerLeft && !endedRef.current) endChat("stranger-left");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerLeft]);

  const endChat = (reason: EndReason) => {
    if (endedRef.current) return;
    endedRef.current = true;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    setReportOpen(false);
    onSystem(reason === "stranger-left" ? "Stranger has disconnected." : "You ended the chat.");
    sound.leave();
    const secs = Math.floor((Date.now() - startedAt.current) / 1000);
    const n = msgsRef.current.filter((m) => m.role !== "system").length;
    setEnded({ reason, msgs: n, seconds: secs });
    onStats({ chatsEnded: 1, secondsChatted: secs });
    onEnd();
  };

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || endedRef.current) return;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    if (typingSentRef.current) onTyping(false);
    typingSentRef.current = false;
    lastTypingSentRef.current = 0;
    onSend(text);
    youCountRef.current += 1;
    setInput("");
    setEmojiOpen(false);
  };

  const handleTyping = () => {
    const now = Date.now();
    if (!typingSentRef.current || now - lastTypingSentRef.current > 1800) {
      onTyping(true);
      typingSentRef.current = true;
      lastTypingSentRef.current = now;
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      if (typingSentRef.current) onTyping(false);
      typingSentRef.current = false;
      lastTypingSentRef.current = 0;
    }, 1200);
  };

  /* Esc = skip to a new stranger */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (reportOpen) setReportOpen(false);
        else if (!endedRef.current) onSkip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reportOpen, onSkip, ended]);

  /* Stable suggestion chips: rotating by sent-message stage instead of reshuffling on every render. */
  const suggestionStage = useMemo(() => {
    let count = 0;
    for (const message of messages) if (message.role === "you") count++;
    return Math.min(3, Math.floor(count / 4));
  }, [messages]);
  const suggestions = useMemo(() => {
    const pools: string[][] =
      intent === "dating"
        ? [
            ["say hi 👋", "hi! how is your day going?", "hello, nice to meet you"],
            ["coffee, chai, or late-night talks?", "what would your perfect Sunday look like?", "tell me one good thing about your day"],
            ["movies or music person?", "what are you up to this weekend?", "dream city to live in?"],
            ["what do you do for fun?", "what is one thing that always makes you smile?", "describe your vibe in 3 emojis"],
          ]
        : [
            ["hey 👋", "hi, what's up?", "hello from planet earth"],
            ["what's keeping you up tonight?", "what's your favorite movie?", "where are you from?", "got any hobbies?"],
            ["hot take: pineapple on pizza?", "tell me a secret 🤫", "do you believe in aliens?", "music or movies?"],
            ["what would you do with a free day?", "what's your most useless talent?", "how's your day going?", "describe your vibe in 3 emojis"],
          ];
    const pool = pools[suggestionStage];
    const start = suggestionStage * 2 % pool.length;
    return [pool[start], pool[(start + 1) % pool.length], pool[(start + 2) % pool.length]];
  }, [suggestionStage, intent]);

  const avatarState = ended ? "gone" : isTyping ? "typing" : "live";

  return (
    <main id="main-content" tabIndex={-1} className="relative flex h-dvh flex-col">
      <div className="relative mx-auto flex h-full w-full max-w-2xl flex-col p-2 sm:p-4 lg:max-w-3xl">
        <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-edge bg-panel/80 shadow-black/50 ">
          {/* header */}
          <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-edge bg-ink/60 px-3 py-3 sm:px-4">
            <MaskAvatar size={44} state={avatarState} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="font-display truncate text-base font-semibold text-white">Stranger</h2>
                <span className="hidden rounded-full border border-edge bg-white/5 px-2 py-0.5 text-[10px] font-medium text-zinc-400 sm:inline">
                  #{partnerNumber}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    intent === "dating"
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                      : "border-violet-500/40 bg-violet-500/10 text-violet-300"
                  }`}
                >
                  {intent === "dating" ? <Heart className="h-3 w-3 fill-rose-400 text-rose-400" aria-hidden="true" /> : <MessagesSquare className="h-3 w-3" aria-hidden="true" />}
                  {intent === "dating" ? "Dating" : "Chat"}
                </span>
                {partnerLocation && (
                  <span
                    className="inline-flex max-w-[8rem] items-center gap-1 truncate rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-200 sm:max-w-[13rem]"
                    title={`Stranger is in ${partnerLocation}`}
                  >
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{partnerLocation}</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <p className="truncate text-[11px] text-zinc-500">{ended ? "disconnected" : isTyping ? "typing…" : subtitle}</p>
                {partnerHealth && (
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      partnerHealth === "good"
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : partnerHealth === "bad"
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                    }`}
                  >
                    {partnerHealth === "good" ? "Good person" : partnerHealth === "bad" ? "Bad person" : "Mixed person"}
                  </span>
                )}
              </div>
              {partnerProfileId && (
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  disabled={!!ended}
                  aria-pressed={keepInTouch}
                  title={
                    keepInTouch
                      ? branding?.keptLabel ?? "Kept in touch"
                      : branding?.keepInTouchLabel ?? "Keep in touch"
                  }
                  aria-label={
                    keepInTouch
                      ? branding?.keptLabel ?? "Kept in touch"
                      : branding?.keepInTouchLabel ?? "Keep in touch"
                  }
                  className={`mt-1 inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition disabled:opacity-40 ${
                    keepInTouch
                      ? "border-violet-500/50 bg-violet-500/15 text-violet-200"
                      : "border-edge bg-white/[0.04] text-zinc-400 hover:text-white"
                  }`}
                >
                  <Bookmark className={`h-3 w-3 ${keepInTouch ? "fill-violet-400" : ""}`} aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {keepInTouch ? branding?.keptLabel ?? "Kept in touch" : branding?.keepInTouchLabel ?? "Keep in touch"}
                  </span>
                </button>
              )}
            </div>
            <div className="order-3 ml-auto flex items-center gap-1.5 sm:order-none">
              <button
                type="button"
                onClick={onFeedback}
                title="Report a website problem (goes to the admin, not about the stranger)"
                aria-label="Report a website problem to the admin"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <Bug className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                title={soundOn ? "Mute sounds" : "Unmute sounds"}
                aria-label={soundOn ? "Mute sounds" : "Unmute sounds"}
                aria-pressed={soundOn}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                {soundOn ? <Volume2 className="h-[18px] w-[18px]" /> : <VolumeX className="h-[18px] w-[18px]" />}
              </button>
              <button
                onClick={onBlock}
                disabled={!!ended}
                title="Block stranger"
                aria-label="Block stranger"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Ban className="h-[18px] w-[18px]" />
              </button>
              <button
                onClick={() => setReportOpen(true)}
                disabled={!!ended}
                title="Report stranger"
                aria-label="Report stranger"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <Flag className="h-[18px] w-[18px]" />
              </button>
              <button
                onClick={() => onRate(myRating === 1 ? 0 : 1)}
                disabled={!!ended}
                title="Rate this stranger good"
                aria-label="Rate this stranger good"
                aria-pressed={myRating === 1}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 transition disabled:opacity-30 ${
                  myRating === 1
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-zinc-400 hover:bg-white/10 hover:text-emerald-300"
                }`}
              >
                <ThumbsUp className="h-[18px] w-[18px]" />
              </button>
              <button
                onClick={() => onRate(myRating === -1 ? 0 : -1)}
                disabled={!!ended}
                title="Rate this stranger bad"
                aria-label="Rate this stranger bad"
                aria-pressed={myRating === -1}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 transition disabled:opacity-30 ${
                  myRating === -1
                    ? "bg-rose-500/20 text-rose-300"
                    : "text-zinc-400 hover:bg-white/10 hover:text-rose-300"
                }`}
              >
                <ThumbsDown className="h-[18px] w-[18px]" />
              </button>
              <button
                onClick={onSkip}
                disabled={!!ended}
                title="Skip to a new stranger (Esc)"
                className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-white/5 py-1.5 pr-3 pl-2.5 text-xs font-semibold text-zinc-200 transition hover:border-violet-500/50 hover:bg-violet-500/15 hover:text-white disabled:opacity-30"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{branding?.skipLabel ?? "Skip"}</span>
                <kbd className="hidden rounded border border-edge bg-ink px-1 font-mono text-[9px] text-zinc-500 md:inline">esc</kbd>
              </button>
              <button
                onClick={() => endChat("you-left")}
                disabled={!!ended}
                title="End chat"
                aria-label="End chat"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-zinc-400 transition hover:bg-red-500/15 hover:text-red-300 disabled:opacity-30"
              >
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
            {mutualKept && (
          <p className="mx-4 mt-2 mb-1 flex items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-[11px] font-medium text-violet-200 sm:mx-6">
            <Bookmark className="h-3 w-3 fill-violet-400 text-violet-300" aria-hidden="true" />
            {branding?.mutualKeptText ?? "You both kept in touch — find each other again anytime from the home screen."}
          </p>
        )}
      </header>


          {/* messages */}
          <div
            ref={scrollRef}
            role="log"
            aria-label="Conversation with stranger"
            aria-live="polite"
            aria-relevant="additions"
            className="nice-scroll flex-1 space-y-1 overflow-y-auto px-3 py-4 sm:px-4"
          >
            {messages.slice(-240).map((m, idx, visible) => {
              const prev = visible[idx - 1];
              const next = visible[idx + 1];
              return (
                <MessageRow
                  key={m.id}
                  message={m}
                  first={!prev || prev.role !== m.role}
                  last={!next || next.role !== m.role}
                  ended={!!ended}
                  reactionBadges={<ReactionBadges mine={m.reactions?.mine} theirs={m.reactions?.theirs} />}
                  reactionButton={
                    m.seq ? (
                      <ReactionButton onReact={(e) => onReact(m.seq as number, e)} myEmoji={m.reactions?.mine ?? null} />
                    ) : null
                  }
                />
              );
            })}

            {/* typing indicator */}
            {isTyping && !ended && (
              <div className="flex items-end gap-2.5" role="status">
                <MaskAvatar size={30} state="typing" />
                <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-edge bg-ink-2 px-4 py-3.5">
                  <span className="sr-only">{branding?.typingLabel ?? "Stranger is typing"}</span>
                  <span aria-hidden="true" className="flex items-center gap-1.5">
                    {[0, 1, 2].map((d) => (
                      <span
                        key={d}
                        className="animate-pulse h-1.5 w-1.5 rounded-full bg-violet-300"
                        style={{ animationDelay: `${d * 0.18}s` }}
                      />
                    ))}
                  </span>
                </div>
              </div>
            )}
            <div ref={bottomRef} className="h-1" />
          </div>

          {/* composer */}
          <div className="border-t border-edge bg-ink/60 px-3 pt-2.5 pb-3 sm:px-4">
            {!ended && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                    className="rounded-full border border-edge bg-white/[0.03] px-3 py-1 text-[11px] text-zinc-400 transition hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-violet-200"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setEmojiOpen((o) => !o)}
                  aria-label="Emoji picker"
                  aria-expanded={emojiOpen && !ended}
                  aria-controls="emoji-picker"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                >
                  <Smile className="h-5 w-5" />
                </button>
                {emojiOpen && !ended && (
                  <div
                    id="emoji-picker"
                    role="group"
                    aria-label="Choose an emoji"
                    className="absolute bottom-14 left-0 z-30 grid w-52 grid-cols-4 gap-1 rounded-xl border border-edge bg-panel p-2 shadow-black/60"
                  >
                    {EMOJIS.map((e) => (
                      <button
                        key={e}
                        type="button"
                        aria-label={`Insert emoji ${e}`}
                        onClick={() => {
                          setInput((i) => i + e);
                          handleTyping();
                          inputRef.current?.focus();
                        }}
                        className="rounded-lg p-1 text-xl transition hover:bg-white/10"
                      >
                        <span aria-hidden="true">{e}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <form
                className="flex min-w-0 flex-1 items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <label htmlFor="chat-message-input" className="sr-only">
                  Message your stranger
                </label>
                <input
                  id="chat-message-input"
                  ref={inputRef}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    handleTyping();
                  }}
                  disabled={!!ended}
                  placeholder={ended ? "This chat is over" : "Say something…"}
                  aria-describedby="chat-safety-note"
                  autoComplete="off"
                  enterKeyHint="send"
                  maxLength={500}
                  className="min-w-0 flex-1 rounded-full border border-edge bg-ink-2 px-4.5 py-3 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || !!ended}
                  aria-label="Send message"
                  className="rounded-full bg-violet-600 p-3 text-white transition hover:bg-violet-500 disabled:bg-zinc-700 disabled:opacity-40 disabled:shadow-none"
                >
                  <Send className="h-4.5 w-4.5" />
                </button>
              </form>
            </div>

            <p id="chat-safety-note" className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="h-3 w-3" />
              Strangers can be anyone. Keep personal info to yourself.
            </p>
          </div>
        </div>
      </div>

      {/* report modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 ">
          <div ref={reportDialogRef} onKeyDown={trapReportFocus} role="dialog" aria-modal="true" aria-labelledby="report-title" className="w-full max-w-md rounded-2xl border border-edge bg-panel p-6 shadow-black/70">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="report-title" className="font-display text-lg font-semibold text-white">{branding?.reportTitle ?? "Report this stranger?"}</h3>
                <p className="mt-1 text-sm text-zinc-400">
                  {(branding?.reportText ?? "Stranger #{number} · the chat ends immediately and you'll get a new one.")
                    .split("{number}")
                    .join(String(partnerNumber))}
                </p>
              </div>
              <button
                ref={reportCloseRef}
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report dialog"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-1.5 text-zinc-500 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-1.5">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={reportReason === r.id}
                  onClick={() => setReportReason(r.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                    reportReason === r.id
                      ? "border-violet-500/60 bg-violet-500/10 text-white"
                      : "border-edge bg-ink-2 text-zinc-400 hover:border-zinc-600"
                  }`}
                >
                  <span
                    className={`h-3.5 w-3.5 rounded-full border-2 transition ${
                      reportReason === r.id ? "border-violet-400 bg-violet-400" : "border-zinc-600"
                    }`}
                  />
                  {r.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => onReport(reportReason)}
              className="mt-5 w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-500"
            >
              Report & skip
            </button>
          </div>
        </div>
      )}

      {/* end card */}
      {ended && (
        <EndCard
          reason={ended.reason}
          messages={ended.msgs}
          seconds={ended.seconds}
          strangerNumber={partnerNumber}
          onNext={onNext}
          onHome={onHome}
          branding={branding}
        />
      )}
    </main>
  );
}
