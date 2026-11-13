/**
 * Intelligent Genre Detector for RLM Pro Studio
 * Analyzes track title, prompt, lyrics, metadata, and BPM to detect or infer the musical genre.
 */

export interface GenreDetectionResult {
  detectedGenre: string;
  confidence: number; // 0 to 1
  keywordsMatched: string[];
  suggestedBpm?: number;
  suggestedKey?: string;
}

const GENRE_RULES: { genre: string; keywords: string[]; bpmRange?: [number, number]; keyPattern?: RegExp }[] = [
  {
    genre: 'Synthwave / Cyberpunk',
    keywords: ['synthwave', 'retrowave', 'cyberpunk', 'synth', 'retro 80s', 'neon', 'darksynth', 'outrun', 'analog synth', 'arpeggio', 'vangelis'],
    bpmRange: [100, 130]
  },
  {
    genre: 'EDM / House',
    keywords: ['edm', 'house', 'dance', 'club', 'four on the floor', 'electro', 'deep house', 'future bass', 'techno', 'trance', 'drop', 'synth lead'],
    bpmRange: [120, 132]
  },
  {
    genre: 'Hip-Hop / Rap',
    keywords: ['hip hop', 'hip-hop', 'rap', 'trap', '808', 'boom bap', 'bars', 'rhyme', 'cypher', 'beat', 'flow', 'hi-hats'],
    bpmRange: [75, 115]
  },
  {
    genre: 'Lo-Fi Chill / Chillhop',
    keywords: ['lofi', 'lo-fi', 'chill', 'chillhop', 'study beats', 'vinyl crackle', 'mellow', 'smooth', 'coffee', 'jazzy', 'relaxing'],
    bpmRange: [70, 95]
  },
  {
    genre: 'Industrial Prog Metal',
    keywords: ['industrial prog metal', 'industrial metal', 'prog metal', 'progressive metal', 'djent', 'polyrhythm', '8-string', '7-string', 'down-tuned', 'meshuggah', 'nine inch nails', 'fear factory', 'tool', 'odd meter', 'mechanical percussion'],
    bpmRange: [105, 160]
  },
  {
    genre: 'Rock / Hard Rock',
    keywords: ['rock', 'hard rock', 'guitar riff', 'overdrive', 'heavy metal', 'punk', 'grunge', 'distorted', 'electric guitar', 'drums', 'solo'],
    bpmRange: [110, 160]
  },
  {
    genre: 'Pop / Contemporary',
    keywords: ['pop', 'catchy', 'chart', 'vocal pop', 'synth pop', 'dance pop', 'upbeat', 'hook', 'chorus', 'anthem'],
    bpmRange: [115, 130]
  },
  {
    genre: 'R&B / Soul',
    keywords: ['r&b', 'rnb', 'soul', 'neo soul', 'groove', 'smooth vocals', 'sensual', 'funky', 'bassline', 'gospel'],
    bpmRange: [65, 105]
  },
  {
    genre: 'Cinematic / Orchestral',
    keywords: ['cinematic', 'orchestral', 'film score', 'epic', 'strings', 'brass', 'symphonic', 'soundtrack', 'dramatic', 'trailer'],
    bpmRange: [60, 140]
  },
  {
    genre: 'Acoustic / Folk',
    keywords: ['acoustic', 'folk', 'indie folk', 'unplugged', 'fingerpicking', 'acoustic guitar', 'campfires', 'warm', 'country'],
    bpmRange: [80, 120]
  },
  {
    genre: 'Ambient / Experimental',
    keywords: ['ambient', 'drone', 'atmospheric', 'soundscape', 'meditation', 'space', 'ethereal', 'chillout', 'textures', 'experimental'],
    bpmRange: [40, 85]
  },
  {
    genre: 'Reggae / Dub',
    keywords: ['reggae', 'dub', 'ska', 'dancehall', 'offbeat', 'riddim', 'jamaican', 'roots', 'bass heavy'],
    bpmRange: [70, 100]
  },
  {
    genre: 'Jazz / Fusion',
    keywords: ['jazz', 'bebop', 'swing', 'saxophone', 'improv', 'fusion', 'chords', 'piano trio', 'bossa nova'],
    bpmRange: [90, 140]
  }
];

export function detectTrackGenre(track?: {
  title?: string | null;
  fullPrompt?: string | null;
  originalPrompt?: string | null;
  lyrics?: string | null;
  customLyrics?: string | null;
  metadata?: string | null;
  bpm?: number;
} | null): GenreDetectionResult {
  if (!track) {
    return {
      detectedGenre: 'Alternative / Rock',
      confidence: 0,
      keywordsMatched: []
    };
  }
  const combinedText = [
    track.title || '',
    track.fullPrompt || '',
    track.originalPrompt || '',
    track.lyrics || '',
    track.customLyrics || '',
    track.metadata || ''
  ].join(' ').toLowerCase();

  const matchedKeywords: string[] = [];
  let bestMatch = { genre: 'Pop / Electronic', score: 0 };

  for (const rule of GENRE_RULES) {
    let currentScore = 0;
    const currentMatches: string[] = [];

    for (const kw of rule.keywords) {
      if (combinedText.includes(kw)) {
        currentScore += (kw.length > 5 ? 2.5 : 1.5);
        currentMatches.push(kw);
      }
    }

    // Check BPM weight if provided
    if (track.bpm && rule.bpmRange) {
      if (track.bpm >= rule.bpmRange[0] && track.bpm <= rule.bpmRange[1]) {
        currentScore += 1.0;
      }
    }

    if (currentScore > bestMatch.score) {
      bestMatch = { genre: rule.genre, score: currentScore };
      matchedKeywords.length = 0;
      matchedKeywords.push(...currentMatches);
    }
  }

  // Detect musical key if mentioned in metadata or prompt
  const keyRegex = /\b([A-G])\s*(♭|#|flat|sharp)?\s*(major|minor|m|maj|min)?\b/i;
  const keyMatch = combinedText.match(keyRegex);
  let detectedKey: string | undefined;
  if (keyMatch) {
    const root = keyMatch[1].toUpperCase();
    const modifier = keyMatch[2] ? (keyMatch[2].toLowerCase().includes('flat') || keyMatch[2] === '♭' ? '♭' : '♯') : '';
    const type = keyMatch[3] ? (keyMatch[3].toLowerCase().startsWith('m') && !keyMatch[3].toLowerCase().startsWith('maj') ? 'Minor' : 'Major') : 'Major';
    detectedKey = `${root}${modifier} ${type}`;
  }

  // Calculate normalized confidence (max ~10 score)
  const confidence = Math.min(1.0, Math.max(0.3, parseFloat((bestMatch.score / 6.0).toFixed(2))));

  // Default fallback if score is zero
  const finalGenre = bestMatch.score > 0 ? bestMatch.genre : 'Electronic / Studio Mix';

  return {
    detectedGenre: finalGenre,
    confidence,
    keywordsMatched: Array.from(new Set(matchedKeywords)),
    suggestedBpm: track.bpm || (bestMatch.genre.includes('Hip-Hop') ? 90 : bestMatch.genre.includes('Lo-Fi') ? 80 : 120),
    suggestedKey: detectedKey || 'C Major'
  };
}
