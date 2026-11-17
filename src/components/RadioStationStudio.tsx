import React, { useState, useEffect, useRef } from 'react';
import { 
  Radio, 
  FolderPlus, 
  Folder, 
  FolderOpen, 
  Music, 
  Play, 
  Pause, 
  SkipForward, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  Mic, 
  Sliders, 
  RefreshCw, 
  Database, 
  Plus, 
  Trash2, 
  Check, 
  X, 
  Zap, 
  Tag, 
  Layers, 
  RadioTower, 
  Megaphone, 
  Share2, 
  ListMusic, 
  Award,
  Flame,
  Info,
  CheckSquare,
  Square,
  Shuffle,
  Search,
  ArrowUp,
  ArrowDown,
  PlayCircle,
  Clock,
  Music2,
  Filter,
  Headphones,
  Disc,
  CheckCheck,
  Film,
  Video,
  ExternalLink,
  Gauge,
  TrendingUp,
  Activity,
  Wand2,
  SlidersHorizontal,
  Layers2,
  Repeat,
  Package,
  Download,
  ShieldCheck,
  Calendar
} from 'lucide-react';
import { BroadcastSchedule } from './BroadcastSchedule';
import type { GoogleGenAI } from '@google/genai';
import { CONFIG } from '../config';
import { SongResult } from '../../types';
import { PRESET_ELEVENLABS_VOICES, ElevenLabsVoice, synthesizeElevenLabsSpeech } from '../services/elevenlabsService';
import { selectBestEnglishVoice, getVoiceAcousticTuning } from '../services/voiceSynthesisHelper';
import { generateRadioHostScript } from '../services/genaiService';
import { db, auth } from '../services/firebaseService';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { AzuraCastStudio } from './AzuraCastStudio';
import { createAudioUrlFromBase64 } from '../utils/audioUtils';
import { PopoutDriveVideoVisualizer } from './PopoutDriveVideoVisualizer';
import { 
  extractTrackTempo, 
  syncTrackTempos, 
  groupTracksByBpmRange, 
  calculateBpmTransition, 
  sortTracksForSmoothTransitions, 
  calculatePlaylistTransitionScore,
  createBpmRangeFolders, 
  BPM_RANGES, 
  BpmRangeConfig, 
  BpmTransitionInfo,
  BpmRangeGroup,
  SmoothTransitionStrategy,
  PlaylistTransitionScore
} from '../utils/tempoUtils';

export interface MusicFolder {
  id: string;
  name: string;
  description?: string;
  color: 'purple' | 'indigo' | 'rose' | 'emerald' | 'amber' | 'cyan' | 'slate';
  createdAt: string;
  songIds: string[];
}

export interface RadioStationStudioProps {
  allSongs: SongResult[];
  onClose: () => void;
  aiClient?: GoogleGenAI | null;
  onOpenBulkCatalogGenerator?: () => void;
  getPlayableAudioUrl?: (url: string | null | undefined, trackId?: string) => string;
  resolveAndRestoreAudio?: (trackId: string) => Promise<string | null>;
  onOpenCommercialRelease?: (song: SongResult) => void;
}

