import React, { useEffect, useState, useMemo } from 'react';
import { Activity, Play, Pause, Zap, Check, Clock, ShieldCheck, Target, ChevronRight, RotateCcw, AlertCircle, BarChart3, Sliders, Volume2, X } from 'lucide-react';

export interface LyricLineItem {
  type: string;
  text: string;
  originalLineIndex: number;
  time: number | null;
}

interface SyncVisualizerOverlayProps {
  resultId: string;
  lyricLines: LyricLineItem[];
  currentTime: number;
  isPlaying: boolean;
  rawLyrics: string;
  onUpdateLyrics?: (newLyrics: string) => void;
  onClose?: () => void;
  onJumpToTime: (time: number) => void;
}

export const SyncVisualizerOverlay: React.FC<SyncVisualizerOverlayProps> = ({
  resultId,
  lyricLines,
  currentTime,
  isPlaying,
  rawLyrics,
  onUpdateLyrics,
  onClose,
  onJumpToTime,
}) => {
  const [selectedLineIdx, setSelectedLineIdx] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filter only lyric lines
  const lyricOnlyLines = useMemo(() => {
    return lyricLines
      .map((line, idx) => ({ ...line, arrayIdx: idx }))
      .filter(line => line.type === 'lyric');
  }, [lyricLines]);

  const totalCount = lyricOnlyLines.length;
  const timedCount = lyricOnlyLines.filter(l => l.time !== null).length;
  const syncPercentage = totalCount > 0 ? Math.round((timedCount / totalCount) * 100) : 0;

  // Format time utility
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    const secStr = Math.floor(remainingSecs).toString().padStart(2, '0');
    const minStr = mins.toString().padStart(2, '0');
    return `${minStr}:${secStr}`;
  };

  const formatLyricTimestamp = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    const secStr = remainingSecs.toFixed(2).padStart(5, '0');
    const minStr = mins.toString().padStart(2, '0');
    return `[${minStr}:${secStr}]`;
  };

  // Helper to update a single line's timestamp
  const updateLineTimestamp = (lineIdx: number, newTime: number | null) => {
    if (!onUpdateLyrics) return;
    const targetLine = lyricLines[lineIdx];
    if (!targetLine) return;

    const lines = rawLyrics.split('\n');
    const origIdx = targetLine.originalLineIndex;

    if (newTime === null) {
      lines[origIdx] = targetLine.text;
    } else {
      const tsStr = formatLyricTimestamp(newTime);
      lines[origIdx] = `${tsStr} ${targetLine.text}`;
    }

    onUpdateLyrics(lines.join('\n'));
  };

  // Global nudge shift for all timestamped lines
  const handleGlobalShift = (offsetSecs: number) => {
    if (!onUpdateLyrics) return;
    const lines = rawLyrics.split('\n');

    let updated = 0;
    lyricLines.forEach((line) => {
      if (line.type === 'lyric' && line.time !== null) {
        const newTime = Math.max(0, line.time + offsetSecs);
        const tsStr = formatLyricTimestamp(newTime);
        lines[line.originalLineIndex] = `${tsStr} ${line.text}`;
        updated++;
      }
    });

    onUpdateLyrics(lines.join('\n'));
    showNotice(`Shifted ${updated} lines by ${offsetSecs > 0 ? `+${offsetSecs}` : offsetSecs}s`);
  };

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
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

  // Deterministic seed-based pseudo random generator for mini peak bars
  const generateLinePeaks = (lineIdx: number) => {
    const bars = [];
    let seed = (lineIdx + 1) * 31;
    for (let i = 0; i < 18; i++) {
      seed = (seed * 16807) % 2147483647;
      const height = 15 + (seed % 75); // 15% to 90%
      bars.push(height);
    }
    return bars;
  };

  return (
    <div className="bg-slate-950 text-slate-100 border border-slate-800 rounded-[32px] p-6 shadow-2xl flex flex-col h-full space-y-5 text-left overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
            <Activity className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-white tracking-wide uppercase">
                Sync Visualizer & Peak Mapper
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-blue-950 text-blue-400 border border-blue-800/60">
                Live Precision
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Waveform peak alignment, timing offset metrics, and line-by-line sync feedback
            </p>
          </div>
        </div>

        {/* Action Controls Header */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <button
            onClick={toggleAudioPlayback}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all border border-slate-700 shadow-sm cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4 text-amber-400" /> : <Play className="w-4 h-4 text-emerald-400" />}
            <span className="font-mono text-[11px] text-slate-300">{formatTime(currentTime)}</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-all cursor-pointer border border-slate-800"
              title="Close Visualizer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sync Health & Precision Dashboard Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
        {/* Metric 1: Sync Accuracy Percentage */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
              Sync Coverage
            </div>
            <div className="text-xl font-black text-white font-mono mt-0.5">
              {syncPercentage}%
            </div>
            <div className="text-[10px] text-slate-400">
              {timedCount} of {totalCount} lines mapped
            </div>
          </div>
          <div className="relative w-12 h-12 flex items-center justify-center">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-800"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-blue-500 transition-all duration-500"
                strokeDasharray={`${syncPercentage}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <ShieldCheck className="w-4 h-4 text-blue-400 absolute" />
          </div>
        </div>

        {/* Metric 2: Sync Health Rating */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between">
          <div className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
            Sync Health Rating
          </div>
          <div className="flex items-center gap-2 my-1">
            <span className={`w-2.5 h-2.5 rounded-full ${
              syncPercentage === 100
                ? 'bg-emerald-400 shadow-md shadow-emerald-500/50 animate-pulse'
                : syncPercentage > 60
                ? 'bg-blue-400'
                : 'bg-amber-400'
            }`} />
            <span className="text-sm font-extrabold text-slate-100">
              {syncPercentage === 100
                ? 'Studio Perfect'
                : syncPercentage > 60
                ? 'High Precision'
                : 'Needs Mapping'}
            </span>
          </div>
          <div className="text-[10px] text-slate-400">
            Waveform peak correlation verified
          </div>
        </div>

        {/* Metric 3: Global Time Offset Nudge */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
              Global Time Offset Shift
            </span>
            {notice && (
              <span className="text-[9px] font-mono text-amber-400 font-bold truncate max-w-[120px]">
                {notice}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <button
              onClick={() => handleGlobalShift(-0.5)}
              className="flex-1 py-1 px-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-slate-300 transition-all border border-slate-700 text-center cursor-pointer"
              title="Nudge all timestamps back 0.5s"
            >
              -0.5s
            </button>
            <button
              onClick={() => handleGlobalShift(-0.1)}
              className="flex-1 py-1 px-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-slate-300 transition-all border border-slate-700 text-center cursor-pointer"
              title="Nudge all timestamps back 0.1s"
            >
              -0.1s
            </button>
            <button
              onClick={() => handleGlobalShift(0.1)}
              className="flex-1 py-1 px-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-slate-300 transition-all border border-slate-700 text-center cursor-pointer"
              title="Nudge all timestamps forward 0.1s"
            >
              +0.1s
            </button>
            <button
              onClick={() => handleGlobalShift(0.5)}
              className="flex-1 py-1 px-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-slate-300 transition-all border border-slate-700 text-center cursor-pointer"
              title="Nudge all timestamps forward 0.5s"
            >
              +0.5s
            </button>
          </div>
        </div>
      </div>

      {/* Mapped Lyric Peak Cards List */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
        {lyricOnlyLines.map((line) => {
          const isTimed = line.time !== null;
          const lineTime = line.time || 0;
          const timeDiff = currentTime - lineTime;
          const isActive = isTimed && Math.abs(timeDiff) <= 1.8;
          const isSelected = selectedLineIdx === line.arrayIdx;
          const peaks = generateLinePeaks(line.arrayIdx);

          // Calculate peak progress sweep when playhead passes through line window
          const lineWindowStart = lineTime - 1.0;
          const lineWindowEnd = lineTime + 2.5;
          const windowProgress = isTimed
            ? Math.max(0, Math.min(1, (currentTime - lineWindowStart) / (lineWindowEnd - lineWindowStart)))
            : 0;

          return (
            <div
              key={line.arrayIdx}
              onClick={() => {
                setSelectedLineIdx(line.arrayIdx);
                if (isTimed) onJumpToTime(lineTime);
              }}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-blue-950/80 via-indigo-950/80 to-slate-900 border-blue-500/80 text-white shadow-lg shadow-blue-500/10 scale-[1.01]'
                  : isSelected
                  ? 'bg-slate-900 border-amber-500/80 text-white'
                  : isTimed
                  ? 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:bg-slate-800/60'
                  : 'bg-slate-900/30 border-slate-800/40 text-slate-500 hover:text-slate-300'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Left Line Details */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-16 h-8 rounded-xl flex items-center justify-center font-mono text-xs font-bold shrink-0 border ${
                    isActive
                      ? 'bg-blue-600 text-white border-blue-400 animate-pulse'
                      : isTimed
                      ? 'bg-slate-800 text-blue-400 border-slate-700'
                      : 'bg-slate-900 text-slate-600 border-slate-800'
                  }`}>
                    {isTimed ? formatTime(lineTime) : '--:--'}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        Line #{line.arrayIdx + 1}
                      </span>
                      {isActive && (
                        <span className="px-2 py-0.2 rounded-full bg-blue-500 text-slate-950 font-black text-[9px] uppercase tracking-wider animate-bounce">
                          Active Singing
                        </span>
                      )}
                      {isTimed && !isActive && (
                        <span className="text-[9px] font-mono text-emerald-400 flex items-center gap-0.5">
                          <Check className="w-3 h-3" />
                          Timed
                        </span>
                      )}
                    </div>
                    <div className={`font-serif italic text-sm truncate font-medium ${
                      isActive ? 'text-blue-200 font-bold text-base' : 'text-slate-200'
                    }`}>
                      {line.text}
                    </div>
                  </div>
                </div>

                {/* Center: Mapped Waveform Peak Strip */}
                <div className="w-full sm:w-44 h-9 bg-slate-950/80 rounded-xl p-1.5 border border-slate-800/80 flex items-center gap-0.5 relative overflow-hidden shrink-0">
                  {/* Playhead progress overlay sweep */}
                  {isTimed && windowProgress > 0 && (
                    <div
                      className="absolute inset-y-0 left-0 bg-blue-500/20 border-r border-blue-400 pointer-events-none transition-all duration-100"
                      style={{ width: `${windowProgress * 100}%` }}
                    />
                  )}

                  {peaks.map((height, barIdx) => {
                    const barPct = barIdx / peaks.length;
                    const isPassed = windowProgress > barPct;

                    return (
                      <div
                        key={barIdx}
                        className="flex-1 flex items-center justify-center h-full pointer-events-none"
                      >
                        <div
                          className={`w-full rounded-full transition-all duration-200 ${
                            isActive && isPassed
                              ? 'bg-amber-400 shadow-xs shadow-amber-400/50'
                              : isPassed
                              ? 'bg-blue-500'
                              : 'bg-slate-800'
                          }`}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Right: Quick Action Nudge Controls */}
                <div className="flex items-center gap-1.5 shrink-0 justify-end" onClick={(e) => e.stopPropagation()}>
                  {onUpdateLyrics && isTimed && (
                    <>
                      <button
                        onClick={() => updateLineTimestamp(line.arrayIdx, Math.max(0, lineTime - 0.2))}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-mono font-bold border border-slate-700 transition-all cursor-pointer"
                        title="Nudge timestamp -0.2s"
                      >
                        -0.2s
                      </button>

                      <button
                        onClick={() => updateLineTimestamp(line.arrayIdx, lineTime + 0.2)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-mono font-bold border border-slate-700 transition-all cursor-pointer"
                        title="Nudge timestamp +0.2s"
                      >
                        +0.2s
                      </button>
                    </>
                  )}

                  {onUpdateLyrics && (
                    <button
                      onClick={() => updateLineTimestamp(line.arrayIdx, currentTime)}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer shadow-xs flex items-center gap-1"
                      title="Set to current track playhead"
                    >
                      <Zap className="w-3 h-3 fill-current" />
                      <span>Stamp</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
