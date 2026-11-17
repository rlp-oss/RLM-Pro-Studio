/**
 * Cost Tracker & Spend Cap Service for RLM Studio
 * Tracks real-time API generation costs for Google Lyria audio and custom album art,
 * enforces spend caps ($0.00 - $20.00) with a sliding bar down to free-only generations,
 * and synchronizes artwork embedding to WAV master files.
 */

import { SongResult } from '../../types';
import { CONFIG } from '../config';
import { embedArtworkAndMetadataInWav } from '../utils/wavArtworkEmbedder';

export const AUDIO_GENERATION_COST_PRO = 0.00; // $0.00 Zero-Cost Procedural Engine
export const AUDIO_GENERATION_COST_CLIP = 0.00; // $0.00 Zero-Cost Procedural Engine
export const AUDIO_GENERATION_COST = 0.00; // $0.00 Zero-Cost Procedural Engine
export const ALBUM_ART_GENERATION_COST = 0.00; // $0.00 Procedural SVG cover art

export const MAX_SPEND_CAP = 20.00; // $20.00 Maximum spend cap
export const MIN_SPEND_CAP = 0.00; // $0.00 = Free generations only

export interface CostSettings {
  spendCap: number; // Max budget between $0.00 and $20.00
  artCostCap: number; // Max budget for cover art ($0.00 - $20.00)
  isArtCapSyncedWithWav: boolean; // Syncs album art budget with WAV audio generations
  includeAlbumArtCost: boolean; // Flag to include cover art generation costs in calculations
  isFreeGenerationsOnly: boolean; // Spend cap set to 0.00 -> Free generations only
  audioCostPro: number;
  audioCostClip: number;
  albumArtCost: number;
}

export interface SpendMetrics {
  totalSpent: number;
  audioSpent: number;
  artSpent: number;
  vocalSpent: number;
  remainingBudget: number;
  spendCap: number;
  isFreeMode: boolean;
  spendCapReached: boolean;
  generationAllowed: boolean;
  tracksGeneratedCount: number;
  artGeneratedCount: number;
}

const COST_SETTINGS_KEY = 'rlm_cost_settings_v2';
const SPEND_HISTORY_KEY = 'rlm_spend_history_v2';

export const DEFAULT_COST_SETTINGS: CostSettings = {
  spendCap: 0.00,
  artCostCap: 0.00,
  isArtCapSyncedWithWav: true,
  includeAlbumArtCost: false,
  isFreeGenerationsOnly: true,
  audioCostPro: 0.00,
  audioCostClip: 0.00,
  albumArtCost: 0.00
};

export function getCostSettings(): CostSettings {
  if (CONFIG.ZERO_COST_MODE) {
    return DEFAULT_COST_SETTINGS;
  }
  try {
    const raw = localStorage.getItem(COST_SETTINGS_KEY);
    if (!raw) return DEFAULT_COST_SETTINGS;
    const parsed = JSON.parse(raw);
    const spendCap = Math.max(MIN_SPEND_CAP, Math.min(MAX_SPEND_CAP, Number(parsed.spendCap) || 0.00));
    const artCostCap = Math.max(MIN_SPEND_CAP, Math.min(MAX_SPEND_CAP, Number(parsed.artCostCap) || 0.00));
    return {
      ...DEFAULT_COST_SETTINGS,
      ...parsed,
      spendCap,
      artCostCap,
      isFreeGenerationsOnly: spendCap <= 0.001
    };
  } catch (err) {
    return DEFAULT_COST_SETTINGS;
  }
}

