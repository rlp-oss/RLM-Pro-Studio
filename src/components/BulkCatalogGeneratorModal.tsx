import React, { useState, useMemo, useEffect } from 'react';
import { 
  Radio, 
  Sparkles, 
  X, 
  Disc, 
  Mic, 
  Sliders, 
  Check, 
  Layers, 
  FolderPlus, 
  RefreshCw, 
  Play, 
  ShieldCheck, 
  Music, 
  ChevronRight, 
  ChevronDown,
  Clock,
  Flame,
  Volume2,
  Users,
  Wand2,
  DollarSign,
  Image as ImageIcon
} from 'lucide-react';
import { Project, Duration, LyricsOption, BandProfile } from '../../types';
import { LYRIC_THEME_PRESETS } from '../../constants';
import { 
  getStoredBandProfiles, 
  PUBLISHING_LABEL,
  getOrCreateBandProfileForSong,
  SONG_MOOD_PRESETS,
  LYRIC_FLOW_PRESETS,
  ALBUM_CUE_SETS,
  getBandAlbumCueStatus
} from '../services/bandProfileService';
import { analyzePromptAndReasonBand, ReasonedMusicAnalysis } from '../services/aiMusicReasoningService';
import { 
  getCostSettings, 
  getSpendMetrics, 
  AUDIO_GENERATION_COST, 
  ALBUM_ART_GENERATION_COST 
} from '../services/costTrackerService';

export interface BulkCatalogTrackBlueprint {
  trackNumber: number;
  roleTitle: string;
  bpm: number;
  musicalKey: string;
  vocalStyle: string;
  vocalGender: 'female' | 'male' | 'duet' | 'rap' | 'instrumental';
  instruments: string[];
  genreSpecificTag: string;
  prompt: string;
  lyricTheme?: string;
  conceptStoryline?: string;
  cueSetIndex?: number;
  songMood?: string;
  lyricFlow?: string;
}

export interface BulkCatalogConfig {
  catalogTitle: string;
  genreId: string;
  genreName: string;
  customGenrePrompt?: string;
  duration: Duration;
  lyricsOption: LyricsOption;
  lyricTheme?: string;
  conceptStoryline?: string;
  targetProjectId?: string;
  createNewProject: boolean;
  tracks: BulkCatalogTrackBlueprint[];
  bandProfile?: BandProfile;
  cueSetIndex?: number;
  songMood?: string;
  lyricFlow?: string;
}

interface BulkCatalogGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  activeProjectId: string;
  onQueueBulkCatalog: (config: BulkCatalogConfig) => Promise<void>;
  selectedLyriaModelId?: string;
  isQueueBusy: boolean;
  pendingQueueCount: number;
  initialBandProfile?: BandProfile | null;
  initialCueSetIndex?: number;
  initialMoodId?: string;
  initialFlowId?: string;
}

interface GenrePreset {
  id: string;
  name: string;
  emoji: string;
  description: string;
  vibe: string;
  defaultBpmRange: [number, number];
  keys: string[];
  instrumentsPool: string[];
  vocalStyles: {
    style: string;
    gender: 'female' | 'male' | 'duet' | 'rap' | 'instrumental';
  }[];
}

