import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";

/**
 * Token search used on the landing page, dashboard, investigation page and topbar.
 * By default it routes to /app/investigate?q=…; pass `onSearch` to handle the
 * query inline instead (used by the investigation page).
 */
export default function TokenSearch({
  size = "md",
  autoFocus = false,
  placeholder = "Search by ticker, name or Solana mint address…",
  initialValue = "",
  buttonLabel = "Investigate",
  onSearch,
  className = "",
}) {
  const [value, setValue] = useState(initialValue);
  const [lastInitial, setLastInitial] = useState(initialValue);
  const navigate = useNavigate();
  const inputId = useId();

  // Adjust state during render when the caller supplies a new initial value
  // (e.g. following a quick-link on the investigation page) — no effect needed.
  if (initialValue !== lastInitial) {
    setLastInitial(initialValue);
    setValue(initialValue);
  }

  const submit = (e) => {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    if (onSearch) onSearch(q);
    else navigate(`/app/investigate?q=${encodeURIComponent(q)}`);
  };

  const big = size === "lg";
  return (
    <form onSubmit={submit} role="search" className={`w-full ${className}`}>
      <label htmlFor={inputId} className="sr-only">
        Search a Solana token
      </label>
      <div
        className={`flex items-center gap-2 rounded-lg border border-line bg-ink-850 transition focus-within:border-mint-400/60 focus-within:ring-1 focus-within:ring-mint-400/20 ${
          big ? "p-1.5 shadow-[0_10px_34px_rgba(0,0,0,.32)]" : "px-3"
        }`}
      >
        <Search
          className={`shrink-0 text-faint ${big ? "ml-2 h-5 w-5" : "h-4 w-4"}`}
          aria-hidden
        />
        <input
          id={inputId}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={`w-full bg-transparent text-paper outline-none placeholder:text-faint ${
            big ? "py-2.5 text-[15px]" : "py-2 text-sm"
          }`}
        />
        <button
          type="submit"
          className={`shrink-0 rounded-md bg-mint-400 font-semibold text-ink-950 transition hover:bg-mint-300 disabled:opacity-40 ${
            big ? "px-5 py-2.5 text-sm" : "px-3 py-1.5 text-xs"
          }`}
          disabled={!value.trim()}
        >
          {buttonLabel}
        </button>
      </div>
    </form>
  );
}
