import { useState } from "react";
import { Smile } from "lucide-react";

export const REACTION_EMOJIS = ["❤️", "😂", "😮", "👏", "🔥"];

/** Small pills under a bubble showing both people's reactions (1-on-1). */
export function ReactionBadges({ mine, theirs }: { mine?: string | null; theirs?: string | null }) {
  if (!mine && !theirs) return null;
  return (
    <span className="mt-1 flex gap-1">
      {theirs && (
        <span className="rounded-full border border-edge bg-white/[0.04] px-1.5 py-0.5 text-[11px] leading-none" title="Stranger reacted">
          {theirs}
        </span>
      )}
      {mine && (
        <span className="rounded-full border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[11px] leading-none" title="You reacted">
          {mine}
        </span>
      )}
    </span>
  );
}

/** Emoji pills for a group message: one per reactor, yours highlighted. */
export function GroupReactionBadges({
  reactions,
  myNumber,
}: {
  reactions: { number: number; emoji: string }[];
  myNumber: number;
}) {
  if (!reactions.length) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {reactions.map((r) => (
        <span
          key={`${r.number}-${r.emoji}`}
          className={`rounded-full border px-1.5 py-0.5 text-[11px] leading-none ${
            r.number === myNumber
              ? "border-violet-500/40 bg-violet-500/15"
              : "border-edge bg-white/[0.04]"
          }`}
          title={`Stranger #${r.number} reacted`}
        >
          {r.emoji}
        </span>
      ))}
    </span>
  );
}

/** Tiny smile button that opens the emoji picker for one message. */
export function ReactionButton({
  onReact,
  myEmoji,
  align = "left",
}: {
  onReact: (emoji: string) => void;
  myEmoji?: string | null;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block shrink-0">
      <button
        type="button"
        aria-label="React to this message"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-edge bg-white/[0.03] text-zinc-500 transition hover:border-violet-500/50 hover:text-violet-300"
      >
        <Smile className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="menu"
          className={`absolute bottom-full z-30 mb-1 flex gap-0.5 rounded-full border border-edge bg-panel p-1 shadow-black/70 ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {REACTION_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              role="menuitem"
              aria-label={`React with ${e}`}
              aria-pressed={myEmoji === e}
              onClick={() => {
                onReact(e);
                setOpen(false);
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-base transition hover:bg-white/10 ${
                myEmoji === e ? "bg-violet-500/25 ring-1 ring-violet-400/60" : ""
              }`}
            >
              {e}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
