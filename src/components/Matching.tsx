import { useEffect, useState } from "react";
import { Bug, Heart, X } from "lucide-react";
import { LogoMark } from "./Logo";
import { isWorldLocation, type Branding, type Presence } from "../lib/realtime";
import type { StoredIntent } from "../lib/storage";

const DEFAULT_TIPS = [
  "Tip: strangers love an opener like “what's your most useless talent?”",
  "Tip: “hot take: pineapple on pizza” starts wars (friendly ones).",
  "Tip: ask what song they'd put on a mixtape about today.",
  "Reminder: never share personal info. Mystery is the whole point.",
  "Tip: “what's keeping you up tonight?” works at any hour.",
  "Fun fact: most conversations last under 5 minutes. Make yours count.",
  "Tip: skip is one tap away. Never settle for a boring chat.",
  "Reminder: there's a human on the other side. Be kind.",
];

const DEFAULT_DATING_TIPS = [
  "Tip: a warm hello beats a pickup line every time.",
  "Tip: ask about their day, their city, their favorite song.",
  "Reminder: keep it kind and keep personal details private.",
];

export function Matching({
  onCancel,
  presence,
  location,
  intent = "chat",
  onFeedback,
  branding,
}: {
  onCancel: () => void;
  presence: Presence;
  location: string;
  intent?: StoredIntent;
  onFeedback: () => void;
  branding?: Partial<Branding>;
}) {
  const tips = branding?.matchingTips?.length ? branding.matchingTips : DEFAULT_TIPS;
  const datingTips = branding?.datingTips?.length ? branding.datingTips : DEFAULT_DATING_TIPS;
  const tipCount = intent === "dating" ? datingTips.length + tips.length : tips.length;
  const [tip, setTip] = useState(() => Math.floor(Math.random() * Math.max(1, tipCount)));

  useEffect(() => {
    const id = setInterval(() => setTip((t) => (t + 1) % Math.max(1, tipCount)), 2800);
    return () => clearInterval(id);
  }, [tipCount]);

  const world = isWorldLocation(location);
  const area = world ? "anywhere in the world" : location || "your area";
  const live = presence.online;
  const pool = world ? "world" : (location || "").trim().toLowerCase().replace(/\s+/g, " ");
  const poolKey = `chat:${pool}:chat`;
  const waitingHere = presence.waiting?.[poolKey] ?? presence.searching;
  const template =
    (intent === "dating" ? branding?.searchingDating : branding?.searchingChat) ||
    (intent === "dating" ? "Looking for your match in {area}..." : "Looking for someone in {area}...");
  const headline = template.split("{area}").join(area);
  const displayedTips = intent === "dating" ? [...datingTips, ...tips] : tips;

  return (
    <main id="main-content" className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6">
      {/* live counter */}
      <div className="absolute top-6 flex items-center gap-2 rounded-full border border-edge bg-white/5 px-4 py-2 text-sm text-zinc-300 ">
        <span className="relative flex h-2 w-2">
          
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        <span>
          <span className="font-semibold text-white">{live.toLocaleString()}</span> {branding?.peopleLiveLabel ?? "people live"} ·{" "}
          <span className="font-semibold text-white">{waitingHere.toLocaleString()}</span> {branding?.lookingNowLabel ?? "looking right now"}
        </span>
      </div>

      <div aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-full border border-edge bg-panel">
        {intent === "dating" ? (
          <Heart className="h-10 w-10 fill-rose-400 text-rose-400" aria-hidden="true" />
        ) : (
          <LogoMark className="h-10 w-10" />
        )}
      </div>

      <h2 className="font-display mt-10 text-center text-2xl font-semibold tracking-tight text-white sm:text-3xl">
        {headline}
      </h2>
      <p aria-live="off" className="mt-3 min-h-10 max-w-md text-center text-sm text-zinc-500" key={tip}>
        {displayedTips[tip % displayedTips.length]}
      </p>

      <button
        onClick={onCancel}
        className="mt-8 inline-flex items-center gap-2 rounded-full border border-edge bg-white/5 px-5 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-500/50 hover:text-white"
      >
        <X className="h-4 w-4" />
        {branding?.cancelLabel ?? "Cancel"}
      </button>
      <button
        onClick={onFeedback}
        className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-200"
      >
        <Bug className="h-3.5 w-3.5" aria-hidden="true" /> {branding?.matchingFeedbackLabel ?? "Connection problem? Tell the admin"}
      </button>
    </main>
  );
}
