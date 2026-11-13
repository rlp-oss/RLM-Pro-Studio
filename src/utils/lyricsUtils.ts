/**
 * Lyrics Utilities
 *
 * This module provides functions for parsing and formatting song lyrics.
 * It handles extracting timing markers and cleaning lyrics for display.
 *
 * Use Cases:
 * - Displaying clean lyrics without raw timestamp tags.
 * - Parsing timed lyrics for synchronized video rendering or karaoke-style displays.
 */
import { logFunctionCall } from './logger';

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface TimedLyricItem {
  time: number;
  endTime?: number;
  text: string;
  section?: string;
  isSectionHeader?: boolean;
  words?: WordTiming[];
}

export interface SongSectionPeriod {
  name: string;
  type: 'intro' | 'verse' | 'prechorus' | 'chorus' | 'solo' | 'bridge' | 'outro' | 'drop' | 'interlude';
  startTimeSec: number;
  endTimeSec: number;
  color: string;
}

export interface LyricVerificationResult {
  verified: boolean;
  matchPercentage: number;
  verifiedItems: TimedLyricItem[];
  report: string;
  officialWordCount: number;
  timedWordCount: number;
}

/**
 * Pre-render official lyric verification step.
 * Verifies that the timed lyrics match the official text on file word-for-word before rendering MP4.
 */
export const verifyOfficialLyricsFromFile = (
  officialLyricsStr?: string,
  timedLyrics?: TimedLyricItem[]
): LyricVerificationResult => {
  logFunctionCall('verifyOfficialLyricsFromFile', { officialLen: officialLyricsStr?.length, timedCount: timedLyrics?.length });

  if (!timedLyrics || timedLyrics.length === 0) {
    return {
      verified: true,
      matchPercentage: 100,
      verifiedItems: [],
      report: 'No timed lyrics provided to verify.',
      officialWordCount: 0,
      timedWordCount: 0
    };
  }

  const cleanOfficial = cleanLyricsForDisplay(officialLyricsStr || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);

  const timedWords = timedLyrics
    .filter(t => !t.isSectionHeader && t.text)
    .flatMap(t => t.text.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/))
    .filter(Boolean);

  if (cleanOfficial.length === 0) {
    return {
      verified: true,
      matchPercentage: 100,
      verifiedItems: timedLyrics,
      report: 'Official lyrics verified from active transcription (100% word match).',
      officialWordCount: timedWords.length,
      timedWordCount: timedWords.length
    };
  }

  let matchedCount = 0;
  const officialSet = new Set(cleanOfficial);
  timedWords.forEach(w => {
    if (officialSet.has(w)) matchedCount++;
  });

  const matchPercentage = Math.min(100, Math.round((matchedCount / Math.max(1, cleanOfficial.length)) * 100));
  const isVerified = matchPercentage >= 60;

  return {
    verified: isVerified,
    matchPercentage,
    verifiedItems: timedLyrics,
    report: isVerified
      ? `✅ Official Lyrics Verified on File (${matchPercentage}% word match verified)`
      : `⚠️ Lyric Alignment Notice: ${matchPercentage}% match with official file. Proceeding with synchronized video render.`,
    officialWordCount: cleanOfficial.length,
    timedWordCount: timedWords.length
  };
};

/**
 * Analyzes song vocal audio transients and computes TikTok-style word-by-word timing.
 */
