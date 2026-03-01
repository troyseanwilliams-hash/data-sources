import { Link } from "wouter";
import { Check, Crown, Sparkles, ArrowLeft, Zap, Shield } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/ThemeProvider";
import { Sun, Moon } from "lucide-react";

const freeTierFeatures = [
  "Portfolio tracking (1 portfolio, up to 10 holdings)",
  "Net worth dashboard",
  "Basic retirement glidepath projection",
  "Asset, debt & subscription tracking",
  "Cash flow overview",
  "Retirement readiness score",
];

const plusTierFeatures = [
  "Everything in Free",
  "Unlimited portfolios & holdings",
  "AI Portfolio Analysis (risk score, grade, benchmarks)",
  "AI-powered goal guidance (personalized observations)",
  "Advanced planning (inflation, healthcare, taxes, LTC, legacy)",
  "Monthly email summary",
];

const proTierFeatures = [
  "Everything in Plus",
  "\"What-if\" scenario modeling (age, returns, contributions)",
  "Monte Carlo simulation (1000+ market scenarios)",
  "Tax-optimized withdrawal strategy planner",
  "Spousal coordination planning",
  "AI chat with full financial context",
  "PDF report export",
  "Priority support",
];

export default function Pricing() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background">
      <header className="h-16 border-b border-border/50 bg-background/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-50">
        <Link href="/" className="flex items-center gap-2" data-testid="link-home-brand">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-indigo-500 flex items-center justify-center text-white font-bold font-display shadow-lg shadow-primary/20">
            G
          </div>
          <span className="font-display font-bold text-lg tracking-tight text-foreground">GlidePathway</span>
        </Link>
        <div className="flex items-center gap-3">
          <button
            onClick={toggleTheme}
            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-theme-toggle-pricing"
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          {isAuthenticated ? (
            <Link href="/">
              <Button variant="outline" data-testid="link-back-dashboard">
                <ArrowLeft size={16} className="mr-2" />
                Dashboard
              </Button>
            </Link>
          ) : (
            <a href="/api/login">
              <Button data-testid="button-login-pricing">Sign In</Button>
            </a>
          )}
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <Badge variant="secondary" className="mb-4" data-testid="badge-pricing-header">
            <Sparkles size={12} className="mr-1" />
            Pricing
          </Badge>
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground mb-3" data-testid="text-pricing-title">
            Choose your pathway
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto" data-testid="text-pricing-subtitle">
            Start free, then unlock AI insights with Plus or full planning power with Pro.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
          <Card className="p-6 flex flex-col" data-testid="card-tier-free">
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <h2 className="font-display text-xl font-bold text-foreground" data-testid="text-tier-name-free">Free</h2>
              <Badge variant="outline" data-testid="badge-current-plan">Current Plan</Badge>
            </div>
            <div className="mb-6">
              <span className="font-display text-4xl font-bold text-foreground" data-testid="text-price-free">$0</span>
              <span className="text-muted-foreground text-sm ml-1">/month</span>
            </div>
            <p className="text-muted-foreground text-sm mb-6">
              Everything you need to track your finances and start planning for retirement.
            </p>
            <ul className="space-y-3 mb-8 flex-1" data-testid="list-features-free">
              {freeTierFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                  <Check size={16} className="text-primary mt-0.5 shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button variant="outline" className="w-full" disabled data-testid="button-select-free">
              Your Current Plan
            </Button>
          </Card>

          <Card className="p-6 flex flex-col relative border-primary/50 shadow-lg shadow-primary/5" data-testid="card-tier-plus">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <Badge className="bg-primary text-primary-foreground border-0" data-testid="badge-best-value">
                <Zap size={12} className="mr-1" />
                Best Value
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <h2 className="font-display text-xl font-bold text-foreground" data-testid="text-tier-name-plus">Plus</h2>
              <Badge variant="secondary" data-testid="badge-plus-coming-soon">
                Coming Soon
              </Badge>
            </div>
            <div className="mb-6">
              <span className="font-display text-4xl font-bold text-foreground" data-testid="text-price-plus">$9</span>
              <span className="text-muted-foreground text-sm ml-1">/month</span>
            </div>
            <p className="text-muted-foreground text-sm mb-6">
              AI-powered analysis and advanced planning tools for smarter retirement decisions.
            </p>
            <ul className="space-y-3 mb-8 flex-1" data-testid="list-features-plus">
              {plusTierFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                  <Check size={16} className="text-primary mt-0.5 shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button className="w-full" disabled data-testid="button-upgrade-plus">
              Coming Soon
            </Button>
          </Card>

          <Card className="p-6 flex flex-col relative border-indigo-500/30" data-testid="card-tier-pro">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <Badge className="bg-gradient-to-r from-primary to-indigo-500 text-white border-0" data-testid="badge-most-powerful">
                <Crown size={12} className="mr-1" />
                Most Powerful
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <h2 className="font-display text-xl font-bold text-foreground" data-testid="text-tier-name-pro">Pro</h2>
              <Badge variant="secondary" data-testid="badge-pro-coming-soon">
                Coming Soon
              </Badge>
            </div>
            <div className="mb-6">
              <span className="font-display text-4xl font-bold text-foreground" data-testid="text-price-pro">$29</span>
              <span className="text-muted-foreground text-sm ml-1">/month</span>
            </div>
            <p className="text-muted-foreground text-sm mb-6">
              Full-spectrum retirement planning with scenario modeling and Monte Carlo simulations.
            </p>
            <ul className="space-y-3 mb-8 flex-1" data-testid="list-features-pro">
              {proTierFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                  <Check size={16} className="text-primary mt-0.5 shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button className="w-full bg-gradient-to-r from-primary to-indigo-500 border-primary" disabled data-testid="button-upgrade-pro">
              Coming Soon
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
