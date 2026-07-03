import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { usePortfolios } from "@/hooks/use-finance";
import {
  useWatchlist,
  useAddWatchlistItem,
  useDeleteWatchlistItem,
  useSignalRecommendations,
  useHoldingSignals,
  useSignalSettings,
  useUpdateSignalSettings,
  useUpdatePortfolioCash,
  useUpdatePortfolioMonitoring,
} from "@/hooks/use-signals";
import { useToast } from "@/hooks/use-toast";
import {
  Eye, Plus, Trash2, TrendingUp,
  Settings2, ChevronDown, ShieldAlert, Loader2, Info, Radar,
} from "lucide-react";

const FLAG_STYLES: Record<string, { label: string; color: string }> = {
  buy: { label: "Buy signal", color: "bg-emerald-500/10 text-emerald-600" },
  target_buy: { label: "Target buy hit", color: "bg-emerald-500/10 text-emerald-600" },
  sell: { label: "Sell signal", color: "bg-red-500/10 text-red-600" },
  trim: { label: "Take profit", color: "bg-amber-500/10 text-amber-600" },
  stop_loss: { label: "Stop loss", color: "bg-red-500/10 text-red-600" },
  target_sell: { label: "Target sell hit", color: "bg-amber-500/10 text-amber-600" },
};

