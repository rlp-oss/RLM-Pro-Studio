import { SongResult } from '../../types';
import { detectTrackGenre } from './genreDetector';

/**
 * Standard BPM Range Definition for DJ / Radio Station Playlist Management
 */
export interface BpmRangeConfig {
  id: string;
  name: string;
  tag: string;
  minBpm: number;
  maxBpm: number;
  description: string;
  color: 'indigo' | 'cyan' | 'emerald' | 'amber' | 'purple' | 'rose' | 'slate';
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  icon: string; // Emoji / label
  recommendedTransitionMode: string;
}

export const BPM_RANGES: BpmRangeConfig[] = [
  {
    id: 'bpm_ambient_downtempo',
    name: 'Ambient & Downtempo',
    tag: 'Downtempo',
    minBpm: 40,
    maxBpm: 84,
    description: 'Chillout, ambient soundscapes, slow lo-fi, and acoustic ballads',
    color: 'indigo',
    badgeBg: 'bg-indigo-950/80',
    badgeText: 'text-indigo-300',
    badgeBorder: 'border-indigo-800',
    icon: '🌙',
    recommendedTransitionMode: 'Slow Crossfade (4-6s) with reverb tail'
  },
  {
    id: 'bpm_groove_hiphop',
    name: 'Groove & Hip-Hop',
    tag: 'Groove',
    minBpm: 85,
    maxBpm: 104,
    description: 'Boom-bap hip-hop, neo-soul, reggae, chillhop, and smooth R&B',
    color: 'emerald',
    badgeBg: 'bg-emerald-950/80',
    badgeText: 'text-emerald-300',
    badgeBorder: 'border-emerald-800',
    icon: '🥁',
    recommendedTransitionMode: 'Beat-Matched Cut or 3s Crossover'
  },
  {
    id: 'bpm_midtempo_pop',
    name: 'Mid-Tempo Pop & Rock',
    tag: 'Mid-Tempo',
    minBpm: 105,
    maxBpm: 119,
    description: 'Classic rock, indie pop, funk, synth-pop, and alternative anthems',
    color: 'amber',
    badgeBg: 'bg-amber-950/80',
    badgeText: 'text-amber-300',
    badgeBorder: 'border-amber-800',
    icon: '🎸',
    recommendedTransitionMode: 'Direct 3s Crossover with Host Interjection'
  },
  {
    id: 'bpm_dance_club',
    name: 'House, Club & Synthwave',
    tag: 'Dance / Club',
    minBpm: 120,
    maxBpm: 134,
    description: 'Four-on-the-floor house, cyberpunk synthwave, electro, and dance-pop',
    color: 'purple',
    badgeBg: 'bg-purple-950/80',
    badgeText: 'text-purple-300',
    badgeBorder: 'border-purple-800',
    icon: '⚡',
    recommendedTransitionMode: 'Harmonic Beat-matched 3-4s Crossfade'
  },
  {
    id: 'bpm_high_energy',
    name: 'High Energy & Hard Rock',
    tag: 'High Energy',
    minBpm: 135,
    maxBpm: 159,
    description: 'Trance, industrial metal, punk rock, techno, and fast EDM',
    color: 'rose',
    badgeBg: 'bg-rose-950/80',
    badgeText: 'text-rose-300',
    badgeBorder: 'border-rose-800',
    icon: '🔥',
    recommendedTransitionMode: 'High-Impact Snappy Drop / Power Crossover'
  },
  {
    id: 'bpm_hyper_dnb',
    name: 'Hyper & Drum & Bass',
    tag: 'DnB / Hyper',
    minBpm: 160,
    maxBpm: 240,
    description: 'Drum & bass, jungle, breakcore, speed metal, and hyperpop',
    color: 'cyan',
    badgeBg: 'bg-cyan-950/80',
    badgeText: 'text-cyan-300',
    badgeBorder: 'border-cyan-800',
    icon: '🚀',
    recommendedTransitionMode: 'Double-Time Snappy Drop or Echo Out'
  }
];

export interface ExtractedTempoResult {
  bpm: number;
  confidence: 'explicit' | 'sheet_data' | 'metadata_json' | 'metadata_text' | 'prompt_directive' | 'band_profile' | 'genre_inferred' | 'default_fallback';
  rangeCategory: BpmRangeConfig;
  sourceDetail: string;
}

export interface BpmTransitionInfo {
  diff: number;
  percentageDiff: number;
  quality: 'seamless' | 'smooth' | 'moderate' | 'abrupt';
  label: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  transitionAdvice: string;
}

