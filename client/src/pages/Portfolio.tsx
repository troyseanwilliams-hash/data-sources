import { useState, Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { usePortfolios, useCreatePortfolio, useUpdatePortfolio, useDeletePortfolio, useHoldings, useAddHolding, useUpdateHolding, useDeleteHolding, useRefreshPrices } from "@/hooks/use-finance";
import { useToast } from "@/hooks/use-toast";
import { useTier } from "@/hooks/use-tier";
import { TierGate, TierBadge } from "@/components/ui/TierGate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Plus, Trash2, RefreshCw, TrendingUp, TrendingDown, Eye, DollarSign, ToggleLeft, ToggleRight, HelpCircle, Sparkles, Shield, BarChart3, Loader2, ChevronDown, Pencil, Check, X, Lock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MarketIndexCards } from "@/components/MarketIndexCards";

const TAX_TYPE_LABELS: Record<string, string> = {
  "pre-tax": "Pre-Tax",
  "roth": "Roth",
  "taxable": "Taxable",
};

const TAX_TYPE_STYLES: Record<string, string> = {
  "pre-tax": "bg-amber-500/10 text-amber-600",
  "roth": "bg-sky-500/10 text-sky-600",
  "taxable": "bg-violet-500/10 text-violet-600",
};

export default function Portfolio() {
  const { data: portfolios = [], isLoading } = usePortfolios();
  const { data: quotes = [] } = useQuery<any[]>({ queryKey: ["/api/portfolios/ticker-quotes"] });
  const createPortfolio = useCreatePortfolio();
  const updatePortfolio = useUpdatePortfolio();
  const deletePortfolio = useDeletePortfolio();
  const refreshPrices = useRefreshPrices();
  const { toast } = useToast();
  const { isFree, isPlusOrHigher, features } = useTier();

  const [newPortfolioName, setNewPortfolioName] = useState("");
  const [selectedPortfolioId, setSelectedPortfolioId] = useState<number | null>(null);
  const [newPortfolioTaxType, setNewPortfolioTaxType] = useState("pre-tax");

  const maxPortfolios = features?.maxPortfolios ?? 1;
  const atPortfolioLimit = isFree && portfolios.length >= maxPortfolios;

  const handleCreatePortfolio = () => {
    if (!newPortfolioName.trim()) return;
    createPortfolio.mutate(
      { name: newPortfolioName.trim(), includeInNetWorth: true, taxType: newPortfolioTaxType },
      {
        onSuccess: () => {
          setNewPortfolioName("");
          setNewPortfolioTaxType("pre-tax");
          toast({ title: "Portfolio created" });
        },
        onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
      }
    );
  };

  const handleToggleNetWorth = (id: number, current: boolean) => {
    updatePortfolio.mutate(
      { id, includeInNetWorth: !current },
      {
        onSuccess: () => toast({ title: !current ? "Included in net worth" : "Switched to watch list" }),
      }
    );
  };

  const handleRefreshPrices = () => {
    refreshPrices.mutate(undefined, {
      onSuccess: (data: any) => toast({ title: `Updated ${data.updated} stock price(s)` }),
      onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
    });
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-full min-h-[60vh]">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-8">
        <MarketIndexCards className="mb-2" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-display font-bold text-foreground tracking-tight" data-testid="text-portfolio-title">Stock Portfolio</h1>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="text-muted-foreground/60 hover:text-primary transition-colors" data-testid="button-tooltip-portfolio">
                    <HelpCircle className="w-5 h-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-[300px] text-xs leading-relaxed">
                  You can leave Current Retirement Savings at $0 and manage your own portfolio here, enter your total balance on the Profile page, or use a combination of both.
                </TooltipContent>
              </Tooltip>
            </div>
            <p className="text-muted-foreground mt-1">Track your investments and include them in your net worth.</p>
          </div>
          <button
            onClick={handleRefreshPrices}
            disabled={refreshPrices.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
            data-testid="button-refresh-prices"
          >
            <RefreshCw size={16} className={refreshPrices.isPending ? "animate-spin" : ""} />
            Refresh All Prices
          </button>
        </div>

        {atPortfolioLimit ? (
          <TierGate
            requiredTier="plus"
            featureName="Multiple Portfolios"
            description="Free accounts support 1 portfolio with up to 10 holdings. Upgrade to Plus for unlimited portfolios and holdings."
          >
            {/* gate blocks children — nothing shown here */}
            <></>
          </TierGate>
        ) : (
          <div className="glass-panel p-4 rounded-2xl">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="New portfolio name..."
                value={newPortfolioName}
                onChange={(e) => setNewPortfolioName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCreatePortfolio()}
                className="flex-1 p-3 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-sm"
                data-testid="input-portfolio-name"
              />
              <div className="flex gap-3">
                <select
                  value={newPortfolioTaxType}
                  onChange={(e) => setNewPortfolioTaxType(e.target.value)}
                  className="flex-1 sm:flex-none p-3 bg-muted rounded-xl border-none focus:ring-2 focus:ring-primary text-sm"
                  data-testid="select-portfolio-tax-type"
                >
                  <option value="pre-tax">Pre-Tax</option>
                  <option value="roth">Roth (Post-Tax)</option>
                  <option value="taxable">Taxable</option>
                </select>
                <button
                  onClick={handleCreatePortfolio}
                  disabled={createPortfolio.isPending || !newPortfolioName.trim()}
                  className="px-5 py-3 bg-primary text-primary-foreground rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
                  data-testid="button-create-portfolio"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {portfolios.length === 0 ? (
          <div className="glass-panel p-12 rounded-2xl text-center">
            <Briefcase className="mx-auto mb-4 opacity-30" size={48} />
            <p className="text-muted-foreground">No portfolios yet. Create one above to start tracking stocks.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {portfolios.map((portfolio: any) => (
              <PortfolioCard
                key={portfolio.id}
                portfolio={portfolio}
                quotes={quotes}
                isSelected={selectedPortfolioId === portfolio.id}
                onSelect={() => setSelectedPortfolioId(selectedPortfolioId === portfolio.id ? null : portfolio.id)}
                onToggleNetWorth={() => handleToggleNetWorth(portfolio.id, portfolio.includeInNetWorth)}
                onUpdateTaxType={(taxType: string) => {
                  updatePortfolio.mutate(
                    { id: portfolio.id, taxType },
                    { onSuccess: () => toast({ title: `Tax type set to ${TAX_TYPE_LABELS[taxType] || taxType}` }) }
                  );
                }}
                onDelete={() => {
                  deletePortfolio.mutate(portfolio.id, {
                    onSuccess: () => {
                      if (selectedPortfolioId === portfolio.id) setSelectedPortfolioId(null);
                      toast({ title: "Portfolio deleted" });
                    },
                  });
                }}
              />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function PortfolioCard({
  portfolio,
  quotes,
  isSelected,
  onSelect,
  onToggleNetWorth,
  onUpdateTaxType,
  onDelete,
}: {
  portfolio: any;
  quotes: any[];
  isSelected: boolean;
  onSelect: () => void;
  onToggleNetWorth: () => void;
  onUpdateTaxType: (taxType: string) => void;
  onDelete: () => void;
}) {
  const { data: holdings = [], isLoading } = useHoldings(portfolio.id);
  const addHolding = useAddHolding();
  const updateHolding = useUpdateHolding();
  const deleteHolding = useDeleteHolding();
  const { toast } = useToast();
  const { isPlusOrHigher, isFree, features } = useTier();

  const [symbol, setSymbol] = useState("");
  const [shares, setShares] = useState("");
  const [costBasis, setCostBasis] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editSymbol, setEditSymbol] = useState("");
  const [editShares, setEditShares] = useState("");
  const [editCostBasis, setEditCostBasis] = useState("");
  const [analysis, setAnalysis] = useState<any>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisOpen, setAnalysisOpen] = useState(true);
  const [showAnalysisGate, setShowAnalysisGate] = useState(false);

  const maxHoldings = features?.maxHoldingsPerPortfolio ?? 10;
  const atHoldingsLimit = isFree && holdings.length >= maxHoldings;

  const startEditing = (h: any) => {
    setEditingId(h.id);
    setEditSymbol(h.symbol);
    setEditShares(String(Number(h.shares)));
    setEditCostBasis(String(Number(h.costBasis)));
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  const isValidEditing =
    editSymbol.trim().length > 0 &&
    editShares !== "" && Number(editShares) > 0 &&
    editCostBasis !== "" && Number(editCostBasis) >= 0;

  const saveEditing = () => {
    if (!editSymbol.trim() || !editShares || Number(editShares) <= 0 || editCostBasis === "" || Number(editCostBasis) < 0) return;
    updateHolding.mutate(
      { id: editingId!, symbol: editSymbol.trim().toUpperCase(), shares: editShares, costBasis: editCostBasis },
      {
        onSuccess: () => {
          toast({ title: `Updated ${editSymbol.toUpperCase()}` });
          setEditingId(null);
        },
        onError: (err: any) => {
          toast({ title: "Update failed", description: err?.message || "Please try again", variant: "destructive" });
        },
      }
    );
  };

  const handleAnalyze = async () => {
    // If free tier, show the upgrade gate instead of calling the API
    if (!isPlusOrHigher) {
      setShowAnalysisGate(true);
      return;
    }
    setAnalysisLoading(true);
    setAnalysisError(null);
    setShowAnalysisGate(false);
    try {
      const res = await fetch(`/api/portfolios/${portfolio.id}/analyze`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const data = await res.json();
        // Backend tier check — show gate UI instead of error toast
        if (res.status === 403 && data.requiredTier) {
          setShowAnalysisGate(true);
          return;
        }
        throw new Error(data.message || "Analysis failed");
      }
      const data = await res.json();
      setAnalysis(data);
      setShowAnalysisGate(false);
    } catch (e: any) {
      setAnalysisError(e.message || "Something went wrong");
      toast({ title: "Analysis Error", description: e.message, variant: "destructive" });
    } finally {
      setAnalysisLoading(false);
    }
  };

  const totalValue = holdings.reduce((sum: number, h: any) => sum + Number(h.shares) * Number(h.currentPrice), 0);
  const totalCost = holdings.reduce((sum: number, h: any) => sum + Number(h.shares) * Number(h.costBasis), 0);
  const totalGain = totalValue - totalCost;
  const totalGainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : 0;

  const quoteMap = new Map(quotes.map((q: any) => [q.symbol, q]));
  let dailyReturn = 0;
  let prevTotalValue = 0;
  holdings.forEach((h: any) => {
    const q = quoteMap.get(h.symbol.toUpperCase());
    const numShares = Number(h.shares);
    if (q && typeof q.change === "number") {
      dailyReturn += q.change * numShares;
      prevTotalValue += q.previousClose * numShares;
    } else {
      prevTotalValue += Number(h.currentPrice) * numShares;
    }
  });
  const dailyReturnPct = prevTotalValue > 0 ? (dailyReturn / prevTotalValue) * 100 : 0;

  const isValidAddHolding =
    symbol.trim().length > 0 &&
    shares !== "" && Number(shares) > 0 &&
    costBasis !== "" && Number(costBasis) >= 0;

  const handleAddHolding = () => {
    if (!isValidAddHolding) return;
    addHolding.mutate(
      { portfolioId: portfolio.id, symbol: symbol.toUpperCase(), shares, costBasis },
      {
        onSuccess: (data: any) => {
          const addedSymbol = symbol.toUpperCase();
          setSymbol("");
          setShares("");
          setCostBasis("");
          if (data && Number(data.currentPrice) === 0) {
            toast({
              title: `Added ${addedSymbol}`,
              description: "Couldn't find a live price for this symbol — double-check the ticker. You can refresh prices later.",
            });
          } else {
            toast({ title: `Added ${addedSymbol}` });
          }
        },
        onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
      }
    );
  };

  const oldestUpdate = holdings.length > 0
    ? new Date(Math.min(...holdings.map((h: any) => new Date(h.lastUpdated).getTime()))).toLocaleString()
    : null;

  return (
    <Card className="glass-panel border-border/50 rounded-2xl overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 cursor-pointer" onClick={onSelect} data-testid={`button-select-portfolio-${portfolio.id}`}>
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Briefcase size={20} className="text-primary" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-lg font-display" data-testid={`text-portfolio-name-${portfolio.id}`}>{portfolio.name}</CardTitle>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${portfolio.includeInNetWorth ? 'bg-emerald-500/10 text-emerald-600' : 'bg-muted text-muted-foreground'}`}>
                  {portfolio.includeInNetWorth ? "In Net Worth" : "Watch List"}
                </span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${TAX_TYPE_STYLES[portfolio.taxType] || TAX_TYPE_STYLES["pre-tax"]}`} data-testid={`badge-tax-type-${portfolio.id}`}>
                  {TAX_TYPE_LABELS[portfolio.taxType] || "Pre-Tax"}
                </span>
                {oldestUpdate && <span className="text-[10px] text-muted-foreground hidden sm:inline">Updated: {oldestUpdate}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleAnalyze}
              disabled={analysisLoading || holdings.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-primary/30 text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
              title={isPlusOrHigher ? "AI Portfolio Analysis" : "Upgrade to Plus for AI Analysis"}
              data-testid={`button-analyze-portfolio-${portfolio.id}`}
            >
              {analysisLoading ? <Loader2 size={14} className="animate-spin" /> : isPlusOrHigher ? <Sparkles size={14} /> : <Lock size={14} />}
              {analysisLoading ? "Analyzing..." : "Analyze"}
            </button>
            <select
              value={portfolio.taxType || "pre-tax"}
              onChange={(e) => onUpdateTaxType(e.target.value)}
              className="px-2 py-1.5 text-xs bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary"
              title="Tax treatment"
              data-testid={`select-tax-type-${portfolio.id}`}
            >
              <option value="pre-tax">Pre-Tax</option>
              <option value="roth">Roth</option>
              <option value="taxable">Taxable</option>
            </select>
            <button
              onClick={onToggleNetWorth}
              className="p-2 text-muted-foreground hover:text-primary transition-colors"
              title={portfolio.includeInNetWorth ? "Switch to Watch List" : "Include in Net Worth"}
              data-testid={`button-toggle-networth-${portfolio.id}`}
            >
              {portfolio.includeInNetWorth ? <ToggleRight size={24} className="text-emerald-500" /> : <ToggleLeft size={24} />}
            </button>
            <button onClick={onDelete} className="p-2 text-muted-foreground hover:text-destructive transition-colors" data-testid={`button-delete-portfolio-${portfolio.id}`}>
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-4 p-3 bg-muted/50 rounded-xl">
          <div>
            <p className="text-xs text-muted-foreground">Total Value</p>
            <p className="text-lg font-bold font-display" data-testid={`text-portfolio-value-${portfolio.id}`}>${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Gain/Loss</p>
            <p className={`text-lg font-bold font-display flex items-center gap-1 ${totalGain >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
              {totalGain >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              ${Math.abs(totalGain).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Return</p>
            <p className={`text-lg font-bold font-display ${totalGainPct >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
              {totalGainPct >= 0 ? '+' : ''}{totalGainPct.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Daily Return</p>
            <p className={`text-lg font-bold font-display flex items-center gap-1 ${dailyReturn >= 0 ? 'text-emerald-500' : 'text-red-500'}`} data-testid={`text-daily-return-${portfolio.id}`}>
              {dailyReturn >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              {dailyReturn >= 0 ? '+' : '-'}${Math.abs(dailyReturn).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Daily %</p>
            <p className={`text-lg font-bold font-display ${dailyReturnPct >= 0 ? 'text-emerald-500' : 'text-red-500'}`} data-testid={`text-daily-pct-${portfolio.id}`}>
              {dailyReturnPct >= 0 ? '+' : ''}{dailyReturnPct.toFixed(2)}%
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input
            type="text"
            placeholder="Symbol (AAPL)"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && handleAddHolding()}
            maxLength={10}
            className="p-2 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm font-mono"
            data-testid={`input-symbol-${portfolio.id}`}
          />
          <input
            type="number"
            placeholder="Shares"
            value={shares}
            onChange={(e) => setShares(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddHolding()}
            min="0"
            step="any"
            className="p-2 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm"
            data-testid={`input-shares-${portfolio.id}`}
          />
          <input
            type="number"
            placeholder="Cost/share"
            value={costBasis}
            onChange={(e) => setCostBasis(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddHolding()}
            min="0"
            step="0.01"
            className="p-2 bg-muted rounded-lg border-none focus:ring-2 focus:ring-primary text-sm"
            data-testid={`input-cost-basis-${portfolio.id}`}
          />
          <button
            onClick={handleAddHolding}
            disabled={addHolding.isPending || !isValidAddHolding || atHoldingsLimit}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
            data-testid={`button-add-holding-${portfolio.id}`}
          >
            {addHolding.isPending ? "..." : "Add"}
          </button>
        </div>

        {atHoldingsLimit && (
          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-400">
              <Lock size={14} />
              <span>Free plan limit: {maxHoldings} holdings per portfolio.</span>
            </div>
            <a href="/pricing" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap">
              Upgrade to Plus →
            </a>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-4">
            <div className="w-6 h-6 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
          </div>
        ) : holdings.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground text-sm">
            <Eye className="mx-auto mb-2 opacity-30" size={24} />
            No holdings yet. Add a stock above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-xs text-muted-foreground uppercase">
                  <th className="text-left py-2 px-2">Symbol</th>
                  <th className="text-right py-2 px-2 hidden sm:table-cell">Shares</th>
                  <th className="text-right py-2 px-2 hidden sm:table-cell">Cost Basis</th>
                  <th className="text-right py-2 px-2">Price</th>
                  <th className="text-right py-2 px-2">Value</th>
                  <th className="text-right py-2 px-2">Gain/Loss</th>
                  <th className="text-right py-2 px-2"></th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((h: any) => {
                  const isEditing = editingId === h.id;
                  const displayShares = isEditing ? Number(editShares) : Number(h.shares);
                  const displayCost = isEditing ? Number(editCostBasis) : Number(h.costBasis);
                  const value = displayShares * Number(h.currentPrice);
                  const cost = displayShares * displayCost;
                  const gain = value - cost;
                  const gainPct = cost > 0 ? (gain / cost) * 100 : 0;
                  return isEditing ? (
                      <Fragment key={h.id}>
                        <tr className="border-b border-border/10 bg-primary/5" data-testid={`row-holding-${h.id}`}>
                          <td className="py-3 px-2 font-mono font-bold text-primary" data-testid={`text-holding-symbol-${h.id}`}>
                            <input
                              type="text"
                              value={editSymbol}
                              onChange={(e) => setEditSymbol(e.target.value.toUpperCase())}
                              className="w-20 px-1.5 py-1 rounded border border-border bg-background font-mono font-bold text-primary text-sm"
                              data-testid={`input-edit-symbol-${h.id}`}
                            />
                          </td>
                          <td className="py-3 px-2 text-right hidden sm:table-cell">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={editShares}
                              onChange={(e) => setEditShares(e.target.value)}
                              className="w-24 px-1.5 py-1 rounded border border-border bg-background text-right text-sm"
                              data-testid={`input-edit-shares-${h.id}`}
                            />
                          </td>
                          <td className="py-3 px-2 text-right hidden sm:table-cell">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={editCostBasis}
                              onChange={(e) => setEditCostBasis(e.target.value)}
                              className="w-24 px-1.5 py-1 rounded border border-border bg-background text-right text-sm"
                              data-testid={`input-edit-cost-basis-${h.id}`}
                            />
                          </td>
                          <td className="py-3 px-2 text-right font-semibold">${Number(h.currentPrice).toFixed(2)}</td>
                          <td className="py-3 px-2 text-right font-semibold">${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className={`py-3 px-2 text-right font-semibold ${gain >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                            {gainPct >= 0 ? '+' : ''}{gainPct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-2 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={saveEditing}
                                disabled={updateHolding.isPending || !isValidEditing}
                                className="p-1 text-emerald-500 hover:text-emerald-400 transition-colors disabled:opacity-40"
                                data-testid={`button-save-holding-${h.id}`}
                              >
                                <Check size={14} />
                              </button>
                              <button
                                onClick={cancelEditing}
                                className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                                data-testid={`button-cancel-edit-${h.id}`}
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        <tr className="sm:hidden border-b border-border/30 bg-primary/5">
                          <td colSpan={7} className="px-2 pb-3 pt-1">
                            <div className="flex items-center gap-3">
                              <div className="flex-1">
                                <label className="text-[10px] uppercase text-muted-foreground font-medium">Qty</label>
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={editShares}
                                  onChange={(e) => setEditShares(e.target.value)}
                                  className="w-full px-2 py-1.5 rounded border border-border bg-background text-sm"
                                  data-testid={`input-edit-shares-mobile-${h.id}`}
                                />
                              </div>
                              <div className="flex-1">
                                <label className="text-[10px] uppercase text-muted-foreground font-medium">Purchase Price</label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={editCostBasis}
                                  onChange={(e) => setEditCostBasis(e.target.value)}
                                  className="w-full px-2 py-1.5 rounded border border-border bg-background text-sm"
                                  data-testid={`input-edit-cost-basis-mobile-${h.id}`}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    ) : (
                      <Fragment key={h.id}>
                      <tr className="border-b border-border/30 sm:border-b hover:bg-muted/30 transition-colors" data-testid={`row-holding-${h.id}`}>
                        <td className="py-3 px-2 font-mono font-bold text-primary" data-testid={`text-holding-symbol-${h.id}`}>{h.symbol}</td>
                        <td className="py-3 px-2 text-right hidden sm:table-cell">{Number(h.shares).toLocaleString()}</td>
                        <td className="py-3 px-2 text-right hidden sm:table-cell">${Number(h.costBasis).toFixed(2)}</td>
                        <td className="py-3 px-2 text-right font-semibold">${Number(h.currentPrice).toFixed(2)}</td>
                        <td className="py-3 px-2 text-right font-semibold">${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className={`py-3 px-2 text-right font-semibold ${gain >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                          {gainPct >= 0 ? '+' : ''}{gainPct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-2 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => startEditing(h)}
                              className="p-1 text-muted-foreground hover:text-primary transition-colors"
                              data-testid={`button-edit-holding-${h.id}`}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => deleteHolding.mutate(h.id, { onSuccess: () => toast({ title: `Removed ${h.symbol}` }) })}
                              className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                              data-testid={`button-delete-holding-${h.id}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {(() => {
                        const q = quoteMap.get(h.symbol.toUpperCase());
                        const numShares = Number(h.shares);
                        const hDailyReturn = q && typeof q.change === "number" ? q.change * numShares : 0;
                        const hPrevValue = q ? (q as any).previousClose * numShares : value;
                        const hDailyPct = hPrevValue > 0 ? (hDailyReturn / hPrevValue) * 100 : 0;
                        return (
                          <tr className="sm:hidden border-b border-border/30" data-testid={`row-holding-mobile-detail-${h.id}`}>
                            <td colSpan={7} className="px-2 pb-2.5 pt-0.5">
                              <div className="flex items-center gap-4 text-xs">
                                <div>
                                  <span className="text-muted-foreground mr-1">Daily:</span>
                                  <span className={`font-semibold ${hDailyReturn >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                    {hDailyReturn >= 0 ? '+' : ''}{hDailyReturn.toFixed(2)} ({hDailyPct >= 0 ? '+' : ''}{hDailyPct.toFixed(2)}%)
                                  </span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground mr-1">Total:</span>
                                  <span className={`font-semibold ${gain >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                    {gain >= 0 ? '+' : '-'}${Math.abs(gain).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({gainPct >= 0 ? '+' : ''}{gainPct.toFixed(1)}%)
                                  </span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })()}
                      </Fragment>
                    );
                })}
              </tbody>
            </table>
          </div>
        )}

        {showAnalysisGate && (
          <div className="mt-4">
            <TierGate
              requiredTier="plus"
              featureName="AI Portfolio Analysis"
              description="Get an AI-powered risk score, letter grade, target allocation comparison, and personalized observations — all calibrated to your retirement timeline."
            >
              <></>
            </TierGate>
          </div>
        )}

        {analysisLoading && !analysis && (
          <div className="mt-4 p-6 bg-muted/30 rounded-xl flex items-center justify-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-muted-foreground font-medium">Analyzing your portfolio with AI...</span>
          </div>
        )}

        {analysisError && !analysis && (
          <div className="mt-4 p-4 bg-destructive/10 rounded-xl text-destructive text-sm" data-testid={`text-analysis-error-${portfolio.id}`}>
            {analysisError}
          </div>
        )}

        {analysis && (
          <div className="mt-4" data-testid={`panel-analysis-${portfolio.id}`}>
            <button
              onClick={() => setAnalysisOpen(!analysisOpen)}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-muted/40 transition-colors"
              data-testid={`button-toggle-analysis-${portfolio.id}`}
            >
              <h4 className="font-display font-bold text-base flex items-center gap-2">
                <Sparkles size={16} className="text-primary" />
                AI Portfolio Analysis
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  analysis.grade?.startsWith('A') || analysis.grade?.startsWith('B') ? 'bg-emerald-500/15 text-emerald-500' :
                  analysis.grade?.startsWith('C') ? 'bg-amber-500/15 text-amber-500' : 'bg-red-500/15 text-red-500'
                }`}>
                  {analysis.grade}
                </span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  analysis.riskScore <= 30 ? 'bg-emerald-500/15 text-emerald-500' :
                  analysis.riskScore <= 60 ? 'bg-amber-500/15 text-amber-500' : 'bg-red-500/15 text-red-500'
                }`}>
                  Risk {analysis.riskScore}
                </span>
              </h4>
              <ChevronDown size={18} className={`text-muted-foreground transition-transform duration-200 ${analysisOpen ? 'rotate-180' : ''}`} />
            </button>

            {analysisOpen && (
              <div className="mt-3 space-y-4">
                <div className="flex justify-end">
                  <button
                    onClick={handleAnalyze}
                    disabled={analysisLoading}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
                    data-testid={`button-reanalyze-${portfolio.id}`}
                  >
                    {analysisLoading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                    Re-analyze
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-4 bg-muted/50 rounded-xl text-center">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">Risk Score</p>
                    <div className={`text-3xl font-display font-bold ${
                      analysis.riskScore <= 30 ? 'text-emerald-500' : 
                      analysis.riskScore <= 60 ? 'text-amber-500' : 'text-red-500'
                    }`} data-testid={`text-risk-score-${portfolio.id}`}>
                      {analysis.riskScore}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {analysis.riskScore <= 30 ? 'Conservative' : analysis.riskScore <= 60 ? 'Moderate' : 'Aggressive'}
                    </p>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-xl text-center">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">Grade</p>
                    <div className={`text-3xl font-display font-bold ${
                      analysis.grade?.startsWith('A') || analysis.grade?.startsWith('B') ? 'text-emerald-500' : 
                      analysis.grade?.startsWith('C') ? 'text-amber-500' : 'text-red-500'
                    }`} data-testid={`text-grade-${portfolio.id}`}>
                      {analysis.grade}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">{analysis.gradeReason}</p>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-xl">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1 flex items-center gap-1">
                      <Shield size={10} />
                      vs Target Allocation
                    </p>
                    <p className="text-xs text-foreground leading-relaxed" data-testid={`text-target-comparison-${portfolio.id}`}>
                      {analysis.targetComparison || analysis.buffettComparison}
                    </p>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-xl">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1 flex items-center gap-1">
                      <BarChart3 size={10} />
                      AI Market Observations
                    </p>
                    <p className="text-xs text-foreground leading-relaxed" data-testid={`text-market-condition-${portfolio.id}`}>
                      {analysis.marketConditionNote || analysis.conservativeComparison}
                    </p>
                  </div>
                </div>

                {analysis.recommendations && analysis.recommendations.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-bold uppercase text-muted-foreground">AI Portfolio Recommendations</h5>
                    <ul className="space-y-2" data-testid={`list-recommendations-${portfolio.id}`}>
                      {analysis.recommendations.map((rec: string, i: number) => (
                        <li key={i} className="flex items-start gap-3 p-3 bg-primary/5 rounded-xl border border-primary/10">
                          <div className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-[10px] font-bold text-primary">
                            {i + 1}
                          </div>
                          <span className="text-sm" data-testid={`text-recommendation-${portfolio.id}-${i}`}>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-[10px] text-muted-foreground text-right italic">
                  Analysis generated {new Date(analysis.analysisDate).toLocaleString()}
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
