import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ArrowRight, Home, MessagesSquare, ThumbsDown, ThumbsUp, Timer, UserRound } from "lucide-react";
import { MaskAvatar } from "./Logo";
import type { Branding } from "../lib/realtime";

export type EndReason = "stranger-left" | "you-left";

export function EndCard({
  reason,
  messages,
  seconds,
  strangerNumber,
  onNext,
  onHome,
  branding,
}: {
  reason: EndReason;
  messages: number;
  seconds: number;
  strangerNumber: number;
  onNext: () => void;
  onHome: () => void;
  branding?: Partial<Branding>;
}) {
  const [voted, setVoted] = useState<"up" | "down" | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  function trapFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const root = dialogRef.current;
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
    nextRef.current?.focus();
  }, []);

  const title =
    reason === "stranger-left"
      ? branding?.endTitleStranger ?? "Stranger has disconnected."
      : branding?.endTitleYou ?? "You ended the chat.";
  const sub =
    reason === "stranger-left"
      ? branding?.endSubStranger ?? "That is the nature of strangers. They come and go. Ready for the next one?"
      : branding?.endSubYou ?? "No hard feelings. There are plenty more strangers out there.";

  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 ">
      <div ref={dialogRef} onKeyDown={trapFocus} role="dialog" aria-modal="true" aria-labelledby="end-card-title" className="w-full max-w-md rounded-3xl border border-edge bg-panel p-7 text-center shadow-black/80">
        <div className="mx-auto w-fit">
          <MaskAvatar size={72} state="gone" />
        </div>
        <h3 id="end-card-title" className="font-display mt-4 text-xl font-semibold text-white">{title}</h3>
        <p className="mt-1.5 text-sm text-zinc-400">{sub}</p>

        <div className="mt-6 grid grid-cols-3 gap-2">
          {[
            { icon: UserRound, label: "stranger", value: `#${strangerNumber}` },
            { icon: MessagesSquare, label: "messages", value: String(messages) },
            { icon: Timer, label: "duration", value: fmt(seconds) },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl border border-edge bg-ink-2 px-2 py-3">
              <Icon className="mx-auto h-4 w-4 text-violet-400/80" />
              <p className="mt-1.5 font-display text-sm font-semibold text-white">{value}</p>
              <p className="text-[10px] tracking-wide text-zinc-500 uppercase">{label}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-center gap-3">
          {voted === null ? (
            <>
              <span className="text-xs text-zinc-500">{branding?.rateChatLabel ?? "How was this chat?"}</span>
              <button type="button" aria-pressed={voted === "up"}
                onClick={() => setVoted("up")}
                aria-label="Good chat"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-edge bg-ink-2 p-2 text-zinc-400 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                <ThumbsUp className="h-4 w-4" />
              </button>
              <button type="button" aria-pressed={voted === "down"}
                onClick={() => setVoted("down")}
                aria-label="Bad chat"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-edge bg-ink-2 p-2 text-zinc-400 transition hover:border-red-500/50 hover:text-red-300"
              >
                <ThumbsDown className="h-4 w-4" />
              </button>
            </>
          ) : (
            <span className="text-xs text-emerald-300/90">Thanks for the feedback. Stranger #{strangerNumber} will never know.</span>
          )}
        </div>

        <div className="mt-6 flex gap-2.5">
          <button
            ref={nextRef}
            type="button"
            onClick={onNext}
            className="group inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 "
          >
            {branding?.newStrangerLabel ?? "New stranger"}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>
          <button
            onClick={onHome}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-edge bg-white/[0.04] px-4 py-3 text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            <Home className="h-4 w-4" />
            {branding?.homeLabel ?? "Home"}
          </button>
        </div>
      </div>
    </div>
  );
}
