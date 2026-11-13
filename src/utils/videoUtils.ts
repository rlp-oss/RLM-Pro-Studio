/**
 * Video Utilities - Broadcast-Grade AI Music Video & Karaoke Engine
 *
 * Handles rendering audio, cover art / cinematic storyboard scenes,
 * audio-reactive visualizer spectrums, dynamic song section periods
 * (Intro, Verse, Pre-Chorus, Chorus, Bridge, Solo, Outro),
 * and full-height top-to-bottom synchronized karaoke teleprompter typography.
 */
import { SongResult, VideoSceneNode, CustomUploadedModel } from '../../types';
import { parseTimedLyrics, extractSongSectionPeriods, verifyOfficialLyricsFromFile, computeTikTokWordTimings, TimedLyricItem, SongSectionPeriod } from './lyricsUtils';
import { logFunctionCall } from './logger';
import { createProceduralCoverArtSvg } from '../services/genaiService';
import { createAudioUrlFromBase64 } from './audioUtils';
import { renderFullMultiSceneMusicVideo } from './sceneVideoEngine';
import { LyricBoxPlacement } from '../types/lyricsLayout';
import { separateVocalStems } from './audioStemSeparator';

export interface VideoExportOptions {
  aspectRatio?: '16:9' | '9:16' | '1:1';
  visualizerTheme?: 'neon-spectrum' | 'cyber-glow' | 'vintage-gold' | 'minimal-white';
  withLyrics?: boolean;
  videoMode?: 'split-karaoke' | 'full-cinematic' | 'vertical-shorts' | 'audio-spectrum';
  lyricStyle?: 'karaoke-bounce' | 'clean-subtitles' | 'neon-card' | 'teleprompter';
  clipDurationSec?: number; // optional clip length (e.g. 15, 30, 60 or full)
  customHeadline?: string;
  storyboardScenes?: { time: number; imageUrl: string; title?: string }[];
  scenes?: VideoSceneNode[];
  uploadedModels?: CustomUploadedModel[];
  lyricPlacement?: LyricBoxPlacement;
  isKaraokeStemMode?: boolean; // When true, vocal removal instrumental stem is used as audio
  audioOverrideBuffer?: AudioBuffer;
}

/**
 * Generates and downloads a high-fidelity video combining audio, cinematic visual flows,
 * non-interfering docked spectrum visualizer, dynamic song section markers, and
 * full-height top-to-bottom synchronized lyrics.
 */
