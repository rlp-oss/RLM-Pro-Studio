import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { 
  Play, Pause, SkipForward, SkipBack, Maximize2, Minimize2, ExternalLink, 
  Settings, Folder, RefreshCw, Music, Video, Zap, Eye, EyeOff, Radio,
  Volume2, VolumeX, Sliders, CheckCircle2, AlertCircle, Sparkles, Film
} from 'lucide-react';

export interface DriveVideoVisualizerProps {
  currentTrack?: {
    id?: string;
    title?: string;
    artist?: string;
    bpm?: number;
    genre?: string;
    coverImageUrl?: string | null;
  } | null;
  isOpen?: boolean;
  onClose?: () => void;
  standalone?: boolean;
}

export interface VideoClip {
  id: string;
  name: string;
  url: string;
  nativeBpm: number;
  duration?: number;
  source: 'drive' | 'preset' | 'custom';
}

// Preset dynamic motion clips (royalty-free high quality looping visualizer clips)
const DEFAULT_PRESET_CLIPS: VideoClip[] = [
  {
    id: 'clip_neon_tunnel',
    name: 'Neon Cyber Synth Tunnel',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    nativeBpm: 120,
    source: 'preset'
  },
  {
    id: 'clip_abstract_flow',
    name: 'Liquid Abstract Flow & Light Waves',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    nativeBpm: 128,
    source: 'preset'
  },
  {
    id: 'clip_retro_grid',
    name: 'Retrograde Wireframe Horizon',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    nativeBpm: 115,
    source: 'preset'
  },
  {
    id: 'clip_cosmic_nebula',
    name: 'Cosmic Starfield & Ambient Glow',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
    nativeBpm: 100,
    source: 'preset'
  }
];

/**
 * Simulates fetching direct streamable video URLs from a Google Drive folder.
 * 
 * NOTE FOR PRODUCTION / GOOGLE DRIVE API INTEGRATION:
 * 1. To use real Google Drive API:
 *    - Authenticate using Google OAuth 2.0 (scope: 'https://www.googleapis.com/auth/drive.readonly').
 *    - Call `gapi.client.drive.files.list({ q: `'${folderId}' in parents and mimeType contains 'video/' and trashed = false` })`.
 *    - Retrieve `webContentLink` or stream proxy URL for each file.
 * 2. If using public shared files, transform `drive.google.com/file/d/FILE_ID/view` to direct download/stream link:
 *    `https://drive.google.com/uc?export=download&id=FILE_ID`
 */
export async function fetchDriveVideoUrls(folderIdOrUrl: string): Promise<VideoClip[]> {
  // Extract folder ID if full URL passed
  let cleanId = folderIdOrUrl.trim();
  const match = folderIdOrUrl.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    cleanId = match[1];
  }

  // Simulate network latency for asset retrieval
  await new Promise(resolve => setTimeout(resolve, 900));

  // In production, insert real Google Drive API fetch here.
  // We return high-quality motion clips with metadata extracted from folder simulation:
  return [
    {
      id: `drive_clip_${cleanId}_1`,
      name: `Drive Clip 01 (${cleanId.slice(0, 6)}...Neon Pulse)`,
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      nativeBpm: 120,
      source: 'drive'
    },
    {
      id: `drive_clip_${cleanId}_2`,
      name: `Drive Clip 02 (${cleanId.slice(0, 6)}...Atmospheric Waves)`,
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      nativeBpm: 124,
      source: 'drive'
    },
    {
      id: `drive_clip_${cleanId}_3`,
      name: `Drive Clip 03 (${cleanId.slice(0, 6)}...Geometric Rhythm)`,
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      nativeBpm: 118,
      source: 'drive'
    }
  ];
}

