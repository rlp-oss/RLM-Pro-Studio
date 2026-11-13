import React, { useState, useMemo, useEffect } from 'react';
import { 
  Radio, 
  Sparkles, 
  Layers, 
  RefreshCw, 
  Play, 
  Music, 
  ChevronRight, 
  Clock, 
  Flame, 
  CheckCircle2, 
  Sliders, 
  Volume2, 
  Disc, 
  Zap,
  Mic,
  ShieldCheck,
  Users,
  DollarSign
} from 'lucide-react';
import { Project, Duration, LyricsOption, BandProfile } from '../../types';
import { BulkCatalogConfig, BulkCatalogTrackBlueprint } from './BulkCatalogGeneratorModal';
import { LyriaModelSelectorDropdown } from './LyriaModelSelectorDropdown';
import { 
  getStoredBandProfiles, 
  PUBLISHING_LABEL,
  getOrCreateBandProfileForSong,
  SONG_MOOD_PRESETS,
  LYRIC_FLOW_PRESETS,
  ALBUM_CUE_SETS
} from '../services/bandProfileService';
import { 
  getCostSettings, 
  getSpendMetrics, 
  AUDIO_GENERATION_COST, 
  ALBUM_ART_GENERATION_COST 
} from '../services/costTrackerService';

export interface StationPreset {
  id: string;
  name: string;
  emoji: string;
  badge: string;
  description: string;
  vibe: string;
  defaultBpmRange: [number, number];
  keys: string[];
  instrumentsPool: string[];
  vocalStyles: {
    style: string;
    gender: 'female' | 'male' | 'duet' | 'rap' | 'instrumental';
  }[];
  songRoles: string[];
}

