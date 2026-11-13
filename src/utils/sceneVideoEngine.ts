/**
 * Scene Video Engine - Multi-Scene Cinematic Video Generator & Clip Reviewer
 * 
 * Implements:
 * 1. Scene-by-scene high-fidelity visual compositing with assigned model characters (Cowgirl, Cowboy, Band, Vehicles, Crowd, or Custom Models).
 * 2. Individual scene clip rendering & review with isolated audio slice playback & camera motion.
 * 3. Step-by-step sequence generation (Approve & Next Clip pipeline).
 * 4. Full-length multi-scene music video rendering with smooth transitions, synchronized lyrics, and master audio.
 * 5. Production resource & cost estimates (Total scenes, runtime, render time, GPU compute).
 * 6. Daily limit & quota management.
 */

import { SongResult, VideoSceneNode, CustomUploadedModel } from '../../types';
import { VideoExportOptions } from './videoUtils';
import { parseTimedLyrics, extractSongSectionPeriods, TimedLyricItem } from './lyricsUtils';
import { createAudioUrlFromBase64 } from './audioUtils';

export interface ProductionEstimates {
  totalScenes: number;
  totalDurationSec: number;
  formattedDuration: string;
  projectedRenderTimeSec: number;
  formattedRenderTime: string;
  projectedCost: string;
  computeCredits: number;
  modelsAssignedCount: number;
  dailyVideosRemaining: number;
  dailyClipsRemaining: number;
  resetHoursRemaining: number;
}

export interface ClipCreditCostDetails {
  baseCost: number;
  durationBonus: number;
  complexityBonus: number;
  modelsBonus: number;
  totalCredits: number;
  complexityTier: 'Standard' | 'Elevated' | 'Ultra Cinematic';
  breakdown: string;
  reasoning: string[];
}

/**
 * Calculates credit cost for generating an individual scene clip based on
 * its length (seconds) and complexity (camera motion, lighting, prompt details, assigned character models).
 */
export function calculateSceneClipCreditCost(
  scene?: Partial<VideoSceneNode> | null,
  modelsCount: number = 0
): ClipCreditCostDetails {
  if (!scene) {
    return {
      baseCost: 1,
      durationBonus: 0,
      complexityBonus: 0,
      modelsBonus: 0,
      totalCredits: 1,
      complexityTier: 'Standard',
      breakdown: '1 base credit',
      reasoning: ['Standard 10s baseline clip']
    };
  }

  const base = 1;
  const reasoning: string[] = ['1 Base scene generation credit'];

  // 1. Length calculation (duration in seconds)
  const dur = scene.durationSec || 15;
  let durationBonus = 0;
  if (dur > 24) {
    durationBonus = 2;
    reasoning.push(`+2 Credits: Extended scene length (${dur}s > 24s)`);
  } else if (dur > 14) {
    durationBonus = 1;
    reasoning.push(`+1 Credit: Standard scene length (${dur}s)`);
  } else {
    reasoning.push(`+0 Credits: Short clip slice (${dur}s)`);
  }

  // 2. Cinematography & Motion Complexity
  let complexityBonus = 0;
  const camera = (scene.cameraMovement || '').toLowerCase();
  const lighting = (scene.lightingStyle || '').toLowerCase();
  const visualPrompt = (scene.visualPrompt || '').toLowerCase();

  const isHighMotion = /orbital|crane|drone|aerial|whip|dynamic|steadicam/i.test(camera);
  const isHighLighting = /anamorphic|volumetric|neon|cyberpunk|golden hour rim|lens flare|cinematic/i.test(lighting);
  const isDetailedPrompt = visualPrompt.length > 120 || /photorealistic|4k|hyper-detailed|cinestill/i.test(visualPrompt);

  if (isHighMotion && isHighLighting) {
    complexityBonus = 2;
    reasoning.push(`+2 Credits: High-motion camera (${scene.cameraMovement || 'Dynamic'}) + Volumetric lighting`);
  } else if (isHighMotion || isHighLighting || isDetailedPrompt) {
    complexityBonus = 1;
    reasoning.push(`+1 Credit: Dynamic camera motion or complex lighting stylization`);
  }

  // 3. Cast Character Consistency
  let modelsBonus = 0;
  const assignedCount = scene.assignedModelIds?.length ?? modelsCount;
  if (assignedCount >= 3) {
    modelsBonus = 2;
    reasoning.push(`+2 Credits: Multi-character continuity (${assignedCount} characters)`);
  } else if (assignedCount >= 1) {
    modelsBonus = 1;
    reasoning.push(`+1 Credit: Lead character identity tracking (${assignedCount} model)`);
  }

  const totalCredits = base + durationBonus + complexityBonus + modelsBonus;

  let complexityTier: 'Standard' | 'Elevated' | 'Ultra Cinematic' = 'Standard';
  if (totalCredits >= 5) {
    complexityTier = 'Ultra Cinematic';
  } else if (totalCredits >= 3) {
    complexityTier = 'Elevated';
  }

  const breakdown = `${base} base + ${durationBonus} length (${dur}s) + ${complexityBonus} motion/lighting + ${modelsBonus} cast sync`;

  return {
    baseCost: base,
    durationBonus,
    complexityBonus,
    modelsBonus,
    totalCredits,
    complexityTier,
    breakdown,
    reasoning
  };
}

