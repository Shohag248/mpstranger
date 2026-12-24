import { useRef, useState } from "react";
import {
  ArrowRight,
  Ban,
  Bookmark,
  Bug,
  Hash,
  EyeOff,
  Globe,
  Heart,
  HeartHandshake,
  Lock,
  MapPin,
  MessagesSquare,
  ShieldCheck,
  Shuffle,
  Users,
  Zap,
  Activity,
} from "lucide-react";
import { LogoMark, Wordmark } from "./Logo";
import type { KeptEntry, Stats, StoredIntent } from "../lib/storage";
import {
  WORLD_LOCATION,
  isWorldLocation,
  type Branding,
  type Presence,
  type ServerConfig,
} from "../lib/realtime";

const DEFAULT_BRANDING: Branding = {
  siteName: "mpstrangers",
  heroLine1: "Two",
  heroAccent: "strangers",
  heroLine2: "One conversation.",
  heroSubtitle:
    "Get dropped into a live chat with a random stranger. Talk about anything: the weather, the universe, your weirdest thought. Skip when you're bored. Vanish when you're done.",
  accent: "#a855f7",
  accent2: "#d946ef",
  interestSuggestions: ["music", "games", "anime", "memes", "travel", "art", "books", "food", "night owls", "tech"],
  howItWorks: [
    { title: "Get paired", text: "Hit the button and you're dropped into a live chat with a random stranger in your area. No names, no profiles, no history." },
    { title: "Say anything", text: "Talk about the weather or the meaning of life. Being anonymous makes people honest, usually in a good way." },
    { title: "Skip freely", text: "Not clicking with this one? One tap and you're with the next stranger. The door never locks." },
  ],
  houseRules: [
    { title: "Guard your identity", text: "Never share your full name, address, phone or socials. Strangers are strangers, and that is the whole fun of it." },
    { title: "Report anything", text: "Someone awful? Flag the chat and skip. Reports land in the admin panel so moderators can act fast." },
    { title: "Be kind", text: "There's a real human behind every message. You'd be surprised how far a little decency goes at 3am." },
  ],
  footer: "a love letter to random conversations · 18+ · be decent · chats vanish",
  onlineLabel: "online now",
  regionNote: "This chat is currently open to a specific area only. Pick that area below to join.",
  sections: ["hero", "groups", "howItWorks", "houseRules", "footer"],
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
  keepInTouchLabel: "Keep in touch",
  keptLabel: "Kept in touch",
  mutualKeptText: "You both kept in touch — find each other again anytime from the home screen.",
  keptTitle: "People you kept",
  chatAgainLabel: "Chat again",
  waitingForText: "Looking for them again. We will connect you when they are online.",
  groupsTitle: "Group rooms",
  groupsSubtitle: "Jump into a public room and talk with everyone at once.",
  joinLabel: "Join",
  leaveLabel: "Leave",
  membersLabel: "members",
  youLabel: "You",
  groupTypingText: "#{number} is typing",
  groupEmptyText: "Be the first to say hi.",
  roomClosedText: "This room was closed.",
};

const HOW_ICONS = [Zap, MessagesSquare, Shuffle];
const RULE_ICONS = [Lock, ShieldCheck, HeartHandshake];

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="group inline-flex items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
      {label}
      <button
        onClick={onRemove}
        aria-label={`Remove interest ${label}`}
        className="rounded-full text-violet-300/70 transition hover:bg-violet-500/30 hover:text-white"
      >
        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 3l6 6M9 3l-6 6" strokeLinecap="round" />
        </svg>
      </button>
    </span>
  );
}

function LivePill({ presence, connStatus, onlineLabel }: { presence: Presence; connStatus: string; onlineLabel: string }) {
  const live = connStatus === "open";
  return (
    <span className="hidden items-center gap-2 rounded-full border border-edge bg-white/5 px-3.5 py-1.5 text-xs font-medium text-zinc-300 sm:inline-flex">
      <span className={`inline-flex h-2 w-2 shrink-0 rounded-full ${live ? "bg-emerald-400 " : "bg-amber-400"}`} />
      {live ? `${presence.online.toLocaleString()} ${onlineLabel}` : "connecting…"}
    </span>
  );
}

