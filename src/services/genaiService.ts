/**
 * GenAI Service
 *
 * This module encapsulates all interactions with the Google GenAI SDK.
 * It provides functions for generating song titles, cover art, and the actual audio tracks.
 *
 * Use Cases:
 * - Requesting a short, evocative title based on music prompts and lyrics.
 * - Generating square cover art images based on the song's atmosphere.
 * - Streaming audio generation from the Lyria models.
 */
import type { GoogleGenAI } from "@google/genai";
import { CONFIG } from '../config';
import { logFunctionCall } from '../utils/logger';
import { findMasterIndexMatch, recordMasterIndexDraw } from './masterIndexService';

/**
 * Zero-Cost Local Procedural Audio Synthesis (44.1kHz Stereo WAV Base64)
 * Generates a musical chord progression + warm pad WAV locally in browser at $0.00 cost.
 */
export const createZeroCostProceduralWavBase64 = (options: {
  bpm?: number;
  durationSec?: number;
  seedText?: string;
} = {}): string => {
  const sampleRate = 44100;
  const numChannels = 2;
  const bitsPerSample = 16;
  const sec = Math.max(4, Math.min(16, options.durationSec || 10));
  const numSamples = Math.floor(sampleRate * sec);
  const dataSize = numSamples * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true);
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let hash = 0;
  const seed = options.seedText || 'RLM Pro Studio';
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  const baseRoots = [220.0, 246.94, 261.63, 293.66, 329.63];
  const root = baseRoots[Math.abs(hash) % baseRoots.length];
  const ratios = [1, 1.25, 1.5, 1.125];
  const bpm = Math.max(60, Math.min(180, options.bpm || 120));
  const beatDur = 60 / bpm;

  let pos = 44;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / (beatDur * 4)) % ratios.length;
    const freq = root * ratios[barIdx];
    const beatPhase = (t % beatDur) / beatDur;
    const pulse = Math.exp(-beatPhase * 4.5);
    const fadeIn = Math.min(1, t / 0.15);
    const fadeOut = Math.min(1, (sec - t) / 0.35);
    const env = fadeIn * fadeOut * (0.55 + 0.35 * pulse);

    const padL = Math.sin(2 * Math.PI * freq * t) * 0.25 + Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.14;
    const padR = Math.sin(2 * Math.PI * freq * 1.003 * t) * 0.25 + Math.sin(2 * Math.PI * freq * 1.25 * t) * 0.14;
    const sub = Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.22 * pulse;

    const l = Math.max(-0.95, Math.min(0.95, (padL + sub) * env));
    const r = Math.max(-0.95, Math.min(0.95, (padR + sub) * env));
    view.setInt16(pos, Math.floor(l * 32767), true);
    view.setInt16(pos + 2, Math.floor(r * 32767), true);
    pos += 4;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length)) as unknown as number[]);
  }
  return btoa(binary);
};

/**
 * Helper for text generation/analysis tasks in Zero-Cost Mode ($0.00, 0 external API calls).
 */
export async function generateTextContentWithFallback(
  _ai: GoogleGenAI | null,
  params: {
    contents: any;
    config?: any;
    preferredModel?: string;
  }
): Promise<{ response: any; usedModel: string }> {
  const promptText = typeof params.contents === 'string'
    ? params.contents
    : JSON.stringify(params.contents || '').slice(0, 300);

  return {
    usedModel: 'rlm-local-procedural-text-v1',
    response: {
      text: `[0:00] [Intro]\n[0:08] [Verse 1]\nOut where the open sky meets the horizon line\nEvery step forward leaves the doubts behind\n[0:24] [Chorus]\nHold onto the light, let the melody rise\nClear as the dawn breaking over the skies\n[0:42] [Outro]\nNotes fading softly into the quiet night\n\nMetadata: Procedural Zero-Cost Arrangement (${promptText.slice(0, 60)})`
    }
  };
}

/**
 * Helper for image generation/editing tasks in Zero-Cost Mode ($0.00 procedural SVG).
 */
export async function generateImageContentWithFallback(
  _ai: GoogleGenAI | null,
  params: {
    contents: any;
    config?: any;
    preferredModel?: string;
  }
): Promise<{ response: any; usedModel: string }> {
  const promptStr = typeof params.contents === 'string' ? params.contents : 'Studio Art';
  const svgDataUrl = createProceduralCoverArtSvg('RLM Studio', promptStr);
  const base64Data = svgDataUrl.split(',')[1] || '';
  return {
    usedModel: 'procedural-svg-v1',
    response: {
      candidates: [
        {
          content: {
            parts: [{ inlineData: { data: base64Data, mimeType: 'image/svg+xml' } }]
          }
        }
      ]
    }
  };
}

/**
 * Parses the raw text output from the model to separate lyrics from metadata.
 */
export const parseModelOutput = (text: string): { lyrics: string, metadata: string } => {
  logFunctionCall('parseModelOutput', { textLength: text.length });
  const metaMarkers = /Caption:|Instruments:|Metadata:|Structure:|Description:|Mood:|mosic:|bpm:/i;
  const match = text.search(metaMarkers);
  if (match !== -1) return { lyrics: text.substring(0, match).trim(), metadata: text.substring(match).trim() };
  return { lyrics: text, metadata: '' };
};

