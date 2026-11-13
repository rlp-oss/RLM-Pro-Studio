/**
 * Audio Structure Analysis & Beat-Sync Engine for AI Music Video Director
 * 
 * Provides musical breakdown (Intro, Verse, Pre-Chorus, Chorus, Solo, Bridge, Outro),
 * variable scene lengths (rapid cuts vs lingering shots), BPM beat grid alignment,
 * and dynamic multi-scene generation (>5 scenes for standard/3-minute songs).
 */

export interface MusicalSection {
  id: string;
  name: string;
  type: 'intro' | 'verse' | 'prechorus' | 'chorus' | 'solo' | 'bridge' | 'outro' | 'drop' | 'buildup' | 'breakdown';
  startTimeSec: number;
  endTimeSec: number;
  durationSec: number;
  barsCount: number;
  energyLevel: number; // 1 - 10
  cutPacing: 'rapid_cut' | 'slow_drift' | 'medium_flow' | 'hyper_kinetic' | 'extended_hold';
  pacing?: 'rapid_cut' | 'slow_drift' | 'medium_flow' | 'hyper_kinetic' | 'extended_hold';
  suggestedShotCount: number;
  defaultShotLengthsSec: number[];
  lyricSnippet?: string;
  isCrowdFriendly?: boolean;
}

export interface SongStructureAnalysis {
  totalDurationSec: number;
  bpm: number;
  beatsPerBar: number;
  secondsPerBeat: number;
  secondsPerBar: number;
  sections: MusicalSection[];
  totalSuggestedScenes: number;
}

/**
 * Parses lyrics tags like [Intro], [Verse 1], [Chorus], [Bridge], [Guitar Solo], [Outro]
 * or creates a song structure breakdown aligned to duration and tempo.
 */
