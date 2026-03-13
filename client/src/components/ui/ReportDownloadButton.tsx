/**
 * T009 — PDF Report Download Button (Plus tier)
 *
 * A button that calls GET /api/report/pdf, streams the response,
 * and triggers a browser download. Shows loading state and errors.
 */

import { useState } from "react";
import { FileDown, RefreshCw, CheckCircle, AlertCircle } from "lucide-react";
import { TierGate } from "@/components/ui/TierGate";
import { useTier } from "@/hooks/use-tier";

type DownloadState = "idle" | "loading" | "success" | "error";

interface ReportDownloadButtonProps {
  /** If true, wrap in a TierGate (default true) */
  gated?: boolean;
  /** Additional classes */
  className?: string;
}

export function ReportDownloadButton({ gated = true, className = "" }: ReportDownloadButtonProps) {
  const [state, setState] = useState<DownloadState>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const { isPlusOrHigher } = useTier();

  const download = async () => {
    if (state === "loading") return;
    setState("loading");
    setErrorMsg("");

    try {
      const res = await fetch("/api/report/pdf", {
        method: "GET",
        credentials: "include",
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Download failed" }));
        throw new Error(err.message || "Download failed");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const cd = res.headers.get("Content-Disposition") || "";
      const match = cd.match(/filename="([^"]+)"/);
      a.download = match?.[1] ?? "GlidePathway-Report.pdf";
      a.href = url;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setState("success");
      setTimeout(() => setState("idle"), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || "Something went wrong");
      setState("error");
      setTimeout(() => setState("idle"), 5000);
    }
  };

  const btn = (
    <button
      onClick={download}
      disabled={state === "loading" || (!gated && !isPlusOrHigher)}
      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all
        ${state === "success"
          ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
          : state === "error"
          ? "bg-red-500/10 text-red-500 border border-red-500/30"
          : "bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 hover:shadow-sm"
        }
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}`}
    >
      {state === "loading" ? (
        <><RefreshCw size={16} className="animate-spin" /> Generating PDF...</>
      ) : state === "success" ? (
        <><CheckCircle size={16} /> Downloaded!</>
      ) : state === "error" ? (
        <><AlertCircle size={16} /> {errorMsg}</>
      ) : (
        <><FileDown size={16} /> Download PDF Report</>
      )}
    </button>
  );

  if (!gated) return btn;

  return (
    <TierGate
      requiredTier="plus"
      featureName="PDF Report Export"
      description="Download a full retirement report as a PDF — including net worth snapshot, income projections, readiness score, asset & debt tables, and a 10-year year-by-year projection."
      inline
    >
      {btn}
    </TierGate>
  );
}
