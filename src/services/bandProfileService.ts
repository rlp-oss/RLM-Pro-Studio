import { BandProfile, SongResult } from '../../types';
import { detectTrackGenre } from '../utils/genreDetector';

export const PUBLISHING_LABEL = 'Rhythm Logic Publishing';

const STORAGE_KEY = 'rlm_band_profiles_v1';

// Seed variety band roster covering diverse musical genres, all published under Rhythm Logic Publishing
export const INITIAL_BAND_PROFILES: BandProfile[] = [
  {
    id: 'band-neon-velocity',
    name: 'Neon Velocity',
    genre: 'Cyberpunk EDM & Future Bass',
    subgenre: 'Glitch Synth & Festival Bass',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Soaring melodic female soprano with wide stereo reverb and punchy vocal chops',
    vocalGender: 'Female',
    instruments: ['Supersaw Lead Chords', 'Heavy Neuro Sub-Bass', 'Punchy Club Kick', 'Sidechained Noise Sweeps'],
    tempoRange: { min: 128, max: 150, default: 138 },
    musicalKeys: ['F Minor', 'C Minor', 'G# Minor', 'D# Minor'],
    bio: 'High-energy electronic collective pushing festival adrenaline and neon-lit synthwave drops.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Velocity Protocol',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'band-obsidian-theory',
    name: 'Obsidian Theory',
    genre: 'Industrial Prog Metal & Djent',
    subgenre: 'Polyrhythmic 8-String Math Metal',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Dynamic prog metal vocalist alternating between haunting melodic baritone and ferocious guttural scream',
    vocalGender: 'Male',
    instruments: ['Down-Tuned 8-String Djent Guitars', 'Polyrhythmic Double-Kick Drums', 'Industrial Metallic Anvils', 'Distorted Sub Synthesizer'],
    tempoRange: { min: 115, max: 155, default: 135 },
    musicalKeys: ['Drop A', 'Drop C', 'D Minor', 'B Minor'],
    bio: 'Cold mechanical precision colliding with crushing drop-tuned polyrhythmic metal.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Mechanical Genesis',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'band-velvet-echoes',
    name: 'The Velvet Echoes',
    genre: 'Indie Rock & Dream Pop',
    subgenre: 'Shoegaze & Melodic Alternative',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Breathy expressive indie female lead layered with shimmering analog plate reverb and subtle vibrato',
    vocalGender: 'Female',
    instruments: ['Reverberant Fender Jazzmaster', 'Analog Tape Delay', 'Vintage P-Bass', 'Warm Tube Driven Drum Kit'],
    tempoRange: { min: 110, max: 135, default: 122 },
    musicalKeys: ['E Major', 'A Major', 'D Major', 'F# Minor'],
    bio: 'Lush reverb-drenched guitars and evocative lyrical stories floating in dreamy sonic textures.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Echoes in the Lavender Hour',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'band-808-dynasty',
    name: '808 Dynasty',
    genre: 'Hip-Hop & Melodic Trap',
    subgenre: 'Cinematic Sub-Bass & Trap Melodies',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Rhythmic melodic rap cadence with punchy cadence, crisp double-tracking, and harmonic autotune hooks',
    vocalGender: 'Male',
    instruments: ['Tuned 808 Sub-Bass', 'Crisp Trap Snares & Rolling Hi-Hats', 'Plucked Bell Synths', 'Moody Minor Rhodes'],
    tempoRange: { min: 120, max: 145, default: 132 },
    musicalKeys: ['C Minor', 'G Minor', 'D Minor', 'F# Minor'],
    bio: 'Cutting-edge modern trap outfit blending hard-hitting 808s with anthemic melodic hooks.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Imperial Frequencies',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'band-midnight-saffron',
    name: 'Midnight Saffron',
    genre: 'R&B & Neo-Soul Grooves',
    subgenre: 'Velvet Late-Night Soul',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Silky smooth soul tenor with effortless falsetto runs, rich vibrato, and intimate warmth',
    vocalGender: 'Male',
    instruments: ['Fender Rhodes MK-I', 'Warm Fingerstyle Electric Bass', 'Clean Stratocaster Riffs', 'Finger Snaps & Muted Rimshots'],
    tempoRange: { min: 75, max: 96, default: 84 },
    musicalKeys: ['Eb Major', 'Ab Major', 'Db Major', 'Bb Minor'],
    bio: 'Sensual late-night neo-soul groove merchants specializing in organic vintage warmth.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Candlelight & Cassettes',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'band-copper-rust',
    name: 'Copper & Rust',
    genre: 'Country & Modern Americana',
    subgenre: 'Heartland Outlaw Folk Rock',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Heartfelt storytelling male baritone with authentic southern rasp and harmonized female duet choruses',
    vocalGender: 'Duet',
    instruments: ['Pedal Steel Guitar', 'Acoustic Dreadnought Guitar', 'Fiddle / Violin', 'Thumping Bass Drum'],
    tempoRange: { min: 92, max: 130, default: 112 },
    musicalKeys: ['G Major', 'D Major', 'A Major', 'E Minor'],
    bio: 'Rooted heartland storytellers weaving dusty acoustic strings and soulful harmony tales.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Dust on the Highway',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'band-tea-rain',
    name: 'Tea & Rainy Windows',
    genre: 'Lo-Fi Chillhop & Study Beats',
    subgenre: 'Downtempo Vintage Vinyl Beats',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Soft whispered vocal vocalizations and nostalgic spoken-word fragments washed in vinyl saturation',
    vocalGender: 'Instrumental',
    instruments: ['Warm Rhodes Chords', 'Vinyl Crackle Tape', 'Gentle Nylon Guitar', 'Downtempo Boom-Bap Drums'],
    tempoRange: { min: 70, max: 88, default: 78 },
    musicalKeys: ['Db Major', 'Eb Minor', 'F Minor', 'Ab Major'],
    bio: 'Cozy, atmospheric chillhop crafted for focus, study streams, and contemplative late nights.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Coffee at 3 AM',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'band-tokyo-driftwood',
    name: 'Tokyo Driftwood',
    genre: 'TikTok Phonk & Drift Energy',
    subgenre: 'Distorted Cowbell & Memphis Trap',
    label: PUBLISHING_LABEL,
    vocalStyle: 'Distorted chopped underground vocal chants and pitched Memphis rap mantras',
    vocalGender: 'Male',
    instruments: ['Distorted 808 Cowbell Lead', 'Massive Gliding Sub-Bass', 'Aggressive Trap Claps', 'Fast Rolling Hi-Hats'],
    tempoRange: { min: 135, max: 160, default: 145 },
    musicalKeys: ['F Minor', 'C Minor', 'D# Minor', 'G Minor'],
    bio: 'Fast-paced adrenaline phonk engineered for high-energy streaming and motorsport clips.',
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: 'Midnight Expressway',
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

/**
 * Load all registered band profiles from localStorage
 */
export function getStoredBandProfiles(): BandProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_BAND_PROFILES));
      return INITIAL_BAND_PROFILES;
    }
    const parsed: BandProfile[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_BAND_PROFILES));
      return INITIAL_BAND_PROFILES;
    }
    // Ensure all have publishing label
    return parsed.map(b => ({
      ...b,
      label: PUBLISHING_LABEL
    }));
  } catch (err) {
    console.warn('Error reading band profiles from storage:', err);
    return INITIAL_BAND_PROFILES;
  }
}

