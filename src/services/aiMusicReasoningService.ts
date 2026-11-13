import { BandProfile } from '../../types';
import { 
  getStoredBandProfiles, 
  getOrCreateBandProfileForSong, 
  findMatchingBandProfile, 
  generateCreativeBandName,
  PUBLISHING_LABEL 
} from './bandProfileService';
import { 
  findMasterIndexMatch, 
  recordMasterIndexDraw, 
  getMasterIndexMetrics 
} from './masterIndexService';

export interface ReasonedMusicAnalysis {
  analyzedGenre: string;
  subgenre: string;
  mood: string;
  bpm: number;
  musicalKey: string;
  vocalStyle: string;
  vocalGender: 'Female' | 'Male' | 'Duet' | 'Group' | 'Instrumental';
  instruments: string[];
  bandName: string;
  albumTitle: string;
  bandBio: string;
  reasoningExplanation: string;
  customPromptDirective: string;
  bandProfile: BandProfile;
  isNewBand: boolean;
  isFromMasterIndex?: boolean;
}

/**
 * Reason and analyze user prompt and custom instructions.
 * First checks the Master Index to draw pre-computed blueprints and keep API costs at $0.00.
 * Falls back to Gemini 3.8 Flash only if no blueprint or cache hit exists.
 */
export async function analyzePromptAndReasonBand(params: {
  prompt: string;
  customInstructions?: string;
  genreHint?: string;
  apiKey?: string;
}): Promise<ReasonedMusicAnalysis> {
  const existingBands = getStoredBandProfiles();
  const trimmedPrompt = params.prompt?.trim() || '';
  const trimmedInstructions = params.customInstructions?.trim() || '';
  const trimmedGenreHint = params.genreHint?.trim() || '';

  // 1. MASTER INDEX DRAW CHECK (Zero-API Cost First Strategy)
  const masterMetrics = getMasterIndexMetrics();
  const masterMatch = findMasterIndexMatch(trimmedPrompt, trimmedGenreHint);

  if (masterMatch || masterMetrics.masterIndexOnlyMode) {
    const blueprint = masterMatch || findMasterIndexMatch('Synthwave')!;
    if (blueprint) {
      recordMasterIndexDraw(blueprint, 0.045);
      
      const bandRes = getOrCreateBandProfileForSong({
        genre: blueprint.genre,
        prompt: trimmedPrompt || blueprint.suggestedPrompt,
        customInstructions: trimmedInstructions || blueprint.mood,
        vocalStyle: blueprint.vocalStyle,
        vocalGender: blueprint.vocalGender,
        instruments: blueprint.instruments,
        suggestedBandName: blueprint.suggestedBandName
      });

      return {
        analyzedGenre: blueprint.genre,
        subgenre: blueprint.subgenre,
        mood: blueprint.mood,
        bpm: blueprint.bpm,
        musicalKey: blueprint.musicalKey,
        vocalStyle: blueprint.vocalStyle,
        vocalGender: blueprint.vocalGender,
        instruments: blueprint.instruments,
        bandName: bandRes.band.name,
        albumTitle: `${blueprint.name} EP`,
        bandBio: blueprint.bandBio || bandRes.band.bio,
        reasoningExplanation: `Instant Master Index Match (${blueprint.name}). Bypassed cloud API to save 100% token cost.`,
        customPromptDirective: blueprint.suggestedPrompt,
        bandProfile: bandRes.band,
        isNewBand: bandRes.isNewBand,
        isFromMasterIndex: true
      };
    }
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.apiKey) {
      headers['x-goog-api-key'] = params.apiKey;
    }

    const res = await fetch('/api/analyze-prompt-band', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt: trimmedPrompt,
        customInstructions: trimmedInstructions,
        genreHint: trimmedGenreHint,
        existingBands,
        apiKey: params.apiKey
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.success && data?.data) {
        const d = data.data;
        const analyzedGenre = d.analyzedGenre || trimmedGenreHint || 'Modern Alternative';
        
        let band: BandProfile;
        let isNewBand = false;

        // Check if matched to an existing band
        if (d.matchedExistingBandId) {
          const found = existingBands.find(b => b.id === d.matchedExistingBandId);
          if (found) {
            band = found;
          } else {
            const res = getOrCreateBandProfileForSong({
              genre: analyzedGenre,
              prompt: trimmedPrompt,
              customInstructions: trimmedInstructions,
              vocalStyle: d.vocalStyle,
              vocalGender: d.vocalGender,
              instruments: d.instruments,
              suggestedBandName: d.bandName
            });
            band = res.band;
            isNewBand = res.isNewBand;
          }
        } else {
          const res = getOrCreateBandProfileForSong({
            genre: analyzedGenre,
            prompt: trimmedPrompt,
            customInstructions: trimmedInstructions,
            vocalStyle: d.vocalStyle,
            vocalGender: d.vocalGender,
            instruments: d.instruments,
            suggestedBandName: d.bandName
          });
          band = res.band;
          isNewBand = res.isNewBand;
        }

        return {
          analyzedGenre,
          subgenre: d.subgenre || analyzedGenre,
          mood: d.mood || 'Vibrant & Expressive',
          bpm: Number(d.bpm) || 120,
          musicalKey: d.musicalKey || 'C Major',
          vocalStyle: d.vocalStyle || band.vocalStyle,
          vocalGender: (d.vocalGender as any) || band.vocalGender,
          instruments: Array.isArray(d.instruments) && d.instruments.length > 0 ? d.instruments : band.instruments,
          bandName: band.name,
          albumTitle: d.albumTitle || band.currentAlbumTitle,
          bandBio: d.bandBio || band.bio,
          reasoningExplanation: d.reasoningExplanation || 'Intelligently reasoned from your custom musical instructions.',
          customPromptDirective: d.customPromptDirective || trimmedPrompt,
          bandProfile: band,
          isNewBand
        };
      }
    }
  } catch (err) {
    console.warn('Backend prompt reasoning failed, using dynamic local synthesis:', err);
  }

  // Robust offline/fallback reasoning heuristic
  const fallbackGenre = trimmedGenreHint || extractGenreFromPrompt(trimmedPrompt, trimmedInstructions);
  const matched = findMatchingBandProfile(fallbackGenre, trimmedPrompt);

  let band: BandProfile;
  let isNewBand = false;

  if (matched) {
    band = matched;
  } else {
    const res = getOrCreateBandProfileForSong({
      genre: fallbackGenre,
      prompt: trimmedPrompt,
      customInstructions: trimmedInstructions,
      suggestedBandName: generateCreativeBandName(fallbackGenre, trimmedPrompt)
    });
    band = res.band;
    isNewBand = res.isNewBand;
  }

  return {
    analyzedGenre: fallbackGenre,
    subgenre: trimmedInstructions || fallbackGenre,
    mood: 'Dynamic & Authentic',
    bpm: band.tempoRange?.default || 120,
    musicalKey: band.musicalKeys?.[0] || 'C Major',
    vocalStyle: band.vocalStyle,
    vocalGender: band.vocalGender,
    instruments: band.instruments,
    bandName: band.name,
    albumTitle: band.currentAlbumTitle,
    bandBio: band.bio,
    reasoningExplanation: `Analyzed from custom prompt: mapped to ${band.name} on ${PUBLISHING_LABEL}.`,
    customPromptDirective: trimmedPrompt,
    bandProfile: band,
    isNewBand
  };
}

