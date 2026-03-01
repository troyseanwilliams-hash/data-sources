import { ReactNode, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HelpCircle } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: { value: number; label: string };
  delay?: number;
  tooltip?: string;
}

export function StatCard({ title, value, icon, trend, delay = 0, tooltip }: StatCardProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: "easeOut" }}
      className="bg-card border border-border/50 rounded-2xl p-6 shadow-sm hover:shadow-lg transition-all duration-300 relative"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
          {tooltip && (
            <button
              type="button"
              data-testid={`button-tooltip-${title.toLowerCase().replace(/\s+/g, '-')}`}
              className="text-muted-foreground/60 hover:text-primary transition-colors"
              onClick={() => setShowTooltip(!showTooltip)}
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              aria-label="More info"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
          {icon}
        </div>
      </div>
      <AnimatePresence>
        {showTooltip && tooltip && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute left-4 right-4 top-[3.2rem] z-10 bg-popover border border-border rounded-lg p-3 shadow-md text-xs text-muted-foreground leading-relaxed"
            data-testid={`text-tooltip-${title.toLowerCase().replace(/\s+/g, '-')}`}
          >
            {tooltip}
          </motion.div>
        )}
      </AnimatePresence>
      
      <div className="mt-4">
        <span className="text-3xl font-display font-bold text-foreground tracking-tight">
          {value}
        </span>
      </div>
      
      {trend && (
        <div className="mt-2 flex items-center gap-2 text-sm">
          <span className={`font-medium ${trend.value >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
            {trend.value >= 0 ? "+" : ""}{trend.value}%
          </span>
          <span className="text-muted-foreground">{trend.label}</span>
        </div>
      )}
    </motion.div>
  );
}
