import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, Pause, Sparkles, Wand2, Check, ArrowRight, ArrowLeft, 
  RotateCcw, Sliders, Eye, Film, Download, Layers, Users, Clock, 
  Coins, Zap, AlertCircle, CheckCircle2, ChevronRight, ChevronLeft,
  CreditCard, Info, ShieldCheck, Camera
} from 'lucide-react';
import { SongResult, VideoSceneNode, CustomUploadedModel } from '../../types';
import { 
  renderSceneClipVideo, 
  generateSceneVisualComposite,
  ProductionEstimates,
  DailyQuotaState,
  getDailyQuotaState,
  recordDailyUsage,
  calculateSceneClipCreditCost,
  ClipCreditCostDetails,
  renderFullMultiSceneMusicVideo
} from '../utils/sceneVideoEngine';
import { CREDIT_PACKS } from '../config/subscriptionTiers';

interface SceneClipReviewConsoleProps {
  song: SongResult;
  scenes: VideoSceneNode[];
  selectedSceneIndex: number;
  onSelectSceneIndex: (index: number) => void;
  onUpdateScene: (scene: VideoSceneNode) => void;
  availableModels: CustomUploadedModel[];
  onOpenEditModal: (scene: VideoSceneNode) => void;
  productionEstimates: ProductionEstimates;
  aspectRatio?: '16:9' | '9:16';
  userCredits?: number;
  onOpenPricingModal?: () => void;
  onDeductCredits?: (amount: number) => void;
  userTier?: string;
  onAssemblyComplete?: () => void;
}