/**
 * Save all band profiles
 */
export function saveBandProfiles(profiles: BandProfile[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
  } catch (err) {
    console.error('Error saving band profiles to storage:', err);
  }
}

/**
 * Find an existing band profile that matches a genre and style profile
 */
export function findMatchingBandProfile(genre: string, styleHints: string = ''): BandProfile | null {
  if (!genre) return null;
  const cleanGenre = genre.toLowerCase().trim();
  const cleanHints = styleHints.toLowerCase().trim();
  const profiles = getStoredBandProfiles();

  // 1. Exact or high-confidence genre match
  for (const band of profiles) {
    const bandGenre = band.genre.toLowerCase();
    const bandSubgenre = (band.subgenre || '').toLowerCase();

    if (bandGenre === cleanGenre) return band;

    // Check if both mention primary style words (e.g. "trap", "synthwave", "metal", "lofi", "rock", "country")
    const primaryKeywords = ['metal', 'trap', 'synthwave', 'lo-fi', 'lofi', 'rock', 'pop', 'edm', 'r&b', 'soul', 'country', 'jazz', 'phonk', 'afrobeat', 'folk'];
    for (const kw of primaryKeywords) {
      if (cleanGenre.includes(kw) && (bandGenre.includes(kw) || bandSubgenre.includes(kw))) {
        return band;
      }
    }
  }

  // 2. Substring matching
  for (const band of profiles) {
    if (cleanGenre.includes(band.genre.toLowerCase()) || band.genre.toLowerCase().includes(cleanGenre)) {
      return band;
    }
    if (cleanHints && (band.bio.toLowerCase().includes(cleanHints) || band.vocalStyle.toLowerCase().includes(cleanHints))) {
      return band;
    }
  }

  return null;
}

