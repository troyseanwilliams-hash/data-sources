import { useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useSubmitIntake } from "@/hooks/use-finance";
import { ArrowRight, Sparkles, CheckCircle2, HelpCircle, TrendingUp, HeartPulse, Receipt, ShieldCheck, Landmark, LogOut } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { z } from "zod";

const formSchema = z.object({
  planningType: z.string().min(1),
  age: z.coerce.number().min(18, "Must be at least 18").max(120),
  spouseAge: z.coerce.number().optional(),
  targetRetirementAge: z.coerce.number().min(18, "Must be at least 18").max(120),
  spouseTargetRetirementAge: z.coerce.number().optional(),
  currentIncome: z.coerce.number().min(0, "Cannot be negative"),
  currentIncomeFrequency: z.string().optional(),
  spouseCurrentIncome: z.coerce.number().min(0).optional(),
  spouseCurrentIncomeFrequency: z.string().optional(),
  monthlyIncome: z.coerce.number().min(0).optional(),
  spouseMonthlyIncome: z.coerce.number().min(0).optional(),
  monthlyExpenses: z.coerce.number().min(0).optional(),
  monthlyRetirementExpenses: z.coerce.number().min(0).optional(),
  monthlySavingsRate: z.coerce.number().min(0).optional(),
  monthlyRetirementContribution: z.coerce.number().min(0).optional(),
  currentRetirementSavings: z.coerce.number().min(0).optional(),
  expectedAnnualReturn: z.coerce.number().min(0).max(100).optional(),
  withdrawalRate: z.coerce.number().min(0).max(100).optional(),
  retirementLifestyle: z.string().min(1, "Please select a lifestyle"),
  yearsUntilSocialSecurity: z.coerce.number().min(0).max(100).optional(),
  spouseYearsUntilSocialSecurity: z.coerce.number().optional(),
  socialSecurityStartAge: z.coerce.number().min(50).max(120).optional(),
  spouseSocialSecurityStartAge: z.coerce.number().min(50).max(120).optional(),
  socialSecurityAmount: z.coerce.number().min(0),
  spouseSocialSecurityAmount: z.coerce.number().optional(),
  primaryHomeValue: z.coerce.number().min(0),
  primaryGoal: z.string().min(1, "Please select a goal"),
  riskTolerance: z.string().min(1, "Please select a risk tolerance"),
  inflationRate: z.coerce.number().min(0).max(20).optional(),
  estimatedHealthcareCost: z.coerce.number().min(0).optional(),
  medicareEligibilityAge: z.coerce.number().min(50).max(120).optional(),
  effectiveTaxRate: z.coerce.number().min(0).max(100).optional(),
  hasRothAccounts: z.boolean().optional(),
  longTermCareCost: z.coerce.number().min(0).optional(),
  longTermCareStartAge: z.coerce.number().min(50).max(120).optional(),
  legacyGoalAmount: z.coerce.number().min(0).optional(),
});