const GENRE_PRESETS: GenrePreset[] = [
  {
    id: 'hip_hop_trap',
    name: 'Hip-Hop & Melodic Trap',
    emoji: '🎧',
    description: 'Bumping 808 sub-bass, rhythmic rap cadences, melodic autotune hooks, and crisp trap hi-hat rolls.',
    vibe: 'Heavy 808s, energetic bounce, punchy radio beats, TikTok hype',
    defaultBpmRange: [75, 145],
    keys: ['C Minor', 'G Minor', 'D Minor', 'F# Minor', 'A Minor', 'E Minor'],
    instrumentsPool: ['808 Sub Bass', 'Crisp Trap Snares', 'Bell Synths', 'Flute Melody', 'Nylon Guitar Riffs', 'Dark Brass Stabs', 'Vintage Rhodes', 'Hi-Hat Rolls'],
    vocalStyles: [
      { style: 'Energetic melodic rap flow with punchy delivery and stereo ad-libs', gender: 'rap' },
      { style: 'Smooth female lead hook with rich autotune modulation', gender: 'female' },
      { style: 'Gritty male trap vocalist with deep melodic inflection', gender: 'male' },
      { style: 'Soulful duet with call-and-response vocal harmonies', gender: 'duet' }
    ]
  },
  {
    id: 'lofi_chill',
    name: 'Lo-Fi Chillhop & Study Beats',
    emoji: '☕',
    description: 'Warm Rhodes electric piano, vinyl crackle, gentle nylon guitar, calm boom-bap, and mellow vocal chops.',
    vibe: 'Relaxed streaming background, chill radio, aesthetic TikTok live loops',
    defaultBpmRange: [70, 88],
    keys: ['Db Major', 'Eb Minor', 'Ab Major', 'Bb Minor', 'F Minor', 'C Minor'],
    instrumentsPool: ['Rhodes MK-I', 'Vinyl Dust Crackle', 'Muted Upright Bass', 'Gentle Nylon Guitar', 'Downtempo Boom-Bap Drums', 'Tape-Saturated Saxophone', 'Warm Electric Piano', 'Calm Flute'],
    vocalStyles: [
      { style: 'Soft whispery female vocal humming with dreamy tape saturation', gender: 'female' },
      { style: 'Laid-back male spoken-word cadence with warm vintage timbre', gender: 'male' },
      { style: 'Chopped pitch-shifted vocal sample hooks with vinyl warmth', gender: 'instrumental' },
      { style: 'Silky smooth jazz vocal scat with gentle vibrato', gender: 'female' }
    ]
  },
  {
    id: 'synthwave_80s',
    name: 'Synthwave & 80s Retro Drive',
    emoji: '🌆',
    description: 'Driving analog synth arpeggios, gated snares, punchy basslines, neon lead guitars, and anthemic 80s hooks.',
    vibe: 'Retro driving aesthetics, neon night radio, nostalgic cinematic energy',
    defaultBpmRange: [110, 128],
    keys: ['D Minor', 'A Minor', 'E Minor', 'F Major', 'G Minor', 'B Minor'],
    instrumentsPool: ['Juno-106 Synth Arp', 'LinnDrum Gated Snare', 'Moog Saw Bass', 'Electric Lead Guitar Riffs', 'FM Brass Stabs', 'Analog Neon Pads', 'Overdriven Power Chords', 'Glockenspiel Accent'],
    vocalStyles: [
      { style: 'Powerhouse 80s female pop belt with rich analog chorus', gender: 'female' },
      { style: 'Gritty cyberpunk male baritone with resonant vocoder layers', gender: 'male' },
      { style: 'Anthemic retro duet with booming chorus harmonies', gender: 'duet' },
      { style: 'Nostalgic synth-pop female lead with shimmering highs', gender: 'female' }
    ]
  },
  {
    id: 'heartland_country',
    name: 'Heartland Country & Americana',
    emoji: '🤠',
    description: 'Acoustic dreadnought guitars, weeping pedal steel, warm bass, and heartfelt down-to-earth storytelling.',
    vibe: 'Country radio anthems, sunset highway drives, soulful porch reflections',
    defaultBpmRange: [88, 134],
    keys: ['G Major', 'D Major', 'A Major', 'E Major', 'C Major', 'B Minor'],
    instrumentsPool: ['Acoustic Dreadnought Guitar', 'Pedal Steel Weeps', 'Punchy Live Drums', 'Telecaster Electric Fills', 'Warm Hammond B3 Organ', 'Country Fiddle Flourishes', 'Resonator Dobro'],
    vocalStyles: [
      { style: 'Warm Southern male baritone with heartfelt raspy grit', gender: 'male' },
      { style: 'Bright soulful female vocal with emotional country twang', gender: 'female' },
      { style: 'Harmonious male/female duet with rich third-interval harmonies', gender: 'duet' },
      { style: 'Passionate lead vocal with soaring high-energy chorus belts', gender: 'male' }
    ]
  },
  {
    id: 'indie_alt_rock',
    name: 'Modern Indie Rock & Alt-Pop',
    emoji: '🎸',
    description: 'Jangle guitars, punchy dynamic drums, melodic driving basslines, and authentic emotional vocal deliveries.',
    vibe: 'Festival indie anthems, energetic garage rock hooks, moody midnight drives',
    defaultBpmRange: [115, 142],
    keys: ['E Major', 'A Major', 'D Major', 'B Minor', 'F# Minor', 'C# Minor'],
    instrumentsPool: ['Jangle Fender Stratocaster', 'Fuzz Overdrive Guitar Leads', 'Punchy Acoustic Drum Kit', 'Melodic Bass Riffs', 'Analog Synth Pads', 'Tambourine Rhythm'],
    vocalStyles: [
      { style: 'Passionate indie male lead with expressive melodic range', gender: 'male' },
      { style: 'Cool alternative female vocal with raw emotional delivery', gender: 'female' },
      { style: 'Energetic dual vocal harmonies with indie spirit', gender: 'duet' },
      { style: 'Driving rock lead vocal with soaring falsetto chorus peak', gender: 'male' }
    ]
  },
  {
    id: 'cinematic_electronic',
    name: 'Cinematic & Melodic EDM',
    emoji: '⚡',
    description: 'Sweeping atmospheric risers, melodic supersaws, deep sub drops, and euphoric festival drops.',
    vibe: 'Mainstage festival energy, emotional dance radio, late-night workout momentum',
    defaultBpmRange: [124, 132],
    keys: ['F Minor', 'Ab Major', 'C Minor', 'Eb Major', 'Bb Minor', 'G Minor'],
    instrumentsPool: ['Supersaw Lead Synthesizers', 'Deep Sub Bass Drops', 'White Noise Sweeps & Risers', 'Acoustic Piano Stabs', 'Punchy 4-on-the-Floor Kick', 'Stereo Vocal Chops'],
    vocalStyles: [
      { style: 'Soaring euphoric female vocal with huge pitch-shifted drops', gender: 'female' },
      { style: 'Emotive male tenor building from tender verse to explosive chorus', gender: 'male' },
      { style: 'Ethereal duet harmonizing over massive synthesizer buildups', gender: 'duet' },
      { style: 'Melodic vocal chop hook with bright radio sidechain pumping', gender: 'female' }
    ]
  }
];