/**
 * Generates an imaginative, authentic band name for any genre with rich variety
 */
export function generateCreativeBandName(genre: string, customInstructions: string = ''): string {
  const g = genre.toLowerCase() + ' ' + customInstructions.toLowerCase();

  const prefixes: Record<string, string[]> = {
    metal: ['Obsidian', 'Iron', 'Crimson', 'Abyssal', 'Aether', 'Vortex', 'Savage', 'Null', 'Dusk', 'Bleak'],
    rock: ['The Silver', 'Velvet', 'Midnight', 'Electric', 'Copper', 'Glass', 'Wild', 'Sunken', 'Static', 'Neon'],
    trap: ['808', 'Cartel', 'Phantom', 'Southside', 'Crown', 'Golden', 'Apex', 'Shadow', 'Savage', 'Diamond'],
    pop: ['Nova', 'Starling', 'Solar', 'Honey', 'Luna', 'Vibrant', 'Prism', 'Crystal', 'Sweet', 'Echo'],
    synth: ['Neon', 'Cyber', 'Vector', 'Analog', 'Retro', 'Grid', 'Laser', 'Pulse', 'Hyper', 'Glitch'],
    lofi: ['Warm', 'Rainy', 'Paper', 'Lazy', 'Window', 'Muted', 'Gentle', 'Quiet', 'Drift', 'Dusty'],
    soul: ['Velvet', 'Midnight', 'Saffron', 'Amber', 'Silk', 'Honey', 'Deep', 'Golden', 'Lush', 'Soul'],
    country: ['Copper', 'Canyon', 'Whiskey', 'Pine', 'Rust', 'Timber', 'Prairie', 'Heartland', 'River', 'Silver'],
    jazz: ['Blue', 'Smoke', 'Velvet', 'Monk', 'Nocturne', 'Brass', 'Sax', 'Midnight', 'Harlem', 'Cool'],
    phonk: ['Tokyo', 'Ghost', 'Drift', 'Night', 'Grave', 'Reaper', 'Shadow', 'Smoked', 'Speed', 'Devil']
  };

  const suffixes: Record<string, string[]> = {
    metal: ['Theory', 'Covenant', 'Monolith', 'Reign', 'Colossus', 'Requiem', 'Dominion', 'Eclipse', 'Rift', 'Forge'],
    rock: ['Echoes', 'Revival', 'Collective', 'Parade', 'Avenue', 'Sound', 'Mirage', 'Society', 'Lions', 'Horizons'],
    trap: ['Dynasty', 'Empire', 'Mob', 'Syndicate', 'Royalty', 'Knights', 'Cartel', 'Collective', 'Boys', 'Legacy'],
    pop: ['Waves', 'Hearts', 'Glow', 'Harmonies', 'Sparks', 'Daydream', 'Colors', 'Chimes', 'Aura', 'Bloom'],
    synth: ['Velocity', 'Mirage', 'Runners', 'Drive', 'Arcade', 'Protocol', 'Overdrive', 'Circuit', 'Waves', 'Matrix'],
    lofi: ['Tape', 'Skies', 'Coffee', 'Clouds', 'Pages', 'Blanket', 'Moments', 'Dreams', 'Naps', 'Vinyl'],
    soul: ['Groove', 'Reverie', 'Vibes', 'Expressions', 'Avenue', 'Orchestra', 'Sessions', 'Hours', 'Warmth', 'Touch'],
    country: ['Rust', 'Ridge', 'Creek', 'Hills', 'Spurs', 'Dust', 'Roads', 'Strings', 'Station', 'Outlaws'],
    jazz: ['Lounge', 'Trio', 'Quartet', 'Cadence', 'Standard', 'Rhythm', 'Sessions', 'Stomp', 'Express', 'Moods'],
    phonk: ['Driftwood', 'Memphis', 'Cowbells', 'Demons', 'Streets', 'Riders', 'Boost', 'Chamber', 'District', 'Runners']
  };

  let genreKey = 'rock';
  if (g.includes('metal') || g.includes('djent') || g.includes('hardcore')) genreKey = 'metal';
  else if (g.includes('trap') || g.includes('hip-hop') || g.includes('rap')) genreKey = 'trap';
  else if (g.includes('pop') || g.includes('dance')) genreKey = 'pop';
  else if (g.includes('synth') || g.includes('cyber') || g.includes('80s') || g.includes('edm')) genreKey = 'synth';
  else if (g.includes('lofi') || g.includes('lo-fi') || g.includes('chill')) genreKey = 'lofi';
  else if (g.includes('soul') || g.includes('r&b') || g.includes('gospel')) genreKey = 'soul';
  else if (g.includes('country') || g.includes('americana') || g.includes('folk')) genreKey = 'country';
  else if (g.includes('jazz') || g.includes('bossa')) genreKey = 'jazz';
  else if (g.includes('phonk') || g.includes('drift')) genreKey = 'phonk';

  const prefList = prefixes[genreKey] || prefixes.rock;
  const suffList = suffixes[genreKey] || suffixes.rock;

  const randP = prefList[Math.floor(Math.random() * prefList.length)];
  const randS = suffList[Math.floor(Math.random() * suffList.length)];

  return `${randP} ${randS}`;
}

