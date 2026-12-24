import { useEffect, useState } from "react";

export function Toast({ text, onDone }: { text: string | null; onDone: () => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (text) {
      setVisible(true);
      const t = setTimeout(() => {
        setVisible(false);
        onDone();
      }, 2600);
      return () => clearTimeout(t);
    }
    setVisible(false);
  }, [text, onDone]);

  if (!text || !visible) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-edge bg-panel/95 px-4 py-2.5 text-sm text-zinc-200 shadow-black/60 "
    >
      <span className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        {text}
      </span>
    </div>
  );
}
