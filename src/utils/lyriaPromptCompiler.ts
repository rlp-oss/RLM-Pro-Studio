/**
 * Google Lyria AI Prompt & Instruction Compiler
 * 
 * Compiles user prompt parameters, genre, key signature, tempo (BPM), 
 * vocal styling, instrumentation, and lyric arrangements into 
 * structured, high-fidelity prompt directives for Lyria models:
 * - lyria-3-pro-preview (Full-Length Pro Studio Master)
 * - lyria-3-clip-preview (30-Second Clip Studio Engine)
 */

export interface LyriaSongInstructionConfig {
  prompt: string;
  title?: string;
  genre?: string;
  subgenre?: string;
  bpm?: number;
  musicalKey?: string;
  vocalStyle?: string;
  vocalGender?: 'Male' | 'Female' | 'Duet' | 'Choir' | 'Instrumental' | 'Auto';
  instruments?: string[];
  mood?: string;
  customLyrics?: string;
  lyrics?: string;
  lyricsOption?: string;
  arrangement?: 'Full Band' | 'Acoustic' | 'Stripped' | 'Orchestral' | 'Electronic' | 'Live Concert';
  energy?: 'High' | 'Medium' | 'Low' | 'Dynamic';
}

export function compileLyriaInstructions(config: LyriaSongInstructionConfig): string {
  const {
    prompt = '',
    title,
    genre = 'Rock',
    subgenre,
    bpm = 120,
    musicalKey = 'C Major',
    vocalStyle,
    vocalGender = 'Auto',
    instruments = [],
    mood,
    customLyrics,
    lyrics,
    arrangement = 'Full Band',
    energy = 'Dynamic'
  } = config;

  const sections: string[] = [];

  // 1. Core Musical Identity
  const fullGenre = subgenre ? `${genre} / ${subgenre}` : genre;
  sections.push(`[GENRE & STYLE]: ${fullGenre}`);
  sections.push(`[TEMPO]: ${bpm} BPM`);
  sections.push(`[MUSICAL KEY]: ${musicalKey}`);
  if (mood) {
    sections.push(`[MOOD & ATMOSPHERE]: ${mood}`);
  }
  sections.push(`[ENERGY PROFILE]: ${energy} energy with professional studio dynamic range`);

  // 2. Instrumentation & Sonic Palette
  let instrumentList = instruments.length > 0 
    ? instruments.join(', ')
    : getStandardInstrumentsForGenre(genre);
  sections.push(`[INSTRUMENTATION]: ${instrumentList} (${arrangement} arrangement)`);
  sections.push(`[PRODUCTION QUALITY]: Studio master fidelity, pristine stereo separation, clear punchy low-end bass, balanced mids, crisp highs, broadcast radio ready.`);

  // 3. Vocal Performance Directives
  if (vocalGender === 'Instrumental' || config.lyricsOption === 'Instrumental' || prompt.toLowerCase().includes('instrumental only')) {
    sections.push(`[VOCAL INSTRUCTION]: Strictly Instrumental. No singing, no vocalizing, no speech.`);
  } else {
    const vocalDesc = vocalStyle 
      ? vocalStyle 
      : getDefaultVocalForGenre(genre, vocalGender);
    sections.push(`[VOCAL PERFORMANCE]: ${vocalDesc}`);
  }

  // 4. Musical Directions & Concept
  if (prompt && prompt.trim()) {
    sections.push(`[CONCEPT & MUSICAL DIRECTION]:\n${prompt.trim()}`);
  }

  // 5. Song Structure and Lyrics
  const rawLyrics = (customLyrics || lyrics || '').trim();
  if (rawLyrics && vocalGender !== 'Instrumental') {
    sections.push(`[LYRICS & SONG STRUCTURE]:\n${formatLyricsWithMarkers(rawLyrics)}`);
  } else if (vocalGender !== 'Instrumental') {
    sections.push(`[SONG STRUCTURE]:\n[Intro] (0:00 - 0:15) Instrumental hook establishing rhythm and theme\n[Verse 1] (0:15 - 0:45) Melodic storytelling building momentum\n[Chorus] (0:45 - 1:15) Anthemic hook with powerful vocal dynamic\n[Verse 2] (1:15 - 1:45) Deepened arrangement with lead fills\n[Bridge] (1:45 - 2:10) Harmonic shift and soaring emotional peak\n[Chorus] (2:10 - 2:40) Full power chorus with background harmonies\n[Outro] (2:40 - 3:00) Musical resolution with memorable closing riff`);
  }

  return sections.join('\n\n');
}

