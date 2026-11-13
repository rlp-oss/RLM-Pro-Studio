import { ChordsAndSheetMusicData, ChordLegendItem, InstrumentSheetMusic, SongResult } from '../../types';
import { GoogleGenAI } from '@google/genai';
import { getApiKey } from '../services/genaiService';

// Standard musical keys & chord dictionaries
const KEY_PRESETS: Record<string, {
  scale: string;
  tuning: string;
  chordsLegend: ChordLegendItem[];
  progressions: {
    intro: string[];
    verse: string[];
    preChorus: string[];
    chorus: string[];
    bridge: string[];
    outro: string[];
  };
  instrumentTabs: {
    guitars: string;
    bass: string;
    drums: string;
    synths: string;
  }
}> = {
  'D Minor': {
    scale: 'D Natural Minor (D E F G A Bb C)',
    tuning: 'Standard Drop D (D A D G B E) / Standard (E A D G B E)',
    chordsLegend: [
      { chord: 'Dm', name: 'D Minor', notes: ['D', 'F', 'A'], fingering: 'x-0-0-2-3-1', type: 'Minor' },
      { chord: 'Bb', name: 'B Flat Major', notes: ['Bb', 'D', 'F'], fingering: 'x-1-3-3-3-1', type: 'Major' },
      { chord: 'C', name: 'C Major', notes: ['C', 'E', 'G'], fingering: 'x-3-2-0-1-0', type: 'Major' },
      { chord: 'Am', name: 'A Minor', notes: ['A', 'C', 'E'], fingering: 'x-0-2-2-1-0', type: 'Minor' },
      { chord: 'Gm', name: 'G Minor', notes: ['G', 'Bb', 'D'], fingering: '3-5-5-3-3-3', type: 'Minor' },
      { chord: 'F', name: 'F Major', notes: ['F', 'A', 'C'], fingering: '1-3-3-2-1-1', type: 'Major' },
      { chord: 'Cadd9', name: 'C Add 9', notes: ['C', 'E', 'G', 'D'], fingering: 'x-3-2-0-3-3', type: 'Add9' },
    ],
    progressions: {
      intro: ['Dm', 'Bb', 'C', 'Am'],
      verse: ['Dm', 'Gm', 'C', 'F'],
      preChorus: ['Bb', 'C', 'Dm', 'Am'],
      chorus: ['Dm', 'Bb', 'F', 'C'],
      bridge: ['Gm', 'Dm', 'Bb', 'Cadd9'],
      outro: ['Dm', 'Bb', 'C', 'Dm'],
    },
    instrumentTabs: {
      guitars: `[Guitar Rhythm & Lead Tabs - Key: D Minor]
Riff / Intro Arpeggio (Dm -> Bb -> C -> Am):
e|-------1-----------1---|-------1-----------1---|-------0-----------0---|-------0-----------0---|
B|-----3---3-------3---3-|-----3---3-------3---3-|-----1---1-------1---1-|-----1---1-------1---1-|
G|---2-------2---2-------|---3-------3---3-------|---0-------0---0-------|---2-------2---2-------|
D|-0-----------0---------|-----------------------|-----------------------|-2-----------2---------|
A|-----------------------|-1-----------1---------|-3-----------3---------|-----------------------|
E|-----------------------|-----------------------|-----------------------|-----------------------|
Strumming Pattern: ↓   ↓ ↑   ↑ ↓ ↑ (Driving 8th notes)`,
      bass: `[Bass Line Tab - Key: D Minor]
Intro / Verse Bassline (Root note driving groove):
G|-----------------|-----------------|-----------------|-----------------|
D|-----------------|-----------------|-----------------|-----------------|
A|-5-5-5-5-5-5-5-5-|-1-1-1-1-1-1-1-1-|-3-3-3-3-3-3-3-3-|-0-0-0-0-0-0-0-0-|
E|-----------------|-----------------|-----------------|-----------------|
Chorus Accent (Octave jumps):
G|---7---7---7---7-|---3---3---3---3-|---5---5---5---5-|---2---2---2---2-|
D|-----------------|-----------------|-----------------|-----------------|
A|-5---5---5---5---|-1---1---1---1---|-3---3---3---3---|-0---0---0---0---|
E|-----------------|-----------------|-----------------|-----------------|`,
      drums: `[Drums & Percussion Rhythm Notation]
Time: 4/4 | Feel: Medium Upbeat / Punchy Rock-Pop
H = Hi-Hat (x=closed, o=open), S = Snare (o=hit), K = Kick drum (o=kick)

Pattern 1 (Verse/Intro):
HH | x - x - x - x - | x - x - x - x - | x - x - x - x - | x - x - x - o - |
SD | - - - - o - - - | - - - - o - - - | - - - - o - - - | - - - - o - o - |
BD | o - - - - - o - | o - - - - - o - | o - - - - - o - | o - o - - - - - |

Pattern 2 (Chorus Driving Groove):
HH | x x x x x x x x | x x x x x x x x | x x x x x x x x | x x o o o o o o |
SD | - - - - o - - - | - - - - o - - - | - - - - o - - - | - - o - o - o - |
BD | o - o - - - o - | o - o - - - o - | o - o - - - o - | o - - - - - - - |`,
      synths: `[Synthesizer & Strings Pad Voicings]
Patch: Warm Analog Pad + Glassy Lead Counter-Melody
Chords Voicings (Keyboard):
- Dm:    [D3 - F3 - A3 - D4] (Deep foundational pad)
- Bb:    [Bb2 - F3 - Bb3 - D4] (Rich warmth)
- C:     [C3 - E3 - G3 - C4] (Bright harmonic lift)
- Am:    [A2 - E3 - A3 - C4] (Melancholic resolution)

Synth Lead Counter-line (Chorus):
Notes: A4 -> F4 -> G4 -> E4 -> F4 -> D4 -> C4 -> D4`,
    }
  },

  'A Minor': {
    scale: 'A Natural Minor (A B C D E F G)',
    tuning: 'Standard (E A D G B E)',
    chordsLegend: [
      { chord: 'Am', name: 'A Minor', notes: ['A', 'C', 'E'], fingering: 'x-0-2-2-1-0', type: 'Minor' },
      { chord: 'F', name: 'F Major', notes: ['F', 'A', 'C'], fingering: '1-3-3-2-1-1', type: 'Major' },
      { chord: 'C', name: 'C Major', notes: ['C', 'E', 'G'], fingering: 'x-3-2-0-1-0', type: 'Major' },
      { chord: 'G', name: 'G Major', notes: ['G', 'B', 'D'], fingering: '3-2-0-0-0-3', type: 'Major' },
      { chord: 'Dm', name: 'D Minor', notes: ['D', 'F', 'A'], fingering: 'x-0-0-2-3-1', type: 'Minor' },
      { chord: 'Em', name: 'E Minor', notes: ['E', 'G', 'B'], fingering: '0-2-2-0-0-0', type: 'Minor' },
      { chord: 'G7', name: 'G Dominant 7th', notes: ['G', 'B', 'D', 'F'], fingering: '3-2-0-0-0-1', type: '7th' },
    ],
    progressions: {
      intro: ['Am', 'F', 'C', 'G'],
      verse: ['Am', 'Dm', 'G', 'C'],
      preChorus: ['F', 'G', 'Am', 'Em'],
      chorus: ['Am', 'F', 'C', 'G'],
      bridge: ['Dm', 'Am', 'F', 'G7'],
      outro: ['Am', 'F', 'C', 'Am'],
    },
    instrumentTabs: {
      guitars: `[Guitar & Piano Chords - Key: A Minor]
Acoustic Strum / Electric Rhythm (Am -> F -> C -> G):
e|-0---0-0---1---1-1-|-0---0-0---3---3-3-|
B|-1---1-1---1---1-1-|-1---1-1---0---0-0-|
G|-2---2-2---2---2-2-|-0---0-0---0---0-0-|
D|-2---2-2---3---3-3-|-2---2-2---0---0-0-|
A|-0---0-0---3---3-3-|-3---3-3---2---2-2-|
E|-----------1---1-1-|-----------3---3-3-|
Rhythm Feel: Syncopated pop/rock strumming pattern`,
      bass: `[Bass Line Tab - Key: A Minor]
G|-----------------|-----------------|-----------------|-----------------|
D|-----------------|-----------------|-----------------|-----------------|
A|-0-0-0-0-0-0-0-0-|-----------------|-3-3-3-3-3-3-3-3-|-----------------|
E|-----------------|-1-1-1-1-1-1-1-1-|-----------------|-3-3-3-3-3-3-3-3-|`,
      drums: `[Drums Pattern - 4/4 Beat]
HH | x - x - x - x - | x - x - x - x - |
SD | - - - - o - - - | - - - - o - - - |
BD | o - - o - - o - | o - - o - - o - |`,
      synths: `[Synth Voicings]
Am: A3-C4-E4 | F: F3-A3-C4 | C: C4-E4-G4 | G: G3-B3-D4`,
    }
  },

  'C Major': {
    scale: 'C Major (C D E F G A B)',
    tuning: 'Standard (E A D G B E)',
    chordsLegend: [
      { chord: 'C', name: 'C Major', notes: ['C', 'E', 'G'], fingering: 'x-3-2-0-1-0', type: 'Major' },
      { chord: 'G', name: 'G Major', notes: ['G', 'B', 'D'], fingering: '3-2-0-0-0-3', type: 'Major' },
      { chord: 'Am', name: 'A Minor', notes: ['A', 'C', 'E'], fingering: 'x-0-2-2-1-0', type: 'Minor' },
      { chord: 'F', name: 'F Major', notes: ['F', 'A', 'C'], fingering: '1-3-3-2-1-1', type: 'Major' },
      { chord: 'Dm', name: 'D Minor', notes: ['D', 'F', 'A'], fingering: 'x-0-0-2-3-1', type: 'Minor' },
      { chord: 'Em', name: 'E Minor', notes: ['E', 'G', 'B'], fingering: '0-2-2-0-0-0', type: 'Minor' },
      { chord: 'Fmaj7', name: 'F Major 7th', notes: ['F', 'A', 'C', 'E'], fingering: 'x-3-3-2-1-0', type: 'Major 7th' },
    ],
    progressions: {
      intro: ['C', 'G', 'Am', 'F'],
      verse: ['C', 'Em', 'Am', 'F'],
      preChorus: ['Dm', 'G', 'Em', 'Am'],
      chorus: ['C', 'G', 'Am', 'Fmaj7'],
      bridge: ['F', 'G', 'Em', 'Am'],
      outro: ['C', 'F', 'G', 'C'],
    },
    instrumentTabs: {
      guitars: `[Guitar & Piano Chords - Key: C Major]
Pop/Rock Progression (C -> G -> Am -> F):
e|-0-------3-------|-0-------1-------|
B|-1-------0-------|-1-------1-------|
G|-0-------0-------|-2-------2-------|
D|-2-------0-------|-2-------3-------|
A|-3-------2-------|-0-------3-------|
E|---------3-------|---------1-------|`,
      bass: `[Bass Line Tab - Key: C Major]
G|-----------------|-----------------|
D|-----------------|-----------------|
A|-3-3-3-3---------|-0-0-0-0---------|
E|---------3-3-3-3-|---------1-1-1-1-|`,
      drums: `[Drums Groove]
HH | x x x x x x x x | x x x x x x x x |
SD | - - o - - - o - | - - o - - - o - |
BD | o - - - o - - - | o - - - o - - - |`,
      synths: `[Keys & Strings]
C: C3-E3-G3-C4 | G: G2-B2-D3-G3 | Am: A2-C3-E3-A3 | F: F2-A2-C3-F3`,
    }
  },

  'E Minor': {
    scale: 'E Natural Minor (E F# G A B C D)',
    tuning: 'Standard (E A D G B E)',
    chordsLegend: [
      { chord: 'Em', name: 'E Minor', notes: ['E', 'G', 'B'], fingering: '0-2-2-0-0-0', type: 'Minor' },
      { chord: 'C', name: 'C Major', notes: ['C', 'E', 'G'], fingering: 'x-3-2-0-1-0', type: 'Major' },
      { chord: 'G', name: 'G Major', notes: ['G', 'B', 'D'], fingering: '3-2-0-0-0-3', type: 'Major' },
      { chord: 'D', name: 'D Major', notes: ['D', 'F#', 'A'], fingering: 'x-0-0-2-3-2', type: 'Major' },
      { chord: 'Am', name: 'A Minor', notes: ['A', 'C', 'E'], fingering: 'x-0-2-2-1-0', type: 'Minor' },
      { chord: 'B7', name: 'B Dominant 7th', notes: ['B', 'D#', 'F#', 'A'], fingering: 'x-2-1-2-0-2', type: '7th' },
    ],
    progressions: {
      intro: ['Em', 'C', 'G', 'D'],
      verse: ['Em', 'G', 'Am', 'C'],
      preChorus: ['Am', 'Bm', 'C', 'D'],
      chorus: ['Em', 'C', 'G', 'D'],
      bridge: ['C', 'D', 'Em', 'B7'],
      outro: ['Em', 'C', 'D', 'Em'],
    },
    instrumentTabs: {
      guitars: `[Guitar Heavy / Acoustic Riff - Key: E Minor]
e|-----------------------|-----------------------|
B|-------0-----------1---|-------0-----------3---|
G|-----0---0-------0---0-|-----0---0-------2---2-|
D|---2-------2---2-------|---0-------0---0-------|
A|-2-----------3---------|-2-----------0---------|
E|-----------------------|-----------------------|`,
      bass: `[Bass Line - Key: E Minor]
G|-----------------|-----------------|
D|-----------------|-----------------|
A|---------3-3-3-3-|---------5-5-5-5-|
E|-0-0-0-0---------|-3-3-3-3---------|`,
      drums: `[Drums Pattern]
HH | x - x - x - x - | x - x - x - x - |
SD | - - - - o - - - | - - - - o - - - |
BD | o - o - - - - - | o - - - - - o - |`,
      synths: `[Synth Atmosphere]
Em: E3-G3-B3 | C: C3-E3-G3 | G: G3-B3-D4 | D: D3-F#3-A3`,
    }
  },

  'Industrial Prog Metal': {
    scale: 'D Phrygian / Minor (D Eb F G A Bb C)',
    tuning: 'Drop D (D A D G B E) / 7-String Drop A (A E A D G B E)',
    chordsLegend: [
      { chord: 'D5', name: 'D5 Power Chord', notes: ['D', 'A', 'D'], fingering: '0-0-0-x-x-x', type: 'Power' },
      { chord: 'Eb5', name: 'E Flat 5 (Phrygian Step)', notes: ['Eb', 'Bb'], fingering: '1-1-1-x-x-x', type: 'Power' },
      { chord: 'F5', name: 'F5 Power Chord', notes: ['F', 'C'], fingering: '3-3-3-x-x-x', type: 'Power' },
      { chord: 'G5', name: 'G5 Power Chord', notes: ['G', 'D'], fingering: '5-5-5-x-x-x', type: 'Power' },
      { chord: 'Bb5', name: 'B Flat 5', notes: ['Bb', 'F'], fingering: '8-8-8-x-x-x', type: 'Power' },
      { chord: 'C#dim', name: 'C# Diminished Triad', notes: ['C#', 'E', 'G'], fingering: 'x-4-5-6-x-x', type: 'Diminished' },
      { chord: 'Dsus2', name: 'D Suspended 2nd', notes: ['D', 'E', 'A'], fingering: '0-0-2-2-3-0', type: 'Sus2' },
    ],
    progressions: {
      intro: ['D5', 'Eb5', 'D5', 'F5'],
      verse: ['D5', 'D5', 'Eb5', 'C#dim'],
      preChorus: ['Bb5', 'G5', 'Eb5', 'D5'],
      chorus: ['D5', 'F5', 'Bb5', 'Dsus2'],
      bridge: ['Eb5', 'D5', 'Bb5', 'C#dim'],
      outro: ['D5', 'Eb5', 'D5', 'D5'],
    },
    instrumentTabs: {
      guitars: `[Guitar Tabs - Industrial Prog Metal (Drop D / 8-String Djent)]
Polyrhythmic Syncopated Djent Riff (7/8 over 4/4):
d|---------------------------------|---------------------------------|
A|---------------------------------|---------------------------------|
F|---------------------------------|---------------------------------|
C|-0-0---0-0-1---0-0---3-1-0-------|-0-0---0-0-1---0-0---6-5-3-1-----|
G|-0-0---0-0-1---0-0---3-1-0-------|-0-0---0-0-1---0-0---6-5-3-1-----|
D|-0-0-x-0-0-1-x-0-0-x-3-1-0-x-x---|-0-0-x-0-0-1-x-0-0-x-6-5-3-1-x---|
PM . .   . .     . .   . . .         . .   . .     . .   . . . .
Tone: High-gain tube distortion + noise gate + tight compressor`,
      bass: `[Bass Line - Industrial Prog Metal (Drop D / Drop A)]
Distorted Sub-Bass Riff (Darkglass B7K Overdrive + Sub-Octave Blend):
F|---------------------------------|---------------------------------|
C|---------------------------------|---------------------------------|
G|---------------------------------|---------------------------------|
D|-0-0---0-0-1---0-0---3-1-0-------|-0-0---0-0-1---0-0---6-5-3-1-----|`,
      drums: `[Drums Pattern - Polyrhythmic Double-Kick & Industrial Snares]
Time: 7/8 & 4/4 syncopated feel | High-velocity industrial snare hits
HH | x x x x x x x x | x x x x x x o o |
SD | - - - - o - - - | - - o - - - o - |
BD | o o - o - o o - | o o - o o - - - |`,
      synths: `[Synthesizers & Industrial FX Presets]
Patch: Cold analog saw oscillator + bitcrusher + metallic plate reverb
Chords / Drone: D1 sub-drone with resonant low-pass filter sweeps
Lead Arp: 16th-note metallic sequence (D4 -> Eb4 -> F4 -> G#4 -> D4)`,
    }
  }
};