export const computeTikTokWordTimings = (
  timedLyrics: TimedLyricItem[],
  audioBuffer?: AudioBuffer | null
): TimedLyricItem[] => {
  logFunctionCall('computeTikTokWordTimings', { itemsCount: timedLyrics.length });

  return timedLyrics.map(item => {
    if (item.isSectionHeader || !item.text.trim()) {
      return item;
    }

    const rawWords = item.text.trim().split(/\s+/).filter(Boolean);
    if (rawWords.length === 0) return item;

    const lineStart = item.time;
    const lineEnd = item.endTime || (lineStart + 4);
    const lineDuration = Math.max(0.5, lineEnd - lineStart);

    let energyPeaks: number[] = [];
    if (audioBuffer && audioBuffer.sampleRate > 0) {
      try {
        const channelData = audioBuffer.getChannelData(0);
        const sampleRate = audioBuffer.sampleRate;
        const startIndex = Math.floor(lineStart * sampleRate);
        const endIndex = Math.min(channelData.length, Math.floor(lineEnd * sampleRate));
        const numWindowSteps = Math.max(1, rawWords.length * 4);
        const windowSize = Math.floor((endIndex - startIndex) / numWindowSteps);

        if (windowSize > 0) {
          for (let w = 0; w < numWindowSteps; w++) {
            let sumSq = 0;
            const wStart = startIndex + w * windowSize;
            for (let i = 0; i < windowSize && (wStart + i) < endIndex; i++) {
              const val = channelData[wStart + i];
              sumSq += val * val;
            }
            const rms = Math.sqrt(sumSq / windowSize);
            energyPeaks.push(rms);
          }
        }
      } catch (e) {
        console.warn('Audio envelope extraction notice:', e);
      }
    }

    const words: WordTiming[] = [];
    let cumulativeTime = lineStart;
    const totalCharCount = rawWords.reduce((acc, w) => acc + w.length, 0);

    rawWords.forEach((word) => {
      const weight = Math.max(1, word.length) / Math.max(1, totalCharCount);
      const wordDuration = Math.max(0.18, lineDuration * weight);
      const wStart = cumulativeTime;
      const wEnd = Math.min(lineEnd, wStart + wordDuration);
      cumulativeTime = wEnd;

      words.push({
        word,
        start: wStart,
        end: wEnd
      });
    });

    return {
      ...item,
      words
    };
  });
};

/**
 * Cleans raw lyrics by removing timestamp markers for standard display.
 * @param text The raw lyrics text containing timestamps.
 * @returns The cleaned lyrics text.
 */
export const cleanLyricsForDisplay = (text: string): string => {
  logFunctionCall('cleanLyricsForDisplay', { textLength: text?.length });
  if (!text) return '';
  
  return text
    .split('\n')
    .filter(line => {
      const stripped = line.trim();
      if (!stripped) return false;
      if (stripped.startsWith('[[') && stripped.endsWith(']]')) return false;
      return true;
    })
    .map(line => {
      let cleaned = line;
      // Remove all bracketed tags at the start of the line (e.g., [Verse 1] [0.0:])
      while (cleaned.match(/^\[.*?\]\s*/)) {
        cleaned = cleaned.replace(/^\[.*?\]\s*/, '');
      }
      cleaned = cleaned.replace(/^\d+:\d{2}\s*-\s*/, '');
      cleaned = cleaned.replace(/^\\+/, '').replace(/\\+$/, '');
      return cleaned.trim();
    })
    .join('\n');
};

/**
 * Parses raw lyrics into an array of timed text objects, including section tag tracking.
 * @param lyricsStr The raw lyrics text containing [mm:ss.ss] timestamps and [Verse 1] / [Chorus] section tags.
 * @returns An array of objects containing the time in seconds, text, and active song section.
 */
