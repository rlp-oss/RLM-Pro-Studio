
export type Duration = 'Clip (30s)' | 'Pro' | 'Lyria 3.5 (3 Min)' | string;
export type LyricsOption = 'Auto' | 'Custom' | 'Instrumental';

export interface ExampleSong {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  prompt: string;
  duration: string;
  tags: string[];
}

export type GenerationStatus = 'idle' | 'pending' | 'generating' | 'completed' | 'error';

export interface ChordLegendItem {
  chord: string;
  name: string;
  notes: string[];
  fingering: string; // e.g. "x-0-2-2-1-0" for guitar or piano keys
  symbol?: string;
  type?: 'Major' | 'Minor' | '7th' | 'Major 7th' | 'Minor 7th' | 'Sus4' | 'Diminished' | 'Add9' | 'Power' | 'Sus2';
}

export interface InstrumentSheetMusic {
  id: string; // e.g. "vocals", "guitars", "bass", "drums", "synths"
  partName: string; // e.g. "Vocals (Lead & Backing)", "Guitars / Keyboards", "Bass Guitar", "Drums & Percussion", "Synthesizers & Pads"
  iconName: 'mic' | 'guitar' | 'disc' | 'music' | 'sliders';
  clef: string; // e.g. "Treble Clef (G-Clef)", "Bass Clef (F-Clef)", "Percussion Clef"
  keySignature: string;
  timeSignature: string;
  chordsProgression: string;
  tablatureOrNotation: string; // Formatting ascii tablature or sheet notation
  playingInstructions: string;
}

export interface ChordsAndSheetMusicData {
  key: string; // e.g. "D Minor"
  scale: string; // e.g. "D Aeolian / Natural Minor"
  bpm: number;
  timeSignature: string;
  tuning: string; // e.g. "Standard (E A D G B E)"
  chordsLegend: ChordLegendItem[];
  sectionProgressions: {
    section: string; // "Intro", "Verse 1", "Chorus", "Bridge", "Solo", "Outro"
    timeRange: string; // "[0:00 - 0:15]"
    chords: string[];
    chordSequence: string; // "Dm - Bb - C - Am"
    timingCues: string;
  }[];
  instruments: InstrumentSheetMusic[];
  instrumentalPromptDirective: string; // Exact directive formatted for copying/pasting into generator to recreate exact song without vocals!
  fullSheetMarkdown: string; // Full formatted downloadable text document
}

export interface MediaLinksInfo {
  songUrl?: string; // Canonical / stream origin URL for master audio
  videoUrl?: string; // Canonical / stream origin URL for rendered/external music video
  karaokeUrl?: string; // Canonical / stream origin URL for karaoke video/audio track
  lrcUrl?: string; // Canonical URL for synced LRC lyrics
  cdgUrl?: string; // Canonical URL for CDG / ZIP karaoke package
  externalOrigin?: string; // e.g. "RLM Karaoke AI Studio", "Local Direct Upload", "VLC / OBS Stream", "Cloud CDN"
  originSignature?: string; // Verifiable SHA origin signature
  lastSyncedAt?: string;
  isVerifiedOrigin?: boolean;
}

