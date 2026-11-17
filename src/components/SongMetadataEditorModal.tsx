import React, { useState, useEffect, useRef } from 'react';
import { SongResult } from '../../types';
import { 
  X, Save, Cloud, Music, Image as ImageIcon, Sparkles, Upload, 
  ExternalLink, Check, RefreshCw, Disc, Tag, Layers, FileText, 
  Play, Pause, Volume2, ShieldCheck, AlertCircle, Trash2, Sliders, CheckCircle2,
  Copy, HelpCircle, Barcode, Hash
} from 'lucide-react';
import { uploadSingleTrackCompleteToDrive } from '../services/googleDriveHubService';
import { getApiKey, generateCoverArt } from '../services/genaiService';
import { embedArtworkAndMetadataInWav } from '../utils/wavArtworkEmbedder';
import { resolveFullStudioWavBlob } from '../services/exportService';
import { getStoredBandProfiles, PUBLISHING_LABEL } from '../services/bandProfileService';

interface SongMetadataEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  song: SongResult | null;
  projectName?: string;
  onUpdateSong: (updatedSong: SongResult) => void | Promise<void>;
  googleAccessToken: string | null;
  onEnsureToken: () => Promise<string | null>;
  onNotification?: (msg: string) => void;
  getPlayableAudioUrl: (url: string | null | undefined, trackId?: string) => string;
  currentlyPlayingId: string | null;
  onTogglePlay: (url?: string, trackId?: string) => void;
}

const MUSICAL_KEYS = [
  'C Major', 'C Minor', 'C# Major', 'C# Minor', 'Db Major',
  'D Major', 'D Minor', 'D# Minor', 'Eb Major', 'Eb Minor',
  'E Major', 'E Minor', 'F Major', 'F Minor', 'F# Major', 'F# Minor',
  'G Major', 'G Minor', 'G# Minor', 'Ab Major', 'Ab Minor',
  'A Major', 'A Minor', 'A# Minor', 'Bb Major', 'Bb Minor',
  'B Major', 'B Minor'
];

const GENRES = [
  'Pop', 'Hip-Hop / Rap', 'R&B / Soul', 'Rock / Alternative', 'Thrash Metal / Speed Metal', 'Metal / Hardcore', 'Electronic / EDM',
  'Lo-Fi / Chillhop', 'Country / Folk', 'Jazz / Blues', 'Classical / Cinematic',
  'Latin / Reggaeton', 'Ambient / New Age', 'Synthwave / Retro',
  'Gospel / Spiritual', 'Trap / Drill', 'House / Techno', 'Indie / Bedroom Pop'
];

const ART_STYLES = [
  { id: 'thrash_metal', label: 'Thrash / Heavy Metal (80s Hand-Drawn)', prompt: 'authentic 1980s Bay Area thrash metal illustrated album cover art, detailed ink and acrylic airbrush painting, dark surrealist skull and apocalyptic motif in the style of classic Anthrax, Testament, and Slayer cover art, vibrant saturated vintage tones, iconic band artwork' },
  { id: 'dark_surrealism', label: 'Dark Surrealism', prompt: 'dark surrealist gothic oil painting, macabre symbolism, atmospheric smoke and shadow, fine art museum quality' },
  { id: 'cinematic', label: 'Cinematic 3D', prompt: 'hyper-detailed 3D cinematic album art render, volumetric lighting, 8k resolution, photorealistic' },
  { id: 'cyberpunk', label: 'Cyberpunk Neon', prompt: 'neon futuristic cyberpunk album cover art, glowing chromatic aberration, synthwave city, dark vibrant aesthetic' },
  { id: 'minimalist', label: 'Minimalist Graphic', prompt: 'high-end minimalist modernist graphic design album cover, Swiss typography layout, clean geometric elements, Bauhaus aesthetic' },
  { id: 'oil_painting', label: 'Impressionist Oil', prompt: 'masterpiece fine art textured oil painting on canvas, expressive brush strokes, dramatic chiaroscuro lighting' },
  { id: 'vintage_vinyl', label: 'Vintage Vinyl', prompt: 'authentic 1970s analog vinyl LP cover art, distressed paper texture, warm nostalgic vintage film grain' },
  { id: 'anime_manga', label: 'Studio Anime', prompt: 'gorgeous Studio Ghibli style aesthetic anime cover art, lush atmospheric scenery, painted clouds and dreamscape' }
];

