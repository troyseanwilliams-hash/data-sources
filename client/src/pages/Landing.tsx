import { useMemo, useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, LineChart, Target, Zap, Sparkles, Sun, Moon } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { useTheme } from "@/components/ThemeProvider";
import { MarketIndexCards } from "@/components/MarketIndexCards";
import { ssBenefitAtAge, fraEquivalent } from "@/lib/socialSecurity";
import logoIcon from "@assets/glidepathway-logo-icon.png";

const formatCurrency = (val: number) => {
  if (val >= 1000) return `$${(val / 1000).toFixed(0)}k`;
  return `$${Math.round(val)}`;
};

function buildIncomeData(opts: {
  retireAge: number;
  ssClaimAge: number;
  spouseSsClaimAge: number;
  ssFraBase: number;
  spouseSsFraBase: number;
  pensionAge: number;
  pensionAnnual: number;
  portfolioBaseAnnual: number;
}) {
  const {
    retireAge, ssClaimAge, spouseSsClaimAge,
    ssFraBase, spouseSsFraBase,
    pensionAge, pensionAnnual, portfolioBaseAnnual,
  } = opts;

  const ssAnnual = ssBenefitAtAge(ssFraBase, ssClaimAge) * 12;
  const spouseSsAnnual = ssBenefitAtAge(spouseSsFraBase, spouseSsClaimAge) * 12;

  const data = [];
  for (let age = 60; age <= 90; age++) {
    const yrsIn = Math.max(0, age - retireAge);
    const portfolio = age >= retireAge
      ? portfolioBaseAnnual * Math.pow(1.025, yrsIn)
      : 0;
    data.push({
      age,
      Portfolio: Math.round(portfolio),
      "Social Security": age >= ssClaimAge ? Math.round(ssAnnual) : 0,
      "Spouse SS": age >= spouseSsClaimAge ? Math.round(spouseSsAnnual) : 0,
      Pension: age >= pensionAge ? pensionAnnual : 0,
    });
  }
  return data;
}