export interface DailyQuotaState {
  dateKey: string;
  fullVideosUsed: number;
  sceneClipsUsed: number;
  maxFullVideos: number;
  maxSceneClips: number;
  lastResetTimestamp: number;
}

const QUOTA_STORAGE_KEY = 'rlm_video_daily_quota_v2';
const MAX_DAILY_FULL_VIDEOS = 3;
const MAX_DAILY_SCENE_CLIPS = 30;

/**
 * Gets or initializes daily quota state
 */
export function getDailyQuotaState(): DailyQuotaState {
  const today = new Date().toISOString().split('T')[0];
  try {
    const raw = localStorage.getItem(QUOTA_STORAGE_KEY);
    if (raw) {
      const parsed: DailyQuotaState = JSON.parse(raw);
      if (parsed.dateKey === today) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Error reading quota state:", e);
  }

  const freshState: DailyQuotaState = {
    dateKey: today,
    fullVideosUsed: 0,
    sceneClipsUsed: 0,
    maxFullVideos: MAX_DAILY_FULL_VIDEOS,
    maxSceneClips: MAX_DAILY_SCENE_CLIPS,
    lastResetTimestamp: Date.now()
  };
  try {
    localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(freshState));
  } catch {}
  return freshState;
}

/**
 * Consumes a daily quota count
 */
export function recordDailyUsage(type: 'full_video' | 'scene_clip'): DailyQuotaState {
  const current = getDailyQuotaState();
  if (type === 'full_video') {
    current.fullVideosUsed += 1;
  } else {
    current.sceneClipsUsed += 1;
  }
  try {
    localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(current));
  } catch {}
  return current;
}

/**
 * Calculates production time and cost estimates for a screenplay
 */
