import { ReactNode, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Wallet,
  CreditCard,
  Lightbulb,
  Target,
  Briefcase,
  BadgeDollarSign,
  LogOut,
  MoreHorizontal,
  X,
  Settings2,
  Radar,
} from "lucide-react";
import logoIcon from "@assets/glidepathway-logo-icon.png";
import {
  UserCircle,
  Bell,
  Search,
  Sun,
  Moon
} from "lucide-react";
import { TierBadge } from "@/components/ui/TierGate";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/ThemeProvider";
import { useRecommendations } from "@/hooks/use-finance";
import { useTier } from "@/hooks/use-tier";
import { NotificationBell } from "@/components/NotificationBell";

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const { tier, tierLabel, isPlusOrHigher } = useTier();
  const isAdmin = !!(user as any)?.isAdmin;

  // Load recommendations to show urgent count badge
  const { data: recsData } = useRecommendations();
  const urgentCount = recsData?.recommendations
    ? recsData.recommendations.filter((r: any) => r.priority === "critical" || r.priority === "high").length
    : 0;

  const openBillingPortal = async () => {
    if (portalLoading) return;
    setPortalLoading(true);
    try {
      const resp = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await resp.json();
      if (data.url) window.location.href = data.url;
    } catch {
      // silently fail — user can go to /pricing instead
    } finally {
      setPortalLoading(false);
    }
  };

  useEffect(() => {
    setMoreOpen(false);
  }, [location]);

  const navItems = [
    { name: "Overview", href: "/", icon: LayoutDashboard },
    { name: "Portfolio", href: "/portfolio", icon: Briefcase },
    { name: "Goals", href: "/goals", icon: Target },
    { name: "Retirement", href: "/insights", icon: Lightbulb, badge: urgentCount > 0 ? urgentCount : undefined },
    { name: "Assets", href: "/assets", icon: Wallet },
    { name: "Debts", href: "/debts", icon: CreditCard },
    { name: "Profile", href: "/profile", icon: UserCircle },
    { name: "Pricing", href: "/pricing", icon: BadgeDollarSign },
    ...(isAdmin ? [{ name: "Signals", href: "/signals", icon: Radar }] : []),
  ];

  const mobileMainItems = navItems.slice(0, 4);
  const mobileMoreItems = navItems.slice(4);

  const isMoreActive = mobileMoreItems.some(item => location === item.href);

  return (
    <div className="min-h-screen bg-background flex flex-col h-screen overflow-hidden">
      {/* Top Navigation */}
      <header className="h-16 border-b border-border/50 bg-background/80 backdrop-blur-md flex items-center px-6 shrink-0 z-50">
        <Link href="/" className="flex items-center gap-2.5 mr-auto">
          <img src={logoIcon} alt="" className="h-9 w-9 object-contain" />
          <span className="font-display font-bold text-xl tracking-tight"><span className="text-primary">Glide</span><span className="text-orange-500">Pathway</span></span>
        </Link>

        <div className="hidden md:flex items-center bg-muted/50 rounded-full px-4 py-1.5 border border-border/50 w-64 mr-4">
          <Search size={14} className="text-muted-foreground mr-2" />
          <input 
            type="text" 
            placeholder="Search pathways..." 
            className="bg-transparent border-none focus:outline-none text-xs w-full"
          />
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={toggleTheme}
            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            data-testid="button-theme-toggle"
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          {isAdmin ? (
            <NotificationBell />
          ) : (
            <button className="hidden sm:flex p-2 text-muted-foreground hover:text-foreground transition-colors relative">
              <Bell size={20} />
              {urgentCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-background" />
              )}
            </button>
          )}
          
          <div className="h-8 w-[1px] bg-border mx-2 hidden sm:block" />
          
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/profile" className="hidden sm:block text-right hover:opacity-80 transition-opacity">
              <p className="text-xs font-semibold text-foreground leading-none">
                {user?.firstName ? `${user.firstName} ${user.lastName || ""}` : "User"}
              </p>
              <p className={`text-[10px] mt-1 leading-none font-medium ${
                tier === "pro" ? "text-orange-500" : tier === "plus" ? "text-primary" : "text-muted-foreground"
              }`}>{tierLabel} Plan</p>
            </Link>
            <Link href="/profile" className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20 hover:bg-primary/20 transition-colors">
              <UserCircle size={20} />
            </Link>
            <button 
              onClick={() => logout()}
              className="px-2 sm:px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors flex items-center gap-1.5"
              data-testid="button-sign-out"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar (Desktop) */}
        <aside className="hidden md:flex w-64 flex-col border-r border-border/50 bg-background shrink-0">
          <nav className="flex-1 px-4 py-6 space-y-1">
            {navItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 font-medium text-sm ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }`}
                >
                  <item.icon size={18} className={isActive ? "text-primary" : "opacity-70"} />
                  <span className="flex-1">{item.name}</span>
                  {"badge" in item && item.badge !== undefined && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-bold px-1">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Manage Subscription — only visible for paying subscribers */}
          {isPlusOrHigher && (
            <div className="px-4 pb-6">
              <button
                onClick={openBillingPortal}
                disabled={portalLoading}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-all disabled:opacity-50"
              >
                <Settings2 size={18} className="opacity-70" />
                <span className="flex-1 text-left">{portalLoading ? "Loading…" : "Manage Subscription"}</span>
              </button>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-muted/10">
          <div className="p-4 md:p-8 max-w-7xl mx-auto pb-24 md:pb-8">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile More Menu Overlay */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-[60]" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div 
            className="absolute bottom-[72px] left-4 right-4 bg-background rounded-2xl border border-border/50 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/30">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">More</span>
              <button 
                onClick={() => setMoreOpen(false)} 
                className="p-1 rounded-lg hover:bg-muted/50 text-muted-foreground"
                data-testid="button-close-more-menu"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-2">
              {mobileMoreItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm font-medium ${
                      isActive 
                        ? "bg-primary/10 text-primary" 
                        : "text-foreground hover:bg-muted/50"
                    }`}
                    data-testid={`link-more-${item.name.toLowerCase()}`}
                  >
                    <item.icon size={18} className={isActive ? "text-primary" : "opacity-70"} />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 glass-panel border-t border-border/50 rounded-none z-50 px-2 py-2 flex items-center justify-around pb-safe">
        {mobileMainItems.map((item) => {
          const isActive = location === item.href;
          return (
            <Link 
              key={item.name} 
              href={item.href}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <div className={`p-1.5 rounded-lg relative ${isActive ? "bg-primary/10" : ""}`}>
                <item.icon size={20} />
                {"badge" in item && item.badge !== undefined && (
                  <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center px-0.5">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium mt-1">{item.name}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setMoreOpen(!moreOpen)}
          className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all ${
            isMoreActive || moreOpen ? "text-primary" : "text-muted-foreground"
          }`}
          data-testid="button-more-menu"
        >
          <div className={`p-1.5 rounded-lg ${isMoreActive || moreOpen ? "bg-primary/10" : ""}`}>
            <MoreHorizontal size={20} />
          </div>
          <span className="text-[10px] font-medium mt-1">More</span>
        </button>
      </nav>
    </div>
  );
}