function RetirementIncomeChart() {
  const [retireAge, setRetireAge] = useState(67);
  const [ssClaimAge, setSsClaimAge] = useState(67);
  const [spouseSsClaimAge, setSpouseSsClaimAge] = useState(67);

  const ssMonthlyAtFRA = 3000;
  const spouseSsMonthlyAtFRA = 2000;

  const data = useMemo(() => buildIncomeData({
    retireAge,
    ssClaimAge,
    spouseSsClaimAge,
    ssFraBase: ssMonthlyAtFRA,
    spouseSsFraBase: spouseSsMonthlyAtFRA,
    pensionAge: 65,
    pensionAnnual: 12000,
    portfolioBaseAnnual: 50000,
  }), [retireAge, ssClaimAge, spouseSsClaimAge]);

  const peakRow = data.reduce((max, r) => {
    const t = r.Portfolio + r["Social Security"] + r["Spouse SS"] + r.Pension;
    return t > max.total ? { age: r.age, total: t } : max;
  }, { age: 0, total: 0 });

  const sliders: { label: string; value: number; setter: (n: number) => void; min: number; max: number; testId: string }[] = [
    { label: "Retirement Age", value: retireAge, setter: setRetireAge, min: 55, max: 75, testId: "slider-retirement-age" },
    { label: "Your SS Claim Age", value: ssClaimAge, setter: setSsClaimAge, min: 62, max: 70, testId: "slider-ss-claim-age" },
    { label: "Spouse SS Claim Age", value: spouseSsClaimAge, setter: setSpouseSsClaimAge, min: 62, max: 70, testId: "slider-spouse-ss-claim-age" },
  ];

  return (
    <div className="relative" data-testid="chart-retirement-income-container">
      <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
      <div className="glass-panel p-6 rounded-3xl relative z-10 border-primary/20">
        <div className="flex justify-between items-center mb-2">
          <span className="font-bold uppercase tracking-widest text-[10px] text-primary">Retirement Income Projection</span>
          <Sparkles size={20} className="text-primary" />
        </div>
        <p className="text-xs text-muted-foreground mb-4">Adjust the sliders to see how income shifts at different ages</p>

        <div className="space-y-3 mb-4">
          {sliders.map(s => (
            <div key={s.label} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-foreground">{s.label}</span>
                <span className="font-mono font-bold text-primary" data-testid={`${s.testId}-value`}>{s.value}</span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={1}
                value={s.value}
                onChange={(e) => s.setter(parseInt(e.target.value, 10))}
                className="w-full h-1.5 bg-muted rounded-full appearance-none cursor-pointer accent-primary"
                data-testid={s.testId}
              />
            </div>
          ))}
        </div>

        <div className="h-[220px] w-full" data-testid="chart-retirement-income">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="colorPortfolio" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id="colorSS" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id="colorSpouseSS" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id="colorPension" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
              <XAxis dataKey="age" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} tickFormatter={formatCurrency} />
              <Tooltip
                contentStyle={{ backgroundColor: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                formatter={(value: number) => `$${Math.round(value).toLocaleString()}`}
                labelFormatter={(age) => `Age ${age}`}
              />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} iconType="circle" />
              <Area type="monotone" dataKey="Portfolio" stackId="1" stroke="hsl(var(--primary))" fill="url(#colorPortfolio)" strokeWidth={2} />
              <Area type="monotone" dataKey="Social Security" stackId="1" stroke="#6366f1" fill="url(#colorSS)" strokeWidth={2} />
              <Area type="monotone" dataKey="Spouse SS" stackId="1" stroke="#10b981" fill="url(#colorSpouseSS)" strokeWidth={2} />
              <Area type="monotone" dataKey="Pension" stackId="1" stroke="#f59e0b" fill="url(#colorPension)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 pt-4 border-t border-border flex justify-around text-center">
          <div>
            <div className="text-xl font-bold font-display text-primary" data-testid="text-target-assets">$1.2M</div>
            <div className="text-[10px] uppercase font-bold text-muted-foreground">Target Assets</div>
          </div>
          <div>
            <div className="text-xl font-bold font-display text-indigo-500" data-testid="text-retire-age">{retireAge}</div>
            <div className="text-[10px] uppercase font-bold text-muted-foreground">Retire Age</div>
          </div>
          <div>
            <div className="text-xl font-bold font-display text-emerald-500" data-testid="text-monthly-income">
              ${Math.round(peakRow.total / 12 / 1000)}k/mo
            </div>
            <div className="text-[10px] uppercase font-bold text-muted-foreground">Peak Income</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { theme, toggleTheme } = useTheme();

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
            href="/register"
            className="px-5 py-2.5 rounded-full text-sm font-semibold bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200"
          >
            Get Started
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-6 relative z-10">
        <MarketIndexCards className="pt-4" />
      </div>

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
          Retirement planning and net worth tracking in one place
        </motion.h1>

        <p className="mt-4 text-xl md:text-2xl font-display font-semibold text-gradient">
          Find Your True Pathway to Success
        </p>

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
            href="/register"
            className="w-full sm:w-auto px-8 py-4 rounded-full text-base font-semibold bg-foreground text-background shadow-xl hover:bg-foreground/90 hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2 group"
          >
            Start Your Journey
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </motion.div>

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
              <p className="text-muted-foreground text-lg">Built around the retirement glidepath: the shift from building wealth to turning it into sustainable income.</p>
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
              
              <div>
                <RetirementIncomeChart />
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Example projection with sample numbers
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer: links to the free calculators and the policy pages (served from public-hub) */}
      <footer className="border-t border-border/40 py-10 relative z-10" data-testid="landing-footer">
        <div className="container mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
          <div className="col-span-2 md:col-span-1">
            <p className="font-display font-bold text-lg"><span className="text-primary">Glide</span><span className="text-orange-500">Pathway</span></p>
            <p className="text-muted-foreground mt-2">Retirement planning and net worth tracking in one place.</p>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-3">Free calculators</p>
            <ul className="space-y-2 text-muted-foreground">
              <li><a href="/calculators/retirement-savings-calculator.html" className="hover:text-foreground">Retirement savings</a></li>
              <li><a href="/calculators/retirement-withdrawal-calculator.html" className="hover:text-foreground">Safe withdrawal</a></li>
              <li><a href="/calculators/compound-interest-calculator.html" className="hover:text-foreground">Compound interest</a></li>
              <li><a href="/calculators/401k-match-calculator.html" className="hover:text-foreground">401(k) match</a></li>
              <li><a href="/calculators/savings-goal-calculator.html" className="hover:text-foreground">Savings goal</a></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-3">Product</p>
            <ul className="space-y-2 text-muted-foreground">
              <li><Link href="/pricing" className="hover:text-foreground">Pricing</Link></li>
              <li><Link href="/register" className="hover:text-foreground">Create account</Link></li>
              <li><Link href="/login" className="hover:text-foreground">Log in</Link></li>
              <li><a href="/about.html" className="hover:text-foreground">About</a></li>
              <li><a href="/contact.html" className="hover:text-foreground">Contact</a></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-3">Legal</p>
            <ul className="space-y-2 text-muted-foreground">
              <li><a href="/privacy.html" className="hover:text-foreground">Privacy</a></li>
              <li><a href="/terms.html" className="hover:text-foreground">Terms</a></li>
              <li><a href="/disclaimer.html" className="hover:text-foreground">Disclaimer</a></li>
            </ul>
          </div>
        </div>
        <p className="container mx-auto px-6 mt-8 text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} GlidePathway. Educational tools only, not financial, tax or legal advice.
        </p>
      </footer>
    </div>
  );
}