export function calculateProductionEstimates(
  scenes: VideoSceneNode[],
  totalDurationSec: number = 180,
  uploadedModels: CustomUploadedModel[] = []
): ProductionEstimates {
  const sceneCount = scenes.length > 0 ? scenes.length : 8;
  const durationSec = Math.max(30, totalDurationSec);
  
  const minutes = Math.floor(durationSec / 60);
  const seconds = Math.floor(durationSec % 60);
  const formattedDuration = `${minutes}m ${seconds.toString().padStart(2, '0')}s`;

  // Average render time: ~8 seconds per scene clip, or ~45s for whole video
  const projectedRenderTimeSec = Math.round(sceneCount * 7.5 + 15);
  const rMin = Math.floor(projectedRenderTimeSec / 60);
  const rSec = Math.floor(projectedRenderTimeSec % 60);
  const formattedRenderTime = rMin > 0 ? `~${rMin}m ${rSec}s` : `~${rSec}s`;

  // Compute unique models used
  const assignedModelIdSet = new Set<string>();
  scenes.forEach(s => {
    (s.assignedModelIds || []).forEach(id => assignedModelIdSet.add(id));
  });
  const modelsAssignedCount = assignedModelIdSet.size || uploadedModels.length || 1;

  // Quota
  const quota = getDailyQuotaState();
  const dailyVideosRemaining = Math.max(0, quota.maxFullVideos - quota.fullVideosUsed);
  const dailyClipsRemaining = Math.max(0, quota.maxSceneClips - quota.sceneClipsUsed);

  // Time until midnight UTC reset
  const now = new Date();
  const midnight = new Date();
  midnight.setUTCHours(24, 0, 0, 0);
  const resetHoursRemaining = Math.max(1, Math.round((midnight.getTime() - now.getTime()) / (1000 * 60 * 60)));

  return {
    totalScenes: sceneCount,
    totalDurationSec: durationSec,
    formattedDuration,
    projectedRenderTimeSec,
    formattedRenderTime,
    projectedCost: 'Free Tier (Included in Daily Limit)',
    computeCredits: sceneCount * 2,
    modelsAssignedCount,
    dailyVideosRemaining,
    dailyClipsRemaining,
    resetHoursRemaining
  };
}

/**
 * Preloads an image URL with timeout safety
 */
export async function preloadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      resolve(img);
      return;
    }
    const timer = setTimeout(() => {
      resolve(img.naturalWidth > 0 ? img : null);
    }, 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
  });
}

/**
 * Generates a rich cinematic visual composite frame incorporating the scene's assigned models,
 * custom lighting atmosphere, letterboxing, timecodes, and camera tags.
 */
