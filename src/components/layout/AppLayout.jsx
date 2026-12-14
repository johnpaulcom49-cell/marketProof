import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  Bookmark,
  Code2,
  FileSearch,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  SearchCheck,
  Settings,
  X,
} from "lucide-react";
import { Logo } from "../ui.jsx";
import TokenSearch from "../TokenSearch.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const WORKSPACE_NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/investigate", label: "Investigate", icon: SearchCheck },
  { to: "/app/watchlist", label: "Watchlist", icon: Bookmark },
];

const PLATFORM_NAV = [
  { to: "/app/developer", label: "Developer API", icon: Code2 },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

function NavItem({ to, label, icon: Icon, end, badge, onNavigate }) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        onClick={onNavigate}
        className={({ isActive }) =>
          `group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition ${
            isActive
              ? "bg-ink-750 text-paper"
              : "text-muted hover:bg-ink-800 hover:text-paper"
          }`
        }
      >
        {({ isActive }) => (
          <>
            <Icon
              className={`h-4 w-4 shrink-0 transition ${isActive ? "text-mint-400" : "text-faint group-hover:text-muted"}`}
              aria-hidden
            />
            <span className="flex-1">{label}</span>
            {badge ? (
              <span className="rounded bg-ink-800 px-1.5 py-0.5 text-[10px] font-semibold text-muted tabular-nums group-hover:bg-ink-700">
                {badge}
              </span>
            ) : null}
          </>
        )}
      </NavLink>
    </li>
  );
}

function SidebarBody({ onNavigate, onExit, authRequired }) {
  const { profile, watchlist } = useApp();
  const navigate = useNavigate();
  const initials = (profile.name || "MP")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-line-soft px-5">
        <Logo />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Application">
        <p className="px-3 pb-2 text-[10px] font-semibold tracking-[0.16em] text-faint uppercase">
          Workspace
        </p>
        <ul className="space-y-0.5">
          {WORKSPACE_NAV.map((item) => (
            <NavItem
              key={item.to}
              {...item}
              badge={item.to === "/app/watchlist" && watchlist.length > 0 ? watchlist.length : null}
              onNavigate={onNavigate}
            />
          ))}
        </ul>

        <p className="px-3 pt-6 pb-2 text-[10px] font-semibold tracking-[0.16em] text-faint uppercase">
          Platform
        </p>
        <ul className="space-y-0.5">
          {PLATFORM_NAV.map((item) => (
            <NavItem key={item.to} {...item} onNavigate={onNavigate} />
          ))}
        </ul>

        <div className="mx-1 mt-6 rounded-md border border-line bg-ink-900 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-paper">Live onchain data</p>
            <span className="inline-flex items-center gap-1 rounded border border-mint-400/25 bg-mint-400/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-mint-300 uppercase">
              <span className="h-1 w-1 rounded-full bg-mint-400" aria-hidden /> Live
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            Solana RPC and CoinGecko onchain data back every investigation. Reports state which
            source answered and when.
          </p>
          <Link
            to="/app/investigate"
            onClick={onNavigate}
            className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-mint-300 transition hover:text-mint-200"
          >
            <FileSearch className="h-3 w-3" aria-hidden /> Investigate a token
          </Link>
        </div>
      </nav>

      <div className="border-t border-line-soft p-3">
        <div className="flex items-center gap-3 rounded-md px-2 py-2">
          <span
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint-400/15 text-xs font-bold text-mint-300"
          >
            {initials}
          </span>
          <Link to="/app/settings" onClick={onNavigate} className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-paper">
              {profile.name || "Your workspace"}
            </span>
            <span className="block truncate text-xs text-faint">
              {profile.role || "Set up profile"}
            </span>
          </Link>
          <button
            type="button"
            title={authRequired ? "Sign out" : "Back to marketing site"}
            aria-label={authRequired ? "Sign out" : "Back to marketing site"}
            onClick={onExit || (() => navigate("/"))}
            className="rounded-md p-1.5 text-muted transition hover:bg-ink-800 hover:text-paper"
          >
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [authError, setAuthError] = useState(null);
  const navigate = useNavigate();
  const { authRequired, signOut } = useAuth();
  const { profile, watchlistSyncError } = useApp();
  const initials = (profile.name || "MP")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const exitWorkspace = async () => {
    setAuthError(null);
    if (!authRequired) {
      navigate("/");
      return;
    }
    try {
      await signOut();
      navigate("/");
    } catch (error) {
      setAuthError(error.message || "Could not sign out. Try again.");
    }
  };

  return (
    <div className="min-h-screen bg-ink-950 lg:flex">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-md bg-mint-400 px-4 py-2 text-sm font-semibold text-ink-950 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 border-r border-line-soft bg-ink-900 lg:block">
        <SidebarBody onExit={exitWorkspace} authRequired={authRequired} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-line bg-ink-900 shadow-2xl">
            <button
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-4 z-10 rounded-md p-1.5 text-muted hover:bg-ink-800 hover:text-paper"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <SidebarBody
              onNavigate={() => setDrawerOpen(false)}
              onExit={exitWorkspace}
              authRequired={authRequired}
            />
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-40 border-b border-line-soft bg-ink-950/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              className="rounded-md p-2 text-muted hover:bg-ink-800 hover:text-paper lg:hidden"
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <span className="lg:hidden">
              <Logo compact />
            </span>
            <div className="hidden max-w-lg flex-1 md:block">
              <TokenSearch placeholder="Search a token or mint address…" />
            </div>
            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <Link
                to="/"
                className="hidden items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted transition hover:bg-ink-800 hover:text-paper md:inline-flex"
              >
                <Globe className="h-4 w-4" aria-hidden /> Website
              </Link>
              <Link
                to="/app#alerts"
                aria-label="View market-data alerts"
                title="Market-data alerts"
                className="relative rounded-md p-2 text-muted transition hover:bg-ink-800 hover:text-paper"
              >
                <Bell className="h-5 w-5" aria-hidden />
                <span
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full border border-ink-950 bg-amber-warn"
                  aria-label="Unread alerts"
                />
              </Link>
              <Link
                to="/app/settings"
                aria-label="Open profile settings"
                className="hidden h-8 w-8 items-center justify-center rounded-full bg-mint-400/15 text-[11px] font-bold text-mint-300 sm:flex"
              >
                {initials}
              </Link>
            </div>
          </div>
          <div className="border-t border-line-soft px-4 py-2.5 md:hidden">
            <TokenSearch placeholder="Search a token or mint…" />
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
          {watchlistSyncError && (
            <p className="mb-5 rounded-md border border-amber-warn/25 bg-amber-warn/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-warn" role="alert">
              Watchlist sync issue: {watchlistSyncError} Your changes remain saved in this browser.
            </p>
          )}
          {authError && (
            <p className="mb-5 rounded-md border border-red-fail/30 bg-red-fail/[0.06] px-4 py-3 text-xs leading-relaxed text-red-fail" role="alert">
              {authError}
            </p>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
