import React, { useState } from 'react';
import { 
  X, 
  DollarSign, 
  Sliders, 
  ShieldCheck, 
  Sparkles, 
  Image as ImageIcon, 
  Music, 
  RefreshCw, 
  AlertTriangle, 
  CheckCircle2, 
  Zap, 
  Info,
  Link,
  Layers,
  FileAudio,
  Database,
  ArrowRight
} from 'lucide-react';
import { SongResult } from '../../types';
import { embedArtworkAndMetadataInWav } from '../utils/wavArtworkEmbedder';
import { getMasterIndexMetrics } from '../services/masterIndexService';

interface CostMeterModalProps {
  isOpen: boolean;
  onClose: () => void;
  globalCostCap: number;
  onUpdateCostCap: (newCap: number) => void;
  artCostCap: number;
  onUpdateArtCostCap: (newCap: number) => void;
  isArtCapSynced: boolean;
  onToggleArtCapSynced: (synced: boolean) => void;
  totalAccruedCost: number;
  totalAudioCost: number;
  totalArtCost: number;
  totalVocalCost: number;
  onResetSpendCounter: () => void;
  activeSong?: SongResult | null;
  onApplyArtToWav?: (song: SongResult) => Promise<void>;
  onOpenPricingModal?: () => void;
  onOpenMasterIndex?: () => void;
}

