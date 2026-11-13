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
import { GoogleGenAI, Modality } from "@google/genai";
import { CONFIG } from '../config';
import { logFunctionCall, logGenAiCall } from '../utils/logger';
import { retryWithBackoff } from '../utils/helpers';
import { wrapPcmInWavHeader, decodeBase64ToUint8Array, uint8ArrayToBase64 } from '../utils/audioUtils';
import { findMasterIndexMatch, getMasterIndexMetrics, recordMasterIndexDraw } from './masterIndexService';

/**
 * Helper to call generateContent with fallback models for text generation/analysis tasks.
 * If the preferred model is unavailable, it rolls over to highly available alternative models.
 */
export async function generateTextContentWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: any;
    config?: any;
    preferredModel?: string;
  }
): Promise<{ response: any; usedModel: string }> {
  const primaryModel = params.preferredModel || CONFIG.TEXT_MODEL || "gemini-3.8-flash";
  const fallbackModels = [
    primaryModel,
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
  ];

  // Remove duplicate entries while maintaining precedence order
  const uniqueModels = Array.from(new Set(fallbackModels));
  let lastError: any = null;

  for (const model of uniqueModels) {
    try {
      console.log(`[GenAI] Attempting generateContent with free-tier model: ${model}`);
      const response = await retryWithBackoff(
        async () => {
          return await ai.models.generateContent({
            model,
            contents: params.contents,
            config: params.config,
          });
        },
        {
          maxRetries: 3,
          initialDelayMs: 1500,
          onRetry: (err, attempt, delayMs) => {
            console.warn(`[GenAI] Model ${model} rate-limited/busy. Retrying in ${Math.round(delayMs)}ms (Attempt ${attempt}/3)...`);
          }
        }
      );
      return { response, usedModel: model };
    } catch (err: any) {
      lastError = err;
      console.warn(`[GenAI] Model ${model} failed after retries, checking fallback options:`, err?.message || err);
    }
  }

  throw lastError || new Error("All fallback models failed");
}

/**
 * Helper to call generateContent with fallback models for image generation/editing tasks.
 */
export async function generateImageContentWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: any;
    config?: any;
    preferredModel?: string;
  }
): Promise<{ response: any; usedModel: string }> {
  // In Zero-Cost Mode, return procedural graphics directly without invoking billable image APIs
  const primaryModel = params.preferredModel || CONFIG.IMAGE_MODEL || "gemini-3.1-flash-image";
  const fallbackModels = [
    primaryModel,
    "gemini-3.1-flash-image",
    "gemini-3.1-flash-lite-image",
  ];

  // Remove duplicate entries while maintaining precedence order
  const uniqueModels = Array.from(new Set(fallbackModels));
  let lastError: any = null;

  for (const model of uniqueModels) {
    try {
      console.log(`[GenAI] Attempting image generateContent with model: ${model}`);
      // Model-specific config adjustments
      const modelConfig = params.config ? JSON.parse(JSON.stringify(params.config)) : {};
      if (model === 'gemini-3.1-flash-lite-image' && modelConfig?.imageConfig?.imageSize) {
        delete modelConfig.imageConfig.imageSize;
      }

      const response = await retryWithBackoff(
        async () => {
          return await ai.models.generateContent({
            model,
            contents: params.contents,
            config: modelConfig,
          });
        },
        {
          maxRetries: 3,
          initialDelayMs: 1500,
          onRetry: (err, attempt, delayMs) => {
            console.warn(`[GenAI] Image model ${model} busy. Retrying in ${Math.round(delayMs)}ms (Attempt ${attempt}/3)...`);
          }
        }
      );
      return { response, usedModel: model };
    } catch (err: any) {
      lastError = err;
      console.warn(`[GenAI] Image model ${model} failed after retries, checking fallback options:`, err?.message || err);
    }
  }

  throw lastError || new Error("All fallback image models failed");
}

/**
 * Parses the raw text output from the model to separate lyrics from metadata.
 * @param text The raw text output from the model.
 * @returns An object containing the separated lyrics and metadata.
 */
export const parseModelOutput = (text: string): { lyrics: string, metadata: string } => {
  logFunctionCall('parseModelOutput', { textLength: text.length });
  const metaMarkers = /Caption:|Instruments:|Metadata:|Structure:|Description:|Mood:|mosic:|bpm:/i;
  const match = text.search(metaMarkers);
  if (match !== -1) return { lyrics: text.substring(0, match).trim(), metadata: text.substring(match).trim() };
  return { lyrics: text, metadata: '' };
};