function getStandardInstrumentsForGenre(genre: string): string {
  const g = genre.toLowerCase();
  
  // Thrash Metal / Speed Metal / Bay Area & East Coast Thrash
  if (g.includes('thrash') || g.includes('anthrax') || g.includes('slayer') || g.includes('testament') || g.includes('megadeth') || g.includes('exodus') || g.includes('kreator')) {
    return 'Lightning-fast 16th-note palm-muted downpicked rhythm guitars, crunchy overdriven Marshall/Mesa Boogie tube amp bite, aggressive galloping E-string chug, blisteringly fast pentatonic and modal dual-lead guitar shred solos with whammy divebombs, punchy overdriven picked bass guitar, rapid double-bass drum blasts, and aggressive skank beat snare (Anthrax / Slayer / Testament / Megadeth style)';
  }
  
  // Death Metal / Grindcore
  if (g.includes('death metal') || g.includes('grindcore') || g.includes('morbid angel') || g.includes('cannibal')) {
    return 'Downtuned heavily distorted guitars, brutal tremolo-picked riffs, lightning chromatic blast beats, relentless double-kick drums, and crushing sub-bass';
  }

  // Black Metal
  if (g.includes('black metal') || g.includes('mayhem') || g.includes('darkthrone')) {
    return 'Fast atmospheric tremolo-picked minor chord riffs, freezing raw guitar distortion, rapid blast beats, dark ambient synth textures, and cavernous reverberation';
  }

  // Classic Heavy Metal / NWOBHM / Power Metal
  if (g.includes('heavy metal') || g.includes('nwobhm') || g.includes('power metal') || g.includes('judas priest') || g.includes('iron maiden')) {
    return 'Harmonized dual lead guitar melodies, crisp galloping rhythm riffs, driving rock basslines, operatic guitar solos, and punchy acoustic arena drum kit';
  }

  // Doom / Sludge / Stoner Metal
  if (g.includes('doom') || g.includes('sludge') || g.includes('stoner') || g.includes('sabbath')) {
    return 'Massive fuzz-drenched downtuned Gibson SG guitars, slow plodding heavy riffs, thunderous bass, and cavernous slow-tempo drums with heavy cymbal washes';
  }

  // Hardcore Punk / Crossover Thrash
  if (g.includes('hardcore') || g.includes('crossover') || g.includes('suicidal tendencies') || g.includes('punk')) {
    return 'Fast aggressive power-chord progressions, raw cutting guitar distortion, driving energetic bass, fast 2-step beats, and explosive mosh breakdowns';
  }

  if (g.includes('country') || g.includes('americana') || g.includes('folk')) {
    return 'Acoustic guitar fingerpicking, overdriven Telecaster electric guitar fills, upright bass, organic punchy drum kit, pedal steel guitar, and warm Hammond organ';
  }
  if (g.includes('rock') || g.includes('metal')) {
    return 'Distorted electric guitars, punchy double-bass drum kit, heavy bass guitar line, soaring guitar solos, and rhythm crunch';
  }
  if (g.includes('pop') || g.includes('dance')) {
    return 'Punchy modern kick drum, crisp clap/snare, analog synth bass, shimmering vocal chops, sidechained pads, and melodic synth lead';
  }
  if (g.includes('hip hop') || g.includes('trap') || g.includes('rap')) {
    return 'Deep 808 sub-bass, tight hi-hat rolls, hard-hitting snare, atmospheric filtered sample chops, and piano accents';
  }
  if (g.includes('r&b') || g.includes('soul') || g.includes('neo-soul')) {
    return 'Lush Rhodes electric piano, smooth fingerstyle bass, groove drum kit, silky guitar chords, and brass swells';
  }
  if (g.includes('electronic') || g.includes('synthwave') || g.includes('edm')) {
    return 'Vintage analog synthesizers, pumping sidechain bass, arpeggiated synth leads, four-on-the-floor kick, and reverb-drenched gated snares';
  }
  if (g.includes('classical') || g.includes('orchestral') || g.includes('cinematic')) {
    return 'Full string section (violins, violas, cellos, double bass), French horns, cinematic percussion, timpani, harp, and grand piano';
  }
  if (g.includes('jazz') || g.includes('blues')) {
    return 'Warm hollowbody archtop electric guitar, upright acoustic bass, brushed snare and ride cymbal, saxophone, and grand piano';
  }
  return 'Acoustic and electric guitars, bass guitar, acoustic drum kit, keyboard/piano, and atmospheric textures';
}