/**
 * Creates or retrieves a BandProfile for a song based on its genre, prompt, and custom instructions.
 * If a matching band profile already exists, it returns it and preserves its singer style & instruments.
 * If not, it creates a new unique band profile under Rhythm Logic Publishing and saves it.
 */
export function getOrCreateBandProfileForSong(params: {
  genre?: string;
  prompt?: string;
  customInstructions?: string;
  vocalStyle?: string;
  vocalGender?: 'Female' | 'Male' | 'Duet' | 'Group' | 'Instrumental';
  instruments?: string[];
  suggestedBandName?: string;
}): { band: BandProfile; isNewBand: boolean } {
  const genre = (params.genre || (params.prompt ? detectTrackGenre({ fullPrompt: params.prompt }).detectedGenre : 'Modern Alternative')).trim();
  const existing = findMatchingBandProfile(genre, params.prompt || '');

  if (existing) {
    return { band: existing, isNewBand: false };
  }

  // Create brand new band profile with high variety
  const bandName = params.suggestedBandName?.trim() || generateCreativeBandName(genre, params.customInstructions || params.prompt || '');
  const bandId = 'band-' + bandName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 30) + '-' + Math.random().toString(36).substring(7);

  const newBand: BandProfile = {
    id: bandId,
    name: bandName,
    genre: genre,
    subgenre: params.customInstructions || genre,
    label: PUBLISHING_LABEL,
    vocalStyle: params.vocalStyle || `Signature ${genre} lead vocal with distinctive emotional timbre and polished stereo acoustics`,
    vocalGender: params.vocalGender || 'Female',
    instruments: params.instruments && params.instruments.length > 0 
      ? params.instruments 
      : ['Signature Studio Guitars & Keys', 'Dynamic Rhythm Section', 'Custom Bassline', 'Master Synth & FX'],
    tempoRange: { min: 100, max: 140, default: 120 },
    musicalKeys: ['C Major', 'G Major', 'A Minor', 'D Minor', 'E Minor'],
    bio: `Formed under ${PUBLISHING_LABEL} specializing in authentic ${genre} releases with signature vocal and instrumental coherence.`,
    songIds: [],
    albumCount: 1,
    currentAlbumTitle: `${bandName} - Debut (Vol. 1)`,
    tracksInCurrentAlbum: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const allBands = getStoredBandProfiles();
  allBands.push(newBand);
  saveBandProfiles(allBands);

  return { band: newBand, isNewBand: true };
}

/**
 * Links a newly generated song to a band profile, updating album track count (up to 10)
 */
export function linkSongToBandProfile(bandId: string, songId: string): BandProfile | null {
  const allBands = getStoredBandProfiles();
  const idx = allBands.findIndex(b => b.id === bandId);
  if (idx === -1) return null;

  const band = allBands[idx];
  if (!band.songIds.includes(songId)) {
    band.songIds.push(songId);
    band.tracksInCurrentAlbum = (band.tracksInCurrentAlbum || 0) + 1;

    // Check 10-track album milestone
    if (band.tracksInCurrentAlbum >= 10) {
      band.albumCount = (band.albumCount || 1) + 1;
      band.currentAlbumTitle = `${band.name} - Album ${band.albumCount}`;
      band.tracksInCurrentAlbum = 0; // Ready for next 10-track album!
    }

    band.updatedAt = new Date().toISOString();
    allBands[idx] = band;
    saveBandProfiles(allBands);
  }

  return band;
}

/**
 * Save or update a single band profile in storage
 */
export function saveOrUpdateBandProfile(profile: BandProfile): BandProfile[] {
  const allBands = getStoredBandProfiles();
  const existingIdx = allBands.findIndex(b => b.id === profile.id);
  const updatedProfile: BandProfile = {
    ...profile,
    label: PUBLISHING_LABEL,
    updatedAt: new Date().toISOString()
  };

  if (existingIdx >= 0) {
    allBands[existingIdx] = updatedProfile;
  } else {
    allBands.unshift(updatedProfile);
  }

  saveBandProfiles(allBands);
  return allBands;
}

