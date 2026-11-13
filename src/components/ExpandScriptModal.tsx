import React, { useState, useEffect } from 'react';
import { 
  Wand2, 
  Sparkles, 
  Plus, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  ArrowUp, 
  ArrowDown, 
  Copy, 
  RotateCcw, 
  Camera, 
  Palette, 
  Compass, 
  Film, 
  Layers, 
  Sliders,
  AlertCircle
} from 'lucide-react';
import { VideoSceneNode, CustomUploadedModel } from '../../types';

interface ExpandScriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyExpandedScript: (updatedData: {
    logline?: string;
    directorTreatment?: string;
    characterProfiles?: { name: string; description: string }[];
    scenes: VideoSceneNode[];
  }) => void;
  existingLogline: string;
  existingTreatment: string;
  existingProfiles: { name: string; description: string }[];
  existingScenes: VideoSceneNode[];
  songTitle: string;
  lyrics: string;
  songDurationSec: number;
  bpm: number;
  mediaType: string;
  aspectRatio: string;
  uploadedModels: CustomUploadedModel[];
}

export const ExpandScriptModal: React.FC<ExpandScriptModalProps> = ({
  isOpen,
  onClose,
  onApplyExpandedScript,
  existingLogline,
  existingTreatment,
  existingProfiles,
  existingScenes,
  songTitle,
  lyrics,
  songDurationSec,
  bpm,
  mediaType,
  aspectRatio,
  uploadedModels
}) => {
  // Expansion mode: 'ai_prompt' (natural language expand) | 'manual_editor' (granular scene manager)
  const [activeView, setActiveView] = useState<'ai_prompt' | 'manual_editor'>('ai_prompt');
  
  // Natural Language Prompt states
  const [expansionPrompt, setExpansionPrompt] = useState('');
  const [expansionAction, setExpansionAction] = useState<
    'general_expand' | 'add_scene' | 'edit_scene' | 'delete_scene' | 'refine_lighting_camera' | 'enhance_dialogue_lip_sync'
  >('general_expand');
  const [isExpanding, setIsExpanding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Granular Scene-by-Scene Working State
  const [workingScenes, setWorkingScenes] = useState<VideoSceneNode[]>(() => JSON.parse(JSON.stringify(existingScenes || [])));
  const [workingLogline, setWorkingLogline] = useState(existingLogline || '');
  const [workingTreatment, setWorkingTreatment] = useState(existingTreatment || '');
  
  // Selected scene for inline detailed editing in manual mode
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);

  // Snapshot for quick undo
  const [historySnapshot, setHistorySnapshot] = useState<{
    logline: string;
    treatment: string;
    scenes: VideoSceneNode[];
  } | null>(null);

  // Sync state when props change or modal opens
  useEffect(() => {
    if (isOpen) {
      setWorkingScenes(JSON.parse(JSON.stringify(existingScenes || [])));
      setWorkingLogline(existingLogline || '');
      setWorkingTreatment(existingTreatment || '');
      setErrorMsg(null);
    }
  }, [isOpen, existingScenes, existingLogline, existingTreatment]);

  const quickPromptTemplates = [
    {
      label: '➕ Add Campfire / Acoustic Scene',
      action: 'add_scene' as const,
      prompt: 'Add an emotional nighttime scene around a campfire where they lock eyes while acoustic guitar plays with warm firelight embers.'
    },
    {
      label: '🎬 Deepen Cinematography & Lighting',
      action: 'refine_lighting_camera' as const,
      prompt: 'Deepen the visual prompts with Roger Deakins style cinematic anamorphic lens flares, 35mm film grain, volumetric lighting, and subtle camera pushes.'
    },
    {
      label: '👄 Inject Dialogue & Lip-Sync Cues',
      action: 'enhance_dialogue_lip_sync' as const,
      prompt: 'Add explicit singing performance cues and facial micro-expressions for the lead vocalist on all chorus scenes with 95% lip-sync precision.'
    },
    {
      label: '⚡ Kinetic Cuts for Guitar Solo',
      action: 'edit_scene' as const,
      prompt: 'Make the guitar solo and chorus scenes faster-paced with hyper-kinetic cuts between the lead guitarist, roaring crowd, and roaring engines.'
    },
    {
      label: '👥 Highlight All Cast & Vehicles',
      action: 'general_expand' as const,
      prompt: 'Explicitly anchor the beautiful cowgirl in the loaded Jeep, the handsome cowboy in the weathered Ford, and the Echo Canyon Band in the background across all narrative scenes.'
    }
  ];

  // Call the server expand endpoint (preserves existing script and merges additions)
  const handleRunAiExpansion = async (customPrompt?: string, actionType?: any) => {
    setIsExpanding(true);
    setErrorMsg(null);
    const targetPrompt = customPrompt !== undefined ? customPrompt : expansionPrompt;
    const targetAction = actionType !== undefined ? actionType : expansionAction;

    // Save snapshot before changing
    setHistorySnapshot({
      logline: workingLogline,
      treatment: workingTreatment,
      scenes: JSON.parse(JSON.stringify(workingScenes))
    });

    try {
      const response = await fetch('/api/video-director/expand-screenplay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songTitle,
          lyrics,
          existingLogline: workingLogline,
          existingTreatment: workingTreatment,
          existingProfiles,
          existingScenes: workingScenes,
          expansionPrompt: targetPrompt,
          expansionAction: targetAction,
          mediaType,
          aspectRatio,
          bpm,
          songDurationSec,
          customModels: uploadedModels.map(m => ({
            name: m.name,
            role: m.role,
            faceConsistencyPrompt: m.faceConsistencyPrompt,
            wardrobePrompt: m.wardrobePrompt,
            isCrowd: m.isCrowdGroup
          }))
        })
      });

      const data = await response.json();
      if (data && data.success) {
        if (data.logline) setWorkingLogline(data.logline);
        if (data.directorTreatment) setWorkingTreatment(data.directorTreatment);
        if (Array.isArray(data.scenes) && data.scenes.length > 0) {
          const reIndexed = data.scenes.map((s: any, idx: number) => ({
            ...s,
            id: s.id || `expanded_scene_${Date.now()}_${idx + 1}`,
            sceneNumber: idx + 1
          }));
          setWorkingScenes(reIndexed);
        }
        // Switch to manual scene review after expansion
        setActiveView('manual_editor');
      } else {
        setErrorMsg(data?.error || 'Could not expand script. Please try a different prompt.');
      }
    } catch (err: any) {
      console.error('[Expand Script Error]:', err);
      setErrorMsg(err.message || 'Network error expanding screenplay.');
    } finally {
      setIsExpanding(false);
    }
  };

  // Undo AI changes
  const handleUndo = () => {
    if (historySnapshot) {
      setWorkingLogline(historySnapshot.logline);
      setWorkingTreatment(historySnapshot.treatment);
      setWorkingScenes(historySnapshot.scenes);
      setHistorySnapshot(null);
    }
  };

  // Manual Scene Manipulation Handlers
  const handleAddBlankScene = (insertAfterIndex?: number) => {
    const newIdx = insertAfterIndex !== undefined ? insertAfterIndex + 1 : workingScenes.length;
    const newScene: VideoSceneNode = {
      id: `manual_scene_${Date.now()}`,
      sceneNumber: newIdx + 1,
      timeRange: `Scene ${newIdx + 1}`,
      durationSec: 15,
      sectionType: 'verse',
      sectionName: `Scene ${newIdx + 1} - Custom Beat`,
      pacing: 'medium_flow',
      energyLevel: 6,
      isCrowdScene: false,
      assignedModelIds: [],
      lyricSegment: 'Custom narrative or lyric cue',
      visualPrompt: `(${mediaType}, ${aspectRatio}) [Scene ${newIdx + 1}] Cinematic composition with dramatic lighting and emotive character acting.`,
      cameraMovement: 'Cinematic Slow Push-In',
      lightingStyle: 'Golden Hour Rim Lighting',
      location: 'Custom Set Location',
      isLipSyncEnabled: true,
      lipSyncSensitivity: 80,
      status: 'rendered'
    };

    const next = [...workingScenes];
    next.splice(newIdx, 0, newScene);
    // Re-index
    const reIndexed = next.map((s, i) => ({ ...s, sceneNumber: i + 1 }));
    setWorkingScenes(reIndexed);
    setEditingSceneId(newScene.id);
  };

  const handleDeleteScene = (sceneId: string) => {
    if (workingScenes.length <= 1) {
      alert('You must keep at least 1 scene in your storyboard.');
      return;
    }
    const filtered = workingScenes.filter(s => s.id !== sceneId);
    const reIndexed = filtered.map((s, i) => ({ ...s, sceneNumber: i + 1 }));
    setWorkingScenes(reIndexed);
    if (editingSceneId === sceneId) setEditingSceneId(null);
  };

  const handleMoveScene = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= workingScenes.length) return;
    const next = [...workingScenes];
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;
    const reIndexed = next.map((s, i) => ({ ...s, sceneNumber: i + 1 }));
    setWorkingScenes(reIndexed);
  };

  const handleUpdateSceneField = (sceneId: string, field: keyof VideoSceneNode, value: any) => {
    setWorkingScenes(prev => prev.map(sc => {
      if (sc.id === sceneId) {
        return { ...sc, [field]: value };
      }
      return sc;
    }));
  };

  const handleSaveAndApply = () => {
    onApplyExpandedScript({
      logline: workingLogline,
      directorTreatment: workingTreatment,
      characterProfiles: existingProfiles,
      scenes: workingScenes
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-purple-500/40 rounded-3xl w-full max-w-4xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden text-white">
        
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-purple-950/80 via-slate-900 to-indigo-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-600/30 border border-purple-500/50 flex items-center justify-center text-purple-300 shadow-inner">
              <Sparkles className="w-5 h-5 text-purple-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-white">
                  Expand & Refine Screenplay
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-extrabold uppercase tracking-wider">
                  Preserves Existing Script
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Add, edit, or delete scenes and ideas with complete granular control.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {historySnapshot && (
              <button
                type="button"
                onClick={handleUndo}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-all border border-slate-700 cursor-pointer"
                title="Undo last AI expansion"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/50 px-6 pt-3 gap-4">
          <button
            type="button"
            onClick={() => setActiveView('ai_prompt')}
            className={`pb-3 text-xs font-black uppercase tracking-wider border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
              activeView === 'ai_prompt'
                ? 'border-purple-500 text-purple-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wand2 className="w-4 h-4" />
            <span>AI Natural Language Expander</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('manual_editor')}
            className={`pb-3 text-xs font-black uppercase tracking-wider border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
              activeView === 'manual_editor'
                ? 'border-purple-500 text-purple-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Granular Scene Manager ({workingScenes.length} Scenes)</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          
          {errorMsg && (
            <div className="p-3.5 bg-rose-950/50 border border-rose-600/60 rounded-2xl flex items-center gap-2.5 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* VIEW 1: AI NATURAL LANGUAGE PROMPT EXPANDER */}
          {activeView === 'ai_prompt' && (
            <div className="space-y-6">
              
              {/* Context Summary Banner */}
              <div className="p-4 bg-purple-950/30 border border-purple-800/40 rounded-2xl space-y-2 text-xs">
                <div className="flex items-center justify-between text-purple-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5" />
                    <span>Current Screenplay Base:</span>
                  </span>
                  <span>{workingScenes.length} Active Scenes</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed italic line-clamp-2">
                  "{workingLogline || 'A multi-scene cinematic music video.'}"
                </p>
              </div>

              {/* Prompt Textarea */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                  <span>How would you like to expand the script?</span>
                  <span className="text-[10px] text-purple-400 font-normal">Keeps existing script & merges additions</span>
                </label>
                <textarea
                  value={expansionPrompt}
                  onChange={(e) => setExpansionPrompt(e.target.value)}
                  placeholder="e.g.: Add a slow-motion campfire scene during the guitar solo where the cowgirl sings directly to camera, deepen the lighting cues with anamorphic lens flares, and add dialogue/lip-sync markers to Scene 2..."
                  rows={4}
                  className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-700 text-white text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent focus:outline-none transition-all placeholder:text-slate-500 leading-relaxed"
                />
              </div>

              {/* Quick Prompt Ideas / Templates */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Action Presets:
                </span>
                <div className="flex flex-wrap gap-2">
                  {quickPromptTemplates.map((tmpl, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setExpansionPrompt(tmpl.prompt);
                        setExpansionAction(tmpl.action);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-purple-900/40 text-slate-300 hover:text-purple-200 text-xs font-medium border border-slate-700 hover:border-purple-500/50 transition-all cursor-pointer text-left"
                    >
                      {tmpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Trigger */}
              <div className="pt-2">
                <button
                  type="button"
                  disabled={isExpanding || !expansionPrompt.trim()}
                  onClick={() => handleRunAiExpansion()}
                  className="w-full py-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:via-indigo-500 hover:to-pink-500 text-white font-black text-xs sm:text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-purple-600/30 flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer disabled:opacity-50"
                >
                  {isExpanding ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Expanding Screenplay with Gemini 3.7...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-purple-200" />
                      <span>Expand & Refine Script (Keep Existing Work)</span>
                    </>
                  )}
                </button>
              </div>

            </div>
          )}

          {/* VIEW 2: GRANULAR SCENE-BY-SCENE MANAGER & MANUAL EDITOR */}
          {activeView === 'manual_editor' && (
            <div className="space-y-5">
              
              {/* Action Bar */}
              <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-800">
                <div className="text-xs font-bold text-slate-300">
                  Manage & Edit Scenes ({workingScenes.length} Total)
                </div>
                <button
                  type="button"
                  onClick={() => handleAddBlankScene()}
                  className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-purple-600/20 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Scene</span>
                </button>
              </div>

              {/* Scene List */}
              <div className="space-y-3">
                {workingScenes.map((scene, idx) => {
                  const isEditing = editingSceneId === scene.id;
                  return (
                    <div
                      key={scene.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        isEditing 
                          ? 'bg-slate-950 border-purple-500 ring-2 ring-purple-500/30' 
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {/* Scene Header */}
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-purple-600 text-white text-[10px] font-black font-mono">
                            Scene {scene.sceneNumber}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {scene.sectionName || `Scene ${scene.sceneNumber}`}
                          </span>
                          <span className="text-[10px] text-purple-300 font-mono bg-purple-950/80 px-2 py-0.5 rounded-md border border-purple-800/40">
                            {scene.timeRange || `${scene.durationSec || 15}s`}
                          </span>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveScene(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                            title="Move scene up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveScene(idx, 'down')}
                            disabled={idx === workingScenes.length - 1}
                            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                            title="Move scene down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSceneId(isEditing ? null : scene.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                              isEditing 
                                ? 'bg-purple-600 text-white' 
                                : 'bg-slate-800 hover:bg-slate-700 text-purple-300'
                            }`}
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{isEditing ? 'Done' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteScene(scene.id)}
                            className="p-1 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 transition-colors cursor-pointer"
                            title="Delete scene"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Expanded In-depth Scene Editor */}
                      {isEditing ? (
                        <div className="space-y-3 pt-2 border-t border-slate-800 animate-in fade-in duration-150">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400">Section Title</label>
                              <input
                                type="text"
                                value={scene.sectionName || ''}
                                onChange={(e) => handleUpdateSceneField(scene.id, 'sectionName', e.target.value)}
                                className="w-full mt-1 p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400">Duration (seconds)</label>
                              <input
                                type="number"
                                value={scene.durationSec || 15}
                                onChange={(e) => handleUpdateSceneField(scene.id, 'durationSec', Number(e.target.value))}
                                className="w-full mt-1 p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400">Pacing Style</label>
                              <select
                                value={scene.pacing || 'medium_flow'}
                                onChange={(e) => handleUpdateSceneField(scene.id, 'pacing', e.target.value)}
                                className="w-full mt-1 p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                              >
                                <option value="slow_drift">Slow Drift (Atmospheric)</option>
                                <option value="medium_flow">Medium Flow (Story)</option>
                                <option value="rapid_cut">Rapid Cut (Chorus/High Energy)</option>
                                <option value="hyper_kinetic">Hyper Kinetic (Solo/Drop)</option>
                                <option value="extended_hold">Extended Hold (Outro)</option>
                              </select>
                            </div>
                          </div>

                          {/* Visual AI Generation Prompt */}
                          <div>
                            <label className="text-[9px] font-bold uppercase text-slate-400">AI Visual Generation Prompt</label>
                            <textarea
                              value={scene.visualPrompt || ''}
                              onChange={(e) => handleUpdateSceneField(scene.id, 'visualPrompt', e.target.value)}
                              rows={3}
                              className="w-full mt-1 p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white leading-relaxed"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400">Camera Movement</label>
                              <input
                                type="text"
                                value={scene.cameraMovement || ''}
                                onChange={(e) => handleUpdateSceneField(scene.id, 'cameraMovement', e.target.value)}
                                className="w-full mt-1 p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold uppercase text-slate-400">Lighting / Atmosphere</label>
                              <input
                                type="text"
                                value={scene.lightingStyle || ''}
                                onChange={(e) => handleUpdateSceneField(scene.id, 'lightingStyle', e.target.value)}
                                className="w-full mt-1 p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                              />
                            </div>
                          </div>

                          {/* Lip-Sync Toggle & Sensitivity */}
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={scene.isLipSyncEnabled ?? true}
                                onChange={(e) => handleUpdateSceneField(scene.id, 'isLipSyncEnabled', e.target.checked)}
                                className="w-4 h-4 rounded text-purple-600"
                              />
                              <span className="text-xs font-bold text-slate-200">Enable Lip-Sync & Face Performance</span>
                            </label>
                            <span className="text-[10px] text-purple-300 font-mono">
                              Sensitivity: {scene.lipSyncSensitivity || 85}%
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                          {scene.visualPrompt}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-5 sm:p-6 border-t border-slate-800 bg-slate-950 flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs text-slate-400">
            <span>{workingScenes.length} scenes configured</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAndApply}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-500/20 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Apply Screenplay Updates</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
