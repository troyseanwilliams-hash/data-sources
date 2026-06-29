import { useState, useEffect } from "react";
import { useIntake, useSubmitIntake } from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { User, Calendar, DollarSign, Home, Shield, Save, Loader2, TrendingUp, PiggyBank, HelpCircle, Activity, Heart, Receipt, Landmark, CreditCard, ExternalLink, CheckCircle2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ssBenefitAtAge, fraEquivalent, ssFactorAtAge, SS_FRA } from "@/lib/socialSecurity";
import { useTier } from "@/hooks/use-tier";
import { useQuery } from "@tanstack/react-query";

function SsComparison({ claimAge, amount, testIdPrefix }: { claimAge: string; amount: string; testIdPrefix: string }) {
  const ageNum = parseFloat(claimAge);
  const amtNum = parseFloat(amount);
  if (!ageNum || !amtNum || ageNum < 62 || ageNum > 70 || amtNum <= 0) {
    return (
      <div className="rounded-lg bg-muted/40 border border-dashed p-3 text-[11px] text-muted-foreground" data-testid={`${testIdPrefix}-empty`}>
        Enter a claim age (62-70) and monthly benefit to see how it compares at 62, FRA (67), and 70.
      </div>
    );
  }
  const fraBase = fraEquivalent(amtNum, ageNum);
  const ages: { age: number; label: string; color: string }[] = [
    { age: 62, label: "Age 62 (Early)", color: "text-amber-600 dark:text-amber-400" },
    { age: SS_FRA, label: `Age ${SS_FRA} (FRA)`, color: "text-indigo-600 dark:text-indigo-400" },
    { age: 70, label: "Age 70 (Max)", color: "text-emerald-600 dark:text-emerald-400" },
  ];
  return (
    <div className="rounded-lg bg-muted/40 border p-3 space-y-2" data-testid={`${testIdPrefix}`}>
      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-muted-foreground">
        <span>Equivalent monthly benefit</span>
        <span data-testid={`${testIdPrefix}-fra`}>FRA basis: ${Math.round(fraBase).toLocaleString()}/mo</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {ages.map(({ age, label, color }) => {
          const monthly = Math.round(ssBenefitAtAge(fraBase, age));
          const annual = monthly * 12;
          const isCurrent = Math.round(ageNum) === age;
          return (
            <div
              key={age}
              className={`rounded-md p-2 text-center ${isCurrent ? "bg-primary/10 border border-primary/30" : "bg-background/60"}`}
              data-testid={`${testIdPrefix}-age-${age}`}
            >
              <div className={`text-[9px] font-bold uppercase ${color}`}>{label}</div>
              <div className="text-sm font-bold" data-testid={`${testIdPrefix}-monthly-${age}`}>${monthly.toLocaleString()}</div>
              <div className="text-[9px] text-muted-foreground">${annual.toLocaleString()}/yr</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Profile() {
  const { data: intake, isLoading } = useIntake();
  const submitMutation = useSubmitIntake();
  const { toast } = useToast();
  const { tier, tierLabel, isPlusOrHigher, isOnTrial, trialDaysLeft } = useTier();

  // Fetch current Stripe subscription details
  const { data: subData } = useQuery<{ subscription: any }>({
    queryKey: ["/api/stripe/subscription"],
    queryFn: () => fetch("/api/stripe/subscription", { credentials: "include" }).then(r => r.json()),
    enabled: isPlusOrHigher,
    staleTime: 60 * 1000,
  });
  const subscription = subData?.subscription;

  const [portalLoading, setPortalLoading] = useState(false);
  const openBillingPortal = async () => {
    if (portalLoading) return;
    setPortalLoading(true);
    try {
      const resp = await fetch("/api/stripe/portal", { method: "POST", credentials: "include" });
      const data = await resp.json();
      if (data.url) window.location.href = data.url;
    } finally { setPortalLoading(false); }
  };
  
  const [formData, setFormData] = useState({
    age: "",
    spouseAge: "",
    targetRetirementAge: "",
    spouseTargetRetirementAge: "",
    currentIncome: "",
    currentIncomeFrequency: "monthly",
    spouseCurrentIncome: "",
    spouseCurrentIncomeFrequency: "monthly",
    monthlyIncome: "",
    spouseMonthlyIncome: "",
    monthlyExpenses: "",
    monthlyRetirementExpenses: "",
    monthlySavingsRate: "",
    monthlyRetirementContribution: "",
    currentRetirementSavings: "",
    expectedAnnualReturn: "",
    withdrawalRate: "",
    retirementLifestyle: "comfortable",
    yearsUntilSocialSecurity: "",
    spouseYearsUntilSocialSecurity: "",
    socialSecurityStartAge: "",
    spouseSocialSecurityStartAge: "",
    socialSecurityAmount: "",
    spouseSocialSecurityAmount: "",
    primaryHomeValue: "",
    primaryGoal: "",
    riskTolerance: "",
    inflationRate: "3",
    estimatedHealthcareCost: "0",
    medicareEligibilityAge: "65",
    effectiveTaxRate: "15",
    hasRothAccounts: false,
    longTermCareCost: "0",
    longTermCareStartAge: "80",
    legacyGoalAmount: "0"
  });

  useEffect(() => {
    if (intake) {
      setFormData({
        age: intake.age.toString(),
        spouseAge: intake.spouseAge?.toString() || "",
        targetRetirementAge: intake.targetRetirementAge.toString(),
        spouseTargetRetirementAge: intake.spouseTargetRetirementAge?.toString() || "",
        currentIncome: intake.currentIncome?.toString() || "0",
        currentIncomeFrequency: intake.currentIncomeFrequency || "monthly",
        spouseCurrentIncome: intake.spouseCurrentIncome?.toString() || "0",
        spouseCurrentIncomeFrequency: intake.spouseCurrentIncomeFrequency || "monthly",
        monthlyIncome: intake.monthlyIncome.toString(),
        spouseMonthlyIncome: intake.spouseMonthlyIncome?.toString() || "0",
        monthlyExpenses: intake.monthlyExpenses?.toString() || "0",
        monthlyRetirementExpenses: intake.monthlyRetirementExpenses?.toString() || "",
        monthlySavingsRate: intake.monthlySavingsRate?.toString() || "0",
        monthlyRetirementContribution: intake.monthlyRetirementContribution?.toString() || "0",
        currentRetirementSavings: intake.currentRetirementSavings?.toString() || "0",
        expectedAnnualReturn: intake.expectedAnnualReturn?.toString() || "7",
        withdrawalRate: intake.withdrawalRate?.toString() || "4",
        retirementLifestyle: intake.retirementLifestyle,
        yearsUntilSocialSecurity: intake.yearsUntilSocialSecurity?.toString() || "",
        spouseYearsUntilSocialSecurity: intake.spouseYearsUntilSocialSecurity?.toString() || "",
        socialSecurityStartAge: intake.socialSecurityStartAge?.toString() || "",
        spouseSocialSecurityStartAge: intake.spouseSocialSecurityStartAge?.toString() || "",
        socialSecurityAmount: intake.socialSecurityAmount?.toString() || "0",
        spouseSocialSecurityAmount: intake.spouseSocialSecurityAmount?.toString() || "0",
        primaryHomeValue: intake.primaryHomeValue?.toString() || "0",
        primaryGoal: intake.primaryGoal,
        riskTolerance: intake.riskTolerance,
        inflationRate: intake.inflationRate?.toString() || "3",
        estimatedHealthcareCost: intake.estimatedHealthcareCost?.toString() || "0",
        medicareEligibilityAge: intake.medicareEligibilityAge?.toString() || "65",
        effectiveTaxRate: intake.effectiveTaxRate?.toString() || "15",
        hasRothAccounts: intake.hasRothAccounts ?? false,
        longTermCareCost: intake.longTermCareCost?.toString() || "0",
        longTermCareStartAge: intake.longTermCareStartAge?.toString() || "80",
        legacyGoalAmount: intake.legacyGoalAmount?.toString() || "0"
      });
    }
  }, [intake]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const stringFields = ['planningType', 'retirementLifestyle', 'primaryGoal', 'riskTolerance', 'currentIncomeFrequency', 'spouseCurrentIncomeFrequency'];
      const sanitized = Object.fromEntries(
        Object.entries(formData).map(([key, value]) => [key, value === "" ? (stringFields.includes(key) ? value : "0") : value])
      );
      await submitMutation.mutateAsync(sanitized);
      toast({
        title: "Profile Updated",
        description: "Your retirement engine parameters have been successfully saved.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: "There was an error saving your changes.",
      });
    }
  };

  const updateField = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 data-testid="text-profile-title" className="text-3xl font-display font-bold text-foreground">Retirement Profile</h1>
          <p className="text-muted-foreground mt-1">Configure the core data driving your retirement engine.</p>
        </div>

        {/* Subscription Status Card */}
        <Card className={`border ${
          tier === "pro"  ? "border-orange-500/20 bg-orange-500/5" :
          tier === "plus" ? "border-primary/20 bg-primary/5" :
          "border-border/50"
        }`}>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard size={16} className={tier === "pro" ? "text-orange-500" : tier === "plus" ? "text-primary" : "text-muted-foreground"} />
              Plan & Billing
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${
                    tier === "pro"  ? "bg-orange-500/10 text-orange-600 border border-orange-500/20" :
                    tier === "plus" ? "bg-primary/10 text-primary border border-primary/20" :
                    "bg-muted text-muted-foreground border border-border"
                  }`}>
                    <CheckCircle2 size={11} />
                    {tierLabel} Plan
                  </span>
                  {isOnTrial && (
                    <span className="text-[10px] font-semibold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                      Trial — {trialDaysLeft}d left
                    </span>
                  )}
                </div>

                {subscription ? (
                  <div className="text-xs text-muted-foreground space-y-0.5 mt-1">
                    <p>
                      <span className="font-medium">
                        {subscription.cancel_at_period_end ? "Cancels" : "Renews"}
                      </span>{" "}
                      {new Date(subscription.current_period_end * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                    </p>
                    {subscription.unit_amount && (
                      <p>
                        ${(subscription.unit_amount / 100).toFixed(2)}/{subscription.recurring?.interval ?? "mo"}
                      </p>
                    )}
                    {subscription.cancel_at_period_end && (
                      <p className="text-amber-600 font-medium">Access continues until the period ends.</p>
                    )}
                  </div>
                ) : !isPlusOrHigher ? (
                  <p className="text-xs text-muted-foreground mt-1">
                    <a href="/pricing" className="text-primary font-medium hover:underline">Upgrade to Plus or Pro</a> to unlock AI analysis, advanced planning, and more.
                  </p>
                ) : null}
              </div>

              {isPlusOrHigher && (
                <button
                  onClick={openBillingPortal}
                  disabled={portalLoading}
                  className="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-border hover:bg-muted transition-colors disabled:opacity-50"
                >
                  <ExternalLink size={13} />
                  {portalLoading ? "Loading…" : "Manage Subscription"}
                </button>
              )}
            </div>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <User size={18} className="text-primary" />
                  Personal Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold uppercase text-muted-foreground">Your Age</label>
                    <input 
                      data-testid="input-age"
                      type="number"
                      step="1"
                      value={formData.age} 
                      onChange={e => updateField('age', e.target.value)}
                      className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase text-muted-foreground">Spouse Age</label>
                    <input 
                      data-testid="input-spouse-age"
                      type="number"
                      step="1"
                      value={formData.spouseAge} 
                      onChange={e => updateField('spouseAge', e.target.value)}
                      className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold uppercase text-muted-foreground">Your TRA*</label>
                    <input 
                      data-testid="input-target-retirement-age"
                      type="number"
                      step="1"
                      value={formData.targetRetirementAge} 
                      onChange={e => updateField('targetRetirementAge', e.target.value)}
                      className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase text-muted-foreground">Spouse TRA*</label>
                    <input 
                      data-testid="input-spouse-target-retirement-age"
                      type="number"
                      step="1"
                      value={formData.spouseTargetRetirementAge} 
                      onChange={e => updateField('spouseTargetRetirementAge', e.target.value)}
                      className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground italic">*TRA = Target Retirement Age</p>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Retirement Lifestyle</label>
                  <select 
                    data-testid="select-retirement-lifestyle"
                    value={formData.retirementLifestyle} 
                    onChange={e => updateField('retirementLifestyle', e.target.value)}
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="frugal">Frugal</option>
                    <option value="comfortable">Comfortable</option>
                    <option value="luxury">Luxury</option>
                  </select>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <DollarSign size={18} className="text-emerald-500" />
                  Income & Cash Flow
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Current Income</label>
                  <div className="flex gap-2">
                    <input 
                      data-testid="input-current-income"
                      type="number" 
                      value={formData.currentIncome} 
                      onChange={e => updateField('currentIncome', e.target.value)}
                      placeholder="0"
                      className="flex-1 p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                    />
                    <select
                      data-testid="select-current-income-frequency"
                      value={formData.currentIncomeFrequency}
                      onChange={e => updateField('currentIncomeFrequency', e.target.value)}
                      className="p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary text-sm"
                    >
                      <option value="weekly">Weekly</option>
                      <option value="biweekly">Biweekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Spouse Current Income</label>
                  <div className="flex gap-2">
                    <input 
                      data-testid="input-spouse-current-income"
                      type="number" 
                      value={formData.spouseCurrentIncome} 
                      onChange={e => updateField('spouseCurrentIncome', e.target.value)}
                      placeholder="0"
                      className="flex-1 p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                    />
                    <select
                      data-testid="select-spouse-current-income-frequency"
                      value={formData.spouseCurrentIncomeFrequency}
                      onChange={e => updateField('spouseCurrentIncomeFrequency', e.target.value)}
                      className="p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary text-sm"
                    >
                      <option value="weekly">Weekly</option>
                      <option value="biweekly">Biweekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Post-Retirement Monthly Income ($)</label>
                  <p className="text-[9px] text-muted-foreground mb-1">Pension, part-time work, rental income (not SS)</p>
                  <input 
                    data-testid="input-monthly-income"
                    type="number" 
                    value={formData.monthlyIncome} 
                    onChange={e => updateField('monthlyIncome', e.target.value)}
                    placeholder="0"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Current Monthly Expenses ($)</label>
                  <input 
                    data-testid="input-monthly-expenses"
                    type="number" 
                    value={formData.monthlyExpenses} 
                    onChange={e => updateField('monthlyExpenses', e.target.value)}
                    placeholder="0"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Retirement Monthly Expenses ($)</label>
                  <input 
                    data-testid="input-monthly-retirement-expenses"
                    type="number" 
                    value={formData.monthlyRetirementExpenses} 
                    onChange={e => updateField('monthlyRetirementExpenses', e.target.value)}
                    placeholder="Same as current if blank"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Retirement Cash Buffer (Total Saved)</label>
                  <input 
                    data-testid="input-monthly-savings-rate"
                    type="number" 
                    value={formData.monthlySavingsRate} 
                    onChange={e => updateField('monthlySavingsRate', e.target.value)}
                    placeholder="0"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <PiggyBank size={18} className="text-violet-500" />
                  Retirement Accounts
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                    Current Retirement Savings ($)
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button type="button" className="text-muted-foreground/60 hover:text-primary transition-colors" data-testid="button-tooltip-current-retirement-savings">
                          <HelpCircle className="w-3.5 h-3.5" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-[280px] text-xs leading-relaxed">
                        You can leave this at $0 and manage your own portfolio in the Portfolio section, enter your total portfolio balance here, or use a combination of both.
                      </TooltipContent>
                    </Tooltip>
                  </label>
                  <input 
                    data-testid="input-current-retirement-savings"
                    type="number" 
                    value={formData.currentRetirementSavings} 
                    onChange={e => updateField('currentRetirementSavings', e.target.value)}
                    placeholder="0"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">401k, IRA, and other retirement-specific accounts</p>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Monthly 401k / Retirement Contribution ($)</label>
                  <input 
                    data-testid="input-monthly-retirement-contribution"
                    type="number" 
                    value={formData.monthlyRetirementContribution} 
                    onChange={e => updateField('monthlyRetirementContribution', e.target.value)}
                    placeholder="0"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">Monthly investment into 401k, IRA, etc. — adds to retirement savings each month</p>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Expected Annual Return (%)</label>
                  <input 
                    data-testid="input-expected-annual-return"
                    type="number" 
                    step="0.1"
                    value={formData.expectedAnnualReturn} 
                    onChange={e => updateField('expectedAnnualReturn', e.target.value)}
                    placeholder="7"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">Average annual investment return (default 7%)</p>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Annual Withdrawal Rate (%)</label>
                  <input 
                    data-testid="input-withdrawal-rate"
                    type="number" 
                    step="0.1"
                    value={formData.withdrawalRate} 
                    onChange={e => updateField('withdrawalRate', e.target.value)}
                    placeholder="4"
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">Percentage of savings withdrawn annually in retirement (default 4%)</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Home size={18} className="text-orange-500" />
                  Home & Goals
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Current Home Value ($)</label>
                  <input 
                    data-testid="input-primary-home-value"
                    type="number" 
                    value={formData.primaryHomeValue} 
                    onChange={e => updateField('primaryHomeValue', e.target.value)}
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Primary Financial Goal</label>
                  <select 
                    data-testid="select-primary-goal"
                    value={formData.primaryGoal} 
                    onChange={e => updateField('primaryGoal', e.target.value)}
                    className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="Early Retirement">Early Retirement</option>
                    <option value="Legacy Building">Legacy Building</option>
                    <option value="Travel">Travel</option>
                    <option value="Healthcare Security">Healthcare Security</option>
                    <option value="Pay off Debt">Pay off Debt</option>
                  </select>
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar size={18} className="text-indigo-500" />
                  Social Security Strategy
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Enter the monthly benefit amount you'd receive at your selected claim age. We'll show how it compares to claiming at 62, Full Retirement Age (67), and 70.
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold border-b pb-1">You</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground">SS Start Age</label>
                        <input 
                          data-testid="input-social-security-start-age"
                          type="number"
                          step="1"
                          value={formData.socialSecurityStartAge} 
                          onChange={e => updateField('socialSecurityStartAge', e.target.value)}
                          placeholder="62-70"
                          className="w-full p-2 bg-muted rounded-md border-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground">Est. Monthly Benefit ($)</label>
                        <input 
                          data-testid="input-social-security-amount"
                          type="number" 
                          value={formData.socialSecurityAmount} 
                          onChange={e => updateField('socialSecurityAmount', e.target.value)}
                          className="w-full p-2 bg-muted rounded-md border-none"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">Amount at your selected claim age above</p>
                      </div>
                    </div>
                    <SsComparison
                      claimAge={formData.socialSecurityStartAge}
                      amount={formData.socialSecurityAmount}
                      testIdPrefix="ss-comparison-self"
                    />
                  </div>
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold border-b pb-1">Spouse</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground">SS Start Age</label>
                        <input 
                          data-testid="input-spouse-social-security-start-age"
                          type="number"
                          step="1"
                          value={formData.spouseSocialSecurityStartAge} 
                          onChange={e => updateField('spouseSocialSecurityStartAge', e.target.value)}
                          placeholder="62-70"
                          className="w-full p-2 bg-muted rounded-md border-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-foreground">Est. Monthly Benefit ($)</label>
                        <input 
                          data-testid="input-spouse-social-security-amount"
                          type="number" 
                          value={formData.spouseSocialSecurityAmount} 
                          onChange={e => updateField('spouseSocialSecurityAmount', e.target.value)}
                          className="w-full p-2 bg-muted rounded-md border-none"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">Amount at your selected claim age above</p>
                      </div>
                    </div>
                    <SsComparison
                      claimAge={formData.spouseSocialSecurityStartAge}
                      amount={formData.spouseSocialSecurityAmount}
                      testIdPrefix="ss-comparison-spouse"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Activity size={18} className="text-teal-500" />
                  Advanced Planning
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold border-b pb-1 flex items-center gap-1.5">
                      <TrendingUp size={14} />
                      Inflation
                    </h4>
                    <div>
                      <label className="text-xs font-bold uppercase text-muted-foreground">Assumed Inflation Rate (%)</label>
                      <input
                        data-testid="input-inflation-rate"
                        type="number"
                        step="0.1"
                        value={formData.inflationRate}
                        onChange={e => updateField('inflationRate', e.target.value)}
                        className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Annual rate at which costs are expected to rise (default 3%)</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-sm font-bold border-b pb-1 flex items-center gap-1.5">
                      <Heart size={14} />
                      Healthcare
                    </h4>
                    <div>
                      <label className="text-xs font-bold uppercase text-muted-foreground">Est. Monthly Healthcare Cost ($)</label>
                      <input
                        data-testid="input-estimated-healthcare-cost"
                        type="number"
                        value={formData.estimatedHealthcareCost}
                        onChange={e => updateField('estimatedHealthcareCost', e.target.value)}
                        className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Pre-Medicare gap coverage cost per month</p>
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase text-muted-foreground">Medicare Eligibility Age</label>
                      <input
                        data-testid="input-medicare-eligibility-age"
                        type="number"
                        step="1"
                        value={formData.medicareEligibilityAge}
                        onChange={e => updateField('medicareEligibilityAge', e.target.value)}
                        className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Age when Medicare coverage begins (default 65)</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-sm font-bold border-b pb-1 flex items-center gap-1.5">
                      <Receipt size={14} />
                      Taxes
                    </h4>
                    <div>
                      <label className="text-xs font-bold uppercase text-muted-foreground">Effective Tax Rate on Withdrawals (%)</label>
                      <input
                        data-testid="input-effective-tax-rate"
                        type="number"
                        step="0.1"
                        value={formData.effectiveTaxRate}
                        onChange={e => updateField('effectiveTaxRate', e.target.value)}
                        className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Tax rate applied to retirement withdrawal income (default 15%)</p>
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      <button
                        type="button"
                        data-testid="button-has-roth-accounts"
                        onClick={() => setFormData(prev => ({ ...prev, hasRothAccounts: !prev.hasRothAccounts }))}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          formData.hasRothAccounts ? 'bg-primary' : 'bg-muted-foreground/30'
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          formData.hasRothAccounts ? 'translate-x-6' : 'translate-x-1'
                        }`} />
                      </button>
                      <label className="text-xs font-bold uppercase text-muted-foreground">Has Roth Accounts</label>
                    </div>
                    <p className="text-[10px] text-muted-foreground">Roth withdrawals are tax-free, reducing effective tax burden</p>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-sm font-bold border-b pb-1 flex items-center gap-1.5">
                      <Shield size={14} />
                      Long-Term Care
                    </h4>
                    <div>
                      <label className="text-xs font-bold uppercase text-muted-foreground">Est. Monthly LTC Cost ($)</label>
                      <input
                        data-testid="input-long-term-care-cost"
                        type="number"
                        value={formData.longTermCareCost}
                        onChange={e => updateField('longTermCareCost', e.target.value)}
                        className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Estimated monthly long-term care cost if needed</p>
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase text-muted-foreground">LTC Start Age</label>
                      <input
                        data-testid="input-long-term-care-start-age"
                        type="number"
                        step="1"
                        value={formData.longTermCareStartAge}
                        onChange={e => updateField('longTermCareStartAge', e.target.value)}
                        className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Age when long-term care costs may begin (default 80)</p>
                    </div>
                  </div>
                </div>

                <div className="mt-8 space-y-4">
                  <h4 className="text-sm font-bold border-b pb-1 flex items-center gap-1.5">
                    <Landmark size={14} />
                    Legacy & Estate
                  </h4>
                  <div className="max-w-md">
                    <label className="text-xs font-bold uppercase text-muted-foreground">Target Estate / Inheritance Amount ($)</label>
                    <input
                      data-testid="input-legacy-goal-amount"
                      type="number"
                      value={formData.legacyGoalAmount}
                      onChange={e => updateField('legacyGoalAmount', e.target.value)}
                      className="w-full p-2 bg-muted rounded-md border-none focus:ring-2 focus:ring-primary"
                    />
                    <p className="text-[10px] text-muted-foreground mt-1">Amount you want to leave as inheritance or estate</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Shield size={18} className="text-blue-500" />
                  Risk Appetite
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Risk Tolerance Level</label>
                  <div className="grid grid-cols-3 gap-2 mt-2 max-w-md">
                    {['Low', 'Medium', 'High'].map(level => (
                      <button
                        key={level}
                        type="button"
                        data-testid={`button-risk-${level.toLowerCase()}`}
                        onClick={() => updateField('riskTolerance', level)}
                        className={`p-2 text-xs font-bold rounded-md border-2 transition-all ${
                          formData.riskTolerance === level 
                            ? 'border-primary bg-primary/10 text-primary' 
                            : 'border-border hover:border-primary/50'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              data-testid="button-submit-profile"
              disabled={submitMutation.isPending}
              className="px-8 py-3 rounded-md font-bold bg-primary text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {submitMutation.isPending ? (
                <><Loader2 size={18} className="animate-spin" /> Saving Changes...</>
              ) : (
                <><Save size={18} /> Update Retirement Engine</>
              )}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