/**
 * Delete a band profile from storage
 */
export function deleteBandProfile(bandId: string): BandProfile[] {
  const allBands = getStoredBandProfiles();
  const filtered = allBands.filter(b => b.id !== bandId);
  saveBandProfiles(filtered);
  return filtered;
}

/**
 * Assign one or multiple tracks to a band profile
 */
export function assignTracksToBand(
  bandId: string, 
  trackIds: string[], 
  allSongs: SongResult[]
): { updatedBand: BandProfile | null; updatedSongs: SongResult[]; bandProfiles: BandProfile[] } {
  const allBands = getStoredBandProfiles();
  const bandIdx = allBands.findIndex(b => b.id === bandId);
  if (bandIdx === -1) return { updatedBand: null, updatedSongs: allSongs, bandProfiles: allBands };

  const band = allBands[bandIdx];
  const currentSongIds = new Set(band.songIds || []);
  trackIds.forEach(id => currentSongIds.add(id));

  band.songIds = Array.from(currentSongIds);
  band.tracksInCurrentAlbum = band.songIds.length % 10;
  band.albumCount = Math.max(1, Math.floor(band.songIds.length / 10) + 1);
  band.updatedAt = new Date().toISOString();
  allBands[bandIdx] = band;
  saveBandProfiles(allBands);

  const updatedSongs = allSongs.map(song => {
    if (trackIds.includes(song.id)) {
      return {
        ...song,
        bandId: band.id,
        bandName: band.name,
        artist: song.artist || band.name,
        label: PUBLISHING_LABEL,
        bandProfile: band
      };
    }
    return song;
  });

  return { updatedBand: band, updatedSongs, bandProfiles: allBands };
}

/**
 * Unassign one or multiple tracks from a band profile
 */
export function unassignTracksFromBand(
  bandId: string, 
  trackIds: string[], 
  allSongs: SongResult[]
): { updatedBand: BandProfile | null; updatedSongs: SongResult[]; bandProfiles: BandProfile[] } {
  const allBands = getStoredBandProfiles();
  const bandIdx = allBands.findIndex(b => b.id === bandId);
  if (bandIdx === -1) return { updatedBand: null, updatedSongs: allSongs, bandProfiles: allBands };

  const band = allBands[bandIdx];
  const removeSet = new Set(trackIds);
  band.songIds = (band.songIds || []).filter(id => !removeSet.has(id));
  band.tracksInCurrentAlbum = band.songIds.length % 10;
  band.albumCount = Math.max(1, Math.floor(band.songIds.length / 10) + 1);
  band.updatedAt = new Date().toISOString();
  allBands[bandIdx] = band;
  saveBandProfiles(allBands);

  const updatedSongs = allSongs.map(song => {
    if (trackIds.includes(song.id) && (song.bandId === bandId || song.bandName === band.name)) {
      return {
        ...song,
        bandId: undefined,
        bandName: undefined,
        bandProfile: undefined
      };
    }
    return song;
  });

  return { updatedBand: band, updatedSongs, bandProfiles: allBands };
}

/**
 * Populates ID tags and metadata for a song from a band profile
 */
export function populateSongIdTagsWithBand(song: Partial<SongResult>, band: BandProfile): Partial<SongResult> {
  const trackNum = (band.tracksInCurrentAlbum || 0) + 1;
  const albumName = band.currentAlbumTitle || `${band.name} - Vol. ${band.albumCount || 1}`;
  const cleanId = (song.id || Math.random().toString(36).substring(7)).toUpperCase().slice(0, 5);
  const isrc = song.isrc || `US-RLP-26-${cleanId.padStart(5, '0')}`;

  return {
    ...song,
    artist: band.name,
    bandName: band.name,
    bandId: band.id,
    label: PUBLISHING_LABEL,
    genre: band.genre,
    album: albumName,
    composer: `${band.name} / ${PUBLISHING_LABEL}`,
    releaseYear: '2026',
    isrc: isrc,
    trackNumber: song.trackNumber || trackNum,
    bandProfile: band,
    notes: `Label: ${PUBLISHING_LABEL} | Band: ${band.name} | Style: ${band.genre} | Track ${trackNum}/10 for "${albumName}".`
  };
}

/**
 * Curated Song Moods for Band Profiles and Batch Builders
 */
export interface SongMoodPreset {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
  promptDirective: string;
}

