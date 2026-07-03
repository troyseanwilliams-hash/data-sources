import { useState, useRef, useEffect } from "react";
import { Bell, TrendingUp, TrendingDown, Check } from "lucide-react";
import { useSignalAlerts, useMarkAlertRead, useMarkAllAlertsRead } from "@/hooks/use-signals";

const SIGNAL_LABELS: Record<string, string> = {
  buy: "Buy signal",
  target_buy: "Target buy hit",
  sell: "Sell signal",
  trim: "Take profit",
  stop_loss: "Stop loss",
  target_sell: "Target sell hit",
};

const BUY_TYPES = new Set(["buy", "target_buy"]);

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: alerts = [] } = useSignalAlerts();
  const markRead = useMarkAlertRead();
  const markAllRead = useMarkAllAlertsRead();

  const unread = alerts.filter((a: any) => !a.read);
  const activeSorted = [...alerts].sort((a: any, b: any) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime()).slice(0, 20);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="hidden sm:flex p-2 text-muted-foreground hover:text-foreground transition-colors relative"
        data-testid="button-notification-bell"
      >
        <Bell size={20} />
        {unread.length > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-[16px] rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center px-0.5 border-2 border-background">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 max-h-[420px] overflow-y-auto glass-panel rounded-2xl border border-border/50 shadow-xl z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/30 sticky top-0 bg-background/95 backdrop-blur">
            <span className="text-sm font-bold">Signal Alerts</span>
            {unread.length > 0 && (
              <button
                onClick={() => markAllRead.mutate()}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                <Check size={12} /> Mark all read
              </button>
            )}
          </div>
          {activeSorted.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8 px-4">No signal alerts yet. Add symbols to your watchlist to start monitoring.</p>
          ) : (
            <div className="divide-y divide-border/30">
              {activeSorted.map((a: any) => {
                const isBuy = BUY_TYPES.has(a.signalType);
                return (
                  <div
                    key={a.id}
                    onClick={() => !a.read && markRead.mutate(a.id)}
                    className={`px-4 py-3 cursor-pointer transition-colors hover:bg-muted/40 ${!a.read ? "bg-primary/5" : ""}`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {isBuy ? <TrendingUp size={13} className="text-emerald-500" /> : <TrendingDown size={13} className="text-amber-500" />}
                      <span className="font-mono font-bold text-sm">{a.symbol}</span>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground ml-auto">{SIGNAL_LABELS[a.signalType] || a.signalType}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{a.reason}</p>
                    <p className="text-[10px] text-muted-foreground mt-1">{new Date(a.triggeredAt).toLocaleString()}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
