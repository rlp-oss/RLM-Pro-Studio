import React, { useEffect, useRef, useState } from 'react';
import { Play, FileText, Music, Sparkles, Clock, Target, Trash2, Check, X, ArrowDown, Edit3, Pencil, Save, Plus, Wand2, Mic, RotateCcw, SkipForward, Pause, Zap, CornerUpLeft, Radio, Activity, BarChart3 } from 'lucide-react';
import { WaveformDisplay } from './WaveformDisplay';
import { SyncVisualizerOverlay } from './SyncVisualizerOverlay';
import { cleanLyricsForDisplay, addKaraokeBackslashes, removeKaraokeBackslashes } from '../utils/lyricsUtils';

interface InteractiveLyricsProps {
  resultId: string;
  rawLyrics: string;
  currentTime: number;
  isPlaying: boolean;
  isPending: boolean;
  isGenerating: boolean;
  onUpdateLyrics?: (newLyrics: string) => void;
}

export const InteractiveLyrics: React.FC<InteractiveLyricsProps> = ({
  resultId,
  rawLyrics,
  currentTime,
  isPlaying,
  isPending,
  isGenerating,
  onUpdateLyrics,
}) => {
  const [viewMode, setViewMode] = useState<'sync' | 'standard' | 'edit' | 'tap'>('sync');
  const [activeRealignIndex, setActiveRealignIndex] = useState<number | null>(null);

  // Auto-scroll control states
  const [autoScrollEnabled, setAutoScrollEnabled] = useState<boolean>(true);
  const [userPausedScroll, setUserPausedScroll] = useState<boolean>(false);
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Manual editing states
  const [editingRawLyrics, setEditingRawLyrics] = useState<string>(rawLyrics || '');
  const [inlineEditingIndex, setInlineEditingIndex] = useState<number | null>(null);
  const [inlineEditingText, setInlineEditingText] = useState<string>('');

  // Live Tap-In / Tap-Out Sync states
  const [tapTargetIndex, setTapTargetIndex] = useState<number>(0);
  const [tapState, setTapState] = useState<'idle' | 'active'>('idle');

  // Keep full editor state in sync with rawLyrics prop
  useEffect(() => {
    setEditingRawLyrics(rawLyrics || '');
  }, [rawLyrics]);

  // Parse all lyric lines including sections, timed lines, and untimed lines
  const lyricLines = React.useMemo(() => {
    if (!rawLyrics) return [];
    const lines = rawLyrics.split('\n');
    
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      
      if (!trimmed) {
        return { type: 'empty', text: '', originalLineIndex: idx, time: null };
      }
      
      // Section marker like [[A0]] or [Verse 1] (but not a timestamp line)
      if (trimmed.startsWith('[[') && trimmed.endsWith(']]')) {
        return { type: 'section', text: trimmed.replace(/[\[\]]/g, ''), originalLineIndex: idx, time: null };
      }
      
      // Parse timestamp if present
      let time: number | null = null;
      let text = trimmed;
      
      // Match [m:ss.xx] or [m:ss]
      let match = trimmed.match(/^(?:\[.*?\]\s*)*\[?(\d+):(\d{2}(?:\.\d+)?)\s*\]?\s*(?:-\s*)?(.*)/);
      if (match) {
        const m = parseInt(match[1]);
        const s = parseFloat(match[2]);
        time = m * 60 + s;
        text = match[3].trim();
      } else {
        // Match [ss.xx]
        match = trimmed.match(/^(?:\[.*?\]\s*)*\[(\d+\.?\d*)[^\]]*\]\s*(.*)/);
        if (match) {
          time = parseFloat(match[1]);
          text = match[2].trim();
        }
      }
      
      // If no timestamp match, it's an untimed lyric line
      return {
        type: 'lyric' as const,
        text: text.trim(),
        originalLineIndex: idx,
        time,
      };
    }).filter(line => line.type !== 'empty');
  }, [rawLyrics]);

  // Extract only the timed lines for the waveform display markers
  const timedLines = React.useMemo(() => {
    return lyricLines
      .filter(line => line.type === 'lyric' && line.time !== null)
      .map(line => ({ time: line.time as number, text: line.text }))
      .sort((a, b) => a.time - b.time);
  }, [lyricLines]);

  const hasTimestamps = timedLines.length > 0;

  // Auto fallback to standard view if no timestamps exist and in sync view
  useEffect(() => {
    if (!hasTimestamps && viewMode === 'sync') {
      setViewMode('standard');
    } else if (hasTimestamps && viewMode === 'standard') {
      setViewMode('sync');
    }
  }, [hasTimestamps]);

  // Auto initialize tapTargetIndex to first untimed or first line
  useEffect(() => {
    if (viewMode === 'tap') {
      const firstUntimed = lyricLines.findIndex(l => l.type === 'lyric' && l.time === null);
      if (firstUntimed !== -1) {
        setTapTargetIndex(firstUntimed);
      } else {
        const firstLyric = lyricLines.findIndex(l => l.type === 'lyric');
        if (firstLyric !== -1) setTapTargetIndex(firstLyric);
      }
    }
  }, [viewMode]);

  // Find active line index based on currentTime
  const activeIndex = React.useMemo(() => {
    let foundIdx = -1;
    let maxTime = -1;
    
    lyricLines.forEach((line, idx) => {
      if (line.type === 'lyric' && line.time !== null && line.time <= currentTime) {
        if (line.time > maxTime) {
          maxTime = line.time;
          foundIdx = idx;
        }
      }
    });
    
    return foundIdx;
  }, [lyricLines, currentTime]);

  // Refs for scrolling active line into view
  const containerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Smoothly center active line or tap target line in container
  const scrollToActiveLine = React.useCallback((smooth = true, targetIdxOverride?: number) => {
    const targetIdx = targetIdxOverride !== undefined ? targetIdxOverride : activeIndex;
    if (targetIdx === -1 || !containerRef.current) return;
    const activeElement = lineRefs.current[targetIdx];
    if (!activeElement) return;

    const container = containerRef.current;
    const containerRect = container.getBoundingClientRect();
    const elementRect = activeElement.getBoundingClientRect();

    const relativeTop = elementRect.top - containerRect.top + container.scrollTop;
    const targetScrollTop = relativeTop - containerRect.height / 2 + elementRect.height / 2;

    isProgrammaticScrollRef.current = true;
    container.scrollTo({
      top: Math.max(0, targetScrollTop),
      behavior: smooth ? 'smooth' : 'auto',
    });

    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 600);
  }, [activeIndex]);

  // Trigger scroll whenever active line changes during playback or after editing lyrics
  useEffect(() => {
    if (viewMode === 'tap') {
      scrollToActiveLine(true, tapTargetIndex);
      return;
    }
    if (autoScrollEnabled && !userPausedScroll && activeIndex !== -1) {
      scrollToActiveLine(true);
    }
  }, [activeIndex, tapTargetIndex, viewMode, rawLyrics, autoScrollEnabled, userPausedScroll, scrollToActiveLine]);

  // Trigger scroll on viewMode switch
  useEffect(() => {
    if (autoScrollEnabled && !userPausedScroll && activeIndex !== -1 && viewMode !== 'edit') {
      const timer = setTimeout(() => scrollToActiveLine(false, viewMode === 'tap' ? tapTargetIndex : activeIndex), 50);
      return () => clearTimeout(timer);
    }
  }, [viewMode, autoScrollEnabled, userPausedScroll, activeIndex, tapTargetIndex, scrollToActiveLine]);

  // Pause auto scroll if user manually scrolls
  const handleScroll = () => {
    if (isProgrammaticScrollRef.current) return;
    setUserPausedScroll(true);
  };

  const resumeAutoScroll = () => {
    setUserPausedScroll(false);
    setAutoScrollEnabled(true);
    scrollToActiveLine(true, viewMode === 'tap' ? tapTargetIndex : activeIndex);
  };

  const handleLineClick = (time: number | null) => {
    if (time === null) return;
    setUserPausedScroll(false);
    setAutoScrollEnabled(true);

    const audio = document.getElementById(`audio-${resultId}`) as HTMLAudioElement;
    if (audio) {
      audio.currentTime = time;
      if (audio.paused) {
        audio.play().catch(err => console.warn('Audio play failed on sync seek:', err));
      }
    }
  };

  const handleJumpToTime = (time: number) => {
    handleLineClick(time);
  };

  const formatLyricTimestamp = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    const secStr = remainingSecs.toFixed(2).padStart(5, '0');
    const minStr = mins.toString().padStart(2, '0');
    return `[${minStr}:${secStr}]`;
  };

  // --- Live Tap-In / Tap-Out Sync Handlers ---
  const handleTapIn = () => {
    if (!onUpdateLyrics || tapTargetIndex < 0 || tapTargetIndex >= lyricLines.length) return;

    let idx = tapTargetIndex;
    while (idx < lyricLines.length && lyricLines[idx].type !== 'lyric') {
      idx++;
    }
    if (idx >= lyricLines.length) return;

    const targetLine = lyricLines[idx];
    const lines = (rawLyrics || '').split('\n');
    const origIdx = targetLine.originalLineIndex;

    const timestampStr = formatLyricTimestamp(currentTime);
    lines[origIdx] = `${timestampStr} ${targetLine.text}`;

    const newRaw = lines.join('\n');
    onUpdateLyrics(newRaw);

    setTapTargetIndex(idx);
    setTapState('active');
    scrollToActiveLine(true, idx);
  };

  const handleTapOut = () => {
    setTapState('idle');
    let nextIdx = tapTargetIndex + 1;
    while (nextIdx < lyricLines.length && lyricLines[nextIdx].type !== 'lyric') {
      nextIdx++;
    }
    if (nextIdx < lyricLines.length) {
      setTapTargetIndex(nextIdx);
      scrollToActiveLine(true, nextIdx);
    }
  };

  const handleChainTap = () => {
    if (!onUpdateLyrics || lyricLines.length === 0) return;

    let idx = tapTargetIndex;
    while (idx < lyricLines.length && lyricLines[idx].type !== 'lyric') {
      idx++;
    }
    if (idx >= lyricLines.length) return;

    const targetLine = lyricLines[idx];
    const lines = (rawLyrics || '').split('\n');
    const origIdx = targetLine.originalLineIndex;

    const timestampStr = formatLyricTimestamp(currentTime);
    lines[origIdx] = `${timestampStr} ${targetLine.text}`;

    const newRaw = lines.join('\n');
    onUpdateLyrics(newRaw);

    // Find next lyric line
    let nextIdx = idx + 1;
    while (nextIdx < lyricLines.length && lyricLines[nextIdx].type !== 'lyric') {
      nextIdx++;
    }

    if (nextIdx < lyricLines.length) {
      setTapTargetIndex(nextIdx);
      setTapState('active');
      scrollToActiveLine(true, nextIdx);
    } else {
      setTapState('idle');
    }
  };

  const handleUndoLastTap = () => {
    if (tapTargetIndex <= 0 || !onUpdateLyrics) return;

    let prevIdx = tapTargetIndex - 1;
    while (prevIdx >= 0 && lyricLines[prevIdx].type !== 'lyric') {
      prevIdx--;
    }
    if (prevIdx < 0) return;

    const targetLine = lyricLines[prevIdx];
    const lines = (rawLyrics || '').split('\n');
    const origIdx = targetLine.originalLineIndex;

    lines[origIdx] = targetLine.text; // Strip timestamp

    const newRaw = lines.join('\n');
    onUpdateLyrics(newRaw);

    setTapTargetIndex(prevIdx);
    setTapState('idle');
    scrollToActiveLine(true, prevIdx);
  };

  const handleSkipTapLine = () => {
    let nextIdx = tapTargetIndex + 1;
    while (nextIdx < lyricLines.length && lyricLines[nextIdx].type !== 'lyric') {
      nextIdx++;
    }
    if (nextIdx < lyricLines.length) {
      setTapTargetIndex(nextIdx);
      setTapState('idle');
      scrollToActiveLine(true, nextIdx);
    }
  };

  const handleResetAllTaps = () => {
    if (!onUpdateLyrics) return;
    const cleaned = cleanLyricsForDisplay(rawLyrics);
    onUpdateLyrics(cleaned);
    setTapTargetIndex(0);
    setTapState('idle');
  };

  const toggleAudioPlayback = () => {
    const audio = document.getElementById(`audio-${resultId}`) as HTMLAudioElement;
    if (audio) {
      if (audio.paused) {
        audio.play().catch(err => console.warn('Audio play failed:', err));
      } else {
        audio.pause();
      }
    }
  };

  // Keyboard Spacebar Listener for Tap Mode
  useEffect(() => {
    if (viewMode !== 'tap') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        handleChainTap();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, tapTargetIndex, currentTime, rawLyrics, lyricLines, onUpdateLyrics]);

  // Inline Line Edit Handlers
  const startInlineEdit = (e: React.MouseEvent, idx: number, text: string) => {
    e.stopPropagation();
    setInlineEditingIndex(idx);
    setInlineEditingText(text);
  };

  const saveInlineEdit = (e?: React.MouseEvent | React.FormEvent) => {
    if (e) e.stopPropagation();
    if (inlineEditingIndex === null || !onUpdateLyrics) return;

    const lineToEdit = lyricLines[inlineEditingIndex];
    if (!lineToEdit) return;

    const lines = (rawLyrics || '').split('\n');
    const targetIdx = lineToEdit.originalLineIndex;

    if (lineToEdit.type === 'section') {
      lines[targetIdx] = `[[${inlineEditingText.trim()}]]`;
    } else if (lineToEdit.time !== null) {
      const timestampStr = formatLyricTimestamp(lineToEdit.time);
      lines[targetIdx] = `${timestampStr} ${inlineEditingText.trim()}`;
    } else {
      lines[targetIdx] = inlineEditingText.trim();
    }

    const newRawLyrics = lines.join('\n');
    onUpdateLyrics(newRawLyrics);
    setInlineEditingIndex(null);
    setInlineEditingText('');
  };

  const cancelInlineEdit = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setInlineEditingIndex(null);
    setInlineEditingText('');
  };

  // Full Raw Lyrics Save Handler
  const handleSaveFullLyrics = () => {
    if (!onUpdateLyrics) return;
    onUpdateLyrics(editingRawLyrics);
    setViewMode('sync');
    setUserPausedScroll(false);
    setAutoScrollEnabled(true);
    setTimeout(() => scrollToActiveLine(false), 50);
  };

  // Helper to add timestamp placeholders in full editor
  const handleAddTimestampPlaceholders = () => {
    const lines = editingRawLyrics.split('\n');
    let currentTimeCounter = 0;
    const formatted = lines.map(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('[[') || trimmed.match(/^\[\d+:\d+/)) {
        return line;
      }
      const mins = Math.floor(currentTimeCounter / 60).toString().padStart(2, '0');
      const secs = (currentTimeCounter % 60).toFixed(2).padStart(5, '0');
      currentTimeCounter += 4;
      return `[${mins}:${secs}] ${trimmed}`;
    }).join('\n');

    setEditingRawLyrics(formatted);
  };

  // Helper to clear timestamps from full editor
  const handleClearTimestampsFromRaw = () => {
    const cleaned = cleanLyricsForDisplay(editingRawLyrics);
    setEditingRawLyrics(cleaned);
  };

  const handleRealignTime = (newTime: number) => {
    if (activeRealignIndex === null || !onUpdateLyrics) return;
    const lineToEdit = lyricLines[activeRealignIndex];
    if (!lineToEdit) return;

    const lines = rawLyrics.split('\n');
    const targetIdx = lineToEdit.originalLineIndex;

    const newTimestampStr = formatLyricTimestamp(newTime);
    lines[targetIdx] = `${newTimestampStr} ${lineToEdit.text}`;

    const newRawLyrics = lines.join('\n');
    onUpdateLyrics(newRawLyrics);
    setActiveRealignIndex(null);
  };

  const handleSetToCurrentTime = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    if (!onUpdateLyrics) return;
    const lineToEdit = lyricLines[idx];
    if (!lineToEdit) return;

    const lines = rawLyrics.split('\n');
    const targetIdx = lineToEdit.originalLineIndex;

    const newTimestampStr = formatLyricTimestamp(currentTime);
    lines[targetIdx] = `${newTimestampStr} ${lineToEdit.text}`;

    const newRawLyrics = lines.join('\n');
    onUpdateLyrics(newRawLyrics);
  };

  const handleSetLineTimestampByIdx = (idx: number, newTime: number) => {
    if (!onUpdateLyrics) return;
    const lineToEdit = lyricLines[idx];
    if (!lineToEdit) return;

    const lines = rawLyrics.split('\n');
    const targetIdx = lineToEdit.originalLineIndex;

    const newTimestampStr = formatLyricTimestamp(newTime);
    lines[targetIdx] = `${newTimestampStr} ${lineToEdit.text}`;

    const newRawLyrics = lines.join('\n');
    onUpdateLyrics(newRawLyrics);
  };

  const handleClearLineTimestampByIdx = (idx: number) => {
    if (!onUpdateLyrics) return;
    const lineToEdit = lyricLines[idx];
    if (!lineToEdit) return;

    const lines = rawLyrics.split('\n');
    const targetIdx = lineToEdit.originalLineIndex;

    lines[targetIdx] = lineToEdit.text;

    const newRawLyrics = lines.join('\n');
    onUpdateLyrics(newRawLyrics);

    if (activeRealignIndex === idx) {
      setActiveRealignIndex(null);
    }
  };

  const handleRemoveTimestamp = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    handleClearLineTimestampByIdx(idx);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isPending) {
    return (
      <div className="flex flex-col items-center justify-center h-[340px] bg-white/40 border border-white/50 backdrop-blur-md rounded-[32px] p-8 text-center text-gray-500">
        <Music className="w-8 h-8 text-blue-400 animate-pulse mb-3" />
        <p className="text-sm font-medium">Waiting in queue...</p>
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div className="flex flex-col items-center justify-center h-[340px] bg-white/40 border border-white/50 backdrop-blur-md rounded-[32px] p-8 text-center text-gray-500">
        <Sparkles className="w-8 h-8 text-blue-500 animate-spin mb-3" />
        <p className="text-sm font-medium">Synthesizing narrative & synchronizing lyrics...</p>
      </div>
    );
  }

  if (!rawLyrics && viewMode !== 'edit') {
    return (
      <div className="flex flex-col items-center justify-center h-[340px] bg-white/40 border border-white/50 backdrop-blur-md rounded-[32px] p-8 text-center text-gray-500">
        <Music className="w-8 h-8 text-gray-400 mb-3" />
        <p className="text-sm font-medium">Instrumental Composition</p>
        {onUpdateLyrics && (
          <button
            onClick={() => {
              setEditingRawLyrics('');
              setViewMode('edit');
            }}
            className="mt-4 flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider hover:bg-blue-700 transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Custom Lyrics
          </button>
        )}
      </div>
    );
  }

  const selectedRealignText = activeRealignIndex !== null ? lyricLines[activeRealignIndex]?.text : null;
  const currentTapTargetLine = lyricLines[tapTargetIndex];
  const totalLyricCount = lyricLines.filter(l => l.type === 'lyric').length;
  const tappedCount = lyricLines.filter(l => l.type === 'lyric' && l.time !== null).length;

  return (
    <div className="flex flex-col h-[520px] space-y-4">
      {/* Waveform Player display */}
      {viewMode === 'sync' && (
        <WaveformDisplay
          resultId={resultId}
          timedLines={timedLines}
          allLyricLines={lyricLines}
          activeRealignIndex={activeRealignIndex}
          activeRealignText={selectedRealignText}
          onRealignClick={handleRealignTime}
          onCancelRealign={() => setActiveRealignIndex(null)}
          onSetLineTimestamp={handleSetLineTimestampByIdx}
          onClearLineTimestamp={handleClearLineTimestampByIdx}
        />
      )}

      {/* Header and Controls */}
      <div className="flex items-center justify-between px-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
            </span>
            <span className="text-[10px] font-bold tracking-widest text-blue-600 uppercase">
              Lyric Sync Tool
            </span>
          </div>

          {viewMode !== 'edit' && viewMode !== 'tap' && (
            <button
              onClick={() => {
                if (userPausedScroll || !autoScrollEnabled) {
                  resumeAutoScroll();
                } else {
                  setAutoScrollEnabled(false);
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                autoScrollEnabled && !userPausedScroll
                  ? 'bg-blue-100/90 text-blue-700 border border-blue-200 shadow-xs'
                  : 'bg-gray-100 text-gray-500 border border-gray-200 hover:text-gray-800'
              }`}
              title={
                autoScrollEnabled && !userPausedScroll
                  ? 'Auto-scroll is active (Click to pause)'
                  : 'Auto-scroll is off/paused (Click to resume)'
              }
            >
              <span className={`w-1.5 h-1.5 rounded-full ${autoScrollEnabled && !userPausedScroll ? 'bg-blue-600 animate-pulse' : 'bg-gray-400'}`} />
              Auto-Scroll {autoScrollEnabled && !userPausedScroll ? 'ON' : userPausedScroll ? 'PAUSED' : 'OFF'}
            </button>
          )}
        </div>

        <div className="flex bg-gray-100 rounded-full p-0.5 border border-gray-200">
          <button
            onClick={() => setViewMode('sync')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
              viewMode === 'sync'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Sync & Waveform
          </button>

          {onUpdateLyrics && (
            <button
              onClick={() => {
                setViewMode('tap');
                setActiveRealignIndex(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                viewMode === 'tap'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Mic className="w-3 h-3" />
              Live Tap Sync
            </button>
          )}

          <button
            onClick={() => {
              setViewMode('standard');
              setActiveRealignIndex(null);
            }}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
              viewMode === 'standard'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <FileText className="w-3 h-3" />
            Standard View
          </button>

          {onUpdateLyrics && (
            <button
              onClick={() => {
                setEditingRawLyrics(rawLyrics || '');
                setViewMode('edit');
                setActiveRealignIndex(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Edit3 className="w-3 h-3" />
              Edit Lyrics
            </button>
          )}
        </div>
      </div>

      {/* Main Content View */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        {viewMode === 'tap' ? (
          /* Live Tap-In / Tap-Out Karaoke Sync Console & List */
          <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 text-white border border-slate-800 rounded-[32px] p-5 flex-1 flex flex-col shadow-2xl space-y-4 overflow-hidden">
            {/* Top Control Bar */}
            <div className="bg-slate-800/80 backdrop-blur-md rounded-2xl p-3 border border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleAudioPlayback}
                  className="w-10 h-10 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center transition-all active:scale-95 shadow-md shadow-amber-500/20 cursor-pointer"
                  title={isPlaying ? "Pause Audio" : "Play Audio"}
                >
                  {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-400 flex items-center gap-1">
                      <Radio className="w-3.5 h-3.5 animate-pulse text-amber-400" />
                      Live Tap Sync Console
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-900/80 px-2 py-0.5 rounded-md border border-slate-700">
                      {formatTime(currentTime)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300">
                    Press <kbd className="bg-slate-700 text-amber-300 font-mono px-1.5 py-0.5 rounded text-[9px] border border-slate-600">Spacebar</kbd> or click TAP IN / NEXT as each line is sung!
                  </p>
                </div>
              </div>

              {/* Stats & Progress */}
              <div className="flex items-center gap-3 text-right">
                <div className="text-[10px] font-medium text-slate-400">
                  Progress: <span className="font-mono text-amber-300 font-bold">{tappedCount} / {totalLyricCount}</span> lines synced
                </div>
              </div>
            </div>

            {/* Target Line Display Banner */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-extrabold uppercase tracking-widest text-amber-400 mb-0.5">
                  Target Line #{tapTargetIndex + 1}
                </div>
                <div className="text-sm font-serif italic text-amber-100 font-bold truncate">
                  {currentTapTargetLine ? currentTapTargetLine.text : "All lines synced! Great job!"}
                </div>
              </div>

              {/* Main Action Button */}
              <button
                onClick={handleChainTap}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 transition-all active:scale-95 shrink-0 cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>TAP IN / NEXT (SPACE)</span>
              </button>
            </div>

            {/* Secondary Action Tool Strip */}
            <div className="flex items-center justify-between gap-2 px-1 text-[10px]">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleTapIn}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 transition-all cursor-pointer"
                  title="Stamp timestamp for current line"
                >
                  <Clock className="w-3 h-3 text-amber-400" />
                  <span>Tap In</span>
                </button>
                <button
                  onClick={handleTapOut}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 transition-all cursor-pointer"
                  title="Advance to next line"
                >
                  <SkipForward className="w-3 h-3 text-blue-400" />
                  <span>Tap Out</span>
                </button>
                <button
                  onClick={handleUndoLastTap}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 transition-all cursor-pointer"
                  title="Undo last timestamped line"
                >
                  <CornerUpLeft className="w-3 h-3 text-rose-400" />
                  <span>Undo Last</span>
                </button>
                <button
                  onClick={handleSkipTapLine}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all cursor-pointer"
                  title="Skip target line"
                >
                  Skip Line
                </button>
              </div>

              <button
                onClick={handleResetAllTaps}
                className="px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/50 flex items-center gap-1 transition-all cursor-pointer"
                title="Clear all timestamps for fresh re-tap"
              >
                <RotateCcw className="w-3 h-3 text-rose-400" />
                <span>Reset All Taps</span>
              </button>
            </div>

            {/* Scrollable Tap Lyric List */}
            <div
              ref={containerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar text-left font-serif italic text-sm"
            >
              {lyricLines.map((line, idx) => {
                if (line.type === 'section') {
                  return (
                    <div
                      key={idx}
                      className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest pt-3 pb-1 border-b border-slate-800"
                    >
                      Section: {line.text}
                    </div>
                  );
                }

                const isTarget = idx === tapTargetIndex;
                const isTapped = line.time !== null;

                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    onClick={() => {
                      setTapTargetIndex(idx);
                      setTapState('idle');
                    }}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                      isTarget
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-bold scale-[1.01] shadow-lg shadow-amber-500/10'
                        : isTapped
                        ? 'bg-slate-800/40 border-slate-700/50 text-slate-300'
                        : 'bg-slate-900/40 border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800/30'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={`w-14 h-6 rounded-md flex items-center justify-center font-mono text-[10px] font-bold shrink-0 ${
                        isTarget
                          ? 'bg-amber-500 text-slate-950 animate-pulse'
                          : isTapped
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                          : 'bg-slate-800 text-slate-500'
                      }`}>
                        {isTapped ? (
                          <span>{formatTime(line.time as number)}</span>
                        ) : isTarget ? (
                          <span>TAP NEXT</span>
                        ) : (
                          <span>--:--</span>
                        )}
                      </div>

                      <div className="truncate flex-1">
                        {line.text}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-[10px] font-sans">
                      {isTapped && (
                        <span className="flex items-center gap-1 text-emerald-400 font-bold">
                          <Check className="w-3.5 h-3.5" />
                          <span>Synced</span>
                        </span>
                      )}
                      {isTarget && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold uppercase tracking-wider text-[9px]">
                          Target
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : viewMode === 'edit' ? (
          /* Full Raw Lyrics Editor View */
          <div className="bg-white/70 border border-white/80 backdrop-blur-md rounded-[32px] p-6 flex-1 flex flex-col shadow-inner space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200/80 pb-3">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  Manual Lyrics & Timestamp Editor
                </h4>
                <p className="text-[10px] text-gray-500">
                  Edit lyric text or add timestamp markers like <code className="bg-gray-100 px-1 py-0.5 rounded text-blue-600 font-mono">[01:23.45] Lyric text</code>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleAddTimestampPlaceholders}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold transition-all cursor-pointer border border-indigo-200/60"
                  title="Add sample timestamp markers to lines"
                >
                  <Clock className="w-3 h-3" />
                  <span>Format LRC</span>
                </button>
                <button
                  onClick={() => setEditingRawLyrics(addKaraokeBackslashes(editingRawLyrics))}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 text-[10px] font-bold transition-all cursor-pointer border border-pink-200/60"
                  title="Wrap each line in leading and trailing backslashes for karaoke setup"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Add \Karaoke\ Slashes</span>
                </button>
                <button
                  onClick={() => setEditingRawLyrics(removeKaraokeBackslashes(editingRawLyrics))}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold transition-all cursor-pointer border border-slate-200"
                  title="Remove all backslashes from lyrics"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Strip Slashes</span>
                </button>
                <button
                  onClick={handleClearTimestampsFromRaw}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-bold transition-all cursor-pointer border border-gray-200"
                  title="Strip all timestamps"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Strip Timestamps</span>
                </button>
              </div>
            </div>

            <textarea
              value={editingRawLyrics}
              onChange={(e) => setEditingRawLyrics(e.target.value)}
              placeholder="Paste or write your lyrics here... Use [mm:ss.ff] for synchronized lines."
              className="w-full flex-1 p-4 bg-white rounded-2xl border border-gray-200/90 text-slate-800 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none custom-scrollbar"
            />

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setViewMode('sync')}
                className="px-4 py-2 rounded-xl text-gray-500 hover:text-gray-800 text-[11px] font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>

              <button
                onClick={handleSaveFullLyrics}
                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Lyrics & Sync</span>
              </button>
            </div>
          </div>
        ) : (
          /* Interactive Lyrics List View (Sync / Standard) */
          <div
            ref={containerRef}
            onScroll={handleScroll}
            className="relative bg-white/40 border border-white/50 backdrop-blur-md rounded-[32px] p-6 flex-1 overflow-y-auto shadow-inner custom-scrollbar"
          >
            {viewMode === 'sync' ? (
              <div className="space-y-2 pb-24 pt-2 font-serif italic text-base">
                {lyricLines.map((line, idx) => {
                  if (line.type === 'section') {
                    return (
                      <div
                        key={idx}
                        className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-4 pb-1 border-b border-gray-100/50 text-left"
                      >
                        Section: {line.text}
                      </div>
                    );
                  }

                  const isActive = idx === activeIndex;
                  const isSelectedForRealign = idx === activeRealignIndex;
                  const isInlineEditing = inlineEditingIndex === idx;

                  return (
                    <div
                      key={idx}
                      ref={(el) => {
                        lineRefs.current[idx] = el;
                      }}
                      onClick={() => !isInlineEditing && line.time !== null && handleLineClick(line.time)}
                      className={`group flex items-center justify-between gap-4 px-3 py-2 rounded-2xl transition-all duration-300 cursor-pointer border ${
                        isSelectedForRealign
                          ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold text-base scale-[1.01]'
                          : isActive
                          ? 'bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border-blue-200 text-blue-900 font-bold text-lg shadow-sm scale-[1.01] -translate-y-0.5'
                          : 'border-transparent text-gray-500 hover:text-gray-800 hover:bg-white/30'
                      }`}
                    >
                      {/* Left: Play/Time trigger button */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`flex items-center justify-center shrink-0 w-12 h-6 rounded-full text-[11px] font-mono font-semibold transition-all ${
                          line.time !== null 
                            ? 'bg-gray-100/50 text-gray-500 group-hover:bg-blue-100' 
                            : 'bg-dashed border border-gray-300 text-gray-400 group-hover:border-blue-300'
                        }`}>
                          {line.time !== null ? (
                            <>
                              <span className="group-hover:hidden">{formatTime(line.time)}</span>
                              <Play className="hidden group-hover:block w-3 h-3 text-blue-600 animate-pulse" />
                            </>
                          ) : (
                            <span className="text-[10px]">--:--</span>
                          )}
                        </div>

                        {/* Middle: Lyric text or Inline Edit Form */}
                        {isInlineEditing ? (
                          <form
                            onSubmit={(e) => { e.preventDefault(); saveInlineEdit(); }}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-2 flex-1"
                          >
                            <input
                              type="text"
                              value={inlineEditingText}
                              onChange={(e) => setInlineEditingText(e.target.value)}
                              autoFocus
                              className="flex-1 px-3 py-1 bg-white border border-blue-400 rounded-xl text-slate-900 text-sm font-sans font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-xs"
                            />
                            <button
                              type="submit"
                              className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-all cursor-pointer shadow-xs"
                              title="Save line edit"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelInlineEdit}
                              className="p-1.5 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition-all cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : (
                          <div className={`text-left truncate transition-all flex-1 ${isActive ? 'text-blue-950 font-bold' : ''}`}>
                            {line.text}
                          </div>
                        )}
                      </div>

                      {/* Right: Sync & Line Editing Controls */}
                      {onUpdateLyrics && !isInlineEditing && (
                        <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                          {/* Inline Edit Pencil */}
                          <button
                            onClick={(e) => startInlineEdit(e, idx, line.text)}
                            className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-400 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50/50 transition-all cursor-pointer"
                            title="Edit line text"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          {/* Target waveform align button */}
                          <button
                            onClick={() => setActiveRealignIndex(isSelectedForRealign ? null : idx)}
                            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                              isSelectedForRealign
                                ? 'bg-amber-500 border-amber-500 text-white'
                                : 'bg-white border-gray-200 text-gray-400 hover:text-amber-600 hover:border-amber-200 hover:bg-amber-50/50'
                            }`}
                            title={isSelectedForRealign ? "Cancel Re-alignment" : "Re-align using Waveform"}
                          >
                            <Target className="w-3.5 h-3.5" />
                          </button>

                          {/* Quick playhead sync clock button */}
                          <button
                            onClick={(e) => handleSetToCurrentTime(e, idx)}
                            className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-400 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50/50 transition-all cursor-pointer"
                            title="Sync instantly to current playhead"
                          >
                            <Clock className="w-3.5 h-3.5" />
                          </button>

                          {/* Remove timestamp button */}
                          {line.time !== null && (
                            <button
                              onClick={(e) => handleRemoveTimestamp(e, idx)}
                              className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/50 transition-all cursor-pointer"
                              title="Clear timestamp marker"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2 pb-24 pt-2 font-serif italic text-base leading-relaxed text-left">
                {lyricLines.map((line, idx) => {
                  if (line.type === 'section') {
                    return (
                      <div
                        key={idx}
                        className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-4 pb-1 border-b border-gray-100/50"
                      >
                        {line.text}
                      </div>
                    );
                  }

                  const isActive = idx === activeIndex;

                  return (
                    <div
                      key={idx}
                      ref={(el) => {
                        lineRefs.current[idx] = el;
                      }}
                      onClick={() => line.time !== null && handleLineClick(line.time)}
                      className={`px-3 py-1.5 rounded-xl transition-all duration-300 flex items-center justify-between ${
                        line.time !== null ? 'cursor-pointer' : ''
                      } ${
                        isActive
                          ? 'bg-blue-50 text-blue-950 font-bold scale-[1.01] shadow-xs'
                          : 'text-gray-700 hover:text-gray-900 hover:bg-white/40'
                      }`}
                    >
                      <span>{line.text}</span>
                      {onUpdateLyrics && (
                        <button
                          onClick={(e) => {
                            startInlineEdit(e, idx, line.text);
                            setViewMode('sync');
                          }}
                          className="p-1 opacity-0 hover:opacity-100 text-gray-400 hover:text-blue-600 transition-opacity"
                          title="Edit line text"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Floating Auto-scroll resume notification button */}
        {userPausedScroll && autoScrollEnabled && activeIndex !== -1 && viewMode !== 'edit' && viewMode !== 'tap' && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <button
              onClick={resumeAutoScroll}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-[11px] font-bold shadow-xl border border-blue-400/30 transition-all active:scale-95 cursor-pointer backdrop-blur-md"
            >
              <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
              <span>Auto-scroll paused • Click to center current line</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