export const SONG_MOOD_PRESETS: SongMoodPreset[] = [
  {
    id: 'uplifting_euphoric',
    name: 'Uplifting & Euphoric',
    emoji: '☀️',
    category: 'High Energy & Joy',
    description: 'Radiant melodies, soaring hooks, driving positivity, and feel-good festival vibrations.',
    promptDirective: 'Mood: Uplifting and euphoric with radiant hook melodies, soaring major-key harmonies, vibrant dynamics, and high-energy feel-good broadcast presence.'
  },
  {
    id: 'heartbroken_melancholic',
    name: 'Heartbroken & Melancholic',
    emoji: '💔',
    category: 'Sorrow & Vulnerability',
    description: 'Raw vulnerability, bittersweet minor keys, weeping leads, and emotional intimacy.',
    promptDirective: 'Mood: Heartbroken and melancholic with poignant minor chords, vulnerable acoustic nuances, emotional vocal tears, and deep bittersweet atmosphere.'
  },
  {
    id: 'adrenaline_aggressive',
    name: 'High-Adrenaline & Aggressive',
    emoji: '🔥',
    category: 'Power & Grit',
    description: 'Heavy driving kicks, distorted crunch, relentless momentum, and fierce stadium power.',
    promptDirective: 'Mood: High-adrenaline and aggressive with punchy heavy percussion, relentless forward drive, high-gain intensity, and commanding raw presence.'
  },
  {
    id: 'dark_gritty',
    name: 'Dark, Atmospheric & Gritty',
    emoji: '🌑',
    category: 'Shadows & Suspense',
    description: 'Deep sliding sub-bass, nocturnal tension, moody dissonance, and cinematic grit.',
    promptDirective: 'Mood: Dark, atmospheric, and gritty with cavernous reverb tails, ominous minor tonalities, deep sub-bass resonance, and tense nocturnal cinematic texture.'
  },
  {
    id: 'chill_hypnotic',
    name: 'Chill & Hypnotic',
    emoji: '☕',
    category: 'Relaxation & Focus',
    description: 'Laid-back swung pocket, warm Rhodes tremolo, tape warble, and smooth soothing flow.',
    promptDirective: 'Mood: Chill and hypnotic with laid-back swing pocket, soothing warm tones, lush vintage tremolo, and effortless relaxing flow.'
  },
  {
    id: 'romantic_sensual',
    name: 'Romantic & Sensual',
    emoji: '❤️',
    category: 'Love & Intimacy',
    description: 'Velvet late-night warmth, intimate breathing nuances, tender guitar plucks, and devotion.',
    promptDirective: 'Mood: Romantic and sensual with intimate vocal dynamics, warm stereo panning, tender melodic phrasing, and late-night seductive warmth.'
  },
  {
    id: 'nostalgic_reflective',
    name: 'Nostalgic & Reflective',
    emoji: '📸',
    category: 'Memories & Stories',
    description: 'Golden-hour acoustic strums, bittersweet memory storytelling, and vintage tape warmth.',
    promptDirective: 'Mood: Nostalgic and reflective with golden-hour organic textures, heartfelt melodic storytelling, warm analog saturation, and evocative emotional resonance.'
  },
  {
    id: 'triumphant_anthemic',
    name: 'Triumphant & Anthemic',
    emoji: '🏆',
    category: 'Victory & Hope',
    description: 'Stadium singalong hooks, booming brass flourishes, thunderous drums, and victorious crescendos.',
    promptDirective: 'Mood: Triumphant and anthemic with stadium singalong hook lines, booming percussive crescendos, heroic melodic arcs, and victorious energy.'
  }
];

/**
 * Curated Lyric Flows for Vocal Dynamic Variation
 */
export interface LyricFlowPreset {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
  promptDirective: string;
}

