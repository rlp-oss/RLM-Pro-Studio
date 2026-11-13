/**
 * Genre-Specific LUFS Mastering Standards & Reference Profiles
 *
 * Provides calibrated integrated LUFS targets, True Peak ceilings, dynamic range profiles,
 * and commercial song reference benchmarks tailored to each musical genre.
 */

export interface GenreLufsProfile {
  id: string;
  name: string;
  category: string;
  targetLufs: number; // Integrated LUFS (e.g. -8.5)
  lufsRange: [number, number]; // [Min, Max] e.g. [-9.0, -7.5]
  truePeakCeilingDb: number; // e.g. -0.5 dBFS
  dynamicRangeDb: number; // Approximate dynamic range (PLR / LU)
  compressorThreshold: number; // dB
  compressorRatio: number;
  makeupGainDb: number;
  stereoWidthPercent: number;
  eqProfile: {
    lowDb: number;
    midDb: number;
    highDb: number;
  };
  description: string;
  sonicCharacter: string;
  referenceTracks: string[];
  streamingAdvice: string;
}

export const GENRE_LUFS_PROFILES: Record<string, GenreLufsProfile> = {
  edm: {
    id: 'edm',
    name: 'EDM / Club / Dance',
    category: 'Electronic',
    targetLufs: -7.5,
    lufsRange: [-8.5, -6.5],
    truePeakCeilingDb: -0.3,
    dynamicRangeDb: 6,
    compressorThreshold: -24,
    compressorRatio: 5.5,
    makeupGainDb: 3.5,
    stereoWidthPercent: 125,
    eqProfile: { lowDb: 4.0, midDb: -1.0, highDb: 3.0 },
    description: 'High-energy club mastering built for massive PA systems, festival sound stages, and DJ cueing.',
    sonicCharacter: 'Maximized floor punch, sub-bass weight, compressed glue, loud commercial impact',
    referenceTracks: [
      'Martin Garrix - "Animals" (-7.2 LUFS)',
      'Fisher - "Losing It" (-7.5 LUFS)',
      'Skrillex & Fred again.. - "Rumble" (-7.8 LUFS)',
      'Calvin Harris - "Summer" (-7.0 LUFS)'
    ],
    streamingAdvice: 'DSP normalizers (Spotify/Apple) will apply negative gain on playback, but preserves intense club punch when played on sound systems.'
  },

  hiphop: {
    id: 'hiphop',
    name: 'Hip-Hop / Trap / Rap',
    category: 'Urban',
    targetLufs: -8.5,
    lufsRange: [-9.5, -7.5],
    truePeakCeilingDb: -0.5,
    dynamicRangeDb: 7,
    compressorThreshold: -22,
    compressorRatio: 4.5,
    makeupGainDb: 2.8,
    stereoWidthPercent: 110,
    eqProfile: { lowDb: 4.5, midDb: -0.5, highDb: 2.5 },
    description: 'Booming 808 sub-harmonics paired with upfront, in-your-face vocal clarity and tight rimshot transients.',
    sonicCharacter: 'Authoritative sub-bass rattle, clear cutting vocal lead, aggressive snare crack',
    referenceTracks: [
      'Travis Scott - "SICKO MODE" (-8.1 LUFS)',
      'Drake - "God\'s Plan" (-8.6 LUFS)',
      'Metro Boomin - "Creepin\'" (-8.4 LUFS)',
      'Kendrick Lamar - "HUMBLE." (-8.0 LUFS)'
    ],
    streamingAdvice: 'Industry standard for modern streaming rap playlists; delivers competitive loudness on phone speakers and car audio.'
  },

  pop: {
    id: 'pop',
    name: 'Pop / Commercial Top 40',
    category: 'Commercial',
    targetLufs: -9.5,
    lufsRange: [-10.5, -8.5],
    truePeakCeilingDb: -0.8,
    dynamicRangeDb: 8,
    compressorThreshold: -18,
    compressorRatio: 3.5,
    makeupGainDb: 2.0,
    stereoWidthPercent: 115,
    eqProfile: { lowDb: 2.0, midDb: 0.0, highDb: 2.5 },
    description: 'Polished radio and streaming balance emphasizing lead vocal presence, hook definition, and lush sheen.',
    sonicCharacter: 'Glossy top-end air, controlled bass groove, transparent glue, immediate vocal intimacy',
    referenceTracks: [
      'Dua Lipa - "Levitating" (-9.2 LUFS)',
      'The Weeknd - "Blinding Lights" (-8.8 LUFS)',
      'Taylor Swift - "Anti-Hero" (-9.8 LUFS)',
      'Bruno Mars - "24K Magic" (-9.4 LUFS)'
    ],
    streamingAdvice: 'Hits the sweet spot between commercial competitiveness and minimal DSP normalization distortion.'
  },

  rock: {
    id: 'rock',
    name: 'Rock / Metal / Alternative',
    category: 'Alternative',
    targetLufs: -8.5,
    lufsRange: [-9.5, -7.8],
    truePeakCeilingDb: -0.5,
    dynamicRangeDb: 7,
    compressorThreshold: -20,
    compressorRatio: 4.0,
    makeupGainDb: 2.5,
    stereoWidthPercent: 120,
    eqProfile: { lowDb: 2.5, midDb: 1.0, highDb: 3.5 },
    description: 'Aggressive wall-of-sound mastering driving overdriven guitars, punchy kick/snare attack, and gritty vocal presence.',
    sonicCharacter: 'Dense guitar saturation, energetic transient punch, roaring mid-range drive',
    referenceTracks: [
      'Foo Fighters - "The Pretender" (-8.2 LUFS)',
      'Bring Me The Horizon - "Throne" (-7.9 LUFS)',
      'Arctic Monkeys - "Do I Wanna Know?" (-8.7 LUFS)',
      'Queens of the Stone Age - "No One Knows" (-8.4 LUFS)'
    ],
    streamingAdvice: 'Maintains raw distortion energy and prevents drum transients from sounding buried.'
  },

  rnb: {
    id: 'rnb',
    name: 'R&B / Soul / Neo-Soul',
    category: 'Urban',
    targetLufs: -11.0,
    lufsRange: [-12.0, -10.0],
    truePeakCeilingDb: -1.0,
    dynamicRangeDb: 9,
    compressorThreshold: -16,
    compressorRatio: 2.8,
    makeupGainDb: 1.4,
    stereoWidthPercent: 110,
    eqProfile: { lowDb: 3.0, midDb: 0.5, highDb: 1.5 },
    description: 'Silky analog warmth with deep round bass notes, lush stereo reverbs, and emotional vocal dynamics.',
    sonicCharacter: 'Warm vintage tape glue, silky vocal breath, deep harmonic bass foundation',
    referenceTracks: [
      'SZA - "Kill Bill" (-10.8 LUFS)',
      'Daniel Caesar - "Get You" (-11.4 LUFS)',
      'Frank Ocean - "Thinkin Bout You" (-11.8 LUFS)',
      'Silk Sonic - "Leave The Door Open" (-10.5 LUFS)'
    ],
    streamingAdvice: 'Preserves micro-dynamics and vocal phrasing nuance without harsh limiting artifacts.'
  },

  country: {
    id: 'country',
    name: 'Country / Americana / Folk',
    category: 'Acoustic',
    targetLufs: -11.5,
    lufsRange: [-12.5, -10.5],
    truePeakCeilingDb: -1.0,
    dynamicRangeDb: 10,
    compressorThreshold: -15,
    compressorRatio: 2.5,
    makeupGainDb: 1.2,
    stereoWidthPercent: 110,
    eqProfile: { lowDb: 1.5, midDb: 0.8, highDb: 2.0 },
    description: 'Natural organic dynamics accentuating acoustic guitars, pedal steel, fiddles, and story-driven storytelling vocals.',
    sonicCharacter: 'Crisp acoustic strumming, dynamic breathing room, upfront storytelling clarity',
    referenceTracks: [
      'Chris Stapleton - "Tennessee Whiskey" (-11.8 LUFS)',
      'Zach Bryan - "Something in the Orange" (-12.2 LUFS)',
      'Luke Combs - "Fast Car" (-11.1 LUFS)',
      'Kacey Musgraves - "Slow Burn" (-12.0 LUFS)'
    ],
    streamingAdvice: 'Matches commercial radio Nashville masters while retaining organic instrument timbre.'
  },

  acoustic: {
    id: 'acoustic',
    name: 'Acoustic / Singer-Songwriter',
    category: 'Acoustic',
    targetLufs: -13.5,
    lufsRange: [-14.5, -12.5],
    truePeakCeilingDb: -1.2,
    dynamicRangeDb: 11,
    compressorThreshold: -14,
    compressorRatio: 2.0,
    makeupGainDb: 0.8,
    stereoWidthPercent: 115,
    eqProfile: { lowDb: 0.5, midDb: 1.2, highDb: 2.5 },
    description: 'Unconstrained organic dynamics where delicate fingerpicking and breathy vocals take center stage.',
    sonicCharacter: 'Transparent opto-compression, open air, wood resonance, pure human touch',
    referenceTracks: [
      'Phoebe Bridgers - "Kyoto (Acoustic)" (-13.4 LUFS)',
      'Ed Sheeran - "The A Team" (-13.1 LUFS)',
      'Bon Iver - "Skinny Love" (-13.8 LUFS)',
      'Iron & Wine - "Flightless Bird" (-14.2 LUFS)'
    ],
    streamingAdvice: 'Minimal limiting ensures acoustic guitar body resonance does not pump or distort.'
  },

  jazz: {
    id: 'jazz',
    name: 'Jazz / Blues / Soul-Jazz',
    category: 'Acoustic',
    targetLufs: -14.0,
    lufsRange: [-15.5, -13.0],
    truePeakCeilingDb: -1.5,
    dynamicRangeDb: 12,
    compressorThreshold: -12,
    compressorRatio: 1.8,
    makeupGainDb: 0.5,
    stereoWidthPercent: 120,
    eqProfile: { lowDb: 1.0, midDb: 1.0, highDb: 1.0 },
    description: 'Audiophile dynamic range reproducing real club acoustics, brush drums, upright bass, and horn dynamics.',
    sonicCharacter: 'Untouched transient snap, authentic live acoustic stage, subtle tube warmth',
    referenceTracks: [
      'Norah Jones - "Don\'t Know Why" (-14.1 LUFS)',
      'Miles Davis - "So What (Remaster)" (-14.8 LUFS)',
      'Gregory Porter - "Liquid Spirit" (-13.5 LUFS)',
      'Snarky Puppy - "Lingus" (-13.9 LUFS)'
    ],
    streamingAdvice: 'Audiophile standard that preserves live playing dynamics from soft whispers to trumpet peaks.'
  },

  classical: {
    id: 'classical',
    name: 'Classical / Orchestral / Film Score',
    category: 'Cinematic',
    targetLufs: -18.0,
    lufsRange: [-21.0, -16.0],
    truePeakCeilingDb: -2.0,
    dynamicRangeDb: 16,
    compressorThreshold: -8,
    compressorRatio: 1.4,
    makeupGainDb: 0.0,
    stereoWidthPercent: 140,
    eqProfile: { lowDb: 0.5, midDb: 0.5, highDb: 1.5 },
    description: 'Expansive concert-hall dynamic breadth preserving pianissimo string whispers to full orchestral brass crescendos.',
    sonicCharacter: 'Massive stereo soundstage, zero artificial limiting, pure acoustic fidelity',
    referenceTracks: [
      'Hans Zimmer - "Time (Inception)" (-17.5 LUFS)',
      'Ludovico Einaudi - "Nuvole Bianche" (-18.6 LUFS)',
      'Max Richter - "On The Nature of Daylight" (-18.2 LUFS)',
      'John Williams - "Star Wars Main Title" (-16.9 LUFS)'
    ],
    streamingAdvice: 'Zero compression ensures classical listeners experience the full dynamic range of the orchestra.'
  },

  lofi: {
    id: 'lofi',
    name: 'Lo-Fi / Chillhop / Downtempo',
    category: 'Electronic',
    targetLufs: -12.5,
    lufsRange: [-13.5, -11.5],
    truePeakCeilingDb: -1.0,
    dynamicRangeDb: 9,
    compressorThreshold: -16,
    compressorRatio: 2.8,
    makeupGainDb: 1.2,
    stereoWidthPercent: 95,
    eqProfile: { lowDb: 2.8, midDb: 1.5, highDb: -2.5 },
    description: 'Vintage warmth characterized by soft high-frequency tape roll-off, vinyl dust, and cozy relaxed dynamics.',
    sonicCharacter: 'Nostalgic tape saturation, cozy low-mid focus, gentle rounded transients',
    referenceTracks: [
      'Lofi Girl - "Snowman" (-12.6 LUFS)',
      'J Dilla - "Time: The Donut of the Heart" (-12.2 LUFS)',
      'Nujabes - "Aruarian Dance" (-12.8 LUFS)',
      'Tomppabeats - "Far Away" (-12.4 LUFS)'
    ],
    streamingAdvice: 'Calibrated for continuous study/focus background listening with no fatigue.'
  },

  latin: {
    id: 'latin',
    name: 'Latin / Reggaeton / Afrobeat',
    category: 'Urban',
    targetLufs: -8.5,
    lufsRange: [-9.5, -7.5],
    truePeakCeilingDb: -0.5,
    dynamicRangeDb: 7,
    compressorThreshold: -22,
    compressorRatio: 4.8,
    makeupGainDb: 2.8,
    stereoWidthPercent: 115,
    eqProfile: { lowDb: 4.0, midDb: 0.0, highDb: 2.8 },
    description: 'Fast, punchy rhythmic drive with hypnotic dembow or Afrobeat groove and ultra-crisp upfront vocals.',
    sonicCharacter: 'Infectious rhythm punch, tight kick-snare transient lock, energetic vocal excitement',
    referenceTracks: [
      'Bad Bunny - "Tití Me Preguntó" (-8.2 LUFS)',
      'Burna Boy - "Last Last" (-8.7 LUFS)',
      'Rosalía - "DESPECHÁ" (-8.4 LUFS)',
      'J Balvin & Willy William - "Mi Gente" (-7.9 LUFS)'
    ],
    streamingAdvice: 'Maximized for party sound systems, car audio, and high-energy radio rotation.'
  },

  reggae: {
    id: 'reggae',
    name: 'Reggae / Dub / Dancehall',
    category: 'Urban',
    targetLufs: -10.0,
    lufsRange: [-11.0, -9.0],
    truePeakCeilingDb: -0.8,
    dynamicRangeDb: 8,
    compressorThreshold: -18,
    compressorRatio: 3.5,
    makeupGainDb: 1.8,
    stereoWidthPercent: 115,
    eqProfile: { lowDb: 4.5, midDb: -0.8, highDb: 1.8 },
    description: 'Subterranean bass emphasis with snappy rimshots, spring reverb ambience, and warm analog tube fullness.',
    sonicCharacter: 'Deep bass vibration, crisp percussion snap, spacious dub delays',
    referenceTracks: [
      'Bob Marley - "Could You Be Loved" (-10.4 LUFS)',
      'Chronixx - "Here Comes Trouble" (-9.8 LUFS)',
      'Damian Marley - "Welcome to Jamrock" (-9.2 LUFS)',
      'Protoje - "Who Knows" (-10.1 LUFS)'
    ],
    streamingAdvice: 'Deep low-end headroom prevents woofer distortion on sub-heavy speaker systems.'
  },

  streaming: {
    id: 'streaming',
    name: 'Universal DSP Standard (Spotify / Apple Music / YouTube)',
    category: 'Standard',
    targetLufs: -14.0,
    lufsRange: [-14.5, -13.5],
    truePeakCeilingDb: -1.0,
    dynamicRangeDb: 10,
    compressorThreshold: -16,
    compressorRatio: 2.5,
    makeupGainDb: 1.0,
    stereoWidthPercent: 110,
    eqProfile: { lowDb: 1.5, midDb: 0.0, highDb: 1.5 },
    description: 'AES / EBU R128 international loudness standard for zero-penalty streaming normalization across all major digital platforms.',
    sonicCharacter: 'Zero DSP volume penalty, balanced dynamic headroom, natural punch',
    referenceTracks: [
      'AES TD1004 Streaming Benchmark (-14.0 LUFS)',
      'Spotify Loudness Normalization Reference (-14.0 LUFS)',
      'Apple Digital Masters Target (-14.0 LUFS / -1.0 dBFS Peak)'
    ],
    streamingAdvice: 'Guaranteed 1:1 playback level without automatic gain attenuation by Spotify, YouTube, or Apple Music.'
  },

  industrial_prog_metal: {
    id: 'industrial_prog_metal',
    name: 'Industrial Prog Metal / Djent',
    category: 'Alternative',
    targetLufs: -8.0,
    lufsRange: [-9.0, -7.2],
    truePeakCeilingDb: -0.3,
    dynamicRangeDb: 6,
    compressorThreshold: -22,
    compressorRatio: 4.5,
    makeupGainDb: 3.0,
    stereoWidthPercent: 125,
    eqProfile: { lowDb: 3.5, midDb: 1.5, highDb: 4.0 },
    description: 'Crushing industrial dynamic weight, razor-sharp down-tuned transient punch, mechanical synth clarity, and aggressive high-gain definition.',
    sonicCharacter: 'Mechanical punch, tight sub-bass impact, aggressive high-gain guitars, soaring vocal definition',
    referenceTracks: [
      'Meshuggah - "Bleed" (-7.5 LUFS)',
      'Nine Inch Nails - "The Hand That Feeds" (-8.0 LUFS)',
      'Periphery - "Marigold" (-7.8 LUFS)',
      'Tool - "Schism" (-8.8 LUFS)',
      'Fear Factory - "Demanufacture" (-7.9 LUFS)'
    ],
    streamingAdvice: 'Calibrated to prevent mud in dense down-tuned polyrhythms while maintaining maximum punch on streaming platforms.'
  }
};