export const BulkCatalogGeneratorModal: React.FC<BulkCatalogGeneratorModalProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  onQueueBulkCatalog,
  selectedLyriaModelId = 'lyria-3.5',
  isQueueBusy,
  pendingQueueCount,
  initialBandProfile = null,
  initialCueSetIndex = 1,
  initialMoodId = 'uplifting_euphoric',
  initialFlowId = 'melodic_rhyme_hooks'
}) => {
  const [selectedGenreId, setSelectedGenreId] = useState<string>('hip_hop_trap');
  const [customGenreName, setCustomGenreName] = useState<string>('');
  const [customInstructions, setCustomInstructions] = useState<string>('');
  
  // Band Profiles roster & active selection
  const [storedBands, setStoredBands] = useState<BandProfile[]>([]);
  const [activeBandProfile, setActiveBandProfile] = useState<BandProfile | null>(initialBandProfile || null);
  const [isReasoningCustomGenre, setIsReasoningCustomGenre] = useState<boolean>(false);
  
  // Generation configuration
  const [catalogTitle, setCatalogTitle] = useState<string>('Radio & Stream Vol. 1: Hip-Hop & Melodic Trap');
  const [targetProjectId, setTargetProjectId] = useState<string>(activeProjectId);
  const [createNewProject, setCreateNewProject] = useState<boolean>(true);
  const [duration, setDuration] = useState<Duration>('Pro');
  const [lyricsOption, setLyricsOption] = useState<LyricsOption>('Auto');
  const [lyricTheme, setLyricTheme] = useState<string>('heartbreak_sorrow');
  const [conceptStoryline, setConceptStoryline] = useState<string>('');
  const [isConceptAlbumArc, setIsConceptAlbumArc] = useState<boolean>(true);
  
  // Song Mood & Lyric Flow state
  const [selectedMoodId, setSelectedMoodId] = useState<string>(initialMoodId);
  const [selectedFlowId, setSelectedFlowId] = useState<string>(initialFlowId);

  // Album Cue Set Selection: 3 to 4 sets of 3-song cues for 10-song albums
  // Options: 'all_10' (sequential 4 sets of 3-song cues) or specific set number 1, 2, 3, 4
  const [albumCueMode, setAlbumCueMode] = useState<'all_10' | 'set_1' | 'set_2' | 'set_3' | 'set_4' | 'custom_batch'>('all_10');
  const [batchSize, setBatchSize] = useState<number>(3); // 1-3 songs max per single batch
  
  const [expandedTrackIndex, setExpandedTrackIndex] = useState<number | null>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [shuffleSeed, setShuffleSeed] = useState<number>(1);

  // Spend metrics for cost visibility
  const spendMetrics = getSpendMetrics();
  const costSettings = getCostSettings();

  // Load band profiles on mount/open
  useEffect(() => {
    if (isOpen) {
      const bands = getStoredBandProfiles();
      setStoredBands(bands);
      if (initialBandProfile) {
        setActiveBandProfile(initialBandProfile);
      } else if (bands.length > 0 && !activeBandProfile) {
        setActiveBandProfile(bands[0]);
      }
    }
  }, [isOpen, initialBandProfile]);

  // When genre changes, sync default band profile if not custom locked
  useEffect(() => {
    if (selectedGenreId !== 'custom') {
      const currentPreset = GENRE_PRESETS.find(g => g.id === selectedGenreId);
      if (currentPreset && !initialBandProfile) {
        const matchingBand = getOrCreateBandProfileForSong({
          genre: currentPreset.name,
          suggestedBandName: currentPreset.id === 'hip_hop_trap' ? '808 Dynasty' : undefined
        });
        setActiveBandProfile(matchingBand.band);
      }
    }
  }, [selectedGenreId, initialBandProfile]);

  const handleSelectGenre = (genreId: string) => {
    setSelectedGenreId(genreId);
    const found = GENRE_PRESETS.find(g => g.id === genreId);
    if (found) {
      setCatalogTitle(`Radio & Stream Vol. 1: ${found.name}`);
    }
  };

  const handleReasonCustomGenre = async () => {
    const promptToAnalyze = customGenreName.trim() || 'Modern Alternative';
    setIsReasoningCustomGenre(true);
    try {
      const analysis = await analyzePromptAndReasonBand({
        prompt: promptToAnalyze,
        customInstructions: customInstructions.trim(),
        genreHint: customGenreName.trim()
      });

      setActiveBandProfile(analysis.bandProfile);
      setCustomGenreName(analysis.analyzedGenre);
      setCatalogTitle(`${analysis.bandName} - ${analysis.albumTitle || 'Studio Batch'}`);
    } catch (err: any) {
      const res = getOrCreateBandProfileForSong({
        genre: customGenreName.trim() || 'Custom Alternative',
        prompt: customGenreName,
        customInstructions: customInstructions
      });
      setActiveBandProfile(res.band);
      setCatalogTitle(`${res.band.name} - Studio Batch`);
    } finally {
      setIsReasoningCustomGenre(false);
    }
  };

  // Determine track count & track numbers based on Album Cue Mode
  const activeTrackNumbers = useMemo<number[]>(() => {
    if (albumCueMode === 'all_10') {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    } else if (albumCueMode === 'set_1') {
      return [1, 2, 3];
    } else if (albumCueMode === 'set_2') {
      return [4, 5, 6];
    } else if (albumCueMode === 'set_3') {
      return [7, 8, 9];
    } else if (albumCueMode === 'set_4') {
      return [10];
    } else {
      // custom_batch: 1 to 3 songs max
      const count = Math.min(3, Math.max(1, batchSize));
      return Array.from({ length: count }, (_, i) => i + 1);
    }
  }, [albumCueMode, batchSize]);

  // Selected mood and flow objects
  const currentMoodObj = SONG_MOOD_PRESETS.find(m => m.id === selectedMoodId) || SONG_MOOD_PRESETS[0];
  const currentFlowObj = LYRIC_FLOW_PRESETS.find(f => f.id === selectedFlowId) || LYRIC_FLOW_PRESETS[0];

  // Generate structured blueprints adhering strictly to the 3-song batch flow and unified band model
  const generatedTrackBlueprints = useMemo<BulkCatalogTrackBlueprint[]>(() => {
    const isCustom = selectedGenreId === 'custom';
    const currentPreset = GENRE_PRESETS.find(g => g.id === selectedGenreId) || GENRE_PRESETS[0];

    return activeTrackNumbers.map((trackNumber, index) => {
      // Determine Cue Set Index (1: 1-3, 2: 4-6, 3: 7-9, 4: 10)
      const cueSetIdx = trackNumber <= 3 ? 1 : trackNumber <= 6 ? 2 : trackNumber <= 9 ? 3 : 4;
      const cueSetInfo = ALBUM_CUE_SETS.find(s => s.setIndex === cueSetIdx) || ALBUM_CUE_SETS[0];

      let genreName = currentPreset.name;
      let bpmMin = currentPreset.defaultBpmRange[0];
      let bpmMax = currentPreset.defaultBpmRange[1];
      
      // Calculate dynamic BPM based on cue set role
      let bpm = Math.round(bpmMin + (bpmMax - bpmMin) * (((trackNumber * 2 + shuffleSeed) % 10) / 10));
      let key = currentPreset.keys[(trackNumber + shuffleSeed) % currentPreset.keys.length] || 'C Minor';
      let vocalStyleObj = currentPreset.vocalStyles[(trackNumber - 1) % currentPreset.vocalStyles.length] || currentPreset.vocalStyles[0];
      let vocalStyle = vocalStyleObj.style;
      let vocalGender = vocalStyleObj.gender;

      const instPool = currentPreset.instrumentsPool;
      let selectedInstruments = [
        instPool[(trackNumber * 2 + shuffleSeed) % instPool.length],
        instPool[(trackNumber * 2 + 1 + shuffleSeed) % instPool.length],
        instPool[(trackNumber * 2 + 2 + shuffleSeed) % instPool.length]
      ].filter(Boolean);

      // Lock consistent band vocalist dynamic, tempo, and signature instruments
      if (activeBandProfile) {
        genreName = activeBandProfile.genre || genreName;
        vocalStyle = `${activeBandProfile.name}: ${activeBandProfile.vocalStyle}`;
        vocalGender = (activeBandProfile.vocalGender?.toLowerCase() as any) || vocalGender;
        if (activeBandProfile.instruments && activeBandProfile.instruments.length > 0) {
          selectedInstruments = [...activeBandProfile.instruments];
        }
        if (activeBandProfile.tempoRange) {
          bpm = Math.round(activeBandProfile.tempoRange.default + (trackNumber % 3 === 0 ? 5 : trackNumber % 2 === 0 ? -4 : 0));
        }
      } else if (isCustom && customGenreName.trim()) {
        genreName = customGenreName.trim();
        vocalStyle = customInstructions.trim() ? `Vocal dynamic: ${customInstructions.trim()}` : `Expressive ${genreName} lead vocal`;
      }

      const bandTag = activeBandProfile ? `Performed by ${activeBandProfile.name} (${PUBLISHING_LABEL}). ` : '';
      const moodTag = `Song Mood: ${currentMoodObj.name} (${currentMoodObj.promptDirective}). `;
      const flowTag = `Lyric Flow: ${currentFlowObj.name} (${currentFlowObj.promptDirective}). `;
      const cueArcTag = `Album Set ${cueSetIdx} (${cueSetInfo.setName}): ${cueSetInfo.arcDescription}. `;

      const selectedThemeObj = LYRIC_THEME_PRESETS.find(t => t.id === lyricTheme) || LYRIC_THEME_PRESETS[0];
      const conceptStorylineSnippet = conceptStoryline.trim() ? ` Concept Narrative Arc: "${conceptStoryline.trim()}".` : '';

      const promptDirective = `Track ${trackNumber} of 10 for "${catalogTitle}". ${bandTag}${cueArcTag}${moodTag}${flowTag}Genre: ${genreName}. Tempo: ${bpm} BPM. Key: ${key}. Instrumentation: ${selectedInstruments.join(', ')}. Vocal Directives: ${lyricsOption === 'Instrumental' ? 'Strictly instrumental background audio with no lead singing' : `${vocalStyle}. ${conceptStorylineSnippet} Lyrical Theme: ${selectedThemeObj.name}. Focus on raw human emotion, authenticity, and melodic hooks.`}. High-fidelity studio master with synchronized WAV & cover art under label ${PUBLISHING_LABEL}.`;

      return {
        trackNumber,
        roleTitle: `Track ${trackNumber < 10 ? '0' + trackNumber : trackNumber}: ${cueSetInfo.setName.split(':')[1] || 'Studio Master'}`,
        bpm,
        musicalKey: key,
        vocalStyle,
        vocalGender,
        instruments: selectedInstruments,
        genreSpecificTag: genreName,
        lyricTheme: selectedThemeObj.name,
        conceptStoryline: conceptStoryline.trim() || undefined,
        cueSetIndex: cueSetIdx,
        songMood: currentMoodObj.name,
        lyricFlow: currentFlowObj.name,
        prompt: promptDirective
      };
    });
  }, [activeTrackNumbers, selectedGenreId, customGenreName, customInstructions, catalogTitle, lyricsOption, lyricTheme, conceptStoryline, shuffleSeed, activeBandProfile, selectedMoodId, selectedFlowId, currentMoodObj, currentFlowObj]);

  const estimatedCost = useMemo(() => {
    const trackCount = generatedTrackBlueprints.length;
    const costPerSong = costSettings.includeAlbumArtCost 
      ? (AUDIO_GENERATION_COST + ALBUM_ART_GENERATION_COST) 
      : AUDIO_GENERATION_COST;
    return trackCount * costPerSong;
  }, [generatedTrackBlueprints.length, costSettings.includeAlbumArtCost]);

  const handleQueueAll = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const chosenGenre = GENRE_PRESETS.find(g => g.id === selectedGenreId);
      const genreName = selectedGenreId === 'custom' 
        ? (activeBandProfile?.genre || customGenreName.trim() || 'Custom Genre') 
        : (chosenGenre?.name || 'Hip-Hop & Melodic Trap');

      let band = activeBandProfile;
      if (!band) {
        band = getOrCreateBandProfileForSong({
          genre: genreName,
          suggestedBandName: chosenGenre?.name
        }).band;
      }

      await onQueueBulkCatalog({
        catalogTitle: catalogTitle.trim() || `${band.name} - ${band.currentAlbumTitle || '10-Track Studio Album'}`,
        genreId: selectedGenreId,
        genreName,
        customGenrePrompt: customGenreName,
        duration,
        lyricsOption,
        lyricTheme,
        conceptStoryline: conceptStoryline.trim() || undefined,
        targetProjectId: createNewProject ? undefined : targetProjectId,
        createNewProject,
        tracks: generatedTrackBlueprints,
        bandProfile: band,
        cueSetIndex: albumCueMode === 'all_10' ? 1 : albumCueMode === 'set_1' ? 1 : albumCueMode === 'set_2' ? 2 : albumCueMode === 'set_3' ? 3 : 4,
        songMood: currentMoodObj.name,
        lyricFlow: currentFlowObj.name
      });
      onClose();
    } catch (err: any) {
      alert(`Could not queue batch: ${err.message || 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200] flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      id="bulk-catalog-generator-modal"
    >
      <div className="bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl max-w-5xl w-full my-auto overflow-hidden flex flex-col max-h-[94vh]">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-orange-500/20">
              <Radio className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-black tracking-tight text-white flex items-center gap-2">
                  10-Song AI Album & Batch Builder
                </h3>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-purple-950/80 text-purple-300 border border-purple-500/40 rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-purple-400" />
                  Google Lyria Pro Master Engine
                </span>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-amber-950/80 text-amber-300 border border-amber-500/40 rounded-full">
                  Batch Limit: 3 Songs / Cue Set
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Orchestrate complete 10-song albums using 3 to 4 sets of 3-song cues while locking the exact band profile, song moods, lyric flows, and genre styles.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-bulk-catalog-modal-btn"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-6 flex-1 overflow-y-auto custom-scrollbar">
          
          {/* Section 1: Selectable Band Profile & Sound Lock */}
          <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                1. Select Band Profile (Sound & Singer Lock)
              </label>
              <span className="text-[11px] text-slate-400">
                Guarantees matching vocalist, instruments & label across all album cues
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {storedBands.map((band) => {
                const isSelected = activeBandProfile?.id === band.id;
                return (
                  <button
                    key={band.id}
                    type="button"
                    onClick={() => setActiveBandProfile(band)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-orange-950/60 border-orange-500 text-white ring-1 ring-orange-500/50'
                        : 'bg-slate-950/60 border-slate-800 hover:bg-slate-900 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black truncate">{band.name}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                      <span className="truncate">{band.genre}</span>
                      <span className="text-orange-400 font-mono shrink-0">{band.vocalGender}</span>
                    </div>
                  </button>
                );
              })}

              {/* Auto / Custom Band Profile */}
              <button
                type="button"
                onClick={() => setActiveBandProfile(null)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  !activeBandProfile
                    ? 'bg-orange-950/60 border-orange-500 text-white ring-1 ring-orange-500/50'
                    : 'bg-slate-950/60 border-slate-800 hover:bg-slate-900 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black">Auto-Form New Band</span>
                  {!activeBandProfile && <Check className="w-3.5 h-3.5 text-orange-400" />}
                </div>
                <p className="text-[10px] text-slate-400 mt-1 truncate">
                  AI dynamically reasons a signature sound
                </p>
              </button>
            </div>

            {/* Active Band Profile Details */}
            {activeBandProfile && (
              <div className="p-3 bg-slate-950/90 rounded-xl border border-orange-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{activeBandProfile.name}</span>
                  <span className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-orange-500/20 text-orange-300 border border-orange-500/40">
                    {activeBandProfile.genre}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Label: {PUBLISHING_LABEL}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 line-clamp-1 max-w-md">
                  🎤 {activeBandProfile.vocalStyle}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: 10-Song Album Cue Set Selector (3-Song Batch Enforced) */}
          <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                <Layers className="w-4 h-4" />
                2. Album Cue Sets Architecture (3–4 Sets of 3 Songs)
              </label>
              <span className="text-[11px] text-slate-400">
                Enforces 3-song batch limit while maintaining unified album sound & flow
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {/* Full 10-Track Album Orchestrator */}
              <button
                type="button"
                id="cue-mode-all-10"
                onClick={() => setAlbumCueMode('all_10')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer md:col-span-2 ${
                  albumCueMode === 'all_10'
                    ? 'bg-gradient-to-r from-orange-950/80 to-amber-950/60 border-orange-500 text-white ring-1 ring-orange-500/50 shadow-md'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black flex items-center gap-1">
                    💿 Full 10-Song Album
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 font-mono">
                    4 Sets
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">
                  Auto-orchestrates all 4 sets of 3-song cues in sequence.
                </p>
              </button>

              {/* Set 1: Tracks 1-3 */}
              <button
                type="button"
                id="cue-mode-set-1"
                onClick={() => setAlbumCueMode('set_1')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  albumCueMode === 'set_1'
                    ? 'bg-orange-950/80 border-orange-500 text-white ring-1 ring-orange-500/50'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-xs font-black block">Set 1 (Trk 1–3)</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 truncate">Opening Arc</span>
              </button>

              {/* Set 2: Tracks 4-6 */}
              <button
                type="button"
                id="cue-mode-set-2"
                onClick={() => setAlbumCueMode('set_2')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  albumCueMode === 'set_2'
                    ? 'bg-orange-950/80 border-orange-500 text-white ring-1 ring-orange-500/50'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-xs font-black block">Set 2 (Trk 4–6)</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 truncate">Middle Groove</span>
              </button>

              {/* Set 3: Tracks 7-9 */}
              <button
                type="button"
                id="cue-mode-set-3"
                onClick={() => setAlbumCueMode('set_3')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  albumCueMode === 'set_3'
                    ? 'bg-orange-950/80 border-orange-500 text-white ring-1 ring-orange-500/50'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-xs font-black block">Set 3 (Trk 7–9)</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 truncate">Deep Climax</span>
              </button>

              {/* Set 4: Track 10 */}
              <button
                type="button"
                id="cue-mode-set-4"
                onClick={() => setAlbumCueMode('set_4')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  albumCueMode === 'set_4'
                    ? 'bg-orange-950/80 border-orange-500 text-white ring-1 ring-orange-500/50'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-xs font-black block">Set 4 (Trk 10)</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 truncate">Grand Outro</span>
              </button>
            </div>
          </div>

          {/* Section 3: Selectable Song Moods, Lyric Flows & Genre Styles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Song Moods */}
            <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl space-y-2.5">
              <label className="text-xs font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                Select Song Mood
              </label>
              <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-1">
                {SONG_MOOD_PRESETS.map((m) => {
                  const isSelected = selectedMoodId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMoodId(m.id)}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-amber-950/70 border-amber-500 text-white ring-1 ring-amber-500/40'
                          : 'bg-slate-950/50 border-slate-800/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">
                        <span>{m.emoji}</span> {m.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lyric Flows */}
            <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl space-y-2.5">
              <label className="text-xs font-black uppercase tracking-widest text-purple-400 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5" />
                Select Lyric Flow Style
              </label>
              <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-1">
                {LYRIC_FLOW_PRESETS.map((f) => {
                  const isSelected = selectedFlowId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFlowId(f.id)}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-purple-950/70 border-purple-500 text-white ring-1 ring-purple-500/40'
                          : 'bg-slate-950/50 border-slate-800/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">
                        <span>{f.emoji}</span> {f.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Section 4: Genre Preset Grid & Custom AI Reasoning */}
          <div className="space-y-3">
            <label className="text-xs font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
              <Disc className="w-4 h-4" />
              Genre Style Selection
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {GENRE_PRESETS.map((genre) => {
                const isSelected = selectedGenreId === genre.id;
                return (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => handleSelectGenre(genre.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer relative flex flex-col justify-between min-h-[90px] ${
                      isSelected
                        ? 'bg-gradient-to-b from-orange-950/60 to-slate-900 border-orange-500 text-white shadow-lg shadow-orange-950/40 ring-1 ring-orange-500/50'
                        : 'bg-slate-900/50 border-slate-800/80 hover:bg-slate-900 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-lg">{genre.emoji}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-orange-400" />}
                      </div>
                      <h4 className="text-xs font-extrabold mt-1 line-clamp-1">{genre.name}</h4>
                    </div>
                    <p className="text-[10px] text-slate-400 line-clamp-1 mt-1">
                      {genre.description}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectedGenreId('custom')}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer relative flex flex-col justify-between min-h-[90px] ${
                  selectedGenreId === 'custom'
                    ? 'bg-gradient-to-b from-orange-950/60 to-slate-900 border-orange-500 text-white ring-1 ring-orange-500/50'
                    : 'bg-slate-900/50 border-slate-800 hover:bg-slate-900 text-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-lg">✨</span>
                    {selectedGenreId === 'custom' && <Check className="w-3.5 h-3.5 text-orange-400" />}
                  </div>
                  <h4 className="text-xs font-extrabold mt-1">Custom Genre</h4>
                </div>
                <p className="text-[10px] text-slate-400 line-clamp-1 mt-1">
                  Reason any musical blend
                </p>
              </button>
            </div>

            {selectedGenreId === 'custom' && (
              <div className="p-3.5 bg-slate-900 border border-orange-500/50 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                    Custom Genre & Artist Directives
                  </span>
                  <button
                    type="button"
                    onClick={handleReasonCustomGenre}
                    disabled={isReasoningCustomGenre || (!customGenreName.trim() && !customInstructions.trim())}
                    className="px-3 py-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-extrabold text-[11px] rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                  >
                    {isReasoningCustomGenre ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                    <span>Reason Band Sound</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customGenreName}
                    onChange={e => setCustomGenreName(e.target.value)}
                    placeholder="e.g. Dream Pop / Chillwave..."
                    className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                  />
                  <input
                    type="text"
                    value={customInstructions}
                    onChange={e => setCustomInstructions(e.target.value)}
                    placeholder="Vocal nuance, signature instruments..."
                    className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Sequenced Ordered Track Blueprints */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                <Music className="w-4 h-4" />
                Sequenced Cue Tracks ({generatedTrackBlueprints.length} {generatedTrackBlueprints.length === 1 ? 'Song' : 'Songs'})
              </label>
              <button
                type="button"
                onClick={() => setShuffleSeed(prev => prev + 1)}
                className="text-[11px] font-extrabold text-orange-400 hover:text-orange-300 flex items-center gap-1 bg-orange-950/40 border border-orange-800/40 px-2.5 py-1 rounded-xl cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Re-roll Variations</span>
              </button>
            </div>

            <div className="space-y-1.5">
              {generatedTrackBlueprints.map((blueprint, index) => {
                const isExpanded = expandedTrackIndex === index;
                return (
                  <div
                    key={blueprint.trackNumber}
                    className="bg-slate-900/70 border border-slate-800/90 rounded-xl overflow-hidden"
                  >
                    <div
                      onClick={() => setExpandedTrackIndex(isExpanded ? null : index)}
                      className="p-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-850"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30 flex items-center justify-center text-xs font-black shrink-0">
                          {blueprint.trackNumber}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h5 className="text-xs font-black text-white truncate">
                              {blueprint.roleTitle}
                            </h5>
                            <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase bg-slate-800 text-slate-300 rounded">
                              Set {blueprint.cueSetIndex}
                            </span>
                            <span className="px-1.5 py-0.2 text-[9px] font-bold bg-amber-950 text-amber-300 rounded">
                              {blueprint.songMood}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {blueprint.vocalStyle}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] font-extrabold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40">
                          {blueprint.bpm} BPM
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-3 border-t border-slate-800 bg-slate-950/60 space-y-2 text-xs">
                        <div className="flex flex-wrap gap-1">
                          {blueprint.instruments.map((inst, i) => (
                            <span key={i} className="px-2 py-0.5 text-[10px] bg-slate-800 text-slate-300 rounded">
                              {inst}
                            </span>
                          ))}
                        </div>
                        <p className="text-[10px] font-mono text-slate-400 bg-slate-900 p-2 rounded-lg border border-slate-800">
                          {blueprint.prompt}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer Action Bar with Cost Meter & Spend Cap Protection */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-900/95 flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Cost Meter & Spend Info */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-emerald-400 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              <div className="text-left">
                <span className="text-xs font-black">${estimatedCost.toFixed(2)} Est.</span>
                <span className="text-[9px] block text-emerald-300/80">WAV & Custom Art</span>
              </div>
            </div>

            <div className="text-xs">
              <p className="font-bold text-white">
                {generatedTrackBlueprints.length} {generatedTrackBlueprints.length === 1 ? 'Song' : 'Songs'} Queued in Order
              </p>
              <p className="text-[10px] text-slate-400">
                Spend Cap: ${costSettings.spendCap.toFixed(2)} (Spent: ${spendMetrics.totalSpent.toFixed(2)})
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-400 hover:text-white bg-slate-800 rounded-xl transition-all cursor-pointer flex-1 sm:flex-initial"
            >
              Cancel
            </button>
            <button
              type="button"
              id="submit-queue-bulk-catalog-btn"
              onClick={handleQueueAll}
              disabled={isSubmitting || (spendMetrics.spendCapReached && !spendMetrics.isFreeMode)}
              className="px-6 py-3 text-sm font-black text-white bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 rounded-xl shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 flex-1 sm:flex-initial disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Queueing Batch...</span>
                </>
              ) : (
                <>
                  <Radio className="w-4 h-4" />
                  <span>Queue {generatedTrackBlueprints.length} {generatedTrackBlueprints.length === 1 ? 'Song' : 'Songs'} ({albumCueMode === 'all_10' ? '4 Sets of 3 Cues' : '1 Cue Set'})</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
