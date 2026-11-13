import React from 'react';
import { DollarSign, AlertTriangle, ShieldCheck, Sparkles } from 'lucide-react';

interface CostMeterHeaderWidgetProps {
  totalAccruedCost: number;
  globalCostCap: number;
  onClick: () => void;
}

export const CostMeterHeaderWidget: React.FC<CostMeterHeaderWidgetProps> = ({
  totalAccruedCost,
  globalCostCap,
  onClick
}) => {
  const isFreeOnly = globalCostCap <= 0.001;
  const usageRatio = globalCostCap > 0 ? Math.min(100, (totalAccruedCost / globalCostCap) * 100) : 100;
  const isCapped = !isFreeOnly && totalAccruedCost >= globalCostCap;
  const isNearCap = !isFreeOnly && usageRatio >= 75 && !isCapped;

  const getBadgeStyle = () => {
    if (isFreeOnly) {
      return 'bg-blue-950/60 hover:bg-blue-900/80 border-blue-600/50 text-blue-300';
    }
    if (isCapped) {
      return 'bg-rose-950/70 hover:bg-rose-900/90 border-rose-500/60 text-rose-300 animate-pulse';
    }
    if (isNearCap) {
      return 'bg-amber-950/60 hover:bg-amber-900/80 border-amber-500/50 text-amber-300';
    }
    return 'bg-purple-950/40 hover:bg-purple-900/60 border-purple-500/40 text-purple-300';
  };

  const getMeterColor = () => {
    if (isFreeOnly) return 'bg-blue-400';
    if (isCapped) return 'bg-rose-500';
    if (isNearCap) return 'bg-amber-400';
    return 'bg-emerald-400';
  };

  return (
    <button
      onClick={onClick}
      id="header-cost-meter-btn"
      className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0 ${getBadgeStyle()}`}
      title="Open Cost Meter & Spend Cap Control Center"
    >
      <div className="flex items-center gap-1">
        {isCapped ? (
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
        ) : isFreeOnly ? (
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
        ) : (
          <DollarSign className="w-3.5 h-3.5 text-purple-400" />
        )}
        <span className="font-mono">
          {isFreeOnly ? 'Free Only ($0)' : `$${totalAccruedCost.toFixed(2)} / $${globalCostCap.toFixed(2)}`}
        </span>
      </div>

      {!isFreeOnly && (
        <div className="w-8 sm:w-10 h-1.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/50 hidden xs:block">
          <div 
            className={`h-full rounded-full ${getMeterColor()}`}
            style={{ width: `${Math.min(100, Math.max(5, usageRatio))}%` }}
          />
        </div>
      )}
    </button>
  );
};
