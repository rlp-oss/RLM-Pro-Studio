import React, { useState, useEffect, useRef } from 'react';
import { 
  Clapperboard, Download, Globe, X, Edit3, Zap, Sparkles, Clock, 
  RotateCcw, Maximize2, Minimize2, Move, GripHorizontal, Play, Pause, 
  Plus, Trash2, Check, ArrowRight, Mic, ChevronDown, ChevronUp, Layers, 
  FileText, Sliders, RefreshCw, Volume2, ShieldCheck, Film, HelpCircle,
  AlignLeft, AlignCenter, AlignRight, ArrowDown, ArrowUp, Scissors,
  Music2, Wand2, Disc, Eye, CheckCircle2, AlertCircle
} from 'lucide-react';
import { SongResult } from '../../types';
import { InteractiveLyrics } from './InteractiveLyrics';
import { cleanLyricsForDisplay, addKaraokeBackslashes, removeKaraokeBackslashes, parseTimedLyrics } from '../utils/lyricsUtils';
import { LyricBoxPlacement, LYRIC_PLACEMENT_PRESETS } from '../types/lyricsLayout';
import { transcribeSongVocals } from '../services/vocalLyricsService';
import { extractStemsFromAudio, StemSeparationResult, downloadStemFile } from '../utils/audioStemSeparator';
import { createAudioUrlFromBase64 } from '../utils/audioUtils';

export interface VideoPreviewModalData {
  url: string;
  blob?: Blob;
  fileName: string;
  title: string;
  withLyrics: boolean;
  songResult: SongResult;
  aspectRatio?: '16:9' | '9:16' | '1:1';
}

interface KaraokeVideoPreviewModalProps {
  data: VideoPreviewModalData;
  onClose: () => void;
  onUpdateLyrics: (trackId: string, newLyrics: string) => void;
  onReRenderVideo: (
    track: SongResult, 
    withLyrics: boolean,
    options?: { lyricPlacement?: LyricBoxPlacement; isKaraokeStemMode?: boolean }
  ) => Promise<void>;
  onUploadToDrive: (track: SongResult) => void;
  onOpenDirectorStudio: (trackId: string) => void;
  isEncoding?: boolean;
  encodingProgress?: number;
}

interface ParsedLyricLine {
  id: string;
  time: number | null; // seconds
  text: string;
  section?: string;
  isSectionHeader?: boolean;
  rawOriginal: string;
}

