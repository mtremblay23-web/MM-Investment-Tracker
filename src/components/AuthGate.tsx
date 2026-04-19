import { useState, type FormEvent } from "react";
import { supabase, hasSupabase } from "../lib/supabase";
import type { AuthState } from "../hooks/useAuth";

type Props = {
  auth: AuthState;
  children: React.ReactNode;
};

export function AuthGate({ auth, children }: Props) {
  if (!hasSupabase) return <>{children}</>;
  if (auth.loading) return <LoadingScreen />;
  if (auth.recoveryMode) return <NewPasswordScreen />;
  if (auth.user) return <>{children}</>;
  return <LoginScreen />;
}

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-slate-500 animate-pulse">Loading…</p>
    </div>
  );
}

function LoginScreen() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setInfo(null);
    setBusy(true);

    if (mode === "reset") {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (err) setError(err.message);
      else setInfo("Password reset email sent! Check your inbox.");
    } else if (mode === "signup") {
      const { error: err } = await supabase.auth.signUp({
        email,
        password,
      });
      if (err) setError(err.message);
      else
        setInfo(
          "Account created! Check your email for a confirmation link, then log in."
        );
    } else {
      const { error: err } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (err) setError(err.message);
    }
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-ink-900/80 p-6 shadow-xl">
        <p className="text-xs font-medium uppercase tracking-widest text-moss-500">
          Money Mark · v4.0
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">
          {mode === "login"
            ? "Sign in"
            : mode === "signup"
              ? "Create account"
              : "Reset password"}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {mode === "login"
            ? "Your portfolio data syncs across all devices."
            : mode === "signup"
              ? "Set up a free account to sync data to your phone."
              : "Enter your email and we'll send a reset link."}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block">
            <span className="text-xs text-slate-500">Email</span>
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-600 bg-ink-950 px-3 py-2.5 text-white placeholder:text-slate-600 outline-none focus:border-moss-500"
              placeholder="you@example.com"
            />
          </label>

          {mode !== "reset" && (
            <label className="block">
              <span className="text-xs text-slate-500">Password</span>
              <input
                type="password"
                name="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-600 bg-ink-950 px-3 py-2.5 text-white placeholder:text-slate-600 outline-none focus:border-moss-500"
                placeholder="••••••••"
              />
            </label>
          )}

          {error && (
            <p className="rounded-lg bg-red-900/30 px-3 py-2 text-xs text-red-400">
              {error}
            </p>
          )}
          {info && (
            <p className="rounded-lg bg-emerald-900/30 px-3 py-2 text-xs text-emerald-400">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-moss-600 py-2.5 text-sm font-semibold text-white hover:bg-moss-500 disabled:opacity-50"
          >
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Sign in"
                : mode === "signup"
                  ? "Create account"
                  : "Send reset link"}
          </button>
        </form>

        <div className="mt-4 space-y-1.5 text-center text-xs text-slate-500">
          {mode === "login" && (
            <>
              <p>
                No account?{" "}
                <button
                  type="button"
                  onClick={() => { setMode("signup"); setError(null); setInfo(null); }}
                  className="text-moss-400 hover:underline"
                >
                  Create one
                </button>
              </p>
              <p>
                <button
                  type="button"
                  onClick={() => { setMode("reset"); setError(null); setInfo(null); }}
                  className="text-slate-400 hover:text-white hover:underline"
                >
                  Forgot password?
                </button>
              </p>
            </>
          )}
          {(mode === "signup" || mode === "reset") && (
            <p>
              <button
                type="button"
                onClick={() => { setMode("login"); setError(null); setInfo(null); }}
                className="text-moss-400 hover:underline"
              >
                Back to sign in
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function NewPasswordScreen() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setError(err.message);
    } else {
      setInfo("Password updated! Reloading…");
      setTimeout(() => window.location.reload(), 1500);
    }
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-ink-900/80 p-6 shadow-xl">
        <p className="text-xs font-medium uppercase tracking-widest text-moss-500">
          Money Mark · v4.0
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">
          Set new password
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Enter your new password below.
        </p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block">
            <span className="text-xs text-slate-500">New password</span>
            <input
              type="password"
              name="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-600 bg-ink-950 px-3 py-2.5 text-white placeholder:text-slate-600 outline-none focus:border-moss-500"
              placeholder="••••••••"
            />
          </label>
          {error && (
            <p className="rounded-lg bg-red-900/30 px-3 py-2 text-xs text-red-400">
              {error}
            </p>
          )}
          {info && (
            <p className="rounded-lg bg-emerald-900/30 px-3 py-2 text-xs text-emerald-400">
              {info}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-moss-600 py-2.5 text-sm font-semibold text-white hover:bg-moss-500 disabled:opacity-50"
          >
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}