export interface BpmRangeGroup {
  range: BpmRangeConfig;
  tracks: SongResult[];
  avgBpm: number;
  totalDurationSeconds: number;
}

/**
 * Extracts tempo (BPM) from track properties, metadata, lyrics, prompt, or sheet music.
 */
export function extractTrackTempo(track: Partial<SongResult> | null | undefined): ExtractedTempoResult {
  if (!track) {
    const defaultRange = BPM_RANGES[3]; // 120-134
    return {
      bpm: 120,
      confidence: 'default_fallback',
      rangeCategory: defaultRange,
      sourceDetail: 'No track data provided (Defaulted to 120 BPM)'
    };
  }

  // 1. Direct explicit bpm field
  if (typeof track.bpm === 'number' && track.bpm >= 40 && track.bpm <= 260) {
    const range = getBpmRangeConfig(track.bpm);
    return {
      bpm: Math.round(track.bpm),
      confidence: 'explicit',
      rangeCategory: range,
      sourceDetail: `Explicit track.bpm property: ${track.bpm} BPM`
    };
  }

  // 2. Chords and Sheet Music data
  if (track.chordsAndSheetMusic?.bpm && typeof track.chordsAndSheetMusic.bpm === 'number' && track.chordsAndSheetMusic.bpm >= 40) {
    const bpm = Math.round(track.chordsAndSheetMusic.bpm);
    const range = getBpmRangeConfig(bpm);
    return {
      bpm,
      confidence: 'sheet_data',
      rangeCategory: range,
      sourceDetail: `Sheet music score notation: ${bpm} BPM`
    };
  }

  // 3. Metadata parsing (JSON or text tokens)
  if (track.metadata && typeof track.metadata === 'string') {
    // Try parsing metadata as JSON
    try {
      if (track.metadata.trim().startsWith('{') && track.metadata.trim().endsWith('}')) {
        const parsed = JSON.parse(track.metadata);
        if (parsed && typeof parsed.bpm === 'number' && parsed.bpm >= 40 && parsed.bpm <= 260) {
          const bpm = Math.round(parsed.bpm);
          return {
            bpm,
            confidence: 'metadata_json',
            rangeCategory: getBpmRangeConfig(bpm),
            sourceDetail: `JSON metadata payload: ${bpm} BPM`
          };
        }
        if (parsed && typeof parsed.tempo === 'number' && parsed.tempo >= 40 && parsed.tempo <= 260) {
          const bpm = Math.round(parsed.tempo);
          return {
            bpm,
            confidence: 'metadata_json',
            rangeCategory: getBpmRangeConfig(bpm),
            sourceDetail: `JSON metadata tempo field: ${bpm} BPM`
          };
        }
      }
    } catch {}

    // Regex text scan in metadata
    const metaBpmMatch = track.metadata.match(/(?:bpm|tempo|speed)[:\s=]*(\d{2,3})/i) ||
                         track.metadata.match(/(\d{2,3})\s*bpm/i) ||
                         track.metadata.match(/\[TEMPO\]:\s*(\d{2,3})/i);
    if (metaBpmMatch) {
      const parsedVal = parseInt(metaBpmMatch[1], 10);
      if (parsedVal >= 40 && parsedVal <= 260) {
        return {
          bpm: parsedVal,
          confidence: 'metadata_text',
          rangeCategory: getBpmRangeConfig(parsedVal),
          sourceDetail: `Parsed from metadata header: "${metaBpmMatch[0]}"`
        };
      }
    }
  }

  // 4. Prompt directives scanning ([TEMPO]: 128 BPM, 128 BPM, tempo: 128)
  const textCorpus = [
    track.fullPrompt || '',
    track.originalPrompt || '',
    track.lyrics || '',
    track.customLyrics || '',
    track.notes || ''
  ].join('\n');

  if (textCorpus) {
    const promptBpmMatch = textCorpus.match(/\[TEMPO\]:\s*(\d{2,3})/i) ||
                          textCorpus.match(/(?:tempo|bpm)[:\s=]*(\d{2,3})\s*(?:bpm)?/i) ||
                          textCorpus.match(/\b(\d{2,3})\s*bpm\b/i);
    if (promptBpmMatch) {
      const parsedVal = parseInt(promptBpmMatch[1], 10);
      if (parsedVal >= 40 && parsedVal <= 260) {
        return {
          bpm: parsedVal,
          confidence: 'prompt_directive',
          rangeCategory: getBpmRangeConfig(parsedVal),
          sourceDetail: `Extracted from prompt directive: "${promptBpmMatch[0]}"`
        };
      }
    }
  }

  // 5. Band Profile signature tempo
  if (track.bandProfile?.tempoRange) {
    const defaultTempo = track.bandProfile.tempoRange.default || 
      Math.round((track.bandProfile.tempoRange.min + track.bandProfile.tempoRange.max) / 2);
    if (defaultTempo >= 40 && defaultTempo <= 260) {
      return {
        bpm: defaultTempo,
        confidence: 'band_profile',
        rangeCategory: getBpmRangeConfig(defaultTempo),
        sourceDetail: `Band discography profile (${track.bandProfile.name}): ${defaultTempo} BPM`
      };
    }
  }

  // 6. Intelligent Genre Detection inference
  const genreResult = detectTrackGenre(track as any);
  if (genreResult.suggestedBpm && genreResult.suggestedBpm >= 40 && genreResult.suggestedBpm <= 260) {
    const inferredBpm = genreResult.suggestedBpm;
    return {
      bpm: inferredBpm,
      confidence: 'genre_inferred',
      rangeCategory: getBpmRangeConfig(inferredBpm),
      sourceDetail: `Genre detection inference (${genreResult.detectedGenre}): ~${inferredBpm} BPM`
    };
  }

  // 7. Fallback standard default (120 BPM)
  const fallbackBpm = 120;
  return {
    bpm: fallbackBpm,
    confidence: 'default_fallback',
    rangeCategory: getBpmRangeConfig(fallbackBpm),
    sourceDetail: 'Standard studio fallback (120 BPM)'
  };
}

