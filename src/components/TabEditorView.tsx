import React, { useState, useEffect, useRef } from 'react';
import { 
  Guitar, 
  Disc, 
  Play, 
  Square, 
  Copy, 
  Download, 
  Trash2, 
  Plus, 
  Check, 
  Volume2, 
  VolumeX,
  Save, 
  FileText, 
  Sparkles, 
  HelpCircle,
  RotateCcw,
  Music,
  Clock,
  Sliders,
  Layers,
  Zap,
  CheckCircle2,
  Grid,
  Search,
  ChevronRight
} from 'lucide-react';

export type InstrumentType = 'guitar6' | 'guitar7' | 'bass4' | 'bass5';

export type NoteDurationType = 'W' | 'H' | 'Q' | 'E' | 'S' | 'T';

export const NOTE_DURATIONS: Record<NoteDurationType, {
  label: string;
  name: string;
  beats: number; // in quarter note units (e.g. Q = 1.0 beat, W = 4.0, H = 2.0, E = 0.5, S = 0.25, T = 0.125)
  symbol: string;
}> = {
  W: { label: 'W', name: 'Whole (4 Beats)', beats: 4.0, symbol: '𝅝' },
  H: { label: 'H', name: 'Half (2 Beats)', beats: 2.0, symbol: '𝅗𝅥' },
  Q: { label: 'Q', name: 'Quarter (1 Beat)', beats: 1.0, symbol: '𝅘𝅥' },
  E: { label: 'E', name: 'Eighth (1/2 Beat)', beats: 0.5, symbol: '𝅘𝅥𝅮' },
  S: { label: 'S', name: 'Sixteenth (1/4 Beat)', beats: 0.25, symbol: '𝅘𝅥𝅯' },
  T: { label: 'T', name: '32nd (1/8 Beat)', beats: 0.125, symbol: '𝅘𝅥𝅰' },
};

export interface TabColumn {
  id: string;
  notes: Record<number, string>; // stringIndex -> fret/symbol (e.g., 0 -> "3", 1 -> "h5", etc.)
  duration?: NoteDurationType; // defaults to 'S'
  isDotted?: boolean;
  isTriplet?: boolean;
}

export interface TabMeasure {
  id: string;
  columns: TabColumn[];
  timeSignature?: string; // e.g., "4/4", "3/4", "6/8", "12/8"
}

export interface ChordPreset {
  id: string;
  name: string;
  category: 'Open Chords' | 'Power Chords' | 'Jazz & 7ths' | 'Bass Shapes';
  instruments: InstrumentType[];
  notes: Record<number, string>; // stringIndex -> fret
}

export interface PatternPreset {
  id: string;
  name: string;
  category: 'Arpeggios' | 'Muted Rhythms';
  description: string;
  instruments: InstrumentType[];
  columns: {
    notes: Record<number, string>;
    duration: NoteDurationType;
    isDotted?: boolean;
    isTriplet?: boolean;
  }[];
}

// Frequency helper for audio synth playback
const STRING_BASE_FREQ: Record<InstrumentType, { names: string[]; freqs: number[] }> = {
  guitar6: {
    names: ['e', 'B', 'G', 'D', 'A', 'E'],
    freqs: [329.63, 246.94, 196.00, 146.83, 110.00, 82.41] // High E to Low E
  },
  guitar7: {
    names: ['e', 'B', 'G', 'D', 'A', 'E', 'B'],
    freqs: [329.63, 246.94, 196.00, 146.83, 110.00, 82.41, 61.74]
  },
  bass4: {
    names: ['G', 'D', 'A', 'E'],
    freqs: [98.00, 73.42, 55.00, 41.20] // G to E
  },
  bass5: {
    names: ['G', 'D', 'A', 'E', 'B'],
    freqs: [98.00, 73.42, 55.00, 41.20, 30.87]
  }
};

const TUNINGS_PRESETS: Record<InstrumentType, { name: string; strings: string[] }[]> = {
  guitar6: [
    { name: 'Standard (E A D G B E)', strings: ['e', 'B', 'G', 'D', 'A', 'E'] },
    { name: 'Drop D (D A D G B E)', strings: ['e', 'B', 'G', 'D', 'A', 'D'] },
    { name: 'Drop C - Prog Metal (C G C F A D)', strings: ['d', 'A', 'F', 'C', 'G', 'C'] },
    { name: 'Half Step Down (Eb Ab Db Gb Bb Eb)', strings: ['eb', 'Bb', 'Gb', 'Db', 'Ab', 'Eb'] },
    { name: 'Open D (D A D F# A D)', strings: ['d', 'A', 'F#', 'D', 'A', 'D'] },
  ],
  guitar7: [
    { name: 'Standard 7-String (B E A D G B E)', strings: ['e', 'B', 'G', 'D', 'A', 'E', 'B'] },
    { name: 'Drop A 7-String (A E A D G B E)', strings: ['e', 'B', 'G', 'D', 'A', 'E', 'A'] },
    { name: 'Drop G - Industrial Prog (G D G C F A D)', strings: ['d', 'A', 'F', 'C', 'G', 'D', 'G'] },
  ],
  bass4: [
    { name: 'Standard Bass (E A D G)', strings: ['G', 'D', 'A', 'E'] },
    { name: 'Drop D Bass (D A D G)', strings: ['G', 'D', 'A', 'D'] },
    { name: 'Drop C Bass (C G C F)', strings: ['F', 'C', 'G', 'C'] },
    { name: 'Half Step Down (Eb Ab Db Gb)', strings: ['Gb', 'Db', 'Ab', 'Eb'] },
  ],
  bass5: [
    { name: 'Standard 5-String Bass (B E A D G)', strings: ['G', 'D', 'A', 'E', 'B'] },
    { name: 'Drop A 5-String Bass (A E A D G)', strings: ['G', 'D', 'A', 'E', 'A'] },
  ]
};