export interface SongResult {
  id: string;
  status: GenerationStatus;
  logs: string[];
  audioUrl: string | null;
  audioBase64?: string;
  coverImageUrl: string | null;
  title: string | null;
  lyrics: string;
  metadata: string;
  fullPrompt: string | null;
  error: string | null;
  duration: Duration;
  timestamp: Date;
  lastModified?: string;
  isExpanded: boolean;
  cost?: number; // Cost of generating this specific song
  audioCost?: number; // Audio generation cost
  artCost?: number; // Custom album art generation cost
  vocalCost?: number; // Vocal synthesis / RVC cost
  artEngine?: string; // 'imagen-3' | 'gemini-vision' | 'procedural-free' | 'custom-upload'
  hasEmbeddedArtInWav?: boolean; // Indicates if custom artwork is embedded inside WAV RIFF chunk
  isProceduralFallback?: boolean;
  isRegeneration?: boolean;
  regenerationFeedback?: string;
  hasBeenRegenerated?: boolean;
  // Storage for retries
  originalPrompt: string;
  originalDuration: Duration;
  originalLyricsOption: LyricsOption;
  // For queuing and custom setups
  remixDetails?: { data: string; name: string; type: string; size: string; previewUrl: string; style: string; directions: string; vocalSeparation?: 'none' | 'isolate' | 'remove' } | null;
  finisherDetails?: {
    stems: { id: string; name: string; type: string; size: string; role: string; data: string; previewUrl: string }[];
    instrumentsToAdd: string;
    genreStyle?: string;
    mixSettings?: Record<string, { volume: number; pan: number; solo: boolean; mute: boolean; delay: number; reverb: number }>;
    masterSettings?: {
      preset: string;
      eqLow: number;
      eqMid: number;
      eqHigh: number;
      compressorThreshold: number;
      compressorRatio: number;
      stereoWidth: number;
      limiterCeiling: number;
    };
  } | null;
  selectedImages?: { data: string; mimeType: string; previewUrl: string }[] | null;
  customLyrics?: string;
  bpm?: number;
  genre?: string;
  musicalKey?: string;
  artist?: string;
  album?: string;
  composer?: string;
  releaseYear?: string;
  trackNumber?: number;
  isLyriaMaster?: boolean;
  audioEngine?: string;
  format?: string;
  explicit?: boolean;
  isrc?: string;
  notes?: string;
  enableFadeOut?: boolean;
  fadeOutDuration?: number;
  selectedVoiceId?: string;
  testerDetails?: {
    voiceId: string;
    lyricsToSing: string;
    backingTrackId: string; // The ID of the background track, or 'none'
    emotion?: string;
  } | null;
  chordsAndSheetMusic?: ChordsAndSheetMusicData;
  // Google Drive Cloud Vault integration
  driveFileId?: string;
  driveAudioFileId?: string;
  driveAudioLink?: string;
  driveCoverFileId?: string;
  driveCoverLink?: string;
  driveLyricsFileId?: string;
  driveFolderId?: string;
  driveWebViewLink?: string;
  driveWebContentLink?: string;
  driveDirectPlayUrl?: string;
  driveSyncedAt?: string;
  // Media Origin & Player Links (RLM Karaoke AI Studio Bridge)
  songUrl?: string; // Direct / public URL to master audio file
  videoUrl?: string; // Direct / public URL to music video / spectrum video
  karaokeUrl?: string; // Direct / public URL to karaoke version
  lrcUrl?: string; // Direct / public URL to LRC lyrics
  cdgUrl?: string; // Direct / public URL to CDG or ZIP karaoke asset
  externalOrigin?: string; // Origin tag / system identifier
  mediaLinks?: MediaLinksInfo;
  // Band Profile & Label Architecture
  bandId?: string;
  bandName?: string;
  label?: string; // Always "Rhythm Logic Publishing"
  bandProfile?: BandProfile;
  vocalStyle?: string;
  vocalGender?: string;
  instruments?: string[];
  lyricTheme?: string;
  conceptStoryline?: string;
  cueSetIndex?: number; // 1 (Tracks 1-3), 2 (Tracks 4-6), 3 (Tracks 7-9), 4 (Track 10)
  songMood?: string;
  lyricFlow?: string;
}

export interface BandProfile {
  id: string; // e.g. "band-neon-velocity"
  name: string; // The Band / Artist Name
  genre: string; // Primary Genre e.g. "Cyberpunk EDM & Synthwave", "Dark Gothic Metal"
  subgenre?: string; // Fine-grained stylistic tags
  label: string; // Always "Rhythm Logic Publishing"
  vocalStyle: string; // Consistent singer dynamic e.g. "Ethereal female soprano with shimmering analog plate reverb"
  vocalGender: 'Female' | 'Male' | 'Duet' | 'Group' | 'Instrumental';
  instruments: string[]; // Signature instruments to maintain consistency across all albums
  tempoRange: { min: number; max: number; default: number };
  musicalKeys: string[]; // Signature keys
  bio: string; // Lore / sonic identity
  songIds: string[]; // Song IDs in this band's discography
  albumCount: number;
  currentAlbumTitle: string; // e.g. "Neon Horizon"
  tracksInCurrentAlbum: number; // 0 to 10
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  results: SongResult[];
  costCap: number; // The capping amount set by the user (max 20.00)
  artCostCap?: number; // The custom album art spend cap
}

export interface GenerationState {
  results: SongResult[];
}

export interface CustomVoice {
  id: string;
  name: string;
  createdAt: string;
  audioUrl?: string; // Saved sample audio preview or local blob url
  fileName?: string;
  audioSize?: string;
  status: 'analyzing' | 'trained' | 'failed';
  analysis?: {
    timbre: string;
    register: string;
    pitchStability: string;
    vocalClarity: string;
    noiseLevel: string;
    recommendedGenres: string[];
    confidence: number;
  } | null;
  error?: string;
  isRvcModel?: boolean;
  rvcConfig?: {
    modelUrl?: string; // HuggingFace or Replicate RVC Model Weights (.pth)
    indexUrl?: string; // Feature Index file (.index)
    pitchShift?: number; // Transpose semi-tones
    indexRate?: number; // Timbre substitution ratio
    filterRadius?: number; // Artifact reduction filtering
    protectVoiceless?: number; // Sibilance protection
    apiMode?: 'replicate' | 'kits' | 'gradio' | 'local';
    apiToken?: string;
    endpointUrl?: string;
  };
}

export interface CustomModelSongItem {
  id: string;
  name: string;
  sizeBytes?: number;
  audioUrl?: string;
  audioBase64?: string;
  status: 'ready' | 'analyzing' | 'copyright_check_passed';
  bpm?: number;
  key?: string;
  genreTags?: string[];
  coverArtSeed?: number;
}