export default function Signals() {
  const { toast } = useToast();
  const { data: portfolios = [] } = usePortfolios();
  const { data: watchlist = [], isLoading: loadingWatchlist } = useWatchlist();
  const { data: recs, isLoading: loadingRecs } = useSignalRecommendations();
  const { data: holdingSignals, isLoading: loadingHoldingSignals } = useHoldingSignals();
  const { data: settings } = useSignalSettings();
  const updateSettings = useUpdateSignalSettings();
  const addWatchlistItem = useAddWatchlistItem();
  const deleteWatchlistItem = useDeleteWatchlistItem();
  const updateCash = useUpdatePortfolioCash();
  const updateMonitoring = useUpdatePortfolioMonitoring();

  const [symbol, setSymbol] = useState("");
  const [targetBuyPrice, setTargetBuyPrice] = useState("");
  const [targetSellPrice, setTargetSellPrice] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cashDrafts, setCashDrafts] = useState<Record<number, string>>({});

  const handleAddWatchlist = () => {
    if (!symbol.trim()) return;
    addWatchlistItem.mutate(
      {
        symbol: symbol.toUpperCase(),
        targetBuyPrice: targetBuyPrice || undefined,
        targetSellPrice: targetSellPrice || undefined,
      } as any,
      {
        onSuccess: () => {
          toast({ title: `Added ${symbol.toUpperCase()} to watchlist` });
          setSymbol("");
          setTargetBuyPrice("");
          setTargetSellPrice("");
        },
        onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
      }
    );
  };

  const handleSaveCash = (portfolioId: number) => {
    const value = cashDrafts[portfolioId];
    if (value === undefined) return;
    updateCash.mutate(
      { id: portfolioId, availableCash: value },
      {
        onSuccess: () => toast({ title: "Available cash updated" }),
        onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
      }
    );
  };

  const handleToggleMonitor = (portfolioId: number, monitorSignals: boolean) => {
    updateMonitoring.mutate(
      { id: portfolioId, monitorSignals },
      {
        onSuccess: () => toast({ title: monitorSignals ? "Portfolio assigned to monitoring" : "Portfolio removed from monitoring" }),
        onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
      }
    );
  };

  const monitoredPortfolios = portfolios.filter((p: any) => p.monitorSignals);
  const totalAvailableCash = monitoredPortfolios.reduce((sum: number, p: any) => sum + Number(p.availableCash || 0), 0);

  return (
    <AppLayout>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Watchlist &amp; Signals</h1>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">Admin Preview</span>
            </div>
            <p className="text-muted-foreground mt-1">Monitor your holdings and cash for buy/sell points, based on transparent technical rules you control.</p>
          </div>
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            className="flex items-center gap-2 px-4 py-2 bg-muted hover:bg-muted/70 rounded-xl font-semibold text-sm transition-colors"
          >
            <Settings2 size={16} />
            Signal Thresholds
            <ChevronDown size={14} className={`transition-transform ${settingsOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 flex items-start gap-3">
          <Info size={16} className="text-amber-600 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
            These are educational, rule-based technical signals (moving-average crossovers, RSI, and % moves off your cost basis or a target price) — not financial advice, not a recommendation to buy or sell any security, and this app never places trades on your behalf. Verify independently before acting.
          </p>
        </div>

        {settingsOpen && settings && (
          <SignalSettingsPanel settings={settings} onSave={(data) => updateSettings.mutate({
            ...data,
            smaShortPeriod: Number(data.smaShortPeriod),
            smaLongPeriod: Number(data.smaLongPeriod),
            rsiPeriod: Number(data.rsiPeriod),
          }, {
            onSuccess: () => toast({ title: "Signal thresholds updated" }),
            onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
          })} saving={updateSettings.isPending} />
        )}

        {/* Monitored portfolios + available cash */}
        <div className="glass-panel p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-1">
            <Radar size={18} className="text-primary" />
            <h3 className="font-display font-bold text-lg">Monitored Portfolios</h3>
            <span className="ml-auto text-lg font-display font-bold text-primary">${totalAvailableCash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Assign which of your portfolios the Signals feature should watch. Only monitored portfolios have their holdings scanned for sell/trim signals and their cash counted toward buy suggestions.
          </p>
          {portfolios.length === 0 ? (
            <p className="text-sm text-muted-foreground">Create a portfolio on the Portfolio page first, then assign it here.</p>
          ) : (
            <div className="space-y-2">
              {portfolios.map((p: any) => (
                <div key={p.id} className="flex items-center gap-3">
                  <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!p.monitorSignals}
                      onChange={(e) => handleToggleMonitor(p.id, e.target.checked)}
                      disabled={updateMonitoring.isPending}
                      className="flex-shrink-0"
                    />
                    <span className="text-sm font-medium truncate">{p.name}</span>
                    {p.monitorSignals && (
                      <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 flex-shrink-0">Monitored</span>
                    )}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={String(p.availableCash ?? "0")}
                    value={cashDrafts[p.id] ?? ""}
                    onChange={(e) => setCashDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                    className="w-32 p-2 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm text-right"
                  />
                  <button
                    onClick={() => handleSaveCash(p.id)}
                    disabled={updateCash.isPending || cashDrafts[p.id] === undefined}
                    className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 transition-colors disabled:opacity-40"
                  >
                    Save
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Watchlist management */}
        <div className="glass-panel p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-4">
            <Eye size={18} className="text-primary" />
            <h3 className="font-display font-bold text-lg">Watchlist</h3>
            <span className="text-xs text-muted-foreground">Candidate symbols monitored for buy opportunities</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
            <input
              type="text"
              placeholder="Symbol (AAPL)"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && handleAddWatchlist()}
              className="p-2 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm font-mono"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Target buy $ (optional)"
              value={targetBuyPrice}
              onChange={(e) => setTargetBuyPrice(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddWatchlist()}
              className="p-2 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Target sell $ (optional)"
              value={targetSellPrice}
              onChange={(e) => setTargetSellPrice(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddWatchlist()}
              className="p-2 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm"
            />
            <button
              onClick={handleAddWatchlist}
              disabled={addWatchlistItem.isPending || !symbol.trim()}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <Plus size={16} /> Add
            </button>
          </div>
          {loadingWatchlist ? (
            <div className="flex justify-center py-4"><Loader2 className="animate-spin text-muted-foreground" size={20} /></div>
          ) : watchlist.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No candidates yet. Add a symbol above to start monitoring it for buy signals.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {watchlist.map((w: any) => (
                <div key={w.id} className="flex items-center gap-2 px-3 py-1.5 bg-muted/60 rounded-full text-sm">
                  <span className="font-mono font-bold">{w.symbol}</span>
                  {w.targetBuyPrice && <span className="text-xs text-emerald-600">buy ≤ ${Number(w.targetBuyPrice).toFixed(2)}</span>}
                  {w.targetSellPrice && <span className="text-xs text-amber-600">sell ≥ ${Number(w.targetSellPrice).toFixed(2)}</span>}
                  <button onClick={() => deleteWatchlistItem.mutate(w.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Buy recommendations */}
        <div className="glass-panel p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={18} className="text-emerald-500" />
            <h3 className="font-display font-bold text-lg">Buy Candidates</h3>
          </div>
          {monitoredPortfolios.length === 0 && (
            <p className="text-xs text-muted-foreground mb-3">No portfolios assigned — suggested dollar allocations will show as $0 until you check a portfolio under "Monitored Portfolios" above.</p>
          )}
          {loadingRecs ? (
            <div className="flex justify-center py-6"><Loader2 className="animate-spin text-muted-foreground" size={20} /></div>
          ) : !recs || recs.candidates.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No candidates evaluated yet — add symbols to your watchlist above.</p>
          ) : (
            <div className="space-y-3">
              {recs.candidates
                .slice()
                .sort((a: any, b: any) => b.flags.length - a.flags.length)
                .map((c: any) => (
                  <div key={c.symbol} className="p-4 bg-muted/40 rounded-xl border border-border/40">
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-lg">{c.symbol}</span>
                        <span className="text-sm text-muted-foreground">${c.price.toFixed(2)}</span>
                      </div>
                      {c.suggestedAllocation > 0 && (
                        <span className="text-sm font-bold text-emerald-600" data-testid={`text-allocation-${c.symbol}`}>
                          Suggested: ${c.suggestedAllocation.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </span>
                      )}
                    </div>
                    {c.flags.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No active buy signal right now.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {c.flags.map((f: any, i: number) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full flex-shrink-0 mt-0.5 ${FLAG_STYLES[f.type]?.color || "bg-muted"}`}>
                              {FLAG_STYLES[f.type]?.label || f.type}
                            </span>
                            <p className="text-xs text-foreground leading-relaxed">{f.reason}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Holding signals */}
        <div className="glass-panel p-6 rounded-2xl">
          <div className="flex items-center gap-2 mb-4">
            <ShieldAlert size={18} className="text-amber-500" />
            <h3 className="font-display font-bold text-lg">Holdings — Sell / Trim Signals</h3>
          </div>
          {loadingHoldingSignals ? (
            <div className="flex justify-center py-6"><Loader2 className="animate-spin text-muted-foreground" size={20} /></div>
          ) : monitoredPortfolios.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No portfolios assigned yet — check a portfolio above under "Monitored Portfolios" to start scanning its holdings.</p>
          ) : !holdingSignals || holdingSignals.holdings.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No holdings to monitor yet in your assigned portfolios — add stocks on the Portfolio page.</p>
          ) : (
            <div className="space-y-3">
              {holdingSignals.holdings.map((h: any) => (
                <div key={h.holdingId} className="p-4 bg-muted/40 rounded-xl border border-border/40">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-lg">{h.symbol}</span>
                      <span className="text-sm text-muted-foreground">${h.currentPrice.toFixed(2)} · {h.portfolioName}</span>
                    </div>
                    <span className={`text-sm font-bold ${h.currentPrice >= h.costBasis ? "text-emerald-600" : "text-red-500"}`}>
                      {(((h.currentPrice - h.costBasis) / h.costBasis) * 100).toFixed(1)}%
                    </span>
                  </div>
                  {h.flags.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No active sell/trim signal right now.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {h.flags.map((f: any, i: number) => (
                        <div key={i} className="flex items-start gap-2">
                          <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full flex-shrink-0 mt-0.5 ${FLAG_STYLES[f.type]?.color || "bg-muted"}`}>
                            {FLAG_STYLES[f.type]?.label || f.type}
                          </span>
                          <p className="text-xs text-foreground leading-relaxed">{f.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function SignalSettingsPanel({ settings, onSave, saving }: { settings: any; onSave: (data: any) => void; saving: boolean }) {
  const [form, setForm] = useState({
    smaShortPeriod: String(settings.smaShortPeriod),
    smaLongPeriod: String(settings.smaLongPeriod),
    rsiPeriod: String(settings.rsiPeriod),
    rsiOverbought: String(settings.rsiOverbought),
    rsiOversold: String(settings.rsiOversold),
    trimGainPct: String(settings.trimGainPct),
    stopLossPct: String(settings.stopLossPct),
    emailNotifications: settings.emailNotifications,
  });

  const field = (key: keyof typeof form, label: string, step = "1") => (
    <div>
      <label className="text-[10px] font-bold uppercase text-muted-foreground">{label}</label>
      <input
        type="number"
        step={step}
        value={form[key] as string}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        className="w-full p-2 mt-1 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm"
      />
    </div>
  );

  return (
    <div className="glass-panel p-6 rounded-2xl">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
        {field("smaShortPeriod", "Short SMA (days)")}
        {field("smaLongPeriod", "Long SMA (days)")}
        {field("rsiPeriod", "RSI period (days)")}
        {field("rsiOverbought", "RSI overbought", "0.1")}
        {field("rsiOversold", "RSI oversold", "0.1")}
        {field("trimGainPct", "Take-profit trigger (% gain)", "0.1")}
        {field("stopLossPct", "Stop-loss trigger (% loss)", "0.1")}
      </div>
      <label className="flex items-center gap-2 mb-4 text-sm">
        <input
          type="checkbox"
          checked={form.emailNotifications}
          onChange={(e) => setForm((f) => ({ ...f, emailNotifications: e.target.checked }))}
        />
        Email me when a new signal fires
      </label>
      <button
        onClick={() => onSave(form)}
        disabled={saving}
        className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save Thresholds"}
      </button>
    </div>
  );
}
