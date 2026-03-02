import { useState } from "react";
import { useIntake } from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Target, Lightbulb, CheckCircle2, Trophy, CreditCard, RefreshCw, Sparkles, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

export default function Goals() {
  const { data: intake } = useIntake();
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<string[] | null>(null);
  const [guidanceLoading, setGuidanceLoading] = useState(false);
  const [guidanceError, setGuidanceError] = useState<string | null>(null);

  const goals = [
    {
      id: "Early Retirement",
      title: "Early Retirement",
      icon: <Trophy className="w-6 h-6 text-yellow-500" />,
      description: "Aggressive savings and strategic withdrawal planning to stop working before age 65.",
      advice: [
        "Aim for a 50% or higher savings rate to accelerate your FIRE (Financial Independence, Retire Early) timeline.",
        "Maximize tax-advantaged accounts like 401(k) and IRA contributions every year.",
        "Apply the 'Rule of 25' \u2013 save 25 times your annual expenses as your retirement nest egg target.",
        "Build a bridge account (taxable brokerage) to fund the gap years before Social Security and penalty-free retirement account access.",
        "Plan a Roth conversion ladder: convert traditional IRA funds to Roth over 5 years to access them tax-free before 59\u00bd.",
        "Secure healthcare coverage before Medicare eligibility at 65 \u2013 explore ACA marketplace plans or health-share ministries.",
        "Mitigate sequence-of-returns risk by keeping 2\u20133 years of expenses in cash or bonds at the start of retirement.",
        "Reduce fixed expenses aggressively now \u2013 housing, transportation, and subscriptions \u2013 to lower your required nest egg.",
        "Consider geographic arbitrage: relocating to a lower cost-of-living area can shave years off your timeline.",
        "Stress-test your plan with Monte Carlo simulations to ensure at least a 90% success rate across market conditions."
      ]
    },
    {
      id: "Legacy Building",
      title: "Legacy Building",
      icon: <CheckCircle2 className="w-6 h-6 text-blue-500" />,
      description: "Ensuring wealth is preserved and passed down to the next generation or causes.",
      advice: [
        "Set up a formal estate plan including a will, durable power of attorney, and healthcare directive.",
        "Establish a revocable living trust to avoid probate and maintain privacy for asset transfers.",
        "Review and update beneficiary designations on all financial accounts, insurance policies, and retirement plans annually.",
        "Leverage the annual gift tax exclusion ($18,000 per recipient in 2024) to transfer wealth tax-efficiently during your lifetime.",
        "Consider a donor-advised fund (DAF) for charitable giving \u2013 get an immediate tax deduction while distributing grants over time.",
        "Evaluate permanent life insurance as a tax-free wealth transfer vehicle for heirs outside your estate.",
        "Explore 529 education savings plans to fund future generations' education with tax-free growth.",
        "Work with an estate attorney to assess whether an irrevocable life insurance trust (ILIT) makes sense to shield assets from estate taxes.",
        "Document your financial accounts, passwords, and wishes in a secure location accessible to your executor.",
        "Focus on long-term capital preservation with moderate growth \u2013 balance equities with bonds and real assets."
      ]
    },
    {
      id: "Travel",
      title: "World Travel",
      icon: <Target className="w-6 h-6 text-green-500" />,
      description: "Allocating funds specifically for luxury travel and exploration during retirement.",
      advice: [
        "Create a dedicated 'travel sinking fund' with automatic monthly contributions to build your annual travel budget.",
        "Optimize credit card rewards and loyalty programs \u2013 focus on transferable points (Chase, Amex) for maximum flexibility.",
        "Plan for international healthcare coverage: travel insurance, global health plans, or Medicare supplement riders for abroad.",
        "Factor in currency exchange risk \u2013 consider holding small amounts of foreign currencies or using fee-free international cards.",
        "Travel during shoulder and off-peak seasons to cut costs by 30\u201350% on flights, accommodations, and tours.",
        "Consider slow travel (1\u20133 month stays) to reduce per-day costs and qualify for monthly rental discounts.",
        "Budget for travel inflation separately \u2013 airfare and hotel costs often outpace general CPI inflation.",
        "Build a travel rewards strategy: earn sign-up bonuses strategically, maintain status with one airline alliance and one hotel chain.",
        "Explore house-sitting or home-exchange networks to eliminate accommodation costs in desirable destinations.",
        "Set up a separate high-yield savings account specifically for your next 1\u20132 planned trips to stay organized."
      ]
    },
    {
      id: "Healthcare Security",
      title: "Healthcare Security",
      icon: <Lightbulb className="w-6 h-6 text-red-500" />,
      description: "Prioritizing funds for medical expenses, long-term care, and insurance.",
      advice: [
        "Maximize contributions to a Health Savings Account (HSA) \u2013 it offers triple tax advantages and rolls over year to year.",
        "Invest your HSA funds for long-term growth rather than spending them on current medical costs if you can afford to pay out of pocket.",
        "Research Long-Term Care (LTC) insurance options in your 50s \u2013 premiums increase significantly with age.",
        "Understand Medicare Parts A, B, C, and D thoroughly, and evaluate Medigap supplemental policies to fill coverage gaps.",
        "Maintain a dedicated emergency medical fund covering at least $15,000\u2013$25,000 for out-of-pocket maximums and uncovered costs.",
        "Plan for dental, vision, and hearing costs separately \u2013 these are not covered by original Medicare.",
        "Consider a hybrid LTC/life insurance policy that provides long-term care benefits or a death benefit if care isn't needed.",
        "Review prescription drug costs annually during Medicare Open Enrollment to ensure your Part D plan is optimal.",
        "Explore preventive care and wellness programs to reduce long-term healthcare spending and improve quality of life.",
        "Estimate total lifetime healthcare costs in retirement (average $315,000+ per couple) and build that into your savings target."
      ]
    },
    {
      id: "Pay off Debt",
      title: "Pay off Debt",
      icon: <CreditCard className="w-6 h-6 text-purple-500" />,
      description: "Strategically eliminating debt to free up cash flow and accelerate your retirement timeline.",
      advice: [
        "Choose your payoff method: the avalanche method (highest interest first) saves the most money, while the snowball method (smallest balance first) builds momentum.",
        "Take advantage of 0% APR balance transfer offers to reduce interest costs on high-rate credit card debt.",
        "Explore refinancing options for your mortgage, student loans, and auto loans when interest rates drop below your current rate.",
        "Target a debt-to-income (DTI) ratio below 36% \u2013 lenders and financial planners consider this the healthy threshold.",
        "Quantify how each debt payoff accelerates your retirement timeline \u2013 eliminating a $500/month payment could mean retiring 2\u20133 years earlier.",
        "Avoid taking on new debt while paying off existing balances \u2013 freeze discretionary credit card use if necessary.",
        "Direct any windfalls (tax refunds, bonuses, inheritance) toward your highest-interest debt for maximum impact.",
        "Consolidate multiple high-interest debts into a single lower-rate personal loan to simplify payments and reduce total interest.",
        "Negotiate with creditors for lower interest rates or settlement offers, especially on medical bills and older accounts.",
        "Once debt-free, redirect former debt payments directly into retirement savings to maintain the same cash flow discipline."
      ]
    }
  ];

  const activeGoalId = selectedGoalId || intake?.primaryGoal || goals[0].id;
  const activeGoal = goals.find(g => g.id === activeGoalId) || goals[0];
  const isPrimary = activeGoal.id === intake?.primaryGoal;

  const fetchGuidance = async () => {
    setGuidanceLoading(true);
    setGuidanceError(null);
    try {
      const res = await fetch("/api/goals/guidance", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Failed to generate guidance");
      const data = await res.json();
      setGuidance(data.recommendations);
    } catch (e: any) {
      setGuidanceError(e.message || "Something went wrong");
    } finally {
      setGuidanceLoading(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-8 max-w-5xl mx-auto">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-display font-bold text-foreground">Financial Goals</h1>
          <p className="text-muted-foreground text-lg">Personalized strategies to reach your milestones.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-2 border-primary/20 bg-primary/5 shadow-none overflow-hidden relative order-2 md:order-1">
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
              <Target size={120} className="text-primary" />
            </div>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-primary/20 rounded-lg">
                  {activeGoal.icon}
                </div>
                <span className="text-xs font-bold uppercase tracking-widest text-primary">
                  {isPrimary ? "Primary Objective" : "Goal Details"}
                </span>
              </div>
              <CardTitle className="text-3xl font-display">{activeGoal.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-muted-foreground text-lg leading-relaxed">
                {activeGoal.description}
              </p>
              <div className="space-y-4">
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  <Lightbulb size={18} className="text-yellow-500" />
                  Strategic Insights
                </h3>
                <ul className="grid grid-cols-1 gap-3">
                  {activeGoal.advice.map((item, i) => (
                    <motion.li 
                      key={`${activeGoal.id}-${i}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-start gap-3 p-3 bg-background/50 rounded-xl border border-border/50"
                    >
                      <div className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-[10px] font-bold text-primary">
                        {i + 1}
                      </div>
                      <span className="text-sm font-medium">{item}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4 order-1 md:order-2">
            <h2 className="font-bold text-foreground px-1">All Goals</h2>
            {goals.map(goal => {
              const isActive = goal.id === activeGoalId;
              const isUserPrimary = goal.id === intake?.primaryGoal;
              return (
                <Card 
                  key={goal.id} 
                  data-testid={`card-goal-${goal.id}`}
                  onClick={() => setSelectedGoalId(goal.id)}
                  className={`cursor-pointer transition-all ${isActive ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'hover:border-primary/50'}`}
                >
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isActive ? 'bg-primary/20' : 'bg-muted'}`}>
                        {goal.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-lg">{goal.title}</CardTitle>
                        {isUserPrimary && (
                          <span className="text-[10px] font-bold uppercase text-primary tracking-wider">Your Primary Goal</span>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {goal.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        <Card data-testid="card-ai-guidance">
          <CardHeader>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/20 rounded-lg">
                  <Sparkles className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-xl font-display">Personalized Glidepath Guidance</CardTitle>
                  <p className="text-sm text-muted-foreground mt-0.5">AI-powered observations based on your financial profile</p>
                </div>
              </div>
              <Button
                data-testid="button-refresh-guidance"
                onClick={fetchGuidance}
                disabled={guidanceLoading}
                variant="outline"
              >
                {guidanceLoading ? (
                  <><Loader2 size={16} className="animate-spin" /> Generating...</>
                ) : guidance ? (
                  <><RefreshCw size={16} /> Refresh Insights</>
                ) : (
                  <><Sparkles size={16} /> Get Personalized Insights</>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {guidanceError && (
              <p data-testid="text-guidance-error" className="text-destructive text-sm">{guidanceError}</p>
            )}
            {guidanceLoading && !guidance && (
              <div className="flex items-center justify-center py-8 gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-muted-foreground">Analyzing your financial profile...</span>
              </div>
            )}
            {guidance && (
              <ul className="space-y-3" data-testid="list-guidance-recommendations">
                {guidance.map((rec, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="flex items-start gap-3 p-3 bg-muted/50 rounded-xl"
                  >
                    <div className="mt-1 flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                      {i + 1}
                    </div>
                    <span className="text-sm font-medium" data-testid={`text-recommendation-${i}`}>{rec}</span>
                  </motion.li>
                ))}
              </ul>
            )}
            {!guidance && !guidanceLoading && !guidanceError && (
              <p className="text-muted-foreground text-sm text-center py-6">
                Click the button above to receive AI-powered observations based on your financial situation and goals. These are for informational purposes only.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
