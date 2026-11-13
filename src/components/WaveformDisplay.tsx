import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Sparkles, Navigation, MapPin, Clock, ChevronLeft, ChevronRight, Check, Zap, Target, Trash2 } from 'lucide-react';

export interface LyricLineItem {
  type: string;
  text: string;
  originalLineIndex: number;
  time: number | null;
}

interface WaveformDisplayProps {
  resultId: string;
  timedLines: { time: number; text: string }[];
  allLyricLines?: LyricLineItem[];
  activeRealignIndex: number | null;
  activeRealignText: string | null;
  onRealignClick: (time: number) => void;
  onCancelRealign: () => void;
  onSetLineTimestamp?: (lineIdx: number, time: number) => void;
  onClearLineTimestamp?: (lineIdx: number) => void;
}

export const WaveformDisplay: React.FC<WaveformDisplayProps> = ({
  resultId,
  timedLines,
  allLyricLines = [],
  activeRealignIndex,
  activeRealignText,
  onRealignClick,
  onCancelRealign,
  onSetLineTimestamp,
  onClearLineTimestamp,
}) => {
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [selectedTargetIdx, setSelectedTargetIdx] = useState<number>(0);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  // Filter only actual lyric lines for target line selector
  const lyricOnlyLines = React.useMemo(() => {
    return allLyricLines.map((line, idx) => ({ ...line, arrayIdx: idx }))
      .filter(line => line.type === 'lyric');
  }, [allLyricLines]);

  // Keep selectedTargetIdx valid
  useEffect(() => {
    if (lyricOnlyLines.length > 0) {
      if (activeRealignIndex !== null) {
        setSelectedTargetIdx(activeRealignIndex);
      } else {
        // Default to first untimed or first line if current selection is invalid
        const isValid = lyricOnlyLines.some(l => l.arrayIdx === selectedTargetIdx);
        if (!isValid) {
          const firstUntimed = lyricOnlyLines.find(l => l.time === null);
          if (firstUntimed) {
            setSelectedTargetIdx(firstUntimed.arrayIdx);
          } else {
            setSelectedTargetIdx(lyricOnlyLines[0].arrayIdx);
          }
        }
      }
    }
  }, [lyricOnlyLines, activeRealignIndex]);

  // Sync with actual HTML5 audio element
  useEffect(() => {
    const audio = document.getElementById(`audio-${resultId}`) as HTMLAudioElement;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleDurationChange = () => {
      setDuration(audio.duration || 0);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    // Initial state
    setCurrentTime(audio.currentTime);
    if (audio.duration) {
      setDuration(audio.duration);
    }
    setIsPlaying(!audio.paused);

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('loadedmetadata', handleDurationChange);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handlePause);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('loadedmetadata', handleDurationChange);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handlePause);
    };
  }, [resultId]);

  const togglePlay = () => {
    const audio = document.getElementById(`audio-${resultId}`) as HTMLAudioElement;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(err => console.warn('Play failed:', err));
    } else {
      audio.pause();
    }
  };

  // Generate deterministic peaks for the track ID
  const barsCount = 100;
  const bars = React.useMemo(() => {
    const list = [];
    let seed = 0;
    if (resultId) {
      for (let i = 0; i < resultId.length; i++) {
        seed += resultId.charCodeAt(i);
      }
    }
    let current = seed || 42;
    const lcg = () => {
      current = (current * 1664525 + 1013904223) % 4294967296;
      return current / 4294967296;
    };

    for (let i = 0; i < barsCount; i++) {
      const height = 12 + lcg() * 78;
      list.push(height);
    }
    return list;
  }, [resultId]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>, refObj: React.RefObject<HTMLDivElement | null>) => {
    if (duration <= 0 || !refObj.current) return;
    const rect = refObj.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, x / rect.width));
    setHoverTime(percent * duration);
    setHoverX(x);
  };

  const handleMouseLeave = () => {
    setHoverTime(null);
    setHoverX(null);
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration <= 0 || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, x / rect.width));
    const clickedTime = percent * duration;

    if (activeRealignIndex !== null) {
      onRealignClick(clickedTime);
    } else {
      const audio = document.getElementById(`audio-${resultId}`) as HTMLAudioElement;
      if (audio) {
        audio.currentTime = clickedTime;
      }
    }
  };

  // Tap on Timeline Progress Bar to Set Sync Marker
  const handleTimelineTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration <= 0 || !timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, x / rect.width));
    const tappedTime = percent * duration;

    if (activeRealignIndex !== null) {
      onRealignClick(tappedTime);
      return;
    }

    if (onSetLineTimestamp && selectedTargetIdx !== null && allLyricLines[selectedTargetIdx]) {
      const targetLine = allLyricLines[selectedTargetIdx];
      onSetLineTimestamp(selectedTargetIdx, tappedTime);

      setSyncNotice(`Synced: "${targetLine.text.substring(0, 20)}..." at ${formatTime(tappedTime)}`);
      setTimeout(() => setSyncNotice(null), 2500);

      // Auto advance target to next lyric line
      const currPos = lyricOnlyLines.findIndex(l => l.arrayIdx === selectedTargetIdx);
      if (currPos !== -1 && currPos + 1 < lyricOnlyLines.length) {
        setSelectedTargetIdx(lyricOnlyLines[currPos + 1].arrayIdx);
      }
    } else {
      // Seek if no target callback
      const audio = document.getElementById(`audio-${resultId}`) as HTMLAudioElement;
      if (audio) {
        audio.currentTime = tappedTime;
      }
    }
  };

  const stampCurrentPlayhead = () => {
    if (onSetLineTimestamp && selectedTargetIdx !== null && allLyricLines[selectedTargetIdx]) {
      const targetLine = allLyricLines[selectedTargetIdx];
      onSetLineTimestamp(selectedTargetIdx, currentTime);

      setSyncNotice(`Synced: "${targetLine.text.substring(0, 20)}..." at ${formatTime(currentTime)}`);
      setTimeout(() => setSyncNotice(null), 2500);

      const currPos = lyricOnlyLines.findIndex(l => l.arrayIdx === selectedTargetIdx);
      if (currPos !== -1 && currPos + 1 < lyricOnlyLines.length) {
        setSelectedTargetIdx(lyricOnlyLines[currPos + 1].arrayIdx);
      }
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const currentTargetLine = allLyricLines[selectedTargetIdx];

  // Generate timeline ticks (5 intervals)
  const timelineTicks = React.useMemo(() => {
    if (duration <= 0) return [0, 10, 20, 30];
    const ticks = [];
    const step = duration / 4;
    for (let i = 0; i <= 4; i++) {
      ticks.push(i * step);
    }
    return ticks;
  }, [duration]);

  return (
    <div className="bg-gray-50/90 border border-gray-200/80 rounded-3xl p-5 space-y-4 shadow-sm transition-all text-left">
      {/* Player header controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            className="w-10 h-10 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-full flex items-center justify-center shadow-md transition-all cursor-pointer"
            title={isPlaying ? "Pause Track" : "Play Track"}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-white text-white" />
            ) : (
              <Play className="w-4 h-4 fill-white text-white ml-0.5" />
            )}
          </button>
          <div className="text-left">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">Interactive Player</div>
            <div className="text-xs font-mono font-bold text-gray-700">
              {formatTime(currentTime)} <span className="text-gray-300">/</span> {formatTime(duration || 30)}
            </div>
          </div>
        </div>

        {/* Alignment mode badge/banner */}
        {activeRealignIndex !== null ? (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 px-4 py-1.5 rounded-full animate-pulse shadow-sm">
            <Navigation className="w-3.5 h-3.5 animate-bounce" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider">
              Alignment Mode Active
            </span>
          </div>
        ) : syncNotice ? (
          <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-1 rounded-full text-[10px] font-bold animate-in fade-in duration-200">
            <Check className="w-3.5 h-3.5" />
            <span>{syncNotice}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-gray-400">
            <Sparkles className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Tap timeline to sync marker</span>
          </div>
        )}
      </div>

      {/* Alignment prompt banner */}
      {activeRealignIndex !== null && (
        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex items-center justify-between gap-4 text-left animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="space-y-0.5 min-w-0">
            <div className="text-[9px] font-extrabold text-amber-500 uppercase tracking-widest">Assigning new timestamp</div>
            <p className="text-xs font-semibold text-amber-900 truncate">
              "{activeRealignText}"
            </p>
          </div>
          <button
            onClick={onCancelRealign}
            className="shrink-0 px-3 py-1 bg-white hover:bg-amber-100/50 border border-amber-200 text-amber-800 text-[10px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Interactive Waveform Display Container */}
      <div className="relative">
        <div
          ref={containerRef}
          onMouseMove={(e) => handleMouseMove(e, containerRef)}
          onMouseLeave={handleMouseLeave}
          onClick={handleWaveformClick}
          className={`relative h-16 w-full rounded-2xl bg-gray-100/70 overflow-hidden flex items-end px-4 py-2 cursor-pointer border select-none transition-all ${
            activeRealignIndex !== null
              ? 'border-amber-300 bg-amber-50/20 hover:bg-amber-50/40 shadow-inner'
              : 'border-gray-150 hover:border-gray-200 hover:bg-gray-100/40'
          }`}
        >
          {/* Deterministic Waveform Bars */}
          <div className="w-full h-full flex items-end justify-between gap-[2px]">
            {bars.map((barHeight, idx) => {
              const barPercent = (idx / barsCount) * 100;
              const isFilled = barPercent <= progressPercent;
              return (
                <div
                  key={idx}
                  className="flex-1 rounded-t-full transition-all duration-150"
                  style={{
                    height: `${barHeight}%`,
                    background: isFilled
                      ? activeRealignIndex !== null
                        ? 'linear-gradient(to top, #d97706, #f59e0b)'
                        : 'linear-gradient(to top, #2563eb, #4f46e5)'
                      : '#cbd5e1',
                    opacity: isFilled ? 1 : 0.6,
                  }}
                />
              );
            })}
          </div>

          {/* Current playhead vertical line */}
          {duration > 0 && (
            <div
              className={`absolute top-0 bottom-0 w-[1.5px] pointer-events-none transition-all ${
                activeRealignIndex !== null ? 'bg-amber-500' : 'bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.5)]'
              }`}
              style={{ left: `${progressPercent}%` }}
            />
          )}

          {/* Lyric Marker Pins on Waveform */}
          {duration > 0 &&
            timedLines.map((line, idx) => {
              const pct = (line.time / duration) * 100;
              if (pct < 0 || pct > 100) return null;

              return (
                <div
                  key={idx}
                  className="absolute top-0 bottom-0 w-[2px] pointer-events-none group/marker z-10"
                  style={{ left: `${pct}%` }}
                >
                  <div className="absolute top-0 bottom-2 w-[1px] bg-indigo-500/20 group-hover/marker:bg-indigo-500/60 transition-colors" />
                  <div className="absolute bottom-1 -translate-x-1/2 w-2 h-2 rounded-full bg-indigo-500 border border-white shadow group-hover/marker:scale-150 transition-transform cursor-pointer pointer-events-auto" />
                </div>
              );
            })}
        </div>
      </div>

      {/* --- VISUAL TIMELINE & SYNC MARKER PROGRESS BAR --- */}
      <div className="space-y-2 pt-1 border-t border-gray-200/60">
        <div className="flex items-center justify-between text-[10px] font-mono font-semibold text-gray-500 px-0.5">
          <div className="flex items-center gap-1.5 font-sans font-bold text-gray-700">
            <Target className="w-3.5 h-3.5 text-blue-600" />
            <span>Interactive Visual Timeline</span>
          </div>
          <div className="text-gray-400">
            Click / Tap anywhere on timeline to set sync marker
          </div>
        </div>

        {/* Timeline Bar Track */}
        <div
          ref={timelineRef}
          onClick={handleTimelineTap}
          onMouseMove={(e) => handleMouseMove(e, timelineRef)}
          onMouseLeave={handleMouseLeave}
          className="relative h-7 w-full bg-slate-200/80 hover:bg-slate-200 rounded-xl p-1 cursor-pointer border border-slate-300/80 shadow-inner group/timeline select-none overflow-visible"
        >
          {/* Progress Fill */}
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg transition-all duration-100"
            style={{ width: `${progressPercent}%` }}
          />

          {/* Time Ruler Ticks */}
          {duration > 0 && (
            <div className="absolute inset-0 pointer-events-none flex justify-between px-2 items-center">
              {timelineTicks.map((tick, i) => (
                <span key={i} className="text-[8px] font-mono text-slate-500 font-bold bg-white/70 px-1 rounded shadow-xs">
                  {Math.floor(tick / 60)}:{(Math.floor(tick % 60)).toString().padStart(2, '0')}
                </span>
              ))}
            </div>
          )}

          {/* Current Playhead Handle / Pin */}
          {duration > 0 && (
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-white border-2 border-blue-600 rounded-full shadow-md z-30 pointer-events-none flex items-center justify-center transition-all group-hover/timeline:scale-110"
              style={{ left: `${progressPercent}%` }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
            </div>
          )}

          {/* Hover indicator line & floating time box on Timeline */}
          {hoverTime !== null && hoverX !== null && duration > 0 && (
            <div
              className="absolute -top-7 px-2 py-0.5 text-[9px] font-mono font-bold text-white bg-slate-900 rounded-md pointer-events-none -translate-x-1/2 z-40 shadow-lg flex items-center gap-1 border border-slate-700"
              style={{ left: `${hoverX}px` }}
            >
              <MapPin className="w-2.5 h-2.5 text-amber-400" />
              <span>Tap to set marker at {formatTime(hoverTime)}</span>
            </div>
          )}

          {/* Sync Markers Pinned Along Timeline */}
          {duration > 0 &&
            allLyricLines.map((line, idx) => {
              if (line.type !== 'lyric' || line.time === null) return null;
              const markerPct = (line.time / duration) * 100;
              if (markerPct < 0 || markerPct > 100) return null;

              const isTarget = idx === selectedTargetIdx;

              return (
                <div
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTargetIdx(idx);
                    const audio = document.getElementById(`audio-${resultId}`) as HTMLAudioElement;
                    if (audio) audio.currentTime = line.time as number;
                  }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-20 group/pin cursor-pointer"
                  style={{ left: `${markerPct}%` }}
                  title={`Line ${idx + 1}: ${line.text}`}
                >
                  <div
                    className={`w-3 h-3 rounded-full border-2 transition-all shadow-sm ${
                      isTarget
                        ? 'bg-amber-400 border-amber-600 scale-125 shadow-amber-500/50 animate-bounce'
                        : 'bg-indigo-500 border-white hover:scale-125'
                    }`}
                  />

                  {/* Marker Pin Tooltip */}
                  <div className="absolute bottom-5 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[9px] font-sans px-2.5 py-1 rounded-lg shadow-xl opacity-0 group-hover/pin:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 flex items-center gap-1.5 border border-slate-700">
                    <span className="font-mono text-amber-300 font-bold">[{formatTime(line.time)}]</span>
                    <span className="font-bold text-slate-200">Line #{idx + 1}:</span>
                    <span className="truncate max-w-[140px] text-slate-300">{line.text}</span>
                  </div>
                </div>
              );
            })}
        </div>

        {/* TARGET LINE SYNC CONTROLLER STRIP */}
        {onSetLineTimestamp && lyricOnlyLines.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-between gap-2 shadow-xs">
            {/* Target Line Selector */}
            <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto flex-1">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 shrink-0 flex items-center gap-1">
                <Target className="w-3 h-3 text-amber-500" />
                Target Line:
              </span>

              <div className="flex items-center gap-1 min-w-0 flex-1">
                <button
                  onClick={() => {
                    const currPos = lyricOnlyLines.findIndex(l => l.arrayIdx === selectedTargetIdx);
                    if (currPos > 0) {
                      setSelectedTargetIdx(lyricOnlyLines[currPos - 1].arrayIdx);
                    }
                  }}
                  className="p-1 rounded-lg hover:bg-gray-100 text-gray-600 border border-gray-200 transition-all cursor-pointer"
                  title="Previous lyric line"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <select
                  value={selectedTargetIdx}
                  onChange={(e) => setSelectedTargetIdx(Number(e.target.value))}
                  className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-0 flex-1 truncate"
                >
                  {lyricOnlyLines.map((line) => (
                    <option key={line.arrayIdx} value={line.arrayIdx}>
                      Line #{line.arrayIdx + 1}: {line.text.substring(0, 35)} {line.time !== null ? `[${formatTime(line.time)}]` : '(Untimed)'}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => {
                    const currPos = lyricOnlyLines.findIndex(l => l.arrayIdx === selectedTargetIdx);
                    if (currPos !== -1 && currPos + 1 < lyricOnlyLines.length) {
                      setSelectedTargetIdx(lyricOnlyLines[currPos + 1].arrayIdx);
                    }
                  }}
                  className="p-1 rounded-lg hover:bg-gray-100 text-gray-600 border border-gray-200 transition-all cursor-pointer"
                  title="Next lyric line"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Stamp Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={stampCurrentPlayhead}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-[10px] font-black uppercase tracking-wider shadow-sm transition-all active:scale-95 cursor-pointer"
                title="Stamp current track playback position onto target line"
              >
                <Zap className="w-3 h-3 fill-current" />
                <span>Stamp Playhead ({formatTime(currentTime)})</span>
              </button>

              {onClearLineTimestamp && currentTargetLine && currentTargetLine.time !== null && (
                <button
                  onClick={() => onClearLineTimestamp(selectedTargetIdx)}
                  className="p-1.5 rounded-xl bg-gray-100 hover:bg-rose-50 hover:text-rose-600 text-gray-500 border border-gray-200 transition-all cursor-pointer"
                  title="Remove timestamp for target line"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