/**
 * Returns the matching BPM range configuration for a given tempo
 */
export function getBpmRangeConfig(bpm: number): BpmRangeConfig {
  const safeBpm = Math.max(40, Math.min(260, Math.round(bpm)));
  const found = BPM_RANGES.find(r => safeBpm >= r.minBpm && safeBpm <= r.maxBpm);
  if (found) return found;
  if (safeBpm < 85) return BPM_RANGES[0];
  return BPM_RANGES[BPM_RANGES.length - 1];
}

/**
 * Synchronizes a list of tracks so that every track contains an explicit, extracted tempo.
 */
export function syncTrackTempos(tracks: SongResult[]): { syncedTracks: SongResult[]; updatedCount: number } {
  let updatedCount = 0;
  const syncedTracks = tracks.map(track => {
    const extracted = extractTrackTempo(track);
    if (track.bpm !== extracted.bpm) {
      updatedCount++;
      return {
        ...track,
        bpm: extracted.bpm
      };
    }
    return track;
  });

  return { syncedTracks, updatedCount };
}

/**
 * Groups tracks into structured BPM Range buckets for radio playlist management
 */
export function groupTracksByBpmRange(tracks: SongResult[]): BpmRangeGroup[] {
  const groups: Map<string, { range: BpmRangeConfig; tracks: SongResult[] }> = new Map();

  // Initialize all ranges
  BPM_RANGES.forEach(range => {
    groups.set(range.id, { range, tracks: [] });
  });

  // Assign tracks to ranges
  tracks.forEach(track => {
    const tempo = extractTrackTempo(track);
    const rangeId = tempo.rangeCategory.id;
    if (groups.has(rangeId)) {
      groups.get(rangeId)!.tracks.push({
        ...track,
        bpm: tempo.bpm
      });
    }
  });

  // Convert to formatted array with statistics
  return Array.from(groups.values()).map(group => {
    const trackList = group.tracks;
    const avgBpm = trackList.length > 0
      ? Math.round(trackList.reduce((acc, t) => acc + (t.bpm || extractTrackTempo(t).bpm), 0) / trackList.length)
      : Math.round((group.range.minBpm + group.range.maxBpm) / 2);

    const totalDurationSeconds = trackList.reduce((acc, t) => {
      let sec = 180;
      if (typeof t.duration === 'number' && t.duration > 0) sec = t.duration;
      return acc + sec;
    }, 0);

    return {
      range: group.range,
      tracks: trackList,
      avgBpm,
      totalDurationSeconds
    };
  });
}

/**
 * Calculates transition compatibility between two tracks based on BPM delta.
 */
