import React, { useState, useEffect, useRef } from 'react';
import { 
  Clapperboard, Sparkles, Film, Video, Download, Play, Pause, 
  Layers, Palette, Camera, Zap, Music, Copy, Check, 
  ArrowRight, FileText, Share2, Info, Compass, RefreshCw, Wand2,
  Volume2, VolumeX, Clock, Image as ImageIcon, Sliders, ShieldCheck, CheckCircle2,
  Upload, UserPlus, Users, Eye, Trash2, Plus, AlertCircle, Radio, Shuffle, CheckCircle,
  Folder, FolderOpen, Edit3, Save, Bookmark
} from 'lucide-react';
import { SongResult, VideoSceneNode, CustomUploadedModel, CastProfileFolder } from '../../types';
import { createProceduralCoverArtSvg } from '../services/genaiService';
import { analyzeSongStructure, SongStructureAnalysis, formatSecondsToTime } from '../utils/songStructureUtils';
import { 
  loadSavedCastFolders, 
  saveCastFolders, 
  saveModelToFolder, 
  createCastProfileFolder, 
  deleteModelFromFolder 
} from '../utils/castProfileStorage';
import { ModelGeneratorModal } from './ModelGeneratorModal';
import { CastProfileManagerModal } from './CastProfileManagerModal';
import { ExpandScriptModal } from './ExpandScriptModal';
import { SceneClipReviewConsole } from './SceneClipReviewConsole';
import { SceneEditDrawer } from './SceneEditDrawer';
import { calculateProductionEstimates, generateSceneVisualComposite } from '../utils/sceneVideoEngine';

// Ultra-realistic Photorealistic Character & Asset Presets
import cowgirlImg from '../assets/images/cowgirl_portrait_1786761123267.jpg';
import cowboyImg from '../assets/images/cowboy_portrait_1786761136213.jpg';
import bandImg from '../assets/images/americana_band_1786761345261.jpg';
import vehiclesImg from '../assets/images/western_vehicles_1786761503231.jpg';
import crowdImg from '../assets/images/festival_crowd_1786761519379.jpg';

interface MusicVideoStudioTabProps {
  activeSong?: SongResult | null;
  allSongs?: SongResult[];
  onSelectSong?: (songId: string) => void;
  onRenderVideo?: (song: SongResult, withLyrics: boolean) => void;
  isEncoding?: boolean;
  encodingProgress?: number;
  songCredits?: number;
  onOpenPricingModal?: () => void;
  onDeductSongCredits?: (amount: number) => void;
  userTier?: string;
}

export interface MediaTypeOption {
  id: string;
  name: string;
  category: string;
  emoji: string;
  description: string;
  styleKeywords: string;
  directorRef: string;
}

export interface AmbianceOption {
  id: string;
  name: string;
  emoji: string;
  lighting: string;
  colorPalette: string[];
  description: string;
}

export interface MusicGenreOption {
  id: string;
  name: string;
  emoji: string;
  cameraMovement: string;
  energyVibe: string;
}

export interface CharacterProfileNode {
  name: string;
  description: string;
}

export interface ParsedTimelineSegment {
  id: string;
  timeRange: string;
  startTimeSec: number;
  endTimeSec: number;
  sectionTitle: string;
  lyricText: string;
}

export const MEDIA_TYPES: MediaTypeOption[] = [
  {
    id: 'cinema_real',
    name: 'Photorealistic Cinema',
    category: 'Live Action',
    emoji: '🎬',
    description: '4K Hollywood anamorphic cinematography with real-life actors, natural textures & shallow depth of field.',
    styleKeywords: '35mm anamorphic film, cinematic color grading, Arri Alexa Mini, photorealistic 8k, natural film grain, realistic human performance',
    directorRef: 'David Fincher / Roger Deakins'
  },
  {
    id: 'anime_manga',
    name: 'Anime & Manga',
    category: 'Animation',
    emoji: '🇯🇵',
    description: 'Vibrant Japanese animation aesthetic with dramatic sky gradients, glowing particle effects & hand-drawn charm.',
    styleKeywords: 'Makoto Shinkai aesthetic, Studio Ghibli cel shaded, high detail anime background, painted clouds, vibrant color saturation, dynamic sakuga animation',
    directorRef: 'Makoto Shinkai / Hayao Miyazaki'
  },
  {
    id: 'comic_book',
    name: 'Comic Book & Graphic Novel',
    category: 'Illustration',
    emoji: '💥',
    description: 'Bold black ink outlines, vintage halftone Ben-Day dots, expressive action paneling & vibrant pop colors.',
    styleKeywords: 'Classic graphic novel art, ink outlines, halftone print texture, Marvel/DC comic panel aesthetic, cel shaded, bold expressive contrast',
    directorRef: 'Spider-Man: Into the Spider-Verse / Sin City'
  },
  {
    id: 'cartoon_90s',
    name: '90s Classic Cartoon',
    category: 'Animation',
    emoji: '📺',
    description: 'Nostalgic Saturday morning hand-drawn 2D animation with fluid character physics and warm retro hues.',
    styleKeywords: '1990s hand-drawn cel animation, retro cartoon aesthetic, vibrant gouache backgrounds, classic animation frames, playful kinetic energy',
    directorRef: 'Don Bluth / Genndy Tartakovsky'
  },
  {
    id: '3d_cgi',
    name: '3D CGI Animation',
    category: '3D Digital',
    emoji: '🪐',
    description: 'Stylized 3D character modeling with ray-traced subsurface scattering and cinematic lighting.',
    styleKeywords: 'Pixar and DreamWorks 3D animation style, Unreal Engine 5 cinematic render, octane render 8k, volumetric lighting, rich stylized textures',
    directorRef: 'Pixar / Guillermo del Toro'
  },
  {
    id: 'cyberpunk_synth',
    name: 'Cyberpunk & Synthwave',
    category: 'Sci-Fi / Retro',
    emoji: '🌃',
    description: 'Rain-soaked futuristic streets, neon cyan & magenta reflections, holographic lyrics and chrome cybernetics.',
    styleKeywords: 'Cyberpunk 2077 metropolis, neon signs in fog, wet asphalt reflections, glowing holograms, synthwave retrofuturism, anamorphic lens flares',
    directorRef: 'Blade Runner 2049 / Tron: Legacy'
  },
  {
    id: 'claymation',
    name: 'Claymation & Stop-Motion',
    category: 'Handcrafted',
    emoji: '🧱',
    description: 'Tactile sculpted plasticine figures, physical miniature sets with tangible handcrafted texture and stop-motion charm.',
    styleKeywords: 'Tactile stop-motion claymation, handcrafted miniature dioramas, visible fingerprint textures on clay, warm studio spotlight, Laika studio aesthetic',
    directorRef: 'Laika / Aardman Animations'
  },
  {
    id: 'neo_noir',
    name: 'Cinematic Neo-Noir',
    category: 'Live Action',
    emoji: '🖤',
    description: 'High-contrast chiaroscuro shadows, moody cigarette smoke, venetian blind light beams and vintage noir drama.',
    styleKeywords: 'High-contrast chiaroscuro lighting, black and gold moody palette, venetian blind shadows, urban rain, cinematic slow push-in, 35mm film noir',
    directorRef: 'Wong Kar-wai / Denis Villeneuve'
  },
  {
    id: 'super8_vhs',
    name: 'Vintage Super 8 & VHS',
    category: 'Retro Analog',
    emoji: '📼',
    description: 'Nostalgic 1980s VHS tape tracking artifacts, warm Super 8mm color bleed and golden light leaks.',
    styleKeywords: 'Vintage Super 8mm home video, warm sepia light leaks, analog VHS tape noise, 1980s color saturation, handheld nostalgic drift',
    directorRef: 'Spike Jonze / Michel Gondry'
  }
];

export const AMBIANCE_OPTIONS: AmbianceOption[] = [
  {
    id: 'sunset_golden',
    name: 'Golden Hour Sunset',
    emoji: '🌅',
    lighting: 'Warm amber rim lighting, glowing solar lens flare & rich twilight horizon',
    colorPalette: ['#f97316', '#fbbf24', '#f43f5e', '#7c2d12'],
    description: 'Nostalgic, warm, and uplifting warmth across open horizons and scenic landscapes.'
  },
  {
    id: 'high_voltage',
    name: 'High Voltage & Hype',
    emoji: '⚡',
    lighting: 'High-frequency strobes, saturated RGB LED arrays & stage sparks',
    colorPalette: ['#f59e0b', '#ef4444', '#3b82f6', '#10b981'],
    description: 'Bouncing energetic atmosphere with explosive visual tempo and punchy colors.'
  },
  {
    id: 'dreamy_cosmic',
    name: 'Dreamy & Ethereal',
    emoji: '🌌',
    lighting: 'Soft celestial glow, volumetric stardust fog & pastel moonlight',
    colorPalette: ['#a855f7', '#ec4899', '#38bdf8', '#c084fc'],
    description: 'Floating, surreal, and weightless feeling with luminous soft-focus aura.'
  },
  {
    id: 'moody_rain',
    name: 'Moody & Melancholic',
    emoji: '🌧️',
    lighting: 'Wet neon reflections, gloomy overcast sky & tungsten streetlight shadows',
    colorPalette: ['#1e293b', '#0f172a', '#38bdf8', '#64748b'],
    description: 'Deep emotional narrative with rainy textures, puddles, and reflective isolation.'
  },
  {
    id: 'gritty_underground',
    name: 'Gritty Rebel Underground',
    emoji: '🔥',
    lighting: 'Harsh sodium-vapor lamps, smoking flares & raw industrial backlights',
    colorPalette: ['#dc2626', '#171717', '#eab308', '#525252'],
    description: 'Raw street rebellion, warehouse raves, abandoned factory halls and punk energy.'
  },
  {
    id: 'candlelit_soul',
    name: 'Intimate Sanctuary',
    emoji: '🕯️',
    lighting: 'Soft flickering candle flames, stained glass light beams & golden velvet shadow',
    colorPalette: ['#78350f', '#f59e0b', '#451a03', '#fef08a'],
    description: 'Soulful, romantic, or spiritual warmth with close personal emotional intimacy.'
  },
  {
    id: 'psychedelic_surreal',
    name: 'Psychedelic & Mind-Bending',
    emoji: '🌀',
    lighting: 'Kaleidoscopic prism refractions, iridescent liquid light & neon geometry',
    colorPalette: ['#06b6d4', '#f43f5e', '#a855f7', '#84cc16'],
    description: 'Mind-expanding dream logic where environments morph seamlessly with the audio frequencies.'
  }
];

