import { useEffect } from "react";

/** Keeps the document title in sync with the current page. */
export default function usePageTitle(title) {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} · MarketProof` : "MarketProof";
    return () => {
      document.title = previous;
    };
  }, [title]);
}