export function saveCostSettings(settings: Partial<CostSettings>): CostSettings {
  if (CONFIG.ZERO_COST_MODE) {
    try {
      localStorage.setItem(COST_SETTINGS_KEY, JSON.stringify(DEFAULT_COST_SETTINGS));
    } catch {}
    return DEFAULT_COST_SETTINGS;
  }
  const current = getCostSettings();
  const updated: CostSettings = {
    ...current,
    ...settings
  };
  
  // Enforce bounds
  updated.spendCap = Math.max(MIN_SPEND_CAP, Math.min(MAX_SPEND_CAP, Number(updated.spendCap)));
  updated.artCostCap = Math.max(MIN_SPEND_CAP, Math.min(MAX_SPEND_CAP, Number(updated.artCostCap)));
  updated.isFreeGenerationsOnly = updated.spendCap <= 0.001;

  // If synced with WAV, match art cap with global spend cap proportion
  if (updated.isArtCapSyncedWithWav) {
    updated.artCostCap = Math.min(updated.spendCap, updated.artCostCap);
  }

  try {
    localStorage.setItem(COST_SETTINGS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to save cost settings:', err);
  }
  return updated;
}

export function getSpendMetrics(songs: SongResult[] = []): SpendMetrics {
  const settings = getCostSettings();

  let audioSpent = 0;
  let artSpent = 0;
  let vocalSpent = 0;
  let tracksGeneratedCount = 0;
  let artGeneratedCount = 0;

  // Calculate from songs
  songs.forEach(song => {
    if (song.status === 'completed' || song.audioUrl) {
      tracksGeneratedCount++;
      const trackCost = song.duration === 'Clip (30s)' ? settings.audioCostClip : settings.audioCostPro;
      audioSpent += trackCost;

      if (song.coverImageUrl) {
        artGeneratedCount++;
        artSpent += settings.albumArtCost;
      }

      if (song.selectedVoiceId) {
        vocalSpent += 0.01;
      }
    }
  });

  // Also include historical accrued spend if present
  try {
    const historical = JSON.parse(localStorage.getItem(SPEND_HISTORY_KEY) || '{}');
    if (historical.accruedAudio) audioSpent = Math.max(audioSpent, Number(historical.accruedAudio));
    if (historical.accruedArt) artSpent = Math.max(artSpent, Number(historical.accruedArt));
  } catch {}

  const totalSpent = audioSpent + (settings.includeAlbumArtCost ? artSpent : 0) + vocalSpent;
  const remainingBudget = Math.max(0, settings.spendCap - totalSpent);
  const isFreeMode = settings.isFreeGenerationsOnly;
  const spendCapReached = !isFreeMode && totalSpent >= settings.spendCap;
  const generationAllowed = isFreeMode || totalSpent < settings.spendCap;

  return {
    totalSpent,
    audioSpent,
    artSpent,
    vocalSpent,
    remainingBudget,
    spendCap: settings.spendCap,
    isFreeMode,
    spendCapReached,
    generationAllowed,
    tracksGeneratedCount,
    artGeneratedCount
  };
}

export function recordAudioSpend(duration: string = 'Pro') {
  const settings = getCostSettings();
  const cost = duration === 'Clip (30s)' ? settings.audioCostClip : settings.audioCostPro;
  try {
    const historical = JSON.parse(localStorage.getItem(SPEND_HISTORY_KEY) || '{}');
    const accruedAudio = (Number(historical.accruedAudio) || 0) + cost;
    localStorage.setItem(SPEND_HISTORY_KEY, JSON.stringify({
      ...historical,
      accruedAudio
    }));
  } catch {}
}

export function recordArtSpend() {
  const settings = getCostSettings();
  try {
    const historical = JSON.parse(localStorage.getItem(SPEND_HISTORY_KEY) || '{}');
    const accruedArt = (Number(historical.accruedArt) || 0) + settings.albumArtCost;
    localStorage.setItem(SPEND_HISTORY_KEY, JSON.stringify({
      ...historical,
      accruedArt
    }));
  } catch {}
}

export function resetSpendMetrics(): SpendMetrics {
  try {
    localStorage.removeItem(SPEND_HISTORY_KEY);
  } catch {}
  return getSpendMetrics([]);
}

/**
 * Synchronize custom album art with WAV audio file.
 * Takes the cover artwork image data and embeds it into the WAV binary as ID3v2 APIC chunk.
 */
export async function synchronizeAlbumArtWithWav(
  wavBlobOrUrl: Blob | string,
  imageBlobOrUrl: Blob | string,
  metadata: {
    title?: string;
    artist?: string;
    album?: string;
    label?: string;
    isrc?: string;
  }
): Promise<Blob> {
  // Record art generation spend if needed
  recordArtSpend();

  let wavBlob: Blob;
  if (typeof wavBlobOrUrl === 'string') {
    const res = await fetch(wavBlobOrUrl);
    wavBlob = await res.blob();
  } else {
    wavBlob = wavBlobOrUrl;
  }

  return await embedArtworkAndMetadataInWav(wavBlob, imageBlobOrUrl, {
    title: metadata.title || 'Untitled Master',
    artist: metadata.artist || 'Rhythm Logic Publishing',
    album: metadata.album || 'Commercial Studio Release',
    label: metadata.label || 'Rhythm Logic Publishing',
    isrc: metadata.isrc
  });
}
