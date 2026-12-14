import { Suspense, lazy, useEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import PublicLayout from "./components/layout/PublicLayout.jsx";
import AppLayout from "./components/layout/AppLayout.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import { useAuth } from "./context/AuthContext.jsx";

// Route-level code splitting: the landing page and app shell load immediately;
// workspace pages (and their charts) load on navigation.
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const InvestigatePage = lazy(() => import("./pages/InvestigatePage.jsx"));
const ReportPage = lazy(() => import("./pages/ReportPage.jsx"));
const WatchlistPage = lazy(() => import("./pages/WatchlistPage.jsx"));
const DeveloperPage = lazy(() => import("./pages/DeveloperPage.jsx"));
const SettingsPage = lazy(() => import("./pages/SettingsPage.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));

function PageLoader() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading page">
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-56 rounded bg-ink-750" />
        <div className="h-4 w-96 max-w-full rounded bg-ink-800" />
        <div className="rounded-lg border border-line-soft bg-ink-850 p-5">
          <div className="h-40 rounded bg-ink-800" />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="h-16 rounded bg-ink-800" />
            <div className="h-16 rounded bg-ink-800" />
            <div className="h-16 rounded bg-ink-800" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ProtectedAppLayout() {
  const { authError, authRequired, configured, ready, user } = useAuth();
  const location = useLocation();

  if (!authRequired) return <AppLayout />;
  if (!configured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-ink-950 px-4 py-10">
        <section className="max-w-lg rounded-lg border border-amber-warn/30 bg-ink-900 p-6 text-sm text-paper">
          <h1 className="font-semibold">Authentication setup required</h1>
          <p className="mt-2 leading-relaxed text-muted">
            Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for the frontend, plus
            SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API, before opening a production
            workspace.
          </p>
          <Link to="/" className="mt-4 inline-flex text-mint-300 hover:text-mint-200">
            Return to the public site
          </Link>
        </section>
      </main>
    );
  }
  if (!ready) return <PageLoader />;
  if (authError && !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-ink-950 px-4 py-10">
        <p className="max-w-lg rounded-md border border-red-fail/30 bg-ink-900 p-5 text-sm text-red-fail" role="alert">
          Could not restore your sign-in session: {authError}
        </p>
      </main>
    );
  }
  if (!user) return <Navigate to="/auth" state={{ from: location }} replace />;
  return <AppLayout />;
}

/** Reset scroll on navigation, while still honouring in-page anchors. */
function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        window.requestAnimationFrame(() =>
          target.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<PublicLayout />}>
          <Route index element={<LandingPage />} />
        </Route>
        <Route path="/auth" element={<AuthPage />} />

        <Route path="/app" element={<ProtectedAppLayout />}>
          <Route
            index
            element={
              <Suspense fallback={<PageLoader />}>
                <DashboardPage />
              </Suspense>
            }
          />
          <Route
            path="investigate"
            element={
              <Suspense fallback={<PageLoader />}>
                <InvestigatePage />
              </Suspense>
            }
          />
          <Route
            path="report/:tokenId"
            element={
              <Suspense fallback={<PageLoader />}>
                <ReportPage />
              </Suspense>
            }
          />
          <Route
            path="watchlist"
            element={
              <Suspense fallback={<PageLoader />}>
                <WatchlistPage />
              </Suspense>
            }
          />
          <Route
            path="developer"
            element={
              <Suspense fallback={<PageLoader />}>
                <DeveloperPage />
              </Suspense>
            }
          />
          <Route
            path="settings"
            element={
              <Suspense fallback={<PageLoader />}>
                <SettingsPage />
              </Suspense>
            }
          />
        </Route>

        <Route
          path="*"
          element={
            <Suspense fallback={<PageLoader />}>
              <NotFoundPage />
            </Suspense>
          }
        />
      </Routes>
    </>
  );
}