export const STATION_PRESETS: StationPreset[] = [
  {
    id: 'thrash_metal',
    name: '80s/90s Thrash Speed Metal',
    emoji: '⚡',
    badge: 'Thrash Classics',
    description: 'Fast palm-muted riff gallops, shredding dual-guitar solos, double-bass thunder, and aggressive vocals in the vein of Anthrax, Testament, Slayer, and Megadeth.',
    vibe: 'High-octane Bay Area and East Coast thrash metal with lightning tempo, crunchy Marshall/Mesa tube amp distortion, aggressive gang shout choruses, and ferocious guitar leads. Zero modern metalcore pop polish.',
    defaultBpmRange: [180, 225],
    keys: ['E Minor', 'D Minor', 'A Minor', 'C Minor', 'F# Minor', 'B Minor'],
    instrumentsPool: [
      'High-gain 16th-note palm-muted downpicked rhythm guitar (Marshall JCM800 crunch)',
      'Blistering pentatonic/modal dual-lead guitar shred solos with whammy divebombs',
      'Punchy overdriven picked bass guitar (Cliff Burton / Frank Bello attack)',
      'High-speed double-bass acoustic drum kit with razor-sharp snare snap',
      'Aggressive china and crash cymbal accents',
      'Thrash polka beat & skank beat drum patterns',
      'Tight syncopated stop-start rhythm riffs'
    ],
    vocalStyles: [
      { style: 'Aggressive snarling thrash metal shouted lead with melodic bite (Joey Belladonna / Chuck Billy style)', gender: 'male' },
      { style: 'Ferocious high-energy screamed vocals with gravelly rasp and gang-vocal shout-alongs', gender: 'male' },
      { style: 'Raw aggressive female metal scream and gritty melodic chest belts', gender: 'female' },
      { style: 'Fast rhythmic thrash delivery with attitude and roaring chorus hooks', gender: 'male' }
    ],
    songRoles: [
      'Fast Opening Thrash Anthem',
      'Galloping Speed Metal Attack',
      'Mosh Pit Breakdown Track',
      'Blistering Dual-Guitar Shred Epic',
      'Dark Apocalyptic Metal Opus',
      'Fast Skank-Beat Headbanger',
      'Relentless Double-Bass Single',
      'Gang-Vocal Shout-Along Track',
      'Technical Thrash Showcase',
      'Closing Frenzy Outro'
    ]
  },
  {
    id: 'heartland_country',
    name: 'Heartland Country & Americana',
    emoji: '🤠',
    badge: 'Station Favorite',
    description: 'Acoustic fingerpicking, soulful grit, soaring choruses, and heartfelt storytelling for country stations.',
    vibe: 'Authentic modern country radio with rich acoustic guitars, pedal steel, punchy drum kits, and memorable hook melodies.',
    defaultBpmRange: [88, 136],
    keys: ['G Major', 'D Major', 'A Major', 'E Major', 'C Major', 'B Minor'],
    instrumentsPool: [
      'Acoustic dreadnought guitar',
      'Overdriven Telecaster electric fills',
      'Warm upright bass',
      'Organic punchy drum kit',
      'Crying pedal steel guitar',
      'Warm Hammond B3 organ',
      'Resonator dobro riffs',
      'Country fiddle flourishes'
    ],
    vocalStyles: [
      { style: 'Warm Southern male baritone with heartfelt raspy grit', gender: 'male' },
      { style: 'Bright soulful female vocal with emotional country twang', gender: 'female' },
      { style: 'Harmonious male/female duet with rich third-interval harmonies', gender: 'duet' },
      { style: 'Passionate lead vocal with soaring high-energy chorus belts', gender: 'male' }
    ],
    songRoles: [
      'Opening Station Anthem',
      'Highway Drive Hook',
      'Heartbreak Ballad',
      'Upbeat Honky-Tonk Jam',
      'Mid-Tempo Story Song',
      'Acoustic Sunset Melody',
      'Lead Radio Single',
      'Weekend Party Track',
      'Late-Night Soulful Reflection',
      'Closing Roadtrip Outro'
    ]
  },
  {
    id: 'synthwave_retro',
    name: '80s Retro Synthwave & Cyber',
    emoji: '🌆',
    badge: 'Night Drive',
    description: 'Pumping analog synthesizers, neon arpeggios, and driving retro kicks for nighttime cyberpunk streams.',
    vibe: 'Cinematic 80s synth-pop and retrowave with lush Juno pads, gated reverb snares, and nostalgic melodies.',
    defaultBpmRange: [105, 128],
    keys: ['D Minor', 'A Minor', 'F Major', 'G Minor', 'E Minor', 'C Minor'],
    instrumentsPool: [
      'Analog polyphonic synthesizer pads',
      'Pumping sidechained bassline',
      'LinnDrum gated reverb snare & punchy kick',
      'Shimmering arpeggiated synth leads',
      'Vintage vocoder textures',
      '80s chorus-drenched electric rhythm guitar',
      'FM synth brass stabs',
      'Tape-saturated melodic bell chime'
    ],
    vocalStyles: [
      { style: 'Smooth nostalgic male vocal drenched in warm plate reverb', gender: 'male' },
      { style: 'Ethereal airy female vocal with synth-pop precision', gender: 'female' },
      { style: 'Moody retro duet with robotic vocoder counter-melodies', gender: 'duet' },
      { style: 'High-energy cyberpunk vocal with modern radio compression', gender: 'female' }
    ],
    songRoles: [
      'Neon Sunset Intro',
      'Highway Night Cruiser',
      'Midnight Cyber Club',
      'Retro Futuristic Hook',
      'Dark Arcade Chase',
      'Melodic Synth Romance',
      'Peak Hour Neon Anthem',
      'Dreamwave Ambient Interlude',
      'Laser City Lead Single',
      'Sunrise Resolution Outro'
    ]
  },
  {
    id: 'lofi_lounge',
    name: 'Late Night Lo-Fi Lounge',
    emoji: '☕',
    badge: 'Chill Radio',
    description: 'Mellow vinyl crackle, soulful Rhodes chords, smooth jazz basslines, and relaxing vibes.',
    vibe: 'Laid-back lo-fi chillhop with warm tape warble, relaxing coffeehouse atmosphere, and subtle melodic hooks.',
    defaultBpmRange: [74, 92],
    keys: ['Eb Major', 'Bb Major', 'F Major', 'Ab Major', 'C Minor', 'G Minor'],
    instrumentsPool: [
      'Fender Rhodes electric piano with tremolo',
      'Mellow upright double bass',
      'Boom-bap lo-fi acoustic drum loop with vinyl crackle',
      'Nylon-string classical guitar accents',
      'Muted trumpet and jazz saxophone licks',
      'Warm tape-saturated synth pads',
      'Rainfall ambience and coffeehouse textures'
    ],
    vocalStyles: [
      { style: 'Intimate whispered female vocal with warm breathy timbre', gender: 'female' },
      { style: 'Smooth soulful male tenor vocal with jazz phrasing', gender: 'male' },
      { style: 'Instrumental chill beats with chopped vocal snippet hooks', gender: 'instrumental' },
      { style: 'Melodic spoken-word storytelling over warm grooves', gender: 'male' }
    ],
    songRoles: [
      'Midnight Coffeehouse Opener',
      'Rainy Windowpane Beat',
      'Study & Focus Groove',
      'Lofi Sunset Melancholy',
      'Smooth Jazz Sax Interlude',
      'Bedtime Ambient Lullaby',
      'Vinyl Soul Hook',
      'Quiet City Night Stroll'
    ]
  },
  {
    id: 'indie_alt_pop',
    name: 'Modern Indie Rock & Alt-Pop',
    emoji: '🎸',
    badge: 'Festival Flow',
    description: 'Jangle guitars, punchy dynamic drums, melodic driving basslines, and authentic raw emotional vocals.',
    vibe: 'Indie festival anthems, garage rock energy, and driving roadtrip rhythms.',
    defaultBpmRange: [115, 142],
    keys: ['E Major', 'A Major', 'D Major', 'B Minor', 'F# Minor', 'C# Minor'],
    instrumentsPool: [
      'Jangle Fender Stratocaster rhythm guitar',
      'Fuzz overdrive guitar leads',
      'Punchy dynamic live acoustic drum kit',
      'Groovy melodic bass guitar riffs',
      'Indie organ and analog synth textures',
      'Tambourine and handclap rhythm accents'
    ],
    vocalStyles: [
      { style: 'Passionate indie male lead with expressive melodic range', gender: 'male' },
      { style: 'Cool alternative female vocal with raw emotional delivery', gender: 'female' },
      { style: 'Energetic dual vocal harmonies with indie spirit', gender: 'duet' },
      { style: 'Driving rock lead vocal with soaring falsetto chorus peak', gender: 'male' }
    ],
    songRoles: [
      'High-Energy Garage Opener',
      'Jangle-Pop Radio Single',
      'Driving Indie Anthem',
      'Moody Evening Reflection',
      'Fuzz-Guitar Rocker',
      'Acoustic Campfire Melody',
      'Indie Festival Showstopper',
      'Midnight Melodic Drive'
    ]
  },
  {
    id: 'hiphop_trap',
    name: 'Modern Hip-Hop & Trap',
    emoji: '🔥',
    badge: 'Urban Chart',
    description: 'Booming 808 bass, crisp rolling hi-hats, atmospheric sample flips, and infectious melodic hooks.',
    vibe: 'Contemporary hip-hop and trap radio with punchy drums, dark minor melodies, and clean radio master fidelity.',
    defaultBpmRange: [120, 150],
    keys: ['C# Minor', 'F Minor', 'G# Minor', 'D# Minor', 'A# Minor', 'E Minor'],
    instrumentsPool: [
      'Heavy tuned 808 sub-bass glides',
      'Crisp rolling triplet hi-hats & rimshots',
      'Hard-hitting layered punch snare',
      'Dark sampled grand piano chords',
      'Reverse atmospheric synth textures',
      'Bells and plucked melodic counterpoints'
    ],
    vocalStyles: [
      { style: 'Smooth melodic auto-tuned male hook with dynamic flow', gender: 'male' },
      { style: 'Confident female rap & melodic singing vocal delivery', gender: 'female' },
      { style: 'Punchy male cadence with rapid rhythmic syncopation', gender: 'rap' },
      { style: 'Lush R&B melodic vocal hook over heavy trap beats', gender: 'female' }
    ],
    songRoles: [
      'Heavy Bass Station Opener',
      'Rolling Trap Banger',
      'Melodic Late Night Single',
      'Fast-Paced Lyric Showcase',
      'Moody Piano Trap Hook',
      'Smooth R&B Trap Fusion',
      'Peak Energy Radio Sensation',
      'Atmospheric Street Anthem'
    ]
  }
];