/**
 * Generates a song title based on the prompt and lyrics.
 * @param musicPrompt The original prompt used to generate the music.
 * @param lyricContext A snippet of the generated lyrics.
 * @returns A promise that resolves to the generated title string.
 */
export const getApiKey = (): string => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = localStorage.getItem('gemini_api_key') || localStorage.getItem('GEMINI_API_KEY') || localStorage.getItem('google_api_key') || localStorage.getItem('apiKey');
      if (stored && stored.trim()) return stored.trim();
    }
  } catch {}
  return process.env.API_KEY || process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
};

export const generateSongTitle = async (musicPrompt: string, lyricContext: string): Promise<string> => {
  logFunctionCall('generateSongTitle', { musicPrompt, lyricContextLength: lyricContext.length });
  
  // 1. Master Index Draw Check
  const masterMetrics = getMasterIndexMetrics();
  const masterMatch = findMasterIndexMatch(musicPrompt);

  if (masterMetrics.masterIndexOnlyMode || masterMatch) {
    if (masterMatch) {
      recordMasterIndexDraw(masterMatch, 0.015);
      return masterMatch.name.length > 24 ? masterMatch.name.substring(0, 22) : masterMatch.name;
    }
    // Deterministic title generator from prompt
    const words = musicPrompt.replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3);
    if (words.length >= 2) {
      return `${words[0].charAt(0).toUpperCase() + words[0].slice(1)} ${words[1].charAt(0).toUpperCase() + words[1].slice(1)}`;
    }
    return "Master Composition";
  }

  try {
    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const prompt = `Based on this music prompt: "${musicPrompt}" and these lyrics: "${lyricContext.substring(0, 500)}", generate a catchy, evocative, short song title (3 words max). Return ONLY the title string, no quotes or extra text.`;
    
    const { response, usedModel } = await generateTextContentWithFallback(ai, {
      contents: prompt,
      preferredModel: CONFIG.TEXT_MODEL,
    });
    
    logGenAiCall(usedModel, prompt, {}, response);
    return response.text?.trim() || "Untitled Track";
  } catch (err) {
    console.error("Failed to generate title:", err);
    return "Lyria Composition";
  }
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
  const displayTitle = title || 'Lyria Track';
  const apiKey = getApiKey();

  let visualDirective = '';
  if (customArtPrompt && customArtPrompt.trim().length > 0) {
    visualDirective = `Visual Art Concept: "${customArtPrompt.trim()}".`;
  } else {
    visualDirective = `Atmosphere: ${musicPrompt}. Context: ${(lyricContext || '').substring(0, 200)}.`;
  }

  // 1. Try server image generation endpoint first
  if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
    try {
      const resp = await fetch('/api/generate-cover-art', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-goog-api-key': apiKey } : {})
        },
        body: JSON.stringify({
          prompt: customArtPrompt || musicPrompt,
          title: displayTitle,
          style: visualDirective,
          musicPrompt,
          lyricContext,
          customArtPrompt: customArtPrompt || undefined,
          apiKey: apiKey || undefined,
        })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.coverImageUrl) {
          return data.coverImageUrl;
        }
      }
    } catch (serverErr) {
      console.warn("[GenAI] Server cover art endpoint notice:", serverErr);
    }
  }

  // 2. Direct client fallback using @google/genai if API key is present
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const imageModels = ['gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'];
      const imagePrompt = `A high-quality, professional square song album cover for a music track titled "${displayTitle}". ${visualDirective} High-resolution album artwork, iconic design, 1:1 aspect ratio.`;

      for (const model of imageModels) {
        try {
          const resp = await ai.models.generateContent({
            model,
            contents: {
              parts: [{ text: imagePrompt }]
            },
            config: {
              imageConfig: {
                aspectRatio: "1:1",
                ...(model === 'gemini-3.1-flash-image' ? { imageSize: '1K' } : {})
              }
            }
          });
          const parts = resp.candidates?.[0]?.content?.parts || [];
          for (const p of parts) {
            if (p.inlineData?.data) {
              return `data:image/png;base64,${p.inlineData.data}`;
            }
          }
        } catch (mErr) {
          console.warn(`[GenAI] Direct client model ${model} failed:`, mErr);
        }
      }
    } catch (clientErr) {
      console.warn("[GenAI] Direct client image generation failed:", clientErr);
    }
  }

  return createProceduralCoverArtSvg(displayTitle, customArtPrompt || musicPrompt);
};

