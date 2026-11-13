/**
 * Vocal Lyrics Extraction & Stem Separation Service
 * 
 * Handles client-to-server audio analysis, vocal transcription via Gemini,
 * timestamp synchronization, and Web Audio stem separation.
 */

import { TimedLyricItem, parseTimedLyrics } from '../utils/lyricsUtils';
import { extractStemsFromAudio, StemSeparationResult, downloadStemFile } from '../utils/audioStemSeparator';
import { LyricBoxPlacement, LYRIC_PLACEMENT_PRESETS } from '../types/lyricsLayout';

export interface TranscribeLyricsParams {
  songId?: string;
  audioBase64?: string;
  audioUrl?: string;
  trackTitle?: string;
  artist?: string;
  bpm?: number;
  durationSec?: number;
}

export interface TranscribeLyricsResponse {
  success: boolean;
  lyrics: string;
  source: string;
  message?: string;
  confidence?: number;
  error?: string;
  parsedItems: TimedLyricItem[];
}

/**
 * Sends audio to server to transcribe vocal lyrics using Gemini transcribe models.
 */
export async function transcribeSongVocals(params: TranscribeLyricsParams): Promise<TranscribeLyricsResponse> {
  const apiKey = typeof window !== 'undefined' ? (localStorage.getItem('gemini_api_key') || '') : '';

  const response = await fetch('/api/lyrics/transcribe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { 'x-gemini-key': apiKey } : {})
    },
    body: JSON.stringify(params)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => 'Network error');
    throw new Error(`Vocal transcription failed: ${errText}`);
  }

  const data = await response.json();
  const rawLyrics = data.lyrics || '';
  const parsedItems = parseTimedLyrics(rawLyrics);

  return {
    success: !!data.success,
    lyrics: rawLyrics,
    source: data.source || 'unknown',
    message: data.message,
    confidence: typeof data.confidence === 'number' ? data.confidence : 0.95,
    error: data.error,
    parsedItems
  };
}

/**
 * Formats seconds into [mm:ss.xx] timestamp string
 */
export function formatLrcTimestamp(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || isNaN(seconds)) return '00:00.00';
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const remSecs = (s % 60).toFixed(2);
  return `${String(mins).padStart(2, '0')}:${remSecs.padStart(5, '0')}`;
}

/**
 * Exports timed lyric items into standard LRC format string
 */
export function exportToLrcString(items: TimedLyricItem[], title?: string, artist?: string): string {
  const headers: string[] = [
    `[ti:${title || 'Track'}]`,
    `[ar:${artist || 'RLM Pro Studio'}]`,
    `[al:RLM Master Release]`,
    `[by:RLM Vocal AI Engine]`
  ];

  const lines = items.map(item => {
    const ts = formatLrcTimestamp(item.time);
    return `[${ts}] ${item.text}`;
  });

  return `${headers.join('\n')}\n\n${lines.join('\n')}`;
}

/**
 * Downloads LRC file to user's device
 */
export function downloadLrcFile(items: TimedLyricItem[], fileName: string, title?: string, artist?: string) {
  const lrcContent = exportToLrcString(items, title, artist);
  const blob = new Blob([lrcContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.lrc') ? fileName : `${fileName}.lrc`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {}
  }, 2000);
}

export { extractStemsFromAudio, downloadStemFile };
export type { StemSeparationResult, LyricBoxPlacement };
export { LYRIC_PLACEMENT_PRESETS };
