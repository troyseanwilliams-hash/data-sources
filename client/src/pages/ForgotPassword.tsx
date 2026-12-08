import { useState } from "react";
import { Link } from "wouter";
import { Loader2, MailCheck } from "lucide-react";
import { AuthShell } from "@/components/AuthShell";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }
      setSentMessage(data.message || "Check your email for a link to reset your password.");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      {sentMessage ? (
        <div className="text-center" data-testid="forgot-password-sent">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <MailCheck size={28} />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Check your email</h1>
          <p className="text-muted-foreground mb-6">{sentMessage} The link expires in 1 hour. Check your spam folder if you don't see it.</p>
          <Link href="/login" className="text-primary font-medium hover:underline">Back to sign in</Link>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-display font-bold text-foreground mb-2">Forgot your password?</h1>
          <p className="text-muted-foreground mb-8">Enter the email you signed up with and we'll send you a link to choose a new one.</p>

          {error && (
            <div className="mb-6 p-3 rounded-lg bg-destructive/10 text-destructive text-sm font-medium" data-testid="text-forgot-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                autoCapitalize="off"
                spellCheck={false}
                className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                placeholder="you@example.com"
                data-testid="input-forgot-email"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl font-semibold bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2"
              data-testid="button-forgot-submit"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : null}
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Remembered it?{" "}
            <Link href="/login" className="text-primary font-medium hover:underline">Sign in</Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