export function calculateBpmTransition(bpmA: number, bpmB: number): BpmTransitionInfo {
  const safeA = Math.max(40, bpmA || 120);
  const safeB = Math.max(40, bpmB || 120);
  const diff = Math.abs(safeA - safeB);
  const percentageDiff = parseFloat(((diff / safeA) * 100).toFixed(1));

  if (diff <= 4) {
    return {
      diff,
      percentageDiff,
      quality: 'seamless',
      label: diff === 0 ? 'Exact Tempo Match' : `Harmonic Blend (±${diff} BPM)`,
      badgeBg: 'bg-emerald-950/80',
      badgeText: 'text-emerald-300',
      badgeBorder: 'border-emerald-700/80',
      transitionAdvice: 'Perfect for seamless 3-second crossover or beat-matched mixing.'
    };
  }

  if (diff <= 12) {
    return {
      diff,
      percentageDiff,
      quality: 'smooth',
      label: `Smooth Transition (±${diff} BPM)`,
      badgeBg: 'bg-cyan-950/80',
      badgeText: 'text-cyan-300',
      badgeBorder: 'border-cyan-700/80',
      transitionAdvice: 'Smooth transition. Host voiceover outro/intro creates a natural energy shift.'
    };
  }

  if (diff <= 25) {
    return {
      diff,
      percentageDiff,
      quality: 'moderate',
      label: `Noticeable Shift (±${diff} BPM)`,
      badgeBg: 'bg-amber-950/80',
      badgeText: 'text-amber-300',
      badgeBorder: 'border-amber-700/80',
      transitionAdvice: 'Noticeable tempo shift. Recommended to use a Station ID jingle or AI DJ comment between songs.'
    };
  }

  return {
    diff,
    percentageDiff,
    quality: 'abrupt',
    label: `Tempo Jump (±${diff} BPM)`,
    badgeBg: 'bg-rose-950/80',
    badgeText: 'text-rose-300',
    badgeBorder: 'border-rose-700/80',
    transitionAdvice: 'Large tempo jump. Re-order queue or use full host interjection & sweep jingle to reset vibe.'
  };
}

export type SmoothTransitionStrategy = 
  | 'energy_arc' 
  | 'ascending' 
  | 'descending' 
  | 'grouped_ranges' 
  | 'minimal_delta' 
  | 'harmonic_flow';

export interface PlaylistTransitionScore {
  overallScore: number; // 0 to 100
  averageBpmDelta: number;
  seamlessCount: number;
  smoothCount: number;
  moderateCount: number;
  abruptCount: number;
  totalTransitions: number;
  summaryLabel: string;
  qualityGrade: 'A+' | 'A' | 'B' | 'C' | 'D';
}

/**
 * Calculates transition score and statistics across a full playlist sequence.
 */
export function calculatePlaylistTransitionScore(tracks: SongResult[]): PlaylistTransitionScore {
  if (!tracks || tracks.length <= 1) {
    return {
      overallScore: 100,
      averageBpmDelta: 0,
      seamlessCount: 0,
      smoothCount: 0,
      moderateCount: 0,
      abruptCount: 0,
      totalTransitions: 0,
      summaryLabel: 'Single Track / Perfect Flow',
      qualityGrade: 'A+'
    };
  }

  let totalDelta = 0;
  let seamlessCount = 0;
  let smoothCount = 0;
  let moderateCount = 0;
  let abruptCount = 0;
  const totalTransitions = tracks.length - 1;

  for (let i = 0; i < tracks.length - 1; i++) {
    const bpmA = tracks[i].bpm || extractTrackTempo(tracks[i]).bpm;
    const bpmB = tracks[i + 1].bpm || extractTrackTempo(tracks[i + 1]).bpm;
    const info = calculateBpmTransition(bpmA, bpmB);
    totalDelta += info.diff;

    if (info.quality === 'seamless') seamlessCount++;
    else if (info.quality === 'smooth') smoothCount++;
    else if (info.quality === 'moderate') moderateCount++;
    else abruptCount++;
  }

  const averageBpmDelta = parseFloat((totalDelta / totalTransitions).toFixed(1));

  // Weight score calculation: Seamless (+100%), Smooth (+85%), Moderate (+50%), Abrupt (-20%)
  const weightedPoints = (seamlessCount * 100) + (smoothCount * 85) + (moderateCount * 50) + (abruptCount * 10);
  const rawScore = Math.round(weightedPoints / totalTransitions);
  const overallScore = Math.max(0, Math.min(100, rawScore));

  let qualityGrade: 'A+' | 'A' | 'B' | 'C' | 'D' = 'A+';
  let summaryLabel = 'Harmonic Broadcast Perfection';

  if (overallScore >= 92) {
    qualityGrade = 'A+';
    summaryLabel = 'Broadcast Masterclass • Pristine Flow';
  } else if (overallScore >= 80) {
    qualityGrade = 'A';
    summaryLabel = 'Smooth Harmonic Transitions';
  } else if (overallScore >= 65) {
    qualityGrade = 'B';
    summaryLabel = 'Good Flow • Minor Energy Shifts';
  } else if (overallScore >= 50) {
    qualityGrade = 'C';
    summaryLabel = 'Noticeable Tempo Gaps • AI DJ Advised';
  } else {
    qualityGrade = 'D';
    summaryLabel = 'Abrupt Tempo Shifts • Optimization Recommended';
  }

  return {
    overallScore,
    averageBpmDelta,
    seamlessCount,
    smoothCount,
    moderateCount,
    abruptCount,
    totalTransitions,
    summaryLabel,
    qualityGrade
  };
}