export function SceneClipReviewConsole({
  song,
  scenes,
  selectedSceneIndex,
  onSelectSceneIndex,
  onUpdateScene,
  availableModels,
  onOpenEditModal,
  productionEstimates,
  aspectRatio = '16:9',
  userCredits = 10,
  onOpenPricingModal,
  onDeductCredits,
  userTier = 'free',
  onAssemblyComplete
}: SceneClipReviewConsoleProps) {
  const [isPlayingSlice, setIsPlayingSlice] = useState(false);
  const [isGeneratingCurrentClip, setIsGeneratingCurrentClip] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [isAssemblingMaster, setIsAssemblingMaster] = useState(false);
  const [assemblyProgress, setAssemblyProgress] = useState(0);
  const [currentClipVideoUrl, setCurrentClipVideoUrl] = useState<string | null>(null);
  const [approvedSceneIds, setApprovedSceneIds] = useState<Record<string, boolean>>({});
  const [quotaState, setQuotaState] = useState<DailyQuotaState>(getDailyQuotaState());
  const [showCostBreakdown, setShowCostBreakdown] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeScene = scenes[selectedSceneIndex] || scenes[0];

  // Refresh daily quota state
  useEffect(() => {
    setQuotaState(getDailyQuotaState());
  }, [isGeneratingCurrentClip, isAssemblingMaster]);

  // Audio slice playback for the active scene
  useEffect(() => {
    if (isPlayingSlice) {
      if (!audioRef.current && (song.audioUrl || song.audioBase64)) {
        const audioSrc = song.audioUrl || `data:audio/wav;base64,${song.audioBase64}`;
        audioRef.current = new Audio(audioSrc);
      }
      if (audioRef.current && activeScene) {
        const start = activeScene.startTimeSec || 0;
        const dur = activeScene.durationSec || 15;
        audioRef.current.currentTime = start;
        audioRef.current.play().catch(() => {});

        const timeout = setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.pause();
          }
          setIsPlayingSlice(false);
        }, dur * 1000);

        return () => {
          clearTimeout(timeout);
          if (audioRef.current) {
            audioRef.current.pause();
          }
        };
      }
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    }
  }, [isPlayingSlice, activeScene, song]);

  // Models assigned to active scene
  const sceneAssignedModels = availableModels.filter(m => 
    (activeScene?.assignedModelIds || []).includes(m.id)
  );

  // Credit calculation for the active clip based on length & complexity
  const activeClipCost: ClipCreditCostDetails = calculateSceneClipCreditCost(
    activeScene,
    sceneAssignedModels.length
  );

  // Quota and Credit calculations:
  // "Stick with the regular daily alloted amount unless they choose to buy credits to finish a project, then use those credits"
  const dailyClipsRemaining = Math.max(0, quotaState.maxSceneClips - quotaState.sceneClipsUsed);
  const dailyVideosRemaining = Math.max(0, quotaState.maxFullVideos - quotaState.fullVideosUsed);
  const purchasedCredits = userCredits ?? 10;
  
  const isDailyCovered = dailyClipsRemaining > 0;
  const canUsePurchasedCredits = !isDailyCovered && purchasedCredits >= activeClipCost.totalCredits;
  const isInsufficientCredits = !isDailyCovered && purchasedCredits < activeClipCost.totalCredits;

  // Generate visual & render clip for strictly ONE scene at a time
  const handleGenerateCurrentClip = async () => {
    if (!activeScene) return;

    // Check quota / credit availability
    if (!isDailyCovered) {
      if (purchasedCredits < activeClipCost.totalCredits) {
        // Daily allowance reached and user doesn't have enough purchased credits
        if (onOpenPricingModal) {
          onOpenPricingModal();
        } else {
          alert(`Daily clip allowance reached (${quotaState.maxSceneClips}/${quotaState.maxSceneClips}). You need ${activeClipCost.totalCredits} credits to generate this clip. Please purchase a credit pack.`);
        }
        return;
      }
    }

    setIsGeneratingCurrentClip(true);
    setGenerationProgress(10);

    try {
      // 1. Create or refresh composite visual with models for this single scene
      const compositeImg = await generateSceneVisualComposite(
        activeScene, 
        availableModels, 
        aspectRatio, 
        song.title || 'Music Track'
      );
      
      const updatedScene: VideoSceneNode = {
        ...activeScene,
        previewImageUrl: compositeImg,
        status: 'rendering'
      };
      onUpdateScene(updatedScene);
      setGenerationProgress(30);

      // 2. Render actual video slice for this single scene
      const clipResult = await renderSceneClipVideo(
        updatedScene,
        song,
        availableModels,
        { aspectRatio, withLyrics: true },
        (pct) => setGenerationProgress(30 + Math.round(pct * 0.68))
      );

      setCurrentClipVideoUrl(clipResult.videoUrl);
      
      const finalScene: VideoSceneNode = {
        ...updatedScene,
        status: 'rendered'
      };
      onUpdateScene(finalScene);
      setGenerationProgress(100);

      // Quota / Credit deduction:
      if (isDailyCovered) {
        // Use daily allotted amount
        const updatedQuota = recordDailyUsage('scene_clip');
        setQuotaState(updatedQuota);
      } else {
        // Use purchased credits to finish project
        if (onDeductCredits) {
          onDeductCredits(activeClipCost.totalCredits);
        }
      }
    } catch (err: any) {
      console.error("Scene clip generation error:", err);
      alert(`Scene clip notice: ${err?.message || 'Generated preview visual canvas.'}`);
    } finally {
      setIsGeneratingCurrentClip(false);
    }
  };

  // Approve current scene and advance to next scene (one scene at a time)
  const handleApproveAndNext = () => {
    if (!activeScene) return;
    
    // Mark current scene approved
    setApprovedSceneIds(prev => ({ ...prev, [activeScene.id]: true }));

    const nextIndex = selectedSceneIndex + 1;
    if (nextIndex < scenes.length) {
      onSelectSceneIndex(nextIndex);
      // NOTE: Intentionally do NOT auto-generate next scene in background.
      // User inspects the next scene, sees its calculated credit cost based on length and complexity,
      // and clicks "Generate Scene Clip" when ready.
    } else {
      alert("🎉 All scenes have been reviewed and approved! You are ready to click 'Assemble Master Video'.");
    }
  };

  // Assemble full Master Music Video from rendered scene clips
  const handleAssembleMasterVideo = async () => {
    if (scenes.length === 0) return;
    setIsAssemblingMaster(true);
    setAssemblyProgress(5);

    try {
      await renderFullMultiSceneMusicVideo(
        scenes,
        song,
        availableModels,
        { aspectRatio, withLyrics: true },
        (progress) => setAssemblyProgress(progress),
        () => {
          setIsAssemblingMaster(false);
          setQuotaState(getDailyQuotaState());
          if (onAssemblyComplete) onAssemblyComplete();
        }
      );
    } catch (err: any) {
      console.error("Master video assembly error:", err);
      alert(`Master video assembly notice: ${err?.message || 'Error compiling video stream.'}`);
      setIsAssemblingMaster(false);
    }
  };

  const isCurrentApproved = activeScene && approvedSceneIds[activeScene.id];

  return (
    <div className="space-y-6 text-left">
      
      {/* 1. Daily Quota & Purchased Credits Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950/80 border border-indigo-500/30 rounded-3xl p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-amber-400 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-white">Daily Studio Production Limits</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 px-2 py-0.5 rounded-full">
                Active Tier: {userTier.toUpperCase()}
              </span>
              <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Coins className="w-3 h-3 text-amber-400" />
                <span>{purchasedCredits} Purchased Credits</span>
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Daily Allotted Quota: <strong className="text-emerald-400">{dailyClipsRemaining} / {quotaState.maxSceneClips}</strong> Scene Clips remaining today • <strong className="text-white">{dailyVideosRemaining} / {quotaState.maxFullVideos}</strong> Full Music Videos remaining
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800 text-xs font-mono text-slate-400">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span>Reset: <strong className="text-white">{productionEstimates.resetHoursRemaining}h</strong></span>
          </div>

          {onOpenPricingModal && (
            <button
              onClick={onOpenPricingModal}
              className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <CreditCard className="w-3.5 h-3.5 text-slate-950" />
              <span>Buy Credits / Plans</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Projected Production & Pipeline Header Card */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center">
              <Film className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Scene-By-Scene Directing Pipeline</h3>
                <span className="text-[10px] bg-purple-950/80 text-purple-300 border border-purple-700/60 font-bold px-2 py-0.5 rounded-full">
                  1 Scene At A Time
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Review & generate each scene clip sequentially to control credits and fine-tune cinematography.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAssembleMasterVideo}
              disabled={isAssemblingMaster || isGeneratingCurrentClip}
              className="px-4 py-2 bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAssemblingMaster ? `Assembling (${assemblyProgress}%)...` : '🎬 Assemble Master Video'}</span>
            </button>
          </div>
        </div>

        {/* 4 Metric Stats Pill Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-left">
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Total Scenes</span>
            <div className="text-lg font-black text-white flex items-center gap-1.5">
              <span>{scenes.length} Scenes</span>
              <span className="text-[10px] font-mono text-purple-400 font-normal">({productionEstimates.formattedDuration})</span>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Active Scene Cost</span>
            <div className="text-lg font-black text-cyan-400 flex items-center gap-1.5">
              <span>{activeClipCost.totalCredits} Credits</span>
              <span className="text-[10px] text-slate-400 font-normal">({activeClipCost.complexityTier})</span>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Cast Continuity</span>
            <div className="text-lg font-black text-pink-400 flex items-center gap-1.5">
              <span>{availableModels.length} Models</span>
              <span className="text-[10px] text-slate-400 font-normal">in cast</span>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Funding Method</span>
            <div className="text-base font-black text-emerald-400 flex items-center gap-1.5">
              {isDailyCovered ? (
                <span className="text-emerald-400 text-sm font-bold">Daily Free Allowance</span>
              ) : purchasedCredits >= activeClipCost.totalCredits ? (
                <span className="text-amber-400 text-sm font-bold">Purchased Credits ({purchasedCredits} avail)</span>
              ) : (
                <span className="text-rose-400 text-sm font-bold">Credits Needed</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Horizontal Scene Timeline Navigation Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs px-1">
          <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-purple-400" />
            <span>Screenplay Sequence (Click to inspect scene)</span>
          </span>
          <span className="text-slate-400 text-[11px]">
            {Object.keys(approvedSceneIds).length} of {scenes.length} Scenes Approved
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-700">
          {scenes.map((s, idx) => {
            const isSelected = idx === selectedSceneIndex;
            const isApproved = approvedSceneIds[s.id];
            const isRendered = s.status === 'rendered';
            const cost = calculateSceneClipCreditCost(s, (s.assignedModelIds || []).length);

            return (
              <button
                key={s.id}
                onClick={() => onSelectSceneIndex(idx)}
                className={`px-3 py-2 rounded-2xl border text-left shrink-0 transition-all cursor-pointer min-w-[130px] ${
                  isSelected 
                    ? 'bg-purple-900/60 border-purple-500 text-white ring-2 ring-purple-500/30' 
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>Scene {s.sceneNumber}</span>
                  {isApproved ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : isRendered ? (
                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                  ) : (
                    <span className="text-[10px] font-mono text-slate-500">Draft</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {s.sectionName || `Sec ${idx + 1}`} ({s.durationSec || 15}s)
                </div>
                <div className="flex items-center justify-between mt-1 text-[9px] font-mono">
                  <span className="text-purple-300">{s.timeRange}</span>
                  <span className="px-1.5 py-0.5 bg-slate-950 rounded text-amber-400 font-bold border border-slate-800">
                    {cost.totalCredits}⚡
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Dedicated Active Scene Directing & Generation Console */}
      {activeScene && (
        <div className="bg-slate-900 border-2 border-purple-500/40 rounded-3xl overflow-hidden shadow-2xl">
          
          {/* Console Header Bar */}
          <div className="bg-slate-950 p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-black bg-purple-600 text-white px-3 py-1 rounded-full uppercase tracking-wider shadow-md shadow-purple-600/30">
                Scene {activeScene.sceneNumber} of {scenes.length}
              </span>
              <div>
                <h4 className="text-base font-black text-white flex items-center gap-2">
                  <span>{activeScene.sectionName || `Scene ${activeScene.sceneNumber}`}</span>
                  <span className="text-xs font-mono text-purple-400 font-normal">[{activeScene.timeRange}]</span>
                </h4>
                <span className="text-[11px] text-slate-400 capitalize">
                  {activeScene.pacing?.replace('_', ' ')} Pacing • Energy Level {activeScene.energyLevel || 7}/10 • Duration: {activeScene.durationSec || 15}s
                </span>
              </div>
            </div>

            {/* Status Badge & Review State */}
            <div className="flex items-center gap-2.5">
              {isCurrentApproved ? (
                <span className="bg-emerald-950 text-emerald-300 border border-emerald-700 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Approved for Master</span>
                </span>
              ) : activeScene.status === 'rendered' ? (
                <span className="bg-blue-950 text-blue-300 border border-blue-700 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-blue-400" />
                  <span>Ready for Review</span>
                </span>
              ) : (
                <span className="bg-amber-950 text-amber-300 border border-amber-700 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Draft Storyboard</span>
                </span>
              )}

              {/* Prev / Next navigation arrows */}
              <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl">
                <button
                  onClick={() => onSelectSceneIndex(Math.max(0, selectedSceneIndex - 1))}
                  disabled={selectedSceneIndex === 0}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-30 rounded-lg cursor-pointer"
                  title="Previous Scene"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-mono text-slate-400 px-1">{selectedSceneIndex + 1}/{scenes.length}</span>
                <button
                  onClick={() => onSelectSceneIndex(Math.min(scenes.length - 1, selectedSceneIndex + 1))}
                  disabled={selectedSceneIndex === scenes.length - 1}
                  className="p-1 text-slate-400 hover:text-white disabled:opacity-30 rounded-lg cursor-pointer"
                  title="Next Scene"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* DYNAMIC SCENE CLIP CREDIT COST & QUOTA BREAKDOWN CARD */}
          <div className="bg-gradient-to-r from-purple-950/40 via-slate-950 to-indigo-950/40 border-b border-slate-800/80 p-4 sm:p-5">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              
              {/* Cost & Complexity Tier */}
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300">Clip Generation Cost:</span>
                  <div className="flex items-center gap-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 px-3 py-1 rounded-full font-black text-sm">
                    <Coins className="w-4 h-4 text-amber-400" />
                    <span>{activeClipCost.totalCredits} Credits</span>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                    activeClipCost.complexityTier === 'Ultra Cinematic'
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                      : activeClipCost.complexityTier === 'Elevated'
                      ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  }`}>
                    {activeClipCost.complexityTier} Complexity
                  </span>
                  <button
                    onClick={() => setShowCostBreakdown(!showCostBreakdown)}
                    className="text-xs text-indigo-400 hover:text-indigo-300 underline cursor-pointer flex items-center gap-1"
                  >
                    <Info className="w-3 h-3" />
                    <span>{showCostBreakdown ? 'Hide Breakdown' : 'View Breakdown'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-400">
                  Calculated from: Length ({activeScene.durationSec || 15}s) + Motion ({activeScene.cameraMovement || 'Tracking'}) + Cast continuity ({sceneAssignedModels.length} models)
                </p>
              </div>

              {/* Funding Notice Badge */}
              <div className="shrink-0">
                {isDailyCovered ? (
                  <div className="flex items-center gap-2 bg-emerald-950/80 border border-emerald-700/80 px-3.5 py-2 rounded-2xl text-xs text-emerald-300 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <div>
                      <span>Covered by Daily Allowance</span>
                      <span className="block text-[10px] text-emerald-400/80 font-normal">
                        0 Purchased Credits needed • {dailyClipsRemaining} free clips left today
                      </span>
                    </div>
                  </div>
                ) : canUsePurchasedCredits ? (
                  <div className="flex items-center gap-2 bg-indigo-950/80 border border-indigo-700/80 px-3.5 py-2 rounded-2xl text-xs text-indigo-200 font-bold">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <div>
                      <span>Using Purchased Credits</span>
                      <span className="block text-[10px] text-indigo-300 font-normal">
                        Deducts {activeClipCost.totalCredits} from your {purchasedCredits} available credits
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 bg-rose-950/80 border border-rose-700/80 px-3.5 py-2 rounded-2xl text-xs text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <div>
                      <span className="font-bold">Daily Limit Reached ({quotaState.maxSceneClips}/{quotaState.maxSceneClips})</span>
                      <span className="block text-[10px] text-rose-300">
                        Clip requires {activeClipCost.totalCredits} credits (You have {purchasedCredits})
                      </span>
                    </div>
                    {onOpenPricingModal && (
                      <button
                        onClick={onOpenPricingModal}
                        className="ml-2 px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow cursor-pointer transition-all active:scale-95"
                      >
                        Buy Credits
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Expandable Cost Breakdown Details */}
            {showCostBreakdown && (
              <div className="mt-3 pt-3 border-t border-slate-800/80 text-xs bg-slate-950/70 p-3 rounded-2xl space-y-1.5 animate-in fade-in">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Credit Calculation Breakdown:
                </span>
                <ul className="space-y-1 text-slate-300 text-xs">
                  {activeClipCost.reasoning.map((item, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="text-[11px] font-mono text-purple-300 pt-1">
                  Formula: {activeClipCost.breakdown} = <strong>{activeClipCost.totalCredits} Credits</strong>
                </div>
              </div>
            )}
          </div>

          {/* Console Main Stage: Interactive Clip Player & Directing Controls */}
          <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left: Dynamic Visual & Motion Preview Player (7 cols) */}
            <div className="lg:col-span-7 flex flex-col space-y-3">
              <div className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden border border-slate-800 shadow-inner group">
                
                {activeScene.previewImageUrl ? (
                  <img 
                    src={activeScene.previewImageUrl} 
                    alt={`Scene ${activeScene.sceneNumber}`}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3 bg-gradient-to-br from-slate-950 to-slate-900">
                    <div className="w-14 h-14 rounded-2xl bg-purple-950/60 border border-purple-500/40 flex items-center justify-center text-purple-400">
                      <Film className="w-7 h-7" />
                    </div>
                    <div>
                      <h5 className="text-sm font-bold text-white">No Visual Rendered Yet for Scene {activeScene.sceneNumber}</h5>
                      <p className="text-xs text-slate-400 max-w-sm mt-1">
                        Click "Generate Scene Clip" below to render this specific scene using beat-synchronized character composites.
                      </p>
                    </div>
                  </div>
                )}

                {/* Overlaid Audio Slice Transport Play Button */}
                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    onClick={() => setIsPlayingSlice(!isPlayingSlice)}
                    className="w-14 h-14 rounded-full bg-purple-600/90 hover:bg-purple-500 text-white flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all cursor-pointer"
                    title={isPlayingSlice ? 'Pause Slice Audio' : 'Play Slice Audio'}
                  >
                    {isPlayingSlice ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                  </button>
                </div>

                {/* Progress bar during single clip rendering */}
                {isGeneratingCurrentClip && (
                  <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 space-y-3">
                    <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
                    <div className="text-sm font-bold text-white">Rendering Scene {activeScene.sceneNumber} Clip...</div>
                    <div className="w-48 h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all duration-300"
                        style={{ width: `${generationProgress}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono text-purple-300">{generationProgress}% Completed</span>
                  </div>
                )}

                {/* Audio Slice Status Pill at bottom */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                    <span>Audio Slice: {activeScene.timeRange} ({activeScene.durationSec || 15}s)</span>
                  </div>
                  <button
                    onClick={() => setIsPlayingSlice(!isPlayingSlice)}
                    className="text-purple-300 hover:text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {isPlayingSlice ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{isPlayingSlice ? 'Stop Slice' : 'Play Slice'}</span>
                  </button>
                </div>
              </div>

              {/* Character models assigned to this scene */}
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-pink-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Assigned Cast Models ({sceneAssignedModels.length}):
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sceneAssignedModels.length > 0 ? (
                    sceneAssignedModels.map((m) => (
                      <div key={m.id} className="flex items-center gap-1.5 bg-purple-950/60 border border-purple-800/80 px-2.5 py-1 rounded-xl">
                        <img src={m.mediaUrl} alt={m.name} className="w-5 h-5 rounded-md object-cover" />
                        <span className="text-xs font-bold text-white">{m.name}</span>
                        <span className="text-[9px] text-purple-300 uppercase">({m.role.replace('_', ' ')})</span>
                      </div>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500 italic">Default cast continuity applied.</span>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Scene Prompt, Cinematography & Review Action Workflow (5 cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4 text-left">
              
              <div className="space-y-3.5">
                {/* Visual Prompt Card */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Visual Prompt & Story Action
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed font-sans line-clamp-4">
                    {activeScene.visualPrompt || 'No prompt specified.'}
                  </p>
                </div>

                {/* Camera & Lighting Info */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block mb-1 flex items-center gap-1">
                      <Camera className="w-3 h-3" />
                      <span>Camera Motion</span>
                    </span>
                    <span className="text-xs text-slate-200 font-medium truncate block">
                      {activeScene.cameraMovement || 'Tracking Shot'}
                    </span>
                  </div>

                  <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1">
                      Lighting Tone
                    </span>
                    <span className="text-xs text-slate-200 font-medium truncate block">
                      {activeScene.lightingStyle || 'Golden Hour Rim'}
                    </span>
                  </div>
                </div>

                {/* Lyrics Cue */}
                {activeScene.lyricSegment && (
                  <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-pink-400 block mb-1">
                      Synchronized Lyric Cue
                    </span>
                    <span className="text-xs text-amber-200 italic font-medium">
                      "{activeScene.lyricSegment}"
                    </span>
                  </div>
                )}
              </div>

              {/* ACTION BUTTONS: One scene at a time generation and approval */}
              <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                
                <div className="grid grid-cols-2 gap-2">
                  {/* GENERATE SCENE CLIP BUTTON */}
                  {isInsufficientCredits ? (
                    <button
                      onClick={onOpenPricingModal}
                      className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-amber-500/30 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95"
                    >
                      <CreditCard className="w-3.5 h-3.5 text-slate-950" />
                      <span>Buy Credits to Generate</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleGenerateCurrentClip}
                      disabled={isGeneratingCurrentClip}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-pink-300" />
                      <span>
                        {isGeneratingCurrentClip 
                          ? 'Rendering Clip...' 
                          : activeScene.previewImageUrl 
                          ? `🔄 Regenerate (${isDailyCovered ? 'Free Quota' : `${activeClipCost.totalCredits} Cr`})` 
                          : `⚡ Generate Clip (${isDailyCovered ? 'Free Quota' : `${activeClipCost.totalCredits} Cr`})`}
                      </span>
                    </button>
                  )}

                  {/* EDIT SCENE BUTTON */}
                  <button
                    onClick={() => onOpenEditModal(activeScene)}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-wider rounded-xl border border-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95"
                  >
                    <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Edit Scene</span>
                  </button>
                </div>

                {/* PRIMARY WORKFLOW BUTTON: APPROVE & ADVANCE TO NEXT CLIP */}
                <button
                  onClick={handleApproveAndNext}
                  className="w-full py-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black uppercase tracking-widest rounded-xl shadow-xl shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
                >
                  <Check className="w-4 h-4 text-white" />
                  <span>
                    {selectedSceneIndex < scenes.length - 1 ? `Approve & Next Clip (Scene ${selectedSceneIndex + 2}) →` : '✓ Finalize All Scene Approvals'}
                  </span>
                </button>

              </div>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