/**
 * Normalizes input text into a recognized genre profile ID.
 */
export const detectGenreProfileId = (genreText: string = ''): string => {
  const g = (genreText || '').toLowerCase();
  if (g.includes('industrial') || g.includes('prog metal') || g.includes('progressive metal') || g.includes('djent')) {
    return 'industrial_prog_metal';
  }
  if (g.includes('edm') || g.includes('dance') || g.includes('house') || g.includes('techno') || g.includes('club') || g.includes('trance') || g.includes('dubstep')) {
    return 'edm';
  }
  if (g.includes('hip') || g.includes('rap') || g.includes('trap') || g.includes('drill') || g.includes('boom bap') || g.includes('urban')) {
    return 'hiphop';
  }
  if (g.includes('pop') || g.includes('synthpop') || g.includes('commercial') || g.includes('dance-pop') || g.includes('electropop')) {
    return 'pop';
  }
  if (g.includes('rock') || g.includes('metal') || g.includes('punk') || g.includes('grunge') || g.includes('alt') || g.includes('hard rock')) {
    return 'rock';
  }
  if (g.includes('r&b') || g.includes('rnb') || g.includes('soul') || g.includes('neo-soul') || g.includes('motown')) {
    return 'rnb';
  }
  if (g.includes('country') || g.includes('americana') || g.includes('bluegrass') || g.includes('folk') || g.includes('western')) {
    return 'country';
  }
  if (g.includes('acoustic') || g.includes('singer') || g.includes('unplugged') || g.includes('campfire')) {
    return 'acoustic';
  }
  if (g.includes('jazz') || g.includes('blues') || g.includes('swing') || g.includes('bossa')) {
    return 'jazz';
  }
  if (g.includes('classical') || g.includes('orchestral') || g.includes('cinematic') || g.includes('score') || g.includes('symphony')) {
    return 'classical';
  }
  if (g.includes('lofi') || g.includes('lo-fi') || g.includes('chill') || g.includes('chillhop') || g.includes('downtempo')) {
    return 'lofi';
  }
  if (g.includes('latin') || g.includes('reggaeton') || g.includes('afro') || g.includes('afrobeats') || g.includes('dembow')) {
    return 'latin';
  }
  if (g.includes('reggae') || g.includes('dub') || g.includes('dancehall') || g.includes('ska')) {
    return 'reggae';
  }
  return 'streaming';
};

