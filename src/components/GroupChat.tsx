import { memo, useEffect, useRef, useState, type FormEvent } from "react";
import { Bookmark, Hash, LogOut, MapPin, Send, Users, X } from "lucide-react";
import type { Branding, GroupMember } from "../lib/realtime";
import { GroupReactionBadges, ReactionButton } from "./Reactions";

export type GroupUiMessage = {
  id: string;
  seq?: number;
  clientMsgId?: string;
  text: string;
  ts: number;
  senderNumber: number | null;
  senderLocation: string;
  reactions: { number: number; emoji: string }[];
};

function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const GroupRow = memo(function GroupRow({
  m,
  myNumber,
  youLabel,
  onReact,
}: {
  m: GroupUiMessage;
  myNumber: number;
  youLabel: string;
  onReact: (seq: number, emoji: string) => void;
}) {
  const mine = m.senderNumber === myNumber;
  const myReaction = m.reactions.find((r) => r.number === myNumber)?.emoji ?? null;
  const label = mine ? youLabel : `#${m.senderNumber ?? "?"}${m.senderLocation ? ` · ${m.senderLocation}` : ""}`;
  const bubble = (
    <div
      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed sm:max-w-[70%] ${
        mine
          ? "rounded-tr-md bg-violet-600 text-white"
          : "rounded-tl-md border border-edge bg-ink-2 text-zinc-100"
      }`}
    >
      <p className="break-words whitespace-pre-wrap">{m.text}</p>
    </div>
  );
  const reactBtn = m.seq ? (
    <ReactionButton onReact={(e) => onReact(m.seq as number, e)} myEmoji={myReaction} align={mine ? "right" : "left"} />
  ) : null;
  return (
    <div className={`flex ${mine ? "flex-row-reverse" : ""} items-start gap-1.5`}>
      {reactBtn}
      <div className={`flex min-w-0 flex-col ${mine ? "items-end" : ""}`}>
        {bubble}
        <GroupReactionBadges reactions={m.reactions} myNumber={myNumber} />
        <p className="mt-1 text-[10px] text-zinc-500">
          {label} · {fmtTime(m.ts)}
        </p>
      </div>
    </div>
  );
});

export function GroupChat({
  label,
  kind,
  you,
  messages,
  members,
  typingNumber,
  favorites,
  branding,
  onSend,
  onTyping,
  onLeave,
  onReact,
  onToggleFavorite,
}: {
  label: string;
  kind: string;
  you: { number: number; location: string };
  messages: GroupUiMessage[];
  members: GroupMember[];
  typingNumber: number | null;
  favorites: string[];
  branding?: Partial<Branding>;
  onSend: (text: string) => void;
  onTyping: (value: boolean) => void;
  onLeave: () => void;
  onReact: (seq: number, emoji: string) => void;
  onToggleFavorite: (profileId: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [showMembers, setShowMembers] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const youLabel = branding?.youLabel ?? "You";
  const membersLabel = branding?.membersLabel ?? "members";
  const leaveLabel = branding?.leaveLabel ?? "Leave";
  const typingText = (branding?.groupTypingText ?? "#{number} is typing").split("{number}").join(String(typingNumber ?? ""));

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const handleTyping = () => {
    onTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => onTyping(false), 1800);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft("");
    onTyping(false);
    if (typingTimer.current) clearTimeout(typingTimer.current);
  };

  return (
    <main id="main-content" className="relative mx-auto flex h-dvh w-full max-w-3xl flex-col">
      {/* header */}
      <header className="relative z-20 border-b border-edge bg-ink/80 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
            {kind === "city" ? <MapPin className="h-5 w-5" aria-hidden="true" /> : <Hash className="h-5 w-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display truncate text-base font-semibold text-white">{label}</h2>
            <p className="truncate text-[11px] text-zinc-500">
              {typingNumber != null ? typingText : `${members.length} ${membersLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMembers((s) => !s)}
            aria-pressed={showMembers}
            aria-label="Show members"
            className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
              showMembers ? "border-violet-500/50 bg-violet-500/15 text-violet-200" : "border-edge bg-white/5 text-zinc-300 hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{members.length}</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-edge bg-white/5 px-3.5 text-xs font-medium text-zinc-300 transition hover:border-rose-500/50 hover:text-white"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{leaveLabel}</span>
          </button>
        </div>
        {showMembers && (
          <div className="mt-3 max-h-56 overflow-y-auto rounded-2xl border border-edge bg-panel p-2 nice-scroll" aria-label="Room members">
            <div className="flex items-center justify-between px-2 py-1">
              <p className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                {members.length} {membersLabel}
              </p>
              <button type="button" onClick={() => setShowMembers(false)} aria-label="Close members" className="rounded-full p-1 text-zinc-500 transition hover:text-white">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {members.map((mem) => {
              const isYou = mem.number === you.number;
              const kept = !!mem.profileId && favorites.includes(mem.profileId);
              return (
                <div key={`${mem.number}-${mem.profileId ?? "x"}`} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/[0.03]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${isYou ? "bg-violet-400" : "bg-emerald-400"}`} />
                  <span className="text-sm font-medium text-zinc-100">#{mem.number}</span>
                  {mem.location && <span className="truncate text-xs text-zinc-500">{mem.location}</span>}
                  {isYou && (
                    <span className="ml-auto rounded-full border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                      {youLabel}
                    </span>
                  )}
                  {!isYou && mem.profileId && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(mem.profileId as string)}
                      aria-pressed={kept}
                      aria-label={kept ? `${branding?.keptLabel ?? "Kept in touch"} with #${mem.number}` : `${branding?.keepInTouchLabel ?? "Keep in touch"} with #${mem.number}`}
                      title={kept ? branding?.keptLabel ?? "Kept in touch" : branding?.keepInTouchLabel ?? "Keep in touch"}
                      className={`ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                        kept ? "border-violet-500/50 bg-violet-500/15 text-violet-300" : "border-edge bg-white/[0.03] text-zinc-400 hover:text-white"
                      }`}
                    >
                      <Bookmark className={`h-4 w-4 ${kept ? "fill-violet-400" : ""}`} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </header>

      {/* messages */}
      <div ref={scrollRef} className="nice-scroll flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6" aria-label="Room messages">
        {messages.length === 0 ? (
          <p className="pt-10 text-center text-sm text-zinc-500">{branding?.groupEmptyText ?? "Be the first to say hi."}</p>
        ) : (
          messages.map((m) => <GroupRow key={m.id} m={m} myNumber={you.number} youLabel={youLabel} onReact={onReact} />)
        )}
      </div>

      {/* input */}
      <form onSubmit={submit} className="border-t border-edge bg-ink/80 px-4 py-3 sm:px-6" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="flex items-end gap-2">
          <label htmlFor="group-input" className="sr-only">
            Message the room
          </label>
          <input
            id="group-input"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              handleTyping();
            }}
            placeholder={label}
            autoComplete="off"
            maxLength={2000}
            className="min-h-11 flex-1 rounded-full border border-edge bg-ink-2 px-4 py-2.5 text-base text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-violet-500/60 sm:text-sm"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className="btn-primary inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-white disabled:opacity-40"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </main>
  );
}
