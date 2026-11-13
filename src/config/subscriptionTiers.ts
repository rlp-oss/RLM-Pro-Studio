export type SubscriptionTierId = 'free' | 'creator' | 'pro' | 'producer';

export interface SubscriptionTierConfig {
  id: SubscriptionTierId;
  name: string;
  tagline: string;
  priceMonthly: number;
  omegaPlanCode: string;
  dailyGenerationLimit: number;
  voiceModelsLimit: number; // 4, 10, 15, or 100 (all)
  hasFullVoiceCreatorAccess: boolean;
  hasFullAccessToEverything: boolean;
  badgeColor: string;
  badgeBg: string;
  features: string[];
}

export interface CreditPackOption {
  id: string;
  name: string;
  credits: number;
  price: number;
  priceFormatted: string;
  omegaPlanCode: string;
  description: string;
}

export const SUBSCRIPTION_TIERS: Record<SubscriptionTierId, SubscriptionTierConfig> = {
  free: {
    id: 'free',
    name: 'Free Tier',
    tagline: 'Ideal for trying out AI music creation',
    priceMonthly: 0,
    omegaPlanCode: 'omega_rlm_free_tier',
    dailyGenerationLimit: 10,
    voiceModelsLimit: 6,
    hasFullVoiceCreatorAccess: true,
    hasFullAccessToEverything: false,
    badgeColor: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/30',
    features: [
      '10 AI Song Generations per day (300/month)',
      'Access to 6 Voice Models',
      'Full Access to Voice Model Creator',
      'Option to purchase extra Song Credit Packs',
      'Standard MP3 audio previews'
    ]
  },
  creator: {
    id: 'creator',
    name: 'Creator Tier',
    tagline: 'For active songwriters and independent musicians',
    priceMonthly: 25.00,
    omegaPlanCode: 'omega_rlm_creator_25',
    dailyGenerationLimit: 50,
    voiceModelsLimit: 25,
    hasFullVoiceCreatorAccess: true,
    hasFullAccessToEverything: false,
    badgeColor: 'text-amber-400',
    badgeBg: 'bg-amber-500/10 border-amber-500/30',
    features: [
      '50 AI Song Generations per day (1,500/month)',
      'Access to 25 Premium Voice Models',
      'Full Access to Voice Model Creator',
      'Stem Separator & Multi-track Mixer',
      'High-quality WAV downloads',
      'Option to buy additional credit packs'
    ]
  },
  pro: {
    id: 'pro',
    name: 'Pro Studio Tier',
    tagline: 'Full power for professional music producers & studios',
    priceMonthly: 50.00,
    omegaPlanCode: 'omega_rlm_pro_50',
    dailyGenerationLimit: 150,
    voiceModelsLimit: 50,
    hasFullVoiceCreatorAccess: true,
    hasFullAccessToEverything: true,
    badgeColor: 'text-cyan-400',
    badgeBg: 'bg-cyan-500/10 border-cyan-500/30',
    features: [
      '150 AI Song Generations per day (4,500/month)',
      'Access to 50 Premium Voice Models',
      'Full Access to EVERYTHING in the Studio',
      'Full Stem Separator & Dual Track Mixer',
      'Interactive Chords & Sheet Music Generator',
      'Tab Editor & ASCII Guitar Tab Exporter',
      'AzuraCast Radio Broadcasting Studio',
      'Priority AI generation processing'
    ]
  },
  producer: {
    id: 'producer',
    name: 'Producer Level',
    tagline: 'The ultimate tier for record labels & power producers',
    priceMonthly: 100.00,
    omegaPlanCode: 'omega_rlm_producer_100',
    dailyGenerationLimit: 500,
    voiceModelsLimit: 100, // All voice models
    hasFullVoiceCreatorAccess: true,
    hasFullAccessToEverything: true,
    badgeColor: 'text-purple-400',
    badgeBg: 'bg-purple-500/10 border-purple-500/30',
    features: [
      '500 AI Song Generations per day (15,000/month)',
      'UNLOCKED: ALL 100 Voice Models',
      'Full Access to Voice Model Creator & Training Studio',
      'Full Access to ALL Studio Modules & DAW Tools',
      'Commercial Music Distribution Rights',
      'Dedicated VIP Cloud GPU Queue',
      'Unlimited 24-bit Lossless WAV Exporter'
    ]
  }
};