function extractGenreFromPrompt(prompt: string, instructions: string): string {
  const combined = (prompt + ' ' + instructions).toLowerCase();
  
  if (combined.includes('synthwave') || combined.includes('retrowave')) return 'Synthwave & Retrowave';
  if (combined.includes('cyberpunk') || combined.includes('future bass')) return 'Cyberpunk EDM & Future Bass';
  if (combined.includes('metal') || combined.includes('djent') || combined.includes('prog metal')) return 'Industrial Prog Metal & Djent';
  if (combined.includes('shoegaze') || combined.includes('dream pop')) return 'Indie Rock & Dream Pop';
  if (combined.includes('trap') || combined.includes('808') || combined.includes('hip-hop')) return 'Hip-Hop & Melodic Trap';
  if (combined.includes('neo-soul') || combined.includes('r&b') || combined.includes('soul')) return 'R&B & Neo-Soul Grooves';
  if (combined.includes('country') || combined.includes('americana') || combined.includes('outlaw')) return 'Country & Modern Americana';
  if (combined.includes('lo-fi') || combined.includes('lofi') || combined.includes('chillhop')) return 'Lo-Fi Chillhop & Study Beats';
  if (combined.includes('phonk') || combined.includes('drift')) return 'TikTok Phonk & Drift Energy';
  if (combined.includes('jazz') || combined.includes('bossa')) return 'Modern Jazz & Bossa Nova';
  if (combined.includes('afrobeat') || combined.includes('amapiano')) return 'Afrobeat & Amapiano Rhythm';
  if (combined.includes('pop') || combined.includes('dance')) return 'Modern Electropop & Dance';
  if (combined.includes('gothic') || combined.includes('darkwave')) return 'Darkwave & Gothic Electro';
  if (combined.includes('celtic') || combined.includes('folk')) return 'Celtic Symphonic Folk';

  // Capitalize first 3 words of prompt or instructions if short
  if (instructions.trim()) return instructions.trim().slice(0, 35);
  if (prompt.trim()) {
    const words = prompt.trim().split(/\s+/).slice(0, 3).join(' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  return 'Modern Alternative';
}
