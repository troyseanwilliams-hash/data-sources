import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface StockQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
}

export function StockTicker() {
  const { data: quotes = [], isLoading } = useQuery<StockQuote[]>({
    queryKey: ["/api/portfolios/ticker-quotes"],
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  if (isLoading || quotes.length === 0) return null;

  const tickerItems = [...quotes, ...quotes];

  return (
    <div className="w-full overflow-hidden bg-card/50 backdrop-blur-sm border-b border-border" data-testid="stock-ticker">
      <div className="flex animate-ticker whitespace-nowrap py-2">
        {tickerItems.map((q, i) => (
          <div
            key={`${q.symbol}-${i}`}
            className="inline-flex items-center gap-2 px-5 shrink-0"
            data-testid={`ticker-item-${q.symbol}-${i}`}
          >
            <span className="font-mono font-bold text-sm text-foreground">{q.symbol}</span>
            <span className="text-sm text-muted-foreground">${q.price.toFixed(2)}</span>
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                q.change > 0
                  ? "text-emerald-500"
                  : q.change < 0
                  ? "text-red-500"
                  : "text-muted-foreground"
              }`}
            >
              {q.change > 0 ? (
                <TrendingUp size={12} />
              ) : q.change < 0 ? (
                <TrendingDown size={12} />
              ) : (
                <Minus size={12} />
              )}
              {q.change >= 0 ? "+" : ""}
              {q.change.toFixed(2)} ({q.changePercent >= 0 ? "+" : ""}
              {q.changePercent.toFixed(2)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
