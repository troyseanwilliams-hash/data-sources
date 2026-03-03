import { useState } from "react";
import { useGenerateInsights } from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import { Lightbulb, Sparkles, RefreshCw, Printer, ShieldAlert } from "lucide-react";
import logoIcon from "@assets/glidepathway-logo-icon.png";
import { motion } from "framer-motion";

export default function Insights() {
  const [insights, setInsights] = useState<string | null>(null);
  const generateMutation = useGenerateInsights();

  const handleGenerate = async () => {
    try {
      const data = await generateMutation.mutateAsync();
      setInsights(data.insights);
    } catch (e) {
      console.error("Failed to generate insights", e);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto" id="insights-content">
        <div className="print-header hidden">
          <div className="flex items-center gap-3 mb-2">
            <img src={logoIcon} alt="" className="h-10 w-10 object-contain" />
            <span className="text-2xl font-bold tracking-tight" style={{ fontFamily: 'Outfit, sans-serif' }}><span style={{ color: '#6366f1' }}>Glide</span><span style={{ color: '#f97316' }}>Pathway</span></span>
          </div>
          <div className="text-sm text-gray-500 mb-6">
            Report generated on {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
          <hr className="mb-6 border-gray-300" />
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 no-print">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-2">
              <Sparkles className="text-primary" /> Retirement Glidepath Analysis
            </h1>
            <p className="text-muted-foreground mt-1">Your AI-powered roadmap to a successful retirement.</p>
          </div>
          <div className="flex items-center gap-2">
            {insights && (
              <button
                onClick={() => window.print()}
                className="px-5 py-2.5 rounded-xl font-semibold border border-border bg-background text-foreground hover:bg-muted transition-all flex items-center gap-2"
                data-testid="button-print-report"
              >
                <Printer size={18} /> Print Report
              </button>
            )}
            <button
              onClick={handleGenerate}
              disabled={generateMutation.isPending}
              className="px-5 py-2.5 rounded-xl font-semibold bg-gradient-to-r from-primary to-indigo-600 text-white shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 disabled:opacity-50 transition-all flex items-center gap-2"
              data-testid="button-generate-insights"
            >
              {generateMutation.isPending ? (
                <><RefreshCw size={18} className="animate-spin" /> Analyzing...</>
              ) : (
                <><Lightbulb size={18} /> {insights ? "Refresh Analysis" : "Generate Report"}</>
              )}
            </button>
          </div>
        </div>

        {generateMutation.isPending ? (
          <div className="glass-panel p-8 rounded-3xl space-y-6 no-print">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 rounded-full bg-primary/20 animate-pulse flex items-center justify-center">
                <Sparkles size={24} className="text-primary animate-bounce" />
              </div>
              <div>
                <h3 className="font-bold text-xl">Analyzing your profile...</h3>
                <p className="text-muted-foreground text-sm">Evaluating assets, debts, and cash flow</p>
              </div>
            </div>
            
            <div className="space-y-3">
              <div className="h-4 bg-muted rounded-full w-3/4 animate-pulse" />
              <div className="h-4 bg-muted rounded-full w-full animate-pulse" />
              <div className="h-4 bg-muted rounded-full w-5/6 animate-pulse" />
            </div>
            <div className="space-y-3 pt-6">
              <div className="h-4 bg-muted rounded-full w-full animate-pulse" />
              <div className="h-4 bg-muted rounded-full w-4/5 animate-pulse" />
            </div>
          </div>
        ) : insights ? (
          <>
            <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 mb-6 print-disclaimer" data-testid="disclaimer-banner">
              <ShieldAlert size={20} className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <p className="text-sm text-amber-800 dark:text-amber-300 leading-relaxed">
                This report is for informational and educational purposes only. It is not intended to serve as your sole retirement plan or as personalized financial advice. GlidePathway is here to help you explore your options — please consult a qualified financial professional for decisions specific to your situation.
              </p>
            </div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel p-8 md:p-10 rounded-3xl prose prose-slate dark:prose-invert max-w-none print-analysis"
            >
              {insights.split('\n\n').map((paragraph, i) => {
                if (paragraph.startsWith('## ')) {
                  return <h2 key={i} className="text-2xl font-display font-bold mt-8 mb-4 text-foreground">{paragraph.replace('## ', '')}</h2>;
                }
                if (paragraph.startsWith('### ')) {
                  return <h3 key={i} className="text-xl font-display font-bold mt-6 mb-3 text-foreground">{paragraph.replace('### ', '')}</h3>;
                }
                if (paragraph.startsWith('- ')) {
                  const listItems = paragraph.split('\n');
                  return (
                    <ul key={i} className="space-y-2 mb-4">
                      {listItems.map((item, j) => (
                        <li key={j} className="flex gap-2">
                          <span className="text-primary mt-1">•</span>
                          <span>{item.replace('- ', '')}</span>
                        </li>
                      ))}
                    </ul>
                  );
                }
                return <p key={i} className="mb-4 text-muted-foreground leading-relaxed">{paragraph}</p>;
              })}
            </motion.div>
          </>
        ) : (
          <div className="glass-panel p-12 rounded-3xl text-center flex flex-col items-center justify-center border-dashed border-2 bg-muted/10 no-print">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <Lightbulb size={40} className="text-primary" />
            </div>
            <h2 className="text-2xl font-bold font-display mb-2">Ready for your Glidepath?</h2>
            <p className="text-muted-foreground max-w-lg mb-8 text-lg">
              Click generate to let our AI analyze your profile and build a custom retirement glidepath tailored to your age and goals.
            </p>
            <button
              onClick={handleGenerate}
              className="px-8 py-3 rounded-full font-bold bg-foreground text-background shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all"
              data-testid="button-generate-first-report"
            >
              Generate First Report
            </button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