export const handleDownloadVideo = async (
  result: SongResult,
  withLyricsOrOptions: boolean | VideoExportOptions,
  onProgress: (progress: number) => void,
  onComplete: () => void,
  onVideoReady?: (info: { blob: Blob; videoUrl: string; fileName: string; title: string; withLyrics: boolean; aspectRatio?: string }) => void
) => {
  const options: VideoExportOptions = typeof withLyricsOrOptions === 'boolean'
    ? { withLyrics: withLyricsOrOptions, aspectRatio: '16:9' }
    : { aspectRatio: '16:9', withLyrics: true, ...withLyricsOrOptions };

  const withLyrics = !!options.withLyrics;
  const aspectRatio = options.aspectRatio || '16:9';
  const visualizerTheme = options.visualizerTheme || 'neon-spectrum';
  const clipDurationSec = options.clipDurationSec;

  logFunctionCall('handleDownloadVideo', { resultId: result.id, withLyrics, aspectRatio, visualizerTheme });

  // If full multi-scene storyboard is provided, delegate to multi-scene character engine
  if (options.scenes && options.scenes.length > 0) {
    try {
      await renderFullMultiSceneMusicVideo(
        options.scenes,
        result,
        options.uploadedModels || [],
        options,
        onProgress,
        onComplete,
        onVideoReady
      );
      return;
    } catch (e: any) {
      console.warn("Multi-scene engine error, falling back to standard renderer:", e);
    }
  }

  let rawAudio: string | null = null;
  if (result.audioBase64 && result.audioBase64 !== '[omitted]' && result.audioBase64.length > 50) {
    rawAudio = createAudioUrlFromBase64(result.audioBase64, 'audio/wav');
  } else if (result.audioUrl && result.audioUrl !== '[omitted]' && !result.audioUrl.includes('#procedural')) {
    rawAudio = result.audioUrl;
  }

  if (!rawAudio) {
    alert("No valid audio stream available for video export. Please play or regenerate the track first.");
    onComplete();
    return;
  }

  if (rawAudio && !rawAudio.startsWith('http') && !rawAudio.startsWith('data:') && !rawAudio.startsWith('blob:')) {
    rawAudio = `data:audio/wav;base64,${rawAudio}`;
  }

  // Set up Web Audio Context and decode complete AudioBuffer for 100% reliable full-length render
  let audioCtx: AudioContext | null = null;
  let audioBuffer: AudioBuffer | null = null;
  let totalDuration = 0;

  try {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }

    const res = await fetch(rawAudio);
    const arrayBuf = await res.arrayBuffer();
    audioBuffer = await audioCtx.decodeAudioData(arrayBuf);
    totalDuration = audioBuffer.duration;
  } catch (decodeErr) {
    console.warn("[Video Export] AudioBuffer decode error, attempting fallback audio element:", decodeErr);
  }

  if (!audioBuffer || totalDuration <= 0) {
    try {
      const audio = new Audio();
      if (rawAudio.startsWith('http')) audio.crossOrigin = "anonymous";
      audio.src = rawAudio;
      await new Promise<void>((resolve) => {
        audio.onloadedmetadata = () => resolve();
        audio.onerror = () => resolve();
        setTimeout(resolve, 4000);
      });
      if (audio.duration && isFinite(audio.duration) && audio.duration > 0) {
        totalDuration = audio.duration;
      }
    } catch {}
  }

  if (totalDuration <= 0) {
    totalDuration = 180;
  }

  if (clipDurationSec && clipDurationSec > 0 && clipDurationSec < totalDuration) {
    totalDuration = clipDurationSec;
  }

  // Setup Canvas dimensions based on aspect ratio
  let canvasWidth = 1920;
  let canvasHeight = 1080;

  if (aspectRatio === '9:16') {
    canvasWidth = 1080;
    canvasHeight = 1920;
  } else if (aspectRatio === '1:1') {
    canvasWidth = 1080;
    canvasHeight = 1080;
  } else {
    canvasWidth = 1920;
    canvasHeight = 1080;
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onComplete();
    return;
  }

  // Load cover image with timeout safety
  let img: HTMLImageElement | null = null;
  if (result.coverImageUrl) {
    try {
      const tempImg = new Image();
      if (!result.coverImageUrl.startsWith('data:')) {
        tempImg.crossOrigin = "anonymous";
      }
      tempImg.src = result.coverImageUrl;
      await new Promise<void>((resolve) => {
        if (tempImg.complete) {
          resolve();
          return;
        }
        const timer = setTimeout(() => resolve(), 3500);
        tempImg.onload = () => { clearTimeout(timer); resolve(); };
        tempImg.onerror = () => { clearTimeout(timer); resolve(); };
      });
      if (tempImg.naturalWidth > 0) {
        img = tempImg;
      }
    } catch (e) {
      console.warn("Failed to load cover image, generating procedural design:", e);
    }
  }

  if (!img) {
    try {
      const fallbackSvgDataUrl = createProceduralCoverArtSvg(result.title || 'Music Track', result.originalPrompt || 'Music');
      const fallbackImg = new Image();
      fallbackImg.src = fallbackSvgDataUrl;
      await new Promise<void>((resolve) => {
        if (fallbackImg.complete) {
          resolve();
          return;
        }
        fallbackImg.onload = () => resolve();
        fallbackImg.onerror = () => resolve();
      });
      if (fallbackImg.naturalWidth > 0) {
        img = fallbackImg;
      }
    } catch (fallbackErr) {
      console.warn("Procedural cover art fallback failed:", fallbackErr);
    }
  }

  // Parse timed lyrics and song section periods with Pre-Render Verification
  const rawLyricsText = result.lyrics || result.customLyrics || '';
  let timedLyrics: TimedLyricItem[] = withLyrics ? parseTimedLyrics(rawLyricsText) : [];

  // Pre-Render Step 1: Double-check official lyrics on file before pushing to final render
  const verificationResult = verifyOfficialLyricsFromFile(rawLyricsText, timedLyrics);
  console.log('[Lyric Pre-Render Check]', verificationResult.report);
  if (onProgress) {
    onProgress(1);
  }

  // Pre-Render Step 2: TikTok-style vocal waveform analysis & word-by-word transient alignment
  if (withLyrics && timedLyrics.length > 0) {
    timedLyrics = computeTikTokWordTimings(timedLyrics, audioBuffer);
  }

  const songSectionPeriods: SongSectionPeriod[] = extractSongSectionPeriods(rawLyricsText, totalDuration);

  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  const dest = audioCtx.createMediaStreamDestination();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.8;
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  const gainNode = audioCtx.createGain();

  // Stem Separation for Karaoke Video: If karaoke stem mode is requested, remove vocals!
  let effectiveAudioBuffer = options.audioOverrideBuffer || audioBuffer;
  if (options.isKaraokeStemMode && audioBuffer && !options.audioOverrideBuffer) {
    try {
      console.log("[Video Export] Applying real-time Web Audio stem separation to remove vocals for Karaoke Video...");
      const stems = separateVocalStems(audioBuffer, 0.94);
      effectiveAudioBuffer = stems.instrumentalBuffer;
      console.log("[Video Export] Applied stem separation: lead vocals removed successfully for Karaoke Video!");
    } catch (stemErr) {
      console.warn("[Video Export] Stem separation fallback to standard audio:", stemErr);
    }
  }

  let bufferSource: AudioBufferSourceNode | null = null;
  if (effectiveAudioBuffer) {
    bufferSource = audioCtx.createBufferSource();
    bufferSource.buffer = effectiveAudioBuffer;
    bufferSource.connect(analyser);
    analyser.connect(gainNode);
    gainNode.connect(dest);
  }

  const fadeSecs = result.fadeOutDuration !== undefined 
    ? result.fadeOutDuration 
    : (result.enableFadeOut ? 2 : 0);

  if (fadeSecs > 0 && totalDuration > fadeSecs) {
    const fadeStart = totalDuration - fadeSecs;
    gainNode.gain.setValueAtTime(1.0, 0);
    gainNode.gain.setValueAtTime(1.0, fadeStart);
    gainNode.gain.linearRampToValueAtTime(0.0001, totalDuration);
  }

  const stream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...stream.getVideoTracks()];
  if (dest && dest.stream.getAudioTracks().length > 0) {
    combinedTracks.push(...dest.stream.getAudioTracks());
  }
  const combined = new MediaStream(combinedTracks);

  let mimeType = 'video/webm';
  let extension = 'webm';

  const formatCandidates = [
    { mime: 'video/mp4;codecs=h264,aac', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=h264', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
  ];

  for (const fmt of formatCandidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(fmt.mime)) {
      mimeType = fmt.mime;
      extension = fmt.ext;
      break;
    }
  }

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 5500000 });
  } catch (recErr) {
    console.warn("[Video Export] MediaRecorder with mimeType failed, trying default:", recErr);
    recorder = new MediaRecorder(combined);
  }

  const chunks: Blob[] = [];
  recorder.ondataavailable = e => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  // Pre-render blurred background canvas
  let blurredBgCanvas: HTMLCanvasElement | null = null;
  if (img) {
    blurredBgCanvas = document.createElement('canvas');
    blurredBgCanvas.width = canvasWidth;
    blurredBgCanvas.height = canvasHeight;
    const bCtx = blurredBgCanvas.getContext('2d');
    if (bCtx) {
      bCtx.filter = 'blur(50px)';
      bCtx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      bCtx.filter = 'none';
      bCtx.fillStyle = 'rgba(10, 15, 30, 0.85)';
      bCtx.fillRect(0, 0, canvasWidth, canvasHeight);
    }
  }

  let isFinished = false;
  let intervalTimerId: any = null;
  let renderStartTime = performance.now();
  let lastProgress = -1;

  // Floating atmospheric dust particle cache
  const particles = Array.from({ length: 35 }, () => ({
    x: Math.random() * canvasWidth,
    y: Math.random() * canvasHeight,
    radius: Math.random() * 2.5 + 0.8,
    vx: (Math.random() - 0.5) * 0.4,
    vy: -Math.random() * 0.6 - 0.2,
    alpha: Math.random() * 0.4 + 0.1
  }));

  const cleanupTimer = () => {
    if (intervalTimerId) {
      clearInterval(intervalTimerId);
      intervalTimerId = null;
    }
  };

  const finishRecording = () => {
    if (isFinished) return;
    isFinished = true;
    cleanupTimer();

    if (bufferSource) {
      try { bufferSource.stop(); } catch (e) {}
    }

    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch (e) {
        console.warn("Error stopping recorder:", e);
      }
    }
  };

  recorder.onstop = () => {
    try {
      const finalMime = recorder.mimeType || mimeType;
      const blob = new Blob(chunks, { type: finalMime });
      if (blob.size === 0) {
        throw new Error("Recorded video buffer is empty.");
      }
      const downloadUrl = URL.createObjectURL(blob);
      const sanitizeName = (result.title || 'Lyria_Song').replace(/[^a-zA-Z0-9_-]/g, '_');
      const ratioTag = aspectRatio === '9:16'
        ? (options.isKaraokeStemMode ? 'Karaoke_VocalRemoved_9x16' : (withLyrics ? 'MusicLyricVideo_9x16' : 'Cinematic_9x16'))
        : (aspectRatio === '1:1'
          ? (options.isKaraokeStemMode ? 'Karaoke_VocalRemoved_1x1' : (withLyrics ? 'MusicLyricVideo_1x1' : 'Square_1x1'))
          : (options.isKaraokeStemMode ? 'Karaoke_VocalRemoved_16x9' : (withLyrics ? 'Music_Lyric_Video_16x9' : 'Cinematic_16x9')));
      const fileName = `${sanitizeName}_${ratioTag}.${extension}`;
      
      if (onVideoReady) {
        onVideoReady({
          blob,
          videoUrl: downloadUrl,
          fileName,
          title: result.title || 'Track Composition',
          withLyrics,
          aspectRatio
        });
      } else {
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          try {
            document.body.removeChild(link);
            URL.revokeObjectURL(downloadUrl);
          } catch (e) {}
        }, 5000);
      }
    } catch (err: any) {
      console.error("Error creating video download link:", err);
      alert(`Video download failed: ${err?.message || 'Unknown error'}`);
    } finally {
      if (audioCtx && audioCtx.state !== 'closed') {
        try { audioCtx.close(); } catch (e) {}
      }
      onComplete();
    }
  };

  // Helper to wrap text into lines fitting max width
  const wrapText = (context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let line = '';

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = context.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        lines.push(line.trim());
        line = words[n] + ' ';
      } else {
        line = testLine;
      }
    }
    lines.push(line.trim());
    return lines;
  };

  // Get active song section based on currentTime
  const getCurrentSection = (time: number): SongSectionPeriod => {
    for (const sec of songSectionPeriods) {
      if (time >= sec.startTimeSec && time < sec.endTimeSec) {
        return sec;
      }
    }
    return songSectionPeriods[0] || {
      name: 'Verse',
      type: 'verse',
      startTimeSec: 0,
      endTimeSec: totalDuration,
      color: '#818cf8'
    };
  };

  // Color theme generator
  const getThemeColors = () => {
    if (visualizerTheme === 'cyber-glow') {
      return {
        primary: '#06b6d4',
        secondary: '#3b82f6',
        accent: '#8b5cf6',
        gradStart: 'rgba(6, 182, 212, 0.95)',
        gradEnd: 'rgba(139, 92, 246, 0.85)'
      };
    } else if (visualizerTheme === 'vintage-gold') {
      return {
        primary: '#f59e0b',
        secondary: '#d97706',
        accent: '#fbbf24',
        gradStart: 'rgba(251, 191, 36, 0.95)',
        gradEnd: 'rgba(217, 119, 6, 0.85)'
      };
    } else if (visualizerTheme === 'minimal-white') {
      return {
        primary: '#ffffff',
        secondary: '#cbd5e1',
        accent: '#94a3b8',
        gradStart: 'rgba(255, 255, 255, 0.95)',
        gradEnd: 'rgba(148, 163, 184, 0.85)'
      };
    } else {
      return {
        primary: '#ec4899',
        secondary: '#a855f7',
        accent: '#38bdf8',
        gradStart: 'rgba(236, 72, 153, 0.95)',
        gradEnd: 'rgba(56, 189, 248, 0.95)'
      };
    }
  };

  const theme = getThemeColors();

  const draw = () => {
    if (!ctx || isFinished) return;

    const currentTime = (performance.now() - renderStartTime) / 1000;
    const currentSection = getCurrentSection(currentTime);

    // Audio Analysis & Bass energy computation
    try {
      analyser.getByteFrequencyData(dataArray);
    } catch {}

    let bassSum = 0;
    for (let b = 0; b < 10; b++) bassSum += dataArray[b] || 0;
    const bassPulse = bassSum / (10 * 255); // 0.0 to 1.0

    // 1. Draw Background & Ambient Atmosphere
    if (blurredBgCanvas) {
      ctx.drawImage(blurredBgCanvas, 0, 0, canvasWidth, canvasHeight);
    } else {
      const grad = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
      grad.addColorStop(0, '#0a0f1d');
      grad.addColorStop(0.5, '#121829');
      grad.addColorStop(1, '#050811');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    // Atmospheric Floating Dust Particles
    ctx.save();
    for (const p of particles) {
      p.y += p.vy;
      p.x += p.vx;
      if (p.y < 0) p.y = canvasHeight;
      if (p.x < 0) p.x = canvasWidth;
      if (p.x > canvasWidth) p.x = 0;

      ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * (0.8 + bassPulse * 0.4)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Format specific layout rendering
    if (aspectRatio === '9:16') {
      // ================= 9:16 VERTICAL FORMAT (TikTok / Reels / Shorts) =================
      const centerX = 540;

      // Top Header: Song Title & Section Marker Badge
      ctx.save();
      // Section Badge
      const sectionBadgeText = `● ${currentSection.name.toUpperCase()}`;
      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      const badgeMetrics = ctx.measureText(sectionBadgeText);
      const badgeW = badgeMetrics.width + 36;
      const badgeH = 40;
      const badgeX = centerX - badgeW / 2;
      const badgeY = 90;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = currentSection.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = currentSection.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sectionBadgeText, centerX, badgeY + badgeH / 2);

      // Track Title
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px "Inter", sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 12;
      ctx.fillText(result.title || 'Master Composition', centerX, 170);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
      ctx.font = '600 22px "Inter", sans-serif';
      ctx.fillText(result.artist || 'RLM Pro Studio', centerX, 215);
      ctx.restore();

      // Centered Cinematic Visualizer with Ken Burns drift
      const artSize = 640;
      const artX = (1080 - artSize) / 2;
      const artY = 270;
      const scale = 1.0 + Math.sin(currentTime * 0.15) * 0.04 + bassPulse * 0.02;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(artX, artY, artSize, artSize, 32);
      ctx.clip();

      ctx.save();
      ctx.translate(artX + artSize / 2, artY + artSize / 2);
      ctx.scale(scale, scale);
      if (img) {
        ctx.drawImage(img, -artSize / 2, -artSize / 2, artSize, artSize);
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(-artSize / 2, -artSize / 2, artSize, artSize);
      }
      ctx.restore();

      // Film grain overlay & subtle glass border
      ctx.restore();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 3;
      ctx.strokeRect(artX, artY, artSize, artSize);

      // Full-Height Lyrics Area in Lower Half (Top to Bottom: y 940 to 1620)
      if (withLyrics && timedLyrics.length > 0) {
        let activeIdx = -1;
        for (let i = 0; i < timedLyrics.length; i++) {
          if (currentTime >= timedLyrics[i].time) {
            activeIdx = i;
          } else {
            break;
          }
        }

        const lyricAreaY = 940;
        const lyricAreaH = 660;
        const lyricAreaW = 960;
        const lyricAreaX = (1080 - lyricAreaW) / 2;

        // Container backdrop
        ctx.save();
        ctx.fillStyle = 'rgba(10, 15, 30, 0.88)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(lyricAreaX, lyricAreaY, lyricAreaW, lyricAreaH, 28);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Render multi-line lyrics stream
        if (activeIdx >= 0) {
          const currentItem = timedLyrics[activeIdx];
          const prevItem = activeIdx > 0 ? timedLyrics[activeIdx - 1] : null;
          const nextItem = activeIdx < timedLyrics.length - 1 ? timedLyrics[activeIdx + 1] : null;

          // Previous line
          if (prevItem && !prevItem.isSectionHeader) {
            ctx.save();
            ctx.font = '500 28px "Inter", sans-serif';
            ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.textAlign = 'center';
            ctx.fillText(prevItem.text, centerX, lyricAreaY + 110);
            ctx.restore();
          }

          // Active line (prominently illuminated)
          ctx.save();
          const activeText = currentItem.text;
          ctx.font = 'bold 44px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          // Glowing pill around active lyric
          const activeBoxW = lyricAreaW - 80;
          const activeBoxH = 140;
          const activeBoxY = lyricAreaY + 230;

          ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
          ctx.strokeStyle = currentSection.color;
          ctx.lineWidth = 2.5;
          ctx.shadowColor = currentSection.color;
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.roundRect(centerX - activeBoxW / 2, activeBoxY - activeBoxH / 2, activeBoxW, activeBoxH, 20);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Active line text with stroke
          ctx.save();
          ctx.font = 'bold 42px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const wrapped = wrapText(ctx, activeText, activeBoxW - 40);
          let textY = activeBoxY - ((wrapped.length - 1) * 26);
          for (const line of wrapped) {
            ctx.strokeStyle = '#020617';
            ctx.lineWidth = 8;
            ctx.strokeText(line, centerX, textY);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(line, centerX, textY);
            textY += 52;
          }
          ctx.restore();

          // Next upcoming line
          if (nextItem && !nextItem.isSectionHeader) {
            ctx.save();
            ctx.font = '600 32px "Inter", sans-serif';
            ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
            ctx.textAlign = 'center';
            ctx.fillText(nextItem.text, centerX, lyricAreaY + 440);
            ctx.restore();
          }
        }
      }

      // Bottom Audio Visualizer Spectrum
      const barCount = 48;
      const barWidth = (1080 - 160) / barCount;
      const startX = 80;
      const baseY = 1780;

      for (let i = 0; i < barCount; i++) {
        const binIndex = Math.floor((i / barCount) * (bufferLength * 0.75));
        const value = dataArray[binIndex] || 0;
        const percent = value / 255;
        const barHeight = Math.max(6, percent * 110);

        const grad = ctx.createLinearGradient(0, baseY, 0, baseY - barHeight);
        grad.addColorStop(0, theme.gradStart);
        grad.addColorStop(1, theme.gradEnd);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(startX + i * barWidth + 1.5, baseY - barHeight, barWidth - 3, barHeight, 4);
        ctx.fill();
      }

    } else if (aspectRatio === '1:1') {
      // ================= 1:1 SQUARE FORMAT (Instagram / Social Feed) =================
      const artSize = 1080;
      const scale = 1.0 + Math.sin(currentTime * 0.15) * 0.03;

      ctx.save();
      ctx.translate(540, 540);
      ctx.scale(scale, scale);
      if (img) {
        ctx.drawImage(img, -540, -540, artSize, artSize);
      }
      ctx.restore();

      // Dark gradient overlay for bottom half
      const bottomGrad = ctx.createLinearGradient(0, 480, 0, 1080);
      bottomGrad.addColorStop(0, 'rgba(10, 15, 30, 0)');
      bottomGrad.addColorStop(0.4, 'rgba(10, 15, 30, 0.85)');
      bottomGrad.addColorStop(1, 'rgba(5, 8, 18, 0.98)');
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(0, 480, 1080, 600);

      // Section Badge
      ctx.save();
      const badgeText = `● ${currentSection.name.toUpperCase()}`;
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = currentSection.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(50, 50, 180, 40, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = currentSection.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, 140, 70);
      ctx.restore();

      // Lyrics in lower third
      if (withLyrics && timedLyrics.length > 0) {
        let activeIdx = -1;
        for (let i = 0; i < timedLyrics.length; i++) {
          if (currentTime >= timedLyrics[i].time) activeIdx = i;
          else break;
        }

        if (activeIdx >= 0) {
          const currentItem = timedLyrics[activeIdx];
          const lines = wrapText(ctx, currentItem.text, 920);
          ctx.save();
          ctx.font = 'bold 42px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          let startY = 720;
          for (const line of lines) {
            ctx.strokeStyle = '#020617';
            ctx.lineWidth = 7;
            ctx.strokeText(line, 540, startY);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(line, 540, startY);
            startY += 52;
          }
          ctx.restore();
        }
      }

      // Spectrum visualizer along bottom edge
      const barCount = 48;
      const barWidth = (1080 - 120) / barCount;
      const startX = 60;
      const baseY = 1030;

      for (let i = 0; i < barCount; i++) {
        const binIndex = Math.floor((i / barCount) * (bufferLength * 0.75));
        const value = dataArray[binIndex] || 0;
        const percent = value / 255;
        const barHeight = Math.max(4, percent * 90);

        const grad = ctx.createLinearGradient(0, baseY, 0, baseY - barHeight);
        grad.addColorStop(0, theme.gradStart);
        grad.addColorStop(1, theme.gradEnd);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(startX + i * barWidth + 2, baseY - barHeight, barWidth - 4, barHeight, 4);
        ctx.fill();
      }

      // Track Title
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(result.title || 'Track Title', 60, 920);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = '600 20px "Inter", sans-serif';
      ctx.fillText(result.artist || 'RLM Pro Studio', 60, 955);

    } else {
      // ================= 16:9 WIDESCREEN FORMAT (MASTER MUSIC VIDEO & KARAOKE) =================
      const placement = options.lyricPlacement;
      const isTopPreset = placement?.preset === 'top';
      const isBottomPreset = placement?.preset === 'bottom';
      const isLeftPreset = placement?.preset === 'left';
      const isCustomPreset = placement?.preset === 'custom';

      let visualX = 35;
      let visualY = 35;
      let visualW = 940 - 50;
      let visualH = 800;

      let specBoxX = 35;
      let specBoxY = 860;
      let specBoxW = visualW;
      let specBoxH = 185;

      let lyricsBoxX = 940 + 20;
      let lyricsBoxY = 35;
      let lyricsBoxW = 1920 - lyricsBoxX - 35;
      let lyricsBoxH = 1010;

      if (isLeftPreset) {
        // Preset: Left Side (Top-to-bottom reading column)
        lyricsBoxX = 35;
        lyricsBoxY = 35;
        lyricsBoxW = 740;
        lyricsBoxH = 1010;

        visualX = 795;
        visualY = 35;
        visualW = 1920 - 795 - 35;
        visualH = 800;

        specBoxX = 795;
        specBoxY = 860;
        specBoxW = visualW;
        specBoxH = 185;
      } else if (isBottomPreset) {
        // Preset: Bottom Screen (Cinematic subtitle lower-third)
        visualX = 35;
        visualY = 35;
        visualW = 1920 - 70;
        visualH = 750;

        specBoxX = 50;
        specBoxY = 690;
        specBoxW = 1920 - 100;
        specBoxH = 85;

        lyricsBoxX = 60;
        lyricsBoxY = 800;
        lyricsBoxW = 1920 - 120;
        lyricsBoxH = 245;
      } else if (isTopPreset) {
        // Preset: Top Screen (Upper-third subtitle banner)
        lyricsBoxX = 60;
        lyricsBoxY = 35;
        lyricsBoxW = 1920 - 120;
        lyricsBoxH = 245;

        visualX = 35;
        visualY = 300;
        visualW = 1920 - 70;
        visualH = 610;

        specBoxX = 50;
        specBoxY = 930;
        specBoxW = 1920 - 100;
        specBoxH = 115;
      } else if (isCustomPreset && placement) {
        // Custom Drag-and-Drop Placement Coordinates
        const w = (placement.widthPercent / 100) * 1920;
        const h = (placement.heightPercent / 100) * 1080;
        const cx = (placement.xPercent / 100) * 1920;
        const cy = (placement.yPercent / 100) * 1080;

        lyricsBoxW = Math.max(320, Math.min(1860, w));
        lyricsBoxH = Math.max(160, Math.min(1020, h));
        lyricsBoxX = Math.max(20, Math.min(1920 - lyricsBoxW - 20, cx - lyricsBoxW / 2));
        lyricsBoxY = Math.max(20, Math.min(1080 - lyricsBoxH - 20, cy - lyricsBoxH / 2));

        visualX = 35;
        visualY = 35;
        visualW = 1920 - 70;
        visualH = 1010;

        specBoxX = 50;
        specBoxY = 940;
        specBoxW = 1820;
        specBoxH = 100;
      }

      // ----------------- CINEMATIC VISUALIZER & DOCKED SPECTRUM -----------------
      const scale = 1.0 + Math.sin(currentTime * 0.12) * 0.05 + bassPulse * 0.02;
      const panX = Math.sin(currentTime * 0.1) * 15;

      ctx.save();
      // Rounded viewport for cinematic visualizer
      ctx.beginPath();
      ctx.roundRect(visualX, visualY, visualW, visualH, 28);
      ctx.clip();

      ctx.save();
      ctx.translate(visualX + visualW / 2 + panX, visualY + visualH / 2);
      ctx.scale(scale, scale);
      if (img) {
        ctx.drawImage(img, -visualW / 2 - 20, -visualH / 2 - 20, visualW + 40, visualH + 40);
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(-visualW / 2, -visualH / 2, visualW, visualH);
      }
      ctx.restore();

      // Volumetric lighting beam on bass hit
      if (bassPulse > 0.3) {
        const lightGrad = ctx.createRadialGradient(
          visualX + visualW * 0.7, visualY + 60, 10,
          visualX + visualW * 0.7, visualY + 60, visualW * 0.9
        );
        lightGrad.addColorStop(0, `rgba(244, 63, 94, ${bassPulse * 0.4})`);
        lightGrad.addColorStop(0.5, `rgba(168, 85, 247, ${bassPulse * 0.2})`);
        lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lightGrad;
        ctx.fillRect(visualX, visualY, visualW, visualH);
      }

      // Top-left Track Pill inside visualizer
      ctx.fillStyle = 'rgba(10, 15, 30, 0.75)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(visualX + 24, visualY + 24, 380, 72, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(result.title || 'Master Composition', visualX + 44, visualY + 38);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
      ctx.font = '600 16px "Inter", sans-serif';
      ctx.fillText(result.artist || 'RLM Pro Studio', visualX + 44, visualY + 66);

      // Section Indicator Tag inside visualizer
      const sectionTagText = `🎬 SCENE • ${currentSection.name.toUpperCase()}`;
      ctx.font = 'bold 16px "JetBrains Mono", monospace';
      const sWidth = ctx.measureText(sectionTagText).width + 30;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = currentSection.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(visualX + visualW - sWidth - 24, visualY + 24, sWidth, 38, 19);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = currentSection.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sectionTagText, visualX + visualW - sWidth / 2 - 24, visualY + 43);

      ctx.restore();

      // Border outline for cinematic visualizer
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(visualX, visualY, visualW, visualH, 28);
      ctx.stroke();

      // DOCKED AUDIO VISUALIZER (Safely contained and dynamically placed based on layout preset)
      // Zero interference with lyrics!
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(specBoxX, specBoxY, specBoxW, specBoxH, 24);
      ctx.fill();
      ctx.stroke();

      // Spectrum Header Info
      ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`AUDIO SPECTRUM FREQUENCY DOCK • ${result.musicalKey || '440Hz'} • ${result.bpm ? `${result.bpm} BPM` : 'MASTER'}`, specBoxX + 24, specBoxY + 20);

      // Spectrum Bars
      const specBarCount = 44;
      const specStartX = specBoxX + 24;
      const specAvailableW = specBoxW - 48;
      const specBarW = specAvailableW / specBarCount;
      const specBaseY = specBoxY + specBoxH - 24;

      for (let i = 0; i < specBarCount; i++) {
        const binIndex = Math.floor((i / specBarCount) * (bufferLength * 0.75));
        const value = dataArray[binIndex] || 0;
        const percent = value / 255;
        const barHeight = Math.max(5, percent * 95);

        const grad = ctx.createLinearGradient(0, specBaseY, 0, specBaseY - barHeight);
        grad.addColorStop(0, theme.gradStart);
        grad.addColorStop(1, theme.gradEnd);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(specStartX + i * specBarW + 2, specBaseY - barHeight, specBarW - 4, barHeight, 4);
        ctx.fill();
      }
      ctx.restore();

      // ----------------- LYRICS STAGE CONTAINER -----------------
      ctx.save();
      // Dedicated Top-to-Bottom Obsidian Teleprompter Container
      ctx.fillStyle = 'rgba(10, 15, 30, 0.95)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(lyricsBoxX, lyricsBoxY, lyricsBoxW, lyricsBoxH, 28);
      ctx.fill();
      ctx.stroke();

      // Top Bar: Dynamic Song Section Badge (e.g. [INTRO], [VERSE 1], [CHORUS], [SOLO], [BRIDGE], [OUTRO])
      const headerY = lyricsBoxY + (lyricsBoxH < 300 ? 12 : 32);

      // Section Badge
      const secBadgeText = `● ${currentSection.name.toUpperCase()}`;
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      const sBadgeW = ctx.measureText(secBadgeText).width + 32;
      const sBadgeH = lyricsBoxH < 300 ? 36 : 46;

      ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      ctx.strokeStyle = currentSection.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = currentSection.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(lyricsBoxX + 24, headerY, sBadgeW, sBadgeH, sBadgeH / 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = currentSection.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(secBadgeText, lyricsBoxX + 24 + sBadgeW / 2, headerY + sBadgeH / 2);
      ctx.shadowBlur = 0;

      // Stage Title
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = 'bold 16px "Inter", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const isVerticalReading = placement?.direction === 'vertical-top-to-bottom' || isLeftPreset;
      ctx.fillText(
        options.isKaraokeStemMode
          ? '🎤 KARAOKE • VOCALS REMOVED'
          : (isVerticalReading ? '📜 TOP-TO-BOTTOM TELEPROMPTER' : '🎤 SYNCHRONIZED LYRICS'),
        lyricsBoxX + lyricsBoxW - 24,
        headerY + sBadgeH / 2
      );

      // Section progress bar
      const pSecStart = currentSection.startTimeSec;
      const pSecEnd = currentSection.endTimeSec;
      const secProgress = Math.max(0, Math.min(1, (currentTime - pSecStart) / (pSecEnd - pSecStart || 1)));

      const pBarX = lyricsBoxX + 24;
      const pBarY = headerY + sBadgeH + (lyricsBoxH < 300 ? 8 : 16);
      const pBarW = lyricsBoxW - 48;
      const pBarH = 4;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.roundRect(pBarX, pBarY, pBarW, pBarH, 2);
      ctx.fill();

      ctx.fillStyle = currentSection.color;
      ctx.beginPath();
      ctx.roundRect(pBarX, pBarY, pBarW * secProgress, pBarH, 2);
      ctx.fill();

      // Divider line
      if (lyricsBoxH >= 300) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lyricsBoxX + 32, pBarY + 16);
        ctx.lineTo(lyricsBoxX + lyricsBoxW - 32, pBarY + 16);
        ctx.stroke();
      }

      // Multi-Line Lyrics Scroll Viewport
      if (withLyrics && timedLyrics.length > 0) {
        let activeIdx = -1;
        for (let i = 0; i < timedLyrics.length; i++) {
          if (currentTime >= timedLyrics[i].time) {
            activeIdx = i;
          } else {
            break;
          }
        }

        const isCompact = lyricsBoxH < 350;
        const centerLyY = isCompact
          ? (lyricsBoxY + lyricsBoxH / 2 + 18)
          : (lyricsBoxY + lyricsBoxH / 2 + 20);
        const centerX = lyricsBoxX + lyricsBoxW / 2;

        if (activeIdx >= 0) {
          const currentItem = timedLyrics[activeIdx];
          const prevItem2 = activeIdx >= 2 ? timedLyrics[activeIdx - 2] : null;
          const prevItem1 = activeIdx >= 1 ? timedLyrics[activeIdx - 1] : null;
          const nextItem1 = activeIdx < timedLyrics.length - 1 ? timedLyrics[activeIdx + 1] : null;
          const nextItem2 = activeIdx < timedLyrics.length - 2 ? timedLyrics[activeIdx + 2] : null;

          // In standard/tall view: show 2 previous lines. In compact: show 1 previous line if space permits
          if (!isCompact && prevItem2 && !prevItem2.isSectionHeader) {
            ctx.font = '500 24px "Inter", sans-serif';
            ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(prevItem2.text, centerX, centerLyY - 260);
          }

          if (prevItem1 && !prevItem1.isSectionHeader) {
            ctx.font = isCompact ? '500 20px "Inter", sans-serif' : '500 30px "Inter", sans-serif';
            ctx.fillStyle = 'rgba(148, 163, 184, 0.50)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(prevItem1.text, centerX, isCompact ? centerLyY - 60 : centerLyY - 150);
          }

          // 3. Current Active Line (prominent illuminated focal point)
          const activeText = currentItem.text;
          const maxTextW = lyricsBoxW - 120;
          ctx.font = 'bold 46px "Inter", sans-serif';
          let wrappedActive = wrapText(ctx, activeText, maxTextW);

          if (wrappedActive.length > 2) {
            ctx.font = 'bold 38px "Inter", sans-serif';
            wrappedActive = wrapText(ctx, activeText, maxTextW);
          }

          const lineH = 58;
          const totalActiveH = wrappedActive.length * lineH;
          const cardPaddingY = 36;
          const cardH = totalActiveH + cardPaddingY * 2;
          const cardW = lyricsBoxW - 64;
          const cardX = lyricsBoxX + 32;
          const cardY = centerLyY - cardH / 2;

          // Glowing active card
          ctx.save();
          const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
          cardGrad.addColorStop(0, 'rgba(30, 41, 59, 0.95)');
          cardGrad.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
          ctx.fillStyle = cardGrad;
          ctx.strokeStyle = currentSection.color;
          ctx.lineWidth = 3;
          ctx.shadowColor = currentSection.color;
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.roundRect(cardX, cardY, cardW, cardH, 24);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Active text rendering with TikTok-style word-by-word vocal highlights
          ctx.save();
          ctx.font = 'bold 44px "Inter", sans-serif';
          ctx.textBaseline = 'middle';
          let curY = cardY + cardPaddingY + lineH / 2;

          const wordsList = currentItem.words || (currentItem.text ? currentItem.text.split(/\s+/).map((w, idx, arr) => {
            const start = (currentItem.time || 0) + (idx / Math.max(1, arr.length)) * ((currentItem.endTime || currentItem.time + 4) - currentItem.time);
            const end = (currentItem.time || 0) + ((idx + 1) / Math.max(1, arr.length)) * ((currentItem.endTime || currentItem.time + 4) - currentItem.time);
            return { word: w, start, end };
          }) : []);

          if (wordsList.length > 0 && wrappedActive.length <= 2) {
            const spaceW = ctx.measureText(' ').width;
            const wordWidths = wordsList.map(w => ctx.measureText(w.word).width);
            const totalRowWidth = wordWidths.reduce((a, b) => a + b, 0) + (wordsList.length - 1) * spaceW;
            let startX = centerX - totalRowWidth / 2;

            for (let i = 0; i < wordsList.length; i++) {
              const wObj = wordsList[i];
              const isWordActive = currentTime >= wObj.start && currentTime < wObj.end;
              const isWordPast = currentTime >= wObj.end;
              const wordW = wordWidths[i];

              ctx.save();
              if (isWordActive) {
                // TikTok active word highlight: bright yellow glowing badge pill
                const pillX = startX - 6;
                const pillY = curY - 26;
                const pillW = wordW + 12;
                const pillH = 52;
                
                ctx.fillStyle = '#fde047';
                ctx.shadowColor = '#fde047';
                ctx.shadowBlur = 18;
                ctx.beginPath();
                ctx.roundRect(pillX, pillY, pillW, pillH, 12);
                ctx.fill();

                ctx.fillStyle = '#0f172a';
                ctx.font = 'black 46px "Inter", sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText(wObj.word, startX, curY);
              } else if (isWordPast) {
                // Sung words: bright white with dark outline
                ctx.strokeStyle = '#020617';
                ctx.lineWidth = 6;
                ctx.textAlign = 'left';
                ctx.strokeText(wObj.word, startX, curY);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(wObj.word, startX, curY);
              } else {
                // Upcoming words: soft readable white/slate
                ctx.strokeStyle = 'rgba(2, 6, 23, 0.5)';
                ctx.lineWidth = 4;
                ctx.textAlign = 'left';
                ctx.strokeText(wObj.word, startX, curY);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
                ctx.fillText(wObj.word, startX, curY);
              }
              ctx.restore();

              startX += wordW + spaceW;
            }
          } else {
            ctx.textAlign = 'center';
            for (const line of wrappedActive) {
              ctx.strokeStyle = '#020617';
              ctx.lineWidth = 8;
              ctx.strokeText(line, centerX, curY);
              ctx.fillStyle = '#ffffff';
              ctx.fillText(line, centerX, curY);
              curY += lineH;
            }
          }
          ctx.restore();

          // 4. Next Upcoming Line 1 (clean white/slate preview for the singer)
          if (nextItem1 && !nextItem1.isSectionHeader) {
            ctx.font = isCompact ? '600 22px "Inter", sans-serif' : '600 34px "Inter", sans-serif';
            ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(nextItem1.text, centerX, isCompact ? centerLyY + 60 : centerLyY + 170);
          }

          // 5. Next Upcoming Line 2 (shown in tall/column mode)
          if (!isCompact && nextItem2 && !nextItem2.isSectionHeader) {
            ctx.font = '500 28px "Inter", sans-serif';
            ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(nextItem2.text, centerX, centerLyY + 270);
          }

        } else {
          // Instrumental / Intro period before first lyrics
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          // Pulsing note icon
          ctx.font = '72px "Inter", sans-serif';
          ctx.fillText('🎵', centerX, centerLyY - 50);

          ctx.fillStyle = currentSection.color;
          ctx.font = 'bold 36px "JetBrains Mono", monospace';
          ctx.fillText(`— ${currentSection.name.toUpperCase()} (INSTRUMENTAL) —`, centerX, centerLyY + 30);

          ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
          ctx.font = '500 22px "Inter", sans-serif';
          ctx.fillText('Get ready to sing... lyrics cue incoming', centerX, centerLyY + 80);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    // Top-Left Master Timecode Pill
    const formatTime = (secs: number) => {
      const m = Math.floor(secs / 60);
      const s = Math.floor(secs % 60);
      return `${m}:${s.toString().padStart(2, '0')}`;
    };

    ctx.save();
    ctx.fillStyle = 'rgba(10, 15, 30, 0.92)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(50, 50, 270, 48, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⏱ ${formatTime(currentTime)} / ${formatTime(totalDuration)}`, 75, 74);
    ctx.restore();

    // Progress update callback
    if (totalDuration > 0) {
      const currentProgress = Math.min(100, Math.round((currentTime / totalDuration) * 100));
      if (currentProgress !== lastProgress) {
        lastProgress = currentProgress;
        onProgress(currentProgress);
      }
    }

    // Check completion condition
    if (currentTime >= totalDuration) {
      finishRecording();
    }
  };

  // Start rendering tick loop (30 fps)
  intervalTimerId = setInterval(() => draw(), 1000 / 30);

  const maxDuration = totalDuration + 3;
  const timeoutId = setTimeout(() => {
    finishRecording();
  }, maxDuration * 1000);

  try {
    recorder.start(250);
  } catch (recStartErr) {
    console.warn("recorder.start issue:", recStartErr);
  }

  if (bufferSource) {
    try {
      renderStartTime = performance.now();
      bufferSource.start(0);
      bufferSource.onended = () => {
        finishRecording();
      };
    } catch (playErr) {
      console.error("Buffer source playback failed:", playErr);
      clearTimeout(timeoutId);
      finishRecording();
    }
  } else {
    renderStartTime = performance.now();
  }
};
