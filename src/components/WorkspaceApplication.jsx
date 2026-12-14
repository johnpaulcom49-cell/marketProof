import App from "../App.jsx";
import { AppProvider } from "../context/AppContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function WorkspaceApplication() {
  const { authRequired, ready, user } = useAuth();
  if (authRequired && !ready) return <App />;
  return (
    <AppProvider key={user?.id || "local"} userId={user?.id || null}>
      <App />
    </AppProvider>
  );
}
