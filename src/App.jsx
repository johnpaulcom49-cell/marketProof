import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import PublicLayout from "./components/layout/PublicLayout.jsx";
import AppLayout from "./components/layout/AppLayout.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import InvestigatePage from "./pages/InvestigatePage.jsx";
import ReportPage from "./pages/ReportPage.jsx";
import WatchlistPage from "./pages/WatchlistPage.jsx";
import DeveloperPage from "./pages/DeveloperPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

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

        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="investigate" element={<InvestigatePage />} />
          <Route path="report/:tokenId" element={<ReportPage />} />
          <Route path="watchlist" element={<WatchlistPage />} />
          <Route path="developer" element={<DeveloperPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