export interface CustomMusicModel {
  id: string;
  name: string; // e.g. "Cole's Production", "Samori's Soul Beats"
  createdAt: string;
  updatedAt?: string;
  status: 'training' | 'ready' | 'draft';
  progress?: number; // 0 - 100
  songCount: number;
  songs: CustomModelSongItem[];
  modelVersion: string;
  vocalGender?: 'female' | 'male' | 'duet' | 'instrumental';
  dnaProfile?: {
    dominantBpmRange: string; // e.g., "72-92 BPM"
    dominantKeys: string[]; // e.g., ["G minor", "E Major", "C minor"]
    instrumentation: string[]; // e.g., ["Rhodes Keyboard", "808 Trap Drums", "Gospel Electric Guitar", "Acoustic Bass"]
    vocalStyle: string; // e.g., "Soulful male tenor with warm reverb decay"
    genreFusion: string[]; // e.g., ["New Age Hip-Hop", "Soulful Gospel", "Melodic Trap"]
    signaturePrompt: string; // e.g., "New age hip-hop beat with trap drums, soulful bass, electric guitar and rhodes keyboard"
  };
}

export interface VideoSceneNode {
  id: string;
  sceneNumber: number;
  timeRange: string; // e.g. "0:00 - 0:15"
  startTimeSec?: number;
  endTimeSec?: number;
  durationSec?: number;
  sectionType?: 'intro' | 'verse' | 'prechorus' | 'chorus' | 'solo' | 'bridge' | 'outro' | 'drop' | 'buildup' | 'breakdown' | 'crowd';
  sectionName?: string; // e.g. "Verse 1", "Chorus 1", "Guitar Solo"
  pacing?: 'rapid_cut' | 'slow_drift' | 'medium_flow' | 'hyper_kinetic' | 'extended_hold';
  energyLevel?: number; // 1 - 10
  isCrowdScene?: boolean;
  assignedModelIds?: string[]; // IDs of custom uploaded character/actor models (max 5 per scene unless crowd)
  customModelNames?: string[]; // Names of assigned models for prompt consistency
  mediaAssetUrl?: string; // Consistent JPG/PNG reference image or video loop preview
  mediaAssetType?: 'image' | 'video' | 'svg';
  lyricSegment: string;
  visualPrompt: string;
  cameraMovement: string; // e.g. "Low Angle Tracking Shot", "Anamorphic Slow Zoom"
  lightingStyle: string; // e.g. "Cyberpunk Cyan & Magenta", "Volumetric Candlelight"
  location: string;
  actorPerformingId?: string; // Links to casting profile
  isLipSyncEnabled: boolean;
  lipSyncSensitivity: number; // 1 - 100
  previewImageUrl?: string;
  status: 'draft' | 'rendered' | 'rendering';
}

export interface CustomUploadedModel {
  id: string;
  name: string;
  role: 'lead_character' | 'supporting' | 'performer' | 'crowd_extra' | 'vehicle_prop';
  mediaUrl: string; // Base64 or object URL of JPG/PNG reference photo or video
  mediaType: 'image' | 'video';
  faceConsistencyPrompt: string;
  wardrobePrompt: string;
  isCrowdGroup?: boolean;
  folderId?: string; // Links to parent profile folder
  ageGender?: string;
  hairStyleColor?: string;
  accessories?: string;
  expressionEmotion?: string;
  generationPrompt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CastProfileFolder {
  id: string;
  name: string;
  description?: string;
  colorTag?: string;
  createdAt: string;
  updatedAt: string;
  models: CustomUploadedModel[];
  isDefault?: boolean;
}

export interface VideoCastProfile {
  id: string;
  roleName: string; // e.g. "Lead Vocalist", "Protagonist", "Guitarist"
  actorName: string;
  genderAge: string; // e.g. "Male, late 20s"
  visualDescription: string;
  wardrobeStyle: string;
  faceSeedUuid: string; // Guardrail seed for face consistency
  voiceTimbreAnchor: string; // Guardrail timbre anchor
  facialConsistencyLock: boolean;
  voiceConsistencyLock: boolean;
  avatarPreviewUrl?: string;
}

export interface VideoGenrePreset {
  id: string;
  name: string;
  genreCategory: string; // e.g., "90s Hip-Hop", "Cyberpunk", "Neo-Noir", "Vibrant Pop", "Lo-Fi Vintage"
  colorPalette: string[]; // HEX codes or color names
  lightingTheme: string;
  cameraStyles: string[];
  vibeDescription: string;
  directorReference: string; // e.g. "Hype Williams", "Denis Villeneuve", "Wong Kar-wai"
}

export interface MusicVideoProject {
  id: string;
  title: string;
  songId?: string;
  genrePresetId: string;
  aspectRatio: '16:9' | '9:16' | '2.39:1' | '1:1';
  screenplayLogline: string;
  directorTreatment: string;
  castingProfiles: VideoCastProfile[];
  scenes: VideoSceneNode[];
  lipSyncSettings: {
    fps: number; // 24, 30, 60
    phoneticPrecision: 'standard' | 'high' | 'ultra-pro';
    vocalStemTrackId?: string;
    headMovementMicroJitter: boolean;
    expressionIntensity: number; // 0 - 100
  };
}

