"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatInr, formatRateDate, formatUpdatedAt, type MetalRates } from "@/lib/ibja";
import { cn } from "@/lib/utils";

function RateRow({
  label,
  sublabel,
  value,
}: {
  label: string;
  sublabel: string;
  value: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-white/10 py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{sublabel}</p>
      </div>
      <p className="shrink-0 text-base font-semibold tabular-nums tracking-tight">
        {value}
      </p>
    </div>
  );
}

export function MetalRatesChip({ className }: { className?: string }) {
  const [rates, setRates] = useState<MetalRates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadRates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/metal-rates?t=${Date.now()}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as MetalRates & { error?: string };
      if (!response.ok) {
        throw new Error(data.error ?? "Failed to load rates");
      }
      setRates(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load rates");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRates();
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadRates();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [loadRates]);

  const goldLabel = rates ? formatInr(rates.gold24k10g) : "—";
  const silverLabel = rates ? formatInr(rates.silver1kg) : "—";
  const rateDateLabel = rates?.rateDate ? formatRateDate(rates.rateDate) : null;
  const updatedLabel = rates ? formatUpdatedAt(rates.updatedAt) : null;

  return (
    <>
      <div
        className={cn(
          "flex w-full items-center gap-1 border-b border-white/10 bg-[#141414] pr-2",
          className,
        )}
      >
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            void loadRates();
          }}
          disabled={loading && !rates}
          className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04] disabled:opacity-60"
          aria-label="View IBJA gold and silver rates"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium text-amber-400/90">
              <span className="uppercase tracking-wide">IBJA · Chandigarh</span>
              {updatedLabel ? (
                <span className="text-muted-foreground"> · {updatedLabel}</span>
              ) : null}
            </p>
            {error && !rates ? (
              <p className="truncate text-xs text-muted-foreground">{error}</p>
            ) : (
              <p className="truncate text-sm tabular-nums text-foreground/90">
                <span className="text-muted-foreground">Gold: </span>
                {loading && !rates ? "…" : goldLabel}
                <span className="mx-1.5 text-white/20">·</span>
                <span className="text-muted-foreground">Silver: </span>
                {loading && !rates ? "…" : silverLabel}
              </p>
            )}
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
        <button
          type="button"
          onClick={() => void loadRates()}
          disabled={loading}
          aria-label="Refresh gold and silver rates"
          title="Refresh current rates"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Metal rates</DialogTitle>
            <p className="text-xs text-muted-foreground">
              IBJA national benchmark · excl. GST &amp; making charges
              {rates ? ` · ${rates.session} session` : null}
              {rateDateLabel ? ` · ${rateDateLabel}` : null}
            </p>
            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs text-muted-foreground">
                {updatedLabel ? `As of ${updatedLabel}` : "Fetching current rates…"}
              </p>
              <button
                type="button"
                onClick={() => void loadRates()}
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-amber-400 transition-colors hover:bg-white/10 hover:text-amber-300 disabled:opacity-60"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                Refresh
              </button>
            </div>
          </DialogHeader>

          {error && !rates ? (
            <p className="py-2 text-sm text-muted-foreground">{error}</p>
          ) : (
            <div>
              <RateRow
                label="24 carat gold"
                sublabel="10 grams"
                value={rates ? formatInr(rates.gold24k10g) : "—"}
              />
              <RateRow
                label="22 carat gold"
                sublabel="10 grams"
                value={rates ? formatInr(rates.gold22k10g) : "—"}
              />
              <RateRow
                label="Silver"
                sublabel="1 kilogram"
                value={rates ? formatInr(rates.silver1kg) : "—"}
              />
              {error ? (
                <p className="pt-2 text-xs text-muted-foreground">{error}</p>
              ) : null}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Source:{" "}
            <a
              href="https://ibjarates.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              ibjarates.com
            </a>
            . Same IBJA rate applies nationwide (including Chandigarh).
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