export const LYRIC_FLOW_PRESETS: LyricFlowPreset[] = [
  {
    id: 'melodic_rhyme_hooks',
    name: 'Dynamic Melodic Rhyme & Hooks',
    emoji: '🔤',
    category: 'Radio Pop & Singles',
    description: 'Catchy AABB / ABAB rhyming schemes with memorable chorus repetition and radio polish.',
    promptDirective: 'Vocal Flow: Dynamic melodic rhyming cadence with sticky chorus hooks, balanced syllabic meter, crisp consonant clarity, and infectious melodic repetition.'
  },
  {
    id: 'cinematic_storytelling',
    name: 'Cinematic Storytelling & Verses',
    emoji: '📖',
    category: 'Narrative & Ballads',
    description: 'Vivid episodic story verses, detailed character dialogue, and dramatic narrative build-ups.',
    promptDirective: 'Vocal Flow: Cinematic narrative storytelling flow with vivid lyric imagery, conversational emotional cadence, and dramatic tension builds across verses into soaring choruses.'
  },
  {
    id: 'rhythmic_triplets',
    name: 'Rhythmic Fast-Paced Triplets',
    emoji: '⚡',
    category: 'Trap & Upbeat Flow',
    description: 'Fast syncopated syllable delivery, rapid triplet meters, punchy rhythmic pockets, and ad-libs.',
    promptDirective: 'Vocal Flow: Rapid rhythmic syncopated cadence with tight triplet phrasing, crisp percussive consonants, dynamic pocket bounce, and expressive ad-lib layering.'
  },
  {
    id: 'soulful_call_response',
    name: 'Soulful Call & Response',
    emoji: '🎙️',
    category: 'Gospel, R&B & Duets',
    description: 'Lead vocal statements passionately answered by backing harmony stacks or instruments.',
    promptDirective: 'Vocal Flow: Soulful call-and-response vocal arrangement where lead vocal phrases are echoed by rich multi-part backing harmonies and expressive instrumental fills.'
  },
  {
    id: 'whisper_to_belting',
    name: 'Intimate Whisper to Belting Climax',
    emoji: '🌊',
    category: 'Dynamic Range',
    description: 'Extreme dynamic contrast from quiet, breathy verses to powerhouse full-chest chorus belts.',
    promptDirective: 'Vocal Flow: Extreme dynamic contour starting as an intimate, breathy whisper in the verses that explodes into an impassioned full-chest belted chorus climax.'
  },
  {
    id: 'anthemic_gang_chants',
    name: 'Anthemic Gang & Stadium Chants',
    emoji: '🏟️',
    category: 'Rock & Festival',
    description: 'Full-room gang shouts, unison crowd singalongs, repetitive punchy chorus mantras.',
    promptDirective: 'Vocal Flow: High-energy anthemic crowd gang vocals and chanted singalong mantras designed for stadium arenas and festival crowd unison.'
  }
];

/**
 * 4 Sets of 3-Song Cues Architecture for 10-Track Band Albums
 * Set 1: Tracks 1-3 (Opening Arc & Singles)
 * Set 2: Tracks 4-6 (Narrative Midsection & Deep Grooves)
 * Set 3: Tracks 7-9 (Emotional Climax & Deep Cuts)
 * Set 4: Track 10 (Grand Album Finale / Encore)
 */
export interface AlbumCueSetDefinition {
  setIndex: number; // 1, 2, 3, 4
  setName: string;
  setSubtitle: string;
  trackRange: string;
  trackNumbers: number[];
  batchSize: number; // 3 songs (or 1 for Set 4)
  curatedRoles: {
    trackNumber: number;
    role: string;
    energy: string;
    tempoMod: number;
    recommendedMoodId: string;
    recommendedFlowId: string;
  }[];
  arcDescription: string;
}