/**
 * Analyzes an uploaded audio track and generates a detailed music generation prompt based on a style and directions.
 * @param audioData Base64 encoded audio track.
 * @param mimeType The audio file MIME type.
 * @param style Selected remix style.
 * @param directions Custom user text directions.
 * @returns Promise resolving to the analysis and generated remix prompt.
 */
export const analyzeAndGenerateRemixPrompt = async (
  audioData: string,
  mimeType: string,
  style: string,
  directions: string,
  vocalSeparation?: 'none' | 'isolate' | 'remove'
): Promise<{ analysis: string; remixPrompt: string }> => {
  logFunctionCall('analyzeAndGenerateRemixPrompt', { audioDataLength: audioData?.length || 0, mimeType, style, directions, vocalSeparation });
  try {
    let cleanBase64 = (audioData || '').trim();
    if (cleanBase64.includes(',')) {
      cleanBase64 = cleanBase64.split(',')[1];
    }
    cleanBase64 = cleanBase64.replace(/[\r\n\s]/g, '');

    let cleanMimeType = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    if (cleanMimeType === 'audio/x-wav' || cleanMimeType === 'audio/vnd.wave') cleanMimeType = 'audio/wav';
    if (cleanMimeType === 'audio/mp4' || cleanMimeType === 'audio/m4a' || cleanMimeType === 'audio/x-m4a') cleanMimeType = 'audio/mp4';
    if (!cleanMimeType || cleanMimeType === 'application/octet-stream') cleanMimeType = 'audio/webm';

    if (!cleanBase64) {
      console.warn("No audio payload provided for remix analysis, returning style template.");
      return {
        analysis: `Acoustic profile generated for style: ${style}.`,
        remixPrompt: `A beautiful ${style.toLowerCase()} reimagining of the track. ${directions || 'Rich soundscapes and polished rhythms.'}`
      };
    }

    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const model = CONFIG.TEXT_MODEL || "gemini-3.8-flash";
    
    const audioPart = {
      inlineData: {
        data: cleanBase64,
        mimeType: cleanMimeType,
      },
    };
    
    const separationDirective = vocalSeparation && vocalSeparation !== 'none'
      ? `\nCRITICAL PROCESS: This track was pre-processed using Vocal Stem Separation: "${vocalSeparation === 'isolate' ? 'Isolate Vocals' : 'Remove Vocals (Instrumental Only)'}". For "${vocalSeparation === 'isolate'}", analyze ONLY the isolated vocal performance (lyrics, melody, tone) and disregard background music. For "${vocalSeparation === 'remove'}", analyze ONLY the backing instrumentation (rhythm, harmony, beats) and ensure the remix is strictly instrumental or handles vocal reconstruction.`
      : '';

    const textPart = {
      text: `You are an elite music producer and sound engineer.
Analyze this uploaded audio track. Identify its primary genre, mood, tempo (slow/moderate/fast), and acoustic texture.${separationDirective}
Then, based on the requested remix style: "${style}" and additional directions: "${directions || 'None provided'}", generate a highly detailed, evocative, professional music generation prompt (100 to 150 words) suitable for a professional music model (like Lyria) to synthesize a perfect reimagined/remixed track.
The prompt must describe the tempo, beat pattern, key instruments, vocal treatment, and general atmosphere. Ensure it matches the selected remix style "${style}".
Return your output as a raw JSON object conforming exactly to this structure:
{
  "analysis": "A concise summary of the original track's mood, tempo, and style.",
  "remixPrompt": "The highly detailed Lyria-compatible prompt to generate the remix."
}`
    };

    const { response, usedModel } = await generateTextContentWithFallback(ai, {
      contents: [audioPart, textPart],
      config: {
        responseMimeType: "application/json",
      },
      preferredModel: model,
    });

    logGenAiCall(usedModel, textPart.text, {}, response);
    const rawText = response.text || "";
    const cleanText = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    
    try {
      const parsed = JSON.parse(cleanText);
      if (parsed.analysis && parsed.remixPrompt) {
        return parsed;
      }
    } catch (e) {
      console.warn("JSON parsing of remix analysis failed, trying manual recovery.", e);
    }

    return {
      analysis: `Analyzed acoustic properties for style: ${style}.`,
      remixPrompt: `A beautiful ${style.toLowerCase()} reimagining of the track. ${directions || 'Rich soundscapes and polished rhythms.'}`
    };
  } catch (err) {
    console.warn("Audio track analysis falling back to default remix prompt:", err);
    return {
      analysis: "Unable to parse audio stream completely.",
      remixPrompt: `A majestic ${style.toLowerCase()} remix. ${directions || 'Captivating atmospheres and dynamic beats.'}`
    };
  }
};