function getDefaultVocalForGenre(genre: string, gender: string): string {
  const g = genre.toLowerCase();
  const genderPrefix = gender === 'Female' ? 'Expressive female lead vocal' : gender === 'Male' ? 'Soulful male lead vocal' : gender === 'Duet' ? 'Harmonious male/female duet vocals' : 'Professional lead vocal';
  
  if (g.includes('thrash') || g.includes('anthrax') || g.includes('slayer') || g.includes('testament') || g.includes('megadeth')) {
    return `Aggressive, snarling thrash metal vocal delivery with rasp, ferocious high screams, attitude, and thunderous gang-vocal shout-alongs on the chorus (Anthrax Joey Belladonna / Testament Chuck Billy / Slayer Tom Araya style). Strictly NO polished modern metalcore autotune or soft radio pop hooks.`;
  }
  if (g.includes('death metal') || g.includes('grindcore')) {
    return `Deep guttural death metal growls, ferocious low-end vocal rasps, and aggressive intensity without melodic pop polish.`;
  }
  if (g.includes('black metal')) {
    return `High-pitched demonic shrieks, raspy black metal screeches, and cavernous reverberant vocal delivery.`;
  }
  if (g.includes('heavy metal') || g.includes('power metal')) {
    return `Soaring operatic heavy metal vocals with wide vibrato, powerful high notes, gritty melodic belts, and anthemic harmonies (Bruce Dickinson / Rob Halford style).`;
  }
  if (g.includes('country') || g.includes('americana')) {
    return `${genderPrefix} with heartfelt acoustic twang, emotive raspy grit, dynamic phrasing, and rich harmony stacks on chorus.`;
  }
  if (g.includes('rock') || g.includes('metal')) {
    return `${genderPrefix} with powerful chest-voice projection, grit, soaring melodic range, and passionate delivery.`;
  }
  if (g.includes('pop')) {
    return `${genderPrefix} with crisp vocal clarity, modern radio pitch precision, airy falsetto accents, and infectious hook delivery.`;
  }
  if (g.includes('r&b') || g.includes('soul')) {
    return `${genderPrefix} with rich melismatic vocal runs, velvet timbre, emotional intimacy, and warm multi-layer harmonies.`;
  }
  return `${genderPrefix} with clear pronunciation, authentic emotion, rhythmic pocket alignment, and polished studio presence.`;
}

function formatLyricsWithMarkers(rawLyrics: string): string {
  // If lyrics already have structure tags like [Verse] or [Chorus], return as is
  if (/\[(verse|chorus|bridge|intro|outro|hook)/i.test(rawLyrics)) {
    return rawLyrics;
  }
  // Otherwise wrap into simple verse-chorus layout
  const lines = rawLyrics.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length <= 4) {
    return `[Verse]\n${lines.join('\n')}`;
  }
  const mid = Math.ceil(lines.length / 2);
  const v1 = lines.slice(0, mid).join('\n');
  const ch = lines.slice(mid).join('\n');
  return `[Verse]\n${v1}\n\n[Chorus]\n${ch}`;
}
