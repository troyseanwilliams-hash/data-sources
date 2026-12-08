import type { ReactNode } from "react";
import { Link } from "wouter";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import logoIcon from "@assets/glidepathway-logo-icon.png";

/** Shared page frame for the signed-out account pages (forgot / reset password). Matches Login. */
export function AuthShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="min-h-screen bg-background bg-grid-pattern flex flex-col relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/20 blur-[120px] rounded-full pointer-events-none" />

      <header className="container mx-auto px-6 py-6 flex items-center justify-between relative z-10">
        <Link href="/" className="flex items-center gap-2">
          <img src={logoIcon} alt="" className="h-10 w-10 object-contain" />
          <span className="font-display font-bold text-2xl tracking-tight">
            <span className="text-primary">Glide</span><span className="text-orange-500">Pathway</span>
          </span>
        </Link>
        <button
          onClick={toggleTheme}
          className="p-2 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 relative z-10">
        <div className="w-full max-w-md">
          <div className="glass-panel p-8 rounded-2xl border border-border/50">{children}</div>
        </div>
      </main>
    </div>
  );
}