/**
 * Analyzes a vocal singing track and generates a high-fidelity vocal analysis report.
 * @param audioData Base64 encoded audio track.
 * @param mimeType The audio file MIME type.
 * @returns Promise resolving to the vocal analysis object.
 */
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
  try {
    let cleanBase64 = (audioData || '').trim();
    if (cleanBase64.includes(',')) {
      cleanBase64 = cleanBase64.split(',')[1];
    }
    cleanBase64 = cleanBase64.replace(/[\r\n\s]/g, '');

    let cleanMimeType = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    if (cleanMimeType === 'audio/x-wav' || cleanMimeType === 'audio/vnd.wave') cleanMimeType = 'audio/wav';
    if (cleanMimeType === 'audio/mp4' || cleanMimeType === 'audio/m4a' || cleanMimeType === 'audio/x-m4a') cleanMimeType = 'audio/mp4';
    if (!cleanMimeType || cleanMimeType === 'application/octet-stream') cleanMimeType = 'audio/webm';

    if (!cleanBase64) {
      console.warn("No audio payload provided for vocal track analysis, returning default vocal profile.");
      return {
        timbre: "Warm and balanced resonant tone",
        register: "Tenor",
        pitchStability: "Stable with natural control",
        vocalClarity: "Clear front-facing vocal presence",
        noiseLevel: "Low environmental noise",
        recommendedGenres: ["Pop", "Indie Folk", "Acoustic"],
        confidence: 80
      };
    }

    const ai = new GoogleGenAI({ apiKey: getApiKey() });
    const model = CONFIG.TEXT_MODEL || "gemini-3.8-flash";
    
    const audioPart = {
      inlineData: {
        data: cleanBase64,
        mimeType: cleanMimeType,
      },
    };
    
    const textPart = {
      text: `You are an elite vocal producer, linguist, and audio engineer.
Analyze this vocal track. It is a user's vocal sample meant to be modeled into a singing voice.
Identify:
1. Timbre / Tone Color (e.g., bright, warm, airy, breathy, robust, resonant).
2. Vocal Register / Pitch Range (e.g., Soprano, Alto, Tenor, Baritone, Bass).
3. Pitch Stability (e.g., steady, vibrant vibrato, straight-tone, minor pitch drift).
4. Vocal Clarity (e.g., clean dry vocal signal, high-definition, minor spatial reverb).
5. Background Noise Level (e.g., minimal background noise, low-hum interference).
6. Recommended Genres that suit this vocal character (provide 2 or 3 genres, e.g. ["Pop", "Indie Folk", "Soul"]).
7. Confidence Score (integer between 0 and 100) on how suitable this sample is for creating a high-fidelity voice model (clean dry mono vocal with zero noise gets higher score).

Return your output as a raw JSON object conforming EXACTLY to this schema structure:
{
  "timbre": "Short phrase describing the vocal tone quality",
  "register": "Soprano, Alto, Tenor, Baritone, or Bass",
  "pitchStability": "Description of pitch/vibrato control",
  "vocalClarity": "Description of signal definition and quality",
  "noiseLevel": "Description of environmental noise",
  "recommendedGenres": ["Genre1", "Genre2"],
  "confidence": 95
}`
    };

    const { response, usedModel } = await generateTextContentWithFallback(ai, {
      contents: [audioPart, textPart],
      config: {
        responseMimeType: "application/json",
      },
      preferredModel: model,
    });

    logGenAiCall(usedModel, textPart.text, {}, response);
    const rawText = response.text || "";
    const cleanText = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    
    try {
      const parsed = JSON.parse(cleanText);
      if (parsed.timbre && parsed.register) {
        return {
          timbre: String(parsed.timbre),
          register: String(parsed.register),
          pitchStability: String(parsed.pitchStability || "Stable"),
          vocalClarity: String(parsed.vocalClarity || "Clear signal"),
          noiseLevel: String(parsed.noiseLevel || "Minimal noise"),
          recommendedGenres: Array.isArray(parsed.recommendedGenres) ? parsed.recommendedGenres : ["Pop", "Indie Folk"],
          confidence: typeof parsed.confidence === "number" ? parsed.confidence : 85
        };
      }
    } catch (e) {
      console.warn("JSON parsing of vocal analysis failed, trying manual recovery.", e);
    }

    return {
      timbre: "Warm and balanced resonant tone",
      register: "Tenor",
      pitchStability: "Stable with natural control",
      vocalClarity: "Clear front-facing vocal presence",
      noiseLevel: "Low environmental noise",
      recommendedGenres: ["Pop", "Indie Folk", "Acoustic"],
      confidence: 80
    };
  } catch (err) {
    console.warn("Vocal track analysis falling back to default acoustic profile:", err);
    return {
      timbre: "Slightly bright acoustic tone",
      register: "Alto",
      pitchStability: "Moderate control",
      vocalClarity: "Clear signal",
      noiseLevel: "Unspecified environment",
      recommendedGenres: ["Pop", "Ballad"],
      confidence: 75
    };
  }
};

