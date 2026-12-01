import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export const SEARCH_DELAY_MS = 250;

/** A search box that reports what was typed once typing pauses for 250ms. */
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (q: string) => void; placeholder: string }) {
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(onChange);
  latest.current = onChange;

  // Follow the URL when it changes from elsewhere, such as the back button.
  useEffect(() => setText(value), [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function type(next: string) {
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => latest.current(next), SEARCH_DELAY_MS);
  }

  return (
    <div className="flex w-[300px] items-center gap-2 rounded-lg bg-white px-3 py-2 text-muted shadow-panel">
      <Search size={16} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(e) => type(e.target.value)}
        className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button type="button" aria-label="Clear search" onClick={() => type("")} className="text-muted hover:text-ink">
          <X size={14} />
        </button>
      )}
    </div>
  );
}