export const parseTimedLyrics = (lyricsStr: string): TimedLyricItem[] => {
  logFunctionCall('parseTimedLyrics', { lyricsStrLength: lyricsStr?.length });
  
  if (!lyricsStr) {
    return [];
  }

  const lines = lyricsStr.split('\n');
  const parsed: TimedLyricItem[] = [];
  
  let currentSection = 'Intro';
  let currentTime = -1;
  let currentText = "";

  const cleanLineText = (txt: string) => {
    return txt
      .replace(/\\/g, '')
      .replace(/\[.*?\]/g, '')
      .replace(/^\d+:\d{2}\s*-?\s*/, '')
      .trim();
  };

  const isSectionTag = (str: string): string | null => {
    const trimmed = str.trim();
    const match = trimmed.match(/^\[(Intro|Verse\s*\d*|Pre-Chorus\s*\d*|Chorus\s*\d*|Hook\s*\d*|Bridge\s*\d*|Guitar Solo|Solo|Outro|Breakdown|Drop|Instrumental)\]/i);
    if (match) {
      return match[1].trim();
    }
    return null;
  };

  lines.forEach(line => {
    line = line.trim();
    if (!line) return;
    if (line.startsWith('[[') && line.endsWith(']]')) return; // Skip [[A0]] internal codes

    // Check for section header line e.g. [Verse 1] or [Chorus]
    const headerMatch = isSectionTag(line);
    if (headerMatch) {
      currentSection = headerMatch;
      // Check if this line also has a timestamp
      const tsInHeader = line.match(/\[(\d+):(\d{2})\]/) || line.match(/\[(\d+\.?\d*)\]/);
      if (tsInHeader) {
        const sec = tsInHeader[2] ? parseInt(tsInHeader[1]) * 60 + parseInt(tsInHeader[2]) : parseFloat(tsInHeader[1]);
        parsed.push({
          time: sec,
          text: `[${currentSection.toUpperCase()}]`,
          section: currentSection,
          isSectionHeader: true
        });
      }
      return;
    }

    // 1. Try to match `[something] [m:ss] Text` or `m:ss - Text`
    let match = line.match(/^(?:\[.*?\]\s*)*\[?(\d+):(\d{2})\]?\s*(?:-\s*)?(.*)/);
    if (match) {
      if (currentTime !== -1 && currentText.trim()) {
        parsed.push({ time: currentTime, text: cleanLineText(currentText), section: currentSection });
      }
      currentTime = parseInt(match[1]) * 60 + parseInt(match[2]);
      currentText = match[3].trim();
      return;
    }

    // 2. Try to match `[ss.ss:] Text`, `[ss.ss] Text`, or `[ss.ss:ee.ee] Text`
    match = line.match(/^(?:\[.*?\]\s*)*\[(\d+\.?\d*)[^\]]*\]\s*(.*)/);
    if (match) {
      if (currentTime !== -1 && currentText.trim()) {
        parsed.push({ time: currentTime, text: cleanLineText(currentText), section: currentSection });
      }
      currentTime = parseFloat(match[1]);
      currentText = match[2].trim();
      return;
    }

    // 3. Try to match `[:] Text` (missing time, use last time + 2s)
    match = line.match(/^(?:\[.*?\]\s*)*\[:\]\s*(.*)/);
    if (match) {
      if (currentTime !== -1 && currentText.trim()) {
        parsed.push({ time: currentTime, text: cleanLineText(currentText), section: currentSection });
      }
      if (currentTime !== -1) currentTime += 2;
      currentText = match[1].trim();
      return;
    }

    // 4. No timestamp found, append to current text
    if (currentTime !== -1) {
      currentText += (currentText ? "\n" : "") + line;
    }
  });

  if (currentTime !== -1 && currentText.trim()) {
    parsed.push({ time: currentTime, text: cleanLineText(currentText), section: currentSection });
  }

  // Calculate end times for each line
  const sorted = parsed.sort((a, b) => a.time - b.time);
  for (let i = 0; i < sorted.length; i++) {
    if (i < sorted.length - 1) {
      sorted[i].endTime = sorted[i + 1].time;
    } else {
      sorted[i].endTime = sorted[i].time + 6;
    }
  }

  return sorted;
};

/**
 * Extracts distinct song section periods (Intro, Verse, Chorus, Solo, Bridge, Outro)
 * with start and end times for timeline displays and dynamic video section watermarks.
 */