export const KaraokeVideoPreviewModal: React.FC<KaraokeVideoPreviewModalProps> = ({
  data,
  onClose,
  onUpdateLyrics,
  onReRenderVideo,
  onUploadToDrive,
  onOpenDirectorStudio,
  isEncoding = false,
  encodingProgress = 0
}) => {
  const [activeTab, setActiveTab] = useState<'quick-edit' | 'placement' | 'stems' | 'full-syncer' | 'preview'>('quick-edit');
  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [isPipMode, setIsPipMode] = useState<boolean>(false);

  // Dragging / Movable window state
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; startX: number; startY: number }>({ mouseX: 0, mouseY: 0, startX: 0, startY: 0 });
  const modalRef = useRef<HTMLDivElement>(null);

  // Video playback & timing state
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const [videoCurrentTime, setVideoCurrentTime] = useState<number>(0);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(false);

  // Quick edit lyrics state
  const [editableLyrics, setEditableLyrics] = useState<string>(data.songResult.lyrics || '');
  const [parsedLines, setParsedLines] = useState<ParsedLyricLine[]>([]);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);
  const [activeHighlightedLineIndex, setActiveHighlightedLineIndex] = useState<number | null>(null);

  // Drag-and-drop lyric text box placement state
  const [lyricPlacement, setLyricPlacement] = useState<LyricBoxPlacement>(LYRIC_PLACEMENT_PRESETS.bottom);
  const [isDraggingPlacement, setIsDraggingPlacement] = useState<boolean>(false);
  const placementDragStartRef = useRef<{ mouseX: number; mouseY: number; initialX: number; initialY: number }>({
    mouseX: 0,
    mouseY: 0,
    initialX: 50,
    initialY: 82
  });

  // AI Vocal Analysis & Extraction state
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [transcribeStatus, setTranscribeStatus] = useState<string | null>(null);
  const [transcriptionConfidence, setTranscriptionConfidence] = useState<number | null>(null);

  // Stem Separation & Vocal Removal state
  const [isSeparatingStems, setIsSeparatingStems] = useState<boolean>(false);
  const [stemResult, setStemResult] = useState<StemSeparationResult | null>(null);
  const [activeStemAudition, setActiveStemAudition] = useState<'mix' | 'karaoke' | 'vocals'>('mix');
  const stemAudioRef = useRef<HTMLAudioElement | null>(null);

  // Format seconds to mm:ss.ss
  const formatTimestamp = (sec: number | null): string => {
    if (sec === null || isNaN(sec) || sec < 0) return '--:--.--';
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(2);
    return `${m}:${parseFloat(s) < 10 ? '0' : ''}${s}`;
  };

  // Convert raw string lyrics into structured editable lines
  const parseRawToLines = (raw: string): ParsedLyricLine[] => {
    if (!raw) return [];
    const lines = raw.split('\n');
    const result: ParsedLyricLine[] = [];

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed && trimmed !== '') return;
      if (trimmed.startsWith('[[') && trimmed.endsWith(']]')) return;

      // Section header detection
      const secMatch = trimmed.match(/^\[(Intro|Verse\s*\d*|Pre-Chorus\s*\d*|Chorus\s*\d*|Hook\s*\d*|Bridge\s*\d*|Guitar Solo|Solo|Outro|Breakdown|Drop|Instrumental)\]/i);
      if (secMatch) {
        const tsMatch = trimmed.match(/\[(\d+):(\d{2}(?:\.\d+)?)\]/) || trimmed.match(/\[(\d+\.?\d*)\]/);
        let time: number | null = null;
        if (tsMatch) {
          time = tsMatch[2] ? parseInt(tsMatch[1]) * 60 + parseFloat(tsMatch[2]) : parseFloat(tsMatch[1]);
        }
        result.push({
          id: `sec-${idx}-${Math.random()}`,
          time,
          text: `[${secMatch[1].trim()}]`,
          section: secMatch[1].trim(),
          isSectionHeader: true,
          rawOriginal: line
        });
        return;
      }

      // Check [m:ss.xx] or [m:ss] or [ss.xx]
      let time: number | null = null;
      let text = trimmed;

      const mMatch = trimmed.match(/^(?:\[.*?\]\s*)*\[?(\d+):(\d{2}(?:\.\d+)?)\s*\]?\s*(?:-\s*)?(.*)/);
      if (mMatch) {
        time = parseInt(mMatch[1]) * 60 + parseFloat(mMatch[2]);
        text = mMatch[3].trim();
      } else {
        const sMatch = trimmed.match(/^(?:\[.*?\]\s*)*\[(\d+\.?\d*)[^\]]*\]\s*(.*)/);
        if (sMatch) {
          time = parseFloat(sMatch[1]);
          text = sMatch[2].trim();
        }
      }

      result.push({
        id: `line-${idx}-${Math.random()}`,
        time,
        text,
        isSectionHeader: false,
        rawOriginal: line
      });
    });

    return result;
  };

  // Convert parsed lines back to lyrics string format
  const serializeLinesToRaw = (lines: ParsedLyricLine[]): string => {
    return lines.map(line => {
      if (line.isSectionHeader) {
        if (line.time !== null) {
          return `[${formatTimestamp(line.time)}] ${line.text}`;
        }
        return line.text;
      }
      if (line.time !== null) {
        return `[${formatTimestamp(line.time)}] ${line.text}`;
      }
      return line.text;
    }).join('\n');
  };

  // Initial sync from song lyrics
  useEffect(() => {
    const raw = data.songResult.lyrics || '';
    setEditableLyrics(raw);
    setParsedLines(parseRawToLines(raw));
  }, [data.songResult.id, data.songResult.lyrics]);

  // Video time update listener
  const handleVideoTimeUpdate = () => {
    if (!videoRef.current) return;
    const curr = videoRef.current.currentTime;
    setVideoCurrentTime(curr);
    setVideoDuration(videoRef.current.duration || 0);

    if (parsedLines.length > 0) {
      let activeIdx = -1;
      for (let i = 0; i < parsedLines.length; i++) {
        const line = parsedLines[i];
        if (line.time !== null && line.time <= curr) {
          activeIdx = i;
        }
      }
      setActiveHighlightedLineIndex(activeIdx >= 0 ? activeIdx : null);
    }
  };

  // Safely resolves playable URL from either audioUrl or audioBase64
  const resolvePlayableAudioUrl = (): string => {
    const rawUrl = data.songResult.audioUrl;
    if (rawUrl && (rawUrl.startsWith('http') || rawUrl.startsWith('blob:') || rawUrl.startsWith('data:'))) {
      return rawUrl;
    }
    const rawBase64 = data.songResult.audioBase64;
    if (rawBase64 && rawBase64 !== '[omitted]' && rawBase64.length > 50) {
      return createAudioUrlFromBase64(rawBase64);
    }
    return rawUrl || '';
  };

  // Jump video playhead to specific time
  const handleSeekVideo = (seconds: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, seconds);
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  // --- AI VOCAL EXTRACTION & TRANSCRIPTION ---
  const handleExtractLyrics = async () => {
    const resolvedUrl = resolvePlayableAudioUrl();
    if (!resolvedUrl && !data.songResult.audioBase64) {
      alert("No audio stream available to extract lyrics from.");
      return;
    }

    setIsTranscribing(true);
    setTranscribeStatus("Analyzing vocal frequencies and generating high-accuracy timestamps...");

    try {
      const res = await transcribeSongVocals({
        songId: data.songResult.id,
        audioUrl: resolvedUrl,
        audioBase64: data.songResult.audioBase64,
        trackTitle: data.songResult.title,
        artist: data.songResult.artist,
        bpm: data.songResult.bpm
      });

      if (res.success && res.lyrics) {
        setEditableLyrics(res.lyrics);
        const parsed = parseRawToLines(res.lyrics);
        setParsedLines(parsed);
        setTranscriptionConfidence(res.confidence || 0.95);
        setSaveSuccessNotice(
          `Extracted ${parsed.filter(p => !p.isSectionHeader).length} vocal lines (${Math.round((res.confidence || 0.95) * 100)}% accuracy). Review and adjust below before finalizing!`
        );
        setTimeout(() => setSaveSuccessNotice(null), 6000);
      } else {
        throw new Error(res.error || "Could not extract vocals.");
      }
    } catch (err: any) {
      console.error("Transcription error:", err);
      alert(`Vocal extraction error: ${err?.message || "Failed to analyze track"}`);
    } finally {
      setIsTranscribing(false);
      setTranscribeStatus(null);
    }
  };

  // --- STEM SEPARATION & VOCAL REMOVAL ---
  const handleSeparateStems = async () => {
    const resolvedUrl = resolvePlayableAudioUrl();
    if (!resolvedUrl && !data.songResult.audioBase64) {
      alert("No audio stream available to separate stems.");
      return;
    }

    setIsSeparatingStems(true);
    try {
      const stems = await extractStemsFromAudio(resolvedUrl || data.songResult.audioBase64);
      setStemResult(stems);
      setSaveSuccessNotice("Stem separation complete! Audition Karaoke (Vocals Removed) and Acapella below.");
      setTimeout(() => setSaveSuccessNotice(null), 5000);
    } catch (err: any) {
      console.error("Stem separation error:", err);
      alert(`Stem separation failed: ${err?.message || "Failed to process audio stems"}`);
    } finally {
      setIsSeparatingStems(false);
    }
  };

  // Audition stems
  const handlePlayStem = (type: 'mix' | 'karaoke' | 'vocals') => {
    setActiveStemAudition(type);
    if (!stemAudioRef.current) {
      stemAudioRef.current = new Audio();
    }
    const audio = stemAudioRef.current;
    audio.pause();

    if (type === 'mix') {
      const origUrl = resolvePlayableAudioUrl();
      if (origUrl) {
        audio.src = origUrl;
        audio.play().catch(() => {});
      }
    } else if (stemResult) {
      const blob = type === 'karaoke' ? stemResult.instrumentalBlob : stemResult.vocalBlob;
      audio.src = URL.createObjectURL(blob);
      audio.play().catch(() => {});
    }
  };

  const handleStopStem = () => {
    if (stemAudioRef.current) {
      stemAudioRef.current.pause();
    }
  };

  // Nudge line time by delta seconds
  const handleNudgeLineTime = (index: number, delta: number) => {
    setParsedLines(prev => {
      const copy = [...prev];
      if (copy[index]) {
        const curr = copy[index].time ?? (videoRef.current ? videoRef.current.currentTime : 0);
        const newTime = Math.max(0, Math.round((curr + delta) * 100) / 100);
        copy[index] = { ...copy[index], time: newTime };
        const newRaw = serializeLinesToRaw(copy);
        setEditableLyrics(newRaw);
      }
      return copy;
    });
  };

  // Tap Sync: Set line time to current video playhead time
  const handleTapSyncLine = (index: number) => {
    const curr = videoRef.current ? videoRef.current.currentTime : videoCurrentTime;
    const rounded = Math.round(curr * 100) / 100;
    setParsedLines(prev => {
      const copy = [...prev];
      if (copy[index]) {
        copy[index] = { ...copy[index], time: rounded };
        const newRaw = serializeLinesToRaw(copy);
        setEditableLyrics(newRaw);
      }
      return copy;
    });
    setSaveSuccessNotice(`Synced line ${index + 1} to ${formatTimestamp(rounded)}`);
    setTimeout(() => setSaveSuccessNotice(null), 2500);
  };

  // Update line text
  const handleLineTextChange = (index: number, newText: string) => {
    setParsedLines(prev => {
      const copy = [...prev];
      if (copy[index]) {
        copy[index] = { ...copy[index], text: newText };
        const newRaw = serializeLinesToRaw(copy);
        setEditableLyrics(newRaw);
      }
      return copy;
    });
  };

  // Delete line
  const handleDeleteLine = (index: number) => {
    setParsedLines(prev => {
      const copy = prev.filter((_, i) => i !== index);
      const newRaw = serializeLinesToRaw(copy);
      setEditableLyrics(newRaw);
      return copy;
    });
  };

  // Add line after index
  const handleAddLineAfter = (index: number) => {
    setParsedLines(prev => {
      const copy = [...prev];
      const prevTime = copy[index]?.time;
      const nextTime = copy[index + 1]?.time;
      const suggestedTime = prevTime !== null && prevTime !== undefined
        ? (nextTime ? (prevTime + nextTime) / 2 : prevTime + 2.5)
        : videoCurrentTime;

      const newLine: ParsedLyricLine = {
        id: `new-${Date.now()}-${Math.random()}`,
        time: Math.round(suggestedTime * 100) / 100,
        text: 'New lyric line...',
        isSectionHeader: false,
        rawOriginal: ''
      };
      copy.splice(index + 1, 0, newLine);
      const newRaw = serializeLinesToRaw(copy);
      setEditableLyrics(newRaw);
      return copy;
    });
  };

  // Shift all lines by delta seconds (+/- 1.0s, +/- 0.5s)
  const handleShiftAll = (delta: number) => {
    setParsedLines(prev => {
      const copy = prev.map(line => {
        if (line.time === null) return line;
        const newTime = Math.max(0, Math.round((line.time + delta) * 100) / 100);
        return { ...line, time: newTime };
      });
      const newRaw = serializeLinesToRaw(copy);
      setEditableLyrics(newRaw);
      return copy;
    });
    setSaveSuccessNotice(`Shifted all timestamps by ${delta > 0 ? `+${delta}` : delta}s`);
    setTimeout(() => setSaveSuccessNotice(null), 3000);
  };

  // Add / Remove Karaoke emphasis slashes
  const handleAddSlashes = () => {
    const updated = addKaraokeBackslashes(editableLyrics);
    setEditableLyrics(updated);
    setParsedLines(parseRawToLines(updated));
    setSaveSuccessNotice('Added \\Karaoke\\ emphasis slashes!');
    setTimeout(() => setSaveSuccessNotice(null), 3000);
  };

  const handleRemoveSlashes = () => {
    const updated = removeKaraokeBackslashes(editableLyrics);
    setEditableLyrics(updated);
    setParsedLines(parseRawToLines(updated));
    setSaveSuccessNotice('Removed karaoke slashes.');
    setTimeout(() => setSaveSuccessNotice(null), 3000);
  };

  // Save lyrics to the song track
  const handleSaveLyrics = () => {
    const raw = serializeLinesToRaw(parsedLines);
    onUpdateLyrics(data.songResult.id, raw);
    setSaveSuccessNotice('✅ Finalized synced lyrics saved to track!');
    setTimeout(() => setSaveSuccessNotice(null), 3000);
  };

  // Re-Render / Export Music Lyric Video
  const handleDownloadLyricVideo = async () => {
    const raw = serializeLinesToRaw(parsedLines);
    onUpdateLyrics(data.songResult.id, raw);
    const updatedSong: SongResult = {
      ...data.songResult,
      lyrics: raw
    };
    setSaveSuccessNotice('🎬 Initiating Music Lyric Video export with custom placement...');
    await onReRenderVideo(updatedSong, true, {
      lyricPlacement,
      isKaraokeStemMode: false
    });
  };

  // Re-Render / Export Karaoke Video (Vocal Removal)
  const handleDownloadKaraokeStemVideo = async () => {
    const raw = serializeLinesToRaw(parsedLines);
    onUpdateLyrics(data.songResult.id, raw);
    const updatedSong: SongResult = {
      ...data.songResult,
      lyrics: raw
    };
    setSaveSuccessNotice('🎤 Rendering Karaoke Video with Vocal Removal (Center Stem Cancellation)...');
    await onReRenderVideo(updatedSong, true, {
      lyricPlacement,
      isKaraokeStemMode: true
    });
  };

  // Dragging placement on video stage
  const handlePlacementPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    setIsDraggingPlacement(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    placementDragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialX: lyricPlacement.xPercent,
      initialY: lyricPlacement.yPercent
    };
  };

  const handlePlacementPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingPlacement || !videoContainerRef.current) return;
    const rect = videoContainerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const deltaX = e.clientX - placementDragStartRef.current.mouseX;
    const deltaY = e.clientY - placementDragStartRef.current.mouseY;

    const deltaXPercent = (deltaX / rect.width) * 100;
    const deltaYPercent = (deltaY / rect.height) * 100;

    const newX = Math.max(10, Math.min(90, Math.round(placementDragStartRef.current.initialX + deltaXPercent)));
    const newY = Math.max(10, Math.min(90, Math.round(placementDragStartRef.current.initialY + deltaYPercent)));

    setLyricPlacement(prev => ({
      ...prev,
      preset: 'custom',
      xPercent: newX,
      yPercent: newY
    }));
  };

  const handlePlacementPointerUp = (e: React.PointerEvent) => {
    setIsDraggingPlacement(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  // Modal dragging logic
  const handlePointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('textarea') || target.closest('select')) {
      return;
    }
    setIsDragging(true);
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: position.x,
      startY: position.y
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaX = e.clientX - dragStartRef.current.mouseX;
    const deltaY = e.clientY - dragStartRef.current.mouseY;
    const maxBoundX = window.innerWidth * 0.45;
    const maxBoundY = window.innerHeight * 0.45;
    setPosition({
      x: Math.max(-maxBoundX, Math.min(maxBoundX, dragStartRef.current.startX + deltaX)),
      y: Math.max(-maxBoundY, Math.min(maxBoundY, dragStartRef.current.startY + deltaY))
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const handleResetPosition = () => {
    setPosition({ x: 0, y: 0 });
  };

  // Current active line text for preview
  const currentActiveLine = activeHighlightedLineIndex !== null && parsedLines[activeHighlightedLineIndex]
    ? parsedLines[activeHighlightedLineIndex].text
    : (parsedLines[0]?.text || 'Synchronized lyric preview line...');

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md transition-all select-none overflow-hidden"
      id="karaoke-studio-modal-backdrop"
    >
      <div
        ref={modalRef}
        style={{
          transform: !isMaximized ? `translate(${position.x}px, ${position.y}px)` : 'none',
          transition: isDragging ? 'none' : 'transform 0.15s ease-out'
        }}
        className={`bg-slate-950 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100 transition-all ${
          isMaximized 
            ? 'w-full h-full max-w-none max-h-none rounded-none' 
            : isPipMode
              ? 'w-96 max-w-full h-80 rounded-2xl'
              : 'w-full max-w-6xl max-h-[94vh] h-[92vh]'
        }`}
      >
        {/* HEADER BAR & DRAG HANDLE */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="p-3 sm:px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing select-none shrink-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-purple-600 via-pink-600 to-rose-500 flex items-center justify-center text-white shadow-lg shadow-purple-600/30 shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-black truncate tracking-wide text-white">
                  {data.songResult.title || 'Karaoke & Lyric Video Studio'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-900/60 text-purple-300 border border-purple-700/60 shrink-0">
                  Karaoke Pro Studio
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate flex items-center gap-2">
                <span>{data.songResult.artist || 'AI Vocalist'}</span>
                <span>•</span>
                <span className="text-purple-400 font-mono">BPM: {data.songResult.bpm || 120}</span>
                <span>•</span>
                <span className="text-emerald-400">Vocal Stems & Placement</span>
              </p>
            </div>
          </div>

          {/* TAB BUTTONS */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isPipMode && (
              <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab('quick-edit')}
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'quick-edit'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Extract vocals and edit line timings"
                >
                  <Wand2 className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Lyrics & Voice</span>
                  <span className="sm:hidden">Lyrics</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('placement')}
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'placement'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Drag and drop lyric placement & screen presets"
                >
                  <Move className="w-3.5 h-3.5 text-cyan-300" />
                  <span className="hidden sm:inline">Placement & Layout</span>
                  <span className="sm:hidden">Layout</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('stems')}
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'stems'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Center-channel vocal removal & stem audition"
                >
                  <Scissors className="w-3.5 h-3.5 text-pink-300" />
                  <span className="hidden sm:inline">Vocal Stems</span>
                  <span className="sm:hidden">Stems</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('full-syncer')}
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'full-syncer'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Interactive Waveform Syncer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-indigo-300" />
                  <span className="hidden md:inline">Waveform Syncer</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'preview'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Full Video Player"
                >
                  <Film className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden xs:inline">Player</span>
                </button>
              </div>
            )}

            {/* Position reset button */}
            {(position.x !== 0 || position.y !== 0) && !isMaximized && (
              <button
                type="button"
                onClick={handleResetPosition}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer text-[10px] font-bold flex items-center gap-1"
                title="Center window position"
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden lg:inline">Center</span>
              </button>
            )}

            {/* Maximize */}
            <button
              type="button"
              onClick={() => {
                setIsMaximized(!isMaximized);
                if (!isMaximized) setPosition({ x: 0, y: 0 });
              }}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-colors cursor-pointer"
              title={isMaximized ? 'Restore size' : 'Maximize window'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 border border-slate-700 transition-colors cursor-pointer"
              title="Close window (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* NOTIFICATION TOAST */}
        {saveSuccessNotice && (
          <div className="bg-emerald-950/90 text-emerald-300 border-b border-emerald-800/60 px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in slide-in-from-top-2">
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
              <span>{saveSuccessNotice}</span>
            </span>
            <button 
              type="button" 
              onClick={() => setSaveSuccessNotice(null)}
              className="text-emerald-400 hover:text-emerald-200 text-[10px] uppercase font-mono cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ENCODING PROGRESS BAR */}
        {isEncoding && (
          <div className="bg-purple-950/90 text-purple-200 border-b border-purple-700 px-4 py-2.5 text-xs font-black flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-purple-400 animate-spin" />
              <span>Rendering Video with Updated Timing & Placement ({encodingProgress}%)...</span>
            </div>
            <div className="w-32 bg-slate-800 rounded-full h-2 overflow-hidden border border-purple-600">
              <div 
                className="bg-gradient-to-r from-purple-500 to-pink-500 h-full transition-all duration-300"
                style={{ width: `${encodingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* MAIN BODY WORKSPACE */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          
          {/* LEFT: VIDEO PLAYER STAGE WITH DRAGGABLE LYRIC BOX OVERLAY */}
          <div className={`flex flex-col bg-black/90 border-r border-slate-800 overflow-hidden ${
            activeTab === 'preview' ? 'w-full flex-1' : 'w-full md:w-1/2 lg:w-[48%] flex-shrink-0'
          }`}>
            {/* Video Stage Frame */}
            <div 
              ref={videoContainerRef}
              className="relative flex-1 min-h-[240px] flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 overflow-hidden select-none"
            >
              <video
                ref={videoRef}
                src={data.url}
                controls
                autoPlay
                playsInline
                loop
                onTimeUpdate={handleVideoTimeUpdate}
                onPlay={() => setIsVideoPlaying(true)}
                onPause={() => setIsVideoPlaying(false)}
                className="w-full max-h-[46vh] md:max-h-[58vh] object-contain rounded-2xl bg-black border border-slate-800 shadow-2xl"
              />

              {/* Floating Sync Overlay Badge */}
              <div className="absolute top-6 left-6 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-slate-700 text-[11px] font-mono text-purple-300 font-bold flex items-center gap-1.5 shadow-lg">
                <Clock className="w-3.5 h-3.5 text-purple-400" />
                <span>{formatTimestamp(videoCurrentTime)}</span>
              </div>

              {/* INTERACTIVE DRAG-AND-DROP LYRIC TEXT BOX OVERLAY */}
              <div
                style={{
                  left: `${lyricPlacement.xPercent}%`,
                  top: `${lyricPlacement.yPercent}%`,
                  transform: 'translate(-50%, -50%)',
                  width: `${Math.min(90, Math.max(30, lyricPlacement.widthPercent))}%`,
                  minHeight: `${Math.min(50, Math.max(16, lyricPlacement.heightPercent))}%`
                }}
                className={`absolute z-30 pointer-events-auto rounded-xl p-3 border-2 transition-shadow flex flex-col justify-between ${
                  isDraggingPlacement 
                    ? 'border-purple-400 bg-slate-950/95 shadow-2xl shadow-purple-500/40 ring-2 ring-purple-400/50' 
                    : 'border-purple-500/80 bg-slate-950/85 backdrop-blur-md shadow-xl hover:border-purple-300'
                }`}
              >
                {/* Drag Handle Top Bar */}
                <div
                  onPointerDown={handlePlacementPointerDown}
                  onPointerMove={handlePlacementPointerMove}
                  onPointerUp={handlePlacementPointerUp}
                  className="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-500/30 cursor-move"
                  title="Click & Drag to reposition lyric text box anywhere on screen"
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-purple-300 uppercase tracking-wider">
                    <GripHorizontal className="w-4 h-4 text-purple-400" />
                    <span>Lyric Box (Drag)</span>
                  </div>
                  <div className="px-2 py-0.5 rounded-md bg-purple-900/60 text-purple-200 text-[9px] font-mono font-black border border-purple-600/40">
                    X: {lyricPlacement.xPercent}% • Y: {lyricPlacement.yPercent}%
                  </div>
                </div>

                {/* Simulated Lyric Content Preview inside Drag Box */}
                <div className="py-2 text-center flex-1 flex flex-col items-center justify-center">
                  {lyricPlacement.direction === 'vertical-top-to-bottom' ? (
                    <div className="space-y-1 w-full text-center">
                      <div className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">↓ Reading Top-to-Bottom</div>
                      <div className="text-xs sm:text-sm font-black text-white px-2 py-1 rounded bg-purple-900/40 border border-purple-500/30 truncate">
                        {currentActiveLine}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate opacity-60">
                        {parsedLines[activeHighlightedLineIndex !== null ? activeHighlightedLineIndex + 1 : 1]?.text || 'Upcoming line preview...'}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="text-xs sm:text-base font-black text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] tracking-wide">
                        {currentActiveLine}
                      </div>
                      <div className="text-[10px] sm:text-xs text-purple-300 font-bold opacity-80 truncate">
                        {parsedLines[activeHighlightedLineIndex !== null ? activeHighlightedLineIndex + 1 : 1]?.text || 'Upcoming lyric preview...'}
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Status / Mode indicator */}
                <div className="flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-slate-800">
                  <span className="capitalize font-mono text-purple-300">Preset: {lyricPlacement.preset}</span>
                  <span className="font-mono">{lyricPlacement.direction === 'vertical-top-to-bottom' ? 'Top-to-Bottom' : 'Horizontal'}</span>
                </div>
              </div>
            </div>

            {/* Video Transport Quick Controls */}
            <div className="px-4 py-2.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!videoRef.current) return;
                    if (videoRef.current.paused) videoRef.current.play();
                    else videoRef.current.pause();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {isVideoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isVideoPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (videoRef.current) {
                      videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 5);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold cursor-pointer"
                  title="Rewind 5s"
                >
                  -5s
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (videoRef.current) {
                      videoRef.current.currentTime = Math.min(videoRef.current.duration || 0, videoRef.current.currentTime + 5);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold cursor-pointer"
                  title="Forward 5s"
                >
                  +5s
                </button>
              </div>

              {/* Placement Coordinate Quick Pill */}
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5 truncate">
                <Move className="w-3 h-3 text-cyan-400" />
                <span className="font-mono text-cyan-300">Box: {lyricPlacement.xPercent}%, {lyricPlacement.yPercent}%</span>
              </div>
            </div>
          </div>

          {/* RIGHT: CONTROL PANELS */}
          {activeTab !== 'preview' && (
            <div className="flex-1 flex flex-col min-h-0 bg-slate-950 overflow-hidden">
              
              {/* TAB 1: LYRICS & VOICE EXTRACTION / LINE EDITOR */}
              {activeTab === 'quick-edit' && (
                <div className="flex-1 flex flex-col min-h-0">
                  {/* Vocal Analysis & Toolbar Header */}
                  <div className="p-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={isTranscribing}
                        onClick={handleExtractLyrics}
                        className="px-3 py-1.5 bg-gradient-to-r from-amber-500 via-purple-600 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md disabled:opacity-50"
                        title="Analyze audio track and extract vocal lyrics with timestamps"
                      >
                        <Wand2 className={`w-3.5 h-3.5 ${isTranscribing ? 'animate-spin' : 'text-amber-300'}`} />
                        <span>{isTranscribing ? 'Extracting Vocals...' : '✨ Analyze Track & Extract Lyrics'}</span>
                      </button>

                      {transcriptionConfidence && (
                        <div className="px-2 py-0.5 bg-emerald-950 text-emerald-300 border border-emerald-800 rounded-lg text-[10px] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>{Math.round(transcriptionConfidence * 100)}% Match</span>
                        </div>
                      )}

                      {/* Global Shift buttons */}
                      <div className="flex items-center bg-slate-950 rounded-lg p-0.5 border border-slate-800 text-[10px] font-bold">
                        <span className="px-1.5 text-slate-400">Shift:</span>
                        <button
                          type="button"
                          onClick={() => handleShiftAll(-0.5)}
                          className="px-1.5 py-0.5 hover:bg-slate-800 rounded text-slate-300 cursor-pointer"
                          title="Shift all lines 0.5s earlier"
                        >
                          -0.5s
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShiftAll(0.5)}
                          className="px-1.5 py-0.5 hover:bg-slate-800 rounded text-slate-300 cursor-pointer"
                          title="Shift all lines 0.5s later"
                        >
                          +0.5s
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveLyrics}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-800/50 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Finalize Lyrics</span>
                      </button>
                    </div>
                  </div>

                  {/* Extraction progress indicator banner */}
                  {isTranscribing && (
                    <div className="p-3 bg-purple-950/60 border-b border-purple-800/60 text-xs text-purple-200 flex items-center gap-3 animate-pulse">
                      <RefreshCw className="w-4 h-4 text-purple-400 animate-spin" />
                      <span>{transcribeStatus || "Extracting vocal text and timing alignment..."}</span>
                    </div>
                  )}

                  {/* Line-by-Line Lyrics Editor List */}
                  <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 custom-scrollbar">
                    {parsedLines.length === 0 ? (
                      <div className="p-8 text-center bg-slate-900/50 rounded-2xl border border-slate-800">
                        <Mic className="w-8 h-8 text-purple-400 mx-auto mb-2 animate-bounce" />
                        <h4 className="text-sm font-bold text-white mb-1">No Lyrics Yet</h4>
                        <p className="text-xs text-slate-400 mb-4 max-w-sm mx-auto">
                          Click <strong>Analyze Track & Extract Lyrics</strong> to automatically transcribe text from the vocal track with synchronized timestamps!
                        </p>
                        <button
                          type="button"
                          disabled={isTranscribing}
                          onClick={handleExtractLyrics}
                          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-lg"
                        >
                          <Wand2 className="w-4 h-4 text-amber-300" />
                          <span>Extract Lyrics From Audio Now</span>
                        </button>
                      </div>
                    ) : (
                      parsedLines.map((line, index) => {
                        const isActive = activeHighlightedLineIndex === index;

                        return (
                          <div
                            key={line.id}
                            className={`p-2 sm:p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 ${
                              line.isSectionHeader
                                ? 'bg-slate-900/70 border-slate-800'
                                : isActive
                                  ? 'bg-purple-950/40 border-purple-500 shadow-md ring-1 ring-purple-500/50'
                                  : 'bg-slate-900/40 border-slate-800/80 hover:border-slate-700'
                            }`}
                          >
                            {/* Timestamp & Sync Button */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => line.time !== null && handleSeekVideo(line.time)}
                                className={`px-2 py-1 rounded-lg text-xs font-mono font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                  line.time !== null 
                                    ? 'bg-slate-800 hover:bg-slate-700 text-purple-300 border border-slate-700' 
                                    : 'bg-slate-900 text-slate-500 border border-slate-800'
                                }`}
                                title="Click to play video at this timestamp"
                              >
                                <Play className="w-3 h-3 text-emerald-400" />
                                <span>{formatTimestamp(line.time)}</span>
                              </button>

                              {/* Fine Nudge Controls (+/- 0.5s and +/- 0.1s) */}
                              <div className="flex items-center bg-slate-950 rounded-lg p-0.5 border border-slate-800 text-[10px] font-bold">
                                <button
                                  type="button"
                                  onClick={() => handleNudgeLineTime(index, -0.5)}
                                  className="px-1.5 py-0.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
                                  title="Nudge -0.5s"
                                >
                                  -0.5
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleNudgeLineTime(index, -0.1)}
                                  className="px-1 py-0.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
                                  title="Nudge -0.1s"
                                >
                                  -0.1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleNudgeLineTime(index, 0.1)}
                                  className="px-1 py-0.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
                                  title="Nudge +0.1s"
                                >
                                  +0.1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleNudgeLineTime(index, 0.5)}
                                  className="px-1.5 py-0.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
                                  title="Nudge +0.5s"
                                >
                                  +0.5
                                </button>
                              </div>

                              {/* Tap-to-playhead Sync Button */}
                              <button
                                type="button"
                                onClick={() => handleTapSyncLine(index)}
                                className="p-1 rounded-lg bg-purple-950 hover:bg-purple-900 text-purple-300 border border-purple-700/60 transition-colors cursor-pointer"
                                title="Stamp current video time onto this line"
                              >
                                <Clock className="w-3.5 h-3.5 text-amber-400" />
                              </button>
                            </div>

                            {/* Editable Text Input */}
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={line.text}
                                onChange={(e) => handleLineTextChange(index, e.target.value)}
                                placeholder="Lyric line text..."
                                className={`w-full bg-slate-950/80 border rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition-colors ${
                                  line.isSectionHeader
                                    ? 'font-bold text-amber-300 border-amber-500/30 font-mono'
                                    : 'border-slate-800'
                                }`}
                              />
                            </div>

                            {/* Line Management Actions (Add, Delete) */}
                            <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => handleAddLineAfter(index)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                                title="Add line after"
                              >
                                <Plus className="w-3.5 h-3.5 text-cyan-400" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLine(index)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900 text-slate-400 hover:text-rose-200 cursor-pointer"
                                title="Delete line"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: PLACEMENT & SCREEN LAYOUT PRESETS */}
              {activeTab === 'placement' && (
                <div className="flex-1 flex flex-col min-h-0 p-4 overflow-y-auto custom-scrollbar space-y-5">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2 mb-1">
                      <Move className="w-4 h-4 text-cyan-400" />
                      <span>On-Screen Lyric Placement & Presets</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      Drag the box in the video player or choose a layout preset below. Supports top, bottom, left, right, and top-to-bottom teleprompter reading!
                    </p>
                  </div>

                  {/* Preset Selector Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {/* Bottom Screen */}
                    <button
                      type="button"
                      onClick={() => setLyricPlacement(LYRIC_PLACEMENT_PRESETS.bottom)}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        lyricPlacement.preset === 'bottom'
                          ? 'bg-purple-950/60 border-purple-500 shadow-md ring-1 ring-purple-500'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <ArrowDown className="w-4 h-4 text-purple-400" />
                        <span className="text-[10px] font-mono text-slate-400">Y: 82%</span>
                      </div>
                      <div className="mt-2">
                        <div className="text-xs font-bold text-white">Bottom Screen</div>
                        <div className="text-[10px] text-slate-400">Standard subtitle lower-third</div>
                      </div>
                    </button>

                    {/* Top Screen */}
                    <button
                      type="button"
                      onClick={() => setLyricPlacement(LYRIC_PLACEMENT_PRESETS.top)}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        lyricPlacement.preset === 'top'
                          ? 'bg-purple-950/60 border-purple-500 shadow-md ring-1 ring-purple-500'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <ArrowUp className="w-4 h-4 text-indigo-400" />
                        <span className="text-[10px] font-mono text-slate-400">Y: 16%</span>
                      </div>
                      <div className="mt-2">
                        <div className="text-xs font-bold text-white">Top Screen</div>
                        <div className="text-[10px] text-slate-400">Upper third header banner</div>
                      </div>
                    </button>

                    {/* Left Side */}
                    <button
                      type="button"
                      onClick={() => setLyricPlacement(LYRIC_PLACEMENT_PRESETS.left)}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        lyricPlacement.preset === 'left'
                          ? 'bg-purple-950/60 border-purple-500 shadow-md ring-1 ring-purple-500'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <AlignLeft className="w-4 h-4 text-cyan-400" />
                        <span className="text-[10px] font-mono text-cyan-400">Top-to-Bottom</span>
                      </div>
                      <div className="mt-2">
                        <div className="text-xs font-bold text-white">Left Side</div>
                        <div className="text-[10px] text-slate-400">Column teleprompter (Left)</div>
                      </div>
                    </button>

                    {/* Right Side */}
                    <button
                      type="button"
                      onClick={() => setLyricPlacement(LYRIC_PLACEMENT_PRESETS.right)}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        lyricPlacement.preset === 'right'
                          ? 'bg-purple-950/60 border-purple-500 shadow-md ring-1 ring-purple-500'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <AlignRight className="w-4 h-4 text-pink-400" />
                        <span className="text-[10px] font-mono text-pink-400">Top-to-Bottom</span>
                      </div>
                      <div className="mt-2">
                        <div className="text-xs font-bold text-white">Right Side</div>
                        <div className="text-[10px] text-slate-400">Column teleprompter (Right)</div>
                      </div>
                    </button>
                  </div>

                  {/* Reading Direction & Custom Sliders */}
                  <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Reading Flow & Alignment</span>
                      <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setLyricPlacement(prev => ({ ...prev, direction: 'horizontal' }))}
                          className={`px-3 py-1 rounded-lg cursor-pointer ${
                            lyricPlacement.direction === 'horizontal'
                              ? 'bg-purple-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Horizontal
                        </button>
                        <button
                          type="button"
                          onClick={() => setLyricPlacement(prev => ({ ...prev, direction: 'vertical-top-to-bottom' }))}
                          className={`px-3 py-1 rounded-lg cursor-pointer ${
                            lyricPlacement.direction === 'vertical-top-to-bottom'
                              ? 'bg-purple-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Top-to-Bottom Teleprompter
                        </button>
                      </div>
                    </div>

                    {/* Fine Coordinate Sliders */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-400">Horizontal Position (X)</span>
                          <span className="font-mono text-purple-300 font-bold">{lyricPlacement.xPercent}%</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="90"
                          value={lyricPlacement.xPercent}
                          onChange={(e) => setLyricPlacement(prev => ({ ...prev, preset: 'custom', xPercent: parseInt(e.target.value) }))}
                          className="w-full accent-purple-500 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-400">Vertical Position (Y)</span>
                          <span className="font-mono text-purple-300 font-bold">{lyricPlacement.yPercent}%</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="90"
                          value={lyricPlacement.yPercent}
                          onChange={(e) => setLyricPlacement(prev => ({ ...prev, preset: 'custom', yPercent: parseInt(e.target.value) }))}
                          className="w-full accent-purple-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Drag-and-Drop Guidance Tip */}
                  <div className="p-3 bg-purple-950/40 border border-purple-800/40 rounded-xl flex items-start gap-2 text-xs text-purple-200">
                    <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>Interactive Drag & Drop:</strong> Click and drag the highlighted box directly inside the video preview player on the left to freely position the lyric box anywhere you like!
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 3: STEM SEPARATION & VOCAL REMOVAL STUDIO */}
              {activeTab === 'stems' && (
                <div className="flex-1 flex flex-col min-h-0 p-4 overflow-y-auto custom-scrollbar space-y-5">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2 mb-1">
                      <Scissors className="w-4 h-4 text-pink-400" />
                      <span>Audio Stem Separation & Center-Channel Vocal Removal</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      Performs phase cancellation and bandpass formant suppression on the vocal track. You can audition the Karaoke instrumental stem, Acapella vocal stem, and download both as high-fidelity WAVs!
                    </p>
                  </div>

                  {/* Trigger Stem Extraction */}
                  <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">Vocal / Instrumental Stem Processor</div>
                      <div className="text-[10px] text-slate-400">Separate original mix into backing track and isolated vocals</div>
                    </div>
                    <button
                      type="button"
                      disabled={isSeparatingStems}
                      onClick={handleSeparateStems}
                      className="px-4 py-2 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer shadow-lg disabled:opacity-50 shrink-0"
                    >
                      <Disc className={`w-4 h-4 ${isSeparatingStems ? 'animate-spin' : 'text-pink-300'}`} />
                      <span>{isSeparatingStems ? 'Separating Stems...' : 'Separate Vocal Stems Now'}</span>
                    </button>
                  </div>

                  {/* Stem Audition Controls */}
                  {stemResult && (
                    <div className="space-y-3">
                      <h5 className="text-xs font-bold text-purple-300 uppercase tracking-wider">Live Stem Audition</h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* Original Mix */}
                        <div className={`p-3 rounded-xl border flex flex-col justify-between ${
                          activeStemAudition === 'mix' ? 'bg-purple-950/60 border-purple-500' : 'bg-slate-900/60 border-slate-800'
                        }`}>
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              <Music2 className="w-3.5 h-3.5 text-cyan-400" />
                              <span>Original Full Mix</span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1">Instrumental + Vocals combined</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePlayStem('mix')}
                            className="mt-3 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Audition Mix</span>
                          </button>
                        </div>

                        {/* Karaoke Track (Vocals Removed) */}
                        <div className={`p-3 rounded-xl border flex flex-col justify-between ${
                          activeStemAudition === 'karaoke' ? 'bg-pink-950/60 border-pink-500' : 'bg-slate-900/60 border-slate-800'
                        }`}>
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              <Disc className="w-3.5 h-3.5 text-pink-400" />
                              <span>Karaoke (Vocals Removed)</span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1">Center vocal frequencies suppressed</div>
                          </div>
                          <div className="mt-3 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePlayStem('karaoke')}
                              className="flex-1 px-2 py-1.5 bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1 cursor-pointer shadow"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Audition</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadStemFile(stemResult.instrumentalBlob, `${data.songResult.title || 'Track'}_Karaoke_Instrumental.wav`)}
                              className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg cursor-pointer"
                              title="Download Instrumental WAV"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Isolated Vocals (Acapella) */}
                        <div className={`p-3 rounded-xl border flex flex-col justify-between ${
                          activeStemAudition === 'vocals' ? 'bg-purple-950/60 border-purple-500' : 'bg-slate-900/60 border-slate-800'
                        }`}>
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              <Mic className="w-3.5 h-3.5 text-purple-400" />
                              <span>Isolated Vocals</span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1">Center vocal bandpass extraction</div>
                          </div>
                          <div className="mt-3 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePlayStem('vocals')}
                              className="flex-1 px-2 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1 cursor-pointer shadow"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Audition</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadStemFile(stemResult.vocalBlob, `${data.songResult.title || 'Track'}_Isolated_Vocals.wav`)}
                              className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg cursor-pointer"
                              title="Download Vocal WAV"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: INTERACTIVE WAVEFORM SYNCER */}
              {activeTab === 'full-syncer' && (
                <div className="flex-1 flex flex-col min-h-0">
                  <InteractiveLyrics
                    resultId={data.songResult.id}
                    rawLyrics={editableLyrics}
                    currentTime={videoCurrentTime}
                    isPlaying={isVideoPlaying}
                    isPending={false}
                    isGenerating={false}
                    onUpdateLyrics={(newLyrics) => {
                      setEditableLyrics(newLyrics);
                      setParsedLines(parseRawToLines(newLyrics));
                      onUpdateLyrics(data.songResult.id, newLyrics);
                    }}
                  />
                </div>
              )}

            </div>
          )}

        </div>

        {/* BOTTOM ACTION FOOTER BAR */}
        <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Primary Video Export / Download Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* 1. Download Music Lyric Video (Full original audio + synced lyrics) */}
            <button
              type="button"
              disabled={isEncoding}
              onClick={handleDownloadLyricVideo}
              className="px-3.5 sm:px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-purple-500/20 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              title="Download music video with original audio vocals and synced lyrics"
            >
              <Film className="w-4 h-4 text-cyan-300" />
              <span>Download Music Lyric Video</span>
            </button>

            {/* 2. Download Karaoke Video (Stem separated vocals removed) */}
            <button
              type="button"
              disabled={isEncoding}
              onClick={handleDownloadKaraokeStemVideo}
              className="px-3.5 sm:px-4 py-2 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-pink-500/20 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              title="Download karaoke video with vocals removed via center-channel stem cancellation"
            >
              <Mic className="w-4 h-4 text-amber-300" />
              <span>Download Karaoke Video (Vocal Removal)</span>
            </button>

            <button
              type="button"
              onClick={() => onUploadToDrive(data.songResult)}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold flex items-center gap-2 border border-slate-700 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-emerald-400" />
              <span className="hidden xs:inline">Google Drive</span>
            </button>
          </div>

          {/* Secondary Studio & Close Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenDirectorStudio(data.songResult.id);
                onClose();
              }}
              className="px-3 py-2 bg-purple-950/70 hover:bg-purple-900 text-purple-300 hover:text-purple-200 border border-purple-700/50 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Clapperboard className="w-4 h-4" />
              <span className="hidden sm:inline">AI Director Studio</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer border border-slate-800"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