export default function Intake() {
  const [, setLocation] = useLocation();
  const submitMutation = useSubmitIntake();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    planningType: "single",
    age: "",
    spouseAge: "",
    targetRetirementAge: "65",
    spouseTargetRetirementAge: "65",
    currentIncome: "",
    currentIncomeFrequency: "monthly",
    spouseCurrentIncome: "0",
    spouseCurrentIncomeFrequency: "monthly",
    monthlyIncome: "",
    spouseMonthlyIncome: "0",
    monthlyExpenses: "",
    monthlyRetirementExpenses: "",
    monthlySavingsRate: "0",
    monthlyRetirementContribution: "0",
    currentRetirementSavings: "0",
    expectedAnnualReturn: "7",
    withdrawalRate: "4",
    retirementLifestyle: "comfortable",
    yearsUntilSocialSecurity: "",
    spouseYearsUntilSocialSecurity: "",
    socialSecurityStartAge: "67",
    spouseSocialSecurityStartAge: "67",
    socialSecurityAmount: "0",
    spouseSocialSecurityAmount: "0",
    primaryHomeValue: "0",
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
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep = () => {
    if (step === 1) {
      if (!formData.age || isNaN(Number(formData.age))) return { age: "Valid age required" };
    }
    if (step === 2) {
      if (!formData.targetRetirementAge || isNaN(Number(formData.targetRetirementAge))) return { targetRetirementAge: "Target age required" };
    }
    if (step === 3) {
      if (!formData.currentIncome || isNaN(Number(formData.currentIncome))) return { currentIncome: "Valid income required" };
    }
    return {};
  };

  const handleNext = () => {
    const stepErrors = validateStep();
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    if (step < 7) {
      setStep(s => s + 1);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    try {
      const cleaned: Record<string, any> = {};
      for (const [key, value] of Object.entries(formData)) {
        cleaned[key] = value === "" ? undefined : value;
      }
      const parsed = formSchema.parse(cleaned);
      await submitMutation.mutateAsync(parsed);
      setLocation("/");
    } catch (e) {
      console.error("Submission failed", e);
    }
  };

  const handleSkipAndContinueLater = async () => {
    try {
      const dataWithDefaults = {
        ...formData,
        planningType: formData.planningType || "single",
        age: formData.age || "30",
        targetRetirementAge: formData.targetRetirementAge || "65",
        currentIncome: formData.currentIncome || "0",
        currentIncomeFrequency: formData.currentIncomeFrequency || "monthly",
        spouseCurrentIncome: formData.spouseCurrentIncome || "0",
        spouseCurrentIncomeFrequency: formData.spouseCurrentIncomeFrequency || "monthly",
        monthlyIncome: formData.monthlyIncome || "0",
        monthlyExpenses: formData.monthlyExpenses || "0",
        monthlyRetirementExpenses: formData.monthlyRetirementExpenses || "",
        monthlySavingsRate: formData.monthlySavingsRate || "0",
        monthlyRetirementContribution: formData.monthlyRetirementContribution || "0",
        currentRetirementSavings: formData.currentRetirementSavings || "0",
        expectedAnnualReturn: formData.expectedAnnualReturn || "7",
        withdrawalRate: formData.withdrawalRate || "4",
        socialSecurityStartAge: formData.socialSecurityStartAge || "67",
        spouseSocialSecurityStartAge: formData.spouseSocialSecurityStartAge || "67",
        riskTolerance: formData.riskTolerance || "Medium",
      };
      const parsed = formSchema.parse(dataWithDefaults);
      await submitMutation.mutateAsync(parsed);
      setLocation("/");
    } catch (e) {
      console.error("Skip submission failed", e);
    }
  };

  const updateField = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: "" }));
  };

  const isMarried = formData.planningType === "married";

  const steps = [
    { title: "Personal Details", subtitle: "Tell us about yourself and your planning status" },
    { title: "Retirement Goal", subtitle: "When do you plan to retire?" },
    { title: "Income & Lifestyle", subtitle: "Household income, expenses, and desired lifestyle" },
    { title: "Social Security", subtitle: "When benefits start and estimated amounts" },
    { title: "Assets & Savings", subtitle: "Retirement savings, home value, and primary goal" },
    { title: "Advanced Planning", subtitle: "Inflation, healthcare, taxes, and legacy planning" },
    { title: "Risk Tolerance", subtitle: "Your comfort with investment risk" }
  ];

  const renderStepContent = () => {
    switch(step) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2">Are you planning retirement alone or with a spouse?</label>
              <div className="grid grid-cols-2 gap-3">
                {(['single', 'married'] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    data-testid={`button-planning-${t}`}
                    onClick={() => updateField('planningType', t)}
                    className={`p-4 rounded-xl border-2 capitalize transition-all font-semibold ${formData.planningType === t ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/50'}`}
                  >
                    {t === 'single' ? 'Just Me' : 'With Spouse'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Your Age</label>
              <input type="number" value={formData.age} onChange={e => updateField('age', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="e.g. 45" />
              {errors.age && <p className="text-destructive text-sm mt-1">{errors.age}</p>}
            </div>
            {isMarried && (
              <div>
                <label className="block text-sm font-medium mb-1">Spouse Age</label>
                <input type="number" value={formData.spouseAge} onChange={e => updateField('spouseAge', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="e.g. 43" data-testid="input-spouse-age" />
              </div>
            )}
          </div>
        );
      case 2:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-1">Your Target Retirement Age</label>
              <input type="number" value={formData.targetRetirementAge} onChange={e => updateField('targetRetirementAge', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-4xl font-bold" />
              {errors.targetRetirementAge && <p className="text-destructive text-sm mt-1">{errors.targetRetirementAge}</p>}
            </div>
            {isMarried && (
              <div>
                <label className="block text-sm font-medium mb-1">Spouse Target Retirement Age</label>
                <input type="number" value={formData.spouseTargetRetirementAge} onChange={e => updateField('spouseTargetRetirementAge', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-4xl font-bold" data-testid="input-spouse-target-retirement-age" />
              </div>
            )}
          </div>
        );
      case 3:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-1" data-testid="label-current-income">Current Household Income</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">$</span>
                  <input data-testid="input-current-income" type="number" value={formData.currentIncome} onChange={e => updateField('currentIncome', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-3xl font-bold" placeholder="0" />
                </div>
                <select data-testid="select-current-income-frequency" value={formData.currentIncomeFrequency} onChange={e => updateField('currentIncomeFrequency', e.target.value)} className="p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary font-medium text-sm min-w-[120px]">
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Biweekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
              {errors.currentIncome && <p className="text-destructive text-sm mt-1">{errors.currentIncome}</p>}
            </div>
            {isMarried && (
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-spouse-current-income">Spouse Current Income</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">$</span>
                    <input data-testid="input-spouse-current-income" type="number" value={formData.spouseCurrentIncome} onChange={e => updateField('spouseCurrentIncome', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="0" />
                  </div>
                  <select data-testid="select-spouse-current-income-frequency" value={formData.spouseCurrentIncomeFrequency} onChange={e => updateField('spouseCurrentIncomeFrequency', e.target.value)} className="p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary font-medium text-sm min-w-[120px]">
                    <option value="weekly">Weekly</option>
                    <option value="biweekly">Biweekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium mb-1" data-testid="label-monthly-income">Expected Post-Retirement Monthly Income</label>
              <p className="text-xs text-muted-foreground mb-1">Pension, part-time work, rental income, etc. (not including Social Security)</p>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">$</span>
                <input data-testid="input-monthly-income" type="number" value={formData.monthlyIncome} onChange={e => updateField('monthlyIncome', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="0" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-monthly-expenses">Current Monthly Expenses</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">$</span>
                  <input data-testid="input-monthly-expenses" type="number" value={formData.monthlyExpenses} onChange={e => updateField('monthlyExpenses', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="e.g. 5000" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-monthly-retirement-expenses">Expected Retirement Expenses</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">$</span>
                  <input data-testid="input-monthly-retirement-expenses" type="number" value={formData.monthlyRetirementExpenses} onChange={e => updateField('monthlyRetirementExpenses', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="Leave blank to use current" />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {['frugal', 'comfortable', 'luxury'].map(l => (
                <button key={l} data-testid={`button-lifestyle-${l}`} onClick={() => updateField('retirementLifestyle', l)} className={`p-4 rounded-xl border-2 capitalize transition-all ${formData.retirementLifestyle === l ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/50'}`}>{l}</button>
              ))}
            </div>
          </div>
        );
      case 4:
        return (
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-4">
              <h4 className="font-bold text-primary flex items-center gap-2">You <CheckCircle2 size={16} /></h4>
              <div>
                <label className="text-xs font-bold uppercase text-muted-foreground" data-testid="label-ss-start-age">Social Security Start Age</label>
                <input data-testid="input-ss-start-age" type="number" value={formData.socialSecurityStartAge} onChange={e => updateField('socialSecurityStartAge', e.target.value)} className="w-full p-3 bg-muted rounded-lg font-bold" placeholder="62-70" />
              </div>
              <div>
                <label className="text-xs font-bold uppercase text-muted-foreground" data-testid="label-ss-amount">Monthly Amount ($)</label>
                <input data-testid="input-ss-amount" type="number" value={formData.socialSecurityAmount} onChange={e => updateField('socialSecurityAmount', e.target.value)} className="w-full p-3 bg-muted rounded-lg font-bold" placeholder="Estimated monthly benefit" />
              </div>
            </div>
            {isMarried && (
              <div className="space-y-4">
                <h4 className="font-bold text-indigo-500 flex items-center gap-2">Spouse <CheckCircle2 size={16} /></h4>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground" data-testid="label-spouse-ss-start-age">Social Security Start Age</label>
                  <input data-testid="input-spouse-ss-start-age" type="number" value={formData.spouseSocialSecurityStartAge} onChange={e => updateField('spouseSocialSecurityStartAge', e.target.value)} className="w-full p-3 bg-muted rounded-lg font-bold" placeholder="62-70" />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground" data-testid="label-spouse-ss-amount">Monthly Amount ($)</label>
                  <input data-testid="input-spouse-ss-amount" type="number" value={formData.spouseSocialSecurityAmount} onChange={e => updateField('spouseSocialSecurityAmount', e.target.value)} className="w-full p-3 bg-muted rounded-lg font-bold" placeholder="Estimated monthly benefit" />
                </div>
              </div>
            )}
          </div>
        );
      case 5:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-1 text-muted-foreground font-bold uppercase flex items-center gap-1.5" data-testid="label-retirement-savings">
                Current Retirement Savings
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" className="text-muted-foreground/60 hover:text-primary transition-colors" data-testid="button-tooltip-retirement-savings">
                      <HelpCircle className="w-4 h-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[280px] text-xs leading-relaxed">
                    You can leave this at $0 and manage your own portfolio in the Portfolio section, enter your total portfolio balance here, or use a combination of both.
                  </TooltipContent>
                </Tooltip>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">$</span>
                <input data-testid="input-retirement-savings" type="number" value={formData.currentRetirementSavings} onChange={e => updateField('currentRetirementSavings', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="401k, IRA, etc." />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-muted-foreground font-bold uppercase" data-testid="label-monthly-retirement-contribution">Monthly 401k / Retirement Contribution</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">$</span>
                <input data-testid="input-monthly-retirement-contribution" type="number" value={formData.monthlyRetirementContribution} onChange={e => updateField('monthlyRetirementContribution', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="Monthly investment into 401k, IRA, etc." />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-muted-foreground font-bold uppercase" data-testid="label-monthly-savings">Retirement Cash Buffer (Total Saved)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">$</span>
                <input data-testid="input-monthly-savings" type="number" value={formData.monthlySavingsRate} onChange={e => updateField('monthlySavingsRate', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="Cash set aside for early retirement bridge" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-muted-foreground font-bold uppercase" data-testid="label-expected-return">Expected Annual Return (%)</label>
                <input data-testid="input-expected-return" type="number" step="0.1" value={formData.expectedAnnualReturn} onChange={e => updateField('expectedAnnualReturn', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="7" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-muted-foreground font-bold uppercase" data-testid="label-withdrawal-rate">Annual Withdrawal Rate (%)</label>
                <input data-testid="input-withdrawal-rate" type="number" step="0.1" value={formData.withdrawalRate} onChange={e => updateField('withdrawalRate', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="4" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-muted-foreground font-bold uppercase" data-testid="label-home-value">Primary Home Value</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">$</span>
                <input data-testid="input-home-value" type="number" value={formData.primaryHomeValue} onChange={e => updateField('primaryHomeValue', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-muted-foreground font-bold uppercase" data-testid="label-primary-goal">Primary Goal</label>
              <div className="grid grid-cols-2 gap-2">
                {["Early Retirement", "Legacy Building", "Travel", "Healthcare Security", "Pay off Debt"].map(g => (
                  <button key={g} data-testid={`button-goal-${g.toLowerCase().replace(/\s+/g, '-')}`} onClick={() => updateField('primaryGoal', g)} className={`p-3 text-sm rounded-xl border-2 transition-all ${formData.primaryGoal === g ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>{g}</button>
                ))}
              </div>
            </div>
          </div>
        );
      case 6:
        return (
          <div className="space-y-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold uppercase text-muted-foreground">
                <TrendingUp size={16} className="text-primary" />
                Inflation
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-inflation-rate">Assumed Inflation Rate (%)</label>
                <input data-testid="input-inflation-rate" type="number" step="0.1" value={formData.inflationRate} onChange={e => updateField('inflationRate', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="3" />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold uppercase text-muted-foreground">
                <HeartPulse size={16} className="text-primary" />
                Healthcare
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-healthcare-cost">Est. Monthly Healthcare Cost (Pre-Medicare)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">$</span>
                  <input data-testid="input-healthcare-cost" type="number" value={formData.estimatedHealthcareCost} onChange={e => updateField('estimatedHealthcareCost', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="0" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-medicare-age">Medicare Eligibility Age</label>
                <input data-testid="input-medicare-age" type="number" value={formData.medicareEligibilityAge} onChange={e => updateField('medicareEligibilityAge', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="65" />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold uppercase text-muted-foreground">
                <Receipt size={16} className="text-primary" />
                Taxes
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-tax-rate">Effective Tax Rate on Withdrawals (%)</label>
                <input data-testid="input-tax-rate" type="number" step="0.1" value={formData.effectiveTaxRate} onChange={e => updateField('effectiveTaxRate', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="15" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-roth-accounts">Do you have Roth accounts?</label>
                <div className="grid grid-cols-2 gap-3">
                  {([true, false] as const).map(val => (
                    <button
                      key={String(val)}
                      type="button"
                      data-testid={`button-roth-${val ? 'yes' : 'no'}`}
                      onClick={() => setFormData(prev => ({ ...prev, hasRothAccounts: val }))}
                      className={`p-4 rounded-xl border-2 font-semibold transition-all ${formData.hasRothAccounts === val ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/50'}`}
                    >
                      {val ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold uppercase text-muted-foreground">
                <ShieldCheck size={16} className="text-primary" />
                Long-Term Care
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-ltc-cost">Est. Monthly Long-Term Care Cost</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">$</span>
                  <input data-testid="input-ltc-cost" type="number" value={formData.longTermCareCost} onChange={e => updateField('longTermCareCost', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="0" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-ltc-start-age">Age When LTC Costs May Begin</label>
                <input data-testid="input-ltc-start-age" type="number" value={formData.longTermCareStartAge} onChange={e => updateField('longTermCareStartAge', e.target.value)} className="w-full p-4 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="80" />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold uppercase text-muted-foreground">
                <Landmark size={16} className="text-primary" />
                Legacy / Estate
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" data-testid="label-legacy-amount">Target Estate / Inheritance Amount</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">$</span>
                  <input data-testid="input-legacy-amount" type="number" value={formData.legacyGoalAmount} onChange={e => updateField('legacyGoalAmount', e.target.value)} className="w-full p-4 pl-10 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-2xl font-bold" placeholder="0" />
                </div>
              </div>
            </div>
          </div>
        );
      case 7:
        return (
          <div className="grid grid-cols-1 gap-3">
            {[
              { val: 'Low', desc: 'Preserve capital, minimal risk.' },
              { val: 'Medium', desc: 'Balanced growth and stability.' },
              { val: 'High', desc: 'Maximize returns, accept volatility.' }
            ].map(r => (
              <button key={r.val} onClick={() => updateField('riskTolerance', r.val)} className={`p-4 rounded-xl border-2 text-left transition-all flex justify-between items-center ${formData.riskTolerance === r.val ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                <div>
                  <span className="font-bold block">{r.val} Risk</span>
                  <span className="text-xs opacity-70">{r.desc}</span>
                </div>
                {formData.riskTolerance === r.val && <CheckCircle2 size={20} />}
              </button>
            ))}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background bg-grid-pattern flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-[20%] left-[20%] w-96 h-96 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[20%] right-[20%] w-96 h-96 bg-accent/20 blur-[100px] rounded-full pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-2xl glass-panel rounded-3xl p-8 md:p-12 relative z-10"
      >
        <div className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-indigo-500 flex items-center justify-center text-white shadow-lg">
              <Sparkles size={24} />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-foreground leading-none">Retirement Planner</h1>
              <p className="text-muted-foreground text-xs uppercase tracking-widest mt-1">Profile Setup</p>
            </div>
          </div>
          <a
            href="/api/logout"
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            data-testid="link-intake-logout"
            onClick={(e) => { e.preventDefault(); fetch("/api/logout", { method: "POST", credentials: "include" }).finally(() => { window.location.href = "/login"; }); }}
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Log out</span>
          </a>
        </div>

        <div className="mb-12">
          <div className="flex gap-2 mb-8">
            {steps.map((_, i) => (
              <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-500 ${step > i ? 'bg-primary' : 'bg-muted'}`} />
            ))}
          </div>
          
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <h2 className="text-3xl font-display font-bold text-foreground tracking-tight mb-2">
                {steps[step-1].title}
              </h2>
              <p className="text-muted-foreground text-lg mb-8">
                {steps[step-1].subtitle}
              </p>

              {renderStepContent()}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex justify-between items-center pt-8 border-t border-border/50">
          <button
            onClick={() => setStep(s => Math.max(1, s - 1))}
            className={`text-muted-foreground hover:text-foreground font-medium transition-colors ${step === 1 ? 'invisible' : ''}`}
            data-testid="button-back"
          >
            Back
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSkipAndContinueLater}
              disabled={submitMutation.isPending}
              className="px-5 py-3 rounded-xl font-medium text-muted-foreground hover:text-foreground border border-border hover:border-foreground/20 transition-all text-sm"
              data-testid="button-skip-intake"
            >
              Skip for now
            </button>
            <button
              onClick={handleNext}
              disabled={submitMutation.isPending}
              className="px-8 py-3 rounded-xl font-bold bg-primary text-white shadow-lg shadow-primary/25 hover:shadow-xl transition-all flex items-center gap-2"
              data-testid="button-next-step"
            >
              {submitMutation.isPending ? "Syncing..." : step === 7 ? "Finish Setup" : "Next Step"}
              {step === 7 ? <Sparkles size={18} /> : <ArrowRight size={18} />}
            </button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground text-center mt-4">
          You can update all of these details later on the <span className="font-semibold text-primary">Profile</span> tab.
        </p>
        <a href="/api/logout" className="block text-xs text-muted-foreground hover:text-foreground text-center mt-2 transition-colors cursor-pointer" data-testid="link-exit-intake"
          onClick={(e) => { e.preventDefault(); fetch("/api/logout", { method: "POST", credentials: "include" }).finally(() => { window.location.href = "/login"; }); }}
        >
          Not ready? Return to the home page
        </a>
      </motion.div>
    </div>
  );
}
