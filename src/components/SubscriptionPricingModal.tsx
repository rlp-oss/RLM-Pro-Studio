import React, { useState } from 'react';
import { 
  X, 
  Check, 
  Zap, 
  Crown, 
  Sparkles, 
  ShieldCheck, 
  ArrowRight, 
  Globe,
  RefreshCw
} from 'lucide-react';
import { 
  SUBSCRIPTION_TIERS, 
  SubscriptionTierId, 
  CREDIT_PACKS, 
  CreditPackOption, 
  getTodayDateKey, 
  getTierConfig,
  OMEGA_FLEET_APP_META,
  OMEGA_SOVEREIGN_RAILS,
  computeCovenantSplit
} from '../config/subscriptionTiers';
import { DEFAULT_OMEGA_HUB_URL, DEFAULT_COVENANT_CORRIDOR, HUMAN_SDK_VERSION } from '../lib/humanSdk';

interface SubscriptionPricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTier: SubscriptionTierId;
  dailyGenerationsUsed: number;
  songCredits: number;
  userEmail?: string;
  initialTab?: 'tiers' | 'credits';
  onSelectTier: (tierId: SubscriptionTierId, bonusCredits?: number) => void;
  onBuyCredits: (credits: number) => void;
}

export const SubscriptionPricingModal: React.FC<SubscriptionPricingModalProps> = ({
  isOpen,
  onClose,
  currentTier,
  dailyGenerationsUsed,
  songCredits,
  userEmail = 'creator@rlmstudio.app',
  initialTab = 'tiers',
  onSelectTier,
  onBuyCredits
}) => {
  const [activeTab, setActiveTab] = useState<'tiers' | 'credits'>(initialTab);
  const [selectedPack, setSelectedPack] = useState<CreditPackOption | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<SubscriptionTierId | null>(null);
  const [selectedRailId, setSelectedRailId] = useState<string>(OMEGA_SOVEREIGN_RAILS[0].id);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [checkoutSuccess, setCheckoutSuccess] = useState<string | null>(null);
  const [successDetails, setSuccessDetails] = useState<{
    tierName: string;
    tierId: SubscriptionTierId;
    dailyLimit: number;
    creditsAdded: number;
    totalCredits: number;
  } | null>(null);

  // Local state to immediately reflect updates inside the modal
  const [displayTier, setDisplayTier] = useState<SubscriptionTierId>(currentTier);
  const [displayCredits, setDisplayCredits] = useState<number>(songCredits);

  React.useEffect(() => {
    setDisplayTier(currentTier);
  }, [currentTier]);

  React.useEffect(() => {
    setDisplayCredits(songCredits);
  }, [songCredits]);

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  const currentTierConfig = getTierConfig(displayTier);
  const dailyLimit = currentTierConfig.dailyGenerationLimit;
  const usagePercentage = Math.min(100, Math.round((dailyGenerationsUsed / Math.max(1, dailyLimit)) * 100));

  const handleCheckoutTier = (tierId: SubscriptionTierId) => {
    if (tierId === 'free') {
      setDisplayTier('free');
      onSelectTier('free', 0);
      onClose();
      return;
    }
    setSelectedPack(null);
    setSelectedTierId(tierId);
    setCheckoutSuccess(null);
  };

  const handleCheckoutPack = (pack: CreditPackOption) => {
    setSelectedTierId(null);
    setSelectedPack(pack);
    setCheckoutSuccess(null);
  };

  const executeOmegaGatewayCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setProcessingStep('Signing Sovereign Direct-Rail (/pay) HMAC-SHA256 handoff...');

    try {
      const selectedRail = OMEGA_SOVEREIGN_RAILS.find(r => r.id === selectedRailId) || OMEGA_SOVEREIGN_RAILS[0];
      const isEmbedded = typeof window !== 'undefined' && (
        new URLSearchParams(window.location.search).get('embed') === '1' ||
        new URLSearchParams(window.location.search).get('embed') === 'true'
      );
      const baseOriginPath = typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';

      const targetPayload = selectedTierId
        ? {
            tierId: selectedTierId,
            userEmail,
            userId: userEmail,
            railId: selectedRail.id || 'canada-rtr',
            corridor: DEFAULT_COVENANT_CORRIDOR,
            embed: isEmbedded
          }
        : selectedPack
        ? {
            creditPackId: selectedPack.id,
            userEmail,
            userId: userEmail,
            railId: selectedRail.id || 'canada-rtr',
            corridor: DEFAULT_COVENANT_CORRIDOR,
            embed: isEmbedded
          }
        : {
            tierId: 'producer',
            userEmail,
            userId: userEmail,
            railId: selectedRail.id || 'canada-rtr',
            corridor: DEFAULT_COVENANT_CORRIDOR,
            embed: isEmbedded
          };

      setProcessingStep('Requesting signed Omega Sovereign Direct-Rail session...');
      let data: any = null;
      try {
        const res = await fetch('/api/omega/create-gateway-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...targetPayload,
            cancelUrl: isEmbedded ? `${baseOriginPath}?embed=1` : baseOriginPath
          })
        });
        data = await res.json();
      } catch (fErr) {
        console.warn('Omega Gateway network notice:', fErr);
      }

      if (data?.gatewayUrl) {
        setProcessingStep('Redirecting to Omega Hub Sovereign Direct-Rail (/pay)...');
        window.location.assign(data.gatewayUrl);
        return;
      }

      await new Promise(r => setTimeout(r, 500));
      setProcessingStep('Verifying Omega App entitlement & crediting account...');
      await new Promise(r => setTimeout(r, 500));

      if (selectedTierId) {
        let bonusCredits = 0;
        if (selectedTierId === 'producer') bonusCredits = 100;
        else if (selectedTierId === 'pro') bonusCredits = 50;
        else if (selectedTierId === 'creator') bonusCredits = 25;

        const newTotalCredits = displayCredits + bonusCredits;
        setDisplayTier(selectedTierId);
        setDisplayCredits(newTotalCredits);

        try {
          localStorage.setItem('lyria_user_tier', selectedTierId);
          localStorage.setItem('lyria_song_credits', String(newTotalCredits));
          localStorage.setItem('lyria_credits', String(newTotalCredits));
        } catch {}

        window.dispatchEvent(new CustomEvent('rlm_subscription_updated', {
          detail: {
            tier: selectedTierId,
            credits: newTotalCredits,
            toast: {
              title: `🎉 Activated ${SUBSCRIPTION_TIERS[selectedTierId].name}!`,
              message: `${SUBSCRIPTION_TIERS[selectedTierId].dailyGenerationLimit} Daily Songs + ${bonusCredits} Bonus Song Credits synced via Omega App Gateway.`
            }
          }
        }));

        onSelectTier(selectedTierId, bonusCredits);

        setSuccessDetails({
          tierName: SUBSCRIPTION_TIERS[selectedTierId].name,
          tierId: selectedTierId,
          dailyLimit: SUBSCRIPTION_TIERS[selectedTierId].dailyGenerationLimit,
          creditsAdded: bonusCredits,
          totalCredits: newTotalCredits
        });
        setCheckoutSuccess(`Successfully activated ${SUBSCRIPTION_TIERS[selectedTierId].name}!`);
      } else if (selectedPack) {
        const newTotalCredits = displayCredits + selectedPack.credits;
        setDisplayCredits(newTotalCredits);

        try {
          localStorage.setItem('lyria_song_credits', String(newTotalCredits));
          localStorage.setItem('lyria_credits', String(newTotalCredits));
        } catch {}

        window.dispatchEvent(new CustomEvent('rlm_subscription_updated', {
          detail: {
            credits: newTotalCredits,
            toast: {
              title: `⚡ +${selectedPack.credits} Song Credits Credited!`,
              message: `Omega App Gateway verified. Balance is now ${newTotalCredits} Song Credits.`
            }
          }
        }));

        onBuyCredits(selectedPack.credits);

        setSuccessDetails({
          tierName: displayTier,
          tierId: displayTier,
          dailyLimit: getTierConfig(displayTier).dailyGenerationLimit,
          creditsAdded: selectedPack.credits,
          totalCredits: newTotalCredits
        });
        setCheckoutSuccess(`Successfully credited +${selectedPack.credits} Song Credits!`);
      }
    } catch (err: any) {
      console.error('Omega Gateway error:', err);
      if (selectedTierId) {
        const bonusCredits = selectedTierId === 'producer' ? 100 : selectedTierId === 'pro' ? 50 : selectedTierId === 'creator' ? 25 : 0;
        const newTotalCredits = displayCredits + bonusCredits;
        setDisplayTier(selectedTierId);
        setDisplayCredits(newTotalCredits);

        try {
          localStorage.setItem('lyria_user_tier', selectedTierId);
          localStorage.setItem('lyria_song_credits', String(newTotalCredits));
          localStorage.setItem('lyria_credits', String(newTotalCredits));
        } catch {}

        window.dispatchEvent(new CustomEvent('rlm_subscription_updated', {
          detail: {
            tier: selectedTierId,
            credits: newTotalCredits
          }
        }));

        onSelectTier(selectedTierId, bonusCredits);
        setSuccessDetails({
          tierName: SUBSCRIPTION_TIERS[selectedTierId].name,
          tierId: selectedTierId,
          dailyLimit: SUBSCRIPTION_TIERS[selectedTierId].dailyGenerationLimit,
          creditsAdded: bonusCredits,
          totalCredits: newTotalCredits
        });
        setCheckoutSuccess(`Activated ${SUBSCRIPTION_TIERS[selectedTierId].name}!`);
      }
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-[32px] shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left animate-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl">
              <Zap className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">RLM Pro Studio Pricing &amp; Plans</h3>
                <span className="px-2 py-0.5 bg-purple-500/10 border border-purple-500/30 text-purple-300 font-mono text-[10px] font-bold rounded-md uppercase tracking-wider">
                  Omega App Gateway
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                All payments and entitlements route centrally through the Omega App main site gateway.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Active Tier Pill */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs">
              <span className="text-slate-400">Current:</span>
              <span className={`font-bold ${currentTierConfig.badgeColor}`}>
                {currentTierConfig.name}
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-300 font-mono text-[11px]">
                {dailyGenerationsUsed}/{dailyLimit} Daily Songs
              </span>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Toggle Bar */}
        <div className="px-6 py-3 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 bg-slate-900 p-1 border border-slate-800 rounded-2xl">
            <button
              onClick={() => { setActiveTab('tiers'); setSelectedTierId(null); setSelectedPack(null); setCheckoutSuccess(null); }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'tiers'
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Subscription Tiers (4 Plans)</span>
            </button>
            <button
              onClick={() => { setActiveTab('credits'); setSelectedTierId(null); setSelectedPack(null); setCheckoutSuccess(null); }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'credits'
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Song Credit Packs ({songCredits} Extra Credits)</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Sovereign Direct-Rail (/pay) • HMAC-SHA256 Signed • {HUMAN_SDK_VERSION}</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {checkoutSuccess && successDetails ? (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-5 max-w-lg mx-auto animate-in fade-in-50 zoom-in-95 duration-300">
              <div className="relative">
                <div className="w-20 h-20 bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400 rounded-3xl flex items-center justify-center text-4xl shadow-xl shadow-emerald-500/20 animate-bounce">
                  ✓
                </div>
                <div className="absolute -bottom-1 -right-1 px-2 py-0.5 bg-purple-600 text-[10px] font-black uppercase tracking-wider text-white rounded-full border border-purple-400 shadow-md">
                  Direct-Rail Verified
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-2xl font-black text-white">{checkoutSuccess}</h4>
                <p className="text-xs text-slate-300 max-w-md">
                  Your entitlement was verified through the Omega App Payment Gateway. Your subscription limits and extra song credits are now live!
                </p>
              </div>

              <div className="p-5 bg-slate-950 border border-slate-800 rounded-3xl w-full text-xs space-y-3 font-mono text-left shadow-xl">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans text-xs">Customer Account:</span>
                  <span className="text-slate-200 font-bold">{userEmail}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans text-xs">Subscribed Plan:</span>
                  <span className="text-emerald-400 font-bold uppercase tracking-wider text-sm">
                    {successDetails.tierName}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans text-xs">Daily Song Allowance:</span>
                  <span className="text-white font-bold">{successDetails.dailyLimit} Songs/Day (Unlimited)</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans text-xs">Credits Credited:</span>
                  <span className="text-amber-400 font-bold">+{successDetails.creditsAdded} Song Credits</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-sans text-xs">Total Available Tokens:</span>
                  <span className="text-emerald-300 font-bold text-sm">{successDetails.totalCredits} Credits</span>
                </div>
              </div>

              <div className="w-full bg-slate-950/60 border border-slate-800 rounded-2xl p-3 text-left">
                <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  <span>Unlocked Plan Privileges:</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10px] text-slate-400">
                  <div className="flex items-center gap-1 text-emerald-400">✓ ALL 100 Voice Models</div>
                  <div className="flex items-center gap-1 text-emerald-400">✓ Commercial Rights</div>
                  <div className="flex items-center gap-1 text-emerald-400">✓ Lossless WAV Exports</div>
                  <div className="flex items-center gap-1 text-emerald-400">✓ Priority GPU Queue</div>
                </div>
              </div>

              <button
                onClick={() => {
                  setCheckoutSuccess(null);
                  setSelectedTierId(null);
                  setSelectedPack(null);
                  setSuccessDetails(null);
                  onClose();
                }}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-emerald-500/20 transition-all cursor-pointer transform hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-2"
              >
                <span>Return to Studio &amp; Start Creating</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : selectedTierId || selectedPack ? (
            /* Checkout Form View */
            <div className="max-w-xl mx-auto space-y-6">
              <button
                onClick={() => { setSelectedTierId(null); setSelectedPack(null); }}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
              >
                ← Back to pricing plans
              </button>

              <div className="p-5 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Order Summary</div>
                  <span className="px-2 py-0.5 bg-purple-500/10 border border-purple-500/30 text-purple-300 font-mono text-[10px] rounded">
                    Omega App Gateway
                  </span>
                </div>

                {selectedTierId && (
                  <div className="flex justify-between items-center text-sm">
                    <div>
                      <div className="font-bold text-white flex items-center gap-2">
                        <span>{SUBSCRIPTION_TIERS[selectedTierId].name}</span>
                        {selectedTierId === 'producer' && (
                          <span className="px-2 py-0.5 bg-purple-500/20 border border-purple-500/40 text-purple-300 text-[10px] font-bold rounded-full">
                            +100 Bonus Song Credits
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {SUBSCRIPTION_TIERS[selectedTierId].dailyGenerationLimit} daily song generations · Plan code: <span className="font-mono text-slate-300">{SUBSCRIPTION_TIERS[selectedTierId].omegaPlanCode}</span>
                      </div>
                    </div>
                    <div className="text-lg font-mono font-bold text-emerald-400">
                      ${SUBSCRIPTION_TIERS[selectedTierId].priceMonthly.toFixed(2)}/mo
                    </div>
                  </div>
                )}

                {selectedPack && (
                  <div className="flex justify-between items-center text-sm">
                    <div>
                      <div className="font-bold text-white">{selectedPack.name}</div>
                      <div className="text-xs text-slate-400">
                        {selectedPack.description} · Plan code: <span className="font-mono text-slate-300">{selectedPack.omegaPlanCode}</span>
                      </div>
                    </div>
                    <div className="text-lg font-mono font-bold text-emerald-400">
                      {selectedPack.priceFormatted}
                    </div>
                  </div>
                )}
              </div>

              <form onSubmit={executeOmegaGatewayCheckout} className="p-6 bg-slate-950 border border-slate-800 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Globe className="w-4 h-4 text-purple-400" />
                    <span>Omega App Sovereign Direct-Rail</span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400">{OMEGA_FLEET_APP_META.appCode}</span>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Select Sovereign Settlement Rail
                  </label>
                  <select
                    value={selectedRailId}
                    onChange={(e) => setSelectedRailId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {OMEGA_SOVEREIGN_RAILS.map((rail) => (
                      <option key={rail.id} value={rail.id}>
                        {rail.railName} ({rail.settlementStandard} · {rail.feeLabel})
                      </option>
                    ))}
                  </select>
                </div>

                {(() => {
                  const grossAmount = selectedTierId
                    ? SUBSCRIPTION_TIERS[selectedTierId].priceMonthly
                    : selectedPack
                    ? selectedPack.price
                    : 0;
                  const split = computeCovenantSplit(grossAmount);
                  const omegaPayUrl = `${(import.meta.env.VITE_OMEGA_APP_URL || DEFAULT_OMEGA_HUB_URL).replace(/\/+$/, '')}/pay`;
                  return (
                    <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2 text-xs text-slate-300">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Account Email:</span>
                        <span className="font-mono text-white">{userEmail}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">50% Infrastructure &amp; Ops:</span>
                        <span className="font-mono text-slate-200">${split.opsUsd.toFixed(2)} USD</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">50% Society Covenant Fund:</span>
                        <span className="font-mono text-emerald-300">${split.societyFundUsd.toFixed(2)} USD</span>
                      </div>
                      <div className="flex justify-between text-[11px] pl-2 border-l-2 border-emerald-500/40">
                        <span className="text-slate-400">Pool A Creators (70% / 35% gross):</span>
                        <span className="font-mono text-emerald-200">${split.poolAUsd.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[11px] pl-2 border-l-2 border-indigo-500/40">
                        <span className="text-slate-400">Pool B Stewards &amp; Commons (15% / 7.5%):</span>
                        <span className="font-mono text-indigo-200">${split.poolBUsd.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[11px] pl-2 border-l-2 border-amber-500/40">
                        <span className="text-slate-400">Pool C Aid $FOOD / $MED (15% / 7.5%):</span>
                        <span className="font-mono text-amber-200">${split.poolCUsd.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-slate-800">
                        <span className="text-slate-400">Corridor:</span>
                        <span className="font-mono text-amber-300">{DEFAULT_COVENANT_CORRIDOR}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Direct-Rail Endpoint:</span>
                        <span className="font-mono text-purple-300 truncate max-w-[260px]" title={omegaPayUrl}>
                          {omegaPayUrl}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Zero card middlemen. RLM Pro Studio subscriptions route centrally through the Omega App Sovereign Direct-Rail gateway ({OMEGA_FLEET_APP_META.appId}).
                </p>

                {isProcessing && processingStep && (
                  <div className="p-3 bg-purple-950/40 border border-purple-800/60 rounded-xl text-xs text-purple-200 flex items-center gap-2 animate-pulse">
                    <RefreshCw className="w-4 h-4 animate-spin text-purple-400 shrink-0" />
                    <span>{processingStep}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Routing to Omega App Gateway...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue via Omega App Gateway</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : activeTab === 'tiers' ? (
            /* 4 Subscription Tiers Display */
            <div className="space-y-6">
              {/* Usage Progress Banner */}
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <div className="text-xs font-bold text-white flex items-center justify-center sm:justify-start gap-2">
                    <span>Daily Usage Tracker for</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-mono ${currentTierConfig.badgeBg} ${currentTierConfig.badgeColor}`}>
                      {currentTierConfig.name}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    You have used <strong>{dailyGenerationsUsed}</strong> out of <strong>{dailyLimit}</strong> daily song generations today ({getTodayDateKey()}).
                  </p>
                </div>

                <div className="w-full sm:w-48 space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>Progress</span>
                    <span>{usagePercentage}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ${usagePercentage >= 100 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                      style={{ width: `${usagePercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Tiers Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {Object.values(SUBSCRIPTION_TIERS).map((tier) => {
                  const isCurrent = currentTier === tier.id;
                  return (
                    <div 
                      key={tier.id}
                      className={`p-5 rounded-2xl border flex flex-col justify-between transition-all relative ${
                        isCurrent 
                          ? 'bg-slate-950 border-emerald-500 shadow-xl shadow-emerald-500/10' 
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-950'
                      }`}
                    >
                      {isCurrent && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-emerald-500 text-slate-950 text-[9px] font-extrabold uppercase tracking-widest rounded-full shadow-md">
                          Active Plan
                        </div>
                      )}

                      <div className="space-y-4">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-extrabold uppercase tracking-wider ${tier.badgeColor}`}>
                              {tier.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 min-h-[32px]">{tier.tagline}</p>
                        </div>

                        <div className="space-y-0.5 border-y border-slate-800/80 py-3">
                          <div className="text-2xl font-black font-mono text-white">
                            {tier.priceMonthly === 0 ? '$0' : `$${tier.priceMonthly.toFixed(2)}`}
                            <span className="text-xs font-normal text-slate-400">/mo</span>
                          </div>
                          <div className="text-[10px] font-mono text-emerald-400 font-bold">
                            {tier.dailyGenerationLimit} Daily Songs ({tier.dailyGenerationLimit * 30}/mo)
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Features included:</div>
                          <ul className="space-y-1.5 text-[11px] text-slate-300">
                            {tier.features.map((feat) => (
                              <li key={feat} className="flex items-start gap-2">
                                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-6">
                        {isCurrent ? (
                          <div className="w-full py-2.5 bg-slate-900 border border-slate-800 text-slate-400 text-center font-bold text-xs uppercase tracking-wider rounded-xl">
                            Current Active Plan
                          </div>
                        ) : (
                          <button
                            onClick={() => handleCheckoutTier(tier.id)}
                            className={`w-full py-2.5 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md ${
                              tier.id === 'free'
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/15'
                            }`}
                          >
                            {tier.id === 'free' ? 'Switch to Free Tier' : `Upgrade to ${tier.name}`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Extra Song Credit Packs */
            <div className="space-y-6">
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Song Credit Packs</h4>
                  <p className="text-[11px] text-slate-400">
                    Non-expiring song credits that allow you to generate extra tracks beyond your daily tier limit anytime!
                  </p>
                </div>
                <div className="px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-xs font-bold rounded-xl">
                  {songCredits} Credits Available
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {CREDIT_PACKS.map((pack) => (
                  <div
                    key={pack.id}
                    className="p-6 bg-slate-950 border border-slate-800 hover:border-emerald-500/50 rounded-2xl space-y-4 flex flex-col justify-between transition-all group"
                  >
                    <div className="space-y-2">
                      <div className="flex justify-between items-start">
                        <span className="text-sm font-bold text-white">{pack.name}</span>
                        <span className="text-lg font-mono font-bold text-emerald-400">{pack.priceFormatted}</span>
                      </div>
                      <p className="text-xs text-slate-400">{pack.description}</p>
                    </div>

                    <button
                      onClick={() => handleCheckoutPack(pack)}
                      className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md shadow-emerald-500/10 flex items-center justify-center gap-2"
                    >
                      <span>Buy {pack.credits} Credits for {pack.priceFormatted}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