interface StationBatchBuilderProps {
  projects: Project[];
  activeProjectId: string;
  onQueueBulkCatalog: (config: BulkCatalogConfig) => Promise<void>;
  selectedLyriaModelId?: string;
  onSelectLyriaModelId?: (modelId: string) => void;
  isQueueBusy: boolean;
  pendingQueueCount: number;
  onSwitchToRadio?: () => void;
}

export const StationBatchBuilder: React.FC<StationBatchBuilderProps> = ({
  projects,
  activeProjectId,
  onQueueBulkCatalog,
  selectedLyriaModelId = 'lyria-3.5',
  onSelectLyriaModelId,
  isQueueBusy,
  pendingQueueCount,
  onSwitchToRadio
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('heartland_country');
  const [catalogTitle, setCatalogTitle] = useState<string>('Heartland Radio Hour: Volume 1');
  const [customStationConcept, setCustomStationConcept] = useState<string>('');
  const [duration, setDuration] = useState<Duration>(() => {
    return selectedLyriaModelId === 'lyria-3-clip-preview' ? 'Clip (30s)' : 'Pro';
  });
  const [batchSize, setBatchSize] = useState<number>(3);
  const [lyricsOption, setLyricsOption] = useState<LyricsOption>('Auto');
  const [isGenerating, setIsGenerating] = useState(false);

  // Band Profile, Song Mood & Lyric Flow selections
  const [storedBands, setStoredBands] = useState<BandProfile[]>([]);
  const [selectedBand, setSelectedBand] = useState<BandProfile | null>(null);
  const [selectedMoodId, setSelectedMoodId] = useState<string>('uplifting_euphoric');
  const [selectedFlowId, setSelectedFlowId] = useState<string>('melodic_rhyme_hooks');

  const spendMetrics = getSpendMetrics();
  const costSettings = getCostSettings();

  useEffect(() => {
    const bands = getStoredBandProfiles();
    setStoredBands(bands);
    if (bands.length > 0 && !selectedBand) {
      setSelectedBand(bands[0]);
    }
  }, []);

  useEffect(() => {
    if (selectedLyriaModelId === 'lyria-3.5' || selectedLyriaModelId === 'lyria-3-pro-preview') {
      setDuration('Pro');
    } else if (selectedLyriaModelId === 'lyria-3-clip-preview') {
      setDuration('Clip (30s)');
    }
  }, [selectedLyriaModelId]);

  const selectedPreset = useMemo(() => {
    return STATION_PRESETS.find(p => p.id === selectedPresetId) || STATION_PRESETS[0];
  }, [selectedPresetId]);

  const currentMood = SONG_MOOD_PRESETS.find(m => m.id === selectedMoodId) || SONG_MOOD_PRESETS[0];
  const currentFlow = LYRIC_FLOW_PRESETS.find(f => f.id === selectedFlowId) || LYRIC_FLOW_PRESETS[0];

  const handleSelectPreset = (preset: StationPreset) => {
    setSelectedPresetId(preset.id);
    setCatalogTitle(`${preset.name.split('&')[0].trim()} Broadcast: Vol. 1`);
  };

  // Generate blueprints dynamic with 3-song batch limit
  const generatedBlueprints: BulkCatalogTrackBlueprint[] = useMemo(() => {
    const activeBatchCount = Math.min(3, Math.max(1, batchSize));
    const roles = selectedPreset.songRoles.slice(0, activeBatchCount);
    const bpmMin = selectedPreset.defaultBpmRange[0];
    const bpmMax = selectedPreset.defaultBpmRange[1];
    const keys = selectedPreset.keys;
    const instruments = selectedPreset.instrumentsPool;
    const vocals = selectedPreset.vocalStyles;

    return roles.map((role, idx) => {
      const trackNumber = idx + 1;
      const bpmProgression = [
        bpmMin + 10,
        bpmMin + 18,
        bpmMax,
      ];
      const bpm = Math.min(bpmMax, Math.max(bpmMin, bpmProgression[idx] || 120));
      const key = keys[idx % keys.length];
      const vocalChoice = vocals[idx % vocals.length];
      
      let trackInstruments = [
        instruments[idx % instruments.length],
        instruments[(idx + 2) % instruments.length],
        instruments[(idx + 4) % instruments.length]
      ].filter(Boolean);

      let vocalStyleStr = vocalChoice.style;
      let vocalGenderStr = vocalChoice.gender;
      let genreName = selectedPreset.name;

      if (selectedBand) {
        genreName = selectedBand.genre;
        vocalStyleStr = `${selectedBand.name}: ${selectedBand.vocalStyle}`;
        vocalGenderStr = (selectedBand.vocalGender.toLowerCase() as any) || vocalGenderStr;
        if (selectedBand.instruments?.length > 0) {
          trackInstruments = [...selectedBand.instruments];
        }
      }

      const bandTag = selectedBand ? `Artist: ${selectedBand.name} (${PUBLISHING_LABEL}). ` : '';
      const moodTag = `Song Mood: ${currentMood.name} (${currentMood.promptDirective}). `;
      const flowTag = `Lyric Flow: ${currentFlow.name} (${currentFlow.promptDirective}). `;

      const prompt = `Track ${trackNumber} of ${roles.length} for "${catalogTitle}". ${bandTag}${moodTag}${flowTag}Format: ${genreName}. Concept role: "${role}". Musical vibe: ${selectedPreset.vibe}. Instrumentation: ${trackInstruments.join(', ')}. Vocal delivery: ${vocalStyleStr}. Tempo: ${bpm} BPM in Key of ${key}.${customStationConcept ? ` Station Theme Directive: ${customStationConcept}` : ''} Published under ${PUBLISHING_LABEL}.`;

      return {
        trackNumber,
        roleTitle: `${role}`,
        bpm,
        musicalKey: key,
        vocalStyle: vocalStyleStr,
        vocalGender: vocalGenderStr,
        instruments: trackInstruments,
        genreSpecificTag: genreName,
        cueSetIndex: 1,
        songMood: currentMood.name,
        lyricFlow: currentFlow.name,
        prompt
      };
    });
  }, [selectedPreset, catalogTitle, customStationConcept, batchSize, selectedBand, currentMood, currentFlow]);

  const [batchQueuedToast, setBatchQueuedToast] = useState<{ title: string; count: number } | null>(null);

  const handleLaunchBatch = async () => {
    if (isGenerating || isQueueBusy) return;
    setIsGenerating(true);

    try {
      let band = selectedBand;
      if (!band) {
        band = getOrCreateBandProfileForSong({
          genre: selectedPreset.name,
          suggestedBandName: selectedPreset.name.split('&')[0].trim()
        }).band;
      }

      const config: BulkCatalogConfig = {
        catalogTitle: catalogTitle.trim() || `${selectedPreset.name} Station Batch`,
        genreId: selectedPreset.id,
        genreName: selectedPreset.name,
        customGenrePrompt: customStationConcept.trim() || undefined,
        duration: duration,
        lyricsOption: lyricsOption,
        targetProjectId: activeProjectId,
        createNewProject: false,
        tracks: generatedBlueprints,
        bandProfile: band,
        cueSetIndex: 1,
        songMood: currentMood.name,
        lyricFlow: currentFlow.name
      };

      await onQueueBulkCatalog(config);
      setBatchQueuedToast({
        title: config.catalogTitle,
        count: config.tracks.length
      });
    } catch (err) {
      console.error('Error queuing station batch:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const estimatedCost = useMemo(() => {
    const costPerSong = costSettings.includeAlbumArtCost 
      ? (AUDIO_GENERATION_COST + ALBUM_ART_GENERATION_COST) 
      : AUDIO_GENERATION_COST;
    return generatedBlueprints.length * costPerSong;
  }, [generatedBlueprints.length, costSettings.includeAlbumArtCost]);

  return (
    <div className="space-y-8 animate-in fade-in duration-300" id="station-batch-builder-container">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-3xl p-6 md:p-8 text-white border border-purple-800/40 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-purple-500/10 to-transparent pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 bg-purple-500/30 text-purple-200 border border-purple-400/40 rounded-full text-[10px] font-extrabold uppercase tracking-widest flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-purple-300 animate-pulse" />
                Google Lyria AI Music Engine
              </span>
              <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-[10px] font-bold">
                Batch Limit: 3 Songs Max
              </span>
              <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full text-[10px] font-bold">
                Label: {PUBLISHING_LABEL}
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              AI Radio Station Batch Builder
            </h2>
            <p className="text-xs md:text-sm text-purple-200/80 max-w-2xl leading-relaxed">
              Synthesize a focused radio station cue (up to 3 tracks per batch). Every track is automatically orchestrated with varied tempos, musical keys, vocal dynamics, and broadcast-ready instrumentation.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {onSwitchToRadio && (
              <button
                type="button"
                onClick={onSwitchToRadio}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-purple-100 rounded-2xl text-xs font-bold border border-white/20 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Radio className="w-4 h-4 text-purple-300" />
                <span>Go to Live Station</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Selectable Band Profile Banner */}
      <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-orange-400" />
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-orange-400 block">
              Active Band Sound Profile
            </span>
            <span className="text-xs text-slate-300">
              {selectedBand ? `${selectedBand.name} (${selectedBand.genre})` : 'Auto-Forming Dynamic Band'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedBand?.id || ''}
            onChange={(e) => {
              const b = storedBands.find(x => x.id === e.target.value);
              setSelectedBand(b || null);
            }}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
          >
            <option value="">Auto-Assign Band</option>
            {storedBands.map(b => (
              <option key={b.id} value={b.id}>{b.name} ({b.genre})</option>
            ))}
          </select>
        </div>
      </div>

      {/* Preset Format Selection Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-widest text-gray-500 flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-500" />
            1. Select Station Format / Genre Preset
          </label>
          <span className="text-xs text-gray-400 font-medium">
            {STATION_PRESETS.length} Curated Formats
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {STATION_PRESETS.map((preset) => {
            const isSelected = preset.id === selectedPreset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[110px] ${
                  isSelected
                    ? 'bg-purple-950/20 border-purple-600 shadow-md ring-1 ring-purple-600/50'
                    : 'bg-white border-gray-200 hover:border-purple-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{preset.emoji}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                      {preset.badge}
                    </span>
                  </div>
                  <h4 className="text-xs font-black text-gray-900 mt-2">{preset.name}</h4>
                </div>
                <p className="text-[11px] text-gray-500 line-clamp-2 mt-1">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selectable Moods & Lyric Flows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 bg-white border border-gray-200 rounded-2xl space-y-2">
          <label className="text-xs font-bold text-gray-700 block">Select Song Mood</label>
          <select
            value={selectedMoodId}
            onChange={e => setSelectedMoodId(e.target.value)}
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900"
          >
            {SONG_MOOD_PRESETS.map(m => (
              <option key={m.id} value={m.id}>{m.emoji} {m.name}</option>
            ))}
          </select>
        </div>

        <div className="p-4 bg-white border border-gray-200 rounded-2xl space-y-2">
          <label className="text-xs font-bold text-gray-700 block">Select Lyric Flow Style</label>
          <select
            value={selectedFlowId}
            onChange={e => setSelectedFlowId(e.target.value)}
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900"
          >
            {LYRIC_FLOW_PRESETS.map(f => (
              <option key={f.id} value={f.id}>{f.emoji} {f.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Batch Setup & Controls */}
      <div className="p-6 bg-white border border-gray-200 rounded-3xl space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-widest text-gray-500 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-purple-600" />
            2. Station Broadcast Details
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 block">
              Broadcast / Catalog Title
            </label>
            <input
              type="text"
              value={catalogTitle}
              onChange={(e) => setCatalogTitle(e.target.value)}
              id="station-batch-title-input"
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-semibold text-gray-900 focus:bg-white focus:border-purple-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 block">
              Google Lyria Synthesis Model & Song Length
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <LyriaModelSelectorDropdown
                selectedModelId={selectedLyriaModelId}
                onSelectModel={(modelId) => {
                  onSelectLyriaModelId && onSelectLyriaModelId(modelId);
                  if (modelId === 'lyria-3.5' || modelId === 'lyria-3-pro-preview') setDuration('Pro');
                  if (modelId === 'lyria-3-clip-preview') setDuration('Clip (30s)');
                }}
              />
            </div>
          </div>
        </div>

        {/* Batch Size Limit Selector (1 to 3 songs) */}
        <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-purple-600" />
              Batch Limit (Max 3 Songs per Queue)
            </label>
            <p className="text-[11px] text-gray-500">
              Select how many songs to generate in this batch (capped at 3 songs for high-speed delivery).
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl border border-gray-200">
            {[1, 2, 3].map((num) => (
              <button
                key={num}
                type="button"
                id={`batch-size-btn-${num}`}
                onClick={() => setBatchSize(num)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  batchSize === num
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {num} {num === 1 ? 'Song' : 'Songs'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sequenced Blueprint Preview */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase tracking-widest text-gray-500 flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-500" />
            3. Sequenced Batch Lineup ({generatedBlueprints.length} {generatedBlueprints.length === 1 ? 'Track' : 'Tracks'})
          </label>
          <span className="text-xs text-purple-700 font-bold bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200">
            {generatedBlueprints.length} of 3 Songs Max
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {generatedBlueprints.map((trk) => (
            <div
              key={trk.trackNumber}
              className="p-3.5 bg-white border border-gray-200 rounded-2xl shadow-xs space-y-2 relative overflow-hidden group hover:border-purple-300 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-700 font-black text-xs flex items-center justify-center">
                  #{trk.trackNumber}
                </span>
                <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                  {trk.bpm} BPM
                </span>
              </div>
              <h5 className="text-xs font-black text-gray-900 truncate" title={trk.roleTitle}>
                {trk.roleTitle}
              </h5>
              <div className="text-[10px] text-gray-500 space-y-0.5">
                <div className="flex items-center gap-1 truncate">
                  <span className="font-semibold text-purple-600">Mood:</span> {trk.songMood}
                </div>
                <div className="flex items-center gap-1 truncate">
                  <span className="font-semibold text-indigo-600">Flow:</span> {trk.lyricFlow}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Launch Action Bar */}
      <div className="p-6 bg-gradient-to-r from-purple-50 via-indigo-50 to-slate-50 border border-purple-100 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-left">
          <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-lg shadow-purple-600/25 shrink-0">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h4 className="text-sm font-black text-gray-900">
              Ready to generate {generatedBlueprints.length} {generatedBlueprints.length === 1 ? 'track' : 'tracks'} for {catalogTitle}
            </h4>
            <p className="text-xs text-gray-500">
              Est. Cost: ${estimatedCost.toFixed(2)} • Spend Cap: ${costSettings.spendCap.toFixed(2)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLaunchBatch}
          disabled={isGenerating || isQueueBusy || (spendMetrics.spendCapReached && !spendMetrics.isFreeMode)}
          id="launch-batch-btn"
          className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-sm rounded-2xl shadow-xl shadow-purple-600/30 transition-all flex items-center justify-center gap-3 cursor-pointer active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          {isGenerating || isQueueBusy ? (
            <>
              <RefreshCw className="w-5 h-5 animate-spin text-purple-200" />
              <span>Queueing {generatedBlueprints.length} {generatedBlueprints.length === 1 ? 'Track' : 'Tracks'} into Pipeline... ({pendingQueueCount} in queue)</span>
            </>
          ) : (
            <>
              <Zap className="w-5 h-5 text-yellow-300 fill-yellow-300" />
              <span>Generate Station Batch ({generatedBlueprints.length} {generatedBlueprints.length === 1 ? 'Song' : 'Songs'})</span>
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>

      {/* Batch Queued Success Banner */}
      {batchQueuedToast && (
        <div className="p-5 bg-emerald-950/90 border-2 border-emerald-500/50 rounded-2xl text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-sm font-bold text-emerald-200">
                🎉 Batch Successfully Queued: {batchQueuedToast.count} Songs for "{batchQueuedToast.title}"
              </h5>
              <p className="text-xs text-emerald-300/80">
                The batch queue worker is synthesizing your tracks sequentially with Google Lyria AI. All tracks are automatically saved and persistent.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            {onSwitchToRadio && (
              <button
                type="button"
                onClick={onSwitchToRadio}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-md"
              >
                <Radio className="w-3.5 h-3.5 text-purple-200" />
                <span>Open Radio Studio</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setBatchQueuedToast(null)}
              className="px-3 py-2 bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