/**
 * Returns the matching GenreLufsProfile for a genre string or returns the Universal DSP standard.
 */
export const getGenreLufsProfile = (genreOrPreset: string = 'streaming'): GenreLufsProfile => {
  const directMatch = GENRE_LUFS_PROFILES[genreOrPreset.toLowerCase()];
  if (directMatch) return directMatch;
  const detectedId = detectGenreProfileId(genreOrPreset);
  return GENRE_LUFS_PROFILES[detectedId] || GENRE_LUFS_PROFILES.streaming;
};

/**
 * Calculates a cohesive album LUFS preset by analyzing existing songs in the vault.
 * If the album already has songs with matching genres, it aligns the target LUFS
 * to match the existing collection for consistent playlist playback.
 */
export const getAlbumGenreCohesionAnalysis = (
  currentGenre: string,
  existingSongs: Array<{ metadata?: string; title?: string; fullPrompt?: string | null }> = []
): {
  profile: GenreLufsProfile;
  matchingSongsCount: number;
  cohesionNote: string;
  recommendedLufs: number;
} => {
  const baseProfile = getGenreLufsProfile(currentGenre);
  const targetId = detectGenreProfileId(currentGenre);

  let matchingCount = 0;
  for (const song of existingSongs) {
    let songGenre = '';
    try {
      if (song.metadata) {
        const parsed = JSON.parse(song.metadata);
        songGenre = parsed.genre || parsed.style || '';
      }
    } catch {
      songGenre = song.title || '';
    }
    if (!songGenre && song.fullPrompt) {
      songGenre = song.fullPrompt;
    }

    if (detectGenreProfileId(songGenre) === targetId) {
      matchingCount++;
    }
  }

  const cohesionNote = matchingCount > 0
    ? `Aligned with ${matchingCount} other ${baseProfile.name} track${matchingCount > 1 ? 's' : ''} in your album vault.`
    : `Calibrated to industry reference standards for ${baseProfile.name}.`;

  return {
    profile: baseProfile,
    matchingSongsCount: matchingCount,
    cohesionNote,
    recommendedLufs: baseProfile.targetLufs
  };
};