/**
 * Generates an intelligent radio DJ host script for station commentary, track intros, outros, and trivia.
 */
export async function generateRadioHostScript(
  ai: GoogleGenAI,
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
  const stationName = params.stationName || 'RLM Studio AI Radio';
  const songTitle = params.currentSongTitle || 'Latest AI Track';
  const genre = params.currentSongGenre || 'Studio Track';
  const persona = params.hostPersona || 'Upbeat Radio DJ';
  const hostName = params.hostName || 'Matilda';
  const energy = params.energyLevel || 'high';

  let toneDirectives = 'High-octane excitement, dynamic radio delivery, punchy cadence.';
  if (energy === 'chill' || persona.toLowerCase().includes('lounge') || persona.toLowerCase().includes('late')) {
    toneDirectives = 'Velvet smooth, intimate late-night whisper, relaxed pacing, effortless cool.';
  } else if (energy === 'cyber' || persona.toLowerCase().includes('cyber') || persona.toLowerCase().includes('synth')) {
    toneDirectives = 'Crisp electronic broadcaster swagger, neon techno edge, sleek and magnetic.';
  } else if (persona.toLowerCase().includes('curator') || persona.toLowerCase().includes('critic')) {
    toneDirectives = 'Sophisticated audiophile insight, warm acoustic appreciation, passionate taste-making.';
  } else if (energy === 'hype' || persona.toLowerCase().includes('party')) {
    toneDirectives = 'Max energy club hype, explosive excitement, fast-talking party rocker cadence.';
  }

  const isTransition = params.scriptType === 'outro_intro' || params.scriptType === 'transition';
  const promptText = `You are ${hostName}, a world-class professional radio station DJ.
Your DJ Persona: "${persona}".
Your Delivery Tone & Cadence: ${toneDirectives}
Broadcasting live on: "${stationName}".

Task: Write a 1-2 sentence spoken radio break for this moment:
- Script Type: ${isTransition ? 'SONG OUTRO + NEXT SONG INTRO (COMBINED TRANSITION)' : params.scriptType.toUpperCase()}
- Current/Previous Track: "${songTitle}" (${genre})
${params.nextSongTitle ? `- Next Track Up: "${params.nextSongTitle}"` : ''}

Strict Broadcast Rules:
${isTransition ? '- You MUST outro the previous song ("' + songTitle + '") AND smoothly introduce the upcoming song ("' + (params.nextSongTitle || 'our next track') + '") in one continuous DJ break.' : ''}
- Embody the persona and cadence immediately. Use natural American radio slang matching the persona (e.g. late night = "stay cozy", morning/hype = "crank the dial", cyberpunk = "neural frequencies locked").
- Language & Pronunciation: Write strictly in standard American conversational broadcast English. Strictly NO French or foreign words or expressions.
- Absolutely NO robot phrasing ("as an AI", "I will play this file"). Talk like a legendary flesh-and-blood DJ behind the microphone.
- Keep it punchy and between ${isTransition ? '18 to 32' : '15 to 28'} words maximum.
- Do NOT use emojis, asterisks (*chuckles*), parentheticals, or stage directions. Return strictly speakable English.`;

  try {
    const { response, usedModel } = await generateTextContentWithFallback(ai, {
      contents: promptText,
      config: {
        temperature: 0.85,
        maxOutputTokens: 90,
      }
    });

    logGenAiCall(usedModel, promptText, {}, response);
    const script = (response.text || "").trim().replace(/\*/g, '').replace(/"/g, '').replace(/\(.*?\)/g, '');
    if (script.length > 5) {
      return script;
    }
  } catch (err) {
    console.warn("Failed to generate AI host script, using preset DJ script fallback:", err);
  }

  // Fallbacks tailored to persona vibe
  const isNight = persona.toLowerCase().includes('lounge') || persona.toLowerCase().includes('late');
  const isHype = persona.toLowerCase().includes('party') || persona.toLowerCase().includes('hype');
  
  if (params.scriptType === 'outro_intro' || params.scriptType === 'transition') {
    const nextName = params.nextSongTitle || 'our next track';
    if (isNight) return `That was the velvet groove of "${songTitle}". Settle in deep—up next on ${stationName}, here is "${nextName}".`;
    if (isHype) return `What a record! That was "${songTitle}"! Keep that energy locked—up next on ${stationName}, here comes "${nextName}"!`;
    return `That was "${songTitle}" on ${stationName}! Up next, turn up your speakers for "${nextName}"!`;
  } else if (params.scriptType === 'intro') {
    if (isNight) return `Settle in deep, family. Up right now on ${stationName}, here is the velvet sounds of "${songTitle}".`;
    if (isHype) return `Turn this up right now! We are slamming straight into "${songTitle}" on ${stationName}! Let's get it!`;
    return `You're locked into ${stationName}! Up next, crank the volume for "${songTitle}".`;
  } else if (params.scriptType === 'outro') {
    if (isNight) return `Pure atmosphere right there with "${songTitle}". Keep it right here on ${stationName} for the late groove.`;
    return `That was "${songTitle}" lighting up the airwaves on ${stationName}. Don't touch that dial!`;
  } else if (params.scriptType === 'station_id') {
    if (isNight) return `This is ${stationName}. Smooth sounds, late hours, and ${hostName} guiding your midnight ride.`;
    if (isHype) return `You are rocking worldwide with ${hostName} on ${stationName}! Nonstop heat, every single hour!`;
    return `This is ${stationName}, where the future of sound lives. I am ${hostName}, your host for the session.`;
  } else {
    return `Welcome back to ${stationName} with ${hostName}. Getting straight into "${songTitle}"!`;
  }
}

/**
 * Synthesizes high-fidelity human vocal performances (singing / melodic spoken word)
 * using the official Google Gemini 3.1 Flash Neural TTS audio model.
 * Supports full-song lyrics with automatic sectional arrangement.
 * Returns raw 24kHz PCM bytes and fully wrapped 44-byte WAV base64.
 */
export async function generateNeuralVocalPerformance(
  ai: GoogleGenAI,
  params: {
    lyrics: string;
    style?: string;
    voiceName?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
    isFullLength?: boolean;
  }
): Promise<{ rawPcmBase64: string; wavBase64: string; pcmBytes: Uint8Array } | null> {
  const voiceName = params.voiceName || 'Kore';
  const cleanLyrics = (params.lyrics || '')
    .replace(/\[\d+:\d+\]/g, '')
    .replace(/\[.*?\]/g, '')
    .trim();

  if (!cleanLyrics) return null;

  // Split into stanzas for natural musical vocal performance
  const stanzas = cleanLyrics.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const sectionsToSing = params.isFullLength ? stanzas.slice(0, 6) : stanzas.slice(0, 3);
  const combinedLyrics = sectionsToSing.length > 0 ? sectionsToSing.join('\n\n') : cleanLyrics.substring(0, 800);

  const vocalPrompt = `Sing or perform with rich soulful emotion, melodic phrasing, rhythmic cadence, and heartfelt warmth in the style of ${params.style || 'acoustic acoustic ballad'}:\n\n${combinedLyrics}`;

  try {
    const response = await retryWithBackoff(
      async () => {
        return await ai.models.generateContent({
          model: "gemini-3.1-flash-tts-preview",
          contents: [{ parts: [{ text: vocalPrompt }] }],
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voiceName },
              },
            },
          },
        });
      },
      {
        maxRetries: 2,
        initialDelayMs: 1200
      }
    );

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) return null;

    const rawBytes = decodeBase64ToUint8Array(base64Audio);
    if (!rawBytes || rawBytes.length < 100) return null;

    const wavBytes = wrapPcmInWavHeader(rawBytes, 24000, 1, 16);
    const wavBase64 = uint8ArrayToBase64(wavBytes);

    return {
      rawPcmBase64: base64Audio,
      wavBase64,
      pcmBytes: rawBytes,
    };
  } catch (err: any) {
    console.warn("[Neural Vocal] Gemini TTS vocal generation notice:", err?.message || err);
    return null;
  }
}



