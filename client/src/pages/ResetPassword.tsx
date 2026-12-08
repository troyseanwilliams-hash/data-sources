import { useState } from "react";
import { Link } from "wouter";
import { Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/AuthShell";

export default function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }
      setDone(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full px-4 py-3 rounded-xl bg-muted/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all";

  if (!token) {
    return (
      <AuthShell>
        <h1 className="text-2xl font-display font-bold text-foreground mb-2">Reset link missing</h1>
        <p className="text-muted-foreground mb-6">Open the link from your reset email, or request a new one.</p>
        <Link href="/forgot-password" className="text-primary font-medium hover:underline">Request a new link</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      {done ? (
        <div className="text-center" data-testid="reset-password-done">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-4">
            <CheckCircle2 size={28} />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Password updated</h1>
          <p className="text-muted-foreground mb-6">You can now sign in with your new password.</p>
          <Link href="/login" className="inline-block py-3 px-6 rounded-xl font-semibold bg-primary text-primary-foreground">Sign in</Link>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-display font-bold text-foreground mb-2">Choose a new password</h1>
          <p className="text-muted-foreground mb-8">Use at least 8 characters.</p>

          {error && (
            <div className="mb-6 p-3 rounded-lg bg-destructive/10 text-destructive text-sm font-medium" data-testid="text-reset-error">
              {error}{" "}
              {/expired|invalid|already used/i.test(error) && (
                <Link href="/forgot-password" className="underline">Request a new link</Link>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-foreground mb-1.5">New password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className={`${inputClass} pr-12`}
                  placeholder="Min. 8 characters"
                  data-testid="input-reset-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="confirm" className="block text-sm font-medium text-foreground mb-1.5">Confirm new password</label>
              <input
                id="confirm"
                type={showPassword ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                autoComplete="new-password"
                className={inputClass}
                placeholder="Re-enter your new password"
                data-testid="input-reset-confirm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl font-semibold bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2"
              data-testid="button-reset-submit"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : null}
              {loading ? "Saving..." : "Save new password"}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