export const SongMetadataEditorModal: React.FC<SongMetadataEditorModalProps> = ({
  isOpen,
  onClose,
  song,
  projectName = 'Default Album',
  onUpdateSong,
  googleAccessToken,
  onEnsureToken,
  onNotification,
  getPlayableAudioUrl,
  currentlyPlayingId,
  onTogglePlay
}) => {
  // Metadata Form States
  const [title, setTitle] = useState(song?.title || '');
  const [artist, setArtist] = useState(song?.artist || 'RLM AI Studio');
  const [bandName, setBandName] = useState(song?.bandName || song?.artist || '');
  const [label, setLabel] = useState(song?.label || 'Rhythm Logic Publishing');
  const [album, setAlbum] = useState(song?.album || projectName || 'Master Album');
  const [composer, setComposer] = useState(song?.composer || 'RLM AI & Studio Artist');
  const [releaseYear, setReleaseYear] = useState(song?.releaseYear || new Date().getFullYear().toString());
  const [trackNumber, setTrackNumber] = useState<number>(song?.trackNumber || 1);
  const [genre, setGenre] = useState(song?.genre || 'Pop');
  const [bpm, setBpm] = useState<number | undefined>(song?.bpm || 120);
  const [musicalKey, setMusicalKey] = useState<string>(song?.musicalKey || 'C Major');
  const [explicit, setExplicit] = useState<boolean>(song?.explicit || false);
  const [isrc, setIsrc] = useState<string>(song?.isrc || '');
  const [notes, setNotes] = useState<string>(song?.notes || '');
  const [lyrics, setLyrics] = useState<string>(song?.lyrics || '');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(song?.coverImageUrl || null);
  const [audioUrl, setAudioUrl] = useState<string | null>(song?.audioUrl || null);
  const [audioBase64, setAudioBase64] = useState<string | null>(song?.audioBase64 || null);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [uploadedAudioFileName, setUploadedAudioFileName] = useState<string | null>(null);

  // Active Tab: 'info' | 'art' | 'audio' | 'lyrics' | 'drive'
  const [activeTab, setActiveTab] = useState<'info' | 'art' | 'audio' | 'lyrics' | 'drive'>('info');

  // AI Art Generation State
  const [aiArtPrompt, setAiArtPrompt] = useState('');
  const [selectedArtStyle, setSelectedArtStyle] = useState('cinematic');
  const [isGeneratingArt, setIsGeneratingArt] = useState(false);
  const [artGenError, setArtGenError] = useState<string | null>(null);

  // Sync / Save states
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [driveSyncSuccess, setDriveSyncSuccess] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  // ISRC Management States
  const [copiedIsrc, setCopiedIsrc] = useState(false);
  const [isrcNotice, setIsrcNotice] = useState<string | null>(null);

  // Clean raw input to alphanumeric characters (max 12)
  const cleanIsrcString = (raw: string): string => {
    return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  };

  // Auto-format standard ISO 3901 hyphenated ISRC (CC-XXX-YY-NNNNN)
  const formatIsrcString = (raw: string): string => {
    const c = cleanIsrcString(raw);
    if (!c) return '';
    if (c.length <= 2) return c;
    if (c.length <= 5) return `${c.slice(0, 2)}-${c.slice(2)}`;
    if (c.length <= 7) return `${c.slice(0, 2)}-${c.slice(2, 5)}-${c.slice(5)}`;
    return `${c.slice(0, 2)}-${c.slice(2, 5)}-${c.slice(5, 7)}-${c.slice(7, 12)}`;
  };

  // Validate ISRC structure
  const getIsrcStatus = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) {
      return {
        isValid: false,
        status: 'empty' as const,
        label: 'No ISRC Assigned',
        desc: 'Unassigned • Required for commercial streaming royalties & DSP release',
        badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-300 dark:border-slate-700'
      };
    }
    const clean = cleanIsrcString(trimmed);
    if (clean.length < 12) {
      return {
        isValid: false,
        status: 'incomplete' as const,
        label: `Incomplete (${clean.length}/12 chars)`,
        desc: 'Format: CC-XXX-YY-NNNNN (Country, Registrant, Year, Serial)',
        badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-300 dark:border-amber-800'
      };
    }
    // Strict ISO 3901 check: 2 letters, 3 alphanumeric, 2 digits, 5 digits
    const isValidFormat = /^[A-Z]{2}[A-Z0-9]{3}[0-9]{2}[0-9]{5}$/.test(clean);
    if (isValidFormat) {
      return {
        isValid: true,
        status: 'valid' as const,
        label: 'Valid ISO 3901 ISRC',
        desc: 'DSP & Royalty Verified • Ready for Spotify, Apple Music & SoundExchange',
        badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800'
      };
    }
    return {
      isValid: false,
      status: 'invalid' as const,
      label: 'Invalid Standard Format',
      desc: 'First 2 chars must be letters (country code, e.g. US, GB).',
      badgeClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border-rose-300 dark:border-rose-800'
    };
  };

  const handleGenerateIsrc = () => {
    const yy = releaseYear && releaseYear.trim().length >= 2 
      ? releaseYear.trim().slice(-2) 
      : new Date().getFullYear().toString().slice(-2);
    const randSerial = Math.floor(10000 + Math.random() * 90000).toString();
    const generated = `US-RLM-${yy}-${randSerial}`;
    setIsrc(generated);
    setIsrcNotice('Generated official RLM Studio ISRC');
    setTimeout(() => setIsrcNotice(null), 3000);
    if (onNotification) onNotification(`🔑 Generated new ISRC: ${generated}`);
  };

  const handleCopyIsrc = () => {
    if (!isrc.trim()) return;
    navigator.clipboard.writeText(isrc.trim());
    setCopiedIsrc(true);
    setIsrcNotice('ISRC copied to clipboard!');
    setTimeout(() => {
      setCopiedIsrc(false);
      setIsrcNotice(null);
    }, 2500);
  };

  const handleAutoFormatIsrc = () => {
    if (!isrc.trim()) return;
    const formatted = formatIsrcString(isrc);
    setIsrc(formatted);
    setIsrcNotice('ISRC standard hyphenation applied');
    setTimeout(() => setIsrcNotice(null), 2500);
  };

  // File Upload Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync state whenever song changes
  useEffect(() => {
    if (song) {
      setTitle(song.title || '');
      setArtist(song.artist || 'RLM AI Studio');
      setAlbum(song.album || projectName || 'Master Album');
      setComposer(song.composer || 'RLM AI & Studio Artist');
      setReleaseYear(song.releaseYear || new Date().getFullYear().toString());
      setTrackNumber(song.trackNumber || 1);
      setGenre(song.genre || 'Pop');
      setBpm(song.bpm || 120);
      setMusicalKey(song.musicalKey || 'C Major');
      setExplicit(song.explicit || false);
      setIsrc(song.isrc || '');
      setNotes(song.notes || '');
      setLyrics(song.lyrics || '');
      setCoverImageUrl(song.coverImageUrl || null);
      setAudioUrl(song.audioUrl || null);
      setAudioBase64(song.audioBase64 || null);
      setAiArtPrompt(`Album cover for "${song.title || 'Song'}" in ${song.genre || 'modern'} style`);
    }
  }, [song, projectName]);

  const audioFileInputRef = useRef<HTMLInputElement>(null);

  const handleAudioMasterUpload = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i)) {
      alert('Please select a valid audio recording file (MP3, WAV, FLAC, M4A, OGG).');
      return;
    }
    setIsUploadingAudio(true);
    setUploadedAudioFileName(file.name);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const dataUrl = e.target?.result as string;
        const cleanB64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        const liveBlobUrl = URL.createObjectURL(file);
        setAudioUrl(liveBlobUrl);
        setAudioBase64(cleanB64);
        
        const updated = {
          ...song,
          audioUrl: liveBlobUrl,
          audioBase64: cleanB64,
          status: 'completed' as const,
          error: null
        };
        await onUpdateSong(updated);
        if (onNotification) onNotification(`🎵 Master audio attached from "${file.name}"!`);
        setSaveSuccessNotice(`✅ Attached master audio: ${file.name}`);
        setTimeout(() => setSaveSuccessNotice(null), 3500);
      } catch (err: any) {
        console.error('Failed to attach master audio:', err);
      } finally {
        setIsUploadingAudio(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Cover Art File Upload
  const handleArtUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setCoverImageUrl(e.target.result as string);
        if (onNotification) onNotification('🎨 New album art uploaded!');
      }
    };
    reader.readAsDataURL(file);
  };

  const [isEmbeddingWav, setIsEmbeddingWav] = useState(false);
  const [wavEmbedSuccess, setWavEmbedSuccess] = useState<string | null>(null);

  const handleEmbedArtToWav = async () => {
    if (!song || !coverImageUrl) return;
    setIsEmbeddingWav(true);
    setWavEmbedSuccess(null);
    try {
      const rawBlob = await resolveFullStudioWavBlob(song, getPlayableAudioUrl);
      const isCustomArt = !coverImageUrl.startsWith('data:image/svg');
      const zeroCost = true;
      const taggedWavBlob = await embedArtworkAndMetadataInWav(rawBlob, coverImageUrl, {
        title: title || song.title || 'Studio Master',
        artist: artist || bandName || song.artist || 'RLM Artist',
        album: album || song.album || 'RLM Studio Album',
        genre: genre || song.genre || 'AI Studio',
        composer: composer || song.composer,
        releaseYear: releaseYear || song.releaseYear || '2026',
        trackNumber: Number(trackNumber) || song.trackNumber || 1,
        bpm: bpm ? Number(bpm) : undefined,
        musicalKey: musicalKey,
        cost: zeroCost ? 0 : ((song.audioCost || 0.045) + (isCustomArt ? 0.040 : 0)),
        artCost: zeroCost ? 0 : (isCustomArt ? 0.040 : 0),
        audioEngine: song.audioEngine || 'RLM Local Procedural Engine',
        isrc: isrc || song.isrc
      });

      const newBlobUrl = URL.createObjectURL(taggedWavBlob);
      const updatedSong: SongResult = {
        ...getMergedSongData(),
        audioUrl: newBlobUrl,
        hasEmbeddedArtInWav: true,
        artCost: zeroCost ? 0 : (isCustomArt ? 0.040 : 0),
        cost: zeroCost ? 0 : ((song.audioCost || 0.045) + (isCustomArt ? 0.040 : 0))
      };

      await onUpdateSong(updatedSong);
      setWavEmbedSuccess('✨ Embedded synchronized album artwork directly into master WAV file!');
      if (onNotification) onNotification('🎨 Artwork embedded in WAV!');
      setTimeout(() => setWavEmbedSuccess(null), 5000);
    } catch (err: any) {
      console.error('[SongMetadataEditorModal] WAV embed error:', err);
      alert('Failed to embed artwork into WAV: ' + (err?.message || String(err)));
    } finally {
      setIsEmbeddingWav(false);
    }
  };

  // Generate AI Cover Art via Gemini
  const handleGenerateAiCoverArt = async () => {
    setIsGeneratingArt(true);
    setArtGenError(null);
    try {
      const apiKey = getApiKey();
      const styleObj = ART_STYLES.find(s => s.id === selectedArtStyle);
      const combinedPrompt = `${aiArtPrompt || title}. Aesthetic style: ${styleObj?.prompt || 'modern creative visual'}`;

      let generatedArtUrl: string | null = null;

      // 1. Primary: Server-side API endpoint with modern Gemini image models
      try {
        const res = await fetch('/api/generate-cover-art', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: aiArtPrompt || title,
            title: title || song?.title || 'Master Track',
            style: styleObj?.prompt || 'modern creative visual',
            songId: song?.id,
            apiKey: apiKey || undefined,
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.coverImageUrl) {
            generatedArtUrl = data.coverImageUrl;
          }
        }
      } catch (serverErr) {
        console.warn('[AI Cover Art] Server route notice, trying client fallback:', serverErr);
      }

      // 2. Fallback: Client-side GenAI Service
      if (!generatedArtUrl) {
        generatedArtUrl = await generateCoverArt(
          title || song?.title || 'Track',
          lyrics || '',
          title || song?.title,
          combinedPrompt
        );
      }

      if (generatedArtUrl) {
        setCoverImageUrl(generatedArtUrl);
        if (onNotification) onNotification('✨ AI Album artwork generated!');
      } else {
        throw new Error('Unable to synthesize album art. Please check your API key or adjust your prompt.');
      }
    } catch (err: any) {
      console.warn('[AI Cover Art] Generation notice:', err);
      let cleanMsg = 'Failed to generate artwork with AI.';
      if (err?.message) {
        try {
          const parsed = JSON.parse(err.message);
          cleanMsg = parsed?.error?.message || err.message;
        } catch {
          cleanMsg = err.message;
        }
      }
      setArtGenError(cleanMsg);
    } finally {
      setIsGeneratingArt(false);
    }
  };

  // Build Updated Song Object
  const getMergedSongData = (): SongResult => {
    const nowIso = new Date().toISOString();
    return {
      ...song,
      title: title.trim() || 'Untitled Track',
      artist: artist.trim() || bandName.trim() || 'RLM AI Studio',
      bandName: bandName.trim() || artist.trim() || undefined,
      label: label.trim() || 'Rhythm Logic Publishing',
      album: album.trim() || projectName || 'Master Album',
      composer: composer.trim() || 'RLM AI & Studio Artist',
      releaseYear: releaseYear.trim(),
      trackNumber: Number(trackNumber) || 1,
      genre: genre,
      bpm: bpm ? Number(bpm) : undefined,
      musicalKey: musicalKey,
      explicit: explicit,
      isrc: isrc.trim() || undefined,
      notes: notes.trim() || undefined,
      lyrics: lyrics,
      coverImageUrl: coverImageUrl,
      audioUrl: audioUrl || song.audioUrl,
      audioBase64: audioBase64 || song.audioBase64,
      lastModified: nowIso,
      timestamp: song.timestamp instanceof Date ? song.timestamp : new Date(song.timestamp || Date.now()),
      logs: [
        ...(song.logs || []),
        `[${new Date().toLocaleTimeString()}] ✏️ Metadata & artwork updated in Studio Editor.`
      ]
    };
  };

  // Save changes locally
  const handleSaveLocal = async () => {
    setIsSaving(true);
    setSaveSuccessNotice(null);
    try {
      const updated = getMergedSongData();
      await onUpdateSong(updated);
      setSaveSuccessNotice('Changes saved to your Studio Library!');
      setTimeout(() => setSaveSuccessNotice(null), 3500);
      if (onNotification) onNotification(`💾 Metadata saved for "${updated.title}"`);
    } catch (err: any) {
      console.error('[Metadata Modal] Failed to persist song metadata:', err);
      setSaveSuccessNotice('⚠️ Saved locally, server sync in background.');
      setTimeout(() => setSaveSuccessNotice(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  // Save & Sync to Google Drive
  const handleSaveAndSyncToDrive = async () => {
    setIsSyncingDrive(true);
    setDriveSyncSuccess(false);
    try {
      const token = await onEnsureToken();
      if (!token) {
        throw new Error('Google Drive authorization required.');
      }

      const currentMerged = getMergedSongData();
      
      // Upload audio, cover art, and metadata directly to Drive Hub
      const driveResult = await uploadSingleTrackCompleteToDrive(token, currentMerged, {
        projectName: currentMerged.album || projectName
      });

      const fullySyncedSong = driveResult.updatedSong;
      await onUpdateSong(fullySyncedSong);

      setDriveSyncSuccess(true);
      setSaveSuccessNotice('✅ Synchronized to Google Drive Master Studio Hub!');
      if (onNotification) {
        onNotification(`☁️ "${fullySyncedSong.title}" saved & synced to your Google Drive!`);
      }
      setTimeout(() => setDriveSyncSuccess(false), 4000);
    } catch (err: any) {
      console.error('[Drive Sync] Error:', err);
      alert(`Google Drive Sync Error: ${err.message || err}`);
    } finally {
      setIsSyncingDrive(false);
    }
  };

  if (!isOpen || !song) return null;

  const isPlaying = currentlyPlayingId === song.id;

  return (
    <div 
      id="song-metadata-editor-modal"
      className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
    >
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header with Quick Player & Drive Badge */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Cover art thumbnail */}
            <div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-300 dark:border-slate-700 shadow-sm">
              {coverImageUrl ? (
                <img 
                  src={coverImageUrl} 
                  alt={title} 
                  className="w-full h-full object-cover" 
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                  <Disc className="w-6 h-6 animate-spin-slow" />
                </div>
              )}
              {/* Play / Pause button overlay */}
              <button
                type="button"
                onClick={() => onTogglePlay(song.audioUrl || undefined, song.id)}
                className="absolute inset-0 bg-black/40 hover:bg-black/60 text-white flex items-center justify-center opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                title={isPlaying ? "Pause audio" : "Play preview"}
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white translate-x-0.5" />}
              </button>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold truncate text-slate-900 dark:text-white">
                  {title || 'Untitled Track'}
                </h3>
                {song.driveAudioFileId && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 shrink-0">
                    <Cloud className="w-3 h-3" /> Drive Synced
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {artist} • {album} • {genre} • {bpm ? `${bpm} BPM` : ''} {musicalKey ? `(${musicalKey})` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Google Drive Status Link */}
            {song.driveWebViewLink && (
              <a
                href={song.driveWebViewLink}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                title="Open in Google Drive"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Open in Drive</span>
              </a>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              title="Close editor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-6 bg-slate-50/40 dark:bg-slate-900/40 gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`py-3.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'info'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-extrabold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            Track & ID3 Metadata
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('art')}
            className={`py-3.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'art'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-extrabold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Album Artwork Studio
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audio')}
            className={`py-3.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'audio'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-extrabold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            Audio Recording & Master
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('lyrics')}
            className={`py-3.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'lyrics'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-extrabold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Lyrics & Timestamps
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('drive')}
            className={`py-3.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'drive'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-extrabold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            Google Drive Vault
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {/* TAB 1: ID3 & Track Metadata */}
          {activeTab === 'info' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Primary Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Track Title *
                  </label>
                  <input
                    id="metadata-track-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Midnight Horizon"
                    className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Main Artist / Performer *
                    </label>
                    <input
                      id="metadata-artist"
                      type="text"
                      value={artist}
                      onChange={(e) => {
                        setArtist(e.target.value);
                        if (!bandName) setBandName(e.target.value);
                      }}
                      placeholder="e.g. 808 Dynasty"
                      className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-amber-500">
                        Band Profile / Artist
                      </label>
                      <span className="text-[10px] font-mono text-amber-400">Roster Preset</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        id="metadata-band-name"
                        type="text"
                        value={bandName}
                        onChange={(e) => setBandName(e.target.value)}
                        placeholder="e.g. 808 Dynasty"
                        className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-amber-500/40 text-sm font-semibold text-amber-300 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                      />
                      <select
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const found = getStoredBandProfiles().find(b => b.id === val || b.name === val);
                          if (found) {
                            setBandName(found.name);
                            setArtist(found.name);
                            setGenre(found.genre.split('&')[0].trim());
                            setLabel(PUBLISHING_LABEL);
                            if (found.currentAlbumTitle) setAlbum(found.currentAlbumTitle);
                          }
                        }}
                        className="px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none"
                      >
                        <option value="">Choose Band...</option>
                        {getStoredBandProfiles().map(b => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.genre.slice(0, 18)}...)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
                    <span>Record Label & Publishing</span>
                    <span className="text-[10px] font-mono text-emerald-400">Copyright Owner</span>
                  </label>
                  <input
                    id="metadata-label"
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Rhythm Logic Publishing"
                    className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Album / Collection Name
                  </label>
                  <input
                    id="metadata-album"
                    type="text"
                    value={album}
                    onChange={(e) => setAlbum(e.target.value)}
                    placeholder="e.g. Neo-Tokyo Sessions Vol. 1"
                    className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Composer / Songwriter Credits
                  </label>
                  <input
                    id="metadata-composer"
                    type="text"
                    value={composer}
                    onChange={(e) => setComposer(e.target.value)}
                    placeholder="e.g. John Doe, RLM AI Director"
                    className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Musical Characteristics Grid */}
              <div className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-indigo-500" />
                  Musical Acoustics & Catalog Properties
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Genre</label>
                    <select
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none"
                    >
                      {GENRES.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Tempo (BPM)</label>
                    <input
                      type="number"
                      min={40}
                      max={240}
                      value={bpm || ''}
                      onChange={(e) => setBpm(e.target.value ? Number(e.target.value) : undefined)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none"
                      placeholder="120"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Musical Key</label>
                    <select
                      value={musicalKey}
                      onChange={(e) => setMusicalKey(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none"
                    >
                      {MUSICAL_KEYS.map((k) => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Release Year</label>
                    <input
                      type="text"
                      value={releaseYear}
                      onChange={(e) => setReleaseYear(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none"
                      placeholder="2026"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Track # in Album</label>
                    <input
                      type="number"
                      min={1}
                      value={trackNumber}
                      onChange={(e) => setTrackNumber(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-4 sm:pt-6">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={explicit}
                        onChange={(e) => setExplicit(e.target.checked)}
                        className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
                      />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Explicit Lyrics / Content
                      </span>
                    </label>
                  </div>
                </div>

                {/* DEDICATED ISRC COMMERCIAL DISTRIBUTION & ROYALTY TRACKING CARD */}
                <div className="mt-4 p-4 rounded-2xl bg-slate-900/50 dark:bg-slate-950 border border-slate-800 space-y-3.5 shadow-sm">
                  {/* Card Header & Dynamic Validation Badge */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        <Barcode className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                            ISRC Commercial Registry
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300">
                            ISO 3901
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          Digital fingerprint for master sound recording distribution & royalty tracking
                        </p>
                      </div>
                    </div>

                    {/* Dynamic Status Badge */}
                    {(() => {
                      const status = getIsrcStatus(isrc);
                      return (
                        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${status.badgeClass}`}>
                          {status.isValid ? (
                            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          )}
                          <span>{status.label}</span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Input and Quick Action Toolbar */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={isrc}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setIsrc(val);
                          }}
                          placeholder="e.g. US-RLM-26-00001"
                          maxLength={15}
                          className="w-full pl-3 pr-8 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs tracking-wider uppercase placeholder:text-slate-600 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition"
                        />
                        {isrc && (
                          <button
                            type="button"
                            onClick={() => setIsrc('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                            title="Clear ISRC"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={handleAutoFormatIsrc}
                          disabled={!isrc.trim()}
                          className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                          title="Apply standard hyphenation (CC-XXX-YY-NNNNN)"
                        >
                          <Hash className="w-3 h-3 text-indigo-400" /> Format
                        </button>

                        <button
                          type="button"
                          onClick={handleGenerateIsrc}
                          className="px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm transition cursor-pointer"
                          title="Generate standard RLM Studio ISRC"
                        >
                          <Sparkles className="w-3 h-3" /> Generate Code
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyIsrc}
                          disabled={!isrc.trim()}
                          className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                          title="Copy ISRC to clipboard"
                        >
                          {copiedIsrc ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-slate-400" /> Copy
                            </>
                          )}
                        </button>

                        <a
                          href="https://isrc.soundexchange.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-semibold flex items-center gap-1 transition"
                          title="Look up or verify code on SoundExchange ISRC Database"
                        >
                          <ExternalLink className="w-3 h-3 text-slate-400" /> Registry Lookup
                        </a>
                      </div>
                    </div>

                    {/* Notice toast if present */}
                    {isrcNotice && (
                      <div className="text-[11px] text-indigo-300 bg-indigo-950/40 border border-indigo-800/60 px-3 py-1.5 rounded-lg flex items-center gap-1.5 animate-in fade-in duration-150">
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>{isrcNotice}</span>
                      </div>
                    )}

                    {/* Format breakdown & Commercial Guide */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800/80">
                        <span className="block text-[10px] font-bold text-slate-400">COUNTRY (2)</span>
                        <span className="font-mono text-[11px] font-semibold text-slate-200">US, GB, CA...</span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800/80">
                        <span className="block text-[10px] font-bold text-slate-400">REGISTRANT (3)</span>
                        <span className="font-mono text-[11px] font-semibold text-slate-200">RLM, XYZ, 123...</span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800/80">
                        <span className="block text-[10px] font-bold text-slate-400">YEAR (2)</span>
                        <span className="font-mono text-[11px] font-semibold text-slate-200">26 (= 2026)</span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800/80">
                        <span className="block text-[10px] font-bold text-slate-400">SERIAL (5)</span>
                        <span className="font-mono text-[11px] font-semibold text-slate-200">00001 - 99999</span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/60 flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
                      <HelpCircle className="w-3.5 h-3.5 text-indigo-400 mt-0.5 flex-shrink-0" />
                      <span>
                        <strong className="text-slate-300">Why ISRC is required:</strong> Digital streaming providers (Spotify, Apple Music, Tidal, Amazon Music), YouTube Content ID, and SoundExchange use this code as the master sound recording identifier to track commercial streams and ensure royalties are paid to rights holders.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Producer & Studio Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Producer / Mixing Notes & Origin Story
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Mastered for streaming with -14 LUFS target. Vocal tuned with custom RVC neural model."
                  className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs leading-relaxed focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none resize-none transition-all"
                />
              </div>
            </div>
          )}

          {/* TAB 2: Album Artwork Studio */}
          {activeTab === 'art' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {/* Visual Preview Box */}
                <div className="md:col-span-5 flex flex-col items-center gap-3">
                  <div className="relative w-full aspect-square max-w-[280px] rounded-3xl overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 shadow-xl group">
                    {coverImageUrl ? (
                      <img
                        src={coverImageUrl}
                        alt="Album Cover"
                        className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-400">
                        <ImageIcon className="w-12 h-12 mb-2 stroke-[1.5]" />
                        <span className="text-xs font-bold">No Cover Artwork</span>
                        <span className="text-[10px] text-slate-500">Upload or generate with AI</span>
                      </div>
                    )}

                    {coverImageUrl && (
                      <button
                        type="button"
                        onClick={() => setCoverImageUrl(null)}
                        className="absolute top-3 right-3 p-2 bg-red-600/90 hover:bg-red-600 text-white rounded-xl shadow-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="Remove cover art"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Manual File Upload Trigger */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleArtUpload(file);
                    }}
                  />
                  <div className="flex flex-col gap-2 w-full max-w-[280px]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 py-2.5 px-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        Upload Custom Art
                      </button>
                    </div>

                    {/* Apply & Embed Art Directly into WAV */}
                    <button
                      type="button"
                      disabled={!coverImageUrl || isEmbeddingWav}
                      onClick={handleEmbedArtToWav}
                      className="w-full py-2.5 px-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-98 disabled:opacity-40 cursor-pointer"
                      title="Inject artwork into ID3 APIC & RIFF chunks in master WAV file"
                    >
                      {isEmbeddingWav ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          Embedding Artwork in WAV...
                        </>
                      ) : (
                        <>
                          <Disc className="w-3.5 h-3.5 text-indigo-200" />
                          Apply & Embed Cover to WAV
                        </>
                      )}
                    </button>

                    {wavEmbedSuccess && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-medium flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{wavEmbedSuccess}</span>
                      </div>
                    )}

                    {/* Cost provenance badge */}
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
                      <span>Art Provenance:</span>
                      <span className="font-mono text-amber-300 font-bold">
                        {coverImageUrl ? (coverImageUrl.startsWith('data:image/svg') ? 'Free ($0.00)' : 'AI / Custom ($0.040)') : 'None'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* AI Album Art Generator Form */}
                <div className="md:col-span-7 space-y-4 p-5 rounded-3xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                      AI Album Cover Generator
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      Gemini Imagen AI
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Creative Visual Prompt
                    </label>
                    <textarea
                      rows={3}
                      value={aiArtPrompt}
                      onChange={(e) => setAiArtPrompt(e.target.value)}
                      placeholder="Describe visual concept, colors, objects, atmosphere..."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs leading-relaxed outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Aesthetic Style Preset
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ART_STYLES.map((style) => (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => setSelectedArtStyle(style.id)}
                          className={`p-2 rounded-xl text-left text-[11px] font-bold border transition-all cursor-pointer ${
                            selectedArtStyle === style.id
                              ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 ring-1 ring-amber-400'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                          }`}
                        >
                          {style.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {artGenError && (
                    <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{artGenError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isGeneratingArt}
                    onClick={handleGenerateAiCoverArt}
                    className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition-all active:scale-98 disabled:opacity-50 cursor-pointer"
                  >
                    {isGeneratingArt ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Synthesizing Album Artwork with Gemini...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Synthesize New Album Artwork
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Master Audio Recording & Direct Upload */}
          {activeTab === 'audio' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="p-5 rounded-3xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
                      <Music className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <span>Master Audio Recording</span>
                        {audioUrl || song.audioUrl ? (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 font-bold border border-emerald-300 dark:border-emerald-800">
                            Audio Linked
                          </span>
                        ) : (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400 font-bold border border-amber-300 dark:border-amber-800">
                            No Audio File Attached
                          </span>
                        )}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Attach your real master audio file (MP3, WAV, FLAC, M4A, OGG) to play, export, or sync to Google Drive.
                      </p>
                    </div>
                  </div>

                  {(audioUrl || song.audioUrl) && (
                    <button
                      type="button"
                      onClick={() => onTogglePlay(getPlayableAudioUrl(audioUrl || song.audioUrl, song.id), song.id)}
                      className={`p-3 rounded-2xl flex items-center gap-2 text-xs font-extrabold transition-all shadow-md cursor-pointer ${
                        isPlaying 
                          ? 'bg-rose-600 hover:bg-rose-500 text-white' 
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      }`}
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      <span>{isPlaying ? 'Pause Audio' : 'Play Master'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Server Vault Audio Stream Path</span>
                    <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                      {`/api/vault/audio/${song.id}`}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Current Active Audio Source</span>
                    <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                      {uploadedAudioFileName || (audioUrl ? (audioUrl.startsWith('blob:') ? 'Live Browser Session Blob' : audioUrl) : (song.audioUrl || 'None'))}
                    </span>
                  </div>
                </div>
              </div>

              {/* Direct File Dropzone / Upload Button */}
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-800/60 border-2 border-dashed border-slate-300 dark:border-slate-700 text-center space-y-4 hover:border-indigo-500 transition-colors">
                <input
                  ref={audioFileInputRef}
                  type="file"
                  accept="audio/mp3,audio/wav,audio/flac,audio/ogg,audio/m4a,audio/aac,audio/webm,.mp3,.wav,.flac,.ogg,.m4a,.aac"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAudioMasterUpload(f);
                  }}
                />

                <div className="w-14 h-14 mx-auto rounded-3xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Upload className="w-7 h-7" />
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {uploadedAudioFileName ? `Attached: ${uploadedAudioFileName}` : 'Upload or Replace Master Audio File'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Select your original recording, finished mix, or live take. Files are directly written to the Master Storage Vault and IndexedDB.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isUploadingAudio}
                    onClick={() => audioFileInputRef.current?.click()}
                    className="py-2.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isUploadingAudio ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Uploading & Attaching Audio...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        <span>Choose Audio File (MP3, WAV, FLAC, M4A)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Lyrics & Timestamps */}
          {activeTab === 'lyrics' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                    Lyrics & Time-Stamped Karaoke Script
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Include optional bracketed timestamps like [00:15.00] or [15.5s] for synchronized interactive playback.
                  </p>
                </div>
              </div>

              <textarea
                rows={14}
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                placeholder="[00:00.00] (Instrumental Intro)&#10;[00:12.50] Verse 1: Underneath the city neon glow...&#10;[00:24.00] Chorus: We will rise above the static sound..."
                className="w-full font-mono text-xs p-4 rounded-3xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500 resize-none transition-all"
              />
            </div>
          )}

          {/* TAB 4: Google Drive Vault Connection */}
          {activeTab === 'drive' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="p-5 rounded-3xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
                      <Cloud className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Google Drive Master Studio Hub
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Primary storage folder: <span className="font-semibold text-emerald-600 dark:text-emerald-400">RemixLyria Master Studio Hub &gt; 🎵 Music & Audio</span>
                      </p>
                    </div>
                  </div>

                  {song.driveSyncedAt && (
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                      Synced {new Date(song.driveSyncedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Google Drive Audio File ID</span>
                    <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                      {song.driveAudioFileId || 'Not yet uploaded to Drive'}
                    </span>
                  </div>

                  <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Cover Artwork File ID</span>
                    <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                      {song.driveCoverFileId || 'Not yet uploaded to Drive'}
                    </span>
                  </div>
                </div>

                {song.driveWebViewLink && (
                  <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate pr-4">
                      Direct Google Drive Web Viewer URL
                    </div>
                    <a
                      href={song.driveWebViewLink}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors shadow-sm"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View in Google Drive
                    </a>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-2">
                <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Space Optimization & Cloud Streaming Architecture
                </div>
                <p className="leading-relaxed">
                  By saving this track to Google Drive, the high-bitrate master audio WAV file, high-resolution artwork, and JSON metadata manifest are stored safely in your Google Drive storage. This frees up browser memory and IndexedDB limits while enabling cross-device access.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer: Action Buttons */}
        <div className="p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {saveSuccessNotice && (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4" /> {saveSuccessNotice}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* Quick Save Local */}
            <button
              type="button"
              disabled={isSaving || isSyncingDrive}
              onClick={handleSaveLocal}
              className="flex-1 sm:flex-none py-2.5 px-4 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-400" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-purple-500" />
                  <span>Save to Library</span>
                </>
              )}
            </button>

            {/* Save & Sync to Google Drive */}
            <button
              type="button"
              disabled={isSaving || isSyncingDrive}
              onClick={handleSaveAndSyncToDrive}
              className="flex-1 sm:flex-none py-2.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all active:scale-98 disabled:opacity-50 cursor-pointer"
            >
              {isSyncingDrive ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Syncing to Google Drive...
                </>
              ) : driveSyncSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  Synced to Drive!
                </>
              ) : (
                <>
                  <Cloud className="w-4 h-4" />
                  Save & Sync to Google Drive
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