/**
 * Intelligently sorts and re-orders a playlist/rotation for optimal smooth transitions.
 */
export function sortTracksForSmoothTransitions(
  tracks: SongResult[],
  strategy: SmoothTransitionStrategy = 'energy_arc'
): SongResult[] {
  if (tracks.length <= 1) return [...tracks];

  // Ensure all tracks have their extracted BPM
  const prepared = tracks.map(t => ({
    ...t,
    bpm: extractTrackTempo(t).bpm
  }));

  if (strategy === 'ascending') {
    // 60 BPM -> 160 BPM smooth energy climb
    return [...prepared].sort((a, b) => (a.bpm || 120) - (b.bpm || 120));
  }

  if (strategy === 'descending') {
    // 160 BPM -> 60 BPM chilldown
    return [...prepared].sort((a, b) => (b.bpm || 120) - (a.bpm || 120));
  }

  if (strategy === 'grouped_ranges') {
    // Group into BPM clusters and sort within clusters
    const groups = groupTracksByBpmRange(prepared);
    const result: SongResult[] = [];
    groups.forEach(g => {
      const sortedInGroup = [...g.tracks].sort((a, b) => (a.bpm || 120) - (b.bpm || 120));
      result.push(...sortedInGroup);
    });
    return result;
  }

  if (strategy === 'minimal_delta' || strategy === 'harmonic_flow') {
    // Greedy Nearest-Neighbor Traveling Salesman for BPM delta minimization
    // Yields mathematically minimal tempo jump between consecutive tracks
    const remaining = [...prepared];
    // Start with the first track or the track closest to mid-tempo (120 BPM)
    remaining.sort((a, b) => Math.abs((a.bpm || 120) - 120) - Math.abs((b.bpm || 120) - 120));
    const chain: SongResult[] = [remaining.shift()!];

    while (remaining.length > 0) {
      const lastBpm = chain[chain.length - 1].bpm || 120;
      let closestIdx = 0;
      let minDiff = Infinity;

      for (let i = 0; i < remaining.length; i++) {
        const diff = Math.abs((remaining[i].bpm || 120) - lastBpm);
        if (diff < minDiff) {
          minDiff = diff;
          closestIdx = i;
        }
      }

      chain.push(remaining.splice(closestIdx, 1)[0]);
    }

    return chain;
  }

  // Default: DJ Energy Arc (Warm-up ➔ Mid Build ➔ Peak Energy ➔ Smooth Outro)
  const sorted = [...prepared].sort((a, b) => (a.bpm || 120) - (b.bpm || 120));
  const midIndex = Math.floor(sorted.length / 2);
  
  // Distribute so it starts with warm-up, builds to peak in the middle, and closes out gracefully
  const lowerHalf = sorted.slice(0, midIndex);
  const upperHalf = sorted.slice(midIndex);

  // Flow: Low-Mid -> Peak High -> Down to Cooldown
  return [...lowerHalf, ...upperHalf.reverse()];
}

/**
 * Creates preset smart radio folders based on BPM ranges
 */
export function createBpmRangeFolders(tracks: SongResult[]): {
  id: string;
  name: string;
  description: string;
  color: 'indigo' | 'emerald' | 'amber' | 'purple' | 'rose' | 'cyan' | 'slate';
  songIds: string[];
  avgBpm: number;
}[] {
  const groups = groupTracksByBpmRange(tracks);
  return groups
    .filter(g => g.tracks.length > 0)
    .map(g => ({
      id: `folder_${g.range.id}`,
      name: `${g.range.icon} ${g.range.name}`,
      description: `${g.range.description} (${g.range.minBpm}-${g.range.maxBpm} BPM)`,
      color: g.range.color,
      songIds: g.tracks.map(t => t.id),
      avgBpm: g.avgBpm
    }));
}