// Preset Chord Data Definitions
const PRESET_CHORDS: ChordPreset[] = [
  // Open Chords
  { id: 'c-maj', name: 'C Major', category: 'Open Chords', instruments: ['guitar6'], notes: { 1: '1', 2: '0', 3: '2', 4: '3', 5: 'x' } },
  { id: 'g-maj', name: 'G Major', category: 'Open Chords', instruments: ['guitar6'], notes: { 0: '3', 1: '0', 2: '0', 3: '0', 4: '2', 5: '3' } },
  { id: 'd-maj', name: 'D Major', category: 'Open Chords', instruments: ['guitar6'], notes: { 0: '2', 1: '3', 2: '2', 3: '0', 4: 'x', 5: 'x' } },
  { id: 'e-min', name: 'E Minor', category: 'Open Chords', instruments: ['guitar6'], notes: { 0: '0', 1: '0', 2: '0', 3: '2', 4: '2', 5: '0' } },
  { id: 'a-min', name: 'A Minor', category: 'Open Chords', instruments: ['guitar6'], notes: { 0: '0', 1: '1', 2: '2', 3: '2', 4: '0', 5: 'x' } },
  { id: 'e-maj', name: 'E Major', category: 'Open Chords', instruments: ['guitar6'], notes: { 0: '0', 1: '0', 2: '1', 3: '2', 4: '2', 5: '0' } },
  { id: 'a-maj', name: 'A Major', category: 'Open Chords', instruments: ['guitar6'], notes: { 0: '0', 1: '2', 2: '2', 3: '2', 4: '0', 5: 'x' } },
  { id: 'f-barre', name: 'F Major (Barre)', category: 'Open Chords', instruments: ['guitar6'], notes: { 0: '1', 1: '1', 2: '2', 3: '3', 4: '3', 5: '1' } },

  // Power Chords
  { id: 'e5-power', name: 'E5 Power', category: 'Power Chords', instruments: ['guitar6', 'guitar7'], notes: { 3: '2', 4: '2', 5: '0' } },
  { id: 'a5-power', name: 'A5 Power', category: 'Power Chords', instruments: ['guitar6', 'guitar7'], notes: { 2: '2', 3: '2', 4: '0' } },
  { id: 'd5-power', name: 'D5 Power', category: 'Power Chords', instruments: ['guitar6', 'guitar7'], notes: { 1: '3', 2: '2', 3: '0' } },
  { id: 'g5-power', name: 'G5 Power', category: 'Power Chords', instruments: ['guitar6', 'guitar7'], notes: { 3: '5', 4: '5', 5: '3' } },
  { id: 'c5-power', name: 'C5 Power', category: 'Power Chords', instruments: ['guitar6', 'guitar7'], notes: { 2: '5', 3: '5', 4: '3' } },
  { id: 'f5-power', name: 'F5 Power', category: 'Power Chords', instruments: ['guitar6', 'guitar7'], notes: { 3: '3', 4: '3', 5: '1' } },
  { id: 'b5-drop7', name: 'Low B5 (7-String)', category: 'Power Chords', instruments: ['guitar7'], notes: { 4: '2', 5: '2', 6: '0' } },

  // Jazz & 7ths
  { id: 'cmaj7', name: 'Cmaj7', category: 'Jazz & 7ths', instruments: ['guitar6'], notes: { 0: '0', 1: '0', 2: '0', 3: '2', 4: '3', 5: 'x' } },
  { id: 'am7', name: 'Am7', category: 'Jazz & 7ths', instruments: ['guitar6'], notes: { 0: '0', 1: '1', 2: '0', 3: '2', 4: '0', 5: 'x' } },
  { id: 'dm7', name: 'Dm7', category: 'Jazz & 7ths', instruments: ['guitar6'], notes: { 0: '1', 1: '1', 2: '2', 3: '0', 4: 'x', 5: 'x' } },
  { id: 'g7', name: 'G7', category: 'Jazz & 7ths', instruments: ['guitar6'], notes: { 0: '1', 1: '0', 2: '0', 3: '0', 4: '2', 5: '3' } },
  { id: 'dsus4', name: 'Dsus4', category: 'Jazz & 7ths', instruments: ['guitar6'], notes: { 0: '3', 1: '3', 2: '2', 3: '0', 4: 'x', 5: 'x' } },

  // Bass Shapes
  { id: 'bass-power-e', name: 'Bass E-B Power', category: 'Bass Shapes', instruments: ['bass4', 'bass5'], notes: { 2: '2', 3: '0' } },
  { id: 'bass-power-a', name: 'Bass A-E Power', category: 'Bass Shapes', instruments: ['bass4', 'bass5'], notes: { 1: '2', 2: '0' } },
  { id: 'bass-octave-e', name: 'Bass Octave E', category: 'Bass Shapes', instruments: ['bass4', 'bass5'], notes: { 1: '2', 3: '0' } },
  { id: 'bass-octave-g', name: 'Bass Octave G', category: 'Bass Shapes', instruments: ['bass4', 'bass5'], notes: { 0: '2', 2: '0' } },
];

// Preset Arpeggio & Muted Rhythm Patterns Data Definitions
const PRESET_PATTERNS: PatternPreset[] = [
  // ARPEGGIOS
  {
    id: 'pima-folk-16',
    name: 'PIMA Folk Fingerpicking',
    category: 'Arpeggios',
    description: '16th-note rolling folk fingerpicking across bass and treble strings.',
    instruments: ['guitar6', 'guitar7'],
    columns: Array.from({ length: 16 }, (_, i) => {
      const step = i % 8;
      const notes: Record<number, string> = 
        step === 0 ? { 4: '3' } : // Bass C
        step === 1 ? { 2: '0' } : // G
        step === 2 ? { 1: '1' } : // B
        step === 3 ? { 0: '0' } : // High e
        step === 4 ? { 1: '1' } : // B
        step === 5 ? { 2: '0' } : // G
        step === 6 ? { 1: '1' } : // B
        { 0: '0' };               // High e
      return { notes, duration: 'S' };
    })
  },

  {
    id: 'sweep-metal-16',
    name: '6-String Metal Sweep Triad',
    category: 'Arpeggios',
    description: '16th-note fluid ascending and descending sweep arpeggio in A minor.',
    instruments: ['guitar6', 'guitar7'],
    columns: [
      { notes: { 5: '12' }, duration: 'S' },
      { notes: { 4: '14' }, duration: 'S' },
      { notes: { 3: '14' }, duration: 'S' },
      { notes: { 2: '12' }, duration: 'S' },
      { notes: { 1: '13' }, duration: 'S' },
      { notes: { 0: '12' }, duration: 'S' },
      { notes: { 0: '15' }, duration: 'S' },
      { notes: { 0: '12' }, duration: 'S' },
      { notes: { 1: '13' }, duration: 'S' },
      { notes: { 2: '12' }, duration: 'S' },
      { notes: { 3: '14' }, duration: 'S' },
      { notes: { 4: '14' }, duration: 'S' },
      { notes: { 5: '12' }, duration: 'S' },
      { notes: { 4: '14' }, duration: 'S' },
      { notes: { 3: '14' }, duration: 'S' },
      { notes: { 2: '12' }, duration: 'S' },
    ]
  },

  {
    id: 'pachelbel-8th',
    name: 'Canon Triad Cascade',
    category: 'Arpeggios',
    description: 'Eighth-note classic classical triad cascade over C and G major.',
    instruments: ['guitar6', 'guitar7'],
    columns: [
      { notes: { 4: '3' }, duration: 'E' },
      { notes: { 3: '2' }, duration: 'E' },
      { notes: { 2: '0' }, duration: 'E' },
      { notes: { 1: '1' }, duration: 'E' },
      { notes: { 5: '3' }, duration: 'E' },
      { notes: { 4: '2' }, duration: 'E' },
      { notes: { 3: '0' }, duration: 'E' },
      { notes: { 2: '0' }, duration: 'E' },
    ]
  },

  {
    id: 'bass-slap-arpeggio',
    name: 'Bass Slap & Pop Arpeggio',
    category: 'Arpeggios',
    description: 'Funky bass slap root and pop octave arpeggio sequence.',
    instruments: ['bass4', 'bass5'],
    columns: [
      { notes: { 3: '0' }, duration: 'S' }, // Slap Low E
      { notes: { 3: 'x' }, duration: 'S' }, // Mute
      { notes: { 1: '2' }, duration: 'S' }, // Pop Octave E
      { notes: { 3: 'x' }, duration: 'S' }, // Mute
      { notes: { 2: '2' }, duration: 'S' }, // Slap B
      { notes: { 3: 'x' }, duration: 'S' }, // Mute
      { notes: { 0: '2' }, duration: 'S' }, // Pop High E
      { notes: { 3: 'x' }, duration: 'S' }, // Mute
      { notes: { 3: '0' }, duration: 'S' },
      { notes: { 3: 'x' }, duration: 'S' },
      { notes: { 1: '2' }, duration: 'S' },
      { notes: { 3: 'x' }, duration: 'S' },
      { notes: { 2: '2' }, duration: 'S' },
      { notes: { 3: 'x' }, duration: 'S' },
      { notes: { 0: '2' }, duration: 'S' },
      { notes: { 3: 'x' }, duration: 'S' },
    ]
  },

  // MUTED RHYTHMS
  {
    id: 'industrial-prog-djent-syncopation',
    name: 'Industrial Prog Djent Syncopation (7/8 & 4/4)',
    category: 'Muted Rhythms',
    description: 'Polyrhythmic heavy down-tuned syncopated mechanical chug with low string accents and industrial dead stops.',
    instruments: ['guitar6', 'guitar7'],
    columns: [
      { notes: { 5: '0', 4: '0' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
      { notes: { 5: '0', 4: '0' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
      { notes: { 5: '1', 4: '1' }, duration: 'S' },
      { notes: { 5: '0', 4: '0' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
      { notes: { 5: '0', 4: '0' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
      { notes: { 5: '3', 4: '3' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
      { notes: { 5: '1', 4: '1' }, duration: 'S' },
      { notes: { 5: '0', 4: '0' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
      { notes: { 5: 'x', 4: 'x' }, duration: 'S' },
    ]
  },

  {
    id: 'metal-pm-gallop',
    name: 'Palm-Muted Metal Gallop',
    category: 'Muted Rhythms',
    description: 'Heavy 16th-note metal chug gallop with palm-muted dead notes.',
    instruments: ['guitar6', 'guitar7'],
    columns: Array.from({ length: 16 }, (_, i) => {
      const step = i % 3;
      let notes: Record<number, string> = {};
      if (step === 0) {
        notes = { 5: '0', 4: '2', 3: '2' }; // Open E5 Power Accent
      } else {
        notes = { 5: 'x', 4: 'x' }; // Palm Mute Chug
      }
      return { notes, duration: 'S' };
    })
  },

  {
    id: 'funk-scratch-groove',
    name: 'Funk Scratch & Ghost Groove',
    category: 'Muted Rhythms',
    description: 'Syncopated 16th-note funk rhythm with muted scratch notes and 9th chord stabs.',
    instruments: ['guitar6', 'guitar7'],
    columns: [
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: '7', 1: '7', 2: '6', 3: '7' }, duration: 'S' }, // E9 chord
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: '7', 1: '7', 2: '6', 3: '7' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: '7', 1: '7', 2: '6', 3: '7' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: '7', 1: '7', 2: '6', 3: '7' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: '7', 1: '7', 2: '6', 3: '7' }, duration: 'S' },
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'S' },
      { notes: { 0: '7', 1: '7', 2: '6', 3: '7' }, duration: 'S' },
    ]
  },

  {
    id: 'ska-reggae-upstroke',
    name: 'Ska / Reggae Upstroke Mute',
    category: 'Muted Rhythms',
    description: 'Offbeat staccato upstrokes separated by muted downbeats.',
    instruments: ['guitar6', 'guitar7'],
    columns: [
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'E' },
      { notes: { 0: '5', 1: '5', 2: '5', 3: '7' }, duration: 'E' }, // Am
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'E' },
      { notes: { 0: '5', 1: '5', 2: '5', 3: '7' }, duration: 'E' }, // Am
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'E' },
      { notes: { 0: '3', 1: '3', 2: '4', 3: '5' }, duration: 'E' }, // G
      { notes: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' }, duration: 'E' },
      { notes: { 0: '3', 1: '3', 2: '4', 3: '5' }, duration: 'E' }, // G
    ]
  },

  {
    id: 'rock-dead-note-scratch',
    name: 'Rock Dead-Note Scratch Accent',
    category: 'Muted Rhythms',
    description: 'Percussive dead-note scratches into explosive open power chord accents.',
    instruments: ['guitar6', 'guitar7', 'bass4', 'bass5'],
    columns: [
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: '2', 4: '2', 5: '0' }, duration: 'S' }, // E5 Accent
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: '2', 4: '2', 5: '0' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: '5', 4: '5', 5: '3' }, duration: 'S' }, // G5 Accent
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: 'x', 4: 'x', 5: 'x' }, duration: 'S' },
      { notes: { 3: '4', 4: '4', 5: '2' }, duration: 'S' }, // F#5 Accent
    ]
  }
];