export const CREDIT_PACKS: CreditPackOption[] = [
  {
    id: 'pack-starter',
    name: '5 Song Credits',
    credits: 5,
    price: 2.99,
    priceFormatted: '$2.99',
    omegaPlanCode: 'omega_rlm_credits_5',
    description: '5 instant high-fidelity song generations. Never expires.'
  },
  {
    id: 'pack-pro',
    name: '15 Song Credits',
    credits: 15,
    price: 6.99,
    priceFormatted: '$6.99',
    omegaPlanCode: 'omega_rlm_credits_15',
    description: 'Best value! 15 instant song generations ($0.46/song).'
  },
  {
    id: 'pack-studio',
    name: '50 Song Credits',
    credits: 50,
    price: 19.99,
    priceFormatted: '$19.99',
    omegaPlanCode: 'omega_rlm_credits_50',
    description: 'Bulk studio pack for heavy production sessions.'
  }
];

export function getTierConfig(tierId?: string): SubscriptionTierConfig {
  if (tierId && tierId in SUBSCRIPTION_TIERS) {
    return SUBSCRIPTION_TIERS[tierId as SubscriptionTierId];
  }
  // Fallbacks for legacy tier names
  if (tierId === 'studio_pro') return SUBSCRIPTION_TIERS.pro;
  if (tierId === 'enterprise') return SUBSCRIPTION_TIERS.producer;
  return SUBSCRIPTION_TIERS.free;
}

export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export const OMEGA_FLEET_APP_META = {
  appId: 'rlm-pro-studio',
  badgeAppId: 'rlm-pro-studio',
  appCode: 'FT-ETHIC-RLM-AUDIO-2026',
  name: 'RLM Pro Studio',
  defaultCorridor: 'South Asia',
  repoUrl: 'https://github.com/rlp-oss/The-H.U.M.A.N.-Initiative-Omega',
} as const;

export interface OmegaSovereignRail {
  id: string;
  railName: string;
  settlementStandard: string;
  region: string;
  feeLabel: string;
  settlementSpeed: string;
}

export const OMEGA_SOVEREIGN_RAILS: OmegaSovereignRail[] = [
  {
    id: 'canada-rtr',
    railName: 'Interac e-Transfer / Payments Canada RTR',
    settlementStandard: 'ISO 20022 Real-Time Rail',
    region: 'Canada',
    feeLabel: '$0.05 flat',
    settlementSpeed: 'Under 10s',
  },
  {
    id: 'eu-sepa',
    railName: 'SEPA Instant Credit Transfer (SCT Inst)',
    settlementStandard: 'ISO 20022 XML / PSD3',
    region: 'European Union',
    feeLabel: '$0.02 flat',
    settlementSpeed: 'Under 10s',
  },
  {
    id: 'east-africa-mpesa',
    railName: 'M-Pesa / Stellar Aid Assist',
    settlementStandard: 'Mobile Money + USDC Anchor',
    region: 'Sub-Saharan Africa',
    feeLabel: '0.35% + $0.01',
    settlementSpeed: '5–15s',
  },
  {
    id: 'south-asia-upi',
    railName: 'UPI / National Instant Payment Switch',
    settlementStandard: 'NPCI / ISO 20022',
    region: 'South Asia',
    feeLabel: '$0.00',
    settlementSpeed: '< 3s',
  },
  {
    id: 'latam-pix',
    railName: 'Pix / Regional Instant Transfer',
    settlementStandard: 'ISO 20022 Central Bank Rail',
    region: 'Latin America',
    feeLabel: '$0.01 flat',
    settlementSpeed: 'Under 5s',
  },
];

export function computeCovenantSplit(grossUsd: number) {
  const gross = Number(Math.max(0, grossUsd).toFixed(2));
  const opsUsd = Number((gross * 0.5).toFixed(2));
  const societyFundUsd = Number((gross - opsUsd).toFixed(2));
  const poolAUsd = Number((societyFundUsd * 0.7).toFixed(2));
  const poolBUsd = Number((societyFundUsd * 0.15).toFixed(2));
  const poolCUsd = Number((societyFundUsd - poolAUsd - poolBUsd).toFixed(2));
  return { grossUsd: gross, opsUsd, societyFundUsd, poolAUsd, poolBUsd, poolCUsd };
}

