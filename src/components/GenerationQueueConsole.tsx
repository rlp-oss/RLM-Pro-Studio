import React, { useState, useEffect } from 'react';
import { SongResult } from '../../types';
import { 
  Sparkles, 
  RefreshCw, 
  Clock, 
  AlertTriangle, 
  Trash2, 
  ChevronDown, 
  ChevronUp, 
  Radio, 
  CheckCircle2, 
  RotateCcw,
  Sliders,
  Layers,
  Calendar,
  Hourglass,
  OctagonX,
  Play,
  Square,
  ShieldAlert,
  Info
} from 'lucide-react';
import { 
  getFreeTierRenewalInfo, 
  isQuotaExceededError, 
  FREE_TIER_DAILY_LIMIT,
  FREE_TIER_PER_MINUTE_LIMIT 
} from '../utils/freeTierQuotaManager';

interface GenerationQueueConsoleProps {
  results: SongResult[];
  onRetryTrack?: (track: SongResult) => void;
  onCancelPendingTrack?: (trackId: string) => void;
  onClearPendingQueue?: () => void;
  onEmergencyStopAll?: () => void;
  onStartQueue?: () => void;
  activeProjectName?: string;
  isQuotaExhausted?: boolean;
  onRefreshQuotaStatus?: () => void;
}

