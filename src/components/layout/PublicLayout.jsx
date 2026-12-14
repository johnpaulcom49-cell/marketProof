import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "../ui.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const NAV_LINKS = [
  { label: "How verification works", href: "/#how" },
  { label: "Features", href: "/#features" },
  { label: "Sample report", href: "/#sample-report" },
  { label: "Who it's for", href: "/#who" },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const { authRequired, user } = useAuth();
  const workspaceLink = authRequired && !user ? "/auth" : "/app";
  const workspaceLabel = authRequired && !user ? "Sign in" : "Dashboard";
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line-soft bg-ink-950/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <nav className="hidden items-center gap-7 text-[13px] font-medium text-muted lg:flex" aria-label="Site">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition hover:text-paper">
              {link.label}
            </a>
          ))}
          <Link to="/app/developer" className="transition hover:text-paper">
            Developers
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to={workspaceLink}
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-muted transition hover:text-paper sm:block"
          >
            {workspaceLabel}
          </Link>
          <Link
            to={authRequired && !user ? "/auth" : "/app/investigate"}
            className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3.5 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300"
          >
            {authRequired && !user ? "Sign in" : "Open app"} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="rounded-md p-2 text-muted transition hover:bg-ink-800 hover:text-paper lg:hidden"
          >
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-line-soft bg-ink-950 px-4 py-3 lg:hidden" aria-label="Site">
          <ul className="space-y-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-md px-3 py-2 text-sm text-muted transition hover:bg-ink-900 hover:text-paper"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <Link
                to="/app/developer"
                onClick={() => setOpen(false)}
                className="block rounded-md px-3 py-2 text-sm text-muted transition hover:bg-ink-900 hover:text-paper"
              >
                Developers
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

export function PublicFooter() {
  const columns = [
    {
      title: "Product",
      links: [
        ["Dashboard", "/app"],
        ["Investigate a token", "/app/investigate"],
        ["Watchlist", "/app/watchlist"],
        ["WIF report", "/app/report/wif"],
      ],
    },
    {
      title: "Developers",
      links: [
        ["API overview", "/app/developer"],
        ["Report format", "/app/developer#response"],
        ["Data sources", "/app/settings#data-sources"],
      ],
    },
    {
      title: "Company",
      links: [
        ["Why MarketProof", "/#how"],
        ["Features", "/#features"],
        ["Who it's for", "/#who"],
      ],
    },
  ];

  return (
    <footer className="border-t border-line-soft">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Evidence-backed verification for Solana token market data — identity, freshness,
            liquidity and consistency, in one report.
          </p>
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-faint">
            MarketProof reports describe the reliability of market data. They are not financial
            advice and do not predict prices.
          </p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h3 className="text-[11px] font-semibold tracking-[0.14em] text-paper uppercase">
              {column.title}
            </h3>
            <ul className="mt-3 space-y-2.5">
              {column.links.map(([label, href]) => (
                <li key={label}>
                  {href.startsWith("/") && !href.startsWith("/#") ? (
                    <Link to={href} className="text-sm text-muted transition hover:text-paper">
                      {label}
                    </Link>
                  ) : (
                    <a href={href} className="text-sm text-muted transition hover:text-paper">
                      {label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line-soft">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-faint sm:px-6">
          <span>© {new Date().getFullYear()} MarketProof. Landing preview uses labelled sample data; workspace figures are live.</span>
          <span className="inline-flex items-center gap-2 font-mono">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-mint-400" aria-hidden />
            live onchain data · Solana RPC
          </span>
        </div>
      </div>
    </footer>
  );
}

export default function PublicLayout() {
  return (
    <div className="min-h-screen bg-ink-950">
      <PublicHeader />
      <Outlet />
      <PublicFooter />
    </div>
  );
}
