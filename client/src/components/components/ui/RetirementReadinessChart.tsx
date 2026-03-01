import { useState, useRef, useEffect } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { X } from "lucide-react";

interface ReadinessBreakdown {
  incomeCoverage: number;
  nestEgg: number;
  savingsRate: number;
  timeHorizon: number;
}

interface RetirementReadinessChartProps {
  score: number;
  breakdown?: ReadinessBreakdown;
}

function ScoreBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(value, 100)}%`, backgroundColor: color }} />
    </div>
  );
}

function getStatusLabel(score: number): { label: string; detail: string } {
  if (score >= 80) return { label: "Strong", detail: "You're well on track for a comfortable retirement." };
  if (score >= 70) return { label: "Good", detail: "You're in a solid position with room for improvement." };
  if (score >= 50) return { label: "Moderate", detail: "You have a foundation, but there are gaps to address." };
  if (score >= 40) return { label: "Needs Work", detail: "Consider increasing savings or adjusting your retirement timeline." };
  return { label: "At Risk", detail: "Significant changes are needed to meet your retirement goals." };
}

function getFactorTip(name: string, value: number): string {
  if (name === "Income Coverage") {
    if (value >= 80) return "Your projected retirement income covers most of your expenses.";
    if (value >= 50) return "Your retirement income partially covers expenses — consider additional income sources.";
    return "Your projected retirement income falls short of expenses.";
  }
  if (name === "Nest Egg") {
    if (value >= 80) return "Your projected savings are on track to meet the 25x expenses target.";
    if (value >= 50) return "Your nest egg is growing but may fall short of the 25x target.";
    return "Your projected nest egg needs significant growth to reach the 25x target.";
  }
  if (name === "Savings Rate") {
    if (value >= 80) return "Excellent savings rate relative to your expenses.";
    if (value >= 50) return "Decent savings rate — increasing it would accelerate your timeline.";
    return "Your savings rate is low relative to expenses.";
  }
  if (name === "Time Horizon") {
    if (value >= 80) return "You have plenty of time for compounding to work in your favor.";
    if (value >= 50) return "Moderate time horizon — consistent contributions are important.";
    return "Limited time to retirement — focus on maximizing contributions.";
  }
  return "";
}

export function RetirementReadinessChart({ score, breakdown }: RetirementReadinessChartProps) {
  const clampedScore = Math.max(0, Math.min(score, 100));
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const color = clampedScore < 40
    ? "#ef4444"
    : clampedScore <= 70
      ? "#f59e0b"
      : "#10b981";

  const data = [
    { name: "Score", value: clampedScore },
    { name: "Remaining", value: 100 - clampedScore },
  ];

  const status = getStatusLabel(clampedScore);

  const factors = breakdown ? [
    { name: "Income Coverage", value: Math.round(breakdown.incomeCoverage), weight: "40%" },
    { name: "Nest Egg", value: Math.round(breakdown.nestEgg), weight: "30%" },
    { name: "Savings Rate", value: Math.round(breakdown.savingsRate), weight: "15%" },
    { name: "Time Horizon", value: Math.round(breakdown.timeHorizon), weight: "15%" },
  ] : [];

  return (
    <div className="relative" ref={popoverRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative cursor-pointer"
        style={{ width: 86, height: 86 }}
        data-testid="chart-retirement-readiness"
        aria-label="View readiness breakdown"
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={28}
              outerRadius={40}
              startAngle={90}
              endAngle={-270}
              dataKey="value"
              stroke="none"
            >
              <Cell fill={color} />
              <Cell fill="hsl(var(--muted))" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-bold leading-none" style={{ color }}>{clampedScore}%</span>
          <span className="text-[9px] text-muted-foreground leading-tight mt-0.5">Ready</span>
        </div>
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-2 z-50 w-80 rounded-xl border border-border bg-popover p-4 shadow-xl animate-in fade-in-0 zoom-in-95 slide-in-from-top-2"
          data-testid="popover-readiness-breakdown"
        >
          <div className="flex items-start justify-between mb-3">
            <div>
              <h4 className="font-display font-bold text-sm text-foreground">Retirement Readiness</h4>
              <p className="text-xs mt-0.5" style={{ color }}>
                {status.label} — {clampedScore}%
              </p>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1 text-muted-foreground hover:text-foreground transition-colors"
              data-testid="button-close-readiness"
            >
              <X size={14} />
            </button>
          </div>

          <p className="text-xs text-muted-foreground mb-4" data-testid="text-readiness-detail">
            {status.detail}
          </p>

          {factors.length > 0 && (
            <div className="space-y-3">
              {factors.map((f) => {
                const barColor = f.value >= 70 ? "#10b981" : f.value >= 40 ? "#f59e0b" : "#ef4444";
                return (
                  <div key={f.name} data-testid={`readiness-factor-${f.name.toLowerCase().replace(/\s/g, '-')}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-foreground">{f.name}</span>
                      <span className="text-[10px] text-muted-foreground">{f.value}% · {f.weight} weight</span>
                    </div>
                    <ScoreBar value={f.value} color={barColor} />
                    <p className="text-[10px] text-muted-foreground mt-1">{getFactorTip(f.name, f.value)}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-border">
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              Your readiness score is a weighted combination of four factors: how well your retirement income covers expenses (40%), projected nest egg vs the 25× annual expenses target (30%), savings rate relative to spending (15%), and years until retirement (15%).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