const FOLDER_COLORS: Record<MusicFolder['color'], { bg: string; text: string; border: string; badge: string }> = {
  purple: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', badge: 'bg-purple-600' },
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', badge: 'bg-indigo-600' },
  rose: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', badge: 'bg-rose-600' },
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', badge: 'bg-emerald-600' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', badge: 'bg-amber-600' },
  cyan: { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200', badge: 'bg-cyan-600' },
  slate: { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200', badge: 'bg-slate-600' },
};

export interface PlayedTrackRecord {
  id: string;
  track: SongResult;
  playedAt: number;
  deck: 'A' | 'B';
  djSpoke: boolean;
}

export interface HostPersona {
  id: string;
  name: string;
  description: string;
  vibePrompt: string;
  energyLevel: 'hype' | 'high' | 'smooth' | 'chill' | 'cyber';
  stability: number;
  similarity_boost: number;
  style: number;
  speechRate: number;
  pitch: number;
  suggestedVoiceId: string;
}

const HOST_PERSONAS: HostPersona[] = [
  {
    id: 'morning_dj',
    name: '🌅 Upbeat Morning DJ',
    description: 'Energetic, high-vibe morning radio host with enthusiastic commentary, punchy cadence, and track hype.',
    vibePrompt: 'Energetic Morning Radio DJ with punchy cadence and vibrant morning show enthusiasm (Native American English)',
    energyLevel: 'high',
    stability: 0.32,
    similarity_boost: 0.85,
    style: 0.55,
    speechRate: 1.12,
    pitch: 1.14,
    suggestedVoiceId: 'AZnzlk1XvdvUeBnXmlld' // Domi (Puck)
  },
  {
    id: 'late_night',
    name: '🌙 Late Night Lounge Host',
    description: 'Smooth, relaxed deep baritone voice with intimate storytelling, warm resonance, and laid-back cadence.',
    vibePrompt: 'Smooth Late-Night Chill Radio Host with intimate warm resonance and deep velvet cadence (Native American English Male Baritone)',
    energyLevel: 'chill',
    stability: 0.42,
    similarity_boost: 0.88,
    style: 0.40,
    speechRate: 0.94,
    pitch: 0.84,
    suggestedVoiceId: 'ErXwobaYiN019PkySvjV' // Antoni (Charon)
  },
  {
    id: 'cyberpunk',
    name: '⚡ Cyberpunk Synth Announcer',
    description: 'Futuristic AI broadcaster with electronic music trivia, neon swagger, and crisp digital drops.',
    vibePrompt: 'Futuristic Cyberpunk Electronic Radio Announcer with sleek magnetic punch and modern edge (Native American English)',
    energyLevel: 'cyber',
    stability: 0.35,
    similarity_boost: 0.80,
    style: 0.50,
    speechRate: 1.02,
    pitch: 1.05,
    suggestedVoiceId: '21m00Tcm4TlvDq8ikWAM' // Rachel (Zephyr)
  },
  {
    id: 'curator',
    name: '🧠 Intelligent Music Curator',
    description: 'Insightful music critic breaking down sound textures, harmonics, genres, and vocal synthesis.',
    vibePrompt: 'Insightful Music Critic & Sound Architect with articulate warmth and genuine sonic appreciation (Native American English)',
    energyLevel: 'smooth',
    stability: 0.45,
    similarity_boost: 0.82,
    style: 0.35,
    speechRate: 0.96,
    pitch: 0.98,
    suggestedVoiceId: 'XrExE9yKIg1WjnnlVkGX' // Matilda (Kore)
  },
  {
    id: 'hype_pop',
    name: '🎤 Booming Stadium Hype DJ',
    description: 'Deep, powerful radio announcer with gravelly stadium resonance, huge track drops, and rock hype.',
    vibePrompt: 'Deep Gravelly Heavy Radio Announcer with booming bass resonance, stadium swagger, and big drops (Native American English Male)',
    energyLevel: 'hype',
    stability: 0.22,
    similarity_boost: 0.92,
    style: 0.70,
    speechRate: 1.06,
    pitch: 0.76,
    suggestedVoiceId: 'TxGEqnHWrfWFTfGW9XjX' // Josh (Fenrir)
  },
  {
    id: 'acoustic_lounge',
    name: '☕ Warm Acoustic Storyteller',
    description: 'Soft, gentle, intimate narrative voice with soothing warmth for folk, indie, and chill acoustics.',
    vibePrompt: 'Soft, gentle narrative voice with soothing acoustic warmth and close-mic intimacy (Native American English)',
    energyLevel: 'chill',
    stability: 0.48,
    similarity_boost: 0.78,
    style: 0.30,
    speechRate: 0.92,
    pitch: 1.02,
    suggestedVoiceId: 'EXAVITQu4vr4xnSDxMaL' // Bella (Kore)
  }
];

export const getValidCoverUrl = (song?: SongResult): string | null => {
  if (!song) return null;
  const cover = song.coverImageUrl;
  if (cover && cover !== '[omitted]' && !cover.startsWith('[') && cover.trim().length > 0) {
    return cover;
  }
  if (song.id && !song.id.startsWith('demo-')) {
    return `/api/vault/cover/${song.id}`;
  }
  return null;
};

export const TrackCoverThumbnail: React.FC<{
  song?: SongResult;
  className?: string;
  iconSize?: string;
}> = ({ song, className = 'w-8 h-8 rounded-lg', iconSize = 'w-4 h-4' }) => {
  const [loadFailed, setLoadFailed] = useState(false);
  const coverUrl = getValidCoverUrl(song);

  useEffect(() => {
    setLoadFailed(false);
  }, [song?.id, song?.coverImageUrl]);

  if (coverUrl && !loadFailed) {
    return (
      <img
        src={coverUrl}
        alt={song?.title || 'Cover'}
        className={`${className} object-cover`}
        onError={() => setLoadFailed(true)}
      />
    );
  }

  return (
    <div className={`${className} bg-gradient-to-tr from-purple-950 via-slate-900 to-indigo-950 text-purple-400 flex items-center justify-center font-bold border border-purple-500/20 shrink-0`}>
      <Music className={iconSize} />
    </div>
  );
};

export const RadioStationStudio: React.FC<RadioStationStudioProps> = ({ 
  allSongs, 
  onClose, 
  aiClient,
  onOpenBulkCatalogGenerator,
  getPlayableAudioUrl,
  resolveAndRestoreAudio,
  onOpenCommercialRelease
}) => {
  const [activeTab, setActiveTab] = useState<'folders' | 'broadcast' | 'cuelist' | 'console' | 'azuracast' | 'schedule'>('broadcast');

  // Deduplicated library catalog songs
  const uniqueAllSongs = React.useMemo(() => {
    const seen = new Set<string>();
    return allSongs.filter(s => {
      if (!s || !s.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [allSongs]);

  // --- Folders & Database Sync State ---
  const [folders, setFolders] = useState<MusicFolder[]>(() => {
    try {
      const saved = localStorage.getItem('rlm_music_folders');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'folder_heavy_rotation',
        name: '🔥 Heavy Rotation',
        description: 'Top generated tracks for main radio broadcast',
        color: 'purple',
        createdAt: new Date().toISOString(),
        songIds: allSongs.slice(0, 5).map(s => s.id)
      },
      {
        id: 'folder_chill_lounge',
        name: '🌙 Chill Lounge',
        description: 'Ambient, lo-fi, and acoustic vocal tracks',
        color: 'indigo',
        createdAt: new Date().toISOString(),
        songIds: allSongs.slice(5, 10).map(s => s.id)
      }
    ];
  });

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<MusicFolder['color']>('purple');
  const [isSyncingDb, setIsSyncingDb] = useState(false);
  const [dbSyncMessage, setDbSyncMessage] = useState<string | null>(null);

  // --- Radio Station Config State ---
  const [stationName, setStationName] = useState('RLM Studio FM 104.5');
  const [selectedSourceFolderIds, setSelectedSourceFolderIds] = useState<string[]>(['folder_heavy_rotation']);
  const [selectedVoiceModel, setSelectedVoiceModel] = useState<ElevenLabsVoice>(PRESET_ELEVENLABS_VOICES[0]);
  const [selectedPersona, setSelectedPersona] = useState<HostPersona>(HOST_PERSONAS[0]);
  const [voiceEngine, setVoiceEngine] = useState<'browser_speech' | 'gemini_neural'>('gemini_neural');
  const [auditioningVoiceId, setAuditioningVoiceId] = useState<string | null>(null);
  const voiceAuditionAudioRef = useRef<HTMLAudioElement | null>(null);
  const [hostInterjectionFreq, setHostInterjectionFreq] = useState<'every_song' | 'every_2' | 'station_id'>('every_song');
  const [enableJingles, setEnableJingles] = useState(true);
  const [isVideoVisualizerOpen, setIsVideoVisualizerOpen] = useState(false);

  // --- On-Air Broadcast Console & Rotation Queue State ---
  const [isOnAir, setIsOnAir] = useState(false);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [stationQueue, setStationQueue] = useState<SongResult[]>(() => {
    try {
      const saved = localStorage.getItem('rlm_radio_rotation_ids');
      if (saved) {
        const ids: string[] = JSON.parse(saved);
        if (Array.isArray(ids) && ids.length > 0) {
          const matched = ids.map(id => allSongs.find(s => s.id === id)).filter(Boolean) as SongResult[];
          if (matched.length > 0) return matched;
        }
      }
    } catch {}
    return allSongs.slice(0, 15);
  });

  const [isHostSpeaking, setIsHostSpeaking] = useState(false);
  const [hostTranscript, setHostTranscript] = useState<string>('');
  const [isSongPlaying, setIsSongPlaying] = useState(false);
  const [songProgress, setSongProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);

  // Rolling Broadcast Play History (Strictly capped to last 5 tracks to prevent mobile DOM bloat)
  const [recentPlayHistory, setRecentPlayHistory] = useState<PlayedTrackRecord[]>([]);
  const [queueViewMode, setQueueViewMode] = useState<'rolling' | 'all'>('rolling');

  // Playlist Repeat Loop State (Restarts rotation when last track in queue finishes)
  const [isRepeatQueue, setIsRepeatQueue] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('rlm_radio_repeat_queue');
      return saved !== 'false'; // Default to enabled
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('rlm_radio_repeat_queue', String(isRepeatQueue));
    } catch {}
  }, [isRepeatQueue]);

  // --- Dual-Deck & 3-Second Crossover Engine State ---
  const [crossoverSeconds, setCrossoverSeconds] = useState(3.0);
  const [enableCrossover, setEnableCrossover] = useState(true);
  const [isCrossoverActive, setIsCrossoverActive] = useState(false);
  const [activeDeck, setActiveDeck] = useState<'A' | 'B'>('A');
  const [isDjPreloaded, setIsDjPreloaded] = useState(false);

  // --- Radio Cue List & Rotation Engine State ---
  const [cueSearchQuery, setCueSearchQuery] = useState('');
  const [cueFilterTab, setCueFilterTab] = useState<'all' | 'in_rotation' | 'excluded' | string>('all');
  const [cueBpmRangeFilter, setCueBpmRangeFilter] = useState<'all' | string>('all');
  const [consoleBpmFilter, setConsoleBpmFilter] = useState<'all' | string>('all');
  const [isGroupedByBpmRange, setIsGroupedByBpmRange] = useState(false);
  const [isTransitionMenuOpen, setIsTransitionMenuOpen] = useState(false);
  const [isConsoleTransitionMenuOpen, setIsConsoleTransitionMenuOpen] = useState(false);
  const [tempoSyncNotice, setTempoSyncNotice] = useState<string | null>(null);
  const [cueSortBy, setCueSortBy] = useState<'order' | 'bpm_smooth_arc' | 'bpm_minimal_delta' | 'bpm_ranges' | 'bpm_desc' | 'bpm_asc' | 'title' | 'key' | 'newest'>('order');
  const [isConsoleCueDrawerOpen, setIsConsoleCueDrawerOpen] = useState(false);
  const [isSaveRotationModalOpen, setIsSaveRotationModalOpen] = useState(false);
  const [saveRotationFolderName, setSaveRotationFolderName] = useState('');
  const [auditionTrackId, setAuditionTrackId] = useState<string | null>(null);
  const [isAuditionPlaying, setIsAuditionPlaying] = useState(false);
  const auditionAudioRef = useRef<HTMLAudioElement | null>(null);

  // Sync and extract accurate tempo metadata for all catalog tracks
  const tempoSyncedSongs = React.useMemo(() => {
    return syncTrackTempos(uniqueAllSongs).syncedTracks;
  }, [uniqueAllSongs]);

  // Group catalog songs into structured BPM tempo buckets
  const bpmRangeGroups = React.useMemo(() => {
    return groupTracksByBpmRange(tempoSyncedSongs);
  }, [tempoSyncedSongs]);

  // Active Rotation Song ID Set (O(1) lookup)
  const rotationSongIdSet = React.useMemo(() => {
    return new Set(stationQueue.map(s => s.id));
  }, [stationQueue]);

  // Transition Smoothness Quality Score for Active Station Queue
  const rotationTransitionScore = React.useMemo<PlaylistTransitionScore>(() => {
    return calculatePlaylistTransitionScore(stationQueue);
  }, [stationQueue]);

  // Persist rotation to localStorage
  useEffect(() => {
    try {
      if (stationQueue.length > 0) {
        localStorage.setItem('rlm_radio_rotation_ids', JSON.stringify(stationQueue.map(s => s.id)));
      }
    } catch {}
  }, [stationQueue]);

  // Global Escape key listener to exit Radio Studio cleanly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAllAudio();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Sync initial queue once allSongs load if previously empty
  useEffect(() => {
    if (stationQueue.length === 0 && allSongs.length > 0) {
      try {
        const saved = localStorage.getItem('rlm_radio_rotation_ids');
        if (saved) {
          const ids: string[] = JSON.parse(saved);
          if (Array.isArray(ids) && ids.length > 0) {
            const matched = ids.map(id => allSongs.find(s => s.id === id)).filter(Boolean) as SongResult[];
            if (matched.length > 0) {
              setStationQueue(matched);
              return;
            }
          }
        }
      } catch {}
      setStationQueue(allSongs.slice(0, 15));
    }
  }, [allSongs]);

  // Audio References & State Guards (Dual-Deck Architecture)
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const deckAAudioRef = useRef<HTMLAudioElement | null>(null);
  const deckBAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeDeckRef = useRef<'A' | 'B'>('A');
  const crossoverTriggeredRef = useRef<boolean>(false);
  const fadeIntervalMapRef = useRef<{ [key: string]: NodeJS.Timeout }>({});

  // Background DJ Pre-Generation & Pre-buffering Cache
  const preloadedDjAudioRef = useRef<HTMLAudioElement | null>(null);
  const preloadedDjTranscriptRef = useRef<string>('');
  const preloadedTrackPairRef = useRef<string>('');
  const isPreloadingDjRef = useRef<boolean>(false);

  const hostAudioRef = useRef<HTMLAudioElement | null>(null);
  const stopSpeechRef = useRef<(() => void) | null>(null);
  const speechTokenRef = useRef<number>(0);
  const skipRecoveryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [stationNotice, setStationNotice] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);

  // Save folders to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('rlm_music_folders', JSON.stringify(folders));
    } catch {}
  }, [folders]);

  // Load database folders if user is logged in
  useEffect(() => {
    const fetchRemoteFolders = async () => {
      if (!auth.currentUser) return;
      try {
        if (localStorage.getItem('lyria_firestore_quota_date') === new Date().toDateString()) return;
        const docRef = doc(db, 'users', auth.currentUser.uid, 'radio_station', 'data');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.folders) && data.folders.length > 0) {
            setFolders(data.folders);
          }
          if (data.stationName) setStationName(data.stationName);
          if (Array.isArray(data.rotationSongIds) && data.rotationSongIds.length > 0) {
            const matched = data.rotationSongIds.map((id: string) => allSongs.find(s => s.id === id)).filter(Boolean) as SongResult[];
            if (matched.length > 0) {
              setStationQueue(matched);
            }
          }
        }
      } catch (e) {
        console.warn('Failed to load remote radio folders:', e);
      }
    };
    fetchRemoteFolders();
  }, [allSongs]);

  // Sync to Firestore Database
  const handleSyncToDatabase = async () => {
    setIsSyncingDb(true);
    setDbSyncMessage(null);
    try {
      const isQuota = localStorage.getItem('lyria_firestore_quota_date') === new Date().toDateString();
      if (auth.currentUser && !isQuota) {
        const docRef = doc(db, 'users', auth.currentUser.uid, 'radio_station', 'data');
        await setDoc(docRef, {
          folders,
          stationName,
          rotationSongIds: stationQueue.map(s => s.id),
          updatedAt: new Date().toISOString()
        });
        setDbSyncMessage('✅ Synced folders, cue list rotation & station config to Cloud Database!');
      } else {
        localStorage.setItem('rlm_music_folders', JSON.stringify(folders));
        localStorage.setItem('rlm_radio_rotation_ids', JSON.stringify(stationQueue.map(s => s.id)));
        setDbSyncMessage('✅ Synced to local persistent storage (Sign in for Cloud Firestore sync)!');
      }
    } catch (err: any) {
      if (String(err).includes('resource-exhausted') || String(err).includes('Quota')) {
        try { localStorage.setItem('lyria_firestore_quota_date', new Date().toDateString()); } catch {}
      }
      setDbSyncMessage(`⚠️ Sync Notice: Local state saved (${err?.message || 'Storage ready'})`);
    } finally {
      setIsSyncingDb(false);
      setTimeout(() => setDbSyncMessage(null), 4000);
    }
  };

  // Build broadcast queue from selected folders/songs
  const rebuildStationQueue = () => {
    let gathered: SongResult[] = [];
    if (selectedSourceFolderIds.length === 0) {
      gathered = [...allSongs];
    } else {
      const targetFolderSongIds = new Set<string>();
      selectedSourceFolderIds.forEach(fId => {
        const folder = folders.find(f => f.id === fId);
        if (folder) {
          folder.songIds.forEach(id => targetFolderSongIds.add(id));
        }
      });
      gathered = allSongs.filter(s => targetFolderSongIds.has(s.id));
      if (gathered.length === 0) gathered = [...allSongs];
    }
    setStationQueue(gathered);
    return gathered;
  };

  // Toggle Source Folder selection
  const toggleSourceFolder = (fId: string) => {
    setSelectedSourceFolderIds(prev => 
      prev.includes(fId) ? prev.filter(id => id !== fId) : [...prev, fId]
    );
  };

  // Handle Create Folder
  const handleCreateFolder = () => {
    if (!newFolderName.trim()) return;
    const createdFolder: MusicFolder = {
      id: `folder_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      name: newFolderName.trim(),
      description: newFolderDesc.trim() || undefined,
      color: newFolderColor,
      createdAt: new Date().toISOString(),
      songIds: []
    };
    setFolders(prev => [...prev, createdFolder]);
    setNewFolderName('');
    setNewFolderDesc('');
    setIsCreatingFolder(false);
  };

  // Delete Folder
  const handleDeleteFolder = (fId: string) => {
    setFolders(prev => prev.filter(f => f.id !== fId));
    setSelectedSourceFolderIds(prev => prev.filter(id => id !== fId));
    if (selectedFolderId === fId) setSelectedFolderId(null);
  };

  // Add/Remove Song from Folder
  const toggleSongInFolder = (fId: string, songId: string) => {
    setFolders(prev => prev.map(f => {
      if (f.id === fId) {
        const exists = f.songIds.includes(songId);
        return {
          ...f,
          songIds: exists ? f.songIds.filter(id => id !== songId) : [...f.songIds, songId]
        };
      }
      return f;
    }));
  };

  // Object URL Tracking for Immediate Browser Memory Deallocation
  const activeBlobUrlsRef = useRef<Set<string>>(new Set());

  const registerBlobUrl = (url: string | null | undefined): string | null => {
    if (!url) return null;
    if (url.startsWith('blob:')) {
      activeBlobUrlsRef.current.add(url);
    }
    return url;
  };

  const revokeBlobUrl = (url: string | null | undefined) => {
    if (!url) return;
    if (url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
        console.warn('Failed to revoke blob URL:', err);
      }
      activeBlobUrlsRef.current.delete(url);
    }
  };

  const revokeAllTrackedBlobUrls = () => {
    activeBlobUrlsRef.current.forEach(url => {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
        console.warn('Failed to revoke blob URL:', err);
      }
    });
    activeBlobUrlsRef.current.clear();
  };

  // Aggressive Web Audio Buffer & Node Cleanup (Web Audio GC & Pipeline Reset)
  const cleanupAudioElement = (audio: HTMLAudioElement | null, isPersistentDeck = false) => {
    if (!audio) return;
    try {
      // 1. Disconnect Web Audio API nodes attached to this element
      const source = (audio as any).__audioSourceNode;
      if (source) {
        try { source.disconnect(); } catch {}
        (audio as any).__audioSourceNode = null;
      }
      const analyser = (audio as any).__audioAnalyser;
      if (analyser) {
        try { analyser.disconnect(); } catch {}
        (audio as any).__audioAnalyser = null;
      }
      const gain = (audio as any).__audioGainNode;
      if (gain) {
        try { gain.disconnect(); } catch {}
        (audio as any).__audioGainNode = null;
      }

      // 2. Revoke Blob URL if this element was playing an in-memory blob
      if (audio.src && audio.src.startsWith('blob:')) {
        revokeBlobUrl(audio.src);
      }

      // 3. Halt playback and clear all event listeners to break retain cycles
      audio.pause();
      audio.onplay = null;
      audio.onpause = null;
      audio.ontimeupdate = null;
      audio.onended = null;
      audio.onerror = null;
      audio.oncanplay = null;
      audio.onwaiting = null;

      // 4. Force mobile browser media decoder pipeline to dump audio buffer RAM (only for temporary voice elements, not persistent decks)
      if (!isPersistentDeck) {
        audio.removeAttribute('src');
        audio.load();
      }
    } catch (err) {
      console.warn('Audio cleanup notice:', err);
    }
  };

  // Record a track play into rolling window (Strictly capped to last 5 tracks)
  const recordTrackPlayed = (track: SongResult, deck: 'A' | 'B', djSpoke: boolean) => {
    if (!track) return;
    setRecentPlayHistory(prev => {
      const entry: PlayedTrackRecord = {
        id: `${track.id}-${Date.now()}`,
        track,
        playedAt: Date.now(),
        deck,
        djSpoke
      };
      // Keep strictly only the last 5 played tracks to prevent DOM node bloat
      return [entry, ...prev.filter(p => p.track.id !== track.id)].slice(0, 5);
    });
  };

  // Stop and cleanup any active host commentary or soundboard voice
  const stopAnnouncerAudio = () => {
    speechTokenRef.current++;
    if (hostAudioRef.current) {
      cleanupAudioElement(hostAudioRef.current);
      hostAudioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (stopSpeechRef.current) {
      try {
        stopSpeechRef.current();
      } catch {}
      stopSpeechRef.current = null;
    }
    setIsHostSpeaking(false);
  };

  // Clean up all audio on unmount, stop, or close
  const stopAllAudio = () => {
    if (skipRecoveryTimeoutRef.current) {
      clearTimeout(skipRecoveryTimeoutRef.current);
      skipRecoveryTimeoutRef.current = null;
    }
    stopAnnouncerAudio();

    // Clear any active volume fading intervals
    Object.values(fadeIntervalMapRef.current).forEach(interval => clearInterval(interval));
    fadeIntervalMapRef.current = {};

    [deckAAudioRef.current, deckBAudioRef.current, musicAudioRef.current].forEach(audio => {
      if (audio) {
        cleanupAudioElement(audio);
      }
    });

    if (preloadedDjAudioRef.current) {
      cleanupAudioElement(preloadedDjAudioRef.current);
      preloadedDjAudioRef.current = null;
    }

    if (auditionAudioRef.current) {
      cleanupAudioElement(auditionAudioRef.current);
      auditionAudioRef.current = null;
    }

    revokeAllTrackedBlobUrls();

    setIsAuditionPlaying(false);
    setAuditionTrackId(null);
    setIsSongPlaying(false);
    setIsCrossoverActive(false);
    setIsDjPreloaded(false);
    crossoverTriggeredRef.current = false;
    setSongProgress(0);
    setStationNotice(null);
  };

  // Guarantee total memory release on component unmount
  useEffect(() => {
    return () => {
      stopAllAudio();
      revokeAllTrackedBlobUrls();
    };
  }, []);

  const handleStopStation = () => {
    setIsOnAir(false);
    stopAllAudio();
  };

  // Smooth Volume Fader for Seamless Crossovers and Ducking
  const fadeAudioVolume = (
    audio: HTMLAudioElement | null,
    startVol: number,
    targetVol: number,
    durationMs: number,
    onDone?: () => void
  ) => {
    if (!audio) {
      onDone?.();
      return;
    }
    const deckKey = audio === deckAAudioRef.current ? 'deckA' : 'deckB';
    if (fadeIntervalMapRef.current[deckKey]) {
      clearInterval(fadeIntervalMapRef.current[deckKey]);
      delete fadeIntervalMapRef.current[deckKey];
    }

    const steps = Math.max(12, Math.floor(durationMs / 40));
    const stepTime = durationMs / steps;
    const volDelta = (targetVol - startVol) / steps;
    let currentStep = 0;
    let curVol = startVol;

    audio.volume = Math.max(0, Math.min(1, isMuted ? 0 : curVol));

    fadeIntervalMapRef.current[deckKey] = setInterval(() => {
      currentStep++;
      curVol += volDelta;
      if (audio) {
        audio.volume = Math.max(0, Math.min(1, isMuted ? 0 : curVol));
      }
      if (currentStep >= steps) {
        clearInterval(fadeIntervalMapRef.current[deckKey]);
        delete fadeIntervalMapRef.current[deckKey];
        if (audio) {
          audio.volume = Math.max(0, Math.min(1, isMuted ? 0 : targetVol));
        }
        onDone?.();
      }
    }, stepTime);
  };

  // Preload and Pre-Synthesize Next DJ Commentary (Zero Dead Air Architecture)
  const preloadNextDjCommentary = async (currentSong?: SongResult, nextSong?: SongResult) => {
    if (!currentSong || !nextSong || !isOnAir) return;
    const pairKey = `${currentSong.id}->${nextSong.id}`;
    if (preloadedTrackPairRef.current === pairKey) {
      return; // Already preloaded or attempted
    }
    if (isPreloadingDjRef.current) return;
    isPreloadingDjRef.current = true;
    preloadedTrackPairRef.current = pairKey; // Mark as attempted immediately to prevent retry loops

    try {
      // 1. Generate Combined Outro + Intro Script in Background
      const script = await generateRadioHostScript(aiClient as any, {
        hostName: selectedVoiceModel.name.split(' ')[0],
        hostPersona: selectedPersona.vibePrompt,
        currentSongTitle: currentSong.title || 'Selected AI Track',
        currentSongGenre: currentSong.metadata || 'Studio Sound',
        currentSongLyrics: currentSong.lyrics,
        nextSongTitle: nextSong.title || 'Upcoming Track',
        stationName,
        scriptType: 'outro_intro',
        energyLevel: selectedPersona.energyLevel
      });

      if (!script || !isOnAir) {
        isPreloadingDjRef.current = false;
        return;
      }

      // 2. Synthesize Audio via Free Local Web Speech (Zero-Cost Mode)
      let synthesizedAudioUrl: string | null = null;
      if (!CONFIG.ZERO_COST_MODE && voiceEngine === 'gemini_neural') {
        try {
          const neuralVoice = selectedVoiceModel.neuralGeminiVoice || 'Puck';
          const resp = await fetch('/api/dj/synthesize-neural', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: script,
              voiceName: neuralVoice,
              persona: selectedPersona.vibePrompt || selectedPersona.name,
              hostName: selectedVoiceModel.name,
              energyLevel: selectedPersona.energyLevel || 'medium',
              scriptType: 'outro_intro'
            })
          });
          if (resp.ok) {
            const blob = await resp.blob();
            if (blob && blob.size > 200) {
              synthesizedAudioUrl = registerBlobUrl(URL.createObjectURL(blob));
            }
          }
        } catch (e) {
          console.warn('Preload neural synthesis fallback:', e);
        }
      }

      if (synthesizedAudioUrl && isOnAir) {
        // Clean up previous preloaded audio if unused
        if (preloadedDjAudioRef.current) {
          cleanupAudioElement(preloadedDjAudioRef.current);
          preloadedDjAudioRef.current = null;
        }
        const djAudio = new Audio(synthesizedAudioUrl);
        djAudio.preload = 'auto';
        preloadedDjAudioRef.current = djAudio;
        preloadedDjTranscriptRef.current = script;
        preloadedTrackPairRef.current = pairKey;
        setIsDjPreloaded(true);
      }
    } catch (e) {
      console.warn('Error pre-buffering DJ transition commentary:', e);
    } finally {
      isPreloadingDjRef.current = false;
    }
  };

  // Play Host Commentary Speech with Strict Single-Voice Token Guard
  const speakHostCommentary = async (
    scriptType: 'intro' | 'outro' | 'outro_intro' | 'transition' | 'shoutout' | 'trivia' | 'station_id',
    currentSong?: SongResult,
    nextSong?: SongResult
  ): Promise<void> => {
    // 1. Immediately terminate ANY previous announcer audio to prevent overlapping speech
    stopAnnouncerAudio();
    const currentToken = ++speechTokenRef.current;

    setIsHostSpeaking(true);

    return new Promise(async (resolve) => {
      const finish = () => {
        if (speechTokenRef.current === currentToken) {
          setIsHostSpeaking(false);
          hostAudioRef.current = null;
        }
        resolve();
      };

      try {
        // Generate AI Script matching host persona & energy
        let script = await generateRadioHostScript(aiClient as any, {
          hostName: selectedVoiceModel.name.split(' ')[0],
          hostPersona: selectedPersona.vibePrompt,
          currentSongTitle: currentSong?.title || 'Selected AI Track',
          currentSongGenre: currentSong?.metadata || 'Studio Sound',
          currentSongLyrics: currentSong?.lyrics,
          nextSongTitle: nextSong?.title || undefined,
          stationName,
          scriptType,
          energyLevel: selectedPersona.energyLevel
        });

        // If another drop was triggered or broadcast stopped during script generation, abort
        if (speechTokenRef.current !== currentToken) {
          resolve();
          return;
        }

        setHostTranscript(script);

        // Blend persona-based tuning with voice model settings for rich, non-robotic delivery
        const activeVoiceSettings = {
          stability: selectedPersona.stability ?? selectedVoiceModel.settings?.stability ?? 0.35,
          similarity_boost: selectedPersona.similarity_boost ?? selectedVoiceModel.settings?.similarity_boost ?? 0.85,
          style: selectedPersona.style ?? selectedVoiceModel.settings?.style ?? 0.50,
          use_speaker_boost: true
        };

        let synthesizedAudioUrl: string | null = null;

        // Primary Attempt: Free Local Browser Speech in Zero-Cost Mode
        if (!CONFIG.ZERO_COST_MODE && voiceEngine === 'gemini_neural') {
          try {
            const neuralVoice = selectedVoiceModel.neuralGeminiVoice || 'Puck';
            const resp = await fetch('/api/dj/synthesize-neural', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: script,
                voiceName: neuralVoice,
                persona: selectedPersona.vibePrompt || selectedPersona.name,
                hostName: selectedVoiceModel.name,
                energyLevel: selectedPersona.energyLevel || 'medium',
                scriptType
              })
            });
            if (resp.ok) {
              const blob = await resp.blob();
              if (blob && blob.size > 200) {
                synthesizedAudioUrl = registerBlobUrl(URL.createObjectURL(blob));
              }
            }
          } catch (err) {
            console.warn('Gemini Neural DJ synthesis failed, falling back to local speech:', err);
          }
        }

        // Abort if superseded while network fetch was completing
        if (speechTokenRef.current !== currentToken) {
          if (synthesizedAudioUrl) revokeBlobUrl(synthesizedAudioUrl);
          resolve();
          return;
        }

        if (synthesizedAudioUrl) {
          const audio = new Audio(synthesizedAudioUrl);
          audio.volume = isMuted ? 0 : volume;
          hostAudioRef.current = audio;

          audio.onended = () => {
            cleanupAudioElement(audio);
            revokeBlobUrl(synthesizedAudioUrl);
            finish();
          };

          audio.onerror = () => {
            cleanupAudioElement(audio);
            revokeBlobUrl(synthesizedAudioUrl);
            if (speechTokenRef.current !== currentToken) { resolve(); return; }
            hostAudioRef.current = null;
            playBrowserSpeechFallback(script, finish, currentToken);
          };

          audio.play().catch((playErr) => {
            cleanupAudioElement(audio);
            revokeBlobUrl(synthesizedAudioUrl);
            if (speechTokenRef.current !== currentToken) { resolve(); return; }
            console.warn('Host audio play failed, falling back to speech synthesis:', playErr);
            hostAudioRef.current = null;
            playBrowserSpeechFallback(script, finish, currentToken);
          });
        } else {
          playBrowserSpeechFallback(script, finish, currentToken);
        }
      } catch (genErr) {
        console.warn('Error in host commentary:', genErr);
        finish();
      }
    });
  };

  const playBrowserSpeechFallback = (text: string, onDone: () => void, token: number) => {
    if (speechTokenRef.current !== token) {
      onDone();
      return;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US'; // Strictly force Native American English

        const tuning = getVoiceAcousticTuning(selectedVoiceModel.voice_id, selectedVoiceModel.name);
        utterance.rate = selectedPersona.speechRate || tuning.rate;
        utterance.pitch = selectedPersona.pitch || tuning.pitch;
        utterance.volume = isMuted ? 0 : volume * tuning.volume;

        const voices = window.speechSynthesis.getVoices();
        const matched = selectBestEnglishVoice(
          voices,
          (selectedVoiceModel.labels?.gender as any) || 'Female',
          selectedVoiceModel.name
        );
        if (matched) utterance.voice = matched;

        utterance.onend = () => {
          if (speechTokenRef.current === token) {
            setIsHostSpeaking(false);
          }
          onDone();
        };
        utterance.onerror = () => {
          if (speechTokenRef.current === token) {
            setIsHostSpeaking(false);
          }
          onDone();
        };

        window.speechSynthesis.speak(utterance);
        return;
      } catch (e) {
        console.warn('Speech synthesis error:', e);
      }
    }
    if (speechTokenRef.current === token) {
      setIsHostSpeaking(false);
    }
    onDone();
  };

  const handleAuditionVoice = async (voice: ElevenLabsVoice, e: React.MouseEvent) => {
    e.stopPropagation();
    if (auditioningVoiceId === voice.voice_id) {
      if (voiceAuditionAudioRef.current) {
        voiceAuditionAudioRef.current.pause();
        voiceAuditionAudioRef.current = null;
      }
      try { window.speechSynthesis.cancel(); } catch {}
      setAuditioningVoiceId(null);
      return;
    }

    if (voiceAuditionAudioRef.current) {
      voiceAuditionAudioRef.current.pause();
      voiceAuditionAudioRef.current = null;
    }
    try { window.speechSynthesis.cancel(); } catch {}

    setAuditioningVoiceId(voice.voice_id);
    const shortName = voice.name.split(' ')[0];
    const auditionText = `This is ${shortName}, broadcasting live on ${stationName}. You are listening in crystal-clear English.`;

    if (!CONFIG.ZERO_COST_MODE && voiceEngine === 'gemini_neural') {
      try {
        const resp = await fetch('/api/dj/synthesize-neural', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: auditionText,
            voiceName: voice.neuralGeminiVoice || 'Puck',
            persona: voice.description || voice.name,
            hostName: voice.name,
            energyLevel: 'high',
            scriptType: 'intro'
          })
        });
        if (resp.ok) {
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.volume = isMuted ? 0 : volume;
          voiceAuditionAudioRef.current = audio;
          audio.onended = () => {
            setAuditioningVoiceId(null);
            voiceAuditionAudioRef.current = null;
            URL.revokeObjectURL(url);
          };
          audio.onerror = () => {
            setAuditioningVoiceId(null);
            voiceAuditionAudioRef.current = null;
            URL.revokeObjectURL(url);
          };
          audio.play();
          return;
        }
      } catch (err) {
        console.warn('Audition neural error, using speech fallback:', err);
      }
    }

    // Browser speech fallback strictly in Native American English
    if ('speechSynthesis' in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(auditionText);
        utterance.lang = 'en-US';
        const tuning = getVoiceAcousticTuning(voice.voice_id, voice.name);
        utterance.pitch = tuning.pitch;
        utterance.rate = tuning.rate;
        utterance.volume = isMuted ? 0 : volume * tuning.volume;

        const voices = window.speechSynthesis.getVoices();
        const matched = selectBestEnglishVoice(
          voices,
          (voice.labels?.gender as any) || 'Female',
          voice.name
        );
        if (matched) utterance.voice = matched;

        utterance.onend = () => setAuditioningVoiceId(null);
        utterance.onerror = () => setAuditioningVoiceId(null);

        window.speechSynthesis.speak(utterance);
        return;
      } catch (e) {
        setAuditioningVoiceId(null);
      }
    } else {
      setAuditioningVoiceId(null);
    }
  };

  // Comprehensive helper to resolve playable audio URL from any track format
  const resolvePlayableAudioUrl = (track: SongResult): string => {
    if (!track) return '';

    // 1. Primary: Global Application Playable URL Resolver (IndexedDB cache / URL normalizer)
    if (getPlayableAudioUrl) {
      const parentUrl = getPlayableAudioUrl(track.audioUrl || track.audioBase64, track.id);
      if (parentUrl && parentUrl.length > 5 && !parentUrl.includes('blob:null') && !parentUrl.includes('#procedural')) {
        return parentUrl.split('#')[0];
      }
    }

    // 2. Relative API/Vault endpoints (e.g. /api/vault/audio/<id>)
    if (track.audioUrl && (track.audioUrl.startsWith('/api/') || track.audioUrl.startsWith('/'))) {
      return track.audioUrl;
    }

    // 3. HTTP / HTTPS network URLs
    if (track.audioUrl && (track.audioUrl.startsWith('http://') || track.audioUrl.startsWith('https://'))) {
      return track.audioUrl;
    }

    // 4. Data URLs
    if (track.audioUrl && track.audioUrl.startsWith('data:')) {
      return track.audioUrl;
    }

    // 5. Blob URLs
    if (track.audioUrl && track.audioUrl.startsWith('blob:')) {
      return track.audioUrl;
    }

    // 6. Inline Base64 audio payload
    if (track.audioBase64 && track.audioBase64 !== '[omitted]' && track.audioBase64.length > 50) {
      const freshBlob = createAudioUrlFromBase64(track.audioBase64, 'audio/wav');
      if (freshBlob) return freshBlob;
    }

    // 7. Base64 in audioUrl property
    if (track.audioUrl && !track.audioUrl.startsWith('/') && !track.audioUrl.startsWith('http') && track.audioUrl !== '[omitted]' && track.audioUrl.length > 50) {
      const url = createAudioUrlFromBase64(track.audioUrl, 'audio/wav');
      if (url) return url;
      return `data:audio/wav;base64,${track.audioUrl}`;
    }

    // 8. Server vault direct endpoint fallback by track ID
    if (track.id && !track.id.startsWith('demo-')) {
      return `/api/vault/audio/${track.id}`;
    }

    return '';
  };

  // --- Cue List & Rotation Management Handlers ---

  // Toggle Song Addition or Subtraction to/from the active broadcast rotation
  const toggleSongInRotation = (song: SongResult) => {
    setStationQueue(prev => {
      const exists = prev.some(s => s.id === song.id);
      if (exists) {
        // Subtraction: remove track from rotation
        const updated = prev.filter(s => s.id !== song.id);
        // If currently playing track was removed, adjust index
        if (isOnAir && prev[currentTrackIndex]?.id === song.id) {
          if (updated.length > 0) {
            setCurrentTrackIndex(currentTrackIndex % updated.length);
          }
        }
        return updated;
      } else {
        // Addition: append track to rotation
        return [...prev, song];
      }
    });
  };

  // Cue a song to play next (immediately following currently playing track)
  const cueSongNext = (song: SongResult) => {
    setStationQueue(prev => {
      const filtered = prev.filter(s => s.id !== song.id);
      if (filtered.length === 0) return [song];
      const insertIdx = Math.min(currentTrackIndex + 1, filtered.length);
      const updated = [...filtered];
      updated.splice(insertIdx, 0, song);
      return updated;
    });
  };

  // Reorder song position in rotation queue
  const moveSongInQueue = (currentIndex: number, direction: 'up' | 'down') => {
    setStationQueue(prev => {
      const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const updated = [...prev];
      const temp = updated[currentIndex];
      updated[currentIndex] = updated[targetIndex];
      updated[targetIndex] = temp;
      if (currentTrackIndex === currentIndex) {
        setCurrentTrackIndex(targetIndex);
      } else if (currentTrackIndex === targetIndex) {
        setCurrentTrackIndex(currentIndex);
      }
      return updated;
    });
  };

  // Shuffle rotation queue
  const shuffleStationQueue = () => {
    setStationQueue(prev => {
      if (prev.length <= 1) return prev;
      const copy = [...prev];
      if (isOnAir && prev[currentTrackIndex]) {
        const current = prev[currentTrackIndex];
        const rest = prev.filter((_, idx) => idx !== currentTrackIndex);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        setCurrentTrackIndex(0);
        return [current, ...rest];
      } else {
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        setCurrentTrackIndex(0);
        return copy;
      }
    });
  };

  // Immediate live audition preview of any track (off-air headphone deck)
  const toggleAudition = async (song: SongResult) => {
    if (auditionTrackId === song.id && isAuditionPlaying) {
      if (auditionAudioRef.current) {
        try { auditionAudioRef.current.pause(); } catch {}
      }
      setIsAuditionPlaying(false);
      return;
    }

    let url = resolvePlayableAudioUrl(song);
    if (!url && resolveAndRestoreAudio && song?.id) { url = (await resolveAndRestoreAudio(song.id)) || ""; }
    if (!url) return;

    if (!auditionAudioRef.current) {
      auditionAudioRef.current = new Audio();
    }
    const audio = auditionAudioRef.current;
    audio.src = url;
    audio.volume = 0.85;
    audio.onended = () => {
      setIsAuditionPlaying(false);
      setAuditionTrackId(null);
    };
    audio.onerror = () => {
      setIsAuditionPlaying(false);
      setAuditionTrackId(null);
    };
    audio.play().then(() => {
      setAuditionTrackId(song.id);
      setIsAuditionPlaying(true);
    }).catch(err => {
      console.warn('Audition playback failed:', err);
      setIsAuditionPlaying(false);
      setAuditionTrackId(null);
    });
  };

  // Force play song immediately on air
  const playSongImmediately = (song: SongResult) => {
    setStationQueue(prev => {
      let targetIdx = prev.findIndex(s => s.id === song.id);
      let updated = [...prev];
      if (targetIdx === -1) {
        updated.push(song);
        targetIdx = updated.length - 1;
      }
      setCurrentTrackIndex(targetIdx);
      if (!isOnAir) {
        setIsOnAir(true);
        setActiveTab('console');
      }
      setTimeout(() => {
        playTrackInBroadcast(song, targetIdx);
      }, 60);
      return updated;
    });
  };

  // Save active rotation as a new Music Folder
  const handleSaveRotationAsFolder = () => {
    if (!saveRotationFolderName.trim()) return;
    const newFolder: MusicFolder = {
      id: `folder_rotation_${Date.now()}`,
      name: saveRotationFolderName.trim(),
      description: `Saved radio rotation of ${stationQueue.length} tracks`,
      color: 'amber',
      createdAt: new Date().toISOString(),
      songIds: stationQueue.map(s => s.id)
    };
    setFolders(prev => [...prev, newFolder]);
    setSaveRotationFolderName('');
    setIsSaveRotationModalOpen(false);
    setDbSyncMessage(`✅ Saved current rotation as "${newFolder.name}" folder!`);
    setTimeout(() => setDbSyncMessage(null), 3500);
  };

  // Filtered & Sorted songs for the Rotation Cue List
  const filteredCueSongs = React.useMemo(() => {
    let list = [...tempoSyncedSongs];

    // Filter by tab
    if (cueFilterTab === 'in_rotation') {
      const inRotationMap = new Map(stationQueue.map((s, idx) => [s.id, idx]));
      list = list.filter(s => rotationSongIdSet.has(s.id));
      if (cueSortBy === 'order') {
        list.sort((a, b) => (inRotationMap.get(a.id) ?? 9999) - (inRotationMap.get(b.id) ?? 9999));
        if (!cueSearchQuery.trim() && cueBpmRangeFilter === 'all') return list;
      }
    } else if (cueFilterTab === 'excluded') {
      list = list.filter(s => !rotationSongIdSet.has(s.id));
    } else if (cueFilterTab !== 'all') {
      const targetFolder = folders.find(f => f.id === cueFilterTab);
      if (targetFolder) {
        const fSet = new Set(targetFolder.songIds);
        list = list.filter(s => fSet.has(s.id));
      }
    }

    // Filter by BPM Range if specified
    if (cueBpmRangeFilter !== 'all') {
      const targetRange = BPM_RANGES.find(r => r.id === cueBpmRangeFilter);
      if (targetRange) {
        list = list.filter(s => {
          const bpm = s.bpm || 120;
          return bpm >= targetRange.minBpm && bpm <= targetRange.maxBpm;
        });
      }
    }

    // Filter by search query
    if (cueSearchQuery.trim()) {
      const q = cueSearchQuery.toLowerCase();
      list = list.filter(s => 
        (s.title || '').toLowerCase().includes(q) ||
        (s.genre || '').toLowerCase().includes(q) ||
        (s.musicalKey || '').toLowerCase().includes(q) ||
        (s.metadata || '').toLowerCase().includes(q) ||
        (s.artist || '').toLowerCase().includes(q) ||
        String(s.bpm || '').includes(q)
      );
    }

    // Sort order & Transition smoothing strategies
    if (cueSortBy === 'order') {
      const inRotationMap = new Map(stationQueue.map((s, idx) => [s.id, idx]));
      list.sort((a, b) => {
        const aIn = inRotationMap.has(a.id);
        const bIn = inRotationMap.has(b.id);
        if (aIn && bIn) return (inRotationMap.get(a.id) ?? 0) - (inRotationMap.get(b.id) ?? 0);
        if (aIn && !bIn) return -1;
        if (!aIn && bIn) return 1;
        return (a.title || '').localeCompare(b.title || '');
      });
    } else if (cueSortBy === 'bpm_smooth_arc') {
      list = sortTracksForSmoothTransitions(list, 'energy_arc');
    } else if (cueSortBy === 'bpm_minimal_delta') {
      list = sortTracksForSmoothTransitions(list, 'minimal_delta');
    } else if (cueSortBy === 'bpm_ranges') {
      list = sortTracksForSmoothTransitions(list, 'grouped_ranges');
    } else if (cueSortBy === 'bpm_desc') {
      list = sortTracksForSmoothTransitions(list, 'descending');
    } else if (cueSortBy === 'bpm_asc') {
      list = sortTracksForSmoothTransitions(list, 'ascending');
    } else if (cueSortBy === 'title') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (cueSortBy === 'key') {
      list.sort((a, b) => (a.musicalKey || '').localeCompare(b.musicalKey || ''));
    } else if (cueSortBy === 'newest') {
      list.sort((a, b) => {
        const dateA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const dateB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return dateB - dateA;
      });
    }

    return list;
  }, [tempoSyncedSongs, cueFilterTab, cueBpmRangeFilter, cueSearchQuery, cueSortBy, stationQueue, rotationSongIdSet, folders]);

  // Transition Smoothness Quality Score for Filtered Cue Songs
  const filteredCueTransitionScore = React.useMemo<PlaylistTransitionScore>(() => {
    return calculatePlaylistTransitionScore(filteredCueSongs);
  }, [filteredCueSongs]);

  // Reorder and optimize active broadcast rotation for smooth BPM transitions
  const handleOptimizeRotation = (strategy: SmoothTransitionStrategy) => {
    if (stationQueue.length <= 1) return;
    const currentPlaying = isOnAir && stationQueue[currentTrackIndex] ? stationQueue[currentTrackIndex] : null;
    const optimized = sortTracksForSmoothTransitions(stationQueue, strategy);
    
    // If currently on air, ensure current playing song stays at current track index
    if (currentPlaying) {
      const newIdx = optimized.findIndex(s => s.id === currentPlaying.id);
      if (newIdx > -1 && newIdx !== currentTrackIndex) {
        // Rotate array so currentTrack is at index currentTrackIndex
        const rotated = [...optimized.slice(newIdx), ...optimized.slice(0, newIdx)];
        setStationQueue(rotated);
        setCurrentTrackIndex(0);
      } else {
        setStationQueue(optimized);
      }
    } else {
      setStationQueue(optimized);
      setCurrentTrackIndex(0);
    }

    const titles: Record<SmoothTransitionStrategy, string> = {
      energy_arc: '⚡ DJ Energy Arc (Warm-up ➔ Peak ➔ Cooldown)',
      minimal_delta: '🎯 Seamless Harmonic Flow (Minimal BPM Gaps)',
      harmonic_flow: '🎯 Seamless Harmonic Flow (Minimal BPM Gaps)',
      ascending: '📈 Smooth Ascending BPM (Low to High Energy Ramp)',
      descending: '📉 Smooth Chilldown (High to Low Energy Flow)',
      grouped_ranges: '🎛️ Grouped BPM Tempo Ranges'
    };

    setTempoSyncNotice(`Queue optimized for ${titles[strategy]}!`);
    setIsTransitionMenuOpen(false);
    setIsConsoleTransitionMenuOpen(false);
    setTimeout(() => setTempoSyncNotice(null), 4000);
  };

  // Automatically apply filtered BPM songs directly into the active broadcast rotation with smooth transitions
  const handleApplyFilteredBpmToRotation = (mode: 'replace' | 'append' = 'replace', strategy: SmoothTransitionStrategy = 'energy_arc') => {
    if (filteredCueSongs.length === 0) {
      setTempoSyncNotice('No tracks match current BPM filter.');
      setTimeout(() => setTempoSyncNotice(null), 3000);
      return;
    }
    
    const sorted = sortTracksForSmoothTransitions(filteredCueSongs, strategy);
    
    if (mode === 'replace') {
      setStationQueue(sorted);
      setCurrentTrackIndex(0);
      setTempoSyncNotice(`⚡ Loaded ${sorted.length} BPM-filtered tracks into on-air rotation with smooth transition flow!`);
    } else {
      setStationQueue(prev => {
        const existingIds = new Set(prev.map(s => s.id));
        const toAdd = sorted.filter(s => !existingIds.has(s.id));
        const combined = [...prev, ...toAdd];
        return sortTracksForSmoothTransitions(combined, strategy);
      });
      setTempoSyncNotice(`⚡ Appended and smooth-sorted ${sorted.length} BPM-filtered tracks into on-air rotation!`);
    }
    
    setTimeout(() => setTempoSyncNotice(null), 4500);
  };

  // Auto-generate smart BPM Range folders in playlist manager
  const handleAutoCreateBpmFolders = () => {
    const generated = createBpmRangeFolders(tempoSyncedSongs);
    if (generated.length === 0) {
      setTempoSyncNotice('No tracks found to group into BPM folders.');
      setTimeout(() => setTempoSyncNotice(null), 3000);
      return;
    }

    setFolders(prev => {
      const existingIds = new Set(prev.map(f => f.id));
      const toAdd: MusicFolder[] = generated
        .filter(gf => !existingIds.has(gf.id))
        .map(gf => ({
          id: gf.id,
          name: gf.name,
          description: gf.description,
          color: gf.color,
          songIds: gf.songIds,
          createdAt: new Date().toISOString()
        }));
      const updated = [...prev, ...toAdd];
      try {
        localStorage.setItem('rlm_music_folders', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    setTempoSyncNotice(`⚡ Created ${generated.length} smart BPM Range playlist folders!`);
    setTimeout(() => setTempoSyncNotice(null), 4500);
  };

  // Toggle all tracks in a specific BPM range in/out of rotation
  const toggleBpmRangeSelection = (rangeConfig: BpmRangeConfig, select: boolean) => {
    const rangeTracks = tempoSyncedSongs.filter(s => {
      const bpm = s.bpm || 120;
      return bpm >= rangeConfig.minBpm && bpm <= rangeConfig.maxBpm;
    });

    setStationQueue(prev => {
      const prevIds = new Set(prev.map(s => s.id));
      if (select) {
        const toAdd = rangeTracks.filter(s => !prevIds.has(s.id));
        return [...prev, ...toAdd];
      } else {
        const toRemove = new Set(rangeTracks.map(s => s.id));
        return prev.filter(s => !toRemove.has(s.id));
      }
    });
  };

  // Select all currently visible/filtered songs into rotation
  const selectAllFiltered = () => {
    setStationQueue(prev => {
      const prevIds = new Set(prev.map(s => s.id));
      const newlyAdded = filteredCueSongs.filter(s => !prevIds.has(s.id));
      return [...prev, ...newlyAdded];
    });
  };

  // Deselect all currently visible/filtered songs from rotation
  const deselectAllFiltered = () => {
    const removeIds = new Set(filteredCueSongs.map(s => s.id));
    setStationQueue(prev => {
      const updated = prev.filter(s => !removeIds.has(s.id));
      if (isOnAir && prev[currentTrackIndex] && removeIds.has(prev[currentTrackIndex].id)) {
        if (updated.length > 0) {
          setCurrentTrackIndex(currentTrackIndex % updated.length);
        }
      }
      return updated;
    });
  };

  // Rotation Airtime duration calculation
  const totalRotationDurationSeconds = React.useMemo(() => {
    return stationQueue.reduce((acc, song) => {
      let sec = 180;
      if (typeof song.duration === 'number' && song.duration > 0) {
        sec = song.duration;
      }
      return acc + sec;
    }, 0);
  }, [stationQueue]);

  const formattedRotationAirtime = React.useMemo(() => {
    const mins = Math.floor(totalRotationDurationSeconds / 60);
    const secs = Math.floor(totalRotationDurationSeconds % 60);
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remainingMins = mins % 60;
      return `${hrs} hr ${remainingMins} min`;
    }
    return `${mins} min ${secs} sec`;
  }, [totalRotationDurationSeconds]);

  // Average BPM of active rotation
  const avgRotationBpm = React.useMemo(() => {
    const bpmSongs = stationQueue.filter(s => typeof s.bpm === 'number' && s.bpm > 0);
    if (bpmSongs.length === 0) return null;
    const sum = bpmSongs.reduce((acc, s) => acc + (s.bpm || 0), 0);
    return Math.round(sum / bpmSongs.length);
  }, [stationQueue]);

  // Seamless Dual-Deck 3-Second Crossover Transition Engine
  const triggerSeamlessCrossover = async (fromIndex: number) => {
    if (!isOnAir) return;
    const q = stationQueue.length > 0 ? stationQueue : rebuildStationQueue();
    if (q.length === 0) return;

    // Check if we've reached the end of the queue and repeat is turned off
    const nextIndexRaw = fromIndex + 1;
    if (nextIndexRaw >= q.length && !isRepeatQueue) {
      console.log('End of queue reached during crossover check. Repeat is off.');
      return;
    }

    setIsCrossoverActive(true);
    const nextIndex = (fromIndex + 1) % q.length;
    const currentTrack = q[fromIndex];
    const nextTrack = q[nextIndex];
    const upcomingAfterNext = q[(nextIndex + 1) % q.length];

    const currentDeckKey = activeDeckRef.current;
    const nextDeckKey: 'A' | 'B' = currentDeckKey === 'A' ? 'B' : 'A';

    const currentAudio = currentDeckKey === 'A' ? deckAAudioRef.current : deckBAudioRef.current;
    
    // Ensure Next Deck Audio element exists
    let nextAudio = nextDeckKey === 'A' ? deckAAudioRef.current : deckBAudioRef.current;
    if (!nextAudio) {
      nextAudio = new Audio();
      if (nextDeckKey === 'A') deckAAudioRef.current = nextAudio;
      else deckBAudioRef.current = nextAudio;
    }

    let nextPlayableUrl = resolvePlayableAudioUrl(nextTrack);
    if (!nextPlayableUrl && resolveAndRestoreAudio && nextTrack?.id) { nextPlayableUrl = (await resolveAndRestoreAudio(nextTrack.id)) || ""; }

    if (!nextPlayableUrl) {
      console.warn('Could not resolve playable URL for next track in crossover:', nextTrack?.title);
      setStationNotice(`⚠️ Audio stream unavailable for "${nextTrack?.title || 'Next Track'}". Advancing...`);
      setTimeout(() => {
        setStationNotice(null);
        advanceToNextTrack(nextIndex + 1);
      }, 1200);
      return;
    }

    const shouldDjSpeak = hostInterjectionFreq === 'every_song' || (hostInterjectionFreq === 'every_2' && nextIndex % 2 === 0);
    const pairKey = `${currentTrack?.id}->${nextTrack?.id}`;
    const hasPreloadedDj = preloadedDjAudioRef.current && preloadedTrackPairRef.current === pairKey;

    // 1. Prepare Next Deck
    nextAudio.src = nextPlayableUrl;
    nextAudio.currentTime = 0;
    nextAudio.volume = 0;

    // Attach playback listeners to Next Deck
    nextAudio.onplay = () => {
      setIsSongPlaying(true);
      setAutoplayBlocked(false);
    };
    nextAudio.onpause = () => setIsSongPlaying(false);
    nextAudio.ontimeupdate = () => {
      if (activeDeckRef.current === nextDeckKey) {
        setSongProgress(nextAudio.currentTime);
        setAudioDuration(nextAudio.duration || 0);

        // Preload DJ commentary for next upcoming pair when 3 seconds into this track
        if (nextAudio.currentTime >= 3 && !isPreloadingDjRef.current && !preloadedDjAudioRef.current) {
          preloadNextDjCommentary(nextTrack, upcomingAfterNext);
        }

        // Check for 3-Second Crossover to subsequent track
        const remaining = (nextAudio.duration || 0) - nextAudio.currentTime;
        if (enableCrossover && nextAudio.duration > 4 && remaining <= crossoverSeconds && !crossoverTriggeredRef.current) {
          crossoverTriggeredRef.current = true;
          triggerSeamlessCrossover(nextIndex);
        }
      }
    };
    nextAudio.onended = async () => {
      if (activeDeckRef.current === nextDeckKey) {
        if (enableCrossover && !crossoverTriggeredRef.current) {
          crossoverTriggeredRef.current = true;
          triggerSeamlessCrossover(nextIndex);
        } else {
          advanceToNextTrack(nextIndex + 1);
        }
      }
    };
    nextAudio.onerror = (e) => {
      console.warn('Next deck audio error event in crossover:', e);
      if (activeDeckRef.current === nextDeckKey) {
        advanceToNextTrack(nextIndex + 1);
      }
    };

    // 2. Perform 3-Second Crossfade & DJ Outro+Intro Transition
    recordTrackPlayed(currentTrack, currentDeckKey, shouldDjSpeak);

    // Update active deck state and Now Playing index immediately
    activeDeckRef.current = nextDeckKey;
    setActiveDeck(nextDeckKey);
    setCurrentTrackIndex(nextIndex);
    musicAudioRef.current = nextAudio;
    crossoverTriggeredRef.current = false;

    // Helper to fall back to single-deck primary audio element if secondary deck play is blocked on mobile
    const handleNextDeckPlayFallback = () => {
      console.warn('Falling back to primary audio deck for mobile compatibility');
      if (currentAudio) {
        currentAudio.src = nextPlayableUrl;
        currentAudio.volume = isMuted ? 0 : volume;
        currentAudio.play().then(() => {
          setIsSongPlaying(true);
          setAutoplayBlocked(false);
          activeDeckRef.current = currentDeckKey;
          setActiveDeck(currentDeckKey);
          musicAudioRef.current = currentAudio;
          setIsCrossoverActive(false);
        }).catch((err) => {
          console.warn('Primary deck fallback play also blocked:', err);
          setAutoplayBlocked(true);
          setIsSongPlaying(false);
          setIsCrossoverActive(false);
        });
      }
    };

    if (shouldDjSpeak && hasPreloadedDj && preloadedDjAudioRef.current) {
      // --- ZERO-DELAY PRE-BUFFERED DJ COMMENTARY (Outro Last Song + Intro Next Song) ---
      const djAudio = preloadedDjAudioRef.current;
      hostAudioRef.current = djAudio;
      setHostTranscript(preloadedDjTranscriptRef.current);
      setIsHostSpeaking(true);
      djAudio.volume = isMuted ? 0 : volume;

      // Play DJ immediately (0 ms delay)!
      const currentToken = ++speechTokenRef.current;
      djAudio.play().catch((err) => {
        console.warn('DJ crossover play blocked:', err);
        cleanupAudioElement(djAudio);
        if (speechTokenRef.current === currentToken) {
          setIsHostSpeaking(false);
          hostAudioRef.current = null;
        }
        setIsCrossoverActive(false);
        // Ramp next track up to full master volume if DJ fails
        fadeAudioVolume(nextAudio, nextAudio.volume, isMuted ? 0 : volume, 1000);
      });

      // Smoothly fade out previous track over 2.5s without destroying persistent deck
      fadeAudioVolume(currentAudio, currentAudio?.volume || volume, 0, 2500, () => {
        cleanupAudioElement(currentAudio, true);
      });

      // Start next track with smooth 3-second crossover fade-in under DJ speech
      const playPromise = nextAudio.play();
      if (playPromise) {
        playPromise.catch((err) => {
          console.warn('Next audio play blocked in DJ crossover:', err);
          handleNextDeckPlayFallback();
        });
      }
      fadeAudioVolume(nextAudio, 0, (isMuted ? 0 : volume) * 0.40, 2000);

      djAudio.onended = () => {
        cleanupAudioElement(djAudio);
        if (speechTokenRef.current === currentToken) {
          setIsHostSpeaking(false);
          hostAudioRef.current = null;
        }
        setIsCrossoverActive(false);
        // Ramp next track up to full master volume when DJ finishes intro
        fadeAudioVolume(nextAudio, nextAudio.volume, isMuted ? 0 : volume, 1000);
      };

      djAudio.onerror = () => {
        cleanupAudioElement(djAudio);
        if (speechTokenRef.current === currentToken) {
          setIsHostSpeaking(false);
          hostAudioRef.current = null;
        }
        setIsCrossoverActive(false);
        fadeAudioVolume(nextAudio, nextAudio.volume, isMuted ? 0 : volume, 1000);
      };

      // Reset preloaded ref
      preloadedDjAudioRef.current = null;
      preloadedDjTranscriptRef.current = '';
      preloadedTrackPairRef.current = '';
      setIsDjPreloaded(false);

    } else {
      // --- DIRECT 3-SECOND CROSSOVER (Deck A <-> Deck B) ---
      const playPromise = nextAudio.play();
      if (playPromise) {
        playPromise.catch((err) => {
          console.warn('Next audio play blocked in direct crossover:', err);
          handleNextDeckPlayFallback();
        });
      }

      // Fade out current deck over crossover duration (3.0s) without destroying persistent deck
      fadeAudioVolume(currentAudio, currentAudio?.volume || volume, 0, crossoverSeconds * 1000, () => {
        cleanupAudioElement(currentAudio, true);
      });

      // Fade in next deck over crossover duration (3.0s)
      fadeAudioVolume(nextAudio, 0, isMuted ? 0 : volume, crossoverSeconds * 1000, () => {
        setIsCrossoverActive(false);
      });

      // If DJ was scheduled but not preloaded (e.g. rapid user skip), trigger speech with ducking
      if (shouldDjSpeak) {
        speakHostCommentary('outro_intro', currentTrack, nextTrack).then(() => {
          fadeAudioVolume(nextAudio, nextAudio.volume, isMuted ? 0 : volume, 800);
        });
      }

      // Preload next upcoming transition in background
      preloadNextDjCommentary(nextTrack, upcomingAfterNext);
    }
  };

  // Play Music Track in Radio Broadcast with Resilient Auto-Advance Recovery
  const playTrackInBroadcast = async (track: SongResult, queueIndex: number, attemptSecondaryFallback = false) => {
    if (skipRecoveryTimeoutRef.current) {
      clearTimeout(skipRecoveryTimeoutRef.current);
      skipRecoveryTimeoutRef.current = null;
    }

    if (!track) {
      console.warn('Track missing in queue index:', queueIndex);
      setIsSongPlaying(false);
      skipRecoveryTimeoutRef.current = setTimeout(() => {
        advanceToNextTrack(queueIndex + 1);
      }, 1000);
      return;
    }

    let playableUrl = "";
    if (attemptSecondaryFallback && track.id) {
       playableUrl = `/api/vault/audio/${track.id}`;
    } else {
       if (resolveAndRestoreAudio && track.id) {
           playableUrl = (await resolveAndRestoreAudio(track.id)) || "";
       } else {
           playableUrl = resolvePlayableAudioUrl(track);
       }
    }

    // If still no playable URL, check if server vault endpoint can be probed
    if (!playableUrl && track.id && !attemptSecondaryFallback) {
      playableUrl = `/api/vault/audio/${track.id}`;
    }

    if (!playableUrl) {
      console.warn('Could not resolve playable audio URL for track:', track.title, track.id);
      setStationNotice(`⚠️ Audio stream unavailable for "${track.title || 'Track'}". Advancing to next track...`);
      setIsSongPlaying(false);
      skipRecoveryTimeoutRef.current = setTimeout(() => {
        setStationNotice(null);
        advanceToNextTrack(queueIndex + 1);
      }, 1200);
      return;
    }

    setStationNotice(null);
    crossoverTriggeredRef.current = false;
    setIsCrossoverActive(false);

    // Get active deck audio element
    const currentDeckKey = activeDeckRef.current;
    let audio = currentDeckKey === 'A' ? deckAAudioRef.current : deckBAudioRef.current;
    if (!audio) {
      audio = new Audio();
      if (currentDeckKey === 'A') deckAAudioRef.current = audio;
      else deckBAudioRef.current = audio;
    }
    musicAudioRef.current = audio;

    // Record into rolling history window
    recordTrackPlayed(track, currentDeckKey, false);

    try {
      // Revoke any previous blob on this audio element if swapping
      if (audio.src && audio.src.startsWith('blob:') && audio.src !== playableUrl) {
        revokeBlobUrl(audio.src);
      }

      audio.src = playableUrl;
      audio.volume = isMuted ? 0 : volume;

      audio.onplay = () => {
        setIsSongPlaying(true);
        setAutoplayBlocked(false);
      };
      audio.onpause = () => setIsSongPlaying(false);
      
      audio.ontimeupdate = () => {
        setSongProgress(audio.currentTime);
        setAudioDuration(audio.duration || 0);

        // Preload next DJ commentary when 3 seconds in
        const nextIdx = (queueIndex + 1) % stationQueue.length;
        const nextSong = stationQueue[nextIdx];
        if (audio.currentTime >= 3 && !isPreloadingDjRef.current && !preloadedDjAudioRef.current && nextSong) {
          preloadNextDjCommentary(track, nextSong);
        }

        // 3-Second Crossover Trigger
        const remaining = (audio.duration || 0) - audio.currentTime;
        if (enableCrossover && audio.duration > 4 && remaining <= crossoverSeconds && !crossoverTriggeredRef.current) {
          crossoverTriggeredRef.current = true;
          triggerSeamlessCrossover(queueIndex);
        }
      };

      audio.onended = async () => {
        if (enableCrossover && !crossoverTriggeredRef.current) {
          crossoverTriggeredRef.current = true;
          triggerSeamlessCrossover(queueIndex);
        } else {
          advanceToNextTrack(queueIndex + 1);
        }
      };

      audio.onerror = (e) => {
        console.warn('Radio track audio playback error event:', e, playableUrl);
        // If playback failed, notify user and smoothly skip to next track so station never hangs
        setStationNotice(`⚠️ Audio stream error for "${track.title || 'Track'}". Advancing...`);
        setIsSongPlaying(false);
        skipRecoveryTimeoutRef.current = setTimeout(() => {
          setStationNotice(null);
          advanceToNextTrack(queueIndex + 1);
        }, 1200);
      };

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => {
          console.warn('Radio track play promise rejected (browser autoplay or decode):', err);
          if (err?.name === 'NotAllowedError') {
            setAutoplayBlocked(true);
          } else if (!attemptSecondaryFallback && track.id) {
            playTrackInBroadcast(track, queueIndex, true);
          } else {
            setStationNotice(`⚠️ Playback error for "${track.title}". Advancing...`);
            skipRecoveryTimeoutRef.current = setTimeout(() => {
              setStationNotice(null);
              advanceToNextTrack(queueIndex + 1);
            }, 1200);
          }
          setIsSongPlaying(false);
        });
      }

      // Preload next track immediately on inactive deck
      const nextIdx = (queueIndex + 1) % stationQueue.length;
      const nextSong = stationQueue[nextIdx];
      if (nextSong) {
        const nextDeckKey = currentDeckKey === 'A' ? 'B' : 'A';
        let nextAudio = nextDeckKey === 'A' ? deckAAudioRef.current : deckBAudioRef.current;
        if (!nextAudio) {
          nextAudio = new Audio();
          if (nextDeckKey === 'A') deckAAudioRef.current = nextAudio;
          else deckBAudioRef.current = nextAudio;
        }
        (async () => {
          let nextUrl = resolvePlayableAudioUrl(nextSong);
          if (!nextUrl && resolveAndRestoreAudio && nextSong?.id) { nextUrl = (await resolveAndRestoreAudio(nextSong.id)) || ""; }
          if (nextUrl) {
            nextAudio.src = nextUrl;
            nextAudio.preload = 'auto';
          }
        })();
        preloadNextDjCommentary(track, nextSong);
      }
    } catch (e) {
      console.warn('Failed to initialize audio element:', e);
      setIsSongPlaying(false);
      skipRecoveryTimeoutRef.current = setTimeout(() => {
        advanceToNextTrack(queueIndex + 1);
      }, 1200);
    }
  };

  const advanceToNextTrack = async (nextIndexRaw: number) => {
    if (!isOnAir) return;
    const q = stationQueue.length > 0 ? stationQueue : rebuildStationQueue();
    if (q.length === 0) return;

    // Check if end of playlist reached when repeat is disabled
    if (nextIndexRaw >= q.length && !isRepeatQueue) {
      setStationNotice('🏁 Reached end of rotation playlist (Repeat is off).');
      setIsSongPlaying(false);
      setIsOnAir(false);
      stopAllAudio();
      return;
    }

    const nextIndex = ((nextIndexRaw % q.length) + q.length) % q.length;
    setCurrentTrackIndex(nextIndex);
    crossoverTriggeredRef.current = false;
    const nextTrack = q[nextIndex];

    playTrackInBroadcast(nextTrack, nextIndex);
  };

  // Auto Mix: Sequences song list in order of selection and smooth harmonic BPM transitions, and launches on-air playback
  const handleAutoMix = (sourceTracks?: SongResult[]) => {
    const candidateList = sourceTracks && sourceTracks.length > 0
      ? sourceTracks
      : stationQueue.length > 0
        ? stationQueue
        : uniqueAllSongs.slice(0, 30);

    if (candidateList.length === 0) {
      alert('Please add generated tracks to your library or queue first to use Auto Mix.');
      return;
    }

    // Sort smoothly with harmonic BPM curve / energy arc
    const autoMixed = sortTracksForSmoothTransitions(candidateList, 'energy_arc');
    setStationQueue(autoMixed);
    try {
      localStorage.setItem('rlm_radio_rotation_ids', JSON.stringify(autoMixed.map(s => s.id)));
    } catch {}

    setCurrentTrackIndex(0);
    setTempoSyncNotice(`⚡ Auto Mix Active: Reordered ${autoMixed.length} tracks by selection & harmonic BPM!`);
    setTimeout(() => setTempoSyncNotice(null), 4000);

    // Launch broadcast on air immediately
    stopAllAudio();
    setIsOnAir(true);
    setActiveTab('console');
    setCurrentTrackIndex(0);
    activeDeckRef.current = 'A';
    setActiveDeck('A');
    crossoverTriggeredRef.current = false;

    if (!deckAAudioRef.current) deckAAudioRef.current = new Audio();
    if (!deckBAudioRef.current) deckBAudioRef.current = new Audio();
    musicAudioRef.current = deckAAudioRef.current;

    const firstTrack = autoMixed[0];
    const secondTrack = autoMixed[1];

    speakHostCommentary('station_id', firstTrack, secondTrack).catch(() => {});
    playTrackInBroadcast(firstTrack, 0);
  };

  // Launch Radio Station Broadcast
  const handleLaunchRadioStation = async () => {
    stopAllAudio();
    const queue = rebuildStationQueue();
    if (queue.length === 0) {
      alert('Please add generated tracks to your library or folders first to launch the AI radio station.');
      return;
    }

    setIsOnAir(true);
    setActiveTab('console');
    setCurrentTrackIndex(0);
    activeDeckRef.current = 'A';
    setActiveDeck('A');

    // Pre-initialize both audio decks during user tap to unlock mobile browser autoplay
    if (!deckAAudioRef.current) deckAAudioRef.current = new Audio();
    if (!deckBAudioRef.current) deckBAudioRef.current = new Audio();
    musicAudioRef.current = deckAAudioRef.current;

    const firstTrack = queue[0];
    const secondTrack = queue[1];

    // Initial Station ID & DJ Intro
    await speakHostCommentary('station_id', firstTrack, secondTrack);
    playTrackInBroadcast(firstTrack, 0);
  };

  // Trigger DJ Soundboard Drop with Automatic Audio Ducking
  const handleTriggerDJDrop = async (type: 'shoutout' | 'trivia' | 'station_id') => {
    if (!isOnAir) return;
    const currentTrack = stationQueue[currentTrackIndex];
    const nextTrack = stationQueue[(currentTrackIndex + 1) % stationQueue.length];

    // Temporarily duck music volume while host speaks
    if (musicAudioRef.current) {
      musicAudioRef.current.volume = volume * 0.20;
    }

    await speakHostCommentary(type, currentTrack, nextTrack);

    // Restore music volume smoothly
    if (musicAudioRef.current) {
      musicAudioRef.current.volume = isMuted ? 0 : volume;
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[200] bg-slate-950/85 backdrop-blur-xl flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopAllAudio();
          onClose();
        }
      }}
    >
      {/* High-visibility pinned Exit button that is ALWAYS accessible on any screen size */}
      <button
        type="button"
        onClick={() => {
          stopAllAudio();
          onClose();
        }}
        className="fixed top-3 right-3 sm:top-5 sm:right-5 z-[350] bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-black text-xs sm:text-sm px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full shadow-2xl shadow-rose-950/80 flex items-center gap-2 cursor-pointer border-2 border-rose-300 transition-all ring-4 ring-rose-950/50 hover:shadow-rose-600/50"
        title="Exit Radio Studio (Esc)"
      >
        <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
        <span>Exit Studio</span>
        <span className="hidden sm:inline-block text-[10px] bg-rose-800/90 px-1.5 py-0.5 rounded font-mono">ESC</span>
      </button>

      <div className="bg-slate-900 border border-purple-500/30 rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-white relative">
        
        {/* Top Header & On-Air Indicator - STICKY so it NEVER scrolls off screen */}
        <div className="sticky top-0 z-40 px-5 py-4 border-b border-purple-500/20 bg-slate-900/98 backdrop-blur-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3 pr-10">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
              <RadioTower className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white">{stationName}</h2>
                {isOnAir ? (
                  <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/50 text-rose-400 font-extrabold text-[10px] uppercase tracking-wider animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span>ON AIR</span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider border border-slate-700">
                    Standby
                  </span>
                )}
              </div>
              <p className="text-[11px] text-purple-300/70 font-medium">Synced Library • AI Intelligent DJ Show Host</p>
            </div>
          </div>

          {/* Action Tabs Navigation & In-Header Exit Button */}
          <div className="flex items-center gap-2 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0 scrollbar-hide">
            <div className="flex bg-slate-800/80 p-1 rounded-2xl border border-slate-700/60 shrink-0">
              <button
                onClick={() => setActiveTab('folders')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'folders' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Folders & Sync</span>
              </button>
              <button
                onClick={() => setActiveTab('broadcast')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'broadcast' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Station Setup</span>
              </button>
              <button
                onClick={() => setActiveTab('cuelist')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'cuelist' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
                title="Radio Player Cue List with checkboxes for rotation management"
              >
                <ListMusic className="w-3.5 h-3.5 text-amber-300" />
                <span>Rotation Cue List</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                  activeTab === 'cuelist' ? 'bg-amber-900/80 text-amber-200 border border-amber-500/50' : 'bg-slate-700 text-slate-300'
                }`}>
                  {stationQueue.length}
                </span>
              </button>
              <button
                onClick={() => setActiveTab('console')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'console' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>On-Air Studio</span>
              </button>
              <button
                onClick={() => setActiveTab('azuracast')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'azuracast' ? 'bg-indigo-600 text-white shadow-sm' : 'text-indigo-300/70 hover:text-white'
                }`}
              >
                <RadioTower className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                <span>AzuraCast &amp; Virtual DJ</span>
              </button>
              <button
                onClick={() => setActiveTab('schedule')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'schedule' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
                title="Program 24-hour broadcast schedule with drag-and-drop tracks and genre playlists"
              >
                <Calendar className="w-3.5 h-3.5 text-purple-300" />
                <span>Broadcast Schedule</span>
              </button>

              <button
                type="button"
                onClick={() => setIsVideoVisualizerOpen(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer bg-purple-900/60 hover:bg-purple-800 text-purple-200 border border-purple-500/40"
                title="Open Pop-out BPM-Synchronized Video Visualizer"
              >
                <Film className="w-3.5 h-3.5 text-purple-400" />
                <span>Video Visualizer</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-bold border border-rose-500/40 transition-colors cursor-pointer shrink-0"
              title="Close Radio Studio"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Sync Status Banner */}
        {dbSyncMessage && (
          <div className="bg-purple-900/60 border-b border-purple-500/30 px-4 py-2 text-xs font-bold text-purple-200 flex items-center justify-between animate-in fade-in">
            <span>{dbSyncMessage}</span>
            <button onClick={() => setDbSyncMessage(null)} className="text-purple-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: Folders & Database Sync */}
        {activeTab === 'folders' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60">
              <div className="space-y-0.5">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-purple-400" />
                  <span>Music Library & Folder Sync</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Organize generated music into custom folders and load them into the database or local storage.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenBulkCatalogGenerator && (
                  <button
                    onClick={onOpenBulkCatalogGenerator}
                    className="px-3.5 py-2 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-600 hover:via-orange-600 hover:to-rose-600 text-white text-xs font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-orange-500/20 active:scale-[0.98]"
                  >
                    <Radio className="w-4 h-4 animate-pulse" />
                    <span>⚡ Generate 10-Track Catalog</span>
                  </button>
                )}
                <button
                  onClick={() => setIsCreatingFolder(true)}
                  className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>New Folder</span>
                </button>
                <button
                  onClick={handleSyncToDatabase}
                  disabled={isSyncingDb}
                  className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border border-slate-600"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-purple-400 ${isSyncingDb ? 'animate-spin' : ''}`} />
                  <span>{isSyncingDb ? 'Syncing...' : 'Sync to Database'}</span>
                </button>
              </div>
            </div>

            {/* Create Folder Form */}
            {isCreatingFolder && (
              <div className="bg-slate-800/90 border border-purple-500/40 p-4 rounded-2xl space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-purple-300">Create Music Folder</h4>
                  <button onClick={() => setIsCreatingFolder(false)} className="text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Folder Name (e.g. 80s Synth Hooks)"
                    value={newFolderName}
                    onChange={e => setNewFolderName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                  <input
                    type="text"
                    placeholder="Folder Description (optional)"
                    value={newFolderDesc}
                    onChange={e => setNewFolderDesc(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Folder Theme:</span>
                    {(['purple', 'indigo', 'rose', 'emerald', 'amber', 'cyan', 'slate'] as MusicFolder['color'][]).map(color => (
                      <button
                        key={color}
                        onClick={() => setNewFolderColor(color)}
                        className={`w-5 h-5 rounded-full transition-transform ${FOLDER_COLORS[color].badge} ${
                          newFolderColor === color ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    onClick={handleCreateFolder}
                    className="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl transition-all"
                  >
                    Save Folder
                  </button>
                </div>
              </div>
            )}

            {/* Smart BPM Range Playlists Generator Banner */}
            <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 border border-purple-500/30 p-4 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-purple-900/80 text-purple-300">
                      <Gauge className="w-4 h-4 text-amber-400" />
                    </span>
                    <h4 className="text-xs font-black uppercase tracking-wider text-purple-200">
                      Smart BPM Range Playlist Generator
                    </h4>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30">
                      Tempo Sync Engine
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 max-w-xl">
                    Automatically analyze tempo metadata across your catalog ({tempoSyncedSongs.length} tracks) and create curated smart folders grouped by exact BPM tempo bands for smooth broadcast transitions.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAutoCreateBpmFolders}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-amber-600 hover:from-purple-500 hover:to-amber-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-purple-900/30 flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
                >
                  <Wand2 className="w-3.5 h-3.5 text-amber-300" />
                  <span>Auto-Generate 6 BPM Range Folders</span>
                </button>
              </div>

              {/* Quick BPM Range Pills Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 pt-1 border-t border-purple-900/40 text-[11px]">
                {bpmRangeGroups.map(group => (
                  <div 
                    key={group.range.id}
                    className="bg-slate-950/60 p-2 rounded-xl border border-slate-800 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-200">{group.range.icon} {group.range.name}</span>
                      <span className="text-[10px] font-mono text-purple-400 font-bold">{group.tracks.length}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-1">
                      {group.range.minBpm}–{group.range.maxBpm} BPM
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Folder List Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {folders.map(folder => {
                const colorStyle = FOLDER_COLORS[folder.color];
                const folderSongs = tempoSyncedSongs.filter(s => folder.songIds.includes(s.id));
                const bpmSongs = folderSongs.filter(s => typeof s.bpm === 'number' && s.bpm > 0);
                const avgBpm = bpmSongs.length > 0 ? Math.round(bpmSongs.reduce((acc, s) => acc + (s.bpm || 0), 0) / bpmSongs.length) : null;

                return (
                  <div
                    key={folder.id}
                    className={`bg-slate-800/60 rounded-2xl border p-4 space-y-3 transition-all ${
                      selectedFolderId === folder.id ? 'border-purple-500/80 bg-slate-800' : 'border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-xl ${colorStyle.bg} ${colorStyle.text} flex items-center justify-center font-bold`}>
                          <Folder className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-white">{folder.name}</h4>
                          <p className="text-[11px] text-slate-400 line-clamp-1">{folder.description || 'Custom track folder'}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {avgBpm ? (
                          <span className="px-2 py-0.5 rounded-full bg-slate-950 text-amber-300 text-[10px] font-mono border border-slate-800 flex items-center gap-1">
                            <Flame className="w-2.5 h-2.5 text-rose-400" />
                            <span>{avgBpm} BPM</span>
                          </span>
                        ) : null}
                        <span className="px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 text-[10px] font-mono border border-slate-700">
                          {folder.songIds.length} tracks
                        </span>
                        <button
                          onClick={() => handleDeleteFolder(folder.id)}
                          className="p-1 text-slate-400 hover:text-rose-400 transition-colors"
                          title="Delete Folder"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Songs in Folder Accordion / Preview */}
                    <div className="bg-slate-900/80 rounded-xl p-2.5 border border-slate-700/50 space-y-1.5 max-h-40 overflow-y-auto">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1">
                        Folder Songs
                      </div>
                      {folderSongs.length === 0 ? (
                        <p className="text-[11px] text-slate-500 italic p-1">No songs assigned to this folder yet.</p>
                      ) : (
                        folderSongs.map(song => (
                          <div key={song.id} className="flex items-center justify-between gap-2 bg-slate-800/50 px-2 py-1.5 rounded-lg text-xs">
                            <div className="flex items-center gap-2 truncate">
                              <TrackCoverThumbnail song={song} className="w-5 h-5 rounded" iconSize="w-3 h-3" />
                              <span className="truncate text-slate-200 font-medium">{song.title || 'Untitled Track'}</span>
                            </div>
                            <button
                              onClick={() => toggleSongInFolder(folder.id, song.id)}
                              className="text-slate-400 hover:text-rose-400 text-[10px]"
                              title="Remove from folder"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* All Library Tracks & Assignment Manager */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <ListMusic className="w-4 h-4 text-purple-400" />
                <span>All Generated Tracks ({allSongs.length})</span>
              </h4>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {allSongs.map(song => (
                  <div key={song.id} className="flex items-center justify-between gap-3 bg-slate-900/70 p-2.5 rounded-xl border border-slate-800 text-xs">
                    <div className="flex items-center gap-3 truncate">
                      <TrackCoverThumbnail song={song} className="w-8 h-8 rounded-lg" iconSize="w-4 h-4" />
                      <div className="truncate">
                        <div className="font-bold text-white truncate">{song.title || 'Untitled Audio Track'}</div>
                        <div className="text-[10px] text-slate-400 truncate">{song.metadata || 'AI Synthesized Track'}</div>
                      </div>
                    </div>

                    {/* Folder Badges / Dropdown */}
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {folders.map(folder => {
                        const inFolder = folder.songIds.includes(song.id);
                        return (
                          <button
                            key={folder.id}
                            onClick={() => toggleSongInFolder(folder.id, song.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                              inFolder 
                                ? 'bg-purple-600 text-white border-purple-400' 
                                : 'bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-700'
                            }`}
                          >
                            <span>{folder.name.split(' ')[0]}</span>
                            {inFolder && <Check className="w-2.5 h-2.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Station Setup & AI Host Config */}
        {activeTab === 'broadcast' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            
            {/* Station Identity & Folder Selection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
                <label className="text-xs font-black uppercase tracking-wider text-purple-300 block">
                  Station Name
                </label>
                <input
                  type="text"
                  value={stationName}
                  onChange={e => setStationName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold focus:outline-none focus:border-purple-500"
                />

                <div className="pt-2">
                  <label className="text-xs font-black uppercase tracking-wider text-purple-300 block mb-2">
                    Broadcast Music Folders
                  </label>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {folders.map(folder => {
                      const isSelected = selectedSourceFolderIds.includes(folder.id);
                      return (
                        <button
                          key={folder.id}
                          onClick={() => toggleSourceFolder(folder.id)}
                          className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                            isSelected 
                              ? 'bg-purple-900/50 text-purple-200 border-purple-500' 
                              : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Folder className="w-4 h-4 text-purple-400" />
                            <span>{folder.name}</span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-400">{folder.songIds.length} tracks</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* AI Show Host Model Picker */}
              <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                      <span>AI Show Host Voice Model</span>
                      <span className="text-[10px] bg-emerald-950/80 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/40 font-bold normal-case">
                        🇺🇸 Native English Speaking
                      </span>
                    </label>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Clear North American radio broadcast pronunciation with zero French or foreign accent.
                    </p>
                  </div>
                  
                  {/* Synthesis Engine Selector */}
                  <div className="flex bg-slate-900/90 p-0.5 rounded-xl border border-purple-500/30 shrink-0">
                    <button
                      onClick={() => setVoiceEngine('gemini_neural')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        voiceEngine === 'gemini_neural' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Studio-quality broadcast English voice with distinct character tones"
                    >
                      🌐 Gemini Neural Studio (Default)
                    </button>
                    <button
                      onClick={() => setVoiceEngine('browser_speech')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        voiceEngine === 'browser_speech' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title="Client-side American English speech engine"
                    >
                      ⚡ Local English Fallback
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {PRESET_ELEVENLABS_VOICES.map(voice => {
                    const isSelected = selectedVoiceModel.voice_id === voice.voice_id;
                    const isAuditioning = auditioningVoiceId === voice.voice_id;
                    return (
                      <div
                        key={voice.voice_id}
                        onClick={() => {
                          setSelectedVoiceModel(voice);
                          const matching = HOST_PERSONAS.find(p => p.suggestedVoiceId === voice.voice_id);
                          if (matching) setSelectedPersona(matching);
                        }}
                        className={`w-full flex items-center justify-between p-3 rounded-xl text-xs text-left transition-all cursor-pointer border ${
                          isSelected 
                            ? 'bg-purple-900/50 text-white border-purple-400 shadow-md ring-1 ring-purple-400/40' 
                            : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:bg-slate-800/80 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 pr-2">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-extrabold shrink-0 ${isSelected ? 'bg-purple-600 text-white' : 'bg-purple-950/80 text-purple-300 border border-purple-700/50'}`}>
                            <Mic className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold flex items-center gap-1.5 flex-wrap">
                              <span className="text-white">{voice.name}</span>
                              <span className="text-[9px] bg-slate-800 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/30">
                                🇺🇸 {voice.labels?.gender || 'Voice'}
                              </span>
                              {voiceEngine === 'gemini_neural' && (
                                <span className="text-[9px] bg-purple-950/90 text-purple-300 px-1.5 py-0.5 rounded border border-purple-500/30 font-mono">
                                  {voice.neuralGeminiVoice}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {voice.description}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Test Voice Audition Button */}
                          <button
                            type="button"
                            onClick={(e) => handleAuditionVoice(voice, e)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                              isAuditioning 
                                ? 'bg-amber-500 text-slate-950 animate-pulse font-black' 
                                : 'bg-slate-800 hover:bg-slate-700 text-purple-200 border border-purple-500/30'
                            }`}
                            title="Audition English Voice"
                          >
                            {isAuditioning ? (
                              <>
                                <Pause className="w-3 h-3 fill-current" />
                                <span>Playing</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3 fill-current" />
                                <span>Test Voice</span>
                              </>
                            )}
                          </button>

                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center">
                              <Check className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Host Persona Selection */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black uppercase tracking-wider text-purple-300 block">
                  Radio Host Personality & Vibe
                </label>
                <span className="text-[10px] text-slate-400 font-mono">
                  Cadence: <span className="text-purple-300 uppercase font-bold">{selectedPersona.energyLevel}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {HOST_PERSONAS.map(persona => {
                  const isSelected = selectedPersona.id === persona.id;
                  return (
                    <button
                      key={persona.id}
                      onClick={() => {
                        setSelectedPersona(persona);
                        const suggested = PRESET_ELEVENLABS_VOICES.find(v => v.voice_id === persona.suggestedVoiceId);
                        if (suggested) setSelectedVoiceModel(suggested);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                        isSelected 
                          ? 'bg-purple-900/60 border-purple-500 text-white shadow-lg shadow-purple-900/20' 
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold">{persona.name}</div>
                        <span className="text-[9px] px-1.5 py-0.2 rounded font-mono uppercase bg-slate-800/80 text-purple-300 border border-slate-700">
                          {persona.energyLevel}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 leading-snug line-clamp-2">{persona.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Host Interjection Frequency */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-white block">Host Interjection Frequency</span>
                <span className="text-[11px] text-slate-400">How often the AI host speaks between tracks (Outro + Intro transition)</span>
              </div>

              <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-700">
                <button
                  onClick={() => setHostInterjectionFreq('every_song')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    hostInterjectionFreq === 'every_song' ? 'bg-purple-600 text-white' : 'text-slate-400'
                  }`}
                >
                  Every Song
                </button>
                <button
                  onClick={() => setHostInterjectionFreq('every_2')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    hostInterjectionFreq === 'every_2' ? 'bg-purple-600 text-white' : 'text-slate-400'
                  }`}
                >
                  Every 2 Songs
                </button>
                <button
                  onClick={() => setHostInterjectionFreq('station_id')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    hostInterjectionFreq === 'station_id' ? 'bg-purple-600 text-white' : 'text-slate-400'
                  }`}
                >
                  Station IDs Only
                </button>
              </div>
            </div>

            {/* Seamless Crossover & Song Blending Settings */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">Seamless Song Crossover (Crossfade)</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-bold">
                      Dual-Deck Engine
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Eliminate dead air between tracks with instant crossfading. The DJ pre-buffers commentary to outro the last song and intro the next with zero delay.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEnableCrossover(!enableCrossover)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      enableCrossover
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : 'bg-slate-900 text-slate-400 border-slate-700'
                    }`}
                  >
                    {enableCrossover ? '✓ Crossover Enabled' : 'Crossover Disabled'}
                  </button>
                </div>
              </div>

              {enableCrossover && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                  <span className="text-xs text-slate-300 font-medium">Crossover Duration</span>
                  <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-700 gap-1">
                    {[2, 3, 4, 5].map(secs => (
                      <button
                        key={secs}
                        onClick={() => setCrossoverSeconds(secs)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          crossoverSeconds === secs
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {secs}s
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Rotation Cue Summary Card in Setup */}
            <div className="bg-slate-800/40 p-5 rounded-2xl border border-slate-700/60 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <ListMusic className="w-4 h-4 text-amber-400" />
                    <span>Station Rotation Cue List ({stationQueue.length} Tracks Selected)</span>
                  </h4>
                  <p className="text-xs text-slate-400">
                    Review or modify the checked tracks scheduled to play in your automated radio rotation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('cuelist')}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0 shadow-sm"
                >
                  <CheckSquare className="w-4 h-4" />
                  <span>Open Rotation Cue Checklist ({stationQueue.length})</span>
                </button>
              </div>

              {/* Quick Preview Chips of Active Tracks */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {stationQueue.slice(0, 8).map((song, i) => (
                  <span key={song.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/80 text-[11px] text-slate-200">
                    <span className="font-mono text-[9px] text-amber-400">#{i + 1}</span>
                    <span className="truncate max-w-[120px]">{song.title || 'Untitled Track'}</span>
                  </span>
                ))}
                {stationQueue.length > 8 && (
                  <span className="inline-flex items-center px-2 py-1 rounded-lg bg-slate-900/40 text-[11px] text-slate-400">
                    +{stationQueue.length - 8} more
                  </span>
                )}
              </div>
            </div>

            {/* Launch Station Big Action Button */}
            <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
              <button
                onClick={handleLaunchRadioStation}
                className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-rose-600 hover:from-purple-500 hover:to-rose-500 text-white text-sm font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-purple-600/30 transition-all cursor-pointer transform hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2.5"
              >
                <Radio className="w-5 h-5 animate-pulse" />
                <span>ON AIR • Launch AI Radio Station</span>
              </button>
              <button
                onClick={() => setActiveTab('schedule')}
                className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-sm font-bold rounded-2xl border border-slate-700 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                <Calendar className="w-4 h-4 text-purple-400" />
                <span>Program Broadcast Schedule</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB: Radio Rotation Cue List Engine */}
        {activeTab === 'cuelist' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            
            {/* Header / Cue List Dashboard Banner */}
            <div className="bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 rounded-3xl p-5 sm:p-6 border border-amber-500/40 shadow-xl space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase tracking-wider border border-amber-500/40 flex items-center gap-1.5">
                      <ListMusic className="w-3.5 h-3.5" />
                      <span>Rotation Cue Engine</span>
                    </span>
                    {isOnAir && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-black uppercase tracking-wider border border-rose-500/40 flex items-center gap-1.5 animate-pulse">
                        <Radio className="w-3 h-3 text-rose-400" />
                        <span>Broadcasting Live</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                    <span>Broadcast Rotation Cue List</span>
                  </h3>
                  <p className="text-xs text-slate-300 max-w-2xl">
                    Select or uncheck songs below to dynamically add or subtract tracks to/from the active radio broadcast rotation.
                    Checked tracks are scheduled in automated rotation for on-air broadcast.
                  </p>
                </div>

                {/* Primary Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Auto Mix Button */}
                  <button
                    type="button"
                    onClick={() => handleAutoMix(stationQueue.length > 0 ? stationQueue : filteredCueSongs)}
                    className="px-3.5 py-2 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-orange-500/20 cursor-pointer active:scale-95"
                    title="Automatically sort song list by selection & BPM for seamless harmonic mix, then broadcast"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>⚡ Auto Mix</span>
                  </button>

                  {/* Repeat Playlist Checkbox */}
                  <label className="flex items-center gap-2 px-3 py-2 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl text-xs font-bold text-slate-300 hover:text-white cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isRepeatQueue}
                      onChange={(e) => setIsRepeatQueue(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 bg-slate-900 border-slate-700 cursor-pointer"
                    />
                    <Repeat className={`w-3.5 h-3.5 ${isRepeatQueue ? 'text-amber-400' : 'text-slate-500'}`} />
                    <span className={isRepeatQueue ? 'text-amber-300 font-extrabold' : 'text-slate-400'}>Repeat Playlist</span>
                  </label>

                  <button
                    type="button"
                    onClick={shuffleStationQueue}
                    disabled={stationQueue.length <= 1}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 disabled:opacity-40 cursor-pointer"
                    title="Randomize the playback order of songs in rotation"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-purple-400" />
                    <span>Shuffle Cue</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSaveRotationFolderName(`Rotation Mix ${new Date().toLocaleDateString()}`);
                      setIsSaveRotationModalOpen(true);
                    }}
                    disabled={stationQueue.length === 0}
                    className="px-3 py-2 bg-slate-800 hover:bg-amber-900/60 text-amber-300 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-amber-500/30 disabled:opacity-40 cursor-pointer"
                    title="Save current checked rotation as a reusable Music Folder"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
                    <span>Save as Folder</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isOnAir) {
                        handleLaunchRadioStation();
                      } else {
                        setActiveTab('console');
                      }
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-amber-600 via-rose-600 to-purple-600 hover:from-amber-500 hover:to-purple-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow-lg shadow-amber-600/20 flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>{isOnAir ? 'View On-Air Console' : 'Launch On Air'}</span>
                  </button>
                </div>
              </div>

              {/* Cue Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">In Rotation</span>
                  <div className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                    <span>{stationQueue.length}</span>
                    <span className="text-slate-500 text-xs font-normal">/ {uniqueAllSongs.length} tracks</span>
                    <span className="text-[10px] text-amber-400/80 font-mono">
                      ({uniqueAllSongs.length > 0 ? Math.round((stationQueue.length / uniqueAllSongs.length) * 100) : 0}%)
                    </span>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Est. Run Time</span>
                  <div className="text-sm font-black text-white flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                    <span>{formattedRotationAirtime}</span>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Average Tempo</span>
                  <div className="text-sm font-black text-emerald-300 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-rose-400" />
                    <span>{avgRotationBpm ? `${avgRotationBpm} BPM` : 'Adaptive'}</span>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex flex-col justify-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Station Deck</span>
                  <div className="text-sm font-black text-slate-200 flex items-center gap-1.5 truncate">
                    <Disc className="w-3.5 h-3.5 text-indigo-400 animate-spin" style={{ animationDuration: '6s' }} />
                    <span className="truncate">{stationName}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tempo Sync Notice Toast */}
            {tempoSyncNotice && (
              <div className="bg-gradient-to-r from-amber-600/90 to-purple-600/90 text-white px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-amber-200" />
                  <span>{tempoSyncNotice}</span>
                </div>
                <button 
                  type="button" 
                  onClick={() => setTempoSyncNotice(null)} 
                  className="text-white/80 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Filter, Search & Bulk Operations Toolbar */}
            <div className="bg-slate-900/90 p-4 rounded-2xl border border-slate-800 shadow-md space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                
                {/* Search Bar */}
                <div className="relative flex-1 min-w-[200px] max-w-md">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={cueSearchQuery}
                    onChange={e => setCueSearchQuery(e.target.value)}
                    placeholder="Search by title, genre, key, BPM tempo, artist..."
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition"
                  />
                  {cueSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setCueSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Controls: Group by BPM, Sort & Transition Optimizer */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  
                  {/* Group By BPM Ranges Toggle */}
                  <button
                    type="button"
                    onClick={() => setIsGroupedByBpmRange(prev => !prev)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                      isGroupedByBpmRange
                        ? 'bg-purple-600 text-white border-purple-400 shadow-sm'
                        : 'bg-slate-950 text-slate-300 hover:text-white border-slate-700/80'
                    }`}
                    title="Group playlist tracks into BPM Tempo Bands"
                  >
                    <Layers2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Group by BPM</span>
                  </button>

                  {/* Smooth BPM Transition Optimizer Dropdown */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsTransitionMenuOpen(prev => !prev)}
                      disabled={stationQueue.length <= 1}
                      className="px-3 py-2 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-sm disabled:opacity-40 cursor-pointer"
                      title="Auto-sort rotation queue for seamless harmonic/tempo transitions"
                    >
                      <TrendingUp className="w-3.5 h-3.5 text-amber-200" />
                      <span>⚡ Smooth Transitions</span>
                    </button>

                    {isTransitionMenuOpen && (
                      <div className="absolute right-0 top-full mt-1.5 w-72 bg-slate-900/95 border border-amber-500/40 rounded-2xl p-2 shadow-2xl z-50 space-y-1 backdrop-blur-md animate-in fade-in">
                        <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300 border-b border-slate-800">
                          Smooth Transition Sorting Strategies
                        </div>
                        
                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('minimal_delta')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Seamless Minimal Delta (Harmonic Flow)</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Mathematically minimizes BPM gap between consecutive songs</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('energy_arc')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <Activity className="w-3.5 h-3.5 text-emerald-400" />
                            <span>DJ Energy Arc</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Warm-up (low BPM) ➔ Peak Energy ➔ Cooldown</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('ascending')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Ascending Tempo Build</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Ramps smoothly from lowest to highest BPM</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('descending')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <ArrowDown className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Chilldown Flow</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Transitions from fast club tracks down to ambient</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('grouped_ranges')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <Layers2 className="w-3.5 h-3.5 text-purple-400" />
                            <span>Grouped BPM Ranges</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Plays all tracks in each BPM cluster together</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Sort By Dropdown */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-400 font-bold hidden sm:inline">Sort:</span>
                    <select
                      value={cueSortBy}
                      onChange={e => setCueSortBy(e.target.value as any)}
                      className="bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 font-medium focus:outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="order">Cue Rotation Order</option>
                      <option value="bpm_minimal_delta">🎯 Seamless Harmonic Flow (Min BPM Gap)</option>
                      <option value="bpm_smooth_arc">⚡ Smooth DJ Energy Arc</option>
                      <option value="bpm_ranges">🎛️ Grouped BPM Ranges</option>
                      <option value="bpm_asc">BPM (Slow to Fast - Build)</option>
                      <option value="bpm_desc">BPM (Fast to Slow - Chill)</option>
                      <option value="title">Title (A-Z)</option>
                      <option value="key">Musical Key</option>
                      <option value="newest">Newest Generated</option>
                    </select>
                  </div>

                  {/* Bulk Select / Deselect Buttons */}
                  <div className="flex items-center gap-1.5 border-l border-slate-700 pl-2">
                    <button
                      type="button"
                      onClick={selectAllFiltered}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 rounded-lg text-xs font-bold transition flex items-center gap-1 border border-slate-700 cursor-pointer"
                      title="Check and add all filtered tracks to rotation"
                    >
                      <CheckCheck className="w-3.5 h-3.5 text-amber-400" />
                      <span>Select All ({filteredCueSongs.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={deselectAllFiltered}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-300 rounded-lg text-xs font-bold transition flex items-center gap-1 border border-slate-700 cursor-pointer"
                      title="Uncheck and remove filtered tracks from rotation"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Deselect All</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Filter Tabs & Folder Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCueFilterTab('all');
                    setCueBpmRangeFilter('all');
                  }}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                    cueFilterTab === 'all' && cueBpmRangeFilter === 'all'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  All Catalog ({uniqueAllSongs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCueFilterTab('in_rotation')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    cueFilterTab === 'in_rotation'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-slate-950 text-amber-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                  <span>In Rotation ({stationQueue.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCueFilterTab('excluded')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                    cueFilterTab === 'excluded'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  Excluded ({Math.max(0, uniqueAllSongs.length - stationQueue.length)})
                </button>

                {/* Folder Shortcuts */}
                {folders.map(folder => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setCueFilterTab(folder.id)}
                    className={`px-3 py-1.5 rounded-xl font-medium transition-all shrink-0 flex items-center gap-1 cursor-pointer ${
                      cueFilterTab === folder.id
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'bg-slate-950 text-slate-300 hover:text-white border border-slate-800'
                    }`}
                  >
                    <Folder className="w-3 h-3 text-purple-400" />
                    <span>{folder.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">({folder.songIds.length})</span>
                  </button>
                ))}
              </div>

              {/* BPM Range Filter Pills Bar */}
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-800/80 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 flex items-center gap-1">
                  <Gauge className="w-3 h-3 text-amber-400" />
                  <span>BPM Energy:</span>
                </span>

                <button
                  type="button"
                  onClick={() => setCueBpmRangeFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all shrink-0 cursor-pointer ${
                    cueBpmRangeFilter === 'all'
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  All Tempos
                </button>

                {BPM_RANGES.map(range => {
                  const rangeCount = tempoSyncedSongs.filter(s => {
                    const bpm = s.bpm || 120;
                    return bpm >= range.minBpm && bpm <= range.maxBpm;
                  }).length;

                  return (
                    <button
                      key={range.id}
                      type="button"
                      onClick={() => setCueBpmRangeFilter(range.id === cueBpmRangeFilter ? 'all' : range.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        cueBpmRangeFilter === range.id
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'bg-slate-950 text-slate-300 hover:text-white border border-slate-800'
                      }`}
                    >
                      <span>{range.icon}</span>
                      <span>{range.name}</span>
                      <span className="text-[10px] font-mono opacity-70">({range.minBpm}–{range.maxBpm})</span>
                      <span className="px-1 py-0.2 rounded-full bg-slate-900 text-[9px] font-mono text-amber-300 font-bold">
                        {rangeCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* BPM Transition Intelligence & Range Quick-Action Bar */}
            <div className="bg-gradient-to-r from-slate-900 via-purple-950/40 to-slate-900 p-4 rounded-2xl border border-purple-500/30 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Smooth Transition Quality:</span>
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black border ${
                    rotationTransitionScore.overallScore >= 80 
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50' 
                      : rotationTransitionScore.overallScore >= 60 
                      ? 'bg-amber-950 text-amber-300 border-amber-500/50' 
                      : 'bg-rose-950 text-rose-300 border-rose-500/50'
                  }`}>
                    {rotationTransitionScore.qualityGrade} ({rotationTransitionScore.overallScore}%)
                  </span>
                  <span className="text-[11px] font-mono text-slate-300">
                    Avg Δ {rotationTransitionScore.averageBpmDelta} BPM
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {rotationTransitionScore.summaryLabel} • <span className="text-emerald-400 font-bold">{rotationTransitionScore.seamlessCount} seamless</span>, <span className="text-amber-400 font-bold">{rotationTransitionScore.moderateCount} moderate</span>, <span className="text-rose-400 font-bold">{rotationTransitionScore.abruptCount} abrupt</span>
                </p>
              </div>

              {/* Quick Batch Actions for Filtered BPM Selection */}
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                {cueBpmRangeFilter !== 'all' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApplyFilteredBpmToRotation('replace', 'energy_arc')}
                      className="px-3 py-1.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                      title="Replace current on-air rotation with this BPM range in smooth DJ Energy Arc order"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>Set as Smooth Rotation ({filteredCueSongs.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyFilteredBpmToRotation('append', 'minimal_delta')}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 hover:text-cyan-200 rounded-xl text-xs font-bold transition flex items-center gap-1 border border-slate-700 cursor-pointer"
                      title="Append this BPM range to rotation with minimal BPM gap sorting"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Append Range</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleOptimizeRotation('minimal_delta')}
                  disabled={stationQueue.length <= 1}
                  className="px-3 py-1.5 bg-purple-900/60 hover:bg-purple-800/80 text-purple-200 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-purple-500/40 disabled:opacity-30 cursor-pointer"
                  title="Auto-smooth the active broadcast queue by minimizing tempo transitions"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Auto-Smooth Active Queue</span>
                </button>
              </div>
            </div>

            {/* Song Cue List: Grouped by BPM Ranges or Flat Table */}
            {isGroupedByBpmRange ? (
              <div className="space-y-4">
                {bpmRangeGroups.map(group => {
                  // Filter group songs by current search query
                  const groupFilteredSongs = group.tracks.filter(song => {
                    if (cueFilterTab === 'in_rotation' && !rotationSongIdSet.has(song.id)) return false;
                    if (cueFilterTab === 'excluded' && rotationSongIdSet.has(song.id)) return false;
                    if (cueFilterTab !== 'all' && cueFilterTab !== 'in_rotation' && cueFilterTab !== 'excluded') {
                      const targetFolder = folders.find(f => f.id === cueFilterTab);
                      if (targetFolder && !targetFolder.songIds.includes(song.id)) return false;
                    }
                    if (cueSearchQuery.trim()) {
                      const q = cueSearchQuery.toLowerCase();
                      return (
                        (song.title || '').toLowerCase().includes(q) ||
                        (song.genre || '').toLowerCase().includes(q) ||
                        (song.musicalKey || '').toLowerCase().includes(q) ||
                        (song.metadata || '').toLowerCase().includes(q) ||
                        (song.artist || '').toLowerCase().includes(q)
                      );
                    }
                    return true;
                  });

                  const inRotationCount = group.tracks.filter(s => rotationSongIdSet.has(s.id)).length;
                  const avgBpm = group.avgBpm;

                  return (
                    <div 
                      key={group.range.id}
                      className="bg-slate-900/80 rounded-3xl border border-slate-800 overflow-hidden shadow-lg space-y-0"
                    >
                      {/* Group Header Banner */}
                      <div className="bg-slate-950 px-5 py-3.5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="text-xl p-2 rounded-xl bg-slate-900 border border-slate-800">
                            {group.range.icon}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-black text-white text-sm">
                                {group.range.name}
                              </h4>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${group.range.badgeBg} ${group.range.badgeText} ${group.range.badgeBorder}`}>
                                {group.range.minBpm}–{group.range.maxBpm} BPM
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                Avg {avgBpm} BPM
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {group.range.description} • <span className="text-slate-300 font-semibold">{group.range.recommendedTransitionMode}</span>
                            </p>
                          </div>
                        </div>

                        {/* Group Bulk Actions */}
                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <span className="text-[11px] text-slate-400 font-mono">
                            {inRotationCount}/{group.tracks.length} queued
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleBpmRangeSelection(group.range, true)}
                            disabled={group.tracks.length === 0 || inRotationCount === group.tracks.length}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-lg transition disabled:opacity-30 flex items-center gap-1 border border-slate-700 cursor-pointer"
                            title="Add all songs in this BPM range to rotation"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Queue Range</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBpmRangeSelection(group.range, false)}
                            disabled={inRotationCount === 0}
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-300 text-xs font-bold rounded-lg transition disabled:opacity-30 border border-slate-700 cursor-pointer"
                            title="Remove all songs in this BPM range from rotation"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Group Songs Rows */}
                      <div className="divide-y divide-slate-800/80">
                        {groupFilteredSongs.map(song => {
                          const isChecked = rotationSongIdSet.has(song.id);
                          const rotationIndex = stationQueue.findIndex(s => s.id === song.id);
                          const isCurrent = isOnAir && rotationIndex === currentTrackIndex;
                          const isNext = isOnAir && rotationIndex === ((currentTrackIndex + 1) % (stationQueue.length || 1));
                          const isAuditioning = auditionTrackId === song.id && isAuditionPlaying;

                          // Calculate transition delta with previous track in rotation
                          const prevRotationSong = rotationIndex > 0 ? stationQueue[rotationIndex - 1] : null;
                          const transitionInfo = prevRotationSong ? calculateBpmTransition(prevRotationSong.bpm || 120, song.bpm || 120) : null;

                          return (
                            <div
                              key={song.id}
                              className={`px-4 py-3 grid grid-cols-12 gap-3 items-center text-xs transition-colors ${
                                isCurrent
                                  ? 'bg-purple-950/40 border-l-4 border-l-purple-500'
                                  : isChecked
                                  ? 'bg-amber-950/15 hover:bg-slate-800/50'
                                  : 'hover:bg-slate-850/40 opacity-75 hover:opacity-100'
                              }`}
                            >
                              {/* Checkbox & Status */}
                              <div className="col-span-4 sm:col-span-3 flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => toggleSongInRotation(song)}
                                  className={`p-1 rounded-lg transition cursor-pointer flex items-center gap-2 ${
                                    isChecked ? 'text-amber-400 hover:text-amber-300' : 'text-slate-500 hover:text-slate-300'
                                  }`}
                                >
                                  {isChecked ? <CheckSquare className="w-5 h-5 text-amber-400" /> : <Square className="w-5 h-5 text-slate-500" />}
                                  <span className={`text-[11px] font-bold hidden md:inline ${isChecked ? 'text-amber-300' : 'text-slate-500'}`}>
                                    {isChecked ? 'In Cue' : 'Off Air'}
                                  </span>
                                </button>

                                {isCurrent ? (
                                  <span className="px-2 py-0.5 rounded-full bg-purple-900/90 text-purple-200 border border-purple-500/50 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                                    <Radio className="w-2.5 h-2.5 animate-ping text-rose-400" />
                                    <span>ON AIR</span>
                                  </span>
                                ) : isNext ? (
                                  <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800 text-[10px] font-bold uppercase tracking-wider">
                                    UP NEXT
                                  </span>
                                ) : isChecked ? (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-mono font-bold">
                                    #{rotationIndex + 1}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-900 text-slate-500 text-[10px]">—</span>
                                )}
                              </div>

                              {/* Details */}
                              <div className="col-span-5 sm:col-span-5 flex items-center gap-3 min-w-0">
                                <TrackCoverThumbnail song={song} className="w-10 h-10 rounded-xl shadow shrink-0" iconSize="w-5 h-5" />
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold text-white truncate text-xs sm:text-sm flex items-center gap-1.5">
                                    <span className="truncate">{song.title || 'Untitled Track'}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate flex items-center gap-2">
                                    <span>{song.genre || song.artist || 'AI Audio Track'}</span>
                                    {song.duration ? (
                                      <>
                                        <span className="text-slate-600">•</span>
                                        <span className="font-mono text-slate-400">
                                          {Math.floor(Number(song.duration) / 60)}:{String(Math.floor(Number(song.duration) % 60)).padStart(2, '0')}
                                        </span>
                                      </>
                                    ) : null}
                                  </div>
                                </div>
                              </div>

                              {/* Tempo & Transition Compatibility */}
                              <div className="col-span-3 sm:col-span-2 hidden sm:flex items-center gap-1.5 flex-wrap">
                                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border flex items-center gap-1 ${group.range.badgeBg} ${group.range.badgeText} ${group.range.badgeBorder}`}>
                                  <Flame className="w-2.5 h-2.5 text-rose-400" />
                                  <span>{song.bpm || 120} BPM</span>
                                </span>
                                
                                {transitionInfo && isChecked && (
                                  <span 
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${transitionInfo.badgeBg} ${transitionInfo.badgeText} ${transitionInfo.badgeBorder}`}
                                    title={`Transition from #${rotationIndex}: ${transitionInfo.label} (${transitionInfo.diff >= 0 ? '+' : ''}${transitionInfo.diff} BPM). ${transitionInfo.transitionAdvice}`}
                                  >
                                    {transitionInfo.diff >= 0 ? '+' : ''}{transitionInfo.diff} BPM
                                  </span>
                                )}
                              </div>

                              {/* Controls */}
                              <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => toggleAudition(song)}
                                  className={`p-1.5 rounded-xl border transition flex items-center gap-1 cursor-pointer ${
                                    isAuditioning
                                      ? 'bg-amber-600 border-amber-400 text-white animate-pulse'
                                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                                  }`}
                                  title={isAuditioning ? 'Stop Audition Audio' : 'Audition Preview'}
                                >
                                  {isAuditioning ? <Pause className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
                                </button>
                                {isChecked && (
                                  <button
                                    type="button"
                                    onClick={() => cueSongNext(song)}
                                    className="p-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-cyan-300 hover:border-cyan-800 transition cursor-pointer"
                                    title="Cue Next"
                                  >
                                    <SkipForward className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => playSongImmediately(song)}
                                  className="p-1.5 rounded-xl bg-purple-900/60 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white transition cursor-pointer"
                                  title="Force Play On Air"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {groupFilteredSongs.length === 0 && (
                          <div className="py-4 text-center text-slate-500 text-xs italic">
                            No tracks currently in this BPM range.
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Flat Song Cue List Table */
              <div className="bg-slate-900/60 rounded-3xl border border-slate-800 overflow-hidden shadow-xl">
                
                {/* Table Column Headers */}
                <div className="bg-slate-950/80 px-4 py-3 border-b border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-400 grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-4 sm:col-span-3 flex items-center gap-2">
                    <span>Rotation Status</span>
                  </div>
                  <div className="col-span-5 sm:col-span-5 flex items-center gap-2">
                    <span>Track Details</span>
                  </div>
                  <div className="col-span-3 sm:col-span-2 hidden sm:flex items-center gap-2">
                    <span>Tempo &amp; Transitions</span>
                  </div>
                  <div className="col-span-3 sm:col-span-2 text-right pr-2">
                    <span>Deck Controls</span>
                  </div>
                </div>

                {/* Rows List */}
                <div className="divide-y divide-slate-800/80 max-h-[580px] overflow-y-auto">
                  {filteredCueSongs.map(song => {
                    const isChecked = rotationSongIdSet.has(song.id);
                    const rotationIndex = stationQueue.findIndex(s => s.id === song.id);
                    const isCurrent = isOnAir && rotationIndex === currentTrackIndex;
                    const isNext = isOnAir && rotationIndex === ((currentTrackIndex + 1) % (stationQueue.length || 1));
                    const isAuditioning = auditionTrackId === song.id && isAuditionPlaying;

                    // Range Config for song BPM
                    const bpmVal = song.bpm || 120;
                    const rangeConfig = BPM_RANGES.find(r => bpmVal >= r.minBpm && bpmVal <= r.maxBpm) || BPM_RANGES[2];

                    // Transition with previous song in rotation
                    const prevRotationSong = rotationIndex > 0 ? stationQueue[rotationIndex - 1] : null;
                    const transitionInfo = prevRotationSong ? calculateBpmTransition(prevRotationSong.bpm || 120, song.bpm || 120) : null;

                    return (
                      <div
                        key={song.id}
                        className={`px-4 py-3 grid grid-cols-12 gap-3 items-center text-xs transition-colors ${
                          isCurrent
                            ? 'bg-purple-950/40 border-l-4 border-l-purple-500'
                            : isChecked
                            ? 'bg-amber-950/15 hover:bg-slate-800/50'
                            : 'hover:bg-slate-850/40 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {/* Checkbox & Rotation Status */}
                        <div className="col-span-4 sm:col-span-3 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleSongInRotation(song)}
                            className={`p-1 rounded-lg transition cursor-pointer flex items-center gap-2 ${
                              isChecked
                                ? 'text-amber-400 hover:text-amber-300'
                                : 'text-slate-500 hover:text-slate-300'
                            }`}
                            title={isChecked ? 'Checked: In Rotation. Click to subtract from rotation.' : 'Unchecked: Excluded. Click to add to rotation.'}
                          >
                            {isChecked ? (
                              <CheckSquare className="w-5 h-5 text-amber-400" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-500" />
                            )}
                            <span className={`text-[11px] font-bold hidden md:inline ${
                              isChecked ? 'text-amber-300' : 'text-slate-500'
                            }`}>
                              {isChecked ? 'In Cue' : 'Off Air'}
                            </span>
                          </button>

                          {/* Cue Status Pill */}
                          {isCurrent ? (
                            <span className="px-2 py-0.5 rounded-full bg-purple-900/90 text-purple-200 border border-purple-500/50 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                              <Radio className="w-2.5 h-2.5 animate-ping text-rose-400" />
                              <span>ON AIR</span>
                            </span>
                          ) : isNext ? (
                            <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800 text-[10px] font-bold uppercase tracking-wider">
                              UP NEXT
                            </span>
                          ) : isChecked ? (
                            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-mono font-bold">
                              #{rotationIndex + 1}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-900 text-slate-500 text-[10px]">
                              —
                            </span>
                          )}
                        </div>

                        {/* Track Details & Cover */}
                        <div className="col-span-5 sm:col-span-5 flex items-center gap-3 min-w-0">
                          <TrackCoverThumbnail song={song} className="w-10 h-10 rounded-xl shadow shrink-0" iconSize="w-5 h-5" />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-white truncate text-xs sm:text-sm flex items-center gap-1.5">
                              <span className="truncate">{song.title || 'Untitled Track'}</span>
                              {(song as any).role && (
                                <span className="px-1.5 py-0.2 rounded bg-purple-950 text-purple-300 text-[9px] font-mono border border-purple-800 shrink-0">
                                  {(song as any).role}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate flex items-center gap-2">
                              <span>{song.genre || song.artist || 'AI Audio Track'}</span>
                              {song.duration ? (
                                <>
                                  <span className="text-slate-600">•</span>
                                  <span className="font-mono text-slate-400">
                                    {Math.floor(Number(song.duration) / 60)}:{String(Math.floor(Number(song.duration) % 60)).padStart(2, '0')}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Tempo, Range & Transition Badges */}
                        <div className="col-span-3 sm:col-span-2 hidden sm:flex items-center gap-1.5 flex-wrap">
                          <span 
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border flex items-center gap-1 ${rangeConfig.badgeBg} ${rangeConfig.badgeText} ${rangeConfig.badgeBorder}`}
                            title={`Tempo: ${song.bpm || 120} BPM (${rangeConfig.name})`}
                          >
                            <Flame className="w-2.5 h-2.5 text-rose-400" />
                            <span>{song.bpm || 120} BPM</span>
                          </span>

                          {transitionInfo && isChecked && (
                            <span 
                              className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${transitionInfo.badgeBg} ${transitionInfo.badgeText} ${transitionInfo.badgeBorder}`}
                              title={`Transition from #${rotationIndex}: ${transitionInfo.label} (${transitionInfo.diff >= 0 ? '+' : ''}${transitionInfo.diff} BPM). ${transitionInfo.transitionAdvice}`}
                            >
                              {transitionInfo.diff >= 0 ? '+' : ''}{transitionInfo.diff} BPM
                            </span>
                          )}

                          {song.musicalKey ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-950 text-indigo-300 border border-slate-800 text-[9px] font-bold">
                              {song.musicalKey}
                            </span>
                          ) : null}
                        </div>

                        {/* Controls: Audition, Cue Next, Reorder & Play On Air */}
                        <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1">
                          {/* Audition Preview Button */}
                          <button
                            type="button"
                            onClick={() => toggleAudition(song)}
                            className={`p-1.5 rounded-xl border transition flex items-center gap-1 cursor-pointer ${
                              isAuditioning
                                ? 'bg-amber-600 border-amber-400 text-white animate-pulse'
                                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                            }`}
                            title={isAuditioning ? 'Stop Audition Audio' : 'Audition Preview (Listen privately without on-air broadcast)'}
                          >
                            {isAuditioning ? <Pause className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
                            <span className="text-[10px] font-bold hidden lg:inline">{isAuditioning ? 'Stop' : 'Audition'}</span>
                          </button>

                          {/* Cue Next Button */}
                          {isChecked && (
                            <button
                              type="button"
                              onClick={() => cueSongNext(song)}
                              className="p-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-cyan-300 hover:border-cyan-800 transition cursor-pointer"
                              title="Cue Next: Play immediately after current track"
                            >
                              <SkipForward className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Move Up/Down in Rotation */}
                          {isChecked && (
                            <div className="hidden sm:flex items-center">
                              <button
                                type="button"
                                onClick={() => moveSongInQueue(rotationIndex, 'up')}
                                disabled={rotationIndex === 0}
                                className="p-1 text-slate-400 hover:text-white disabled:opacity-20 cursor-pointer"
                                title="Move up in rotation order"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveSongInQueue(rotationIndex, 'down')}
                                disabled={rotationIndex === stationQueue.length - 1}
                                className="p-1 text-slate-400 hover:text-white disabled:opacity-20 cursor-pointer"
                                title="Move down in rotation order"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {/* Play Now On Air */}
                          <button
                            type="button"
                            onClick={() => playSongImmediately(song)}
                            className="p-1.5 rounded-xl bg-purple-900/60 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white transition cursor-pointer"
                            title="Force Play On Air immediately"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {filteredCueSongs.length === 0 && (
                    <div className="py-12 text-center text-slate-500 space-y-3">
                      <ListMusic className="w-10 h-10 mx-auto text-slate-600" />
                      <p className="text-sm font-bold text-slate-400">No songs match your current filter or search.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setCueSearchQuery('');
                          setCueFilterTab('all');
                          setCueBpmRangeFilter('all');
                        }}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        )}

        {/* TAB 3: On-Air Broadcast Console */}
        {activeTab === 'console' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            
            {/* Live On-Air Player Card */}
            <div className="bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 border border-purple-500/40 shadow-2xl relative overflow-hidden space-y-5">
              
              {/* Broadcast Status Bar */}
              <div className="flex flex-wrap items-center justify-between border-b border-slate-700/60 pb-3 gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
                  <span className="text-xs font-black tracking-widest text-rose-400 uppercase">Live Broadcast Channel</span>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-purple-900/60 text-purple-300 border border-purple-500/30">
                    {voiceEngine === 'gemini_neural' ? 'Gemini Neural Free' : 'Local Voice ($0 Free)'}
                  </span>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-indigo-950 text-indigo-300 border border-indigo-500/30 flex items-center gap-1 font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                    <span>Deck {activeDeck}</span>
                  </span>
                  {isCrossoverActive && (
                    <span className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/50 flex items-center gap-1 font-extrabold animate-pulse">
                      <span>🔀 {crossoverSeconds}s Crossover Active</span>
                    </span>
                  )}
                  {isDjPreloaded && !isHostSpeaking && (
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-500/30 font-bold">
                      🎙️ DJ Outro/Intro Ready
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-slate-400 flex items-center gap-2">
                  <span>{selectedVoiceModel.name.split(' ')[0]}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-purple-300">{selectedPersona.name.split(' ')[1] || 'Host'}</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded uppercase font-mono bg-slate-800 text-slate-300 border border-slate-700">
                    {selectedPersona.energyLevel}
                  </span>
                </div>
              </div>

              {/* Host Speech Spectrum & Live Transcript Bubble */}
              {isHostSpeaking && (
                <div className="bg-purple-950/80 border border-purple-500/60 rounded-2xl p-4 space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs text-purple-300 font-bold">
                    <span className="flex items-center gap-1.5">
                      <Mic className="w-4 h-4 text-rose-400 animate-bounce" />
                      <span>{selectedVoiceModel.name.split(' ')[0]} (AI DJ Host) is speaking on air...</span>
                    </span>
                    <span className="text-[10px] uppercase font-mono tracking-wider text-purple-400">Live Voice Synthesis</span>
                  </div>
                  <p className="text-sm font-medium text-white italic leading-relaxed bg-purple-900/40 p-3 rounded-xl border border-purple-500/30">
                    "{hostTranscript || 'Synthesizing live radio commentary...'}"
                  </p>
                </div>
              )}

              {/* Station Recovery Notice Banner */}
              {stationNotice && (
                <div className="bg-amber-950/80 border border-amber-500/50 rounded-2xl p-3 text-xs font-bold text-amber-200 flex items-center justify-between animate-in fade-in">
                  <span>{stationNotice}</span>
                </div>
              )}

              {/* Mobile Browser Autoplay Unblocker */}
              {autoplayBlocked && (
                <div className="bg-rose-950/90 border border-rose-500/60 rounded-2xl p-3.5 text-xs font-bold text-rose-200 flex flex-col sm:flex-row items-center justify-between gap-3 animate-pulse">
                  <div className="flex items-center gap-2">
                    <VolumeX className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Browser blocked background audio autoplay. Tap to resume radio broadcast:</span>
                  </div>
                  <button
                    onClick={() => {
                      if (musicAudioRef.current) {
                        musicAudioRef.current.play().then(() => {
                          setAutoplayBlocked(false);
                          setIsSongPlaying(true);
                        }).catch(console.warn);
                      }
                    }}
                    className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl shadow-lg cursor-pointer shrink-0 font-extrabold"
                  >
                    ▶ Tap to Enable Audio
                  </button>
                </div>
              )}

              {/* Song Artwork & Title Display */}
              {stationQueue.length > 0 && stationQueue[currentTrackIndex] && (
                <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
                  <TrackCoverThumbnail 
                    song={stationQueue[currentTrackIndex]} 
                    className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border-2 border-purple-500/40 shadow-xl shrink-0" 
                    iconSize="w-12 h-12" 
                  />

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                      Now Playing • Track #{currentTrackIndex + 1} of {stationQueue.length}
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-white truncate">
                      {stationQueue[currentTrackIndex].title || 'Untitled AI Song'}
                    </h3>
                    <p className="text-xs text-slate-300 line-clamp-1">
                      {stationQueue[currentTrackIndex].metadata || 'Synthesized Audio'}
                    </p>

                    {/* Progress Bar */}
                    <div className="pt-2 space-y-1">
                      <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                        <div 
                          className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all duration-300" 
                          style={{ width: `${audioDuration > 0 ? (songProgress / audioDuration) * 100 : 0}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-slate-400">
                        <span>{Math.floor(songProgress / 60)}:{Math.floor(songProgress % 60).toString().padStart(2, '0')}</span>
                        <span>{Math.floor(audioDuration / 60)}:{Math.floor(audioDuration % 60).toString().padStart(2, '0')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Station Player Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-700/60">
                <div className="flex flex-wrap items-center gap-2.5">
                  {isOnAir ? (
                    <button
                      onClick={handleStopStation}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <Pause className="w-4 h-4" />
                      <span>Stop Station</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleLaunchRadioStation}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <Play className="w-4 h-4" />
                      <span>Start Station</span>
                    </button>
                  )}

                  <button
                    onClick={() => advanceToNextTrack(currentTrackIndex + 1)}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors cursor-pointer border border-slate-700"
                    title="Skip to Next Track"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  {/* Auto Mix Button in Player */}
                  <button
                    type="button"
                    onClick={() => handleAutoMix(stationQueue)}
                    className="px-3 py-2 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-white text-xs font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                    title="Re-order playlist by selection & BPM for smooth harmonic transitions"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>Auto Mix</span>
                  </button>

                  {/* Repeat Playlist Toggle */}
                  <label className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 border border-slate-700 hover:border-slate-600 rounded-xl text-xs font-bold text-slate-300 hover:text-white cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isRepeatQueue}
                      onChange={(e) => setIsRepeatQueue(e.target.checked)}
                      className="w-3.5 h-3.5 rounded text-amber-500 focus:ring-amber-500 bg-slate-950 border-slate-700 cursor-pointer"
                    />
                    <Repeat className={`w-3.5 h-3.5 ${isRepeatQueue ? 'text-amber-400' : 'text-slate-500'}`} />
                    <span className={`text-[11px] ${isRepeatQueue ? 'text-amber-300 font-extrabold' : 'text-slate-400'}`}>Repeat</span>
                  </label>
                </div>

                {/* Volume Slider */}
                <div className="flex items-center gap-2">
                  <button onClick={() => setIsMuted(!isMuted)} className="text-slate-400 hover:text-white">
                    {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-purple-400" />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={e => setVolume(parseFloat(e.target.value))}
                    className="w-24 accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Live DJ Soundboard Trigger Drops */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-purple-400" />
                <span>Live DJ Soundboard Drops</span>
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => handleTriggerDJDrop('shoutout')}
                  disabled={isHostSpeaking}
                  className="px-3 py-2 bg-slate-900 hover:bg-purple-900/60 border border-slate-700 hover:border-purple-500 text-xs font-bold text-white rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Mic className="w-3.5 h-3.5 text-purple-400" />
                  <span>🎙️ Host Banter</span>
                </button>
                <button
                  onClick={() => handleTriggerDJDrop('station_id')}
                  disabled={isHostSpeaking}
                  className="px-3 py-2 bg-slate-900 hover:bg-indigo-900/60 border border-slate-700 hover:border-indigo-500 text-xs font-bold text-white rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Radio className="w-3.5 h-3.5 text-indigo-400" />
                  <span>📻 Station ID</span>
                </button>
                <button
                  onClick={() => handleTriggerDJDrop('trivia')}
                  disabled={isHostSpeaking}
                  className="px-3 py-2 bg-slate-900 hover:bg-rose-900/60 border border-slate-700 hover:border-rose-500 text-xs font-bold text-white rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 col-span-2 sm:col-span-1"
                >
                  <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                  <span>✨ Song Trivia</span>
                </button>
              </div>
            </div>

            {/* DOM-Optimized Rolling Play History (Strictly Last 5 Tracks - Prevents Memory/DOM Bloat) */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  <span>Recently Played (Rolling Window: Last 5)</span>
                </h4>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950/60 text-cyan-300 border border-cyan-800/50">
                  {recentPlayHistory.length} / 5 Max
                </span>
              </div>

              {recentPlayHistory.length > 0 ? (
                <div className="space-y-1.5">
                  {recentPlayHistory.map((item, histIdx) => {
                    const timeAgoSec = Math.max(1, Math.round((Date.now() - item.playedAt) / 1000));
                    const timeLabel = timeAgoSec < 60 ? `${timeAgoSec}s ago` : `${Math.floor(timeAgoSec / 60)}m ago`;

                    return (
                      <div
                        key={item.id || `${item.track.id}-${histIdx}`}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-900/50 border border-slate-800 text-xs hover:border-slate-700 transition-all"
                      >
                        <div className="flex items-center gap-2.5 truncate flex-1 min-w-0">
                          <span className="text-[10px] font-mono text-slate-500 w-3 shrink-0">{histIdx + 1}</span>
                          <TrackCoverThumbnail song={item.track} className="w-6 h-6 rounded shrink-0" iconSize="w-3.5 h-3.5" />
                          <span className="truncate text-slate-200 font-medium">
                            {item.track.title || 'Untitled Track'}
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-950 text-amber-300 font-mono text-[9px] font-bold border border-slate-800 shrink-0">
                            {item.track.bpm || 120} BPM
                          </span>
                          {item.djSpoke && (
                            <span className="px-1.5 py-0.2 rounded bg-purple-950/70 text-purple-300 font-mono text-[9px] font-bold border border-purple-800/60 shrink-0 hidden sm:inline">
                              🎙️ DJ Drop
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                            item.deck === 'A' ? 'bg-indigo-900/60 text-indigo-300 border border-indigo-700/50' : 'bg-rose-900/60 text-rose-300 border border-rose-700/50'
                          }`}>
                            Deck {item.deck}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {timeLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-3 text-center text-slate-500 text-[11px]">
                  No past tracks in rolling history yet. Played songs will appear here (max 5).
                </div>
              )}
            </div>

            {/* Station Queue List with Rotation Management */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <ListMusic className="w-4 h-4 text-purple-400" />
                    <span>Live Rotation Queue ({stationQueue.length} Tracks)</span>
                  </h4>
                  {/* Rolling Window View Toggle (Prevents Mobile DOM Bloat) */}
                  <div className="flex items-center bg-slate-900/80 p-0.5 rounded-lg border border-slate-700/70">
                    <button
                      type="button"
                      onClick={() => setQueueViewMode('rolling')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                        queueViewMode === 'rolling'
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                      title="Show lightweight rolling window of current + next 5 tracks for maximum mobile speed"
                    >
                      ⚡ Rolling (6)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQueueViewMode('all')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                        queueViewMode === 'all'
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                      title="View all queued tracks"
                    >
                      📋 Full ({stationQueue.length})
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Rotation Transition Smoothness Quality Grade */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsConsoleTransitionMenuOpen(prev => !prev)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-black transition flex items-center gap-1.5 shadow-sm border cursor-pointer ${
                        rotationTransitionScore.overallScore >= 80
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40 hover:bg-emerald-900/60'
                          : rotationTransitionScore.overallScore >= 60
                          ? 'bg-amber-950/80 text-amber-300 border-amber-500/40 hover:bg-amber-900/60'
                          : 'bg-rose-950/80 text-rose-300 border-rose-500/40 hover:bg-rose-900/60'
                      }`}
                      title={`Transition Quality Grade ${rotationTransitionScore.qualityGrade} (${rotationTransitionScore.overallScore}%). Click to optimize.`}
                    >
                      <Sparkles className="w-3 h-3 text-cyan-300" />
                      <span>{rotationTransitionScore.qualityGrade} ({rotationTransitionScore.overallScore}%) Flow</span>
                      <span className="text-[10px] opacity-75 font-mono hidden md:inline">Δ {rotationTransitionScore.averageBpmDelta} BPM</span>
                    </button>

                    {isConsoleTransitionMenuOpen && (
                      <div className="absolute right-0 top-full mt-1.5 w-72 bg-slate-900/95 border border-purple-500/40 rounded-2xl p-2 shadow-2xl z-50 space-y-1 backdrop-blur-md animate-in fade-in">
                        <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-purple-300 border-b border-slate-800 flex items-center justify-between">
                          <span>Transition Strategies</span>
                          <span className="font-mono text-emerald-400">{rotationTransitionScore.seamlessCount} Seamless</span>
                        </div>
                        
                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('minimal_delta')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Seamless Minimal Delta (Harmonic Flow)</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Mathematically minimizes BPM gap between consecutive songs</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('energy_arc')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <Activity className="w-3.5 h-3.5 text-emerald-400" />
                            <span>DJ Energy Arc</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Warm-up (low BPM) ➔ Peak Energy ➔ Cooldown</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('ascending')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Ascending Tempo Build</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Ramps smoothly from lowest to highest BPM</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('descending')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <ArrowDown className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Chilldown Flow</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Transitions from fast club tracks down to ambient</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOptimizeRotation('grouped_ranges')}
                          className="w-full text-left p-2 hover:bg-slate-800 rounded-xl text-xs transition cursor-pointer flex flex-col gap-0.5"
                        >
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <Layers2 className="w-3.5 h-3.5 text-purple-400" />
                            <span>Grouped BPM Ranges</span>
                          </span>
                          <span className="text-[10px] text-slate-400">Plays all tracks in each BPM cluster together</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Auto Mix Button */}
                  <button
                    type="button"
                    onClick={() => handleAutoMix(stationQueue)}
                    className="px-2.5 py-1 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-white rounded-lg text-xs font-black transition flex items-center gap-1 shadow-sm cursor-pointer active:scale-95"
                    title="Auto Mix playlist in order of selection & harmonic BPM"
                  >
                    <Sparkles className="w-3 h-3 text-amber-200" />
                    <span>⚡ Auto Mix</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOptimizeRotation('energy_arc')}
                    disabled={stationQueue.length <= 1}
                    className="px-2.5 py-1 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-sm disabled:opacity-30 cursor-pointer"
                    title="Optimize rotation for smooth tempo energy arc (low ➔ peak ➔ chill)"
                  >
                    <TrendingUp className="w-3 h-3 text-amber-200" />
                    <span>Smooth Arc</span>
                  </button>
                  <button
                    type="button"
                    onClick={shuffleStationQueue}
                    disabled={stationQueue.length <= 1}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-700/60 transition cursor-pointer"
                    title="Shuffle current rotation"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConsoleCueDrawerOpen(prev => !prev)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                      isConsoleCueDrawerOpen
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-800 text-amber-300 hover:text-white border border-slate-700'
                    }`}
                    title="Quick add songs to active rotation"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isConsoleCueDrawerOpen ? 'Close Add' : 'Add Songs'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('cuelist')}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold transition flex items-center gap-1 border border-slate-700 cursor-pointer"
                    title="Open Full Cue List Checklist"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden sm:inline">Full Cue Manager</span>
                  </button>
                </div>
              </div>

              {/* In-Console BPM Quick Filter Bar */}
              <div className="flex items-center gap-1.5 overflow-x-auto py-1 border-t border-slate-700/50 text-[11px]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 flex items-center gap-1">
                  <Gauge className="w-3 h-3 text-purple-400" />
                  <span>BPM Filter:</span>
                </span>
                <button
                  type="button"
                  onClick={() => setConsoleBpmFilter('all')}
                  className={`px-2 py-0.5 rounded-lg font-bold transition cursor-pointer shrink-0 ${
                    consoleBpmFilter === 'all'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  All ({stationQueue.length})
                </button>
                {BPM_RANGES.map(range => {
                  const rangeTracksInQueue = stationQueue.filter(s => {
                    const bpm = s.bpm || 120;
                    return bpm >= range.minBpm && bpm <= range.maxBpm;
                  }).length;
                  const rangeTracksInCatalog = tempoSyncedSongs.filter(s => {
                    const bpm = s.bpm || 120;
                    return bpm >= range.minBpm && bpm <= range.maxBpm;
                  }).length;

                  return (
                    <button
                      key={range.id}
                      type="button"
                      onClick={() => setConsoleBpmFilter(range.id === consoleBpmFilter ? 'all' : range.id)}
                      className={`px-2 py-0.5 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer shrink-0 ${
                        consoleBpmFilter === range.id
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                      }`}
                      title={`${range.name} (${range.minBpm}–${range.maxBpm} BPM): ${rangeTracksInQueue} in queue, ${rangeTracksInCatalog} in catalog`}
                    >
                      <span>{range.icon}</span>
                      <span>{range.minBpm}–{range.maxBpm}</span>
                      <span className="text-[9px] font-mono opacity-80">({rangeTracksInQueue})</span>
                    </button>
                  );
                })}
              </div>

              {/* In-Console Quick Add Drawer */}
              {isConsoleCueDrawerOpen && (
                <div className="bg-slate-900/90 p-3 rounded-xl border border-amber-500/30 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300 flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>Quick Add to Broadcast Rotation:</span>
                    </span>
                    <span className="text-slate-400 text-[11px]">{uniqueAllSongs.length} songs available</span>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {tempoSyncedSongs.slice(0, 30).map(song => {
                      const isChecked = rotationSongIdSet.has(song.id);
                      return (
                        <div
                          key={song.id}
                          onClick={() => toggleSongInRotation(song)}
                          className={`flex items-center justify-between p-1.5 rounded-lg text-xs transition cursor-pointer ${
                            isChecked
                              ? 'bg-amber-950/40 border border-amber-500/40 text-amber-200'
                              : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-amber-400 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500 shrink-0" />
                            )}
                            <span className="truncate text-[11px]">{song.title || 'Untitled Track'}</span>
                            <span className="text-[10px] font-mono text-purple-400 font-bold shrink-0">{song.bpm || 120} BPM</span>
                          </div>
                          <span className={`text-[10px] font-bold ${isChecked ? 'text-amber-400' : 'text-slate-500'}`}>
                            {isChecked ? 'In Rotation' : '+ Add'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Station Queue List Items with Checkboxes and Tempo Indicators */}
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {(() => {
                  const baseItems = stationQueue.map((song, idx) => ({ song, originalIdx: idx }));
                  const filteredByBpm = consoleBpmFilter === 'all'
                    ? baseItems
                    : baseItems.filter(item => {
                        const targetRange = BPM_RANGES.find(r => r.id === consoleBpmFilter);
                        if (!targetRange) return true;
                        const bpm = item.song.bpm || 120;
                        return bpm >= targetRange.minBpm && bpm <= targetRange.maxBpm;
                      });

                  if (filteredByBpm.length === 0 && consoleBpmFilter !== 'all') {
                    const targetRange = BPM_RANGES.find(r => r.id === consoleBpmFilter);
                    const catalogMatches = tempoSyncedSongs.filter(s => {
                      const bpm = s.bpm || 120;
                      return targetRange ? bpm >= targetRange.minBpm && bpm <= targetRange.maxBpm : true;
                    });

                    return (
                      <div className="p-4 text-center rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
                        <p className="text-xs text-slate-400">
                          No songs in active rotation are in the <strong className="text-amber-300">{targetRange?.name}</strong> range ({targetRange?.minBpm}–{targetRange?.maxBpm} BPM).
                        </p>
                        {catalogMatches.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (targetRange) {
                                setCueBpmRangeFilter(targetRange.id);
                                handleApplyFilteredBpmToRotation('append', 'minimal_delta');
                              }
                            }}
                            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add {catalogMatches.length} matching songs from catalog</span>
                          </button>
                        )}
                      </div>
                    );
                  }

                  const displayedItems = (queueViewMode === 'rolling' && filteredByBpm.length > 6 && consoleBpmFilter === 'all')
                    ? Array.from({ length: 6 }, (_, i) => {
                        const originalIdx = (currentTrackIndex + i) % stationQueue.length;
                        return { song: stationQueue[originalIdx], originalIdx };
                      })
                    : filteredByBpm;

                  return displayedItems.map(({ song, originalIdx }) => {
                    const isCurrent = originalIdx === currentTrackIndex;
                    const prevSong = originalIdx > 0 ? stationQueue[originalIdx - 1] : null;
                    const transition = prevSong ? calculateBpmTransition(prevSong.bpm || 120, song.bpm || 120) : null;

                    return (
                      <div
                        key={`${song.id}-${originalIdx}`}
                        onClick={() => {
                          setCurrentTrackIndex(originalIdx);
                          playTrackInBroadcast(song, originalIdx);
                        }}
                        className={`group flex items-center justify-between p-2.5 rounded-xl text-xs transition-all cursor-pointer select-none ${
                          isCurrent 
                            ? 'bg-purple-900/70 border-2 border-purple-400 text-white font-bold shadow-lg shadow-purple-950/40' 
                            : 'bg-slate-900/60 hover:bg-slate-800 border border-slate-800/80 hover:border-slate-700 text-slate-300'
                        }`}
                        title={isCurrent ? 'Currently Playing On Air' : 'Click to Tune In / Play On Air'}
                      >
                      <div className="flex items-center gap-2.5 truncate flex-1 min-w-0">
                        {/* Play / On-Air Indicator Icon */}
                        <div className="shrink-0 flex items-center justify-center">
                          {isCurrent ? (
                            <span className="w-6 h-6 rounded-lg bg-purple-600 text-white flex items-center justify-center shadow-md animate-pulse">
                              <Radio className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-lg bg-slate-800 group-hover:bg-purple-600 text-slate-400 group-hover:text-white flex items-center justify-center transition-all font-mono text-[10px] font-bold">
                              <span className="group-hover:hidden">{originalIdx + 1}</span>
                              <Play className="w-3.5 h-3.5 hidden group-hover:inline ml-0.5 fill-current" />
                            </span>
                          )}
                        </div>

                        <TrackCoverThumbnail song={song} className="w-7 h-7 rounded-lg shrink-0 border border-slate-700/60 shadow-sm" iconSize="w-4 h-4" />
                        
                        <div className="flex flex-col truncate min-w-0">
                          <span className={`truncate font-semibold ${isCurrent ? 'text-white' : 'text-slate-200 group-hover:text-purple-300'}`}>
                            {song.title || 'Untitled Track'}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate">
                            {song.metadata || 'AI Track'}
                          </span>
                        </div>
                        
                        {/* Mini BPM Badge */}
                        <span className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 font-mono text-[9px] font-bold border border-slate-800 shrink-0">
                          {song.bpm || 120} BPM
                        </span>

                        {/* Transition Pill with Previous Track */}
                        {transition && (
                          <span 
                            className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold border shrink-0 hidden md:inline ${transition.badgeBg} ${transition.badgeText} ${transition.badgeBorder}`}
                            title={`Transition from #${originalIdx}: ${transition.label} (${transition.diff >= 0 ? '+' : ''}${transition.diff} BPM). ${transition.transitionAdvice}`}
                          >
                            {transition.diff >= 0 ? '+' : ''}{transition.diff} BPM
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
                        {/* Move Up/Down */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSongInQueue(originalIdx, 'up');
                          }}
                          disabled={originalIdx === 0}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-20 cursor-pointer rounded hover:bg-slate-800"
                          title="Move up in cue order"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSongInQueue(originalIdx, 'down');
                          }}
                          disabled={originalIdx === stationQueue.length - 1}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-20 cursor-pointer rounded hover:bg-slate-800"
                          title="Move down in cue order"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>

                        {/* Commercial Release Exporter Trigger */}
                        {onOpenCommercialRelease && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenCommercialRelease(song);
                            }}
                            className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-emerald-950/40 rounded-lg transition cursor-pointer"
                            title="Download Commercial Release Package with all media & licensing"
                          >
                            <Package className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {isCurrent ? (
                          <span className="text-[9px] uppercase tracking-wider text-purple-200 font-black px-2 py-0.5 bg-purple-700/80 rounded-full border border-purple-500/50 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                            <span>ON AIR</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSongInRotation(song);
                            }}
                            className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition cursor-pointer"
                            title="Remove track from rotation cue"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    );
                });
              })()}

                {stationQueue.length === 0 && (
                  <div className="py-6 text-center text-slate-500 space-y-2">
                    <p className="text-xs">No tracks currently in broadcast rotation.</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('cuelist')}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Open Cue List to Add Songs
                    </button>
                  </div>
                )}
              </div>
            </div>

          </div>
        )}

        {/* TAB 4: AzuraCast & Virtual DJ Integration */}
        {activeTab === 'azuracast' && (
          <div className="flex-1 overflow-y-auto p-2 sm:p-4">
            <AzuraCastStudio />
          </div>
        )}

        {/* TAB 5: 24-Hour Broadcast Schedule Matrix */}
        {activeTab === 'schedule' && (
          <div className="flex-1 overflow-hidden">
            <BroadcastSchedule
              allSongs={uniqueAllSongs}
              onClose={() => setActiveTab('broadcast')}
              onLoadHourToOnAirCue={(tracks) => {
                setStationQueue(tracks);
                try {
                  localStorage.setItem('rlm_radio_rotation_ids', JSON.stringify(tracks.map(s => s.id)));
                } catch {}
                setActiveTab('cuelist');
              }}
              onLaunchStationWithTracks={(tracks) => {
                setStationQueue(tracks);
                try {
                  localStorage.setItem('rlm_radio_rotation_ids', JSON.stringify(tracks.map(s => s.id)));
                } catch {}
                setActiveTab('console');
                handleLaunchRadioStation();
              }}
              getPlayableAudioUrl={getPlayableAudioUrl}
            />
          </div>
        )}

        {/* Modal: Save Current Rotation as Music Folder */}
        {isSaveRotationModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-amber-500/40 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    <FolderPlus className="w-5 h-5" />
                  </span>
                  <h3 className="text-base font-black text-white">Save Rotation as Folder</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSaveRotationModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-300">
                Save all <span className="text-amber-300 font-bold">{stationQueue.length} tracks</span> currently checked in rotation as a reusable Music Folder in your station library.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-400">Folder Name</label>
                <input
                  type="text"
                  value={saveRotationFolderName}
                  onChange={e => setSaveRotationFolderName(e.target.value)}
                  placeholder="e.g., Prime Time Rotation, Chill Lounge..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSaveRotationModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveRotationAsFolder}
                  disabled={!saveRotationFolderName.trim()}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Save Folder</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pop-out Video Visualizer Modal */}
        {isVideoVisualizerOpen && (
          <PopoutDriveVideoVisualizer
            isOpen={isVideoVisualizerOpen}
            onClose={() => setIsVideoVisualizerOpen(false)}
            currentTrack={stationQueue[currentTrackIndex] ? {
              id: stationQueue[currentTrackIndex].id,
              title: stationQueue[currentTrackIndex].title || undefined,
              artist: stationQueue[currentTrackIndex].artist || undefined,
              bpm: stationQueue[currentTrackIndex].bpm || 120,
              genre: stationQueue[currentTrackIndex].genre || undefined,
              coverImageUrl: stationQueue[currentTrackIndex].coverImageUrl || null
            } : undefined}
          />
        )}

      </div>
    </div>
  );
};
