import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, LineChart, Target, Zap, Sparkles, Sun, Moon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import logoIcon from "@assets/glidepathway-logo-icon.png";

interface MarketIndex {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

export default function Landing() {
  const { theme, toggleTheme } = useTheme();
  const { data: indexes = [] } = useQuery<MarketIndex[]>({
    queryKey: ["/api/market-indexes"],
    refetchInterval: 5 * 60 * 1000,
  });

  return (
    <div className="min-h-screen bg-background bg-grid-pattern flex flex-col relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/20 blur-[120px] rounded-full pointer-events-none" />

      <header className="container mx-auto px-6 py-6 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <img src={logoIcon} alt="" className="h-10 w-10 object-contain" />
          <span className="font-display font-bold text-2xl tracking-tight"><span className="text-primary">Glide</span><span className="text-orange-500">Pathway</span></span>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={toggleTheme}
            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            data-testid="button-landing-theme-toggle"
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <Link href="/login" className="hidden md:block text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
            Log In
          </Link>
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-full text-sm font-semibold bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200"
          >
            Get Started
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center container mx-auto px-6 py-12 text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8 border border-primary/20"
        >
          <Zap size={16} />
          <span>AI-Powered Financial Insights</span>
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="text-5xl md:text-7xl font-display font-extrabold text-foreground tracking-tight max-w-4xl leading-[1.1]"
        >
          Find Your True <br/>
          <span className="text-gradient">Pathway to Success</span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
        >
          Track all your assets, subscriptions, and debts in one beautiful dashboard. Let our AI analyze your data to build a custom roadmap for your financial future.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-10 flex flex-col sm:flex-row items-center gap-4"
        >
          <Link
            href="/login"
            className="w-full sm:w-auto px-8 py-4 rounded-full text-base font-semibold bg-foreground text-background shadow-xl hover:bg-foreground/90 hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2 group"
          >
            Start Your Journey
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </motion.div>

        {indexes.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-14 w-full max-w-5xl"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Live Market Data</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3" data-testid="market-indexes-grid">
              {indexes.map((idx) => (
                <div
                  key={idx.symbol}
                  className="glass-panel rounded-xl p-4 text-left card-hover"
                  data-testid={`index-card-${idx.symbol}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{idx.name}</span>
                    {idx.change > 0 ? (
                      <TrendingUp size={14} className="text-emerald-500" />
                    ) : idx.change < 0 ? (
                      <TrendingDown size={14} className="text-red-500" />
                    ) : (
                      <Minus size={14} className="text-muted-foreground" />
                    )}
                  </div>
                  <p className="text-lg font-bold font-display text-foreground">${idx.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs font-semibold ${idx.change >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                      {idx.change >= 0 ? '+' : ''}{idx.change.toFixed(2)}
                    </span>
                    <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${idx.changePercent >= 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                      {idx.changePercent >= 0 ? '+' : ''}{idx.changePercent.toFixed(2)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.5 }}
          className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl"
        >
          {[
            { icon: LineChart, title: "Complete Visibility", desc: "See your entire net worth, debts, and cash flow in one unified view." },
            { icon: Target, title: "AI Guided Goals", desc: "Get actionable, personalized steps to pay off debt and build wealth." },
            { icon: ShieldCheck, title: "Bank-Level Security", desc: "Your data is encrypted and secure. We never sell your personal information." }
          ].map((feature, i) => (
            <div key={i} className="glass-panel p-6 rounded-2xl text-left card-hover">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4">
                <feature.icon size={24} />
              </div>
              <h3 className="text-xl font-bold font-display text-foreground mb-2">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.desc}</p>
            </div>
          ))}
        </motion.div>
      </main>

      {/* Retirement Strategy Section */}
      <section className="py-24 bg-muted/30 relative">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-display font-bold mb-4">Precision Retirement Strategy</h2>
              <p className="text-muted-foreground text-lg">Built on the Trickle.so glidepath concept, we focus on the transition from wealth accumulation to sustainable income.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center text-left">
              <div className="space-y-6">
                <div className="glass-panel p-6 rounded-2xl border-l-4 border-l-primary">
                  <h3 className="font-bold text-xl mb-2">Social Security Optimization</h3>
                  <p className="text-muted-foreground text-sm">We model both your and your spouse's Social Security timelines to find the optimal bridge strategy.</p>
                </div>
                <div className="glass-panel p-6 rounded-2xl border-l-4 border-l-indigo-500">
                  <h3 className="font-bold text-xl mb-2">The 4% Rule & Beyond</h3>
                  <p className="text-muted-foreground text-sm">Our AI analyzes your total asset base to determine a sustainable withdrawal rate tailored to your risk tolerance.</p>
                </div>
                <div className="glass-panel p-6 rounded-2xl border-l-4 border-l-emerald-500">
                  <h3 className="font-bold text-xl mb-2">Home Equity Integration</h3>
                  <p className="text-muted-foreground text-sm">We factor in your primary residence value as a core pillar of your retirement legacy and security.</p>
                </div>
              </div>
              
              <div className="relative">
                <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
                <div className="glass-panel p-8 rounded-3xl relative z-10 border-primary/20">
                  <div className="flex justify-between items-center mb-8">
                    <span className="font-bold uppercase tracking-widest text-[10px] text-primary">Strategy Projection</span>
                    <Sparkles size={20} className="text-primary" />
                  </div>
                  <div className="space-y-4">
                    <div className="h-4 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary w-[70%]" />
                    </div>
                    <div className="h-4 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 w-[45%]" />
                    </div>
                    <div className="h-4 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 w-[90%]" />
                    </div>
                  </div>
                  <div className="mt-8 pt-6 border-t border-border flex justify-around text-center">
                    <div>
                      <div className="text-2xl font-bold font-display text-primary">$1.2M</div>
                      <div className="text-[10px] uppercase font-bold text-muted-foreground">Target Assets</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold font-display text-indigo-500">65</div>
                      <div className="text-[10px] uppercase font-bold text-muted-foreground">Retire Age</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