export const MUSIC_GENRES: MusicGenreOption[] = [
  {
    id: 'country_americana',
    name: 'Country & Americana',
    emoji: '🤠',
    cameraMovement: 'Cinematic Anamorphic Dolly Push-Ins, 35mm Horizon Pans & Romantic Memory Flashbacks',
    energyVibe: 'Heartfelt storytelling, rustic acoustic twang, dusty highways & golden hour sunsets.'
  },
  {
    id: 'rock_metal',
    name: 'Rock & Alternative',
    emoji: '🎸',
    cameraMovement: 'High-speed whip pans, stage crane drops & intense handheld kinetic shake',
    energyVibe: 'Blasting amplifiers, stage pyrotechnics, crowd mosh pits & heavy drum kicks.'
  },
  {
    id: 'hiphop_trap',
    name: 'Hip-Hop & Trap',
    emoji: '🎤',
    cameraMovement: '12mm Fisheye Low-Angle, Dynamic Orbiting Steadycam & Rapid Zoom In Cuts',
    energyVibe: 'Street swagger, chrome jewelry glints, luxury sports cars & urban skyline rooftops.'
  },
  {
    id: 'pop_dance',
    name: 'Pop, Dance & K-Pop',
    emoji: '✨',
    cameraMovement: 'Synchronized dolly tracks, 120fps slow-motion jumps & wide choreography framing',
    energyVibe: 'Polished designer wardrobe, saturated pastel sets, backup dancers & confetti bursts.'
  },
  {
    id: 'rnb_soul',
    name: 'R&B & Neo-Soul',
    emoji: '🎷',
    cameraMovement: 'Silky smooth motorized slider glides, intimate vocalist close-ups & silhouette orbits',
    energyVibe: 'Velvet curtains, vintage ribbon microphones, rain against luxury loft windows.'
  },
  {
    id: 'lofi_indie',
    name: 'Lo-Fi & Indie Acoustic',
    emoji: '🎹',
    cameraMovement: 'Candid 35mm handheld drift, gentle zoom pulls & warm road trip tracking shots',
    energyVibe: 'Sunlit bedroom studios, vintage cassette recorders, coffee shops & retro cars.'
  },
  {
    id: 'edm_electronic',
    name: 'EDM & Electronic',
    emoji: '⚡',
    cameraMovement: 'Droning high-speed flythroughs, glitch shutter cuts & audio-reactive zoom drops',
    energyVibe: 'Massive festival laser arrays, futuristic holograms & bass drop visual explosions.'
  }
];

export const STORY_PRESETS = [
  {
    id: 'western_romance',
    title: 'Western Romance & Echo Canyon Band',
    emoji: '🤠',
    mediaId: 'cinema_real',
    ambianceId: 'sunset_golden',
    genreId: 'country_americana',
    prompt: `A handsome cowboy and a beautiful cowgirl are the main characters. The Echo Canyon Band are backdrop characters. Story line: A beautiful cowgirl pulls up in a fully loaded jeep and parks in front of the local store. She gets out of the Jeep, flips her hair and walks toward the store. Pan over to the handsome Cowboy who is parked in the far part of the parking lot in a beat up old Ford. He sees her, but she doesn't see him. He turns his head and drives towards the highway. Have flashbacks of young romantic tender moments, and flash to the band playing the song. Keep character consistency throughout. Sync lyrics with vocal movements and expressions. Include rapid crowd/patron cuts during the chorus and solo, and lingering wide shots for the intro and highway outro.`
  },
  {
    id: 'cyberpunk_heist',
    title: 'Neon Cyberpunk Pursuit & Rooftop Drop',
    emoji: '⚡',
    mediaId: 'cyberpunk_synth',
    ambianceId: 'moody_rain',
    genreId: 'edm_electronic',
    prompt: `Two rival cybernetic couriers race across rain-slicked neon skyscrapers. As the chorus drops, holographic memory projections reveal their shared past in the subterranean cybernetic underground. High-octane parkour, glowing laser reflections, and synchronized robotic vocal synth choreography with rapid 2-second beat-synced cuts during the chorus and solo drops.`
  },
  {
    id: 'vintage_roadtrip',
    title: 'Indie Super 8 Roadtrip & Campfire',
    emoji: '🚗',
    mediaId: 'super8_vhs',
    ambianceId: 'sunset_golden',
    genreId: 'lofi_indie',
    prompt: `A group of creative wanderers on an endless Pacific Coast highway journey in a vintage 1974 convertible. Super 8 warm film grain, diner milkshakes, beach campfires with acoustic guitar singalongs, and nostalgic slow-motion sunset smiles with extended lingering holds during intros and outros.`
  },
  {
    id: 'anime_shonen',
    title: 'Anime Shonen Battle & Awakening',
    emoji: '⚔️',
    mediaId: 'anime_manga',
    ambianceId: 'high_voltage',
    genreId: 'rock_metal',
    prompt: `A warrior with glowing celestial aura unleashing power against towering spirit titans on floating crystalline islands. Rhythmic sword clashes synchronized with guitar riffs, hand-drawn 2D impact frames, and dramatic vocal screaming cutaways during the high-energy solo and chorus peaks.`
  }
];

