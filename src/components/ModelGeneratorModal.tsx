import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, X, Upload, Wand2, User, Image as ImageIcon, Video, 
  Folder, Plus, Check, RefreshCw, Palette, ShieldCheck, 
  Layers, Users, Eye, HelpCircle, ArrowRight
} from 'lucide-react';
import { CastProfileFolder, CustomUploadedModel } from '../../types';
import { 
  generateProceduralPortrait, 
  saveModelToFolder, 
  createCastProfileFolder 
} from '../utils/castProfileStorage';

interface ModelGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onModelSaved: (model: CustomUploadedModel, folderId: string, applyToActiveProject?: boolean) => void;
  availableFolders: CastProfileFolder[];
  defaultFolderId?: string;
  editingModel?: CustomUploadedModel | null;
}

export const ModelGeneratorModal: React.FC<ModelGeneratorModalProps> = ({
  isOpen,
  onClose,
  onModelSaved,
  availableFolders = [],
  defaultFolderId,
  editingModel
}) => {
  // Target folder
  const [selectedFolderId, setSelectedFolderId] = useState<string>(() => {
    return defaultFolderId || availableFolders[0]?.id || '';
  });
  const [isCreatingNewFolder, setIsCreatingNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState('#8b5cf6');

  // Model Details
  const [name, setName] = useState('');
  const [role, setRole] = useState<CustomUploadedModel['role']>('lead_character');
  const [isCrowdGroup, setIsCrowdGroup] = useState(false);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  
  // Attribute Builder States
  const [ageGender, setAgeGender] = useState('Female, late 20s');
  const [hairColor, setHairColor] = useState('#78350f');
  const [hairStyle, setHairStyle] = useState('Wavy caramel sunlit hair');
  const [eyeColor, setEyeColor] = useState('#2563eb');
  const [skinTone, setSkinTone] = useState('#fed7aa');
  const [accessories, setAccessories] = useState('Cream Stetson hat with turquoise earrings');
  const [expression, setExpression] = useState('Confident, emotive with gentle nostalgic gaze');
  const [wardrobe, setWardrobe] = useState('Fitted tailored denim jacket with turquoise embroidery & leather boots');
  const [lightingAesthetic, setLightingAesthetic] = useState('Warm amber golden hour rim light & soft 35mm film grain');

  // Synthesized consistency prompts
  const [faceConsistencyPrompt, setFaceConsistencyPrompt] = useState('');
  const [wardrobePrompt, setWardrobePrompt] = useState('');
  const [applyToProject, setApplyToProject] = useState(true);

  // Tab mode
  const [inputMode, setInputMode] = useState<'builder' | 'prompts' | 'upload'>('builder');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Update selected folder when prop changes
  useEffect(() => {
    if (defaultFolderId) {
      setSelectedFolderId(defaultFolderId);
    } else if (availableFolders.length > 0 && !selectedFolderId) {
      setSelectedFolderId(availableFolders[0].id);
    }
  }, [defaultFolderId, availableFolders]);

  // Load editing model if provided
  useEffect(() => {
    if (editingModel) {
      setName(editingModel.name);
      setRole(editingModel.role);
      setIsCrowdGroup(!!editingModel.isCrowdGroup);
      setMediaUrl(editingModel.mediaUrl);
      setMediaType(editingModel.mediaType || 'image');
      setFaceConsistencyPrompt(editingModel.faceConsistencyPrompt || '');
      setWardrobePrompt(editingModel.wardrobePrompt || '');
      if (editingModel.folderId) {
        setSelectedFolderId(editingModel.folderId);
      }
      if (editingModel.ageGender) setAgeGender(editingModel.ageGender);
      if (editingModel.hairStyleColor) setHairStyle(editingModel.hairStyleColor);
      if (editingModel.accessories) setAccessories(editingModel.accessories);
      if (editingModel.expressionEmotion) setExpression(editingModel.expressionEmotion);
    } else {
      // Reset to defaults
      setName('Elena (Lead Protagonist)');
      setRole('lead_character');
      setIsCrowdGroup(false);
      setAgeGender('Female, late 20s');
      setHairStyle('Wavy caramel sunlit hair');
      setAccessories('Cream Stetson hat with turquoise earrings');
      setExpression('Confident, emotive with gentle nostalgic gaze');
      setWardrobe('Fitted tailored denim jacket with turquoise embroidery & leather boots');
      synthesizePrompts(
        'Elena (Lead Protagonist)',
        'Female, late 20s',
        'Wavy caramel sunlit hair',
        'Cream Stetson hat with turquoise earrings',
        'Confident, emotive with gentle nostalgic gaze',
        'Fitted tailored denim jacket with turquoise embroidery & leather boots',
        'Warm amber golden hour rim light & soft 35mm film grain'
      );
      generateNewPortrait('Elena (Lead Protagonist)', 'lead_character');
    }
  }, [editingModel, isOpen]);

  // Automatically synthesize prompts when attributes change
  const synthesizePrompts = (
    cName: string,
    cAgeGender: string,
    cHair: string,
    cAcc: string,
    cExpr: string,
    cWard: string,
    cLight: string
  ) => {
    const faceText = `${cName || 'Character'}: ${cAgeGender}, ${cHair}, expressive eyes, ${cExpr}. Accessories: ${cAcc}. Aesthetic lighting: ${cLight}. Highly consistent character keyframe for AI video generation.`;
    const wardText = `${cWard}. Clean silhouette, authentic fabric textures, cohesive styling matching music video aesthetic.`;
    setFaceConsistencyPrompt(faceText);
    setWardrobePrompt(wardText);
  };

  // Trigger procedural generator
  const generateNewPortrait = (modelName?: string, modelRole?: string) => {
    const currentName = modelName || name || 'Character Model';
    const currentRole = modelRole || role || 'lead_character';
    const generatedUrl = generateProceduralPortrait(
      currentName,
      currentRole,
      hairColor,
      skinTone,
      eyeColor,
      newFolderColor,
      ageGender
    );
    setMediaUrl(generatedUrl);
    setMediaType('image');
  };

  // Re-synthesize prompts
  const handleRegeneratePrompts = () => {
    synthesizePrompts(name, ageGender, hairStyle, accessories, expression, wardrobe, lightingAesthetic);
    generateNewPortrait();
  };

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setMediaUrl(dataUrl);
      setMediaType(isVideo ? 'video' : 'image');
      if (!name) {
        setName(file.name.replace(/\.[^/.]+$/, ""));
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Create New Folder
  const handleCreateFolder = () => {
    if (!newFolderName.trim()) return;
    const folder = createCastProfileFolder(newFolderName.trim(), 'Custom generated cast folder', newFolderColor);
    setSelectedFolderId(folder.id);
    setIsCreatingNewFolder(false);
    setNewFolderName('');
  };

  // Handle Save Model
  const handleSave = () => {
    if (!name.trim()) return;

    let targetFolderId = selectedFolderId;
    if (!targetFolderId) {
      if (availableFolders.length > 0) {
        targetFolderId = availableFolders[0].id;
      } else {
        const newFold = createCastProfileFolder('Main Cast Roster', 'Auto-created profile folder', '#8b5cf6');
        targetFolderId = newFold.id;
      }
    }

    const finalModel: CustomUploadedModel = {
      id: editingModel?.id || `model_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      folderId: targetFolderId,
      name: name.trim(),
      role,
      mediaUrl: mediaUrl || generateProceduralPortrait(name, role, hairColor, skinTone, eyeColor, newFolderColor),
      mediaType,
      faceConsistencyPrompt: faceConsistencyPrompt.trim() || `${name} facial consistency reference`,
      wardrobePrompt: wardrobePrompt.trim() || wardrobe,
      isCrowdGroup,
      ageGender,
      hairStyleColor: hairStyle,
      accessories,
      expressionEmotion: expression,
      updatedAt: new Date().toISOString()
    };

    saveModelToFolder(targetFolderId, finalModel);
    onModelSaved(finalModel, targetFolderId, applyToProject);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-left font-sans">
        
        {/* MODAL HEADER */}
        <div className="bg-gradient-to-r from-slate-950 via-purple-950/70 to-slate-950 px-6 py-5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-500/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                <span>{editingModel ? 'Edit Character / Actor Model' : 'AI Model Generator & Cast Studio'}</span>
                <span className="text-[10px] bg-purple-900/80 text-purple-300 border border-purple-700/60 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Consistency Guardrails
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                Synthesize visual reference models, fine-tune facial consistency prompts, and save to your profile folder.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODAL BODY (Two Column Layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto divide-y lg:divide-y-0 lg:divide-x divide-slate-800 flex-1">
          
          {/* LEFT COLUMN: Controls & Attributes */}
          <div className="lg:col-span-7 p-6 space-y-6 overflow-y-auto">
            
            {/* TARGET PROFILE FOLDER SELECTION */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                  <Folder className="w-4 h-4" />
                  <span>Target Cast Profile Folder</span>
                </label>

                {!isCreatingNewFolder && (
                  <button
                    type="button"
                    onClick={() => setIsCreatingNewFolder(true)}
                    className="text-[11px] font-bold text-pink-400 hover:text-pink-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Folder</span>
                  </button>
                )}
              </div>

              {isCreatingNewFolder ? (
                <div className="flex items-center gap-2 bg-slate-900 p-2.5 rounded-xl border border-purple-800/60 animate-in fade-in">
                  <input
                    type="text"
                    placeholder="e.g. Western Romance Cast, Cyberpunk Syndicate..."
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-700 text-xs text-white rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                  <input
                    type="color"
                    value={newFolderColor}
                    onChange={(e) => setNewFolderColor(e.target.value)}
                    className="w-7 h-7 rounded-lg bg-transparent border-0 cursor-pointer"
                    title="Folder Color Tag"
                  />
                  <button
                    type="button"
                    onClick={handleCreateFolder}
                    className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
                  >
                    Create
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreatingNewFolder(false)}
                    className="text-slate-400 hover:text-white text-xs px-2 py-1.5 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <select
                  value={selectedFolderId}
                  onChange={(e) => setSelectedFolderId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
                >
                  {availableFolders.map(f => (
                    <option key={f.id} value={f.id}>
                      📁 {f.name} ({f.models.length} {f.models.length === 1 ? 'model' : 'models'}) {f.isDefault ? '• Default' : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* BASIC MODEL INFO */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Model Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-purple-400" />
                    <span>Model / Character Name</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Beautiful Cowgirl, Kira (Cyber Courier)"
                    className="w-full bg-slate-950 border border-slate-700 text-xs font-semibold text-white rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* Role */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    Character Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 text-xs text-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
                  >
                    <option value="lead_character">🌟 Lead Protagonist / Vocalist</option>
                    <option value="supporting">🎭 Supporting Actor / Co-Star</option>
                    <option value="performer">🎸 Band Member / Performer</option>
                    <option value="crowd_extra">👥 Crowd / Background Extras</option>
                    <option value="vehicle_prop">🚗 Signature Vehicle / Hero Prop</option>
                  </select>
                </div>
              </div>

              {/* Crowd Flag */}
              <div className="flex items-center justify-between bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-pink-400" />
                  <div>
                    <div className="text-xs font-bold text-slate-200">Crowd / Extra Group Mode</div>
                    <div className="text-[11px] text-slate-400">Crowd scenes bypass the 5-model scene limit.</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isCrowdGroup}
                  onChange={(e) => setIsCrowdGroup(e.target.checked)}
                  className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                />
              </div>
            </div>

            {/* TAB SELECTOR: ATTRIBUTE BUILDER vs DIRECT PROMPT vs UPLOAD */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setInputMode('builder')}
                  className={`text-xs font-extrabold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                    inputMode === 'builder' 
                      ? 'bg-purple-600 text-white' 
                      : 'bg-slate-800/80 text-slate-400 hover:text-white'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Attribute Studio</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInputMode('prompts')}
                  className={`text-xs font-extrabold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                    inputMode === 'prompts' 
                      ? 'bg-purple-600 text-white' 
                      : 'bg-slate-800/80 text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Consistency Prompts</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInputMode('upload')}
                  className={`text-xs font-extrabold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                    inputMode === 'upload' 
                      ? 'bg-purple-600 text-white' 
                      : 'bg-slate-800/80 text-slate-400 hover:text-white'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Media Reference</span>
                </button>
              </div>

              {/* MODE 1: ATTRIBUTE BUILDER */}
              {inputMode === 'builder' && (
                <div className="space-y-3 bg-slate-950/40 p-4 rounded-2xl border border-slate-800 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Age & Gender</label>
                      <input
                        type="text"
                        value={ageGender}
                        onChange={(e) => setAgeGender(e.target.value)}
                        placeholder="e.g. Female, late 20s"
                        className="w-full bg-slate-900 border border-slate-700 text-xs text-white rounded-lg px-2.5 py-1.5 mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Hair Style & Texture</label>
                      <input
                        type="text"
                        value={hairStyle}
                        onChange={(e) => setHairStyle(e.target.value)}
                        placeholder="e.g. Wavy caramel honey-blonde"
                        className="w-full bg-slate-900 border border-slate-700 text-xs text-white rounded-lg px-2.5 py-1.5 mt-1"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Hair Color</label>
                      <div className="flex items-center gap-2 mt-1">
                        <input
                          type="color"
                          value={hairColor}
                          onChange={(e) => setHairColor(e.target.value)}
                          className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                        />
                        <span className="text-[11px] text-slate-300 font-mono">{hairColor}</span>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Eye Color</label>
                      <div className="flex items-center gap-2 mt-1">
                        <input
                          type="color"
                          value={eyeColor}
                          onChange={(e) => setEyeColor(e.target.value)}
                          className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                        />
                        <span className="text-[11px] text-slate-300 font-mono">{eyeColor}</span>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400">Skin Tone</label>
                      <div className="flex items-center gap-2 mt-1">
                        <input
                          type="color"
                          value={skinTone}
                          onChange={(e) => setSkinTone(e.target.value)}
                          className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                        />
                        <span className="text-[11px] text-slate-300 font-mono">{skinTone}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Accessories & Hats</label>
                    <input
                      type="text"
                      value={accessories}
                      onChange={(e) => setAccessories(e.target.value)}
                      placeholder="e.g. Cream Stetson hat, turquoise earrings, silver buckle"
                      className="w-full bg-slate-900 border border-slate-700 text-xs text-white rounded-lg px-2.5 py-1.5 mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Wardrobe / Costume</label>
                    <input
                      type="text"
                      value={wardrobe}
                      onChange={(e) => setWardrobe(e.target.value)}
                      placeholder="e.g. Fitted denim jacket with turquoise embroidery & leather boots"
                      className="w-full bg-slate-900 border border-slate-700 text-xs text-white rounded-lg px-2.5 py-1.5 mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400">Facial Expression & Mood</label>
                    <input
                      type="text"
                      value={expression}
                      onChange={(e) => setExpression(e.target.value)}
                      placeholder="e.g. Confident, emotive, gentle nostalgic gaze"
                      className="w-full bg-slate-900 border border-slate-700 text-xs text-white rounded-lg px-2.5 py-1.5 mt-1"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleRegeneratePrompts}
                    className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-extrabold text-xs py-2 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-purple-500/20 cursor-pointer transition-all mt-2"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Synthesize Visual Model & Prompts</span>
                  </button>
                </div>
              )}

              {/* MODE 2: DIRECT PROMPTS */}
              {inputMode === 'prompts' && (
                <div className="space-y-3 bg-slate-950/40 p-4 rounded-2xl border border-slate-800">
                  <div>
                    <label className="text-[11px] font-bold text-purple-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                      <span>Face & Identity Consistency Prompt (Runway / Sora / Midjourney)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={faceConsistencyPrompt}
                      onChange={(e) => setFaceConsistencyPrompt(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded-xl p-3 mt-1.5 font-mono focus:ring-1 focus:ring-purple-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-pink-300 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-pink-400" />
                      <span>Wardrobe & Styling Anchor Prompt</span>
                    </label>
                    <textarea
                      rows={2}
                      value={wardrobePrompt}
                      onChange={(e) => setWardrobePrompt(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded-xl p-3 mt-1.5 font-mono focus:ring-1 focus:ring-purple-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* MODE 3: UPLOAD MEDIA FILE */}
              {inputMode === 'upload' && (
                <div className="bg-slate-950/40 p-6 rounded-2xl border border-dashed border-slate-700 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-950/60 text-purple-400 flex items-center justify-center mx-auto border border-purple-800">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-white">Upload Reference Photo or Video Clip</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">JPG, PNG, WebP, MP4 or WebM (Max 25MB)</p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition-colors shadow-md"
                  >
                    Select File from Device
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Live Model Preview & Profile Card */}
          <div className="lg:col-span-5 p-6 bg-slate-950/60 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-purple-400" />
                  <span>Model Visual Reference Card</span>
                </span>
                <span className="text-[10px] bg-slate-800 text-slate-300 font-bold px-2 py-0.5 rounded-md uppercase">
                  {mediaType}
                </span>
              </div>

              {/* MODEL CARD PREVIEW */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl relative group">
                <div className="aspect-square w-full bg-slate-950 relative overflow-hidden flex items-center justify-center">
                  {mediaUrl ? (
                    mediaType === 'video' ? (
                      <video src={mediaUrl} autoPlay loop muted className="w-full h-full object-cover" />
                    ) : (
                      <img src={mediaUrl} alt={name} className="w-full h-full object-cover" />
                    )
                  ) : (
                    <div className="text-slate-600 flex flex-col items-center gap-2">
                      <ImageIcon className="w-12 h-12" />
                      <span className="text-xs font-medium">No visual generated</span>
                    </div>
                  )}

                  {/* Role Badge Overlay */}
                  <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-xl text-[10px] font-extrabold text-purple-300 uppercase tracking-wider shadow">
                    {role.replace('_', ' ')}
                  </div>

                  {isCrowdGroup && (
                    <div className="absolute top-3 right-3 bg-pink-900/80 backdrop-blur-md border border-pink-700 px-2.5 py-1 rounded-xl text-[10px] font-extrabold text-pink-200 uppercase tracking-wider shadow">
                      Crowd Extra
                    </div>
                  )}
                </div>

                <div className="p-4 space-y-2 bg-gradient-to-b from-slate-900 to-slate-950">
                  <div className="font-black text-white text-base truncate">
                    {name || 'Untitled Character'}
                  </div>
                  <div className="text-xs text-purple-300 font-medium line-clamp-2">
                    {faceConsistencyPrompt || 'Consistent facial features anchor'}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono line-clamp-2 border-t border-slate-800/80 pt-2">
                    Wardrobe: {wardrobePrompt || wardrobe}
                  </div>
                </div>
              </div>

              {/* Action Checkbox */}
              <div className="bg-purple-950/40 border border-purple-900/50 p-3 rounded-2xl flex items-center gap-2.5">
                <input
                  type="checkbox"
                  id="applyToProject"
                  checked={applyToProject}
                  onChange={(e) => setApplyToProject(e.target.checked)}
                  className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                />
                <label htmlFor="applyToProject" className="text-xs font-bold text-purple-200 cursor-pointer">
                  Automatically activate this model in active video project
                </label>
              </div>
            </div>

            {/* Quick procedural redraw button */}
            <button
              type="button"
              onClick={() => generateNewPortrait()}
              className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 border border-slate-700 cursor-pointer transition-colors"
            >
              <Palette className="w-4 h-4 text-purple-400" />
              <span>Redraw Procedural Avatar Reference</span>
            </button>
          </div>
        </div>

        {/* MODAL FOOTER */}
        <div className="bg-slate-950 px-6 py-4 border-t border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-400 hidden sm:block">
            Target: <strong className="text-purple-300 font-semibold">{availableFolders.find(f => f.id === selectedFolderId)?.name || 'Default Cast Folder'}</strong>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim()}
              className="bg-gradient-to-r from-purple-600 via-purple-500 to-pink-600 hover:from-purple-500 hover:to-pink-500 disabled:opacity-50 text-white text-xs font-extrabold px-6 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-purple-500/25 cursor-pointer transition-all"
            >
              <Check className="w-4 h-4" />
              <span>{editingModel ? 'Update Model' : 'Save Model to Cast Folder'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
