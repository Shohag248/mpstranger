import { useEffect, useRef, useState } from "react";
import { Bug, CheckCircle2, X } from "lucide-react";
import type { Branding } from "../lib/realtime";

// Same backend resolution as the rest of the app:
// runtime config.js > VITE_API_BASE env > same origin.
const API_BASE = (
  (window as unknown as { __MPSTRANGERS_API_BASE__?: string }).__MPSTRANGERS_API_BASE__ ||
  import.meta.env.VITE_API_BASE ||
  ""
).replace(/\/$/, "");

const CATEGORIES = [
  { id: "bug", label: "Bug or something broken" },
  { id: "connection", label: "Connection problem" },
  { id: "slow", label: "Slow or laggy" },
  { id: "suggestion", label: "Suggestion to improve the site" },
  { id: "other", label: "Other" },
];

export function FeedbackDialog({
  open,
  onClose,
  context,
  branding,
}: {
  open: boolean;
  onClose: () => void;
  context: string;
  branding?: Partial<Branding>;
}) {
  const [category, setCategory] = useState("bug");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setStatus("idle");
    const t = setTimeout(() => textareaRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const submit = async () => {
    const text = message.trim();
    if (text.length < 3 || status === "sending") return;
    setStatus("sending");
    try {
      const res = await fetch(`${API_BASE}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, message: text, context }),
      });
      if (!res.ok) throw new Error("send failed");
      setStatus("sent");
      setMessage("");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        className="relative w-full max-w-md rounded-2xl border border-edge bg-panel p-5 shadow-black/70"
      >
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 id="feedback-title" className="flex items-center gap-2 text-base font-semibold text-white">
            <Bug className="h-5 w-5 text-violet-300" aria-hidden="true" />
            {branding?.feedbackTitle ?? "Report a website problem"}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close feedback form"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        {status === "sent" ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-zinc-100">{branding?.feedbackThanks ?? "Thanks, your feedback reached the admin."}</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {branding?.feedbackThanksSub ?? "Bug reports like this are how the site gets faster and more reliable."}
            </p>
            <button
              onClick={onClose}
              className="btn-primary mt-4 rounded-full px-6 py-2.5 text-sm font-semibold"
            >
              {branding?.feedbackDoneLabel ?? "Done"}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs leading-relaxed text-zinc-500">
              {branding?.feedbackIntro ??
                "Sent directly to the admin to help improve the website. This is separate from reporting a stranger in chat."}
            </p>
            <label htmlFor="feedback-category" className="mt-4 block text-xs font-semibold tracking-wide text-zinc-400">
              {branding?.feedbackTypeLabel ?? "Type"}
            </label>
            <select
              id="feedback-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-edge bg-ink-2 px-3.5 py-2.5 text-base text-zinc-100 outline-none focus:border-violet-500/60 sm:text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {branding?.feedbackCategories?.[c.id] || c.label}
                </option>
              ))}
            </select>
            <label htmlFor="feedback-message" className="mt-4 block text-xs font-semibold tracking-wide text-zinc-400">
              {branding?.feedbackMessageLabel ?? "What happened, or what would you improve?"}
            </label>
            <textarea
              id="feedback-message"
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              maxLength={2000}
              placeholder={branding?.feedbackPlaceholder ?? "Example: on my phone the matching screen took a long time to connect this evening..."}
              className="mt-1.5 w-full resize-y rounded-xl border border-edge bg-ink-2 px-3.5 py-2.5 text-base leading-relaxed text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-violet-500/60 sm:text-sm"
            />
            {status === "error" && (
              <p className="mt-2 text-xs text-rose-300">
                Could not send right now. Check your connection and try again.
              </p>
            )}
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                onClick={onClose}
                className="rounded-full border border-edge bg-white/5 px-5 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-500/50 hover:text-white"
              >
                {branding?.cancelLabel ?? "Cancel"}
              </button>
              <button
                onClick={submit}
                disabled={message.trim().length < 3 || status === "sending"}
                className="btn-primary rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
              >
                {status === "sending" ? "Sending..." : branding?.feedbackSubmit ?? "Send to admin"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