export const MusicVideoStudioTab: React.FC<MusicVideoStudioTabProps> = ({
  activeSong,
  allSongs = [],
  onSelectSong,
  onRenderVideo,
  isEncoding = false,
  encodingProgress = 0,
  songCredits = 10,
  onOpenPricingModal,
  onDeductSongCredits,
  userTier = 'free'
}) => {
  // Exploratory Questionnaire Choices
  const [selectedMediaType, setSelectedMediaType] = useState<string>('cinema_real');
  const [selectedAmbiance, setSelectedAmbiance] = useState<string>('sunset_golden');
  const [selectedGenre, setSelectedGenre] = useState<string>('country_americana');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '2.39:1' | '1:1'>('16:9');
  const [userStoryPrompt, setUserStoryPrompt] = useState<string>(() => STORY_PRESETS[0].prompt);

  // Saved Cast Profile Folders & Local Persistence
  const [castFolders, setCastFolders] = useState<CastProfileFolder[]>(() => loadSavedCastFolders());
  const [activeCastFolderId, setActiveCastFolderId] = useState<string>(() => {
    const loaded = loadSavedCastFolders();
    return loaded[0]?.id || 'folder_western_romance';
  });

  // Modals state
  const [showModelGeneratorModal, setShowModelGeneratorModal] = useState<boolean>(false);
  const [showCastProfileManagerModal, setShowCastProfileManagerModal] = useState<boolean>(false);
  const [showExpandScriptModal, setShowExpandScriptModal] = useState<boolean>(false);
  const [modelToEditInGenerator, setModelToEditInGenerator] = useState<CustomUploadedModel | null>(null);
  const [generatorTargetFolderId, setGeneratorTargetFolderId] = useState<string>(() => activeCastFolderId);

  // Custom Uploaded Models & Media Assets in Active Project
  const [uploadedModels, setUploadedModels] = useState<CustomUploadedModel[]>(() => {
    const loaded = loadSavedCastFolders();
    if (loaded.length > 0 && loaded[0].models?.length > 0) {
      return loaded[0].models;
    }
    return [
      {
        id: 'model_cowgirl',
        folderId: 'folder_western_romance',
        name: 'Beautiful Cowgirl',
        role: 'lead_character',
        mediaUrl: cowgirlImg || activeSong?.coverImageUrl || createProceduralCoverArtSvg('Cowgirl', 'Denim Stetson Portrait'),
        mediaType: 'image',
        faceConsistencyPrompt: 'striking cowgirl with caramel sunlit hair, turquoise earrings, cream Stetson hat, confident emotive eyes',
        wardrobePrompt: 'fitted denim jacket with turquoise embroidery, suede fringe, cream felt Stetson',
        isCrowdGroup: false
      },
      {
        id: 'model_cowboy',
        folderId: 'folder_western_romance',
        name: 'Handsome Cowboy',
        role: 'lead_character',
        mediaUrl: cowboyImg || createProceduralCoverArtSvg('Cowboy', 'Weathered Leather Ford'),
        mediaType: 'image',
        faceConsistencyPrompt: 'rugged handsome cowboy, late 20s, stubble beard, contemplative blue eyes, weathered brown cowboy hat',
        wardrobePrompt: 'faded blue pearl-snap western shirt, worn leather belt with silver buckle, leather boots',
        isCrowdGroup: false
      },
      {
        id: 'model_band',
        folderId: 'folder_western_romance',
        name: 'Echo Canyon Band',
        role: 'performer',
        mediaUrl: bandImg || createProceduralCoverArtSvg('Echo Canyon Band', 'Americana Stage'),
        mediaType: 'image',
        faceConsistencyPrompt: '4-piece Americana band: lead acoustic guitarist, Telecaster player, upright bassist, and drummer under warm stage bulbs',
        wardrobePrompt: 'vintage western stage suits, rustic vests, boots',
        isCrowdGroup: false
      },
      {
        id: 'model_vehicles',
        folderId: 'folder_western_romance',
        name: 'Vehicles (Jeep Rubicon & F-150 Ford)',
        role: 'vehicle_prop',
        mediaUrl: vehiclesImg || createProceduralCoverArtSvg('Vehicles', 'Jeep & Ford Truck'),
        mediaType: 'image',
        faceConsistencyPrompt: 'High-gloss black metallic Jeep Rubicon with polished chrome trim vs. weathered rustic 1978 Ford F-150 truck with faded red paint',
        wardrobePrompt: 'Polished modern aesthetic vs. vintage rustic patina',
        isCrowdGroup: false
      },
      {
        id: 'model_crowd',
        folderId: 'folder_western_romance',
        name: 'Canyon Festival Crowd (No Limit)',
        role: 'crowd_extra',
        mediaUrl: crowdImg || createProceduralCoverArtSvg('Crowd Scene', 'Saloon Festival Fans'),
        mediaType: 'image',
        faceConsistencyPrompt: 'Diverse crowd of enthusiastic concertgoers and rodeo fans cheering and clapping to the beat under string lights',
        wardrobePrompt: 'Western hats, denim, flannel, boots, festival wristbands',
        isCrowdGroup: true
      }
    ];
  });

  // Model creation legacy form state
  const [newModelName, setNewModelName] = useState('');
  const [newModelRole, setNewModelRole] = useState<CustomUploadedModel['role']>('lead_character');
  const [newModelFacePrompt, setNewModelFacePrompt] = useState('');
  const [newModelWardrobePrompt, setNewModelWardrobePrompt] = useState('');
  const [isCrowdCheck, setIsCrowdCheck] = useState(false);
  const [showModelUploadModal, setShowModelUploadModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Generated Script & Storyboard Outputs
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [logline, setLogline] = useState<string>('');
  const [directorTreatment, setDirectorTreatment] = useState<string>('');
  const [characterProfiles, setCharacterProfiles] = useState<CharacterProfileNode[]>([]);
  const [scenes, setScenes] = useState<VideoSceneNode[]>([]);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [generationSource, setGenerationSource] = useState<string>('');
  const [structureAnalysis, setStructureAnalysis] = useState<SongStructureAnalysis | null>(null);

  // Filter or selection state for scenes
  const [sceneFilter, setSceneFilter] = useState<'all' | 'intro' | 'verse' | 'prechorus' | 'chorus' | 'solo' | 'bridge' | 'outro' | 'crowd'>('all');

  // Scene-by-Scene Review, Editing & Sequential Generation State
  const [selectedSceneIndex, setSelectedSceneIndex] = useState<number>(0);
  const [isSceneEditModalOpen, setIsSceneEditModalOpen] = useState<boolean>(false);
  const [editingScene, setEditingScene] = useState<VideoSceneNode | null>(null);

  // Audio Player & Live Timeline Sync State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [audioVolume, setAudioVolume] = useState<number>(0.85);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [activeTimelineIndex, setActiveTimelineIndex] = useState<number>(0);
  const [parsedTimeline, setParsedTimeline] = useState<ParsedTimelineSegment[]>([]);

  // Visualizer Canvas Ref
  const visualizerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Track previous song ID to trigger automatic data transfer whenever song changes
  const prevSongIdRef = useRef<string | null>(null);

  // Derive active options
  const activeMedia = MEDIA_TYPES.find(m => m.id === selectedMediaType) || MEDIA_TYPES[0];
  const activeAmb = AMBIANCE_OPTIONS.find(a => a.id === selectedAmbiance) || AMBIANCE_OPTIONS[0];
  const activeGen = MUSIC_GENRES.find(g => g.id === selectedGenre) || MUSIC_GENRES[0];

  // Derive Production Estimates (Cost, Render Time, Quota)
  const productionEstimates = calculateProductionEstimates(
    scenes,
    duration || 180,
    uploadedModels
  );

  // Helper to extract lyrics timeline
  const extractLyricsTimeline = (lyricsRaw?: string, totalDuration: number = 180): ParsedTimelineSegment[] => {
    const analysis = analyzeSongStructure(lyricsRaw, totalDuration, activeSong?.bpm || 120);
    setStructureAnalysis(analysis);

    return analysis.sections.map((sec, idx) => {
      const timeStr = `${formatSecondsToTime(sec.startTimeSec)} - ${formatSecondsToTime(sec.endTimeSec)}`;
      return {
        id: sec.id,
        timeRange: timeStr,
        startTimeSec: sec.startTimeSec,
        endTimeSec: sec.endTimeSec,
        sectionTitle: `[${sec.name}]`,
        lyricText: sec.lyricSnippet || (
          sec.type === 'intro' ? 'Atmospheric acoustic build & setting the world' :
          sec.type === 'verse' ? 'Narrative storytelling & character longing' :
          sec.type === 'prechorus' ? 'Rapid rising tension & rhythmic count-in' :
          sec.type === 'chorus' ? 'High-energy chorus elevation with crowd celebration' :
          sec.type === 'solo' ? 'Virtuoso instrumental solo performance' :
          sec.type === 'bridge' ? 'Reflective memories & bittersweet turning point' :
          'Peaceful sunset resolution fading into twilight'
        )
      };
    });
  };

  // Comprehensive Beat-Synced Dynamic Procedural Script Generator (> 5 Scenes)
  const generateProceduralTreatment = (customPrompt?: string) => {
    const storyText = customPrompt !== undefined ? customPrompt : userStoryPrompt;
    const songTitle = activeSong?.title || 'Echoes of the Canyon';
    const trackDuration = duration || 180;
    const trackBpm = activeSong?.bpm || 120;

    const analysis = analyzeSongStructure(activeSong?.lyrics, trackDuration, trackBpm);
    setStructureAnalysis(analysis);

    const isWestern = /cowboy|cowgirl|jeep|ford|canyon|western|ranch|store/i.test(storyText);

    // Characters Continuity Anchors
    const characters: CharacterProfileNode[] = uploadedModels.map(m => ({
      name: m.name,
      description: `${m.faceConsistencyPrompt}. Wardrobe: ${m.wardrobePrompt}`
    }));

    // Build dynamic scenes based on musical sections (Intro, Verse 1, Pre-Chorus 1, Chorus 1, Verse 2, Chorus 2, Solo, Bridge, Final Chorus, Outro)
    // Delivering 8 to 12 beat-synced scenes for full songs
    const generatedScenes: VideoSceneNode[] = [];
    let currentSceneNumber = 1;

    analysis.sections.forEach((sec, sIdx) => {
      const isIntro = sec.type === 'intro';
      const isChorus = sec.type === 'chorus';
      const isSolo = sec.type === 'solo';
      const isPreChorus = sec.type === 'prechorus';
      const isBridge = sec.type === 'bridge';
      const isOutro = sec.type === 'outro';
      const isVerse = sec.type === 'verse';

      // Decide custom models assigned to this scene (max 5 per scene unless crowd)
      let assignedModelIds: string[] = [];
      let isCrowd = sec.isCrowdFriendly || false;

      if (isCrowd) {
        // Crowd scene doesn't need strict models or uses the crowd model
        assignedModelIds = uploadedModels.filter(m => m.isCrowdGroup || m.role === 'performer').map(m => m.id);
      } else if (isIntro) {
        // Intro features Cowgirl & Jeep arrival
        assignedModelIds = uploadedModels.filter(m => m.name.includes('Cowgirl') || m.name.includes('Vehicles')).slice(0, 2).map(m => m.id);
      } else if (isVerse) {
        // Verse features Cowboy & Old Ford watching
        assignedModelIds = uploadedModels.filter(m => m.name.includes('Cowboy') || m.name.includes('Vehicles')).slice(0, 2).map(m => m.id);
      } else if (isChorus) {
        // Chorus features romance flashback + band + crowd
        assignedModelIds = uploadedModels.slice(0, 5).map(m => m.id);
      } else if (isSolo) {
        // Solo features Band performance & lead guitarist
        assignedModelIds = uploadedModels.filter(m => m.name.includes('Band') || m.name.includes('Crowd')).map(m => m.id);
      } else if (isBridge) {
        // Bridge features Highway drive
        assignedModelIds = uploadedModels.filter(m => m.name.includes('Cowboy') || m.name.includes('Vehicles')).slice(0, 2).map(m => m.id);
      } else {
        // Outro features sunset landscape & truck
        assignedModelIds = uploadedModels.filter(m => m.name.includes('Vehicles') || m.name.includes('Cowboy')).slice(0, 2).map(m => m.id);
      }

      // Ensure max 5 limit strictly unless crowd
      if (!isCrowd && assignedModelIds.length > 5) {
        assignedModelIds = assignedModelIds.slice(0, 5);
      }

      // Generate prompt tailored to this specific section's energy and narrative arc
      let scenePrompt = '';
      let cameraMov = activeGen.cameraMovement;
      let lighting = activeAmb.lighting;
      let location = 'Rustic Country Town & Canyon';

      if (isWestern) {
        if (isIntro) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - Establishing Arrival] A sleek black metallic Jeep Rubicon glides smoothly outside a rustic wooden country store in blazing golden hour sunset. The beautiful cowgirl with caramel hair and a cream Stetson steps down in slow motion, flips her hair over her shoulder, and walks gracefully toward the store porch. ${activeMedia.styleKeywords}. Warm amber backlight, dust motes dancing in sunlight, anamorphic lens flare.`;
          cameraMov = 'Low-Angle Smooth Tracking Shot following boots to porch';
          location = 'Rustic Country General Store Porch';
        } else if (isVerse && sIdx === 1) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - The Distant Gaze] Cinematic whip pan across sun-baked gravel lot to a weathered 1978 Ford pickup parked under the shade of an old oak tree. Inside the cab, the handsome cowboy in a faded pearl-snap shirt and worn leather hat watches her silently through the dusty windshield with deep emotional longing. She doesn't see him. ${activeMedia.styleKeywords}. Intimate depth of field.`;
          cameraMov = 'Slow Horizontal Whip-Pan to Medium Close-Up';
          location = 'Far Corner of Dusty Parking Lot';
        } else if (isPreChorus) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - Rising Tension] Rapid montage: Cowgirl pausing on porch feeling a familiar presence; cowboy's weathered hands gripping the steering wheel; heartbeat rhythm of drum stick count-in on the soundstage. ${activeMedia.styleKeywords}. High shutter speed kinetic cuts.`;
          cameraMov = 'Rapid Push-In & Tight Shutter Snap';
          location = 'Store Porch & Ford Cab Interior';
        } else if (isChorus) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - Flashback & Band Climax] Vibrant rapid-cut flashback sequence: The cowboy and cowgirl laughing together around a roaring campfire in Echo Canyon, dancing slowly in truck bed. Split cut to the Echo Canyon Band passionately performing the song on a wooden stage with warm Edison bulbs and glowing vintage tube amplifiers, with enthusiastic crowd cheering. ${activeMedia.styleKeywords}. Firelight glow, high emotional contrast.`;
          cameraMov = 'Kinetic Orbiting Steadicam cutting between romance and stage';
          lighting = 'Warm romantic firelight blended with golden stage wash';
          location = 'Echo Canyon Campfire & Barn Stage';
        } else if (isVerse && sIdx > 1) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - Bitter Departure] Return to present day reality. Cowgirl enters the general store doors. Cowboy lowers his hat brim with a sorrowful exhale, turns the ignition key as the old Ford truck engine rumbles to life with a puff of golden exhaust dust. ${activeMedia.styleKeywords}. Bittersweet cinematic melancholy.`;
          cameraMov = 'Medium Tracking Shot on truck ignition & rear mirror';
          location = 'Dusty Parking Lot & Store Doors';
        } else if (isSolo) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - Virtuoso Solo Performance] High-energy performance close-ups: Echo Canyon Band lead guitarist ripping a blazing Telecaster solo on wooden stage with spark pyrotechnics and crowd patrons cheering and stomping boots to the beat. Handheld kinetic whip zooms. ${activeMedia.styleKeywords}.`;
          cameraMov = 'High-Speed Handheld Whip Zooms & Low Angle Stage Crane';
          lighting = 'High voltage stage strobes and warm filament wash';
          location = 'Live Concert Stage & Festival Crowd';
        } else if (isBridge) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - Lingering Highway Drift] Dreamy slow-motion silhouette: Cowboy driving onto two-lane desert highway, his rearview mirror reflecting the shrinking country store. Overlaid double exposure of their hands holding during sunrise. ${activeMedia.styleKeywords}. Soft focus diffusion.`;
          cameraMov = 'Slow Anamorphic Side Dolly Tracking alongside truck';
          lighting = 'Blazing sunset horizon with long cast shadows';
          location = 'Two-Lane Desert Highway';
        } else if (isOutro) {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - Sunset Resolution] Epic wide anamorphic crane pull-out ascending 100 feet into the purple twilight sky. The old Ford truck drives into the setting Arizona sun as final guitar reverberation fades out peacefully. Final close-up of cowgirl smiling softly with an old photograph. ${activeMedia.styleKeywords}. Deep indigo and magenta twilight afterglow.`;
          cameraMov = 'Slow Anamorphic Crane Pull-Out into expansive twilight landscape';
          lighting = 'Deep twilight indigo and magenta afterglow';
          location = 'Open Highway & Canyon Overlook';
        } else {
          scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name}] Visual sequence continuing the cinematic narrative with ${activeMedia.styleKeywords}. Lighting: ${lighting}. High emotional continuity.`;
        }
      } else {
        // Generic dynamic screenplay for any story prompt
        scenePrompt = `(${activeMedia.name} style, ${aspectRatio}) [${sec.name} - ${(sec.cutPacing || sec.pacing || 'medium_flow').toUpperCase()}] ${storyText ? storyText.substring(0, 160) : 'Cinematic performance and narrative progression'}. ${activeMedia.styleKeywords}. Lighting: ${lighting}. Camera choreography: ${cameraMov}. Section energy: ${sec.energyLevel}/10.`;
      }

      const sceneNode: VideoSceneNode = {
        id: `scene_${currentSceneNumber}`,
        sceneNumber: currentSceneNumber,
        timeRange: `${formatSecondsToTime(sec.startTimeSec)} - ${formatSecondsToTime(sec.endTimeSec)}`,
        startTimeSec: sec.startTimeSec,
        endTimeSec: sec.endTimeSec,
        durationSec: sec.durationSec,
        sectionType: sec.type,
        sectionName: sec.name,
        pacing: sec.cutPacing,
        energyLevel: sec.energyLevel,
        isCrowdScene: isCrowd,
        assignedModelIds,
        customModelNames: uploadedModels.filter(m => assignedModelIds.includes(m.id)).map(m => m.name),
        lyricSegment: sec.lyricSnippet || `[${sec.name}] Musical progression & emotional cue`,
        visualPrompt: scenePrompt,
        cameraMovement: cameraMov,
        lightingStyle: lighting,
        location,
        isLipSyncEnabled: !isIntro && !isOutro,
        lipSyncSensitivity: sec.energyLevel > 7 ? 95 : 80,
        status: 'rendered',
        previewImageUrl: activeSong?.coverImageUrl || createProceduralCoverArtSvg(songTitle, `Scene ${currentSceneNumber} ${sec.name}`)
      };
      generatedScenes.push(sceneNode);

      currentSceneNumber++;
    });

    const generatedLogline = `A multi-scene (${generatedScenes.length} beat-synced clips) cinematic music video in ${activeMedia.name} aesthetic with variable clip durations matching musical breakdown from atmospheric Intros to high-octane Chorus peaks.`;
    const treatmentText = `Director's Master Screenplay: Directed across ${generatedScenes.length} dynamic, beat-synced scenes. Pacing intelligently varies from rapid 2-4s cuts in high-energy Chorus/Solos to lingering 18-25s shots for Intro/Bridge/Outro. Strict character continuity is maintained using ${uploadedModels.length} custom model anchors (max 5 per scene limit enforced; unconstrained for crowd scenes).`;

    setLogline(generatedLogline);
    setDirectorTreatment(treatmentText);
    setCharacterProfiles(characters);
    setScenes(generatedScenes);

    // Asynchronously render composite visual frame for ONLY the first active scene (one scene at a time workflow)
    if (generatedScenes.length > 0) {
      const firstScene = generatedScenes[0];
      generateSceneVisualComposite(firstScene, uploadedModels).then((comp) => {
        if (comp) {
          setScenes(prev => prev.map(s => s.id === firstScene.id ? { ...s, previewImageUrl: comp } : s));
        }
      }).catch((err) => {
        console.warn("Notice: Initial scene visual generation:", err);
      });
    }
  };

  // AUTOMATIC SYNCHRONIZATION: Whenever activeSong changes or is loaded, extract timeline, lyrics, audio, and cover art!
  useEffect(() => {
    const currentSongId = activeSong?.id || null;
    const timeline = extractLyricsTimeline(activeSong?.lyrics, duration || 180);
    setParsedTimeline(timeline);

    // If song changed or on initial mount, regenerate treatment with the song's context
    if (prevSongIdRef.current !== currentSongId || !logline) {
      prevSongIdRef.current = currentSongId;
      generateProceduralTreatment();
      
      // If audio player is running, pause and reset to beginning
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        setIsPlayingAudio(false);
        setCurrentTime(0);
      }
    }
  }, [activeSong?.id, activeSong?.lyrics, activeSong?.title, activeSong?.bpm, uploadedModels.length]);

  // Handle live audio visualizer animation on canvas
  useEffect(() => {
    const canvas = visualizerCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let phase = 0;
    const renderVisualizer = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const barCount = 48;
      const barWidth = width / barCount;
      phase += 0.05;

      for (let i = 0; i < barCount; i++) {
        const factor = isPlayingAudio 
          ? Math.sin(phase + i * 0.3) * 0.4 + Math.cos(phase * 1.5 + i * 0.2) * 0.4 + 0.5
          : 0.15 + Math.sin(i * 0.4) * 0.08;
        
        const barHeight = Math.max(4, factor * height * 0.85);
        const x = i * barWidth;
        const y = height - barHeight;

        // Gradient coloring
        const grad = ctx.createLinearGradient(0, height, 0, 0);
        grad.addColorStop(0, '#9333ea');
        grad.addColorStop(0.5, '#ec4899');
        grad.addColorStop(1, '#38bdf8');

        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y, barWidth - 2, barHeight);
      }

      if (isPlayingAudio) {
        animationFrameRef.current = requestAnimationFrame(renderVisualizer);
      }
    };

    renderVisualizer();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlayingAudio]);

  // Audio Playback Handlers
  const togglePlayAudio = () => {
    if (!audioRef.current) return;
    if (isPlayingAudio) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlayingAudio(true);
      }).catch(err => {
        console.warn("Audio playback issue:", err);
      });
    }
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const cur = audioRef.current.currentTime;
    setCurrentTime(cur);

    // Sync active timeline index with boundary tolerance
    const foundIndex = parsedTimeline.findIndex((t, i) => 
      cur >= (t.startTimeSec - 0.15) && (cur < t.endTimeSec || (i === parsedTimeline.length - 1 && cur <= t.endTimeSec + 2))
    );
    if (foundIndex !== -1 && foundIndex !== activeTimelineIndex) {
      setActiveTimelineIndex(foundIndex);
    }
  };

  const handleLoadedMetadata = () => {
    if (!audioRef.current) return;
    const dur = audioRef.current.duration;
    if (dur && !isNaN(dur)) {
      setDuration(dur);
      setParsedTimeline(extractLyricsTimeline(activeSong?.lyrics, dur));
    }
  };

  const handleSeek = (newTimeSec: number) => {
    if (!audioRef.current) return;
    try {
      audioRef.current.currentTime = newTimeSec;
      setCurrentTime(newTimeSec);
    } catch (e) {
      console.warn("Seek error:", e);
    }
  };

  const handleSectionClick = (startTime: number, index: number) => {
    setActiveTimelineIndex(index);
    handleSeek(startTime);
    if (audioRef.current && !isPlayingAudio) {
      audioRef.current.play().then(() => {
        setIsPlayingAudio(true);
      }).catch(err => {
        console.warn("Audio autoplay blocked or failed:", err);
      });
    }
  };

  // AI-Powered Comprehensive Director Synthesizer (Server Gemini API + Instant Semantic Fallback)
  const handleDirectWithAI = async (overridePrompt?: string) => {
    setIsGenerating(true);
    const targetStory = overridePrompt !== undefined ? overridePrompt : userStoryPrompt;
    const songTitle = activeSong?.title || 'Music Track';
    const lyricsText = activeSong?.lyrics ? activeSong.lyrics.substring(0, 1500) : 'Instrumental / Melodic performance';
    const trackDuration = duration || 180;
    const trackBpm = activeSong?.bpm || 120;

    try {
      console.log("[Video Director] Requesting dynamic screenplay generation with beat-sync and variable scenes...");
      const response = await fetch('/api/video-director/generate-screenplay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songTitle,
          lyrics: lyricsText,
          userStoryPrompt: targetStory,
          mediaType: activeMedia.name,
          mediaCategory: activeMedia.category,
          styleKeywords: activeMedia.styleKeywords,
          directorRef: activeMedia.directorRef,
          ambianceName: activeAmb.name,
          ambianceLighting: activeAmb.lighting,
          ambiancePalette: activeAmb.colorPalette,
          genreName: activeGen.name,
          genreEnergy: activeGen.energyVibe,
          cameraMovement: activeGen.cameraMovement,
          aspectRatio,
          bpm: trackBpm,
          songDurationSec: trackDuration,
          customModels: uploadedModels.map(m => ({
            name: m.name,
            role: m.role,
            faceConsistencyPrompt: m.faceConsistencyPrompt,
            wardrobePrompt: m.wardrobePrompt,
            isCrowd: m.isCrowdGroup
          }))
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data && data.success) {
          if (data.logline) setLogline(data.logline);
          if (data.directorTreatment) setDirectorTreatment(data.directorTreatment);
          if (Array.isArray(data.characterProfiles)) setCharacterProfiles(data.characterProfiles);
          if (data.source) setGenerationSource(data.source);

          if (Array.isArray(data.scenes) && data.scenes.length > 0) {
            const formattedScenes: VideoSceneNode[] = data.scenes.map((s: any, idx: number) => {
              const node: VideoSceneNode = {
                id: `ai_scene_${idx + 1}`,
                sceneNumber: s.sceneNumber || idx + 1,
                timeRange: s.timeRange || `Scene ${idx + 1}`,
                durationSec: s.durationSec || 15,
                sectionType: s.sectionType || 'verse',
                sectionName: s.sectionName || `Scene ${idx + 1}`,
                pacing: s.pacing || 'medium_flow',
                energyLevel: s.energyLevel || 5,
                isCrowdScene: s.isCrowdScene || false,
                assignedModelIds: s.assignedModelIds || [],
                customModelNames: uploadedModels.filter(m => (s.assignedModelIds || []).includes(m.id)).map(m => m.name),
                lyricSegment: s.lyricSegment || `Segment ${idx + 1}`,
                visualPrompt: s.visualPrompt || `${activeMedia.name} visual rendering with ${activeAmb.lighting}`,
                cameraMovement: s.cameraMovement || activeGen.cameraMovement,
                lightingStyle: s.lightingStyle || activeAmb.lighting,
                location: s.location || 'Studio Set',
                isLipSyncEnabled: s.isLipSyncEnabled !== undefined ? s.isLipSyncEnabled : true,
                lipSyncSensitivity: s.lipSyncSensitivity || 85,
                status: 'rendered',
                previewImageUrl: activeSong?.coverImageUrl || createProceduralCoverArtSvg(songTitle, `Scene ${idx + 1} ${s.sectionName || ''}`)
              };
              return node;
            });
            setScenes(formattedScenes);
            setSelectedSceneIndex(0);

            // Asynchronously generate rich visual composite for ONLY the first active scene (one scene at a time workflow)
            if (formattedScenes.length > 0) {
              const firstScene = formattedScenes[0];
              generateSceneVisualComposite(firstScene, uploadedModels).then((comp) => {
                if (comp) {
                  setScenes(prev => prev.map(s => s.id === firstScene.id ? { ...s, previewImageUrl: comp } : s));
                }
              }).catch((err) => {
                console.warn("Notice: Initial AI scene visual generation:", err);
              });
            }
            return;
          }
        }
      }

      console.warn("[Video Director] Server API response was not successful, applying beat-synced procedural engine.");
      generateProceduralTreatment(targetStory);
    } catch (err: any) {
      console.warn("[Video Director] Live AI Directing encountered network error, applying procedural builder:", err);
      generateProceduralTreatment(targetStory);
    } finally {
      setIsGenerating(false);
    }
  };

  // Upload Custom Model (Image / Video) Handler
  const handleModelFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const newModel: CustomUploadedModel = {
        id: `custom_model_${Date.now()}`,
        name: newModelName.trim() || file.name.replace(/\.[^/.]+$/, ""),
        role: newModelRole,
        mediaUrl: dataUrl,
        mediaType: isVideo ? 'video' : 'image',
        faceConsistencyPrompt: newModelFacePrompt.trim() || `${newModelName || 'Custom character'} facial consistency anchor`,
        wardrobePrompt: newModelWardrobePrompt.trim() || 'Cohesive styled wardrobe matching aesthetic',
        isCrowdGroup: isCrowdCheck
      };

      setUploadedModels(prev => [...prev, newModel]);
      // Reset form
      setNewModelName('');
      setNewModelFacePrompt('');
      setNewModelWardrobePrompt('');
      setIsCrowdCheck(false);
      setShowModelUploadModal(false);
    };

    reader.readAsDataURL(file);
  };

  // Model Generator Modal Handlers
  const handleOpenModelGenerator = (folderId?: string, modelToEdit?: CustomUploadedModel) => {
    setGeneratorTargetFolderId(folderId || activeCastFolderId);
    setModelToEditInGenerator(modelToEdit || null);
    setShowModelGeneratorModal(true);
  };

  const handleModelSavedFromGenerator = (savedModel: CustomUploadedModel, folderId: string, applyToProject: boolean = true) => {
    const updatedFolders = saveModelToFolder(folderId, savedModel);
    setCastFolders(updatedFolders);

    if (applyToProject) {
      setUploadedModels(prev => {
        const existingIdx = prev.findIndex(m => m.id === savedModel.id);
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = savedModel;
          return next;
        }
        return [...prev, savedModel];
      });
    }
  };

  // Apply Cast Profile Folder to Project
  const handleApplyFolderToProject = (folder: CastProfileFolder, mode: 'replace' | 'merge' = 'replace') => {
    setActiveCastFolderId(folder.id);
    if (mode === 'replace') {
      setUploadedModels([...folder.models]);
    } else {
      setUploadedModels(prev => {
        const existingIds = new Set(prev.map(p => p.id));
        const additions = folder.models.filter(m => !existingIds.has(m.id));
        return [...prev, ...additions];
      });
    }
  };

  // Save current project models as a new folder
  const handleSaveProjectAsNewFolder = () => {
    const folderName = prompt('Enter a name for this new Cast Profile Folder:', `${activeSong?.title || 'Project'} Cast Roster`);
    if (!folderName?.trim()) return;

    const newFolder = createCastProfileFolder(folderName.trim(), `Exported cast from project "${activeSong?.title || 'Music Video'}"`, '#8b5cf6');
    // save current models into this new folder
    let currentFolders = loadSavedCastFolders();
    const updatedWithModels = currentFolders.map(f => {
      if (f.id === newFolder.id) {
        return {
          ...f,
          models: uploadedModels.map(m => ({ ...m, folderId: newFolder.id }))
        };
      }
      return f;
    });
    saveCastFolders(updatedWithModels);
    setCastFolders(updatedWithModels);
    setActiveCastFolderId(newFolder.id);
    alert(`Successfully saved ${uploadedModels.length} models to folder "${folderName}"!`);
  };

  // Remove uploaded model from active project
  const handleRemoveModel = (id: string) => {
    setUploadedModels(prev => prev.filter(m => m.id !== id));
  };

  // Scene Editing & Review Handlers
  const handleOpenEditScene = (scene: VideoSceneNode) => {
    setEditingScene(scene);
    setIsSceneEditModalOpen(true);
  };

  const handleUpdateScene = (updatedScene: VideoSceneNode) => {
    setScenes(prev => prev.map(s => s.id === updatedScene.id ? updatedScene : s));
  };

  const handleRegenerateSceneVisual = async (sceneToRegen: VideoSceneNode) => {
    try {
      const freshVisual = await generateSceneVisualComposite(sceneToRegen, uploadedModels);
      const updated: VideoSceneNode = {
        ...sceneToRegen,
        previewImageUrl: freshVisual,
        status: 'rendered'
      };
      handleUpdateScene(updated);
    } catch (err) {
      console.warn("Failed to regenerate visual composite:", err);
    }
  };

  // Select Preset Storyline
  const handleSelectPreset = (preset: typeof STORY_PRESETS[0]) => {
    setSelectedMediaType(preset.mediaId);
    setSelectedAmbiance(preset.ambianceId);
    setSelectedGenre(preset.genreId);
    setUserStoryPrompt(preset.prompt);
    handleDirectWithAI(preset.prompt);
  };

  // Auto-fill an imaginative prompt based on lyrics & beat structure
  const handleAutoSuggestStory = () => {
    const title = activeSong?.title || 'Song';
    const suggestions = [
      `A handsome cowboy and a beautiful cowgirl in a dusty Texas town. She drives a sleek loaded Jeep; he watches from a vintage Ford truck, sparking tender memories. Include rapid crowd/patron cuts during chorus & solos, and lingering wide shots for intros and highway outros.`,
      `A solitary wanderer crossing golden desert highways with acoustic guitar echoes under starry skies, synchronizing rapid beat-synced cuts with drum transitions and chorus drops.`,
      `A high-energy live performance with the Echo Canyon Band playing on an open barn stage with warm string lights, vintage tube amps, and full saloon crowd celebration.`,
      `An intimate character romance framed by ${activeAmb.lighting} with synchronized lip movements, variable shot lengths, and nostalgic flashbacks.`
    ];
    const pick = suggestions[Math.floor(Math.random() * suggestions.length)];
    setUserStoryPrompt(pick);
  };

  // Copy single prompt
  const handleCopyPrompt = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPromptId(id);
    setTimeout(() => setCopiedPromptId(null), 2000);
  };

  // Copy full storyboard manifest
  const handleCopyAllPrompts = () => {
    const fullManifest = [
      `=== AI MUSIC VIDEO DIRECTOR MANIFEST (BEAT-SYNCED & VARIABLE LENGTHS) ===`,
      `Track: ${activeSong?.title || 'Music Track'} (${duration ? `${Math.round(duration)}s` : '180s'} @ ${activeSong?.bpm || 120} BPM)`,
      `Total Scene Count: ${scenes.length} Scenes`,
      `Visual Medium: ${activeMedia.name} (${activeMedia.category})`,
      `Ambiance / Mood: ${activeAmb.name}`,
      `Music Genre Style: ${activeGen.name}`,
      `Aspect Ratio: ${aspectRatio}`,
      `\nLOGLINE:\n${logline}`,
      `\nDIRECTOR'S TREATMENT:\n${directorTreatment}`,
      uploadedModels.length > 0 ? `\nCUSTOM UPLOADED MODELS & MEDIA CONTINUITY:\n${uploadedModels.map(m => `• ${m.name} (${m.role}${m.isCrowdGroup ? ' - Crowd / No Limit' : ''}): ${m.faceConsistencyPrompt} | Wardrobe: ${m.wardrobePrompt}`).join('\n')}` : '',
      `\n=== SCENE-BY-SCENE STORYBOARD PROMPTS (For Runway Gen-3 / Sora / Kling / Luma) ===`,
      ...scenes.map(s => `\n[SCENE ${s.sceneNumber}] (${s.timeRange} | ${s.durationSec}s | ${s.sectionName || s.sectionType} | Pacing: ${s.pacing})\nLyrics Cue: ${s.lyricSegment}\nModels Assigned: ${s.isCrowdScene ? 'Crowd Scene (No Limit)' : s.customModelNames?.join(', ') || 'Story Characters (Max 5)'}\nCamera: ${s.cameraMovement}\nLighting: ${s.lightingStyle}\nLocation: ${s.location}\nLip Sync: ${s.isLipSyncEnabled ? `Enabled (${s.lipSyncSensitivity}%)` : 'Disabled'}\nPROMPT:\n${s.visualPrompt}\n`)
    ].join('\n');

    navigator.clipboard.writeText(fullManifest);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  // Filtered scenes
  const filteredScenes = scenes.filter(s => {
    if (sceneFilter === 'all') return true;
    if (sceneFilter === 'crowd') return s.isCrowdScene;
    return s.sectionType === sceneFilter;
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300 pb-16 font-sans text-left">
      
      {/* Hidden audio element for synchronous music playback and lyrics timeline scrubbing */}
      {activeSong?.audioUrl && (
        <audio
          ref={audioRef}
          src={activeSong.audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => setIsPlayingAudio(false)}
        />
      )}

      {/* TOP HEADER: Active Track Details, Live Music Player, Album Art, and Auto-Loaded Status */}
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          
          {/* Left info badge */}
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-500/25">
                <Clapperboard className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold tracking-widest uppercase bg-purple-950/80 text-purple-300 border border-purple-800/60 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 w-fit">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>Auto-Synced: Music, Lyrics, Covers & Beat Timeline</span>
                </span>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-0.5">
                  AI Music Video Director & Screenplay Studio
                </h2>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Full music, lyrics, covers, and tempo are automatically loaded. Generates <strong className="text-purple-300">&gt; 5 dynamic beat-synced scenes</strong> with variable durations (rapid cuts for chorus/solos vs. lingering holds for intros/outros) and custom uploaded model character consistency (up to 5 per scene, unconstrained for crowd scenes).
            </p>
          </div>

          {/* Right Song Controller & Video Render Suite */}
          <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row items-center gap-4 shrink-0 shadow-lg">
            {activeSong ? (
              <div className="flex items-center gap-3 w-full sm:w-auto">
                {/* Album Cover Art */}
                <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-800 shrink-0 border border-slate-700 shadow-md relative group">
                  {activeSong.coverImageUrl ? (
                    <img src={activeSong.coverImageUrl} alt="Cover" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-purple-400 bg-purple-950/40">
                      <Music className="w-6 h-6" />
                    </div>
                  )}
                  {/* Play overlay */}
                  {activeSong.audioUrl && (
                    <button
                      type="button"
                      onClick={togglePlayAudio}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      {isPlayingAudio ? <Pause className="w-6 h-6 text-white" /> : <Play className="w-6 h-6 text-white" />}
                    </button>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Loaded in Video Project</span>
                  </div>
                  <div className="text-sm font-extrabold text-white truncate max-w-[160px] sm:max-w-[200px]">
                    {activeSong.title || 'Untitled Track'}
                  </div>
                  <div className="text-[11px] text-purple-300 font-medium flex items-center gap-2">
                    <span>{activeSong.bpm ? `${activeSong.bpm} BPM` : '120 BPM'}</span>
                    <span>•</span>
                    <span>{formatSecondsToTime(currentTime)} / {formatSecondsToTime(duration || 180)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400">No active song selected</div>
            )}

            {/* Song Switcher Dropdown */}
            {allSongs.length > 1 && onSelectSong && (
              <div className="w-full sm:w-auto">
                <select
                  value={activeSong?.id || ''}
                  onChange={(e) => onSelectSong(e.target.value)}
                  className="w-full sm:w-auto bg-slate-950 border border-slate-700 text-xs text-slate-200 rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none cursor-pointer"
                >
                  {allSongs.map((s, sIdx) => (
                    <option key={`${s.id}-${sIdx}`} value={s.id}>
                      🎵 {s.title || 'Untitled Track'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Fast Render Buttons */}
            {onRenderVideo && activeSong && (
              <div className="flex items-center gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 sm:border-l border-slate-800 sm:pl-4 flex-wrap">
                <button
                  type="button"
                  disabled={isEncoding}
                  onClick={() => onRenderVideo(activeSong, true)}
                  className="flex-1 sm:flex-initial px-4 py-2 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-black rounded-xl shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer transition-all border border-emerald-300"
                  title="Render full music video with scenes, visuals and synchronized lyrics"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEncoding ? `Rendering (${encodingProgress}%)` : '🎬 Full Music Video'}</span>
                </button>

                <button
                  type="button"
                  disabled={isEncoding}
                  onClick={() => onRenderVideo(activeSong, false)}
                  className="flex-1 sm:flex-initial px-3 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition-all border border-purple-500/30"
                  title="Render reactive spectrum video"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Spectrum Video</span>
                </button>

                <button
                  type="button"
                  disabled={isEncoding}
                  onClick={() => onRenderVideo(activeSong, true)}
                  className="flex-1 sm:flex-initial px-3 py-2 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition-all border border-pink-500/30"
                  title="Render synchronized karaoke lyrics video"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Karaoke Video</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* BEAT-SYNCED TIMELINE & MUSICAL BREAKDOWN VISUALIZER */}
        <div className="mt-6 pt-6 border-t border-slate-800/80 bg-slate-950/70 p-4 sm:p-5 rounded-2xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Transport controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlayAudio}
                className="w-10 h-10 rounded-xl bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center shadow-md shadow-purple-600/30 cursor-pointer transition-transform active:scale-95 shrink-0"
                title={isPlayingAudio ? 'Pause' : 'Play Track'}
              >
                {isPlayingAudio ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>

              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
                  <span>Beat-Sync Engine & Musical Breakdown</span>
                </div>
                <div className="text-xs font-bold text-slate-200">
                  {isPlayingAudio ? '🎵 Beat-Synced Playback Active' : 'Click any section card to jump & play'}
                </div>
              </div>
            </div>

            {/* Audio Waveform Canvas */}
            <div className="flex-1 max-w-xs h-10 bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex items-center justify-center px-2">
              <canvas
                ref={visualizerCanvasRef}
                width={300}
                height={36}
                className="w-full h-full"
              />
            </div>

            {/* Time Stamp & Scrub Bar */}
            <div className="flex items-center gap-3 min-w-[200px]">
              <span className="text-[11px] font-mono font-bold text-slate-400">{formatSecondsToTime(currentTime)}</span>
              <input
                type="range"
                min="0"
                max={duration || 180}
                step="0.5"
                value={currentTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <span className="text-[11px] font-mono font-bold text-purple-300">{formatSecondsToTime(duration || 180)}</span>
            </div>
          </div>

          {/* MUSICAL BREAKDOWN SECTION BADGES (Intro, Verse, Pre-Chorus, Chorus, Solo, Bridge, Outro) */}
          <div className="space-y-1.5 pt-1">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-purple-400" />
                <span>Musical Structure Breakdown ({parsedTimeline.length} Sections Aligned to BPM)</span>
              </span>
              <span className="text-[9px] text-purple-300 font-mono">
                {structureAnalysis?.bpm || 120} BPM • Click Card to Scrub & Play
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2">
              {parsedTimeline.map((segment, idx) => {
                const isActive = activeTimelineIndex === idx;
                const isChorus = segment.sectionTitle.toLowerCase().includes('chorus');
                const isSolo = segment.sectionTitle.toLowerCase().includes('solo');
                const isIntro = segment.sectionTitle.toLowerCase().includes('intro');
                const isOutro = segment.sectionTitle.toLowerCase().includes('outro');

                let badgeColor = 'text-purple-400';
                if (isChorus) badgeColor = 'text-pink-400';
                if (isSolo) badgeColor = 'text-amber-400';
                if (isIntro) badgeColor = 'text-sky-400';
                if (isOutro) badgeColor = 'text-indigo-300';

                return (
                  <button
                    key={segment.id}
                    type="button"
                    onClick={() => handleSectionClick(segment.startTimeSec, idx)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between relative group ${
                      isActive 
                        ? 'bg-gradient-to-br from-purple-900 via-purple-950 to-indigo-950 border-amber-400 text-white shadow-xl ring-2 ring-amber-400/80 scale-[1.02]' 
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {isActive && (
                      <div className="absolute -top-2 right-2 px-1.5 py-0.2 bg-amber-400 text-slate-950 font-black text-[8px] rounded-full uppercase tracking-tighter flex items-center gap-0.5 shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping" />
                        <span>Playing</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-1">
                      <span className={isActive ? 'text-amber-300 font-black flex items-center gap-1' : badgeColor}>
                        {isActive && <Radio className="w-2.5 h-2.5 animate-pulse text-amber-300" />}
                        {segment.sectionTitle}
                      </span>
                      <span className={isActive ? 'text-amber-200 text-[9px] font-bold' : 'text-slate-400 text-[9px]'}>{segment.timeRange}</span>
                    </div>
                    <p className={`text-[10px] line-clamp-1 leading-snug font-sans ${isActive ? 'text-white font-medium' : 'text-slate-300'}`}>
                      {segment.lyricText}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[8px] font-mono text-slate-400">
                      <span className={isActive ? 'text-amber-300/90 font-semibold' : ''}>
                        {isChorus || isSolo ? '⚡ Rapid Cuts' : isIntro || isOutro ? '🌊 Slow Drift' : '🎬 Medium Flow'}
                      </span>
                      <span className={isActive ? 'text-white font-bold' : ''}>{segment.endTimeSec - segment.startTimeSec}s</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

        </div>

      </div>

      {/* CUSTOM MODELS & SAVED PROFILE CAST FOLDERS CONTINUITY MANAGER */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5">
        
        {/* Top Header & Folder Navigation */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="p-2 rounded-xl bg-purple-950/80 border border-purple-800 text-purple-400">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black text-white">
                Character Models & Saved Profile Folders
              </h3>
              <span className="text-[10px] bg-purple-900/60 text-purple-300 border border-purple-700/60 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                {uploadedModels.length} Models in Active Cast
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Manage character consistency anchors, synthesize AI reference models, and organize into saved profile folders. Max <strong>5 per scene</strong> (unconstrained for crowd scenes).
            </p>
          </div>

          {/* Action Buttons: Generator & Folder Console */}
          <div className="flex items-center flex-wrap gap-2.5 shrink-0">
            {/* Quick Folder Switcher Dropdown */}
            <div className="relative">
              <select
                value={activeCastFolderId}
                onChange={(e) => {
                  const targetFolder = castFolders.find(f => f.id === e.target.value);
                  if (targetFolder) {
                    handleApplyFolderToProject(targetFolder, 'replace');
                  }
                }}
                className="bg-slate-950 border border-slate-700 hover:border-purple-500 text-xs font-bold text-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer pr-8 shadow-sm"
                title="Switch active cast profile folder"
              >
                {castFolders.map(folder => (
                  <option key={folder.id} value={folder.id}>
                    📁 {folder.name} ({folder.models.length} models)
                  </option>
                ))}
              </select>
            </div>

            {/* AI Model Generator Button */}
            <button
              type="button"
              onClick={() => handleOpenModelGenerator(activeCastFolderId)}
              className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-purple-600/25 flex items-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <Sparkles className="w-4 h-4" />
              <span>+ Model Generator</span>
            </button>

            {/* Saved Profile Folders Manager Console Button */}
            <button
              type="button"
              onClick={() => setShowCastProfileManagerModal(true)}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-purple-300 hover:text-white font-bold text-xs rounded-xl border border-purple-900/60 flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
              title="Open Cast Profile Folders & Data Management Console"
            >
              <Folder className="w-4 h-4 text-purple-400" />
              <span>Saved Cast Folders</span>
            </button>

            {/* Save Current Project Cast as New Folder */}
            <button
              type="button"
              onClick={handleSaveProjectAsNewFolder}
              className="px-3 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white font-bold text-xs rounded-xl border border-slate-800 flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Save current models as a new profile folder"
            >
              <Save className="w-3.5 h-3.5 text-pink-400" />
              <span className="hidden xl:inline">Save as Folder</span>
            </button>
          </div>
        </div>

        {/* Model Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 pt-1">
          {uploadedModels.map((model) => (
            <div 
              key={model.id}
              className="bg-slate-950 p-3 rounded-2xl border border-slate-800 relative group flex flex-col justify-between hover:border-purple-500/60 transition-all shadow-md"
            >
              <div>
                <div className="w-full h-32 rounded-xl overflow-hidden bg-slate-900 border border-slate-800 mb-2.5 relative flex items-center justify-center">
                  {model.mediaUrl ? (
                    model.mediaType === 'video' ? (
                      <video src={model.mediaUrl} className="w-full h-full object-cover" muted loop autoPlay />
                    ) : (
                      <img src={model.mediaUrl} alt={model.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    )
                  ) : (
                    <ImageIcon className="w-8 h-8 text-slate-700" />
                  )}
                  
                  <span className={`absolute top-1.5 left-1.5 text-[8px] font-black uppercase px-2 py-0.5 rounded-md shadow ${
                    model.isCrowdGroup 
                      ? 'bg-amber-600 text-white' 
                      : model.role === 'lead_character' 
                      ? 'bg-purple-600 text-white' 
                      : 'bg-slate-800 text-slate-200'
                  }`}>
                    {model.isCrowdGroup ? '👥 Crowd Extra' : model.role.replace('_', ' ')}
                  </span>
                </div>

                <div className="text-xs font-black text-white truncate">{model.name}</div>
                <p className="text-[10px] text-purple-300 line-clamp-2 mt-0.5 leading-snug">
                  {model.faceConsistencyPrompt}
                </p>
                {model.wardrobePrompt && (
                  <p className="text-[9px] text-slate-400 line-clamp-1 mt-1 font-mono">
                    👗 {model.wardrobePrompt}
                  </p>
                )}
              </div>

              <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[9px] text-slate-400">
                <button
                  type="button"
                  onClick={() => handleOpenModelGenerator(model.folderId || activeCastFolderId, model)}
                  className="text-purple-400 hover:text-purple-300 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit Model</span>
                </button>

                {uploadedModels.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveModel(model.id)}
                    className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer rounded hover:bg-slate-900"
                    title="Remove model from active project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Quick Add Model Card */}
          <button
            type="button"
            onClick={() => handleOpenModelGenerator(activeCastFolderId)}
            className="h-full min-h-[180px] bg-slate-950/50 hover:bg-slate-950 border border-dashed border-slate-800 hover:border-purple-500/80 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group text-slate-400 hover:text-white"
          >
            <div className="w-10 h-10 rounded-2xl bg-purple-950/50 group-hover:bg-purple-900/80 text-purple-400 flex items-center justify-center border border-purple-800/60 transition-colors">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-center">Add / Generate Model</span>
            <span className="text-[10px] text-slate-500 text-center">Save to current folder</span>
          </button>
        </div>

      </div>

      {/* Main Single-Window Interactive Prompt & Question Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Story Prompts, 1-Click Presets & Directing Parameters (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Quick Story Presets Bar */}
          <div className="bg-slate-900 text-white rounded-3xl p-5 border border-slate-800 shadow-md">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                <span>1-Click Storyline Presets</span>
              </div>
              <span className="text-[10px] text-purple-300 font-semibold">Gemini 3.7 Dynamic Scenes</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STORY_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 text-xs font-semibold ${
                    userStoryPrompt === preset.prompt
                      ? 'bg-purple-950/80 border-purple-500 text-white ring-1 ring-purple-500 shadow-sm'
                      : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-purple-900/40 hover:border-purple-500/60'
                  }`}
                >
                  <span className="text-2xl">{preset.emoji}</span>
                  <div className="min-w-0">
                    <div className="truncate font-bold">{preset.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">Preset Storyline</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Question 1: Visual Medium & Art Style */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-sm">
                  1
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Visual Medium & Art Style
                  </h3>
                  <p className="text-xs text-slate-500">
                    What type of media or art technique should define your music video?
                  </p>
                </div>
              </div>
              <span className="text-xs font-extrabold text-purple-600 bg-purple-50 px-2.5 py-1 rounded-xl">
                {activeMedia.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {MEDIA_TYPES.map((media) => {
                const isSelected = selectedMediaType === media.id;
                return (
                  <button
                    key={media.id}
                    type="button"
                    onClick={() => setSelectedMediaType(media.id)}
                    className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer relative flex flex-col justify-between ${
                      isSelected 
                        ? 'border-purple-600 bg-purple-50/80 ring-2 ring-purple-500/30 shadow-md shadow-purple-500/10' 
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-2xl">{media.emoji}</span>
                        <span className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          isSelected ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {media.category}
                        </span>
                      </div>
                      <div className={`text-xs font-black ${isSelected ? 'text-purple-900' : 'text-slate-900'}`}>
                        {media.name}
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-2 mt-1 leading-snug">
                        {media.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question 2: Ambiance & Atmospheric Mood */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center font-bold text-sm">
                  2
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Ambiance & Atmosphere Mood
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select the emotional lighting and color palette for the scenes.
                  </p>
                </div>
              </div>
              <span className="text-xs font-extrabold text-pink-600 bg-pink-50 px-2.5 py-1 rounded-xl">
                {activeAmb.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {AMBIANCE_OPTIONS.map((amb) => {
                const isSelected = selectedAmbiance === amb.id;
                return (
                  <button
                    key={amb.id}
                    type="button"
                    onClick={() => setSelectedAmbiance(amb.id)}
                    className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected 
                        ? 'border-pink-600 bg-pink-50/80 ring-2 ring-pink-500/30 shadow-md shadow-pink-500/10' 
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xl">{amb.emoji}</span>
                        <div className="flex items-center gap-1">
                          {amb.colorPalette.slice(0, 3).map((c, i) => (
                            <span key={i} className="w-2.5 h-2.5 rounded-full border border-black/10" style={{ backgroundColor: c }} />
                          ))}
                        </div>
                      </div>
                      <div className={`text-xs font-black ${isSelected ? 'text-pink-900' : 'text-slate-900'}`}>
                        {amb.name}
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-2 mt-1 leading-snug">
                        {amb.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question 3: Music Genre Style & Pacing */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm">
                  3
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Music Genre & Camera Rhythm
                  </h3>
                  <p className="text-xs text-slate-500">
                    What camera choreography and performance energy matches the track?
                  </p>
                </div>
              </div>
              <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-xl">
                {activeGen.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {MUSIC_GENRES.map((gen) => {
                const isSelected = selectedGenre === gen.id;
                return (
                  <button
                    key={gen.id}
                    type="button"
                    onClick={() => setSelectedGenre(gen.id)}
                    className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected 
                        ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-500/30 shadow-md shadow-indigo-500/10' 
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xl">{gen.emoji}</span>
                        <div className={`text-xs font-black ${isSelected ? 'text-indigo-900' : 'text-slate-900'}`}>
                          {gen.name}
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-2 mt-1 leading-snug">
                        {gen.cameraMovement}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question 4: Aspect Ratio & Detailed Story Prompt */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-sm">
                  4
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Storyline Vision & Character Directing Prompt
                  </h3>
                  <p className="text-xs text-slate-500">
                    Specify characters, vehicles, locations, flashbacks, and band backdrop cues.
                  </p>
                </div>
              </div>

              {/* Aspect Ratio Toggle */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(['16:9', '9:16', '2.39:1', '1:1'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                      aspectRatio === ratio
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Story Input & Auto-Suggest */}
            <div className="space-y-2">
              <div className="relative">
                <textarea
                  value={userStoryPrompt}
                  onChange={(e) => setUserStoryPrompt(e.target.value)}
                  placeholder="Describe your story in detail... e.g.: A handsome cowboy and a beautiful cowgirl are the main characters. The Echo Canyon Band are backdrop characters. She pulls up in a loaded Jeep at the store; he watches from a beat up Ford and drives towards the highway with romantic flashbacks..."
                  rows={5}
                  className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:bg-white focus:outline-none transition-all placeholder:text-slate-400 leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAutoSuggestStory}
                  className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1.5 cursor-pointer py-1 px-2.5 rounded-xl hover:bg-purple-50 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                  <span>✨ Auto-Suggest Beat-Synced Story Idea</span>
                </button>

                {userStoryPrompt && (
                  <button
                    type="button"
                    onClick={() => setUserStoryPrompt('')}
                    className="text-[11px] font-medium text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Clear prompt
                  </button>
                )}
              </div>
            </div>

            {/* Direct & Build Button + Expand Script Button */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => handleDirectWithAI()}
                className="w-full py-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:via-indigo-500 hover:to-pink-500 text-white rounded-2xl font-black text-sm uppercase tracking-wider shadow-xl shadow-purple-500/25 flex items-center justify-center gap-2.5 transition-all active:scale-98 cursor-pointer disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>Directing Dynamic Beat-Synced Storyboard with Gemini 3.7...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-5 h-5" />
                    <span>🎬 Direct & Generate Beat-Synced Storyboard ({scenes.length > 5 ? `${scenes.length} Scenes` : '> 5 Dynamic Scenes'})</span>
                  </>
                )}
              </button>

              {/* Expand the Script Prompt Button (Keeps existing & adds/edits/deletes ideas with complete control) */}
              <button
                type="button"
                onClick={() => setShowExpandScriptModal(true)}
                className="w-full py-3 bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 hover:from-purple-900 hover:to-indigo-900 text-purple-200 hover:text-white rounded-2xl font-bold text-xs uppercase tracking-wider border border-purple-500/50 shadow-md flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer group"
              >
                <Sparkles className="w-4 h-4 text-purple-400 group-hover:rotate-12 transition-transform" />
                <span>⚡ Expand the Script (Keep Existing & Add / Edit / Delete Ideas)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Screenplay & Interactive Storyboard Manifest (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Treatment & Logline Overview */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-purple-400" />
                <h4 className="text-xs font-extrabold uppercase tracking-widest text-slate-300">
                  Director Screenplay & Treatment
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowExpandScriptModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-purple-900/60 hover:bg-purple-800 text-[10px] font-bold text-purple-200 border border-purple-600/50 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Expand, edit or add scenes to current script"
                >
                  <Sparkles className="w-3 h-3 text-purple-300" />
                  <span>Expand Script</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyAllPrompts}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-purple-300 border border-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Copy complete director treatment & scene prompts"
                >
                  {copiedAll ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedAll ? 'Copied All!' : 'Copy Manifest'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Logline</div>
                <p className="text-xs font-semibold text-slate-200 leading-relaxed mt-0.5">
                  {logline || 'Generating logline...'}
                </p>
              </div>

              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Visual Treatment & Staging</div>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5 line-clamp-4">
                  {directorTreatment || 'Crafting director treatment...'}
                </p>
              </div>

              {/* Character & Vehicle Continuity Anchors */}
              {characterProfiles.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <div className="text-[10px] font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1">
                    <Compass className="w-3 h-3 text-purple-400" />
                    <span>Character & Vehicle Continuity Anchors</span>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {characterProfiles.map((c, i) => (
                      <div key={i} className="text-[10px] bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                        <span className="font-extrabold text-amber-300">{c.name}: </span>
                        <span className="text-slate-300">{c.description}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/80">
                <span className="px-2 py-0.5 rounded-md bg-purple-950/80 border border-purple-800/60 text-purple-300 text-[10px] font-bold">
                  {activeMedia.name}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-pink-950/80 border border-pink-800/60 text-pink-300 text-[10px] font-bold">
                  {activeAmb.name}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-950/80 border border-indigo-800/60 text-indigo-300 text-[10px] font-bold">
                  {aspectRatio} Ratio
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-800/60 text-emerald-300 text-[10px] font-bold">
                  {scenes.length} Dynamic Scenes
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Scene-by-Scene Clip Review & Generation Console */}
          {activeSong && scenes.length > 0 && (
            <SceneClipReviewConsole
              song={activeSong}
              scenes={scenes}
              selectedSceneIndex={selectedSceneIndex}
              onSelectSceneIndex={(idx) => {
                setSelectedSceneIndex(idx);
                if (scenes[idx]) {
                  handleSeek(scenes[idx].startTimeSec);
                }
              }}
              onUpdateScene={handleUpdateScene}
              availableModels={uploadedModels}
              onOpenEditModal={handleOpenEditScene}
              productionEstimates={productionEstimates}
              aspectRatio={aspectRatio === '9:16' ? '9:16' : '16:9'}
              userCredits={songCredits}
              onOpenPricingModal={onOpenPricingModal}
              onDeductCredits={onDeductSongCredits}
              userTier={userTier}
              onAssemblyComplete={() => {
                console.log("Master video rendered!");
              }}
            />
          )}

          {/* Scene-by-Scene Storyboard Nodes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-600" />
                <span>Scene Storyboard ({scenes.length} Scenes)</span>
              </h4>
              <span className="text-[10px] text-slate-500 font-semibold">
                Click any scene to highlight & review clip
              </span>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px] font-bold">
              {[
                { id: 'all', label: 'All Scenes' },
                { id: 'intro', label: 'Intro' },
                { id: 'verse', label: 'Verses' },
                { id: 'chorus', label: 'Choruses' },
                { id: 'solo', label: 'Solos' },
                { id: 'bridge', label: 'Bridges' },
                { id: 'outro', label: 'Outro' },
                { id: 'crowd', label: 'Crowds' }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSceneFilter(f.id as any)}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    sceneFilter === f.id 
                      ? 'bg-purple-600 text-white' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {filteredScenes.map((scene) => {
                const actualIdx = scenes.findIndex(s => s.id === scene.id);
                const isSelected = actualIdx === selectedSceneIndex;
                const isCopied = copiedPromptId === scene.id;
                const isRapid = scene.pacing === 'rapid_cut' || scene.pacing === 'hyper_kinetic';
                const isSlow = scene.pacing === 'slow_drift' || scene.pacing === 'extended_hold';
                const isSceneActive = currentTime >= scene.startTimeSec && currentTime < (scene.startTimeSec + (scene.durationSec || 15));

                return (
                  <div
                    key={scene.id}
                    id={`scene_card_${scene.id}`}
                    onClick={() => {
                      if (actualIdx >= 0) setSelectedSceneIndex(actualIdx);
                      handleSeek(scene.startTimeSec);
                    }}
                    className={`rounded-2xl p-4 border transition-all space-y-3 cursor-pointer group ${
                      isSelected
                        ? 'bg-purple-50/90 border-purple-500 shadow-md ring-2 ring-purple-500/80'
                        : isSceneActive
                        ? 'bg-purple-50/50 border-purple-400 shadow-sm ring-1 ring-purple-400/50'
                        : 'bg-white border-slate-200/90 shadow-sm hover:shadow-md hover:border-purple-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-md text-white font-mono text-[10px] font-bold flex items-center gap-1 ${
                          isSelected ? 'bg-purple-600 ring-1 ring-purple-400' : 'bg-slate-900'
                        }`}>
                          {isSceneActive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                          Scene {scene.sceneNumber}
                          {isSelected && <span className="text-[8px] bg-purple-900/90 px-1 rounded uppercase">Selected</span>}
                        </span>
                        <span className="text-[10px] font-mono text-purple-700 font-bold bg-purple-50 px-2 py-0.5 rounded-md">
                          {scene.timeRange} ({scene.durationSec ? `${scene.durationSec}s` : '15s'})
                        </span>
                        <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-md ${
                          isRapid 
                            ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                            : isSlow 
                            ? 'bg-sky-50 text-sky-700 border border-sky-200' 
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {scene.sectionName || scene.sectionType} • {scene.pacing?.replace('_', ' ') || 'flow'}
                        </span>
                        {scene.isLipSyncEnabled && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                            👄 Lip-Sync ({scene.lipSyncSensitivity}%)
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEditScene(scene);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 hover:text-purple-900 text-[10px] font-bold border border-purple-200 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                          title="Edit scene parameters, prompts, camera, and model assignments"
                        >
                          <Sliders className="w-3 h-3 text-purple-600" />
                          <span>Edit Clip</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyPrompt(scene.visualPrompt, scene.id);
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-50 hover:bg-purple-50 text-slate-600 hover:text-purple-700 text-[10px] font-bold border border-slate-200 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                          title="Copy visual generation prompt for AI video generators"
                        >
                          {isCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Assigned Model Badges (Max 5 unless crowd) */}
                    <div className="flex items-center gap-1.5 flex-wrap text-[9px]">
                      <span className="font-bold text-slate-400">Assigned Models:</span>
                      {scene.isCrowdScene ? (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-md font-bold">
                          👥 Crowd Scene (No 5-Model Limit)
                        </span>
                      ) : scene.customModelNames && scene.customModelNames.length > 0 ? (
                        scene.customModelNames.map((name, i) => (
                          <span key={i} className="px-2 py-0.5 bg-purple-50 text-purple-800 border border-purple-200 rounded-md font-medium">
                            ✓ {name}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-400 italic">Story Characters</span>
                      )}
                    </div>

                    {/* Lyric Cue */}
                    {scene.lyricSegment && (
                      <div className="text-[11px] text-purple-900 bg-purple-50/60 px-2.5 py-1 rounded-xl font-medium border border-purple-100 italic truncate">
                        "{scene.lyricSegment}"
                      </div>
                    )}

                    {/* Visual Prompt */}
                    <div className="text-[11px] text-slate-700 font-normal leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      {scene.visualPrompt}
                    </div>

                    {/* Camera, Location & Lighting Tags */}
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 pt-1">
                      <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md">
                        <Camera className="w-3 h-3 text-slate-400" />
                        <span className="font-semibold text-slate-700 truncate max-w-[140px]">{scene.cameraMovement}</span>
                      </div>
                      <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md">
                        <Palette className="w-3 h-3 text-slate-400" />
                        <span className="font-semibold text-slate-700 truncate max-w-[140px]">{scene.lightingStyle}</span>
                      </div>
                      {scene.location && (
                        <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md">
                          <Compass className="w-3 h-3 text-slate-400" />
                          <span className="font-semibold text-slate-700 truncate max-w-[140px]">{scene.location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Render Callout */}
          {onRenderVideo && activeSong && (
            <div className="bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 text-white p-5 rounded-3xl shadow-xl border border-purple-700/50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Ready to Produce Video</span>
                </span>
                <h4 className="text-sm font-black text-white mt-0.5">
                  Produce Full Music Video or Audio Visualizers
                </h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Export high-definition 60FPS video with synchronized typography, audio-reactive waveforms, and custom multi-scene pacing.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  disabled={isEncoding}
                  onClick={() => onRenderVideo(activeSong, true)}
                  className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition-all active:scale-95 border border-emerald-300"
                >
                  <Sparkles className="w-4 h-4 text-slate-950" />
                  <span>{isEncoding ? `Rendering (${encodingProgress}%)` : '🎬 Full Music Video'}</span>
                </button>
                <button
                  type="button"
                  disabled={isEncoding}
                  onClick={() => onRenderVideo(activeSong, false)}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition-all border border-slate-700"
                >
                  <Download className="w-3.5 h-3.5 text-purple-400" />
                  <span>Spectrum</span>
                </button>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* AI MODEL GENERATOR MODAL */}
      <ModelGeneratorModal
        isOpen={showModelGeneratorModal}
        onClose={() => {
          setShowModelGeneratorModal(false);
          setModelToEditInGenerator(null);
        }}
        onModelSaved={handleModelSavedFromGenerator}
        availableFolders={castFolders}
        defaultFolderId={generatorTargetFolderId}
        editingModel={modelToEditInGenerator}
      />

      {/* CAST PROFILE FOLDERS & DATA MANAGEMENT CONSOLE */}
      <CastProfileManagerModal
        isOpen={showCastProfileManagerModal}
        onClose={() => setShowCastProfileManagerModal(false)}
        folders={castFolders}
        onFoldersUpdated={(updated) => setCastFolders(updated)}
        onOpenModelGenerator={(folderId, modelToEdit) => {
          setShowCastProfileManagerModal(false);
          handleOpenModelGenerator(folderId, modelToEdit);
        }}
        onApplyFolderToProject={handleApplyFolderToProject}
        activeProjectModelCount={uploadedModels.length}
      />

      {/* EXPAND & REFINE SCRIPT MODAL */}
      <ExpandScriptModal
        isOpen={showExpandScriptModal}
        onClose={() => setShowExpandScriptModal(false)}
        onApplyExpandedScript={(updated) => {
          if (updated.logline) setLogline(updated.logline);
          if (updated.directorTreatment) setDirectorTreatment(updated.directorTreatment);
          if (updated.characterProfiles) setCharacterProfiles(updated.characterProfiles);
          if (updated.scenes && updated.scenes.length > 0) setScenes(updated.scenes);
        }}
        existingLogline={logline}
        existingTreatment={directorTreatment}
        existingProfiles={characterProfiles}
        existingScenes={scenes}
        songTitle={activeSong?.title || 'Music Track'}
        lyrics={activeSong?.lyrics || ''}
        songDurationSec={duration || 180}
        bpm={activeSong?.bpm || 120}
        mediaType={activeMedia.name}
        aspectRatio={aspectRatio}
        uploadedModels={uploadedModels}
      />

      {/* SCENE PARAMETER EDIT DRAWER / MODAL */}
      <SceneEditDrawer
        isOpen={isSceneEditModalOpen}
        onClose={() => {
          setIsSceneEditModalOpen(false);
          setEditingScene(null);
        }}
        scene={editingScene}
        onSaveScene={handleUpdateScene}
        availableModels={uploadedModels}
        onRegenerateSceneVisual={handleRegenerateSceneVisual}
      />

    </div>
  );
};