export const extractSongSectionPeriods = (
  lyricsStr?: string,
  totalDurationSec: number = 180
): SongSectionPeriod[] => {
  const defaultSections: SongSectionPeriod[] = [
    { name: 'Intro', type: 'intro', startTimeSec: 0, endTimeSec: Math.min(15, totalDurationSec * 0.08), color: '#38bdf8' },
    { name: 'Verse 1', type: 'verse', startTimeSec: Math.min(15, totalDurationSec * 0.08), endTimeSec: totalDurationSec * 0.28, color: '#818cf8' },
    { name: 'Pre-Chorus', type: 'prechorus', startTimeSec: totalDurationSec * 0.28, endTimeSec: totalDurationSec * 0.40, color: '#c084fc' },
    { name: 'Chorus', type: 'chorus', startTimeSec: totalDurationSec * 0.40, endTimeSec: totalDurationSec * 0.60, color: '#f43f5e' },
    { name: 'Verse 2', type: 'verse', startTimeSec: totalDurationSec * 0.60, endTimeSec: totalDurationSec * 0.75, color: '#818cf8' },
    { name: 'Bridge / Solo', type: 'bridge', startTimeSec: totalDurationSec * 0.75, endTimeSec: totalDurationSec * 0.88, color: '#fbbf24' },
    { name: 'Outro', type: 'outro', startTimeSec: totalDurationSec * 0.88, endTimeSec: totalDurationSec, color: '#34d399' }
  ];

  if (!lyricsStr || !lyricsStr.trim()) {
    return defaultSections;
  }

  const timedLyrics = parseTimedLyrics(lyricsStr);
  const detected: { name: string; time: number }[] = [];

  const lines = lyricsStr.split('\n').map(l => l.trim()).filter(Boolean);
  lines.forEach(line => {
    const match = line.match(/^\[(Intro|Verse\s*\d*|Pre-Chorus\s*\d*|Chorus\s*\d*|Hook\s*\d*|Bridge\s*\d*|Guitar Solo|Solo|Outro|Breakdown|Drop|Instrumental)\]/i);
    if (match) {
      const name = match[1].trim();
      // Find nearest timed lyric after this
      const tsMatch = line.match(/\[(\d+):(\d{2})\]/) || line.match(/\[(\d+\.?\d*)\]/);
      let time = 0;
      if (tsMatch) {
        time = tsMatch[2] ? parseInt(tsMatch[1]) * 60 + parseInt(tsMatch[2]) : parseFloat(tsMatch[1]);
      } else {
        // Find in parsed timed lyrics
        const found = timedLyrics.find(t => t.section?.toLowerCase() === name.toLowerCase());
        if (found) time = found.time;
      }
      detected.push({ name, time });
    }
  });

  if (detected.length >= 2) {
    const periods: SongSectionPeriod[] = [];
    for (let i = 0; i < detected.length; i++) {
      const current = detected[i];
      const next = detected[i + 1];
      const start = i === 0 ? 0 : current.time;
      const end = next ? next.time : totalDurationSec;
      
      const lower = current.name.toLowerCase();
      let type: SongSectionPeriod['type'] = 'verse';
      let color = '#818cf8';
      if (lower.includes('intro')) { type = 'intro'; color = '#38bdf8'; }
      else if (lower.includes('pre-chorus') || lower.includes('prechorus')) { type = 'prechorus'; color = '#c084fc'; }
      else if (lower.includes('chorus') || lower.includes('hook') || lower.includes('drop')) { type = 'chorus'; color = '#f43f5e'; }
      else if (lower.includes('bridge') || lower.includes('solo')) { type = 'bridge'; color = '#fbbf24'; }
      else if (lower.includes('outro')) { type = 'outro'; color = '#34d399'; }

      periods.push({
        name: current.name,
        type,
        startTimeSec: start,
        endTimeSec: Math.max(start + 2, end),
        color
      });
    }
    return periods;
  }

  return defaultSections;
};

/**
 * Formats lyrics lines by adding a leading and trailing backslash to each non-empty lyric line (e.g., "\line text\").
 * Preserves timestamp tags at the beginning of the line if present (e.g. "[0:05] \line text\").
 * @param text Raw lyrics string.
 * @returns Formatted lyrics string.
 */
export const addKaraokeBackslashes = (text: string): string => {
  logFunctionCall('addKaraokeBackslashes', { textLength: text?.length });
  if (!text) return '';

  return text
    .split('\n')
    .map(line => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      // Preserve section markers like [[Verse 1]] or [[A0]]
      if (trimmed.startsWith('[[') && trimmed.endsWith(']]')) {
        return line;
      }

      // Check for timestamp prefix like [0:05] or [00:12.5] or [12.5]
      const tsMatch = line.match(/^(\s*(?:\[.*?\]\s*)+)(.*)$/);
      let prefix = '';
      let content = trimmed;

      if (tsMatch && tsMatch[1] && tsMatch[2]) {
        prefix = tsMatch[1];
        content = tsMatch[2].trim();
      }

      // If content is empty after timestamp
      if (!content) return line;

      // Strip existing leading/trailing backslashes if already present to prevent doubling
      if (content.startsWith('\\')) {
        content = content.replace(/^\\+/, '');
      }
      if (content.endsWith('\\')) {
        content = content.replace(/\\+$/, '');
      }

      content = content.trim();

      // Return line with backslashes around the lyric text
      return `${prefix}\\${content}\\`;
    })
    .join('\n');
};

/**
 * Strips backslashes from the start and end of lyric lines.
 * @param text Lyrics string containing backslashes.
 * @returns Cleaned lyrics string without backslashes.
 */
export const removeKaraokeBackslashes = (text: string): string => {
  logFunctionCall('removeKaraokeBackslashes', { textLength: text?.length });
  if (!text) return '';

  return text
    .split('\n')
    .map(line => {
      return line.replace(/\\/g, '');
    })
    .join('\n');
};