/**
 * Generates rich chord progressions, chords legend, and separated sheet music
 * for Vocals, Guitars/Keys, Bass, Drums, and Synths for any song result.
 */
export function generateChordsAndSheetMusic(params: {
  title?: string;
  prompt?: string;
  bpm?: number;
  genre?: string;
  key?: string;
  lyrics?: string;
}): ChordsAndSheetMusicData {
  const title = params.title || 'Lyria Song';
  const prompt = params.prompt || 'Atmospheric melody';
  const lyrics = params.lyrics || '';

  // Determine BPM
  const bpm = params.bpm || (prompt.match(/(\d{2,3})\s*bpm/i) ? parseInt(prompt.match(/(\d{2,3})\s*bpm/i)![1], 10) : 124);

  // Determine Musical Key preset
  let targetKeyName = 'D Minor';
  if (params.key && KEY_PRESETS[params.key]) {
    targetKeyName = params.key;
  } else {
    // Pick based on prompt text hash or keywords
    const lowerPrompt = prompt.toLowerCase();
    if (lowerPrompt.includes('industrial') || lowerPrompt.includes('prog metal') || lowerPrompt.includes('djent')) targetKeyName = 'Industrial Prog Metal';
    else if (lowerPrompt.includes('a minor') || lowerPrompt.includes('aminor')) targetKeyName = 'A Minor';
    else if (lowerPrompt.includes('c major') || lowerPrompt.includes('cmajor')) targetKeyName = 'C Major';
    else if (lowerPrompt.includes('e minor') || lowerPrompt.includes('eminor') || lowerPrompt.includes('rock') || lowerPrompt.includes('metal')) targetKeyName = 'E Minor';
    else targetKeyName = 'D Minor';
  }

  const preset = KEY_PRESETS[targetKeyName] || KEY_PRESETS['D Minor'];

  // Parse lyrics into sections for vocal timing
  const lyricLines = lyrics.split('\n').filter(l => l.trim().length > 0);
  const sampleVocalLines = lyricLines.slice(0, 4).join(' / ') || 'Atmospheric humming and vocal melody';

  // Build section progressions mapped to timestamps
  const sections = [
    { section: 'Intro', timeRange: '[0:00 - 0:18]', chords: preset.progressions.intro, chordSequence: preset.progressions.intro.join(' - '), timingCues: 'Instrumental build-up with arpeggiated motif and ambient pads' },
    { section: 'Verse 1', timeRange: '[0:18 - 0:45]', chords: preset.progressions.verse, chordSequence: preset.progressions.verse.join(' - '), timingCues: `Vocals entry: "${sampleVocalLines.substring(0, 50)}..."` },
    { section: 'Pre-Chorus', timeRange: '[0:45 - 1:02]', chords: preset.progressions.preChorus, chordSequence: preset.progressions.preChorus.join(' - '), timingCues: 'Building drum snaredrum crescendo and rising synth filter sweep' },
    { section: 'Chorus', timeRange: '[1:02 - 1:35]', chords: preset.progressions.chorus, chordSequence: preset.progressions.chorus.join(' - '), timingCues: 'Full arrangement peak, driving rhythm section, wall-of-sound harmony' },
    { section: 'Verse 2', timeRange: '[1:35 - 2:05]', chords: preset.progressions.verse, chordSequence: preset.progressions.verse.join(' - '), timingCues: 'Groove continues with added counter-melody and percussion syncopation' },
    { section: 'Bridge / Solo', timeRange: '[2:05 - 2:32]', chords: preset.progressions.bridge, chordSequence: preset.progressions.bridge.join(' - '), timingCues: 'Key modulation feel, lead instrument solo section' },
    { section: 'Outro', timeRange: '[2:32 - 2:54]', chords: preset.progressions.outro, chordSequence: preset.progressions.outro.join(' - '), timingCues: 'Gradual fade-out with sustained pad chords and final tonic resolution' },
  ];

  // Build separated instrument sheet music parts
  const instruments: InstrumentSheetMusic[] = [
    {
      id: 'vocals',
      partName: 'Vocals (Lead & Harmony Sheet)',
      iconName: 'mic',
      clef: 'Treble Clef (G-Clef)',
      keySignature: preset.scale,
      timeSignature: '4/4',
      chordsProgression: preset.progressions.verse.join(' - '),
      tablatureOrNotation: `[VOCAL LEAD SHEET & PITCH TIMING CUES]
Key: ${targetKeyName} | Range: F3 to A4 | Tempo: ${bpm} BPM

Verse Vocal Phrasing & Contour:
Line 1: [0:18] (Pitch: D4 -> F4 -> E4 -> D4)
"${lyricLines[0] || 'In the silent night we find our rhythm'}"

Line 2: [0:25] (Pitch: F4 -> A4 -> G4 -> F4)
"${lyricLines[1] || 'Echoes in the dark, lighting up the sky'}"

Chorus High Melody & Staccato Cues:
[1:02] Chorus Hook (Peak Pitch: A4 -> Bb4 -> A4 -> G4 -> F4):
"${lyricLines[2] || 'Chasing the light, never letting go'}"
Harmonies: 3rd-interval above lead vocal (F4 -> A4 -> C5)`,
      playingInstructions: 'Sing with clear articulation, gentle vibrato on sustained notes, and dynamic swelling during chorus sections.'
    },
    {
      id: 'guitars',
      partName: 'Guitars & Keyboards (Lead & Rhythm)',
      iconName: 'guitar',
      clef: 'Treble Clef & Tablature',
      keySignature: preset.scale,
      timeSignature: '4/4',
      chordsProgression: preset.progressions.chorus.join(' - '),
      tablatureOrNotation: preset.instrumentTabs.guitars,
      playingInstructions: 'Use medium overdrive for chorus rhythm guitar. On acoustic/keys, keep 8th note strumming tight on beats 2 and 4.'
    },
    {
      id: 'bass',
      partName: 'Bass Guitar (Low End & Groove)',
      iconName: 'disc',
      clef: 'Bass Clef (F-Clef) & Tablature',
      keySignature: preset.scale,
      timeSignature: '4/4',
      chordsProgression: preset.progressions.intro.join(' - '),
      tablatureOrNotation: preset.instrumentTabs.bass,
      playingInstructions: 'Lock closely in with the kick drum on downbeats. Pluck firmly near the bridge for punchy low-mid definition.'
    },
    {
      id: 'drums',
      partName: 'Drums & Percussion (Rhythm Grid)',
      iconName: 'music',
      clef: 'Percussion Clef',
      keySignature: 'N/A (Unpitched Percussion)',
      timeSignature: '4/4',
      chordsProgression: 'N/A',
      tablatureOrNotation: preset.instrumentTabs.drums,
      playingInstructions: 'Maintain steady hi-hat pulsing. Accent snare on beat 2 and 4 with occasional rimshots during pre-chorus.'
    },
    {
      id: 'synths',
      partName: 'Synthesizers & Ambient Pads',
      iconName: 'sliders',
      clef: 'Treble & Bass Grand Staff',
      keySignature: preset.scale,
      timeSignature: '4/4',
      chordsProgression: preset.progressions.bridge.join(' - '),
      tablatureOrNotation: preset.instrumentTabs.synths,
      playingInstructions: 'Slow attack envelope on pads. Open low-pass filter cutout frequency during chorus transition.'
    }
  ];

  // Format clean instrumental directive for 1-click prompt copying/pasting
  const instrumentalPromptDirective = `INSTRUMENTAL COMPOSITION DIRECTIVE:
Key: ${targetKeyName} (${preset.scale})
Tempo: ${bpm} BPM | Time Signature: 4/4
Chords & Structure:
- Intro: ${sections[0].chordSequence}
- Verse: ${sections[1].chordSequence}
- Pre-Chorus: ${sections[2].chordSequence}
- Chorus: ${sections[3].chordSequence}
- Bridge: ${sections[5].chordSequence}
- Outro: ${sections[6].chordSequence}
Arrangement: Full Band Setup (Acoustic/Electric Guitars, Piano, Bass Guitar, Drums & Percussion, Ambient Synth Pads).
IMPORTANT DIRECTIVE: MUST BE STRICTLY INSTRUMENTAL ONLY. NO VOCALS. PERFECT RECREATION OF MUSIC STRUCTURE.`;

  // Build complete Markdown document for downloading
  const fullSheetMarkdown = `================================================================================
SHEET MUSIC & CHORDS LEGEND: "${title.toUpperCase()}"
================================================================================
Title: ${title}
Original Vibe/Prompt: ${prompt}
Musical Key: ${targetKeyName} (${preset.scale})
Tempo: ${bpm} BPM | Time Signature: 4/4
Tuning: ${preset.tuning}

--------------------------------------------------------------------------------
1. CHORDS LEGEND & FINGERINGS
--------------------------------------------------------------------------------
${preset.chordsLegend.map(c => `[${c.chord}] ${c.name} (${c.type})
  Notes: ${c.notes.join(' - ')}
  Guitar/Piano Fingering: ${c.fingering}`).join('\n\n')}

--------------------------------------------------------------------------------
2. ARRANGEMENT & CHORD PROGRESSION TIMELINE
--------------------------------------------------------------------------------
${sections.map(s => `${s.timeRange} ${s.section}:
  Chords: ${s.chordSequence}
  Notes/Cues: ${s.timingCues}`).join('\n\n')}

--------------------------------------------------------------------------------
3. SEPARATED INSTRUMENT PARTS & TABLATURE
--------------------------------------------------------------------------------

${instruments.map(inst => `==================== ${inst.partName.toUpperCase()} ====================
Clef: ${inst.clef} | Key: ${inst.keySignature}
Progression: ${inst.chordsProgression}
Performance Instructions: ${inst.playingInstructions}

${inst.tablatureOrNotation}
`).join('\n\n')}

--------------------------------------------------------------------------------
4. EXACT INSTRUMENTAL RE-CREATION DIRECTIVE (NO VOCALS)
--------------------------------------------------------------------------------
Copy and paste the recipe below into the song generator to recreate this exact
composition without vocals:

${instrumentalPromptDirective}
================================================================================
`;

  return {
    key: targetKeyName,
    scale: preset.scale,
    bpm,
    timeSignature: '4/4',
    tuning: preset.tuning,
    chordsLegend: preset.chordsLegend,
    sectionProgressions: sections,
    instruments,
    instrumentalPromptDirective,
    fullSheetMarkdown,
  };
}