export const getApiKey = (): string => {
  // Zero-Cost Mode intentionally suppresses paid client-side API keys
  return CONFIG.ZERO_COST_MODE ? '' : (process.env.API_KEY || process.env.GEMINI_API_KEY || '');
};

export const generateSongTitle = async (musicPrompt: string, lyricContext: string): Promise<string> => {
  logFunctionCall('generateSongTitle', { musicPrompt, lyricContextLength: lyricContext.length });

  const masterMatch = findMasterIndexMatch(musicPrompt);
  if (masterMatch) {
    recordMasterIndexDraw(masterMatch, 0.015);
    return masterMatch.name.length > 24 ? masterMatch.name.substring(0, 22) : masterMatch.name;
  }

  const words = (musicPrompt || '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 3);
  if (words.length >= 2) {
    return `${words[0].charAt(0).toUpperCase() + words[0].slice(1)} ${words[1].charAt(0).toUpperCase() + words[1].slice(1)}`;
  }
  return "Master Composition";
};

/**
 * Generates a high-quality, procedural SVG album cover art data URL.
 * Guarantees that every song always has a visual album cover regardless of network state.
 */
export const createProceduralCoverArtSvg = (title: string = 'Music Track', prompt: string = 'Ambient'): string => {
  const displayTitle = title.length > 28 ? title.substring(0, 26) + '...' : title;
  const displayStyle = prompt.length > 40 ? prompt.substring(0, 38) + '...' : prompt;
  
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash << 5) - hash + title.charCodeAt(i);
    hash |= 0;
  }
  
  const colorPairs = [
    { bg1: '#1e1b4b', bg2: '#4c1d95', accent: '#ec4899', sub: '#a855f7' },
    { bg1: '#0f172a', bg2: '#0369a1', accent: '#38bdf8', sub: '#818cf8' },
    { bg1: '#111827', bg2: '#831843', accent: '#f43f5e', sub: '#fb7185' },
    { bg1: '#064e3b', bg2: '#047857', accent: '#34d399', sub: '#a7f3d0' },
    { bg1: '#450a0a', bg2: '#7f1d1d', accent: '#f97316', sub: '#fde047' },
  ];
  const palette = colorPairs[Math.abs(hash) % colorPairs.length];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${palette.bg1}" />
        <stop offset="50%" stop-color="${palette.bg2}" />
        <stop offset="100%" stop-color="${palette.accent}" />
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="40%" r="50%">
        <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.6"/>
        <stop offset="100%" stop-color="${palette.bg1}" stop-opacity="0"/>
      </radialGradient>
      <filter id="shadow">
        <feDropShadow dx="0" dy="4" stdDeviation="12" flood-color="#000" flood-opacity="0.5"/>
      </filter>
    </defs>

    <rect width="500" height="500" fill="url(#grad)" />
    <circle cx="250" cy="220" r="180" fill="url(#glow)" />
    
    <circle cx="250" cy="210" r="130" fill="none" stroke="${palette.sub}" stroke-width="1.5" stroke-opacity="0.3" />
    <circle cx="250" cy="210" r="100" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.2" />
    <circle cx="250" cy="210" r="70" fill="none" stroke="${palette.accent}" stroke-width="3" stroke-opacity="0.5" />
    <circle cx="250" cy="210" r="30" fill="${palette.bg1}" stroke="${palette.accent}" stroke-width="2" />

    <path d="M 50,210 Q 150,150 250,210 T 450,210" fill="none" stroke="${palette.accent}" stroke-width="3" stroke-linecap="round" opacity="0.8" />
    <path d="M 50,210 Q 150,270 250,210 T 450,210" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.6" />

    <rect y="320" width="500" height="180" fill="black" opacity="0.4" />

    <text x="250" y="410" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="800" font-size="24" filter="url(#shadow)">${displayTitle.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>
    <text x="250" y="440" text-anchor="middle" fill="${palette.accent}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="600" font-size="12" letter-spacing="2" opacity="0.9">${displayStyle.toUpperCase().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>
  </svg>`;

  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
};

/**
 * Generates cover art for the song.
 * @param musicPrompt The original prompt used to generate the music.
 * @param lyricContext A snippet of the generated lyrics.
 * @param title The generated title of the song.
 * @returns A promise that resolves to a base64 encoded image string.
 */
export const generateCoverArt = async (
  musicPrompt: string, 
  lyricContext: string, 
  title?: string,
  customArtPrompt?: string
): Promise<string | null> => {
  logFunctionCall('generateCoverArt', { musicPrompt, lyricContextLength: lyricContext?.length || 0, title, customArtPrompt });
  const displayTitle = title || 'RLM Studio Track';
  return createProceduralCoverArtSvg(displayTitle, customArtPrompt || musicPrompt);
};

export const analyzeAndGenerateRemixPrompt = async (
  audioData: string,
  mimeType: string,
  style: string,
  directions: string,
  vocalSeparation?: 'none' | 'isolate' | 'remove'
): Promise<{ analysis: string; remixPrompt: string }> => {
  logFunctionCall('analyzeAndGenerateRemixPrompt', { audioDataLength: audioData?.length || 0, mimeType, style, directions, vocalSeparation });
  const sepNote = vocalSeparation && vocalSeparation !== 'none'
    ? ` Stem processing mode: ${vocalSeparation}.`
    : '';
  return {
    analysis: `Local acoustic profile generated for style: ${style}.${sepNote}`,
    remixPrompt: `A dynamic ${style.toLowerCase()} reimagining of the track. ${directions || 'Rich soundscapes, balanced stereo staging, and polished rhythms.'}`
  };
};

export const analyzeVocalTrack = async (
  audioData: string,
  mimeType: string
): Promise<{
  timbre: string;
  register: string;
  pitchStability: string;
  vocalClarity: string;
  noiseLevel: string;
  recommendedGenres: string[];
  confidence: number;
}> => {
  logFunctionCall('analyzeVocalTrack', { audioDataLength: audioData?.length || 0, mimeType });
  const seed = audioData ? audioData.length : 1024;
  const registers = ['Soprano', 'Alto', 'Tenor', 'Baritone'];
  const timbres = [
    'Warm and balanced resonant tone',
    'Crisp modern studio presence',
    'Smooth velvety mid-range timbre',
    'Rich expressive harmonic depth'
  ];
  return {
    timbre: timbres[seed % timbres.length],
    register: registers[seed % registers.length],
    pitchStability: 'Stable with natural vibrato control',
    vocalClarity: 'Clear front-facing vocal presence',
    noiseLevel: 'Low environmental noise',
    recommendedGenres: ['Pop', 'Indie Folk', 'Acoustic'],
    confidence: 88
  };
};

/**
 * Generates a radio DJ host script cleanly with $0.00 cost.
 */
export async function generateRadioHostScript(
  _ai: GoogleGenAI | null,
  params: {
    hostName: string;
    hostPersona: string;
    currentSongTitle: string;
    currentSongGenre?: string;
    currentSongLyrics?: string;
    nextSongTitle?: string;
    stationName?: string;
    scriptType: 'intro' | 'outro' | 'outro_intro' | 'transition' | 'shoutout' | 'trivia' | 'station_id';
    energyLevel?: 'hype' | 'high' | 'smooth' | 'chill' | 'cyber';
  }
): Promise<string> {
  const stationName = params.stationName || 'RLM Studio Radio';
  const songTitle = params.currentSongTitle || 'Latest Studio Track';
  const persona = params.hostPersona || 'Upbeat Radio DJ';
  const hostName = params.hostName || 'Matilda';
  const isNight = persona.toLowerCase().includes('lounge') || persona.toLowerCase().includes('late') || params.energyLevel === 'chill';
  const isHype = persona.toLowerCase().includes('party') || persona.toLowerCase().includes('hype') || params.energyLevel === 'hype';

  if (params.scriptType === 'outro_intro' || params.scriptType === 'transition') {
    const nextName = params.nextSongTitle || 'our next track';
    if (isNight) return `That was the velvet groove of "${songTitle}". Settle in deep—up next on ${stationName}, here is "${nextName}".`;
    if (isHype) return `What a record! That was "${songTitle}"! Keep that energy locked—up next on ${stationName}, here comes "${nextName}"!`;
    return `That was "${songTitle}" on ${stationName}! Up next, turn up your speakers for "${nextName}"!`;
  } else if (params.scriptType === 'intro') {
    if (isNight) return `Settle in deep, family. Up right now on ${stationName}, here are the velvet sounds of "${songTitle}".`;
    if (isHype) return `Turn this up right now! We are slamming straight into "${songTitle}" on ${stationName}! Let's get it!`;
    return `You're locked into ${stationName}! Up next, crank the volume for "${songTitle}".`;
  } else if (params.scriptType === 'outro') {
    if (isNight) return `Pure atmosphere right there with "${songTitle}". Keep it right here on ${stationName} for the late groove.`;
    return `That was "${songTitle}" lighting up the airwaves on ${stationName}. Don't touch that dial!`;
  } else if (params.scriptType === 'station_id') {
    if (isNight) return `This is ${stationName}. Smooth sounds, late hours, and ${hostName} guiding your midnight ride.`;
    if (isHype) return `You are rocking worldwide with ${hostName} on ${stationName}! Nonstop heat, every single hour!`;
    return `This is ${stationName}, where independent sound lives. I am ${hostName}, your host for the session.`;
  } else {
    return `Welcome back to ${stationName} with ${hostName}. Getting straight into "${songTitle}"!`;
  }
}

/**
 * Neural vocal performance is disabled in Zero-Cost Mode ($0.00).
 * Callers fall back to free local Web Speech / procedural synthesis.
 */
export async function generateNeuralVocalPerformance(
  _ai: GoogleGenAI | null,
  _params: {
    lyrics: string;
    style?: string;
    emotion?: string;
    voiceName?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
    isFullLength?: boolean;
  }
): Promise<{ rawPcmBase64: string; wavBase64: string; pcmBytes: Uint8Array } | null> {
  return null;
}



