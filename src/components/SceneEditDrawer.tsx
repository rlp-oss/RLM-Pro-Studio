import React, { useState, useEffect } from 'react';
import { 
  X, Sparkles, Camera, Palette, Clock, Check, Users, 
  Upload, Wand2, Image as ImageIcon, Video, AlertCircle, Play
} from 'lucide-react';
import { VideoSceneNode, CustomUploadedModel } from '../../types';

interface SceneEditDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  scene: VideoSceneNode | null;
  onSaveScene: (updatedScene: VideoSceneNode) => void;
  availableModels: CustomUploadedModel[];
  onRegenerateSceneVisual?: (scene: VideoSceneNode) => void;
}

export const CAMERA_PRESETS = [
  'Low-Angle Smooth Tracking Shot',
  'Anamorphic Slow Cinematic Push-In',
  'Kinetic Orbiting Steadicam',
  'Slow Horizontal Whip-Pan to Medium Close-Up',
  'High-Speed Handheld Whip Zooms & Low Angle Crane',
  'Slow Anamorphic Side Dolly Tracking',
  'Overhead Drone Descending into Medium Shot',
  'Epic Wide Anamorphic Crane Pull-Out into Twilight',
  'Static Master Frame with Shallow Depth of Field'
];

export const LIGHTING_PRESETS = [
  'Golden Hour Rim Light with Warm Amber Bloom',
  'Volumetric Stage Spotlights with Atmospheric Fog',
  'Cyberpunk Neon Cyan & Vivid Magenta Reflections',
  'Dramatic Chiaroscuro High-Contrast Shadows',
  'Deep Twilight Indigo and Soft Magenta Glow',
  'Warm Candlelight & Campfire Bokeh Diffusion',
  'Bright High-Key Studio Commercial Lighting'
];