/**
 * Uses Gemini AI to perform deep chord analysis and generate custom sheet music
 * if requested by the user.
 */
export async function generateAiCustomSheetMusic(track: SongResult): Promise<ChordsAndSheetMusicData> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return generateChordsAndSheetMusic({
      title: track.title || undefined,
      prompt: track.originalPrompt || track.fullPrompt || undefined,
      bpm: track.bpm,
      lyrics: track.lyrics,
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const promptText = `Analyze this music track and generate detailed sheet music and chord tab notation:
Title: "${track.title || 'Untitled'}"
Prompt/Style: "${track.originalPrompt || track.fullPrompt || 'Music'}"
Lyrics snippet: "${(track.lyrics || '').substring(0, 300)}"
BPM: ${track.bpm || 120}

Please provide JSON matching this format:
{
  "key": "D Minor",
  "scale": "D Natural Minor",
  "bpm": ${track.bpm || 120},
  "timeSignature": "4/4",
  "tuning": "Standard (E A D G B E)",
  "chordsLegend": [
    { "chord": "Dm", "name": "D Minor", "notes": ["D", "F", "A"], "fingering": "x-0-0-2-3-1", "type": "Minor" }
  ],
  "sectionProgressions": [
    { "section": "Verse", "timeRange": "[0:00 - 0:30]", "chords": ["Dm", "Bb", "C"], "chordSequence": "Dm - Bb - C", "timingCues": "Verse intro" }
  ],
  "instruments": [
    {
      "id": "guitars",
      "partName": "Guitars & Keys",
      "iconName": "guitar",
      "clef": "Treble Clef",
      "keySignature": "D Minor",
      "timeSignature": "4/4",
      "chordsProgression": "Dm - Bb - C",
      "tablatureOrNotation": "e|---1---1---|\\nB|---3---3---|",
      "playingInstructions": "Strum downbeats"
    }
  ]
}
Return ONLY valid JSON.`;

    const res = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: promptText,
    });

    const jsonText = res.text?.replace(/```json/g, '').replace(/```/g, '').trim();
    if (jsonText) {
      const parsed = JSON.parse(jsonText);
      const baseData = generateChordsAndSheetMusic({
        title: track.title || undefined,
        prompt: track.originalPrompt || track.fullPrompt || undefined,
        bpm: track.bpm,
        lyrics: track.lyrics,
      });

      return {
        ...baseData,
        key: parsed.key || baseData.key,
        scale: parsed.scale || baseData.scale,
        chordsLegend: parsed.chordsLegend || baseData.chordsLegend,
        sectionProgressions: parsed.sectionProgressions || baseData.sectionProgressions,
        instruments: parsed.instruments || baseData.instruments,
      };
    }
  } catch (err) {
    console.warn("[GenAI Sheet Music] Failed AI extraction, falling back to procedural:", err);
  }

  return generateChordsAndSheetMusic({
    title: track.title || undefined,
    prompt: track.originalPrompt || track.fullPrompt || undefined,
    bpm: track.bpm,
    lyrics: track.lyrics,
  });
}