export function Landing({
  interests,
  onInterestsChange,
  onStart,
  stats,
  presence,
  config,
  branding,
  allowedLocations,
  connStatus,
  rejected,
  location,
  onLocationChange,
  intent,
  onIntentChange,
  onFeedback,
  kept,
  onChatAgain,
  onJoinGroup,
}: {
  interests: string[];
  onInterestsChange: (list: string[]) => void;
  onStart: () => void;
  stats: Stats;
  presence: Presence;
  config: ServerConfig | null;
  branding: Branding | null;
  allowedLocations: string[];
  connStatus: "connecting" | "open" | "closed";
  rejected: string | null;
  location: string;
  onLocationChange: (loc: string) => void;
  intent: StoredIntent;
  onIntentChange: (intent: StoredIntent) => void;
  onFeedback: () => void;
  kept: KeptEntry[];
  onChatAgain: (profileId: string) => void;
  onJoinGroup: (groupId: string) => void;
}) {
  const b: Branding = { ...DEFAULT_BRANDING, ...(branding ?? {}) };
  const rejectText: Record<string, string> = {
    "region-locked": "",
    banned: b.bannedText || "You've been blocked from this chat.",
    maintenance: b.maintenanceText || "We're temporarily closed for maintenance. Check back soon.",
    full: b.fullText || "We're at capacity right now. Try again in a bit.",
  };
  const [draft, setDraft] = useState("");
  const start = () => onStart();
  const inputRef = useRef<HTMLInputElement>(null);

  const addInterest = (raw: string) => {
    const value = raw.trim().toLowerCase().replace(/,/g, "");
    if (!value || interests.includes(value) || interests.length >= 8) return;
    onInterestsChange([...interests, value]);
  };
  const removeInterest = (value: string) => onInterestsChange(interests.filter((i) => i !== value));
  const suggestions = b.interestSuggestions.filter((s) => !interests.includes(s)).slice(0, 5);

  const showChips = !!config?.regionLock && allowedLocations.length > 0;
  const norm = (s: string) => s.trim().toLowerCase();
  const blockedByRegion =
    !!config?.regionLock &&
    allowedLocations.length > 0 &&
    !isWorldLocation(location) &&
    !allowedLocations.map(norm).includes(norm(location));
  const disabled = !!config?.maintenance || blockedByRegion;
  const groupsList = config?.groupsEnabled !== false ? (presence.groups ?? []) : [];

  const renderSection = (key: string) => {
    switch (key) {
      case "hero":
        return <HeroSection key="hero" />;
      case "groups": {
        if (kept.length === 0 && groupsList.length === 0) return null;
        return (
          <section key="groups" className="py-12 lg:py-16" aria-label={b.groupsTitle ?? "Group rooms"}>
            {kept.length > 0 && (
              <div className="mb-10">
                <h2 className="font-display flex items-center gap-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  <Bookmark className="h-6 w-6 fill-violet-400 text-violet-300" aria-hidden="true" />
                  {b.keptTitle ?? "People you kept"}
                </h2>
                <ul className="mt-4 space-y-2">
                  {kept.map((e) => (
                    <li
                      key={e.profileId}
                      className="flex items-center gap-3 rounded-2xl border border-edge bg-white/[0.03] px-4 py-3"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-zinc-100">{e.label}</span>
                        <span className="block truncate text-xs text-zinc-500">
                          {e.location || b.waitingForText || "waiting for them to come online"}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onChatAgain(e.profileId)}
                        disabled={!!config?.maintenance}
                        className="btn-primary shrink-0 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        {b.chatAgainLabel ?? "Chat again"}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {groupsList.length > 0 && (
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {b.groupsTitle ?? "Group rooms"}
                </h2>
                <p className="mt-2 max-w-lg text-sm text-zinc-500">
                  {b.groupsSubtitle ?? "Jump into a public room and talk with everyone at once."}
                </p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {groupsList.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center gap-3 rounded-2xl border border-edge bg-white/[0.03] px-4 py-3.5"
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
                          g.kind === "city"
                            ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"
                            : "border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300"
                        }`}
                      >
                        {g.kind === "city" ? (
                          <MapPin className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Hash className="h-5 w-5" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-zinc-100">{g.label}</span>
                        <span className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                          <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {g.count} {b.membersLabel ?? "members"} · {g.kind === "city" ? "City room" : "Topic room"}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onJoinGroup(g.id)}
                        disabled={!!config?.maintenance}
                        className="btn-primary shrink-0 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        {b.joinLabel ?? "Join"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      }
      case "howItWorks":
        return <HowItWorks key="howItWorks" />;
      case "houseRules":
        return <HouseRules key="houseRules" />;
      case "footer":
        return <Footer key="footer" />;
      default:
        return null;
    }
  };

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <header className="flex items-center justify-between py-6">
          <a href="/" className="flex items-center gap-2.5" aria-label={`${b.siteName} home`}>
            <LogoMark className="h-9 w-9" />
            <Wordmark className="text-xl text-white" accent={b.accent} label={b.siteName} />
          </a>
          <div className="flex items-center gap-3">
            <LivePill presence={presence} connStatus={connStatus} onlineLabel={b.onlineLabel} />
            {config?.regionLock && allowedLocations.length > 0 && (
              <span className="hidden items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 sm:inline-flex">
                <Lock className="h-3.5 w-3.5" />
                {allowedLocations.join(" · ")} · world too
              </span>
            )}
            <button
              onClick={start}
              disabled={disabled}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {b.startButton ?? "Start"}
            </button>
          </div>
        </header>

        {rejected && rejectText[rejected] !== "" && (
          <div role="alert" className="mx-auto mt-4 flex max-w-2xl items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            <Ban className="h-4 w-4 shrink-0" />
            {rejectText[rejected]}
          </div>
        )}
        {rejected === "region-locked" && (
          <div role="alert" className="mx-auto mt-4 flex max-w-2xl items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            <Ban className="h-4 w-4 shrink-0" />
            {b.regionNote}
          </div>
        )}

        {b.sections.map((s) => renderSection(s))}
      </div>
    </div>
  );

  function HeroSection() {
    return (
      <section id="main-content" tabIndex={-1} className="mx-auto max-w-3xl py-10 text-center lg:py-16">
        <div className="">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-edge bg-white/5 px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
            <Lock className="h-3.5 w-3.5 text-violet-400" />
            no sign-up · no history · just two strangers
          </p>
          <h1 className="font-display text-5xl leading-[1.04] font-bold tracking-tight text-white sm:text-6xl lg:text-[4.2rem]">
            {b.heroLine1}{" "}
            <span className="text-[var(--accent)]">
              {b.heroAccent}
            </span>
            .
            <br />
            {b.heroLine2}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">{b.heroSubtitle}</p>

          <div className="mt-8 rounded-2xl border border-edge bg-panel p-4 text-left sm:p-5">
            <span id="intent-label" className="mb-2 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">
              I am here to
            </span>
            <div className="grid gap-2 sm:grid-cols-2" role="group" aria-labelledby="intent-label">
              <button
                type="button"
                aria-pressed={intent === "chat"}
                onClick={() => onIntentChange("chat")}
                className={`rounded-2xl border p-3 text-left transition ${
                  intent === "chat"
                    ? "border-violet-500/60 bg-violet-500/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <MessagesSquare className="h-4 w-4 text-violet-300" /> {b.intentChatLabel ?? "Chat"}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-zinc-400">{b.intentChatText ?? "Just talk with a random stranger."}</span>
              </button>
              <button
                type="button"
                aria-pressed={intent === "dating"}
                onClick={() => onIntentChange("dating")}
                className={`rounded-2xl border p-3 text-left transition ${
                  intent === "dating"
                    ? "border-rose-500/60 bg-rose-500/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Heart className={`h-4 w-4 ${intent === "dating" ? "fill-rose-400 text-rose-400" : "text-rose-300"}`} /> {b.intentDatingLabel ?? "Dating"}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-zinc-400">{b.intentDatingText ?? "Meet someone new. Still anonymous, still instant."}</span>
              </button>
            </div>

            <label htmlFor={showChips ? undefined : "landing-area"} className="mb-2 mt-5 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">
              {b.areaLabel ?? "Your area"} <span className="text-zinc-600 normal-case">{b.areaHint ?? "(used to match you nearby, or choose the world)"}</span>
            </label>
            {showChips ? (
              <div className="flex flex-wrap gap-2">
                {[...allowedLocations, WORLD_LOCATION].map((loc) => {
                  const active = norm(location) === norm(loc);
                  const world = isWorldLocation(loc);
                  return (
                    <button
                      key={loc}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onLocationChange(loc)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition ${
                        active
                          ? "border-transparent text-white btn-primary"
                          : "border-edge bg-ink-2 text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      {world ? <Globe className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                      {loc}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-edge bg-ink-2 px-3.5 py-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-violet-400" />
                  <input
                    id="landing-area"
                    value={isWorldLocation(location) ? "" : location}
                    onChange={(e) => onLocationChange(e.target.value)}
                    placeholder={isWorldLocation(location) ? WORLD_LOCATION : "e.g. Meherpur"}
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-600 outline-none"
                  />
                </div>
                <button
                  type="button"
                  aria-pressed={isWorldLocation(location)}
                  onClick={() => onLocationChange(WORLD_LOCATION)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                    isWorldLocation(location)
                      ? "border-transparent text-white btn-primary"
                      : "border-edge bg-ink-2 text-zinc-300 hover:border-zinc-500"
                  }`}
                >
                  <Globe className="h-4 w-4" /> Around the world
                </button>
              </div>
            )}
            {isWorldLocation(location) && (
              <p className="mt-2 text-xs text-zinc-500">Worldwide matching is on. You can meet people from any area.</p>
            )}

            <>
                <label htmlFor="landing-interests" className="mb-2 mt-4 block text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                  What are you into? <span className="text-zinc-600 normal-case">(optional. It personalizes your starter chips.)</span>
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    id="landing-interests"
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addInterest(draft);
                        setDraft("");
                      }
                    }}
                    placeholder="music, games, memes, 3am thoughts…"
                    className="min-w-0 flex-1 rounded-xl border border-edge bg-ink-2 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20"
                  />
                  <button
                    onClick={start}
                    disabled={disabled}
                    className="group inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white transition btn-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {intent === "dating" ? "Find a match" : "Find a stranger"}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
                {(interests.length > 0 || suggestions.length > 0) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {interests.map((i) => (
                      <Chip key={i} label={i} onRemove={() => removeInterest(i)} />
                    ))}
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => addInterest(s)}
                        className="rounded-full border border-dashed border-edge px-3 py-1 text-xs text-zinc-500 transition hover:border-violet-500/50 hover:text-violet-300"
                      >
                        + {s}
                      </button>
                    ))}
                  </div>
                )}
            </>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <EyeOff className="h-3.5 w-3.5" /> chats auto-delete after 24 hours
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Ban className="h-3.5 w-3.5" /> skip & report anytime
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> you've met {stats.strangersMet}{" "}
              {stats.strangersMet === 1 ? "stranger" : "strangers"}
            </span>
          </div>
        </div>

      </section>
    );
  }

  function HowItWorks() {
    return (
      <section className="py-12 lg:py-16">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">How it works</h2>
        <p className="mt-2 max-w-lg text-sm text-zinc-500">
          Three steps. Zero baggage. Every conversation starts from zero, and our matchmaker shows you how many
          people are live right now.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {b.howItWorks.map((h, i) => {
            const Icon = HOW_ICONS[i % HOW_ICONS.length];
            return (
              <div
                key={h.title}
                className="group relative overflow-hidden rounded-2xl border border-edge bg-white/[0.03] p-6 transition hover:border-violet-500/30 hover:bg-white/[0.05]"
              >
                <div className="relative">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-edge bg-ink-2 text-violet-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">{h.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{h.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  function HouseRules() {
    return (
      <section className="pb-12 lg:pb-16">
        <div className="rounded-3xl border border-edge bg-ink-2 p-6 sm:p-10">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-violet-400" />
            <h2 className="font-display text-2xl font-semibold tracking-tight text-white">House rules</h2>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {b.houseRules.map((h, i) => {
              const Icon = RULE_ICONS[i % RULE_ICONS.length];
              return (
                <div key={h.title} className="rounded-2xl border border-edge bg-ink/60 p-5">
                  <Icon className="mb-3 h-5 w-5 text-violet-300" />
                  <h3 className="font-display text-base font-semibold text-white">{h.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{h.text}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-6 flex items-center gap-1.5 text-xs leading-relaxed text-zinc-500">
            <Activity className="h-3 w-3" />
            This is a real-time chat backed by a small matchmaking server. Conversations are not stored. Only
            moderation reports are kept.
          </p>
        </div>
      </section>
    );
  }

  function Footer() {
    return (
      <footer className="flex flex-col items-center gap-3 border-t border-edge py-8 text-center">
        <div className="flex items-center gap-2 text-zinc-500">
          <LogoMark className="h-5 w-5 opacity-70" />
          <Wordmark className="text-sm" accent={b.accent} label={b.siteName} />
        </div>
        <p className="text-xs text-zinc-600">{b.footer}</p>
        <button
          onClick={onFeedback}
          className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-white/5 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:border-violet-500/50 hover:text-white"
        >
          <Bug className="h-3.5 w-3.5" aria-hidden="true" /> {b.feedbackButtonLabel ?? "Report a problem or suggest an improvement"}
        </button>
      </footer>
    );
  }
}