export function SceneEditDrawer({
  isOpen,
  onClose,
  scene,
  onSaveScene,
  availableModels,
  onRegenerateSceneVisual
}: SceneEditDrawerProps) {
  const [prompt, setPrompt] = useState(scene?.visualPrompt || '');
  const [cameraMov, setCameraMov] = useState(scene?.cameraMovement || CAMERA_PRESETS[0]);
  const [lighting, setLighting] = useState(scene?.lightingStyle || LIGHTING_PRESETS[0]);
  const [location, setLocation] = useState(scene?.location || 'Studio Set');
  const [lyricSegment, setLyricSegment] = useState(scene?.lyricSegment || '');
  const [isLipSync, setIsLipSync] = useState(scene?.isLipSyncEnabled !== undefined ? scene.isLipSyncEnabled : true);
  const [lipSyncSensitivity, setLipSyncSensitivity] = useState(scene?.lipSyncSensitivity || 85);
  const [assignedModelIds, setAssignedModelIds] = useState<string[]>(scene?.assignedModelIds || []);
  const [customImageUrl, setCustomImageUrl] = useState<string>(scene?.previewImageUrl || '');

  useEffect(() => {
    if (scene) {
      setPrompt(scene.visualPrompt || '');
      setCameraMov(scene.cameraMovement || CAMERA_PRESETS[0]);
      setLighting(scene.lightingStyle || LIGHTING_PRESETS[0]);
      setLocation(scene.location || 'Studio Set');
      setLyricSegment(scene.lyricSegment || '');
      setIsLipSync(scene.isLipSyncEnabled !== undefined ? scene.isLipSyncEnabled : true);
      setLipSyncSensitivity(scene.lipSyncSensitivity || 85);
      setAssignedModelIds(scene.assignedModelIds || []);
      setCustomImageUrl(scene.previewImageUrl || '');
    }
  }, [scene]);

  const toggleModelAssignment = (modelId: string) => {
    if (assignedModelIds.includes(modelId)) {
      setAssignedModelIds(assignedModelIds.filter(id => id !== modelId));
    } else {
      // Allow max 5 unless crowd
      if (assignedModelIds.length >= 5 && (!scene || !scene.isCrowdScene)) {
        alert("Maximum 5 custom models per narrative scene for visual continuity consistency (crowd scenes are unconstrained).");
        return;
      }
      setAssignedModelIds([...assignedModelIds, modelId]);
    }
  };

  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setCustomImageUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = () => {
    if (!scene) return;
    const updated: VideoSceneNode = {
      ...scene,
      visualPrompt: prompt,
      cameraMovement: cameraMov,
      lightingStyle: lighting,
      location,
      lyricSegment,
      isLipSyncEnabled: isLipSync,
      lipSyncSensitivity,
      assignedModelIds,
      customModelNames: availableModels.filter(m => assignedModelIds.includes(m.id)).map(m => m.name),
      previewImageUrl: customImageUrl,
      status: 'rendered'
    };
    onSaveScene(updated);
    if (onRegenerateSceneVisual) {
      onRegenerateSceneVisual(updated);
    }
    onClose();
  };

  const enhancePromptWithAI = () => {
    const activeModelNames = availableModels.filter(m => assignedModelIds.includes(m.id)).map(m => m.name).join(' and ');
    const modelContext = activeModelNames ? `Featuring ${activeModelNames}. ` : '';
    setPrompt(prev => `${prev.trim()} ${modelContext}Shot in 35mm anamorphic film, volumetric ${lighting.toLowerCase()}, ${cameraMov.toLowerCase()}, highly emotional acting performance, natural skin textures, 8k cinematic masterpiece.`);
  };

  if (!isOpen || !scene) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl text-white flex flex-col justify-between">
        
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-900/95 backdrop-blur z-10">
          <div>
            <span className="text-[10px] font-extrabold tracking-wider uppercase bg-purple-950 text-purple-300 border border-purple-800 px-2.5 py-0.5 rounded-full">
              Scene {scene.sceneNumber} Editor
            </span>
            <h3 className="text-lg font-black text-white mt-1 flex items-center gap-2">
              <span>{scene.sectionName || `Scene ${scene.sceneNumber}`}</span>
              <span className="text-xs font-mono text-purple-400 font-normal">({scene.timeRange})</span>
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-6 text-left">
          
          {/* Visual Prompt Input & AI Enhancer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                <span>Visual Generation Prompt</span>
              </label>
              <button
                type="button"
                onClick={enhancePromptWithAI}
                className="text-[10px] font-bold text-purple-300 hover:text-purple-200 bg-purple-900/50 hover:bg-purple-900 border border-purple-700/60 px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Wand2 className="w-3 h-3 text-pink-400" />
                <span>Auto-Enhance Prompt</span>
              </button>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="w-full bg-slate-950 border border-slate-700 focus:border-purple-500 rounded-2xl p-3.5 text-xs text-slate-200 leading-relaxed focus:outline-none focus:ring-2 focus:ring-purple-500/20 resize-none font-sans"
              placeholder="Describe the visual scene, characters, setting, and emotional action..."
            />
          </div>

          {/* Model Assignment Multi-Selector */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-pink-400" />
              <span>Assigned Characters & Models (Max 5 per scene)</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {availableModels.map((m) => {
                const isAssigned = assignedModelIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleModelAssignment(m.id)}
                    className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      isAssigned 
                        ? 'bg-purple-950 border-purple-500 text-white ring-1 ring-purple-500' 
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-800 shrink-0 relative flex items-center justify-center">
                      {m.mediaUrl ? (
                        <img src={m.mediaUrl} alt={m.name} className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-slate-600" />
                      )}
                      {isAssigned && (
                        <div className="absolute inset-0 bg-purple-600/40 flex items-center justify-center">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{m.name}</div>
                      <div className="text-[9px] text-purple-300 truncate uppercase">{m.role.replace('_', ' ')}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera Choreography & Lighting Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-cyan-400" />
                <span>Camera Choreography</span>
              </label>
              <select
                value={cameraMov}
                onChange={(e) => setCameraMov(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 text-xs text-slate-200 rounded-xl px-3 py-2.5 font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none cursor-pointer"
              >
                {CAMERA_PRESETS.map((cam, i) => (
                  <option key={i} value={cam}>{cam}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-amber-400" />
                <span>Lighting Atmosphere</span>
              </label>
              <select
                value={lighting}
                onChange={(e) => setLighting(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 text-xs text-slate-200 rounded-xl px-3 py-2.5 font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none cursor-pointer"
              >
                {LIGHTING_PRESETS.map((lit, i) => (
                  <option key={i} value={lit}>{lit}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Lyrics Snippet & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Lyric Segment Cue
              </label>
              <input
                type="text"
                value={lyricSegment}
                onChange={(e) => setLyricSegment(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="Lyrics sung during this scene..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Scene Location / Set
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="e.g. Echo Canyon Porch, Stage..."
              />
            </div>
          </div>

          {/* Lip Sync & Custom Footage Upload */}
          <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <span>👄 Synchronized Lip-Sync</span>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${isLipSync ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-slate-800 text-slate-400'}`}>
                    {isLipSync ? 'Active' : 'Muted'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400">Match character mouth movements with vocal harmonics</div>
              </div>
              <input
                type="checkbox"
                checked={isLipSync}
                onChange={(e) => setIsLipSync(e.target.checked)}
                className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
              />
            </div>

            {isLipSync && (
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-4">
                <span className="text-[10px] text-slate-400">Sensitivity: {lipSyncSensitivity}%</span>
                <input
                  type="range"
                  min={50}
                  max={100}
                  value={lipSyncSensitivity}
                  onChange={(e) => setLipSyncSensitivity(Number(e.target.value))}
                  className="w-40 accent-purple-500"
                />
              </div>
            )}

            {/* Custom Scene Visual Upload */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Custom Scene Visual / Media:</span>
              <label className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors border border-slate-700">
                <Upload className="w-3.5 h-3.5 text-purple-400" />
                <span>Upload Custom Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCustomImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-5 sm:p-6 border-t border-slate-800 flex items-center justify-between bg-slate-900/95 sticky bottom-0 z-10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl cursor-pointer transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-2 cursor-pointer transition-all active:scale-95"
          >
            <Check className="w-4 h-4" />
            <span>Save & Apply to Scene</span>
          </button>
        </div>

      </div>
    </div>
  );
}