export const CostMeterModal: React.FC<CostMeterModalProps> = ({
  isOpen,
  onClose,
  globalCostCap,
  onUpdateCostCap,
  artCostCap,
  onUpdateArtCostCap,
  isArtCapSynced,
  onToggleArtCapSynced,
  totalAccruedCost,
  totalAudioCost,
  totalArtCost,
  totalVocalCost,
  onResetSpendCounter,
  activeSong,
  onApplyArtToWav,
  onOpenPricingModal,
  onOpenMasterIndex
}) => {
  const [isApplyingArt, setIsApplyingArt] = useState(false);
  const [artApplySuccess, setArtApplySuccess] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const masterMetrics = getMasterIndexMetrics();

  if (!isOpen) return null;

  const maxLimit = 20.00;
  const isFreeOnly = globalCostCap <= 0.001;
  const usageRatio = globalCostCap > 0 ? Math.min(100, (totalAccruedCost / globalCostCap) * 100) : 100;
  const remainingBudget = Math.max(0, globalCostCap - totalAccruedCost);

  const getMeterColor = () => {
    if (isFreeOnly) return 'from-blue-500 to-indigo-600';
    if (usageRatio >= 95) return 'from-rose-500 to-red-600';
    if (usageRatio >= 75) return 'from-amber-500 to-orange-500';
    return 'from-emerald-500 to-teal-500';
  };

  const getMeterBg = () => {
    if (isFreeOnly) return 'bg-blue-500';
    if (usageRatio >= 95) return 'bg-rose-500';
    if (usageRatio >= 75) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    onUpdateCostCap(val);
    if (isArtCapSynced) {
      onUpdateArtCostCap(val);
    }
  };

  const handleArtSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    onUpdateArtCostCap(val);
  };

  const setPreset = (amount: number) => {
    onUpdateCostCap(amount);
    if (isArtCapSynced) {
      onUpdateArtCostCap(amount);
    }
  };

  const handleApplyArtworkToActiveSong = async () => {
    if (!activeSong) return;
    setIsApplyingArt(true);
    setArtApplySuccess(null);
    try {
      if (onApplyArtToWav) {
        await onApplyArtToWav(activeSong);
      }
      setArtApplySuccess(`Applied & synchronized album artwork into "${activeSong.title || 'Track'}" master WAV with ID3v2 APIC tags.`);
      setTimeout(() => setArtApplySuccess(null), 6000);
    } catch (err: any) {
      console.error('[CostMeterModal] Apply art error:', err);
    } finally {
      setIsApplyingArt(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-2xl text-slate-100 shadow-2xl overflow-hidden my-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-950/60 border border-purple-500/30 rounded-xl text-purple-400 shadow-inner">
              <DollarSign className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg text-white">Cost Meter & Spend Cap Control Center</h3>
                <span className="px-2 py-0.5 bg-emerald-950 border border-emerald-500/30 text-emerald-400 font-mono text-[10px] font-bold rounded-full">
                  $20.00 Max Cap
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Track real-time generation costs, enforce strict spend caps, and synchronize album art with WAV audio.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto custom-scrollbar">
          
          {/* Main Visual Meter Card */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Current Spending</span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
                    ${totalAccruedCost.toFixed(2)}
                  </span>
                  <span className="text-sm font-semibold text-slate-400 font-mono">
                    / {isFreeOnly ? '$0.00 (Free Only)' : `$${globalCostCap.toFixed(2)} Cap`}
                  </span>
                </div>
              </div>
              <div className="flex sm:flex-col items-end justify-between sm:justify-center">
                <span className="text-xs text-slate-400 font-medium">Remaining Budget</span>
                <span className={`text-base sm:text-lg font-bold font-mono ${remainingBudget > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {isFreeOnly ? '$0.00 (Free Mode Active)' : `$${remainingBudget.toFixed(2)} Available`}
                </span>
              </div>
            </div>

            {/* Visual Progress Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-3.5 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700/50">
                <div 
                  className={`h-full rounded-full transition-all duration-300 bg-gradient-to-r ${getMeterColor()}`}
                  style={{ width: `${Math.min(100, Math.max(isFreeOnly ? 100 : 3, usageRatio))}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                <span>$0.00 (Free)</span>
                <span>{isFreeOnly ? '100% Free Generations Only' : `${usageRatio.toFixed(1)}% Consumed`}</span>
                <span>$20.00 Max</span>
              </div>
            </div>

            {/* Status Banner */}
            {isFreeOnly ? (
              <div className="flex items-center gap-2 p-2.5 bg-blue-950/40 border border-blue-500/30 rounded-lg text-xs text-blue-300">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span><strong>Zero-Cost Free Mode Active:</strong> All paid API calls are blocked. Generations will use 100% free procedural audio and SVG artwork ($0.00 cost).</span>
              </div>
            ) : totalAccruedCost >= globalCostCap ? (
              <div className="flex items-center gap-2 p-2.5 bg-rose-950/40 border border-rose-500/30 rounded-lg text-xs text-rose-300">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span><strong>Spend Cap Reached:</strong> Your spending has reached ${globalCostCap.toFixed(2)}. Increase your cap slider below or reset your cycle counter to continue generating.</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 p-2.5 bg-emerald-950/30 border border-emerald-500/20 rounded-lg text-xs text-emerald-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Spend Protection Active:</strong> System will automatically halt requests if total cost reaches ${globalCostCap.toFixed(2)}.</span>
              </div>
            )}
          </div>

          {/* Spend Cap Slider Section */}
          <div className="bg-slate-850/60 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-purple-400" />
                <label className="text-sm font-bold text-white">Overall Spend Cap Slider ($0.00 - $20.00)</label>
              </div>
              <span className="font-mono text-sm font-extrabold px-2.5 py-1 bg-purple-950 border border-purple-500/40 text-purple-300 rounded-lg">
                {isFreeOnly ? 'Free Only ($0.00)' : `$${globalCostCap.toFixed(2)}`}
              </span>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min="0.00"
                max={maxLimit}
                step="0.25"
                value={globalCostCap}
                onChange={handleSliderChange}
                className="w-full h-2.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-purple-500"
              />
              <div className="flex justify-between text-[11px] text-slate-400 font-mono px-0.5">
                <span>$0.00 (Free Only)</span>
                <span>$5.00</span>
                <span>$10.00</span>
                <span>$15.00</span>
                <span>$20.00 (Max)</span>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-xs text-slate-400 mr-1 font-medium">Quick Presets:</span>
              <button
                type="button"
                onClick={() => setPreset(0.00)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                  isFreeOnly 
                    ? 'bg-blue-600 text-white shadow-sm' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                $0.00 Free Only
              </button>
              <button
                type="button"
                onClick={() => setPreset(2.50)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                  globalCostCap === 2.50 
                    ? 'bg-purple-600 text-white shadow-sm' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                $2.50
              </button>
              <button
                type="button"
                onClick={() => setPreset(5.00)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                  globalCostCap === 5.00 
                    ? 'bg-purple-600 text-white shadow-sm' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                $5.00
              </button>
              <button
                type="button"
                onClick={() => setPreset(10.00)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                  globalCostCap === 10.00 
                    ? 'bg-purple-600 text-white shadow-sm' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                $10.00
              </button>
              <button
                type="button"
                onClick={() => setPreset(20.00)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                  globalCostCap === 20.00 
                    ? 'bg-purple-600 text-white shadow-sm' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                $20.00 Max
              </button>
            </div>
          </div>

          {/* Custom Album Art Spend Cap & Synchronization Section */}
          <div className="bg-slate-850/60 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-pink-400" />
                <label className="text-sm font-bold text-white">Custom Album Art Spend Cap</label>
              </div>
              <span className="font-mono text-sm font-extrabold px-2.5 py-1 bg-pink-950 border border-pink-500/40 text-pink-300 rounded-lg">
                {isArtCapSynced ? `Synced with WAV ($${globalCostCap.toFixed(2)})` : `$${artCostCap.toFixed(2)}`}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 bg-slate-900/80 rounded-lg border border-slate-800">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-300">
                <input
                  type="checkbox"
                  checked={isArtCapSynced}
                  onChange={e => onToggleArtCapSynced(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-800 text-pink-500 focus:ring-pink-500 w-4 h-4"
                />
                <span className="flex items-center gap-1.5">
                  <Link className="w-3.5 h-3.5 text-pink-400" />
                  Synchronize Album Art Cap directly with WAV Audio Spend Cap
                </span>
              </label>
            </div>

            {!isArtCapSynced && (
              <div className="space-y-2 pt-1 animate-in fade-in duration-150">
                <input
                  type="range"
                  min="0.00"
                  max={maxLimit}
                  step="0.25"
                  value={artCostCap}
                  onChange={handleArtSliderChange}
                  className="w-full h-2.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-pink-500"
                />
                <div className="flex justify-between text-[11px] text-slate-400 font-mono px-0.5">
                  <span>$0.00 (Free Art Only)</span>
                  <span>$5.00</span>
                  <span>$10.00</span>
                  <span>$20.00 Max</span>
                </div>
              </div>
            )}

            {/* Synchronize & Apply Artwork to WAV Tool */}
            <div className="p-3.5 bg-gradient-to-r from-purple-950/30 via-slate-900 to-pink-950/30 border border-pink-500/20 rounded-xl space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileAudio className="w-4 h-4 text-pink-400 shrink-0" />
                  <span className="text-xs font-bold text-white">Apply & Embed Artwork into Master WAV</span>
                </div>
                <span className="text-[10px] font-mono font-bold text-pink-300 bg-pink-950/80 px-2 py-0.5 rounded border border-pink-500/30">
                  ID3v2 APIC + RIFF INFO
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Embeds high-resolution cover artwork and generation metadata directly into the WAV container so DAWs, Serato, Rekordbox, and media players display your custom art.
              </p>
              {activeSong && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-slate-300 truncate max-w-[240px]">
                    Target: <strong>{activeSong.title || 'Active Track'}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleApplyArtworkToActiveSong}
                    disabled={isApplyingArt}
                    className="px-3 py-1.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                  >
                    {isApplyingArt ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Embedding...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-pink-200" />
                        <span>Apply Art to WAV</span>
                      </>
                    )}
                  </button>
                </div>
              )}
              {artApplySuccess && (
                <div className="p-2 bg-emerald-950/50 border border-emerald-500/30 rounded text-xs text-emerald-300 flex items-center gap-1.5 animate-in fade-in">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{artApplySuccess}</span>
                </div>
              )}
            </div>
          </div>

          {/* Master Knowledge Index Savings Card */}
          <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-teal-950/40 border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-400">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-white">Master Knowledge &amp; Sound Index</h4>
                    <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-mono font-bold rounded border border-emerald-500/30">
                      Zero-API Cost
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    150+ pre-computed sound palettes &amp; genre blueprints to draw from without spending tokens.
                  </p>
                </div>
              </div>

              {onOpenMasterIndex && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMasterIndex();
                  }}
                  className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black rounded-xl transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <span>Open Index</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1 text-xs">
              <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Dollars Saved</div>
                <div className="font-mono font-bold text-emerald-400 text-sm mt-0.5">${masterMetrics.dollarsSaved.toFixed(2)}</div>
              </div>
              <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Queries Eliminated</div>
                <div className="font-mono font-bold text-teal-300 text-sm mt-0.5">{masterMetrics.apiCallsSaved} Draws</div>
              </div>
              <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Master Mode</div>
                <div className="font-mono font-bold text-purple-300 text-sm mt-0.5">
                  {masterMetrics.masterIndexOnlyMode ? 'Active (Zero-Cost)' : 'Adaptive'}
                </div>
              </div>
            </div>
          </div>

          {/* Service Cost Rates Breakdown */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-slate-400" />
              <span>Real-Time Rates & Accrued Spend Breakdown</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Music className="w-4 h-4 text-purple-400" />
                  <div>
                    <span className="font-semibold text-slate-200 block">Song Audio Generation</span>
                    <span className="text-[10px] text-slate-400">Lyria AI ($0.045 - $0.135/trk)</span>
                  </div>
                </div>
                <span className="font-mono font-bold text-purple-300">${totalAudioCost.toFixed(2)}</span>
              </div>

              <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-pink-400" />
                  <div>
                    <span className="font-semibold text-slate-200 block">Custom Album Artwork</span>
                    <span className="text-[10px] text-slate-400">Imagen 3 / Vision ($0.040/art)</span>
                  </div>
                </div>
                <span className="font-mono font-bold text-pink-300">${totalArtCost.toFixed(2)}</span>
              </div>

              <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" />
                  <div>
                    <span className="font-semibold text-slate-200 block">Vocal Synthesis / RVC</span>
                    <span className="text-[10px] text-slate-400">ElevenLabs / Voice ($0.015/gen)</span>
                  </div>
                </div>
                <span className="font-mono font-bold text-amber-300">${totalVocalCost.toFixed(2)}</span>
              </div>

              <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <div>
                    <span className="font-semibold text-slate-200 block">Procedural Fallback Mode</span>
                    <span className="text-[10px] text-slate-400">Zero Cloud Bill Guarantee</span>
                  </div>
                </div>
                <span className="font-mono font-bold text-emerald-300">$0.000 Free</span>
              </div>
            </div>
          </div>

          {/* Reset & Management Action Bar */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800">
            <div>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSpendCounter();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors"
                  >
                    Confirm Reset Spend Counter
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1.5 hover:underline transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Billing Cycle Counter</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {onOpenPricingModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPricingModal();
                  }}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors"
                >
                  Manage Subscription Plans
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-md transition-all active:scale-95"
              >
                Done
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