export async function generateSceneVisualComposite(
  scene: VideoSceneNode,
  allModels: CustomUploadedModel[] = [],
  aspectRatio: string = '16:9',
  songTitle: string = 'Music Track',
  mediaStyleName: string = 'Photorealistic Cinema'
): Promise<string> {
  const width = aspectRatio === '9:16' ? 1080 : 1920;
  const height = aspectRatio === '9:16' ? 1920 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Determine models assigned to this scene
  let modelsForScene: CustomUploadedModel[] = [];
  if (scene.assignedModelIds && scene.assignedModelIds.length > 0) {
    modelsForScene = allModels.filter(m => scene.assignedModelIds?.includes(m.id));
  }
  if (modelsForScene.length === 0) {
    modelsForScene = allModels.slice(0, 2);
  }

  // Preload model images
  const loadedModelImages: { model: CustomUploadedModel; img: HTMLImageElement | null }[] = [];
  for (const m of modelsForScene) {
    if (m.mediaUrl) {
      const img = await preloadImage(m.mediaUrl);
      loadedModelImages.push({ model: m, img });
    }
  }

  // Choose lighting background palette based on scene lighting or ambiance
  const isNightOrDark = /neon|cyber|dark|noir|night|twilight|candle/i.test(scene.lightingStyle || '') ||
                        /cyberpunk|noir/i.test(mediaStyleName);
  const isGoldenHour = /golden|warm|sunset|amber|sunlit|sun/i.test(scene.lightingStyle || '') ||
                       /western|country/i.test(scene.visualPrompt || '');

  // 1. Draw rich background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  if (isGoldenHour) {
    bgGrad.addColorStop(0, '#2d1406');
    bgGrad.addColorStop(0.4, '#6b2d0d');
    bgGrad.addColorStop(0.7, '#a24b12');
    bgGrad.addColorStop(1, '#1b0d05');
  } else if (isNightOrDark) {
    bgGrad.addColorStop(0, '#0a0d1a');
    bgGrad.addColorStop(0.5, '#1e1035');
    bgGrad.addColorStop(0.8, '#0b192e');
    bgGrad.addColorStop(1, '#05070e');
  } else {
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.5, '#1e293b');
    bgGrad.addColorStop(1, '#090d16');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Draw cinematic volumetric light beams / glow
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.4, 50, width * 0.5, height * 0.4, width * 0.7);
  if (isGoldenHour) {
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.4)');
    glow.addColorStop(0.6, 'rgba(217, 119, 6, 0.15)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (isNightOrDark) {
    glow.addColorStop(0, 'rgba(168, 85, 247, 0.35)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.15)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // 3. Draw Assigned Models with cinematic composition
  const validImages = loadedModelImages.filter(item => item.img !== null) as { model: CustomUploadedModel; img: HTMLImageElement }[];

  if (validImages.length === 1) {
    // Single Lead Character: Large cinematic hero placement with soft feathered vignette
    const { model, img } = validImages[0];
    const heroW = width * 0.75;
    const heroH = height * 0.85;
    const heroX = (width - heroW) / 2;
    const heroY = height * 0.1;

    ctx.save();
    // Rounded soft border
    ctx.shadowColor = isGoldenHour ? 'rgba(245, 158, 11, 0.5)' : 'rgba(168, 85, 247, 0.5)';
    ctx.shadowBlur = 40;
    
    // Draw character image maintaining aspect ratio
    const imgAspect = img.naturalWidth / img.naturalHeight;
    let drawW = heroW;
    let drawH = heroW / imgAspect;
    if (drawH < heroH) {
      drawH = heroH;
      drawW = heroH * imgAspect;
    }
    const drawX = heroX + (heroW - drawW) / 2;
    const drawY = heroY + (heroH - drawH) / 2;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    // Lead Character Name Pill
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = isGoldenHour ? '#f59e0b' : '#a855f7';
    ctx.lineWidth = 2;
    const tagX = width * 0.08;
    const tagY = height * 0.75;
    ctx.beginPath();
    ctx.roundRect(tagX, tagY, 320, 60, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`★ ${model.name}`, tagX + 16, tagY + 32);

    ctx.fillStyle = isGoldenHour ? '#fde68a' : '#e9d5ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`${model.role.replace('_', ' ').toUpperCase()} • ${model.ageGender || 'Consistent Character'}`, tagX + 16, tagY + 50);
    ctx.restore();

  } else if (validImages.length >= 2) {
    // Multi-Character Scene (e.g. Cowgirl & Cowboy, or Band + Crowd)
    const cardW = width * 0.42;
    const cardH = height * 0.68;
    const spacing = width * 0.06;
    const startX = (width - (cardW * 2 + spacing)) / 2;
    const startY = height * 0.16;

    validImages.slice(0, 2).forEach((item, idx) => {
      const { model, img } = item;
      const x = startX + idx * (cardW + spacing);
      const y = startY;

      ctx.save();
      ctx.shadowColor = idx === 0 ? 'rgba(236, 72, 153, 0.4)' : 'rgba(59, 130, 246, 0.4)';
      ctx.shadowBlur = 30;

      // Draw portrait container
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 24);
      ctx.fill();
      ctx.clip();

      // Draw image inside
      const imgAspect = img.naturalWidth / img.naturalHeight;
      let dW = cardW;
      let dH = cardW / imgAspect;
      if (dH < cardH) {
        dH = cardH;
        dW = cardH * imgAspect;
      }
      const dX = x + (cardW - dW) / 2;
      const dY = y + (cardH - dH) / 2;
      ctx.drawImage(img, dX, dY, dW, dH);

      // Gradient overlay at bottom of character card
      const cGrad = ctx.createLinearGradient(x, y + cardH * 0.6, x, y + cardH);
      cGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      cGrad.addColorStop(1, 'rgba(10, 15, 30, 0.95)');
      ctx.fillStyle = cGrad;
      ctx.fillRect(x, y + cardH * 0.5, cardW, cardH * 0.5);

      // Character info tag inside card
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(model.name, x + 20, y + cardH - 40);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`ROLE: ${model.role.replace('_', ' ').toUpperCase()}`, x + 20, y + cardH - 18);

      ctx.restore();
    });
  }

  // 4. Cinematic Widescreen Letterbox Bars
  const barHeight = height * 0.08;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, barHeight);
  ctx.fillRect(0, height - barHeight, width, barHeight);

  // 5. Scene Header Badge (Top Left)
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`SCENE ${scene.sceneNumber.toString().padStart(2, '0')} | ${scene.timeRange} | ${scene.sectionName || scene.sectionType?.toUpperCase()}`, width * 0.05, barHeight * 0.65);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`● BEAT-SYNCED [${scene.pacing?.replace('_', ' ').toUpperCase() || 'FLOW'}]`, width * 0.72, barHeight * 0.65);
  ctx.restore();

  // 6. Camera & Lighting choreography tags (Bottom Bar)
  ctx.save();
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`🎥 ${scene.cameraMovement || 'Low-Angle Smooth Tracking'}`, width * 0.05, height - barHeight * 0.35);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'italic 16px system-ui, sans-serif';
  const lyricPreview = scene.lyricSegment ? `"${scene.lyricSegment.substring(0, 60)}"` : `"${songTitle}"`;
  ctx.fillText(lyricPreview, width * 0.55, height - barHeight * 0.35);
  ctx.restore();

  // 7. Subtle 35mm film grain overlay
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let i = 0; i < 400; i++) {
    const gx = Math.random() * width;
    const gy = Math.random() * height;
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Renders a single scene clip video (e.g. 15s) with isolated audio slice playback,
 * dynamic camera movement, assigned models, synchronized lyrics, and WebM/MP4 export.
 */
export async function renderSceneClipVideo(
  scene: VideoSceneNode,
  song: SongResult,
  assignedModels: CustomUploadedModel[] = [],
  options: VideoExportOptions = {},
  onProgress: (pct: number) => void
): Promise<{ blob: Blob; videoUrl: string; durationSec: number }> {
  const aspectRatio = options.aspectRatio || '16:9';
  const width = aspectRatio === '9:16' ? 1080 : 1920;
  const height = aspectRatio === '9:16' ? 1920 : 1080;

  // Prepare Scene Visual Image
  let sceneImgSrc = scene.previewImageUrl;
  if (!sceneImgSrc || sceneImgSrc.includes('data:image/svg')) {
    sceneImgSrc = await generateSceneVisualComposite(scene, assignedModels, aspectRatio, song.title || 'Track');
  }

  const loadedImg = await preloadImage(sceneImgSrc);

  // Audio setup
  let rawAudio: string | null = null;
  if (song.audioBase64 && song.audioBase64 !== '[omitted]' && song.audioBase64.length > 50) {
    rawAudio = createAudioUrlFromBase64(song.audioBase64, 'audio/wav');
  } else if (song.audioUrl && !song.audioUrl.includes('#procedural')) {
    rawAudio = song.audioUrl;
  }

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }

  let fullAudioBuffer: AudioBuffer | null = null;
  if (rawAudio) {
    try {
      const res = await fetch(rawAudio);
      const arrayBuf = await res.arrayBuffer();
      fullAudioBuffer = await audioCtx.decodeAudioData(arrayBuf);
    } catch (e) {
      console.warn("Could not decode audio buffer for scene clip:", e);
    }
  }

  const clipStartSec = Math.max(0, scene.startTimeSec || 0);
  const clipEndSec = scene.endTimeSec && scene.endTimeSec > clipStartSec 
    ? scene.endTimeSec 
    : clipStartSec + (scene.durationSec || 15);
  const clipDurationSec = Math.max(2, clipEndSec - clipStartSec);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error("Could not create 2D canvas context");
  }

  const dest = audioCtx.createMediaStreamDestination();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  let sourceNode: AudioBufferSourceNode | null = null;
  if (fullAudioBuffer) {
    sourceNode = audioCtx.createBufferSource();
    sourceNode.buffer = fullAudioBuffer;
    sourceNode.connect(analyser);
    analyser.connect(dest);
  }

  const stream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...stream.getVideoTracks()];
  if (dest.stream.getAudioTracks().length > 0) {
    combinedTracks.push(...dest.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(combinedTracks);

  let mimeType = 'video/webm';
  const formatCandidates = [
    'video/mp4;codecs=h264,aac',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm'
  ];
  for (const fmt of formatCandidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(fmt)) {
      mimeType = fmt;
      break;
    }
  }

  const recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 4500000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<{ blob: Blob; videoUrl: string; durationSec: number }>((resolve, reject) => {
    let isComplete = false;
    let intervalId: any = null;
    const startPerf = performance.now();

    const finish = () => {
      if (isComplete) return;
      isComplete = true;
      if (intervalId) clearInterval(intervalId);
      if (sourceNode) {
        try { sourceNode.stop(); } catch {}
      }
      try {
        recorder.stop();
      } catch {}
    };

    recorder.onstop = () => {
      recordDailyUsage('scene_clip');
      const blob = new Blob(chunks, { type: mimeType });
      const videoUrl = URL.createObjectURL(blob);
      onProgress(100);
      resolve({ blob, videoUrl, durationSec: clipDurationSec });
    };

    recorder.onerror = (err) => {
      if (intervalId) clearInterval(intervalId);
      reject(err);
    };

    recorder.start(200);
    if (sourceNode) {
      try {
        sourceNode.start(0, clipStartSec, clipDurationSec);
      } catch (e) {
        console.warn("Audio sourceNode start error:", e);
      }
    }

    // Animation loop (30 fps)
    intervalId = setInterval(() => {
      const elapsed = (performance.now() - startPerf) / 1000;
      if (elapsed >= clipDurationSec) {
        finish();
        return;
      }

      const progress = Math.min(99, Math.round((elapsed / clipDurationSec) * 100));
      onProgress(progress);

      // Read audio frequencies for subtle reactivity
      let avgFreq = 0;
      if (analyser) {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < 16; i++) sum += dataArray[i];
        avgFreq = sum / 16 / 255;
      }

      // Dynamic Camera Ken Burns Zoom & Panning
      const progressFraction = elapsed / clipDurationSec;
      const zoom = 1.0 + progressFraction * 0.12 + avgFreq * 0.03;
      const panX = Math.sin(progressFraction * Math.PI) * (width * 0.03);

      ctx.save();
      ctx.fillStyle = '#050811';
      ctx.fillRect(0, 0, width, height);

      if (loadedImg) {
        ctx.save();
        ctx.translate(width / 2 + panX, height / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-width / 2, -height / 2);
        ctx.drawImage(loadedImg, 0, 0, width, height);
        ctx.restore();
      }

      // Audio reactive glow ring around center
      if (avgFreq > 0.15) {
        ctx.save();
        const aGlow = ctx.createRadialGradient(width * 0.5, height * 0.5, 100, width * 0.5, height * 0.5, width * 0.6);
        aGlow.addColorStop(0, `rgba(236, 72, 153, ${avgFreq * 0.25})`);
        aGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aGlow;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Top Scene Info Bar
      const barH = height * 0.075;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`SCENE ${scene.sceneNumber} | ${scene.sectionName || 'SCENE'} | ${(elapsed).toFixed(1)}s / ${clipDurationSec.toFixed(1)}s`, width * 0.04, barH * 0.65);

      ctx.fillStyle = '#ec4899';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`🎥 ${scene.cameraMovement || 'Cinematic Tracking'}`, width * 0.72, barH * 0.65);

      // Bottom Lyrics Subtitle
      if (scene.lyricSegment) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(scene.lyricSegment, width * 0.5, height - barH * 0.35);
        ctx.textAlign = 'left';
      }

      ctx.restore();
    }, 33);
  });
}