export const PopoutDriveVideoVisualizer: React.FC<DriveVideoVisualizerProps> = ({
  currentTrack,
  isOpen = true,
  onClose,
  standalone = false
}) => {
  // View mode: 'stream' (clean full video) vs 'control' (configuration panels)
  const [viewMode, setViewMode] = useState<'stream' | 'control'>('stream');
  
  // Google Drive configuration
  const [driveFolderInput, setDriveFolderInput] = useState<string>(() => {
    try { return localStorage.getItem('lyria_visualizer_drive_folder') || ''; } catch { return ''; }
  });
  const [isLoadingDrive, setIsLoadingDrive] = useState<boolean>(false);
  const [driveStatusMessage, setDriveStatusMessage] = useState<string | null>(null);

  // Playlist & Video Clips
  const [playlist, setPlaylist] = useState<VideoClip[]>(() => {
    try {
      const saved = localStorage.getItem('lyria_visualizer_playlist');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_PRESET_CLIPS;
  });
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true); // visualizer is video-only background

  // BPM & Speed Sync
  const [songBpm, setSongBpm] = useState<number>(() => currentTrack?.bpm || 120);
  const [nativeVideoBpm, setNativeVideoBpm] = useState<number>(120);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1.0); // manual override factor
  const [isAutoBpmSync, setIsAutoBpmSync] = useState<boolean>(true);
  
  // Visualizer Overlays
  const [showHudOverlay, setShowHudOverlay] = useState<boolean>(true);
  const [hudOpacity, setHudOpacity] = useState<number>(90);
  const [autoAdvanceOnEnd, setAutoAdvanceOnEnd] = useState<boolean>(true);
  const [customVideoUrlInput, setCustomVideoUrlInput] = useState<string>('');

  // Video references
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  // Keep track of current track updates from prop
  useEffect(() => {
    if (currentTrack?.bpm) {
      setSongBpm(currentTrack.bpm);
    }
  }, [currentTrack?.bpm]);

  // Setup BroadcastChannel for pop-out sync
  useEffect(() => {
    try {
      const channel = new BroadcastChannel('lyria_video_visualizer_sync');
      channelRef.current = channel;

      channel.onmessage = (event) => {
        const { type, payload } = event.data || {};
        if (type === 'SYNC_STATE') {
          if (payload.songBpm !== undefined) setSongBpm(payload.songBpm);
          if (payload.speedMultiplier !== undefined) setSpeedMultiplier(payload.speedMultiplier);
          if (payload.isAutoBpmSync !== undefined) setIsAutoBpmSync(payload.isAutoBpmSync);
          if (payload.currentIndex !== undefined) setCurrentIndex(payload.currentIndex);
          if (payload.isPlaying !== undefined) setIsPlaying(payload.isPlaying);
        } else if (type === 'LOAD_FOLDER') {
          loadDriveAssets(payload.folder);
        }
      };

      return () => {
        channel.close();
      };
    } catch (e) {
      console.warn('BroadcastChannel not supported in this environment');
    }
  }, []);

  // Broadcast state changes
  const broadcastState = useCallback((partialState: any) => {
    try {
      channelRef.current?.postMessage({
        type: 'SYNC_STATE',
        payload: partialState
      });
    } catch {}
  }, []);

  // Calculate actual video playback rate
  const calculatedPlaybackRate = useMemo(() => {
    if (!isAutoBpmSync) {
      return Math.min(Math.max(speedMultiplier, 0.25), 4.0);
    }
    const ratio = songBpm / (nativeVideoBpm || 120);
    const combined = ratio * speedMultiplier;
    // Clamp between 0.25x and 3.5x for video decoder stability
    return Math.min(Math.max(combined, 0.25), 3.5);
  }, [isAutoBpmSync, songBpm, nativeVideoBpm, speedMultiplier]);

  // Apply playback rate to video element
  useEffect(() => {
    if (videoRef.current) {
      try {
        videoRef.current.playbackRate = calculatedPlaybackRate;
      } catch (err) {
        console.warn('Failed to set video playbackRate:', err);
      }
    }
  }, [calculatedPlaybackRate, currentIndex]);

  // Play / Pause video
  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying, currentIndex]);

  // Current active clip
  const currentClip = playlist[currentIndex] || playlist[0] || DEFAULT_PRESET_CLIPS[0];

  // Sync native BPM when clip changes
  useEffect(() => {
    if (currentClip?.nativeBpm) {
      setNativeVideoBpm(currentClip.nativeBpm);
    }
  }, [currentClip]);

  // Load Google Drive assets
  const loadDriveAssets = async (folderToLoad?: string) => {
    const targetFolder = folderToLoad !== undefined ? folderToLoad : driveFolderInput;
    if (!targetFolder.trim()) {
      setDriveStatusMessage('Please enter a Google Drive folder link or ID');
      return;
    }

    setIsLoadingDrive(true);
    setDriveStatusMessage('Connecting to Google Drive and scanning video assets...');

    try {
      const fetchedClips = await fetchDriveVideoUrls(targetFolder);
      if (fetchedClips.length > 0) {
        setPlaylist(prev => {
          const combined = [...fetchedClips, ...prev.filter(p => p.source !== 'drive')];
          try { localStorage.setItem('lyria_visualizer_playlist', JSON.stringify(combined)); } catch {}
          return combined;
        });
        setCurrentIndex(0);
        setDriveStatusMessage(`✓ Successfully loaded ${fetchedClips.length} video streams from Drive!`);
        try { localStorage.setItem('lyria_visualizer_drive_folder', targetFolder); } catch {}
      } else {
        setDriveStatusMessage('No compatible video files found in this folder.');
      }
    } catch (err: any) {
      setDriveStatusMessage(`Failed to fetch Drive assets: ${err.message || 'Network error'}`);
    } finally {
      setIsLoadingDrive(false);
    }
  };

  // Add custom video URL
  const handleAddCustomUrl = () => {
    if (!customVideoUrlInput.trim()) return;
    const newClip: VideoClip = {
      id: `custom_${Date.now()}`,
      name: `Custom Video (${new URL(customVideoUrlInput).hostname || 'Stream'})`,
      url: customVideoUrlInput.trim(),
      nativeBpm: 120,
      source: 'custom'
    };
    setPlaylist(prev => [newClip, ...prev]);
    setCustomVideoUrlInput('');
    setCurrentIndex(0);
  };

  // Navigation handlers
  const handleNextClip = () => {
    const nextIdx = (currentIndex + 1) % playlist.length;
    setCurrentIndex(nextIdx);
    broadcastState({ currentIndex: nextIdx });
  };

  const handlePrevClip = () => {
    const prevIdx = (currentIndex - 1 + playlist.length) % playlist.length;
    setCurrentIndex(prevIdx);
    broadcastState({ currentIndex: prevIdx });
  };

  const handleVideoEnded = () => {
    if (autoAdvanceOnEnd && playlist.length > 1) {
      handleNextClip();
    }
  };

  // Pop-out standalone window
  const handleOpenPopoutWindow = () => {
    const popoutUrl = `${window.location.origin}${window.location.pathname}?popoutVisualizer=true&bpm=${songBpm}`;
    const popoutWin = window.open(
      popoutUrl, 
      'LyriaRadioPopoutVisualizer', 
      'width=1280,height=720,menubar=no,toolbar=no,location=no,status=no,resizable=yes'
    );
    if (popoutWin) {
      popoutWin.focus();
    }
  };

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      ref={containerRef}
      className={`fixed inset-0 z-50 bg-black text-white flex flex-col font-sans select-none overflow-hidden ${standalone ? 'w-screen h-screen' : ''}`}
    >
      {/* Background Video Stream View */}
      <div className="relative flex-1 w-full h-full flex items-center justify-center bg-black overflow-hidden">
        {currentClip?.url ? (
          <video
            ref={videoRef}
            src={currentClip.url}
            autoPlay
            loop={!autoAdvanceOnEnd || playlist.length <= 1}
            muted={isMuted}
            playsInline
            onEnded={handleVideoEnded}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 text-slate-500">
            <Film className="w-12 h-12 stroke-1 animate-pulse" />
            <p className="text-sm font-medium">No video loaded in visualizer playlist</p>
          </div>
        )}

        {/* HUD Stream Overlay (When in Stream View and Enabled) */}
        {showHudOverlay && (
          <div 
            className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 transition-opacity duration-300 pointer-events-none"
            style={{ opacity: hudOpacity / 100 }}
          >
            {/* Left: Track & Station Info */}
            <div className="flex items-center gap-4">
              {currentTrack?.coverImageUrl ? (
                <img 
                  src={currentTrack.coverImageUrl} 
                  alt="Track Art" 
                  className="w-16 h-16 rounded-xl object-cover border border-white/20 shadow-2xl"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-purple-900/60 border border-purple-500/40 flex items-center justify-center shadow-2xl">
                  <Radio className="w-8 h-8 text-purple-300 animate-pulse" />
                </div>
              )}

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-red-600/90 text-[10px] font-black uppercase tracking-wider text-white animate-pulse">
                    ON AIR
                  </span>
                  <span className="text-xs font-mono text-purple-300 uppercase tracking-widest">
                    Lyria AI Broadcast Radio
                  </span>
                </div>
                <h2 className="text-xl font-black tracking-tight text-white line-clamp-1 drop-shadow-md">
                  {currentTrack?.title || 'Generative Studio Stream'}
                </h2>
                <p className="text-xs text-slate-300 font-medium line-clamp-1">
                  {currentTrack?.artist || 'Rhythm Logic AI Engine'} • {currentTrack?.genre || 'Ambient Cinematic'}
                </p>
              </div>
            </div>

            {/* Right: Realtime BPM & Playback Speed Metrics */}
            <div className="flex items-center gap-3 bg-black/60 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white/15 shadow-xl">
              <div className="text-right">
                <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Radio Tempo</div>
                <div className="text-lg font-black text-amber-400 font-mono flex items-center justify-end gap-1">
                  <Zap className="w-4 h-4 text-amber-400 fill-amber-400 animate-bounce" />
                  <span>{songBpm} BPM</span>
                </div>
              </div>

              <div className="h-8 w-px bg-white/15" />

              <div className="text-left">
                <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Sync Multiplier</div>
                <div className="text-lg font-black text-purple-400 font-mono">
                  {calculatedPlaybackRate.toFixed(2)}x
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Floating Action Bar (Top Right) */}
        <div className="absolute top-4 right-4 flex items-center gap-2 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={() => setViewMode(prev => prev === 'stream' ? 'control' : 'stream')}
            className="px-3.5 py-2 rounded-xl bg-black/70 hover:bg-black/90 backdrop-blur-md border border-white/20 text-xs font-bold text-white flex items-center gap-1.5 transition-all cursor-pointer shadow-lg active:scale-95"
          >
            <Sliders className="w-3.5 h-3.5 text-purple-400" />
            <span>{viewMode === 'stream' ? 'Controls' : 'Stream View'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHudOverlay(prev => !prev)}
            className="p-2 rounded-xl bg-black/70 hover:bg-black/90 backdrop-blur-md border border-white/20 text-white transition-all cursor-pointer shadow-lg active:scale-95"
            title={showHudOverlay ? 'Hide HUD' : 'Show HUD'}
          >
            {showHudOverlay ? <Eye className="w-4 h-4 text-slate-200" /> : <EyeOff className="w-4 h-4 text-slate-400" />}
          </button>

          <button
            type="button"
            onClick={handleOpenPopoutWindow}
            className="p-2 rounded-xl bg-purple-600/80 hover:bg-purple-600 backdrop-blur-md border border-purple-400 text-white transition-all cursor-pointer shadow-lg active:scale-95"
            title="Pop-out into separate window for OBS / streaming"
          >
            <ExternalLink className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-black/70 hover:bg-black/90 backdrop-blur-md border border-white/20 text-white transition-all cursor-pointer shadow-lg active:scale-95"
            title="Toggle Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-red-600/80 hover:bg-red-600 backdrop-blur-md border border-red-400 text-white transition-all cursor-pointer shadow-lg active:scale-95 ml-1"
              title="Close Player"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Control View Drawer (Slide-up or Overlay panel) */}
      {viewMode === 'control' && (
        <div className="h-[380px] bg-slate-950/95 backdrop-blur-xl border-t border-purple-500/30 p-5 overflow-y-auto z-30 transition-all text-left">
          <div className="max-w-6xl mx-auto space-y-5">
            {/* Header & Mode Switch */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Video className="w-5 h-5 text-purple-400" />
                <h3 className="text-base font-bold text-white tracking-wide">
                  Radio Station Video Visualizer Engine
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-900/60 text-purple-300 font-mono border border-purple-700/50">
                  BPM-Sync Speed Controller
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('stream')}
                  className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white transition-all cursor-pointer"
                >
                  Return to Stream View
                </button>
              </div>
            </div>

            {/* Grid 1: Google Drive Asset Fetcher & Manual Video Input */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Google Drive Connector */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Folder className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                      Google Drive Asset Streamer
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">Folder Link or ID</span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={driveFolderInput}
                    onChange={(e) => setDriveFolderInput(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/... or Folder ID"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="button"
                    onClick={() => loadDriveAssets()}
                    disabled={isLoadingDrive}
                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isLoadingDrive ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Scanning...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Load Assets</span>
                      </>
                    )}
                  </button>
                </div>

                {driveStatusMessage && (
                  <p className="text-[11px] font-mono text-purple-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />
                    <span>{driveStatusMessage}</span>
                  </p>
                )}
              </div>

              {/* Direct Stream URL / Custom Video */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Film className="w-4 h-4 text-purple-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                      Direct Video URL / MP4 Stream
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">HTTP / CDN / MP4</span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customVideoUrlInput}
                    onChange={(e) => setCustomVideoUrlInput(e.target.value)}
                    placeholder="https://example.com/visualizer-loop.mp4"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomUrl}
                    disabled={!customVideoUrlInput.trim()}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl text-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    Add Clip
                  </button>
                </div>
              </div>
            </div>

            {/* Grid 2: BPM Dynamic Sync & Speed Controllers */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Song BPM Control */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Current Song BPM
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-400">{songBpm} BPM</span>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="60"
                    max="200"
                    step="1"
                    value={songBpm}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setSongBpm(val);
                      broadcastState({ songBpm: val });
                    }}
                    className="flex-1 accent-amber-400 cursor-pointer"
                  />
                  <input
                    type="number"
                    min="40"
                    max="240"
                    value={songBpm}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 120;
                      setSongBpm(val);
                      broadcastState({ songBpm: val });
                    }}
                    className="w-16 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-center font-mono text-amber-400 font-bold"
                  />
                </div>
              </div>

              {/* Speed Multiplier & Override */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Manual Speed Factor
                  </span>
                  <span className="text-xs font-mono font-bold text-purple-400">{speedMultiplier.toFixed(2)}x</span>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0.5"
                    max="3.0"
                    step="0.05"
                    value={speedMultiplier}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setSpeedMultiplier(val);
                      broadcastState({ speedMultiplier: val });
                    }}
                    className="flex-1 accent-purple-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSpeedMultiplier(1.0);
                      broadcastState({ speedMultiplier: 1.0 });
                    }}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-[10px] font-bold rounded-lg transition-all"
                  >
                    Reset (1x)
                  </button>
                </div>
              </div>

              {/* Sync Behavior & HUD Toggles */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs text-slate-300 font-medium">Dynamic BPM Auto-Sync</span>
                  <input
                    type="checkbox"
                    checked={isAutoBpmSync}
                    onChange={(e) => {
                      setIsAutoBpmSync(e.target.checked);
                      broadcastState({ isAutoBpmSync: e.target.checked });
                    }}
                    className="w-4 h-4 accent-purple-500 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs text-slate-300 font-medium">Auto-Advance on Clip End</span>
                  <input
                    type="checkbox"
                    checked={autoAdvanceOnEnd}
                    onChange={(e) => setAutoAdvanceOnEnd(e.target.checked)}
                    className="w-4 h-4 accent-purple-500 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs text-slate-300 font-medium">Video Audio Muted</span>
                  <input
                    type="checkbox"
                    checked={isMuted}
                    onChange={(e) => setIsMuted(e.target.checked)}
                    className="w-4 h-4 accent-purple-500 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Playlist Queue */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Video Playlist Queue ({playlist.length} clips)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevClip}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                    title="Previous Clip"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying(p => !p)}
                    className="p-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleNextClip}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                    title="Next Clip"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {playlist.map((clip, idx) => {
                  const isActive = idx === currentIndex;
                  return (
                    <button
                      key={clip.id || idx}
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        broadcastState({ currentIndex: idx });
                      }}
                      className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-center gap-2.5 ${
                        isActive
                          ? 'bg-purple-900/60 border-purple-500 text-white ring-1 ring-purple-400'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                      }`}
                    >
                      <Film className={`w-4 h-4 shrink-0 ${isActive ? 'text-purple-400' : 'text-slate-600'}`} />
                      <div className="truncate flex-1">
                        <div className="text-xs font-bold truncate">{clip.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          Native: {clip.nativeBpm} BPM • {clip.source}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