export const ALBUM_CUE_SETS: AlbumCueSetDefinition[] = [
  {
    setIndex: 1,
    setName: 'Cue Set 1: Opening Arc & Radio Singles',
    setSubtitle: 'Establish sonic identity, main singer tone, and catchy hook rotation',
    trackRange: 'Tracks 1–3',
    trackNumbers: [1, 2, 3],
    batchSize: 3,
    arcDescription: 'Captures listener attention immediately with a high-energy album opener, driving lead single, and rhythmic transition.',
    curatedRoles: [
      {
        trackNumber: 1,
        role: 'High-Energy Album Opener & Station Intro',
        energy: 'Peak Energy',
        tempoMod: 1.05,
        recommendedMoodId: 'uplifting_euphoric',
        recommendedFlowId: 'melodic_rhyme_hooks'
      },
      {
        trackNumber: 2,
        role: 'Lead Radio Single & Anthemic Hook',
        energy: 'Radio Polish',
        tempoMod: 1.0,
        recommendedMoodId: 'triumphant_anthemic',
        recommendedFlowId: 'melodic_rhyme_hooks'
      },
      {
        trackNumber: 3,
        role: 'Fast-Paced Rhythmic Banger',
        energy: 'Driving Momentum',
        tempoMod: 1.08,
        recommendedMoodId: 'adrenaline_aggressive',
        recommendedFlowId: 'rhythmic_triplets'
      }
    ]
  },
  {
    setIndex: 2,
    setName: 'Cue Set 2: Middle Narrative & Deep Grooves',
    setSubtitle: 'Deepen thematic storyline, signature instruments, and varied tempo pockets',
    trackRange: 'Tracks 4–6',
    trackNumbers: [4, 5, 6],
    batchSize: 3,
    arcDescription: 'Explores the heart of the album concept with late-night intimate vibes, organic acoustics, and rich vocal harmonies.',
    curatedRoles: [
      {
        trackNumber: 4,
        role: 'Late-Night Intimate Vibe & Story Verse',
        energy: 'Moody & Deep',
        tempoMod: 0.90,
        recommendedMoodId: 'dark_gritty',
        recommendedFlowId: 'cinematic_storytelling'
      },
      {
        trackNumber: 5,
        role: 'Organic Acoustic / Hybrid Signature Cut',
        energy: 'Warm & Natural',
        tempoMod: 0.95,
        recommendedMoodId: 'nostalgic_reflective',
        recommendedFlowId: 'cinematic_storytelling'
      },
      {
        trackNumber: 6,
        role: 'Vocal Harmony & Duet Showcase',
        energy: 'Harmonic & Lush',
        tempoMod: 1.0,
        recommendedMoodId: 'romantic_sensual',
        recommendedFlowId: 'soulful_call_response'
      }
    ]
  },
  {
    setIndex: 3,
    setName: 'Cue Set 3: Emotional Climax & Deep Cuts',
    setSubtitle: 'Deliver highest dynamic peaks, power ballads, and passionate vocal showcases',
    trackRange: 'Tracks 7–9',
    trackNumbers: [7, 8, 9],
    batchSize: 3,
    arcDescription: 'The dramatic turning point featuring viral bass drops, passionate emotional deep cuts, and soaring stadium peaks.',
    curatedRoles: [
      {
        trackNumber: 7,
        role: 'Viral Bass Drop & Rhythmic Peak',
        energy: 'Punchy & Viral',
        tempoMod: 1.06,
        recommendedMoodId: 'adrenaline_aggressive',
        recommendedFlowId: 'rhythmic_triplets'
      },
      {
        trackNumber: 8,
        role: 'Soulful & Passionate Power Ballad',
        energy: 'Emotive Climax',
        tempoMod: 0.92,
        recommendedMoodId: 'heartbroken_melancholic',
        recommendedFlowId: 'whisper_to_belting'
      },
      {
        trackNumber: 9,
        role: 'Anthemic Stadium Peak Track',
        energy: 'Soaring & Epic',
        tempoMod: 1.04,
        recommendedMoodId: 'triumphant_anthemic',
        recommendedFlowId: 'anthemic_gang_chants'
      }
    ]
  },
  {
    setIndex: 4,
    setName: 'Cue Set 4: Album Finale & Grand Outro',
    setSubtitle: 'Cinematic resolution and timeless outro for the 10-track commercial master',
    trackRange: 'Track 10',
    trackNumbers: [10],
    batchSize: 1,
    arcDescription: 'Brings the entire 10-track journey to an unforgettable resolution with extended instrumental fades and emotional closure.',
    curatedRoles: [
      {
        trackNumber: 10,
        role: 'Cinematic Grand Finale & Extended Outro',
        energy: 'Atmospheric Resolution',
        tempoMod: 0.88,
        recommendedMoodId: 'nostalgic_reflective',
        recommendedFlowId: 'cinematic_storytelling'
      }
    ]
  }
];

/**
 * Calculates current cue set status for a band based on recorded songs
 */
export function getBandAlbumCueStatus(band: BandProfile, songs: SongResult[]) {
  const bandSongs = songs.filter(s => 
    s.bandId === band.id || 
    s.bandName?.toLowerCase() === band.name.toLowerCase() ||
    s.artist?.toLowerCase() === band.name.toLowerCase()
  );
  
  const tracksInCurrentAlbum = bandSongs.length % 10;
  const currentSetIndex = tracksInCurrentAlbum < 3 ? 1 : tracksInCurrentAlbum < 6 ? 2 : tracksInCurrentAlbum < 9 ? 3 : 4;
  const currentSet = ALBUM_CUE_SETS.find(s => s.setIndex === currentSetIndex) || ALBUM_CUE_SETS[0];

  return {
    totalRecordedSongs: bandSongs.length,
    tracksInCurrentAlbum,
    completedAlbums: Math.floor(bandSongs.length / 10),
    currentSetIndex,
    currentSet,
    tracksRemainingInSet: currentSet.trackNumbers.filter(tn => tn > tracksInCurrentAlbum).length,
    tracksRemainingInAlbum: 10 - tracksInCurrentAlbum
  };
}