const TIME_SIGNATURE_OPTIONS = ['4/4', '3/4', '6/8', '12/8', '2/4', '5/4', '7/8'];

const DEFAULT_MEASURE_COLS = 16;

export const TabEditorView: React.FC<{
  initialTitle?: string;
  initialInstrument?: InstrumentType;
  onSaveTab?: (asciiTab: string) => void;
  className?: string;
}> = ({
  initialTitle = 'My Custom Riff',
  initialInstrument = 'guitar6',
  onSaveTab,
  className = ''
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [artist, setArtist] = useState('Me');
  const [instrument, setInstrument] = useState<InstrumentType>(initialInstrument);
  const [tuning, setTuning] = useState(TUNINGS_PRESETS[initialInstrument][0].name);
  const [bpm, setBpm] = useState(120);
  const [globalTimeSignature, setGlobalTimeSignature] = useState('4/4');

  // Preset UI State
  const [activePresetTab, setActivePresetTab] = useState<'chords' | 'arpeggios' | 'rhythms'>('chords');
  const [selectedChordCat, setSelectedChordCat] = useState<string>('All');
  const [presetSearch, setPresetSearch] = useState('');

  // Measure state
  const [measures, setMeasures] = useState<TabMeasure[]>(() => [
    {
      id: 'm1',
      timeSignature: '4/4',
      columns: Array.from({ length: DEFAULT_MEASURE_COLS }, (_, i) => ({ 
        id: `m1-c${i}`, 
        notes: {}, 
        duration: 'S' 
      }))
    }
  ]);

  // Active selection & Mode
  const [activeMeasureIdx, setActiveMeasureIdx] = useState(0);
  const [activeColIdx, setActiveColIdx] = useState(0);
  const [activeStringIdx, setActiveStringIdx] = useState(0); // 0 is top string
  const [selectedDuration, setSelectedDuration] = useState<NoteDurationType>('S');
  const [isDottedMode, setIsDottedMode] = useState(false);
  const [isTripletMode, setIsTripletMode] = useState(false);

  const [editorMode, setEditorMode] = useState<'visual' | 'ascii'>('visual');
  const [asciiText, setAsciiText] = useState('');
  const [copiedStatus, setCopiedStatus] = useState(false);

  // Playback & Sound Engine State
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackPos, setPlaybackPos] = useState<{ measure: number; col: number } | null>(null);
  const [soundTone, setSoundTone] = useState<'acoustic' | 'electric' | 'slapBass' | 'warmBass'>(
    initialInstrument.startsWith('bass') ? 'slapBass' : 'acoustic'
  );
  const [masterVolume, setMasterVolume] = useState<number>(0.8);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [autoPlayAsTabGrows, setAutoPlayAsTabGrows] = useState<boolean>(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const playbackTimerRef = useRef<NodeJS.Timeout | number | null>(null);
  const isPlayingRef = useRef(false);

  // Sync refs for live auto-play loop as tab grows
  const measuresRef = useRef(measures);
  const bpmRef = useRef(bpm);
  const soundToneRef = useRef(soundTone);
  const masterVolumeRef = useRef(masterVolume);
  const isMutedRef = useRef(isMuted);
  const isLoopingRef = useRef(isLooping);
  const autoPlayAsTabGrowsRef = useRef(autoPlayAsTabGrows);

  useEffect(() => { measuresRef.current = measures; }, [measures]);
  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { soundToneRef.current = soundTone; }, [soundTone]);
  useEffect(() => { masterVolumeRef.current = masterVolume; }, [masterVolume]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);
  useEffect(() => { isLoopingRef.current = isLooping; }, [isLooping]);
  useEffect(() => { autoPlayAsTabGrowsRef.current = autoPlayAsTabGrows; }, [autoPlayAsTabGrows]);

  // Update tuning dropdown and default sound tone when instrument changes
  const handleInstrumentChange = (inst: InstrumentType) => {
    setInstrument(inst);
    setTuning(TUNINGS_PRESETS[inst][0].name);
    setActiveStringIdx(0);
    if (inst.startsWith('bass')) {
      setSoundTone('slapBass');
    } else {
      setSoundTone('acoustic');
    }
  };

  const currentStrings = STRING_BASE_FREQ[instrument].names;

  // Add a new empty measure
  const handleAddMeasure = () => {
    const newMId = `m${measures.length + 1}-${Date.now()}`;
    const newMeasure: TabMeasure = {
      id: newMId,
      timeSignature: globalTimeSignature,
      columns: Array.from({ length: DEFAULT_MEASURE_COLS }, (_, i) => ({
        id: `${newMId}-c${i}`,
        notes: {},
        duration: selectedDuration,
        isDotted: isDottedMode,
        isTriplet: isTripletMode
      }))
    };
    setMeasures(prev => [...prev, newMeasure]);
    setActiveMeasureIdx(measures.length);
    setActiveColIdx(0);

    // If auto-play as tab grows is enabled and not playing, start playback automatically!
    if (autoPlayAsTabGrows && !isPlayingRef.current) {
      setTimeout(() => {
        if (!isPlayingRef.current) startPlayback();
      }, 200);
    }
  };

  // Delete current measure
  const handleDeleteMeasure = (idx: number) => {
    if (measures.length <= 1) return;
    setMeasures(prev => prev.filter((_, i) => i !== idx));
    if (activeMeasureIdx >= measures.length - 1) {
      setActiveMeasureIdx(Math.max(0, measures.length - 2));
    }
  };

  // Re-subdivide a measure based on Note Duration presets or Time Signature
  const handleSubdivideMeasure = (mIdx: number, subType: NoteDurationType | '16th' | '8th' | '4th') => {
    let dur: NoteDurationType = 'S';
    let count = 16;

    if (subType === 'W') {
      dur = 'W';
      count = 1;
    } else if (subType === 'H') {
      dur = 'H';
      count = 2;
    } else if (subType === 'Q' || subType === '4th') {
      dur = 'Q';
      count = 4;
    } else if (subType === 'E' || subType === '8th') {
      dur = 'E';
      count = 8;
    } else if (subType === 'S' || subType === '16th') {
      dur = 'S';
      count = 16;
    } else if (subType === 'T') {
      dur = 'T';
      count = 32;
    }

    setMeasures(prev => {
      const copy = JSON.parse(JSON.stringify(prev)) as TabMeasure[];
      if (!copy[mIdx]) return prev;

      copy[mIdx].columns = Array.from({ length: count }, (_, i) => ({
        id: `${copy[mIdx].id}-c${i}`,
        notes: copy[mIdx].columns[i]?.notes || {},
        duration: dur,
        isDotted: false,
        isTriplet: false
      }));
      return copy;
    });
  };

  // Change duration of active column or measure
  const setColumnDuration = (dur: NoteDurationType, isDotted: boolean = isDottedMode, isTriplet: boolean = isTripletMode) => {
    setSelectedDuration(dur);
    setMeasures(prev => {
      const copy = JSON.parse(JSON.stringify(prev)) as TabMeasure[];
      if (!copy[activeMeasureIdx]) return prev;
      if (!copy[activeMeasureIdx].columns[activeColIdx]) return prev;

      copy[activeMeasureIdx].columns[activeColIdx].duration = dur;
      copy[activeMeasureIdx].columns[activeColIdx].isDotted = isDotted;
      copy[activeMeasureIdx].columns[activeColIdx].isTriplet = isTriplet;
      return copy;
    });
  };

  // Set note value in current active cell with INSTANT AUDIBLE SOUND FEEDBACK
  const setCellNote = (value: string) => {
    setMeasures(prev => {
      const copy = JSON.parse(JSON.stringify(prev)) as TabMeasure[];
      if (!copy[activeMeasureIdx]) return prev;
      if (!copy[activeMeasureIdx].columns[activeColIdx]) return prev;

      if (value === '' || value === 'delete') {
        delete copy[activeMeasureIdx].columns[activeColIdx].notes[activeStringIdx];
      } else {
        copy[activeMeasureIdx].columns[activeColIdx].notes[activeStringIdx] = value;
      }

      // Automatically assign currently selected duration if none set
      if (!copy[activeMeasureIdx].columns[activeColIdx].duration) {
        copy[activeMeasureIdx].columns[activeColIdx].duration = selectedDuration;
        copy[activeMeasureIdx].columns[activeColIdx].isDotted = isDottedMode;
        copy[activeMeasureIdx].columns[activeColIdx].isTriplet = isTripletMode;
      }

      return copy;
    });

    // INSTANT AUDIBLE NOTE SOUND FEEDBACK as the user types/places notes!
    if (value !== '' && value !== 'delete') {
      const baseFreqs = STRING_BASE_FREQ[instrument].freqs;
      const fretNum = parseInt(value.replace(/\D/g, ''), 10);
      if (!isNaN(fretNum) && baseFreqs[activeStringIdx]) {
        const noteFreq = baseFreqs[activeStringIdx] * Math.pow(2, fretNum / 12);
        playSynthesizedNote(noteFreq, 0.45);
      }
    }
  };

  // INSERT PRESET CHORD AT CURSOR
  const handleInsertChordPreset = (chord: ChordPreset) => {
    setMeasures(prev => {
      const copy = JSON.parse(JSON.stringify(prev)) as TabMeasure[];
      if (!copy[activeMeasureIdx]) return prev;
      if (!copy[activeMeasureIdx].columns[activeColIdx]) return prev;

      // Replace notes in current active column with preset notes
      copy[activeMeasureIdx].columns[activeColIdx].notes = { ...chord.notes };
      copy[activeMeasureIdx].columns[activeColIdx].duration = selectedDuration;
      return copy;
    });

    // Preview audio synth for chord
    previewChordAudio(chord.notes);

    // Move cursor right
    moveCursor('right');
  };

  // APPLY PRESET PATTERN (Arpeggio or Muted Rhythm)
  const handleApplyPatternPreset = (pattern: PatternPreset, action: 'replace_measure' | 'add_measure') => {
    const formattedCols = pattern.columns.map((c, idx) => ({
      id: `pat-${Date.now()}-c${idx}`,
      notes: { ...c.notes },
      duration: c.duration,
      isDotted: c.isDotted || false,
      isTriplet: c.isTriplet || false
    }));

    if (action === 'add_measure') {
      const newMId = `m${measures.length + 1}-${Date.now()}`;
      const newM: TabMeasure = {
        id: newMId,
        timeSignature: globalTimeSignature,
        columns: formattedCols
      };
      setMeasures(prev => [...prev, newM]);
      setActiveMeasureIdx(measures.length);
      setActiveColIdx(0);
    } else {
      setMeasures(prev => {
        const copy = JSON.parse(JSON.stringify(prev)) as TabMeasure[];
        if (!copy[activeMeasureIdx]) return prev;
        copy[activeMeasureIdx].columns = formattedCols;
        return copy;
      });
      setActiveColIdx(0);
    }

    // Play quick pattern preview audio
    previewPatternAudio(formattedCols);
  };

  // Change Time Signature for a measure
  const handleTimeSigChange = (mIdx: number, newTimeSig: string) => {
    setMeasures(prev => {
      const copy = JSON.parse(JSON.stringify(prev)) as TabMeasure[];
      if (copy[mIdx]) {
        copy[mIdx].timeSignature = newTimeSig;
      }
      return copy;
    });
  };

  // Navigation around grid
  const moveCursor = (dir: 'left' | 'right' | 'up' | 'down') => {
    if (dir === 'left') {
      if (activeColIdx > 0) setActiveColIdx(activeColIdx - 1);
      else if (activeMeasureIdx > 0) {
        setActiveMeasureIdx(activeMeasureIdx - 1);
        setActiveColIdx(measures[activeMeasureIdx - 1].columns.length - 1);
      }
    } else if (dir === 'right') {
      const curMaxCol = measures[activeMeasureIdx].columns.length - 1;
      if (activeColIdx < curMaxCol) setActiveColIdx(activeColIdx + 1);
      else if (activeMeasureIdx < measures.length - 1) {
        setActiveMeasureIdx(activeMeasureIdx + 1);
        setActiveColIdx(0);
      }
    } else if (dir === 'up') {
      if (activeStringIdx > 0) setActiveStringIdx(activeStringIdx - 1);
    } else if (dir === 'down') {
      if (activeStringIdx < currentStrings.length - 1) setActiveStringIdx(activeStringIdx + 1);
    }
  };

  // Generate ASCII text representation with Rhythm row
  const generateAsciiTab = (): string => {
    const stringNames = STRING_BASE_FREQ[instrument].names;
    let header = `[TABLATURE: "${title.toUpperCase()}"]\nArtist: ${artist} | Instrument: ${instrument.toUpperCase()} | Tuning: ${tuning}\nTempo: ${bpm} BPM | Time Signature: ${globalTimeSignature}\n\n`;

    let rhythmLine = 'Rhythm|';
    let lines: string[] = stringNames.map(name => `${name.padEnd(6, ' ')}|`);

    measures.forEach((m, mIdx) => {
      // Build Rhythm indicator for this measure
      m.columns.forEach(col => {
        const d = col.duration || 'S';
        const dot = col.isDotted ? '.' : '';
        const trip = col.isTriplet ? '3' : '';
        const tag = `${d}${dot}${trip}`;
        rhythmLine += tag.padEnd(3, ' ');
      });
      rhythmLine += '|';

      // Build String lines
      stringNames.forEach((_, strIdx) => {
        m.columns.forEach(col => {
          const val = col.notes[strIdx] || '-';
          const paddedVal = val.length === 1 ? `${val}  ` : val.length === 2 ? `${val} ` : val;
          lines[strIdx] += `${paddedVal}`;
        });
        lines[strIdx] += '|';
      });
    });

    return (
      header +
      rhythmLine +
      '\n' +
      lines.join('\n') +
      '\n\nRhythm Legend: W = Whole, H = Half, Q = Quarter, E = 8th, S = 16th, T = 32nd, . = Dotted, 3 = Triplet\nFret Legend: h = hammer-on, p = pull-off, / = slide up, \\ = slide down, b = bend, x = mute'
    );
  };

  // Sync to ASCII mode
  useEffect(() => {
    setAsciiText(generateAsciiTab());
  }, [measures, title, artist, instrument, tuning, bpm, globalTimeSignature]);

  // Keyboard navigation & typing on visual grid
  useEffect(() => {
    if (editorMode !== 'visual') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in input fields
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;

      if (e.key === 'ArrowLeft') { e.preventDefault(); moveCursor('left'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); moveCursor('right'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveCursor('up'); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); moveCursor('down'); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); setCellNote(''); }
      else if (/^[0-9]$/.test(e.key)) {
        setCellNote(e.key);
        moveCursor('right');
      } else if (['h', 'p', '/', '\\', 'b', 'r', 'x', '~'].includes(e.key.toLowerCase())) {
        setCellNote(e.key.toLowerCase());
        moveCursor('right');
      } else if (['w', 'h', 'q', 'e', 's', 't'].includes(e.key.toLowerCase())) {
        // Change note duration via keyboard shortcut
        const keyUpper = e.key.toUpperCase() as NoteDurationType;
        if (NOTE_DURATIONS[keyUpper]) {
          setColumnDuration(keyUpper);
        }
      } else if (e.key === '.') {
        // Toggle dotted
        setColumnDuration(selectedDuration, !isDottedMode, isTripletMode);
        setIsDottedMode(!isDottedMode);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editorMode, activeMeasureIdx, activeColIdx, activeStringIdx, measures.length, selectedDuration, isDottedMode, isTripletMode]);

  // Audio Synth note player with custom tone presets & volume controls
  const playSynthesizedNote = (
    freq: number,
    durationSec: number = 0.35,
    toneOverride?: 'acoustic' | 'electric' | 'slapBass' | 'warmBass'
  ) => {
    try {
      if (isMutedRef.current) return;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const activeTone = toneOverride || soundToneRef.current;
      const vol = masterVolumeRef.current;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(vol * 0.45, ctx.currentTime);

      if (activeTone === 'electric') {
        // Overdriven Electric Guitar
        const osc = ctx.createOscillator();
        const dist = ctx.createWaveShaper();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        const n_samples = 44100;
        const curve = new Float32Array(n_samples);
        const deg = Math.PI / 180;
        const k = 25;
        for (let i = 0; i < n_samples; ++i) {
          const x = (i * 2) / n_samples - 1;
          curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
        }
        dist.curve = curve;
        dist.oversample = '4x';

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, ctx.currentTime);

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(0.5, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + Math.max(0.12, durationSec));

        osc.connect(dist);
        dist.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);

        osc.start();
        osc.stop(ctx.currentTime + durationSec);
      } else if (activeTone === 'slapBass') {
        // Slap Bass: Punchy low square + saw with resonant filter decay
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(freq, ctx.currentTime);

        osc2.type = 'square';
        osc2.frequency.setValueAtTime(freq * 0.5, ctx.currentTime);

        filter.type = 'lowpass';
        filter.Q.setValueAtTime(5, ctx.currentTime);
        filter.frequency.setValueAtTime(3200, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + Math.min(0.2, durationSec));

        gain.gain.setValueAtTime(0.6, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + Math.max(0.1, durationSec));

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);

        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + durationSec);
        osc2.stop(ctx.currentTime + durationSec);
      } else if (activeTone === 'warmBass') {
        // Deep Warm Bass: Sine fundamental + triangle harmonic
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(450, ctx.currentTime);

        gain.gain.setValueAtTime(0.65, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + Math.max(0.15, durationSec));

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);

        osc.start();
        osc.stop(ctx.currentTime + durationSec);
      } else {
        // Acoustic Steel Guitar: Plucked triangle wave + fundamental sine
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, ctx.currentTime);

        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, ctx.currentTime);

        gain.gain.setValueAtTime(0.4, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + Math.max(0.1, durationSec));

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(masterGain);

        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + durationSec);
        osc2.stop(ctx.currentTime + durationSec);
      }

      masterGain.connect(ctx.destination);
    } catch (e) {
      console.warn("Audio Context error:", e);
    }
  };

  // Preview Chord Audio
  const previewChordAudio = (notes: Record<number, string>) => {
    const baseFreqs = STRING_BASE_FREQ[instrument].freqs;
    Object.entries(notes).forEach(([strIdxStr, val]) => {
      const strIdx = parseInt(strIdxStr, 10);
      const fretStr = String(val || '');
      const fretNum = parseInt(fretStr.replace(/\D/g, ''), 10);
      if (!isNaN(fretNum) && baseFreqs[strIdx]) {
        const noteFreq = baseFreqs[strIdx] * Math.pow(2, fretNum / 12);
        playSynthesizedNote(noteFreq, 0.4);
      }
    });
  };

  // Preview Pattern Audio Sequence
  const previewPatternAudio = (columns: { notes: Record<number, string>; duration: NoteDurationType }[]) => {
    let delayMs = 0;
    const baseFreqs = STRING_BASE_FREQ[instrument].freqs;

    columns.slice(0, 8).forEach(col => {
      const beats = NOTE_DURATIONS[col.duration]?.beats || 0.25;
      const stepMs = (60 / bpmRef.current) * beats * 1000;

      setTimeout(() => {
        Object.entries(col.notes).forEach(([strIdxStr, val]) => {
          const strIdx = parseInt(strIdxStr, 10);
          const fretStr = String(val || '');
          const fretNum = parseInt(fretStr.replace(/\D/g, ''), 10);
          if (!isNaN(fretNum) && baseFreqs[strIdx]) {
            const noteFreq = baseFreqs[strIdx] * Math.pow(2, fretNum / 12);
            playSynthesizedNote(noteFreq, stepMs / 1000);
          }
        });
      }, delayMs);

      delayMs += stepMs;
    });
  };

  // Dynamic Live Playback sequence respecting note durations, tempos & live tab growth!
  const startPlayback = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    setIsPlaying(true);
    isPlayingRef.current = true;

    let mIdx = 0;
    let cIdx = 0;

    const playNextStep = () => {
      if (!isPlayingRef.current) return;

      const currentMeasures = measuresRef.current;
      if (!currentMeasures || currentMeasures.length === 0) {
        stopPlayback();
        return;
      }

      // Check if measure index passed current bounds
      if (mIdx >= currentMeasures.length) {
        if (isLoopingRef.current) {
          mIdx = 0;
          cIdx = 0;
        } else {
          stopPlayback();
          return;
        }
      }

      const measure = currentMeasures[mIdx];
      if (!measure) {
        if (isLoopingRef.current) {
          mIdx = 0;
          cIdx = 0;
          playbackTimerRef.current = setTimeout(playNextStep, 50);
        } else {
          stopPlayback();
        }
        return;
      }

      // Check column bounds
      if (cIdx >= measure.columns.length) {
        cIdx = 0;
        mIdx++;
        if (mIdx >= currentMeasures.length) {
          if (isLoopingRef.current) {
            mIdx = 0;
          } else {
            stopPlayback();
            return;
          }
        }
      }

      setPlaybackPos({ measure: mIdx, col: cIdx });

      const column = currentMeasures[mIdx]?.columns[cIdx];
      if (column) {
        const dType = column.duration || 'S';
        let beats = NOTE_DURATIONS[dType]?.beats || 0.25;
        if (column.isDotted) beats *= 1.5;
        if (column.isTriplet) beats *= (2 / 3);

        const currentBpm = bpmRef.current || 120;
        const stepDurationMs = (60 / currentBpm) * beats * 1000;
        const durationSec = stepDurationMs / 1000;

        const baseFreqs = STRING_BASE_FREQ[instrument].freqs;

        Object.entries(column.notes).forEach(([strIdxStr, val]) => {
          const strIdx = parseInt(strIdxStr, 10);
          const fretStr = String(val || '');
          const fretNum = parseInt(fretStr.replace(/\D/g, ''), 10);
          if (!isNaN(fretNum) && baseFreqs[strIdx]) {
            const noteFreq = baseFreqs[strIdx] * Math.pow(2, fretNum / 12);
            playSynthesizedNote(noteFreq, durationSec);
          }
        });

        cIdx++;
        playbackTimerRef.current = setTimeout(playNextStep, stepDurationMs);
      } else {
        cIdx = 0;
        mIdx++;
        playbackTimerRef.current = setTimeout(playNextStep, 50);
      }
    };

    playNextStep();
  };

  const stopPlayback = () => {
    if (playbackTimerRef.current) clearTimeout(playbackTimerRef.current as any);
    isPlayingRef.current = false;
    setIsPlaying(false);
    setPlaybackPos(null);
  };

  const copyAsciiTab = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(asciiText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = asciiText;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedStatus(true);
      setTimeout(() => setCopiedStatus(false), 2500);
    } catch (err) {
      console.warn('[Clipboard] Copy tab failed:', err);
    }
  };

  const downloadTabFile = () => {
    const blob = new Blob([asciiText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]/gi, '_')}.tab`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeCol = measures[activeMeasureIdx]?.columns[activeColIdx];

  // Filtered preset chords
  const filteredChords = PRESET_CHORDS.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(presetSearch.toLowerCase()) || c.category.toLowerCase().includes(presetSearch.toLowerCase());
    const matchesCat = selectedChordCat === 'All' || c.category === selectedChordCat;
    return matchesSearch && matchesCat;
  });

  // Filtered preset patterns
  const filteredPatterns = PRESET_PATTERNS.filter(p => {
    const isArp = activePresetTab === 'arpeggios' && p.category === 'Arpeggios';
    const isRhythm = activePresetTab === 'rhythms' && p.category === 'Muted Rhythms';
    const matchesSearch = p.name.toLowerCase().includes(presetSearch.toLowerCase()) || p.description.toLowerCase().includes(presetSearch.toLowerCase());
    return (isArp || isRhythm) && matchesSearch;
  });

  return (
    <div className={`w-full bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 text-slate-100 space-y-6 ${className}`}>
      {/* Top Title & Instrument Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-3 py-1 bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold text-xs rounded-full flex items-center gap-1.5">
              <Guitar className="w-3.5 h-3.5" />
              Tablature Writer & Rhythm Studio
            </span>
            <span className="px-2.5 py-1 bg-slate-800 text-slate-300 font-mono text-xs rounded-full border border-slate-700">
              {currentStrings.length}-String {instrument.startsWith('bass') ? 'Bass' : 'Guitar'}
            </span>
          </div>
          <h3 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3 py-1 text-slate-100 font-bold text-lg w-full max-w-sm outline-none"
              placeholder="Song Title"
            />
          </h3>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={startPlayback}
            className={`px-4 py-2 rounded-xl text-xs font-bold shadow-lg flex items-center gap-2 transition cursor-pointer ${
              isPlaying
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950'
            }`}
          >
            {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
            <span>{isPlaying ? 'Stop Audio' : 'Play Synth Audio'}</span>
          </button>

          <button
            onClick={() => setEditorMode(editorMode === 'visual' ? 'ascii' : 'visual')}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>{editorMode === 'visual' ? 'Raw ASCII' : 'Visual Grid'}</span>
          </button>

          <button
            onClick={copyAsciiTab}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
          >
            {copiedStatus ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            <span>{copiedStatus ? 'Copied!' : 'Copy Tab'}</span>
          </button>

          <button
            onClick={downloadTabFile}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Export .TAB</span>
          </button>

          {onSaveTab && (
            <button
              onClick={() => onSaveTab(asciiText)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Attach to Track</span>
            </button>
          )}
        </div>
      </div>

      {/* Global Project Settings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Instrument</label>
          <select
            value={instrument}
            onChange={e => handleInstrumentChange(e.target.value as InstrumentType)}
            className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none"
          >
            <option value="guitar6">Guitar (6-String)</option>
            <option value="guitar7">Guitar (7-String)</option>
            <option value="bass4">Bass (4-String)</option>
            <option value="bass5">Bass (5-String)</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Tuning Preset</label>
          <select
            value={tuning}
            onChange={e => setTuning(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none"
          >
            {TUNINGS_PRESETS[instrument].map((t, idx) => (
              <option key={idx} value={t.name}>{t.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Tempo (BPM)</label>
          <input
            type="number"
            min={40}
            max={260}
            value={bpm}
            onChange={e => setBpm(parseInt(e.target.value, 10) || 120)}
            className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold outline-none"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Time Signature</label>
          <select
            value={globalTimeSignature}
            onChange={e => {
              setGlobalTimeSignature(e.target.value);
              setMeasures(prev => prev.map(m => ({ ...m, timeSignature: e.target.value })));
            }}
            className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-amber-300 font-bold rounded-xl px-3 py-2 text-xs outline-none"
          >
            {TIME_SIGNATURE_OPTIONS.map((ts) => (
              <option key={ts} value={ts}>{ts}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Artist / Writer</label>
          <input
            type="text"
            value={artist}
            onChange={e => setArtist(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none"
            placeholder="Artist Name"
          />
        </div>
      </div>

      {/* REAL-TIME PREVIEW PLAYER & SYNTH TONE CONSOLE */}
      {editorMode === 'visual' && (
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-amber-500/40 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950 rounded-xl shadow-md font-bold">
                <Volume2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                    Tab Preview Player & Live Sound Engine
                  </span>
                  {isPlaying ? (
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 font-extrabold text-[10px] rounded-full border border-emerald-500/30 animate-pulse flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
                      PLAYING LIVE
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-400 font-bold text-[10px] rounded-full border border-slate-700">
                      PAUSED / READY
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300">
                  Plays audible guitar or bass sounds matching your tab in real time. Auto-expands as your tab grows!
                </p>
              </div>
            </div>

            {/* Quick Status Stats */}
            <div className="flex items-center gap-3 text-xs font-mono">
              <div className="px-3 py-1.5 bg-slate-900/90 border border-slate-800 rounded-xl text-slate-300">
                <span className="text-slate-500">Bars:</span> <strong className="text-amber-400">{measures.length}</strong>
              </div>
              <div className="px-3 py-1.5 bg-slate-900/90 border border-slate-800 rounded-xl text-slate-300">
                <span className="text-slate-500">Total Steps:</span> <strong className="text-amber-400">{measures.reduce((acc, m) => acc + m.columns.length, 0)}</strong>
              </div>
              <div className="px-3 py-1.5 bg-slate-900/90 border border-slate-800 rounded-xl text-slate-300">
                <span className="text-slate-500">Current Pos:</span> <strong className="text-emerald-400">{playbackPos ? `Bar ${playbackPos.measure + 1}:${playbackPos.col + 1}` : 'Start'}</strong>
              </div>
            </div>
          </div>

          {/* Controls & Tone Selector Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
            {/* Play Button & Mode Toggles */}
            <div className="lg:col-span-5 flex flex-wrap items-center gap-2">
              <button
                onClick={startPlayback}
                className={`px-5 py-2.5 rounded-xl text-xs font-black shadow-lg flex items-center gap-2 transition cursor-pointer shrink-0 ${
                  isPlaying
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950'
                    : 'bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-amber-950'
                }`}
              >
                {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{isPlaying ? 'Pause Preview' : 'Play Live Tab'}</span>
              </button>

              <button
                onClick={() => setAutoPlayAsTabGrows(!autoPlayAsTabGrows)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer border flex items-center gap-1.5 ${
                  autoPlayAsTabGrows
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
                title="Automatically loop new notes & bars as the tab grows in size"
              >
                <Zap className={`w-3.5 h-3.5 ${autoPlayAsTabGrows ? 'text-amber-400 fill-current' : ''}`} />
                <span>Auto-Follow Tab</span>
              </button>

              <button
                onClick={() => setIsLooping(!isLooping)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer border flex items-center gap-1.5 ${
                  isLooping
                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-sm'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
                title="Loop tab continuously from start to finish"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isLooping ? 'text-purple-400' : ''}`} />
                <span>Loop Mode</span>
              </button>
            </div>

            {/* Timbre / Tone Preset Selector */}
            <div className="lg:col-span-4 flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setSoundTone('acoustic')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer text-center ${
                  soundTone === 'acoustic'
                    ? 'bg-amber-500 text-slate-950 font-black shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🎸 Acoustic
              </button>
              <button
                onClick={() => setSoundTone('electric')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer text-center ${
                  soundTone === 'electric'
                    ? 'bg-amber-500 text-slate-950 font-black shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ⚡ Electric
              </button>
              <button
                onClick={() => setSoundTone('slapBass')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer text-center ${
                  soundTone === 'slapBass'
                    ? 'bg-amber-500 text-slate-950 font-black shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🎸 Slap Bass
              </button>
              <button
                onClick={() => setSoundTone('warmBass')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer text-center ${
                  soundTone === 'warmBass'
                    ? 'bg-amber-500 text-slate-950 font-black shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🔊 Warm Bass
              </button>
            </div>

            {/* Volume & Mute Controls */}
            <div className="lg:col-span-3 flex items-center gap-3 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="text-slate-400 hover:text-amber-400 transition cursor-pointer"
                title={isMuted ? 'Unmute Preview Audio' : 'Mute Preview Audio'}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : masterVolume}
                onChange={e => {
                  setMasterVolume(parseFloat(e.target.value));
                  if (isMuted) setIsMuted(false);
                }}
                className="w-full accent-amber-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
              <span className="text-[10px] font-mono text-slate-400 w-8 text-right">
                {isMuted ? 'Mute' : `${Math.round(masterVolume * 100)}%`}
              </span>
            </div>
          </div>

          {/* Animated Beat Light Bar Matrix */}
          <div className="pt-1">
            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1 font-mono">
              <span>Step Beat Light Matrix (Bar {playbackPos ? playbackPos.measure + 1 : 1}):</span>
              <span>BPM: {bpm} | {globalTimeSignature}</span>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {(measures[playbackPos?.measure || 0]?.columns || measures[0]?.columns || []).map((col, cIdx) => {
                const isActive = playbackPos?.col === cIdx;
                const hasNotes = Object.keys(col.notes).length > 0;

                return (
                  <div
                    key={cIdx}
                    onClick={() => {
                      setActiveMeasureIdx(playbackPos?.measure || 0);
                      setActiveColIdx(cIdx);
                    }}
                    className={`h-3 flex-1 min-w-[12px] rounded-sm transition-all duration-75 cursor-pointer ${
                      isActive
                        ? 'bg-amber-400 shadow-md shadow-amber-500/50 scale-y-125'
                        : hasNotes
                        ? 'bg-purple-600/60 hover:bg-purple-500/80'
                        : 'bg-slate-800/80 hover:bg-slate-700'
                    }`}
                    title={`Step ${cIdx + 1}: ${col.duration} duration (${Object.keys(col.notes).length} notes)`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* NOTE DURATION & TIMING TOOLBAR */}
      {editorMode === 'visual' && (
        <div className="bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3 sm:p-4 space-y-3 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                Note Duration & Rhythm Controls
              </span>
              <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                Active: {NOTE_DURATIONS[activeCol?.duration || selectedDuration].name}
              </span>
            </div>

            <div className="text-[11px] text-slate-400 italic">
              Click a note duration to assign to the active column or key (W, H, Q, E, S, T)
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Note Duration Buttons */}
            {(Object.keys(NOTE_DURATIONS) as NoteDurationType[]).map((durKey) => {
              const durInfo = NOTE_DURATIONS[durKey];
              const isActive = (activeCol?.duration || selectedDuration) === durKey;

              return (
                <button
                  key={durKey}
                  onClick={() => setColumnDuration(durKey)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border-slate-800'
                  }`}
                  title={`${durInfo.name} - Key '${durKey}'`}
                >
                  <span className="text-base leading-none font-serif">{durInfo.symbol}</span>
                  <span className="font-mono text-xs">{durKey}</span>
                  <span className="text-[10px] opacity-75">({durInfo.beats}b)</span>
                </button>
              );
            })}

            {/* Dotted Toggle */}
            <button
              onClick={() => {
                const newDot = !(activeCol?.isDotted ?? isDottedMode);
                setIsDottedMode(newDot);
                setColumnDuration(activeCol?.duration || selectedDuration, newDot, activeCol?.isTriplet ?? isTripletMode);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer border flex items-center gap-1.5 ${
                (activeCol?.isDotted ?? isDottedMode)
                  ? 'bg-purple-600 text-white border-purple-400 shadow-md'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 border-slate-800'
              }`}
              title="Dotted Note (+50% duration)"
            >
              <span className="text-base font-black leading-none">•</span>
              <span>Dotted (.)</span>
            </button>

            {/* Triplet Toggle */}
            <button
              onClick={() => {
                const newTrip = !(activeCol?.isTriplet ?? isTripletMode);
                setIsTripletMode(newTrip);
                setColumnDuration(activeCol?.duration || selectedDuration, activeCol?.isDotted ?? isDottedMode, newTrip);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer border flex items-center gap-1.5 ${
                (activeCol?.isTriplet ?? isTripletMode)
                  ? 'bg-blue-600 text-white border-blue-400 shadow-md'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 border-slate-800'
              }`}
              title="Triplet Feel (3 notes in time of 2)"
            >
              <span className="font-black text-xs">3</span>
              <span>Triplet</span>
            </button>
          </div>
        </div>
      )}

      {/* PRESETS LIBRARY PANEL: Preset Chords, Arpeggios & Muted Rhythms */}
      {editorMode === 'visual' && (
        <div className="bg-slate-950/90 border border-purple-500/30 rounded-2xl p-4 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-400" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-100">
                Preset Library & Quick Builders
              </span>
            </div>

            {/* Subtabs for Presets */}
            <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setActivePresetTab('chords')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activePresetTab === 'chords'
                    ? 'bg-purple-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Preset Chords
              </button>
              <button
                onClick={() => setActivePresetTab('arpeggios')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activePresetTab === 'arpeggios'
                    ? 'bg-purple-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Preset Arpeggios
              </button>
              <button
                onClick={() => setActivePresetTab('rhythms')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activePresetTab === 'rhythms'
                    ? 'bg-purple-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Muted Rhythms
              </button>
            </div>
          </div>

          {/* Preset Chords View */}
          {activePresetTab === 'chords' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {['All', 'Open Chords', 'Power Chords', 'Jazz & 7ths', 'Bass Shapes'].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedChordCat(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        selectedChordCat === cat
                          ? 'bg-amber-500 text-slate-950 font-black'
                          : 'bg-slate-900 text-slate-400 hover:bg-slate-800 border border-slate-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search chords..."
                    value={presetSearch}
                    onChange={e => setPresetSearch(e.target.value)}
                    className="bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl pl-8 pr-3 py-1 text-xs text-slate-200 outline-none w-36"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
                {filteredChords.map(chord => (
                  <div
                    key={chord.id}
                    onClick={() => handleInsertChordPreset(chord)}
                    className="bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-500/50 rounded-xl p-2.5 transition cursor-pointer flex flex-col justify-between group shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-amber-300 group-hover:text-amber-400">{chord.name}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            previewChordAudio(chord.notes);
                          }}
                          className="text-slate-500 hover:text-amber-400 transition"
                          title="Preview Audio"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 truncate">
                        {Object.entries(chord.notes).map(([s, f]) => `S${s}:${f}`).join(' ')}
                      </div>
                    </div>
                    <div className="mt-2 text-[10px] text-purple-400 font-bold flex items-center justify-between">
                      <span>+ Insert Chord</span>
                      <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Preset Arpeggios & Muted Rhythms View */}
          {(activePresetTab === 'arpeggios' || activePresetTab === 'rhythms') && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredPatterns.map(pattern => (
                  <div
                    key={pattern.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-bold text-xs text-amber-300 flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-amber-400" />
                          {pattern.name}
                        </h4>
                        <span className="px-2 py-0.5 bg-purple-500/10 text-purple-300 font-mono text-[10px] rounded-full border border-purple-500/20">
                          {pattern.columns.length} Steps
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{pattern.description}</p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                      <button
                        onClick={() => previewPatternAudio(pattern.columns)}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold rounded-xl border border-slate-700 flex items-center gap-1 transition cursor-pointer"
                        title="Listen to preview"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        onClick={() => handleApplyPatternPreset(pattern, 'replace_measure')}
                        className="px-2.5 py-1.5 bg-purple-900/40 hover:bg-purple-800/60 text-purple-200 text-[11px] font-bold rounded-xl border border-purple-700/50 flex items-center gap-1 transition cursor-pointer"
                        title="Overwrite active bar with pattern"
                      >
                        <Sliders className="w-3.5 h-3.5 text-purple-400" />
                        <span>Apply to Current Bar</span>
                      </button>

                      <button
                        onClick={() => handleApplyPatternPreset(pattern, 'add_measure')}
                        className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold rounded-xl shadow flex items-center gap-1 transition cursor-pointer ml-auto"
                        title="Append as a new measure"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ Add Bar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Symbol & Fret Insert Shortcut Bar */}
      {editorMode === 'visual' && (
        <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Quick Insert Frets & Techniques:
          </span>
          {['0', '1', '2', '3', '4', '5', '7', '9', '12', 'h', 'p', '/', '\\', 'b', 'x'].map(sym => (
            <button
              key={sym}
              onClick={() => { setCellNote(sym); moveCursor('right'); }}
              className="px-2.5 py-1 bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-amber-300 font-mono font-bold text-xs rounded-lg border border-slate-800 transition cursor-pointer"
            >
              {sym}
            </button>
          ))}
          <button
            onClick={() => setCellNote('')}
            className="px-2.5 py-1 bg-slate-900 hover:bg-rose-500 hover:text-white text-rose-400 font-mono font-bold text-xs rounded-lg border border-slate-800 transition cursor-pointer ml-auto"
          >
            Clear Note
          </button>
        </div>
      )}

      {/* Editor Main Content Area */}
      {editorMode === 'visual' ? (
        <div className="space-y-6">
          {measures.map((m, mIdx) => (
            <div key={m.id} className="relative bg-slate-950/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-inner">
              {/* Measure Header & Subdivide Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-900">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-extrabold text-amber-400 flex items-center gap-2">
                    <span>Measure {mIdx + 1}</span>
                    <span className="text-slate-600">|</span>
                    <select
                      value={m.timeSignature || globalTimeSignature}
                      onChange={e => handleTimeSigChange(mIdx, e.target.value)}
                      className="bg-slate-900 border border-slate-800 text-amber-300 font-mono font-bold rounded-lg px-2 py-0.5 text-xs outline-none"
                    >
                      {TIME_SIGNATURE_OPTIONS.map(ts => (
                        <option key={ts} value={ts}>{ts}</option>
                      ))}
                    </select>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 font-bold uppercase">Subdivide Bar:</span>
                  <button
                    onClick={() => handleSubdivideMeasure(mIdx, '4th')}
                    className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 font-mono text-[11px] rounded-lg border border-slate-800 transition cursor-pointer"
                    title="Subdivide bar into 4 Quarter Notes"
                  >
                    4 Quarter Notes
                  </button>
                  <button
                    onClick={() => handleSubdivideMeasure(mIdx, '8th')}
                    className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 font-mono text-[11px] rounded-lg border border-slate-800 transition cursor-pointer"
                    title="Subdivide bar into 8 Eighth Notes"
                  >
                    8 Eighth Notes
                  </button>
                  <button
                    onClick={() => handleSubdivideMeasure(mIdx, '16th')}
                    className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 font-mono text-[11px] rounded-lg border border-slate-800 transition cursor-pointer"
                    title="Subdivide bar into 16 Sixteenth Notes"
                  >
                    16 Sixteenths
                  </button>

                  <button
                    onClick={() => handleDeleteMeasure(mIdx)}
                    disabled={measures.length <= 1}
                    className="p-1.5 text-slate-500 hover:text-rose-400 disabled:opacity-30 transition cursor-pointer ml-2"
                    title="Delete Measure"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Tab Grid Lines & Rhythm Track */}
              <div className="overflow-x-auto py-2">
                <div className="inline-block min-w-full">
                  {/* RHYTHM DURATION TRACK ROW */}
                  <div className="flex items-center h-8 mb-1">
                    <div className="w-12 shrink-0 font-mono font-extrabold text-[10px] uppercase text-amber-400 flex items-center justify-center select-none">
                      Rhythm
                    </div>
                    <div className="flex items-center gap-1.5 pl-2">
                      {m.columns.map((col, cIdx) => {
                        const isColActive = activeMeasureIdx === mIdx && activeColIdx === cIdx;
                        const dType = col.duration || 'S';
                        const dot = col.isDotted ? '.' : '';
                        const trip = col.isTriplet ? '3' : '';

                        return (
                          <div
                            key={`rhythm-${col.id}`}
                            onClick={() => {
                              setActiveMeasureIdx(mIdx);
                              setActiveColIdx(cIdx);
                            }}
                            className={`w-7 h-6 font-mono text-[10px] font-bold rounded-t-md flex items-center justify-center transition cursor-pointer select-none border-t border-x ${
                              isColActive
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-slate-900/80 text-amber-300/80 border-slate-800 hover:bg-slate-800'
                            }`}
                            title={`Note Duration: ${NOTE_DURATIONS[dType]?.name}`}
                          >
                            <span>{dType}{dot}{trip}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* GUITAR / BASS STRINGS */}
                  {currentStrings.map((strName, strIdx) => (
                    <div key={strIdx} className="flex items-center h-8 relative group">
                      {/* String Label */}
                      <div className="w-12 shrink-0 font-mono font-bold text-xs text-amber-300/90 flex items-center justify-center select-none">
                        {strName}
                      </div>

                      {/* String Line Behind */}
                      <div className="absolute left-12 right-0 top-1/2 -translate-y-1/2 h-[1px] bg-slate-700/80 pointer-events-none" />

                      {/* Columns / Fret Cells */}
                      <div className="flex items-center gap-1.5 pl-2 relative z-10">
                        {m.columns.map((col, cIdx) => {
                          const isSelected = activeMeasureIdx === mIdx && activeColIdx === cIdx && activeStringIdx === strIdx;
                          const isPlaybackActive = playbackPos?.measure === mIdx && playbackPos?.col === cIdx;
                          const val = col.notes[strIdx] || '';

                          return (
                            <div
                              key={col.id}
                              onClick={() => {
                                setActiveMeasureIdx(mIdx);
                                setActiveColIdx(cIdx);
                                setActiveStringIdx(strIdx);
                              }}
                              className={`w-7 h-7 font-mono font-bold text-xs rounded-md flex items-center justify-center transition cursor-pointer select-none ${
                                isPlaybackActive
                                  ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300 scale-110 z-20'
                                  : isSelected
                                  ? 'bg-purple-600 text-white ring-2 ring-purple-400 shadow-md shadow-purple-950 z-20'
                                  : val
                                  ? 'bg-slate-900 text-emerald-300 border border-slate-700'
                                  : 'bg-slate-950/60 text-slate-600 hover:bg-slate-800/80'
                              }`}
                            >
                              {val || '-'}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}

          {/* Add Measure Button */}
          <button
            onClick={handleAddMeasure}
            className="w-full py-3 bg-slate-950 hover:bg-slate-900 border border-dashed border-slate-800 hover:border-amber-500/50 rounded-2xl text-amber-400 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Measure / Bar</span>
          </button>
        </div>
      ) : (
        /* Raw ASCII Text Mode */
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Directly edit or copy-paste ASCII tablature notation (Includes Rhythm Track Row):</span>
            <span className="font-mono text-amber-400">Formatted Monospace</span>
          </div>

          <textarea
            value={asciiText}
            onChange={e => setAsciiText(e.target.value)}
            rows={20}
            className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 font-mono text-xs text-emerald-300/90 leading-relaxed outline-none focus:border-amber-500 shadow-inner"
          />
        </div>
      )}

      {/* Instructions footer */}
      <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 text-xs text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong>Keyboard Controls:</strong> Arrow Keys to move cursor • Digits (0-24) for frets • <strong>W, H, Q, E, S, T</strong> for note durations • <strong>Period (.)</strong> for dotted notes • Backspace to clear.
          </span>
        </div>
      </div>
    </div>
  );
};
