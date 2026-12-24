export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      {/* left bubble (outline) */}
      <path
        d="M6.5 11a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v2.5a3 3 0 0 1-3 3h-1.8l-2.6 2.6v-2.6h-.6a3 3 0 0 1-3-3z"
        stroke="#a78bfa"
        strokeWidth="1.7"
      />
      <circle cx="9.9" cy="12.2" r="0.95" fill="#a78bfa" />
      <circle cx="13.3" cy="12.2" r="0.95" fill="#a78bfa" />
      {/* right bubble (filled) */}
      <path
        d="M18.5 13a3 3 0 0 1 3-3h2.5a3 3 0 0 1 3 3v3.5a3 3 0 0 1-3 3h-1.2v2.7l-2.8-2.7h-1.5z"
        fill="#818cf8"
      />
      <circle cx="21.6" cy="14.7" r="0.95" fill="#0b0b14" />
      <circle cx="24.6" cy="14.7" r="0.95" fill="#0b0b14" />
    </svg>
  );
}

export function Wordmark({
  className = "",
  accent,
  label = "mpstrangers",
}: {
  className?: string;
  accent?: string;
  label?: string;
}) {
  const safeLabel = label.trim() || "mpstrangers";
  const split = safeLabel.length > 2 ? 2 : 1;
  return (
    <span className={`font-display font-bold tracking-tight ${className}`}>
      {safeLabel.slice(0, split)}
      <span style={accent ? { color: accent } : { color: "#a855f7" }}>{safeLabel.slice(split)}</span>
    </span>
  );
}

/** The stranger's avatar: a hooded silhouette in a solid ring. */
export function MaskAvatar({
  size = 44,
  state = "live",
}: {
  size?: number;
  state?: "live" | "typing" | "gone";
}) {
  const ring = state === "gone" ? "#3f3f52" : state === "typing" ? "#d946ef" : "#8b5cf6";
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, backgroundColor: ring }}
      aria-hidden="true"
    >
      <span className="flex items-center justify-center rounded-full bg-ink" style={{ width: size - 6, height: size - 6 }}>
        {/* hooded silhouette */}
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none">
          <path
            d="M12 3.5c-4 0-6.5 3.1-6.5 7.2 0 2.6.9 4.8 2.4 6.3l1.6 3h5l1.6-3c1.5-1.5 2.4-3.7 2.4-6.3 0-4.1-2.5-7.2-6.5-7.2z"
            fill={state === "gone" ? "#3f3f52" : "#8b5cf6"}
            opacity="0.35"
          />
          <path
            d="M8.6 12.2h1.7M13.7 12.2h1.7"
            stroke={state === "gone" ? "#6b6b80" : "#e9d5ff"}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path
            d="M10.3 15.6c.9.8 2.5.8 3.4 0"
            stroke={state === "gone" ? "#6b6b80" : "#c4b5fd"}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {state === "live" && (
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-ink bg-emerald-400" />
      )}
    </span>
  );
}