export function analyzeSongStructure(
  lyricsRaw?: string,
  totalDurationSec: number = 180,
  bpm: number = 120
): SongStructureAnalysis {
  const safeDuration = Math.max(30, totalDurationSec || 180);
  const safeBpm = Math.max(60, Math.min(220, bpm || 120));
  const beatsPerBar = 4;
  const secondsPerBeat = 60 / safeBpm;
  const secondsPerBar = secondsPerBeat * beatsPerBar;

  // Check if raw lyrics contain section headers
  const detectedHeaders: { title: string; lines: string[] }[] = [];
  if (lyricsRaw && lyricsRaw.trim().length > 0) {
    const lines = lyricsRaw.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    let currentTitle = '';
    let currentLines: string[] = [];

    lines.forEach(line => {
      if (line.startsWith('[') && line.includes(']')) {
        if (currentTitle) {
          detectedHeaders.push({ title: currentTitle, lines: currentLines });
          currentLines = [];
        }
        currentTitle = line.replace(/\[|\]/g, '').trim();
      } else {
        currentLines.push(line);
      }
    });

    if (currentTitle) {
      detectedHeaders.push({ title: currentTitle, lines: currentLines });
    }
  }

  // Determine section types based on titles or standard 3-minute pop/rock/country song structure template
  let sectionBlueprints: { name: string; type: MusicalSection['type']; weight: number; energy: number; pacing: MusicalSection['pacing'] }[] = [];

  if (detectedHeaders.length >= 3) {
    sectionBlueprints = detectedHeaders.map(h => {
      const lower = h.title.toLowerCase();
      let type: MusicalSection['type'] = 'verse';
      let weight = 1.0;
      let energy = 5;
      let pacing: MusicalSection['pacing'] = 'medium_flow';

      if (lower.includes('intro')) {
        type = 'intro';
        weight = 0.6;
        energy = 3;
        pacing = 'slow_drift';
      } else if (lower.includes('pre-chorus') || lower.includes('prechorus') || lower.includes('build')) {
        type = 'prechorus';
        weight = 0.6;
        energy = 7;
        pacing = 'hyper_kinetic';
      } else if (lower.includes('chorus') || lower.includes('hook') || lower.includes('drop')) {
        type = 'chorus';
        weight = 1.2;
        energy = 9;
        pacing = 'rapid_cut';
      } else if (lower.includes('solo') || lower.includes('instrumental') || lower.includes('lead')) {
        type = 'solo';
        weight = 0.9;
        energy = 8;
        pacing = 'hyper_kinetic';
      } else if (lower.includes('bridge') || lower.includes('break')) {
        type = 'bridge';
        weight = 0.9;
        energy = 6;
        pacing = 'slow_drift';
      } else if (lower.includes('outro') || lower.includes('fade') || lower.includes('ending')) {
        type = 'outro';
        weight = 0.8;
        energy = 4;
        pacing = 'extended_hold';
      } else {
        type = 'verse';
        weight = 1.0;
        energy = 5;
        pacing = 'medium_flow';
      }

      return {
        name: h.title,
        type,
        weight,
        energy,
        pacing
      };
    });
  } else {
    // Default dynamic structure calibrated for 2 to 4 minute songs
    // E.g. Intro -> Verse 1 -> Pre-Chorus 1 -> Chorus 1 -> Verse 2 -> Chorus 2 -> Guitar/Synth Solo -> Bridge -> Final Chorus (Double) -> Outro
    sectionBlueprints = [
      { name: 'Intro', type: 'intro', weight: 0.65, energy: 3, pacing: 'slow_drift' },
      { name: 'Verse 1', type: 'verse', weight: 1.0, energy: 5, pacing: 'medium_flow' },
      { name: 'Pre-Chorus 1', type: 'prechorus', weight: 0.55, energy: 7, pacing: 'hyper_kinetic' },
      { name: 'Chorus 1', type: 'chorus', weight: 1.1, energy: 9, pacing: 'rapid_cut' },
      { name: 'Verse 2', type: 'verse', weight: 0.95, energy: 6, pacing: 'medium_flow' },
      { name: 'Chorus 2', type: 'chorus', weight: 1.15, energy: 9, pacing: 'rapid_cut' },
      { name: 'Guitar / Instrumental Solo', type: 'solo', weight: 0.8, energy: 9, pacing: 'hyper_kinetic' },
      { name: 'Bridge', type: 'bridge', weight: 0.85, energy: 6, pacing: 'slow_drift' },
      { name: 'Final Climax Chorus', type: 'chorus', weight: 1.3, energy: 10, pacing: 'rapid_cut' },
      { name: 'Outro & Resolution', type: 'outro', weight: 0.85, energy: 3, pacing: 'extended_hold' },
    ];
  }

  // Calculate proportional time allocation aligned to full bars
  const totalWeight = sectionBlueprints.reduce((acc, s) => acc + s.weight, 0);
  let accumulatedTime = 0;
  const sections: MusicalSection[] = [];

  sectionBlueprints.forEach((bp, index) => {
    const rawSectionDuration = (bp.weight / totalWeight) * safeDuration;
    // Quantize section duration to bars (minimum 2 bars per section)
    const rawBars = Math.max(2, Math.round(rawSectionDuration / secondsPerBar));
    let secDuration = rawBars * secondsPerBar;

    if (index === sectionBlueprints.length - 1) {
      // Last section absorbs remainder
      secDuration = Math.max(secondsPerBar * 2, safeDuration - accumulatedTime);
    }

    const start = accumulatedTime;
    const end = Math.min(safeDuration, start + secDuration);
    const finalDuration = end - start;
    accumulatedTime = end;

    // Determine shot subdivision based on section pacing & energy
    // Rapid cuts (Chorus/Solo/Drop): 2-4 seconds per clip (many quick cuts)
    // Medium flow (Verse): 4-8 seconds per clip
    // Slow drift / Hold (Intro/Bridge/Outro): 6-12 seconds per clip
    let shotLengths: number[] = [];
    if (bp.pacing === 'rapid_cut' || bp.pacing === 'hyper_kinetic') {
      // Quick scene changes (e.g. 2s to 4.5s)
      const targetClipDuration = Math.max(2.5, secondsPerBar * 0.75);
      let rem = finalDuration;
      while (rem > 0.5) {
        const len = Math.min(rem, Math.max(2.0, Math.random() > 0.5 ? secondsPerBar : secondsPerBar * 1.5));
        shotLengths.push(len);
        rem -= len;
      }
    } else if (bp.pacing === 'medium_flow') {
      const targetClipDuration = Math.max(4.0, secondsPerBar * 1.5);
      let rem = finalDuration;
      while (rem > 0.5) {
        const len = Math.min(rem, Math.max(3.5, secondsPerBar * 2));
        shotLengths.push(len);
        rem -= len;
      }
    } else {
      // Slow drift / extended hold
      const targetClipDuration = Math.max(6.0, secondsPerBar * 2.5);
      let rem = finalDuration;
      while (rem > 0.5) {
        const len = Math.min(rem, Math.max(5.0, secondsPerBar * 3));
        shotLengths.push(len);
        rem -= len;
      }
    }

    if (shotLengths.length === 0) {
      shotLengths = [finalDuration];
    }

    // Match detected lyric line if available
    const matchingHeader = detectedHeaders[index];
    const lyricSnippet = matchingHeader ? matchingHeader.lines.join(' ') : undefined;

    sections.push({
      id: `sec_${index + 1}_${bp.type}`,
      name: bp.name,
      type: bp.type,
      startTimeSec: Math.round(start * 10) / 10,
      endTimeSec: Math.round(end * 10) / 10,
      durationSec: Math.round(finalDuration * 10) / 10,
      barsCount: Math.round(finalDuration / secondsPerBar),
      energyLevel: bp.energy,
      cutPacing: bp.pacing,
      suggestedShotCount: shotLengths.length,
      defaultShotLengthsSec: shotLengths,
      lyricSnippet,
      isCrowdFriendly: bp.type === 'chorus' || bp.type === 'solo' || bp.name.toLowerCase().includes('crowd')
    });
  });

  const totalSuggestedScenes = sections.reduce((sum, s) => sum + s.suggestedShotCount, 0);

  return {
    totalDurationSec: safeDuration,
    bpm: safeBpm,
    beatsPerBar,
    secondsPerBeat,
    secondsPerBar,
    sections,
    totalSuggestedScenes: Math.max(8, totalSuggestedScenes)
  };
}

/**
 * Format timestamp mm:ss or mm:ss.f
 */
export function formatSecondsToTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
