import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Minus, RefreshCw } from "lucide-react";
import { useState, useEffect } from "react";

interface MarketIndex {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
}

export function MarketIndexCards({ className = "" }: { className?: string }) {
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [flash, setFlash] = useState(false);

  const { data: indexes = [], isFetching } = useQuery<MarketIndex[]>({
    queryKey: ["/api/market-indexes"],
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (indexes.length > 0) {
      setLastUpdated(new Date());
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 600);
      return () => clearTimeout(t);
    }
  }, [indexes]);

  if (indexes.length === 0) return null;

  const timeStr = lastUpdated
    ? lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : null;

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Live Market Data</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {isFetching && <RefreshCw size={11} className="animate-spin" />}
          {timeStr && <span data-testid="market-last-updated">Updated {timeStr}</span>}
        </div>
      </div>
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 transition-opacity duration-300 ${flash ? "opacity-75" : "opacity-100"}`}
        data-testid="market-indexes-grid"
      >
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
            <p className="text-lg font-bold font-display text-foreground">
              ${idx.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-xs font-semibold ${idx.change >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                {idx.change >= 0 ? "+" : ""}{idx.change.toFixed(2)}
              </span>
              <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${idx.changePercent >= 0 ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"}`}>
                {idx.changePercent >= 0 ? "+" : ""}{idx.changePercent.toFixed(2)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