/**
 * Uses Gemini AI to adjust existing sheet music, chord progressions, tabs, and playing instructions
 * according to specific user instructions.
 */
export async function adjustSheetMusicWithAi(
  currentData: ChordsAndSheetMusicData,
  adjustmentPrompt: string,
  track: SongResult
): Promise<ChordsAndSheetMusicData> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return currentData;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const promptText = `You are a master music theorist, arranger, and sheet music editor.
The user wants to make adjustments to an existing sheet music and chord tab arrangement.

Song Title: "${track.title || 'Untitled'}"
Genre/Style: "${track.genre || track.originalPrompt || 'Music'}"
Lyrics Context: "${(track.lyrics || '').substring(0, 300)}"

USER REQUESTED ADJUSTMENTS & CHANGES:
"${adjustmentPrompt}"

CURRENT SHEET MUSIC & CHORD DATA:
${JSON.stringify({
  key: currentData.key,
  scale: currentData.scale,
  bpm: currentData.bpm,
  timeSignature: currentData.timeSignature,
  tuning: currentData.tuning,
  chordsLegend: currentData.chordsLegend,
  sectionProgressions: currentData.sectionProgressions,
  instruments: currentData.instruments
}, null, 2)}

INSTRUCTIONS:
1. Modify the musical key, scale, chords, section progressions, instrument tabs, and playing instructions to precisely fulfill the user's adjustment request.
2. If transposing keys, recalculate all chords in chordsLegend, sectionProgressions, and instrument tabs accordingly.
3. If changing playing styles/instructions (e.g., fingerpicking, strumming, bass slap, synth lead, tempo change), update the instruments tablature/notation and playingInstructions.
4. Ensure all instrument parts maintain proper formatting with clear string tabs (e.g. e|---, B|---, G|---, D|---, A|---, E|--- for guitars) and clear performance notes.
5. Return ONLY a valid JSON object with the exact same schema structure:
{
  "key": "Updated Key Name",
  "scale": "Updated Scale Description",
  "bpm": 120,
  "timeSignature": "4/4",
  "tuning": "Standard (E A D G B E)",
  "chordsLegend": [
    { "chord": "ChordName", "name": "Full Chord Name", "notes": ["Note1", "Note2"], "fingering": "x-0-2-2-1-0", "type": "Minor/Major/etc" }
  ],
  "sectionProgressions": [
    { "section": "Verse", "timeRange": "[0:00 - 0:30]", "chords": ["Chord1", "Chord2"], "chordSequence": "Chord1 - Chord2", "timingCues": "Updated cues" }
  ],
  "instruments": [
    {
      "id": "guitars",
      "partName": "Guitars & Lead",
      "iconName": "guitar",
      "clef": "Treble Clef",
      "keySignature": "Updated Key",
      "timeSignature": "4/4",
      "chordsProgression": "Chord1 - Chord2",
      "tablatureOrNotation": "ASCII tab strings...",
      "playingInstructions": "Detailed playing guide..."
    }
  ]
}
Return ONLY valid JSON.`;

    const res = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: promptText,
    });

    const jsonText = res.text?.replace(/```json/g, '').replace(/```/g, '').trim();
    if (jsonText) {
      const parsed = JSON.parse(jsonText);
      const updatedKey = parsed.key || currentData.key;
      const updatedBpm = parsed.bpm || currentData.bpm;
      const updatedInstruments = parsed.instruments || currentData.instruments;
      const updatedProgressions = parsed.sectionProgressions || currentData.sectionProgressions;

      // Re-generate full sheet markdown and instrumental directive with updated data
      const instrumentalPromptDirective = `[Instrumental Track Recipe] Key: ${updatedKey} | Tempo: ${updatedBpm} BPM | Style: ${track.genre || 'Modern'}
Arrangement: ${updatedProgressions.map((s: any) => `${s.section}: ${s.chords ? s.chords.join('-') : s.chordSequence}`).join(' -> ')}
Instruments: ${updatedInstruments.map((i: any) => i.partName).join(', ')}`;

      const fullSheetMarkdown = `# ${track.title || 'Track'} - Sheet Music & Chords (AI Adjusted)
Key: ${updatedKey} | BPM: ${updatedBpm} | Time: ${parsed.timeSignature || '4/4'}

## Chords Legend
${(parsed.chordsLegend || currentData.chordsLegend).map((c: any) => `- **${c.chord}** (${c.name}): Notes [${(c.notes || []).join(', ')}] | Fingering: ${c.fingering}`).join('\n')}

## Section Progressions
${updatedProgressions.map((s: any) => `### ${s.section} (${s.timeRange || ''})
Chords: ${s.chords ? s.chords.join(' - ') : s.chordSequence}
Cues: ${s.timingCues || ''}`).join('\n\n')}

## Instrument Tabs & Instructions
${updatedInstruments.map((i: any) => `### ${i.partName}
${i.playingInstructions ? `*Instructions: ${i.playingInstructions}*\n` : ''}
\`\`\`
${i.tablatureOrNotation}
\`\`\``).join('\n\n')}`;

      return {
        ...currentData,
        key: updatedKey,
        scale: parsed.scale || currentData.scale,
        bpm: updatedBpm,
        timeSignature: parsed.timeSignature || currentData.timeSignature,
        tuning: parsed.tuning || currentData.tuning,
        chordsLegend: parsed.chordsLegend || currentData.chordsLegend,
        sectionProgressions: updatedProgressions,
        instruments: updatedInstruments,
        instrumentalPromptDirective,
        fullSheetMarkdown
      };
    }
  } catch (err) {
    console.warn("[GenAI Sheet Adjustment] Failed AI adjustment:", err);
  }

  return currentData;
}