export const GenerationQueueConsole: React.FC<GenerationQueueConsoleProps> = ({
  results,
  onRetryTrack,
  onCancelPendingTrack,
  onClearPendingQueue,
  onEmergencyStopAll,
  onStartQueue,
  activeProjectName = 'Project Album',
  isQuotaExhausted = false,
  onRefreshQuotaStatus
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [renewalInfo, setRenewalInfo] = useState(getFreeTierRenewalInfo());

  // Filter tracks by state
  const generatingTracks = results.filter(r => r.status === 'generating');
  const pendingTracks = results.filter(r => r.status === 'pending');
  const errorTracks = results.filter(r => r.status === 'error');
  const completedTracks = results.filter(r => r.status === 'completed');

  // Check if any error track has a quota exceeded error
  const hasQuotaError = isQuotaExhausted || errorTracks.some(t => isQuotaExceededError(t.error));

  const isBusy = generatingTracks.length > 0 || pendingTracks.length > 0;
  const currentActiveTrack = generatingTracks[0] || (pendingTracks.length > 0 ? pendingTracks[0] : null);

  // Total tracks in this batch session (generating + pending + recently completed within batch)
  const totalQueueCount = generatingTracks.length + pendingTracks.length;
  const totalBatch = generatingTracks.length + pendingTracks.length + completedTracks.length;
  const progressPercent = totalBatch > 0 
    ? Math.round((completedTracks.length / totalBatch) * 100) 
    : 0;

  // Live countdown timer for renewal (ticks every second)
  useEffect(() => {
    const timer = setInterval(() => {
      setRenewalInfo(getFreeTierRenewalInfo());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Track elapsed timer while generating
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (generatingTracks.length > 0) {
      timer = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [generatingTracks.length]);

  if (!isBusy && errorTracks.length === 0 && !hasQuotaError) {
    return null;
  }

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainderSecs = secs % 60;
    return `${mins}:${remainderSecs.toString().padStart(2, '0')}`;
  };

  const latestLog = currentActiveTrack?.logs && currentActiveTrack.logs.length > 0
    ? currentActiveTrack.logs[currentActiveTrack.logs.length - 1]
    : 'Arranging neural audio stems and frequency mastering...';

  return (
    <section 
      id="generation-queue-console"
      className="w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white rounded-3xl border border-purple-500/40 shadow-2xl p-5 sm:p-6 mb-8 animate-in fade-in slide-in-from-top-3 duration-300"
      aria-label="Generation Pipeline & Queue Console"
    >
      {/* FREE TIER QUOTA EXHAUSTION NOTICE BANNER */}
      {hasQuotaError && (
        <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-950/80 via-rose-950/80 to-slate-950 border-2 border-amber-500/60 shadow-xl relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg border border-amber-500/40">
                  <ShieldAlert className="w-5 h-5" />
                </span>
                <h3 className="text-base font-black text-amber-200 tracking-tight flex items-center gap-2">
                  Daily Free Tier Limit Reached
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  Limit: {FREE_TIER_DAILY_LIMIT.toLocaleString()} req/day
                </span>
              </div>
              <p className="text-xs text-amber-100/90 leading-relaxed">
                You have reached the daily free tier generation capacity. Please <span className="font-bold text-white">come back at {renewalInfo.localTimeString}</span> when your daily free allowance automatically resets.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-amber-200/80">
                <span className="px-2 py-0.5 bg-slate-900/80 rounded-md border border-slate-700/80 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  Renews: <strong className="text-white">{renewalInfo.localTimeString}</strong> ({renewalInfo.utcTimeString})
                </span>
                <span className="px-2 py-0.5 bg-slate-900/80 rounded-md border border-slate-700/80 flex items-center gap-1.5">
                  <Hourglass className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                  Time remaining: <strong className="text-amber-300">{renewalInfo.timeRemainingString}</strong>
                </span>
                <span className="px-2 py-0.5 bg-slate-900/80 rounded-md border border-slate-700/80 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-cyan-400" />
                  Rate limit: 15 req/min
                </span>
              </div>
            </div>

            {pendingTracks.length > 0 && (
              <div className="p-3 bg-slate-900/90 rounded-xl border border-amber-500/30 text-xs text-amber-200/90 shrink-0 max-w-xs">
                <div className="font-bold text-white flex items-center gap-1.5 mb-1">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>Batch Preserved in Cue ({pendingTracks.length})</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  All queued tracks are saved in the cue list and will resume processing sequentially when your quota resets.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-2xl bg-purple-600/20 border border-purple-500/50 shadow-inner">
            {isBusy ? (
              <>
                <RefreshCw className="w-5 h-5 text-purple-400 animate-spin" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 rounded-full animate-ping" />
              </>
            ) : hasQuotaError ? (
              <Hourglass className="w-5 h-5 text-amber-400" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black tracking-tight text-white flex items-center gap-2">
                {isBusy ? 'AI Generation Queue (1 at a Time)' : hasQuotaError ? 'Queue Paused (Quota Exceeded)' : 'Queue Notice'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                {generatingTracks.length > 0 ? '1 Active' : 'Waiting'} • {pendingTracks.length} Queued in Batch
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Processing in <span className="text-purple-300 font-semibold">{activeProjectName}</span> • Sequential FIFO Batch (1 Generation at a time)
            </p>
          </div>
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {onEmergencyStopAll && (isBusy || pendingTracks.length > 0 || generatingTracks.length > 0) && (
            <button
              type="button"
              onClick={onEmergencyStopAll}
              className="px-3.5 py-1.5 bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white border border-rose-400/60 rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-lg shadow-rose-950/80 cursor-pointer active:scale-95 animate-pulse"
              title="Immediately abort all generation requests and halt queue"
            >
              <OctagonX className="w-4 h-4 text-white" />
              <span>STOP ALL GENERATIONS</span>
            </button>
          )}

          {!isBusy && pendingTracks.length > 0 && onStartQueue && !hasQuotaError && (
            <button
              type="button"
              onClick={onStartQueue}
              className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white border border-emerald-400/60 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer active:scale-95"
              title="Manually start batch processing for pending tracks"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Queue ({pendingTracks.length})</span>
            </button>
          )}

          {pendingTracks.length > 0 && onClearPendingQueue && (
            <button
              type="button"
              onClick={onClearPendingQueue}
              className="px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 hover:text-white border border-rose-800/60 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95"
              title="Cancel all remaining pending tracks"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Cancel Queue ({pendingTracks.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            {isExpanded ? (
              <>
                <span>Collapse Queue</span>
                <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                <span>View Queue ({totalQueueCount})</span>
                <ChevronDown className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 mb-2 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>Batch Progress: {completedTracks.length} / {totalBatch} Tracks Done</span>
          <span className="font-bold text-purple-300">
            {generatingTracks.length > 0 ? `Elapsed: ${formatTime(elapsedSeconds)}` : 'Standby'}
          </span>
        </div>
        <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
          <div 
            className="bg-gradient-to-r from-purple-600 via-indigo-500 to-rose-500 h-full rounded-full transition-all duration-500 relative"
            style={{ width: `${Math.max(5, progressPercent)}%` }}
          >
            {isBusy && (
              <div className="absolute inset-0 bg-white/20 animate-[shimmer_2s_infinite] -skew-x-12" />
            )}
          </div>
        </div>
      </div>

      {/* CURRENTLY GENERATING ACTIVE TRACK HERO */}
      {currentActiveTrack && (
        <div className="mt-4 p-4 sm:p-5 bg-slate-950/80 rounded-2xl border border-purple-500/30 relative overflow-hidden shadow-inner">
          <div className="absolute top-0 right-0 px-3 py-1 bg-purple-600/30 text-purple-300 text-[10px] font-mono font-bold rounded-bl-xl border-b border-l border-purple-500/30 flex items-center gap-1.5">
            <Radio className="w-3 h-3 text-purple-400 animate-pulse" />
            <span>SYNTHESIZING AUDIO</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-black text-purple-400 bg-purple-950 px-2 py-0.5 rounded border border-purple-800/50">
                  {currentActiveTrack.trackNumber ? `Track #${currentActiveTrack.trackNumber}` : 'Active Track'}
                </span>
                <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                  {currentActiveTrack.title || 'Generating Musical Arrangement...'}
                </h3>
              </div>

              {/* Genre / Metadata Tags */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {currentActiveTrack.genre && (
                  <span className="px-2.5 py-0.5 bg-indigo-950/60 border border-indigo-700/50 rounded-lg text-indigo-300 text-[11px] font-semibold">
                    {currentActiveTrack.genre}
                  </span>
                )}
                {currentActiveTrack.bpm && (
                  <span className="px-2.5 py-0.5 bg-slate-800 border border-slate-700 rounded-lg text-amber-300 text-[11px] font-mono font-bold">
                    {currentActiveTrack.bpm} BPM
                  </span>
                )}
                {currentActiveTrack.musicalKey && (
                  <span className="px-2.5 py-0.5 bg-slate-800 border border-slate-700 rounded-lg text-cyan-300 text-[11px] font-mono font-bold">
                    Key: {currentActiveTrack.musicalKey}
                  </span>
                )}
                {currentActiveTrack.duration && (
                  <span className="px-2.5 py-0.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 text-[11px] font-mono">
                    {currentActiveTrack.duration}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* Equalizer animation simulation */}
              <div className="flex items-end gap-1 h-8 px-3 py-1 bg-slate-900 rounded-xl border border-slate-800 shrink-0">
                <div className="w-1.5 bg-purple-500 rounded-t animate-[pulse_0.6s_ease-in-out_infinite] h-5" />
                <div className="w-1.5 bg-indigo-500 rounded-t animate-[pulse_0.4s_ease-in-out_infinite] h-7" />
                <div className="w-1.5 bg-rose-500 rounded-t animate-[pulse_0.8s_ease-in-out_infinite] h-4" />
                <div className="w-1.5 bg-purple-400 rounded-t animate-[pulse_0.5s_ease-in-out_infinite] h-6" />
                <div className="w-1.5 bg-cyan-400 rounded-t animate-[pulse_0.7s_ease-in-out_infinite] h-3" />
              </div>

              {/* Instant Cancel Active Track Button */}
              {onCancelPendingTrack && (
                <button
                  type="button"
                  onClick={() => onCancelPendingTrack(currentActiveTrack.id)}
                  className="px-3 py-1.5 bg-rose-900/60 hover:bg-rose-800 text-rose-200 border border-rose-600/50 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-md"
                  title="Cancel this stuck or generating track immediately"
                >
                  <OctagonX className="w-3.5 h-3.5" />
                  <span>Cancel Track</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Status Log */}
          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-xs font-mono text-purple-300">
            <span className="w-2 h-2 rounded-full bg-purple-400 animate-ping shrink-0" />
            <span className="truncate">{latestLog}</span>
          </div>
        </div>
      )}

      {/* ERROR TRACKS DISPLAY */}
      {errorTracks.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Generation Failed for {errorTracks.length} {errorTracks.length === 1 ? 'Track' : 'Tracks'}</span>
          </div>
          {errorTracks.map(errTrack => (
            <div 
              key={errTrack.id}
              className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <span className="font-bold text-rose-200">{errTrack.title || 'Untitled'}</span>
                <p className="text-[11px] text-rose-300/80 truncate">{errTrack.error || 'Server stream failed'}</p>
              </div>
              {onRetryTrack && (
                <button
                  type="button"
                  onClick={() => onRetryTrack(errTrack)}
                  className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg text-xs transition flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* EXPANDED PENDING QUEUE LIST */}
      {isExpanded && pendingTracks.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-purple-400" />
              Upcoming Queue ({pendingTracks.length} Tracks Remaining)
            </span>
            <span className="text-[10px] text-slate-500 lowercase">automatic FIFO execution</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
            {pendingTracks.map((track, idx) => (
              <div 
                key={track.id}
                className="p-3 bg-slate-950/60 hover:bg-slate-950 border border-slate-800/80 rounded-xl flex items-center justify-between gap-2.5 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-6 h-6 rounded-lg bg-slate-900 border border-slate-700/80 flex items-center justify-center text-slate-400 font-mono text-[10px] font-bold shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-200 truncate">
                      {track.title || 'Queued Track'}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 truncate">
                      <span>{track.genre || 'Prog Metal'}</span>
                      {track.bpm && <span>• {track.bpm} BPM</span>}
                      {track.musicalKey && <span>• {track.musicalKey}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 rounded text-amber-300 text-[9px] font-mono flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    Pending
                  </span>
                  {onCancelPendingTrack && (
                    <button
                      type="button"
                      onClick={() => onCancelPendingTrack(track.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 rounded transition"
                      title="Remove from queue"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
export default GenerationQueueConsole;