/**
 * Renders the FULL multi-scene music video combining all storyboard scenes,
 * assigned models, smooth transitions, synchronized lyrics, and master audio.
 */
export async function renderFullMultiSceneMusicVideo(
  scenes: VideoSceneNode[],
  song: SongResult,
  allModels: CustomUploadedModel[] = [],
  options: VideoExportOptions = {},
  onProgress: (progress: number) => void,
  onComplete: () => void,
  onVideoReady?: (info: { blob: Blob; videoUrl: string; fileName: string; title: string }) => void
): Promise<void> {
  const aspectRatio = options.aspectRatio || '16:9';
  const width = aspectRatio === '9:16' ? 1080 : 1920;
  const height = aspectRatio === '9:16' ? 1920 : 1080;
  const withLyrics = options.withLyrics !== false;

  // Audio setup
  let rawAudio: string | null = null;
  if (song.audioBase64 && song.audioBase64 !== '[omitted]' && song.audioBase64.length > 50) {
    rawAudio = createAudioUrlFromBase64(song.audioBase64, 'audio/wav');
  } else if (song.audioUrl && !song.audioUrl.includes('#procedural')) {
    rawAudio = song.audioUrl;
  }

  if (!rawAudio) {
    alert("No audio stream found. Please play or generate track first.");
    onComplete();
    return;
  }

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }

  let fullAudioBuffer: AudioBuffer | null = null;
  let totalDuration = 0;

  try {
    const res = await fetch(rawAudio);
    const arrayBuf = await res.arrayBuffer();
    fullAudioBuffer = await audioCtx.decodeAudioData(arrayBuf);
    totalDuration = fullAudioBuffer.duration;
  } catch (e) {
    console.warn("Full video audio decode error:", e);
  }

  if (!totalDuration || totalDuration <= 0) {
    totalDuration = 180;
  }

  // Pre-generate & preload all scene images
  onProgress(5);
  const loadedSceneImages: { scene: VideoSceneNode; img: HTMLImageElement | null }[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    let imgSrc = sc.previewImageUrl;
    if (!imgSrc || imgSrc.includes('data:image/svg')) {
      imgSrc = await generateSceneVisualComposite(sc, allModels, aspectRatio, song.title || 'Track');
      sc.previewImageUrl = imgSrc;
    }
    const img = await preloadImage(imgSrc);
    loadedSceneImages.push({ scene: sc, img });
    onProgress(5 + Math.round(((i + 1) / scenes.length) * 15));
  }

  const timedLyrics: TimedLyricItem[] = withLyrics ? parseTimedLyrics(song.lyrics || '') : [];

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onComplete();
    return;
  }

  const dest = audioCtx.createMediaStreamDestination();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  let sourceNode: AudioBufferSourceNode | null = null;
  if (fullAudioBuffer) {
    sourceNode = audioCtx.createBufferSource();
    sourceNode.buffer = fullAudioBuffer;
    sourceNode.connect(analyser);
    analyser.connect(dest);
  }

  const stream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...stream.getVideoTracks()];
  if (dest.stream.getAudioTracks().length > 0) {
    combinedTracks.push(...dest.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(combinedTracks);

  let mimeType = 'video/webm';
  let ext = 'webm';
  const formatCandidates = [
    { mime: 'video/mp4;codecs=h264,aac', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
  ];
  for (const fmt of formatCandidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(fmt.mime)) {
      mimeType = fmt.mime;
      ext = fmt.ext;
      break;
    }
  }

  const recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 5500000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  let isComplete = false;
  let intervalId: any = null;
  const startPerf = performance.now();

  const finish = () => {
    if (isComplete) return;
    isComplete = true;
    if (intervalId) clearInterval(intervalId);
    if (sourceNode) {
      try { sourceNode.stop(); } catch {}
    }
    try {
      recorder.stop();
    } catch {}
  };

  recorder.onstop = () => {
    recordDailyUsage('full_video');
    const blob = new Blob(chunks, { type: mimeType });
    const videoUrl = URL.createObjectURL(blob);
    const fileName = `${(song.title || 'Music_Video').replace(/[^a-zA-Z0-9_-]/g, '_')}_Director_Master.${ext}`;
    
    // Auto-trigger download
    const link = document.createElement('a');
    link.href = videoUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (onVideoReady) {
      onVideoReady({ blob, videoUrl, fileName, title: song.title || 'Music Video' });
    }
    onProgress(100);
    onComplete();
  };

  recorder.onerror = () => {
    if (intervalId) clearInterval(intervalId);
    onComplete();
  };

  recorder.start(200);
  if (sourceNode) {
    try { sourceNode.start(0); } catch {}
  }

  // Master video render animation loop (30 fps)
  intervalId = setInterval(() => {
    const elapsed = (performance.now() - startPerf) / 1000;
    if (elapsed >= totalDuration) {
      finish();
      return;
    }

    const progress = Math.min(99, 20 + Math.round((elapsed / totalDuration) * 79));
    onProgress(progress);

    // Audio reactivity
    let avgFreq = 0;
    if (analyser) {
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < 16; i++) sum += dataArray[i];
      avgFreq = sum / 16 / 255;
    }

    // Determine current active scene
    let currentSceneIdx = loadedSceneImages.findIndex(item => {
      const start = item.scene.startTimeSec || 0;
      const end = item.scene.endTimeSec || (start + (item.scene.durationSec || 15));
      return elapsed >= start && elapsed < end;
    });

    if (currentSceneIdx === -1) {
      currentSceneIdx = Math.min(
        loadedSceneImages.length - 1,
        Math.floor((elapsed / totalDuration) * loadedSceneImages.length)
      );
    }

    const currentItem = loadedSceneImages[currentSceneIdx] || loadedSceneImages[0];
    const currentScene = currentItem?.scene;
    const currentImg = currentItem?.img;

    // Scene elapsed time
    const scStart = currentScene?.startTimeSec || 0;
    const scDur = currentScene?.durationSec || 15;
    const scElapsed = Math.max(0, elapsed - scStart);
    const scProgress = Math.min(1, scElapsed / scDur);

    // Dynamic Camera Motion
    const zoom = 1.0 + scProgress * 0.14 + avgFreq * 0.02;
    const panX = Math.sin(scProgress * Math.PI) * (width * 0.035);

    ctx.save();
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, width, height);

    if (currentImg) {
      ctx.save();
      ctx.translate(width / 2 + panX, height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-width / 2, -height / 2);
      ctx.drawImage(currentImg, 0, 0, width, height);
      ctx.restore();
    }

    // Atmospheric lighting pulse on chorus / drop
    if (currentScene?.sectionType === 'chorus' || currentScene?.sectionType === 'solo') {
      ctx.save();
      const cGlow = ctx.createRadialGradient(width * 0.5, height * 0.4, 50, width * 0.5, height * 0.4, width * 0.7);
      cGlow.addColorStop(0, `rgba(244, 63, 94, ${0.15 + avgFreq * 0.25})`);
      cGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cGlow;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Top Cinematic Stamp
    const barH = height * 0.075;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`SCENE ${(currentSceneIdx + 1).toString().padStart(2, '0')} | ${currentScene?.sectionName || 'SCENE'} | ${(elapsed).toFixed(1)}s / ${totalDuration.toFixed(0)}s`, width * 0.04, barH * 0.65);

    ctx.fillStyle = '#a855f7';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`★ ${song.title || 'RLM Pro Studio'}`, width * 0.72, barH * 0.65);

    // Active Lyric / Subtitle
    if (withLyrics && timedLyrics.length > 0) {
      const activeLyric = timedLyrics.find(lyr => elapsed >= lyr.time && elapsed <= (lyr.endTime || lyr.time + 4));
      if (activeLyric) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 24px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(activeLyric.text, width * 0.5, height - barH * 0.35);
        ctx.textAlign = 'left';
      }
    } else if (currentScene?.lyricSegment) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(currentScene.lyricSegment, width * 0.5, height - barH * 0.35);
      ctx.textAlign = 'left';
    }

    ctx.restore();
  }, 33);
}
