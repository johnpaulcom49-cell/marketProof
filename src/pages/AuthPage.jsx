import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, LoaderCircle, ShieldCheck } from "lucide-react";
import { Logo } from "../components/ui.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const inputClass =
  "w-full rounded-md border border-line bg-ink-900 px-3 py-2.5 text-sm text-paper placeholder:text-faint transition focus:border-mint-400/60 focus:outline-none focus:ring-1 focus:ring-mint-400/20";

export default function AuthPage() {
  const { authError, configured, configurationError, signIn, signUp, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState("sign_in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!user) return;
    const from = location.state?.from?.pathname || "/app";
    navigate(from, { replace: true });
  }, [user, location.state, navigate]);

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      if (mode === "sign_in") {
        await signIn(email.trim(), password);
      } else {
        const result = await signUp(email.trim(), password);
        if (!result.session) {
          setNotice("Check your email to confirm your account, then return here to sign in.");
        }
      }
    } catch (requestError) {
      setError(requestError.message || "Authentication failed. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-950 px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="inline-flex items-center gap-2 text-muted transition hover:text-paper">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to MarketProof
        </Link>
        <section className="mt-6 rounded-lg border border-line-soft bg-ink-900 p-6 shadow-xl sm:p-8">
          <Logo />
          <h1 className="mt-8 text-xl font-semibold text-paper">
            {mode === "sign_in" ? "Sign in to your workspace" : "Create your workspace"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Your investigations, watchlist and alert settings are private to your account.
          </p>

          {!configured ? (
            <div className="mt-6 rounded-md border border-amber-warn/30 bg-amber-warn/[0.06] p-4 text-sm text-amber-warn" role="alert">
              <p>{configurationError || "Supabase Auth must be configured before production sign-in is available."}</p>
              <p className="mt-2 text-xs leading-relaxed">
                Add the public Supabase URL and anon key to the frontend build environment. The
                service-role key must remain server-side.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-paper">
                  Email
                </label>
                <input
                  id="auth-email"
                  className={inputClass}
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-paper">
                  Password
                </label>
                <input
                  id="auth-password"
                  className={inputClass}
                  type="password"
                  autoComplete={mode === "sign_in" ? "current-password" : "new-password"}
                  minLength={6}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 6 characters"
                />
              </div>
              {(error || authError) && (
                <p className="flex items-start gap-2 rounded-md border border-red-fail/30 bg-red-fail/[0.06] px-3 py-2.5 text-xs text-red-fail" role="alert">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  {error || authError}
                </p>
              )}
              {notice && (
                <p className="rounded-md border border-mint-400/25 bg-mint-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-mint-300" role="status">
                  {notice}
                </p>
              )}
              <button
                type="submit"
                disabled={pending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-mint-400 px-4 py-2.5 text-sm font-semibold text-ink-950 transition hover:bg-mint-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {pending ? "Please wait…" : mode === "sign_in" ? "Sign in" : "Create account"}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setMode(mode === "sign_in" ? "sign_up" : "sign_in");
                  setError("");
                  setNotice("");
                }}
                className="w-full py-2 text-xs font-medium text-muted transition hover:text-paper disabled:opacity-50"
              >
                {mode === "sign_in" ? "New to MarketProof? Create an account" : "Already have an account? Sign in"}
              </button>
            </form>
          )}
          <div className="mt-6 flex items-start gap-2 border-t border-line-soft pt-4 text-[10px] leading-relaxed text-faint">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-400" aria-hidden />
            API requests use your Supabase session. Private server credentials are never sent to
            this browser.
          </div>
        </section>
      </div>
    </main>
  );
}
