import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Activity, BarChart2, Radio, Sliders, Volume2, Sparkles, Zap } from 'lucide-react';

interface D3AudioVisualizerProps {
  resultId: string;
  isPlaying: boolean;
  audioUrl?: string | null;
  mediaElement?: HTMLAudioElement | null;
  mediaElementRef?: React.RefObject<HTMLAudioElement | null>;
  mode?: 'radial' | 'bars' | 'wave' | 'meter';
  height?: number;
  compact?: boolean;
  className?: string;
  onSeek?: (timePercent: number) => void;
}

export const D3AudioVisualizer: React.FC<D3AudioVisualizerProps> = ({
  resultId,
  isPlaying,
  audioUrl,
  mediaElement,
  mediaElementRef,
  mode: initialMode = 'bars',
  height = 90,
  compact = false,
  className = '',
  onSeek,
}) => {
  const [vizMode, setVizMode] = useState<'radial' | 'bars' | 'wave' | 'meter'>(initialMode);
  const [audioStats, setAudioStats] = useState({ bass: 0, mid: 0, treble: 0, peak: 0 });
  const [hasRealSignal, setHasRealSignal] = useState(false);
  const [hoverBar, setHoverBar] = useState<{ freq: number; value: number; x: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const lastStatsUpdateRef = useRef<number>(0);

  const numBands = compact ? 24 : 48;
  const isProceduralTone = Boolean(audioUrl && audioUrl.includes('#procedural'));

  // Wire Web Audio Analyser Node lazily during playback to prevent mobile AudioContext exhaustion
  useEffect(() => {
    if (!isPlaying) return;

    const audioEl = mediaElement || mediaElementRef?.current || (document.getElementById(`audio-${resultId}`) as HTMLAudioElement);
    if (!audioEl) return;

    try {
      let source = (audioEl as any).__audioSourceNode as MediaElementAudioSourceNode | undefined;
      let ctx = (audioEl as any).__audioCtx as AudioContext | undefined;
      let analyser = (audioEl as any).__audioAnalyser as AnalyserNode | undefined;

      if (!source || !ctx || !analyser) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          ctx = new AudioContextClass();
          source = ctx.createMediaElementSource(audioEl);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.75;

          source.connect(analyser);
          analyser.connect(ctx.destination);

          (audioEl as any).__audioSourceNode = source;
          (audioEl as any).__audioCtx = ctx;
          (audioEl as any).__audioAnalyser = analyser;
        }
      }

      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (analyser) analyserRef.current = analyser;
      if (ctx) audioCtxRef.current = ctx;
      if (source) sourceRef.current = source;
    } catch (err) {
      console.warn('[Visualizer] Web Audio connection note:', err);
    }
  }, [resultId, isPlaying, mediaElement, mediaElementRef]);

  // Resume AudioContext when playing
  useEffect(() => {
    if (isPlaying && audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
  }, [isPlaying]);

  // Main High-Performance Truthful Canvas Rendering Loop
  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const render = () => {
      if (!canvasRef.current) return;
      const width = containerRef.current?.clientWidth || (compact ? 120 : 600);
      const h = height;

      if (canvasEl.width !== width || canvasEl.height !== h) {
        canvasEl.width = width;
        canvasEl.height = h;
      }

      ctx.clearRect(0, 0, width, h);

      // Get real frequency array from Web Audio FFT
      const freqData = new Uint8Array(numBands);
      let signalDetected = false;

      if (isPlaying && analyserRef.current) {
        const rawData = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(rawData);
        
        let maxValFound = 0;
        for (let i = 0; i < numBands; i++) {
          const idx = Math.floor((i / numBands) * rawData.length);
          const val = rawData[idx] || 0;
          freqData[i] = val;
          if (val > maxValFound) maxValFound = val;
        }
        // Signal threshold: ignore electronic background floor noise
        if (maxValFound > 8) {
          signalDetected = true;
        }
      }

      // If not playing or no real audio signal detected, strictly zero out readings
      if (!signalDetected) {
        freqData.fill(0);
      }

      // Compute bass, mid, treble, and peak strictly from actual audio signal
      const bassAvg = signalDetected ? (d3.mean(freqData.slice(0, Math.floor(numBands * 0.25))) || 0) : 0;
      const midAvg = signalDetected ? (d3.mean(freqData.slice(Math.floor(numBands * 0.25), Math.floor(numBands * 0.65))) || 0) : 0;
      const trebleAvg = signalDetected ? (d3.mean(freqData.slice(Math.floor(numBands * 0.65))) || 0) : 0;
      const maxVal = signalDetected ? (d3.max(freqData) || 0) : 0;

      const now = performance.now();
      if (now - lastStatsUpdateRef.current > 200) {
        lastStatsUpdateRef.current = now;
        requestAnimationFrame(() => {
          setHasRealSignal(signalDetected);
          setAudioStats({
            bass: Math.round((bassAvg / 255) * 100),
            mid: Math.round((midAvg / 255) * 100),
            treble: Math.round((trebleAvg / 255) * 100),
            peak: Math.round((maxVal / 255) * 100),
          });
        });
      }

      if (vizMode === 'bars') {
        // --- MODE 1: TRUTHFUL SPECTRUM BARS ---
        const padding = 2;
        const barWidth = Math.max(2, (width - (numBands - 1) * padding) / numBands);
        const grad = ctx.createLinearGradient(0, h, 0, 0);
        grad.addColorStop(0, '#3b82f6');
        grad.addColorStop(0.6, '#6366f1');
        grad.addColorStop(1, '#ec4899');

        freqData.forEach((val, i) => {
          const x = i * (barWidth + padding);
          // If real signal, scale height by FFT value; if idle/silent, draw subtle 2px resting guide
          const barHeight = signalDetected ? Math.max(3, (val / 255) * (h - 10)) : 2;
          const y = h - barHeight;

          ctx.fillStyle = signalDetected ? grad : '#334155';
          ctx.globalAlpha = signalDetected ? 0.95 : 0.25;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, Math.min(barWidth / 2, 2));
          ctx.fill();

          if (signalDetected && val > 30) {
            ctx.fillStyle = val > 200 ? '#f43f5e' : '#a855f7';
            ctx.globalAlpha = 1.0;
            ctx.fillRect(x, Math.max(1, y - 3), barWidth, 2);
          }
        });
        ctx.globalAlpha = 1.0;
      } else if (vizMode === 'wave') {
        // --- MODE 2: TRUTHFUL OSCILLOSCOPE WAVE ---
        const step = width / (numBands - 1);
        ctx.beginPath();
        ctx.moveTo(0, h / 2);

        freqData.forEach((val, i) => {
          const x = i * step;
          const y = signalDetected 
            ? (h / 2) + ((val - 128) / 255) * (h * 0.8)
            : h / 2;
          if (i === 0) ctx.moveTo(x, y);
          else {
            const prevX = (i - 1) * step;
            const xc = (prevX + x) / 2;
            ctx.quadraticCurveTo(prevX, y, xc, y);
          }
        });

        ctx.strokeStyle = signalDetected ? '#6366f1' : '#475569';
        ctx.lineWidth = signalDetected ? 2.5 : 1.5;
        ctx.globalAlpha = signalDetected ? 1.0 : 0.4;
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      } else if (vizMode === 'radial') {
        // --- MODE 3: TRUTHFUL RADIAL RING ---
        const cx = width / 2;
        const cy = h / 2;
        const innerRadius = Math.min(cx, cy) * 0.35;
        const outerRadiusMax = Math.min(cx, cy) * 0.85;
        const angleStep = (2 * Math.PI) / numBands;

        // Center circle
        ctx.fillStyle = signalDetected ? 'rgba(79, 70, 229, 0.3)' : 'rgba(51, 65, 85, 0.2)';
        ctx.beginPath();
        ctx.arc(cx, cy, innerRadius * 0.85, 0, Math.PI * 2);
        ctx.fill();

        freqData.forEach((val, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const barLen = signalDetected ? (val / 255) * (outerRadiusMax - innerRadius) : 2;

          const x1 = cx + Math.cos(angle) * innerRadius;
          const y1 = cy + Math.sin(angle) * innerRadius;
          const x2 = cx + Math.cos(angle) * (innerRadius + Math.max(2, barLen));
          const y2 = cy + Math.sin(angle) * (innerRadius + Math.max(2, barLen));

          ctx.strokeStyle = signalDetected ? d3.interpolateCool(i / numBands) : '#334155';
          ctx.lineWidth = compact ? 2 : 3.5;
          ctx.lineCap = 'round';
          ctx.globalAlpha = signalDetected ? 0.95 : 0.3;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        });
        ctx.globalAlpha = 1.0;
      } else if (vizMode === 'meter') {
        // --- MODE 4: TRUTHFUL MULTI-BAND METERS ---
        const meterWidth = (width - 32) / 3;
        const bands = [
          { label: 'BASS', val: audioStats.bass, color: '#ef4444' },
          { label: 'MID', val: audioStats.mid, color: '#6366f1' },
          { label: 'TREBLE', val: audioStats.treble, color: '#06b6d4' },
        ];

        bands.forEach((b, idx) => {
          const x = 8 + idx * (meterWidth + 8);
          
          // Background track
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.roundRect(x, 4, meterWidth, h - 18, 6);
          ctx.fill();

          // Active fill
          const fillH = ((h - 18) * b.val) / 100;
          if (fillH > 2) {
            ctx.fillStyle = b.color;
            ctx.globalAlpha = 0.95;
            ctx.beginPath();
            ctx.roundRect(x + 2, 4 + (h - 18 - fillH), meterWidth - 4, Math.max(0, fillH - 2), 4);
            ctx.fill();
            ctx.globalAlpha = 1.0;
          }

          // Label
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${b.label} ${b.val}%`, x + meterWidth / 2, h - 4);
        });
      }

      if (isPlaying) {
        animFrameRef.current = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [isPlaying, resultId, vizMode, height, compact, numBands]);

  // Clean disconnect on unmount
  useEffect(() => {
    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      if (sourceRef.current) {
        try { sourceRef.current.disconnect(); } catch {}
        sourceRef.current = null;
      }
      if (analyserRef.current) {
        try { analyserRef.current.disconnect(); } catch {}
        analyserRef.current = null;
      }
    };
  }, []);

  // Click on visualizer canvas to seek through track
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !onSeek) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(pct);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, x / rect.width));
    const approxFreq = Math.round(20 + pct * 18000);
    setHoverBar({ freq: approxFreq, value: Math.round(pct * 100), x });
  };

  return (
    <div
      ref={containerRef}
      className={`relative bg-gradient-to-br from-slate-900/90 via-slate-900 to-indigo-950/90 text-white rounded-2xl p-3 border border-indigo-500/20 shadow-xl overflow-hidden backdrop-blur-md select-none transition-all ${className}`}
    >
      {/* Header bar with mode switcher */}
      {!compact && (
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg ${isPlaying && hasRealSignal ? 'bg-indigo-500/20 text-indigo-400 animate-pulse' : 'bg-slate-800 text-slate-400'}`}>
              <Activity className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <span>D3 FFT Spectrum</span>
                {isProceduralTone ? (
                  <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[8px] font-bold rounded-full">
                    ⚠️ Fallback Tone
                  </span>
                ) : isPlaying && hasRealSignal ? (
                  <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[8px] font-bold rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                    Live Master
                  </span>
                ) : isPlaying ? (
                  <span className="px-1.5 py-0.2 bg-slate-700/60 text-slate-400 text-[8px] rounded-full">
                    No Signal / Silent
                  </span>
                ) : (
                  <span className="px-1.5 py-0.2 bg-slate-800 text-slate-500 text-[8px] rounded-full">
                    Ready
                  </span>
                )}
              </div>
              <div className="text-[9px] text-slate-400 font-mono">
                Bass: {audioStats.bass}% • Mid: {audioStats.mid}% • Treble: {audioStats.treble}% • Peak: {audioStats.peak}%
              </div>
            </div>
          </div>

          {/* Mode Switcher Pills */}
          <div className="flex items-center gap-1 bg-slate-800/80 p-0.5 rounded-xl border border-slate-700/60">
            <button
              onClick={() => setVizMode('bars')}
              className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                vizMode === 'bars' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="D3 Spectrum Bars"
            >
              <BarChart2 className="w-3 h-3 inline mr-1" />
              Bars
            </button>
            <button
              onClick={() => setVizMode('wave')}
              className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                vizMode === 'wave' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="D3 Oscilloscope Wave"
            >
              <Radio className="w-3 h-3 inline mr-1" />
              Wave
            </button>
            <button
              onClick={() => setVizMode('radial')}
              className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                vizMode === 'radial' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="D3 Radial Aura"
            >
              <Sparkles className="w-3 h-3 inline mr-1" />
              Radial
            </button>
            <button
              onClick={() => setVizMode('meter')}
              className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                vizMode === 'meter' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
              title="D3 Multi-Band Meter"
            >
              <Sliders className="w-3 h-3 inline mr-1" />
              Meters
            </button>
          </div>
        </div>
      )}

      {/* High Performance Canvas Visualizer */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverBar(null)}
          className="w-full cursor-pointer block"
        />

        {/* Hover frequency tooltip */}
        {hoverBar && !compact && (
          <div
            className="absolute -top-7 px-2 py-0.5 bg-indigo-900/90 text-indigo-100 text-[9px] font-mono rounded border border-indigo-400/30 pointer-events-none shadow-lg -translate-x-1/2"
            style={{ left: `${hoverBar.x}px` }}
          >
            {hoverBar.freq >= 1000 ? `${(hoverBar.freq / 1000).toFixed(1)} kHz` : `${hoverBar.freq} Hz`}
          </div>
        )}
      </div>
    </div>
  );
};
