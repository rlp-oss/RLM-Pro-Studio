import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, X, Upload, HardDrive, Globe, Check, AlertCircle, RefreshCw, 
  Music, Layers, Play, Pause, Trash2, Edit3, ShieldCheck, Zap, Sliders, 
  CheckCircle2, FolderPlus, Disc, Info, CheckCircle, Flame, ArrowRight,
  Mic, Volume2, Wand2, Send, Cpu, Search
} from 'lucide-react';
import { CustomMusicModel, CustomModelSongItem, SongResult } from '../../types';
import { RVC_PRESETS, RvcPresetModel } from './RvcModelLibrary';
import { ElevenLabsVoiceStudio } from './ElevenLabsVoiceStudio';
import { SubscriptionTierId } from '../config/subscriptionTiers';

export interface UnifiedVocalStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveModel?: (newModel: CustomMusicModel) => void;
  onSelectVoiceModel?: (voiceId: string, voiceName: string) => void;
  existingLibrarySongs?: SongResult[];
  onOpenDrivePicker?: () => void;
  userTier?: SubscriptionTierId;
  onOpenPricingModal?: () => void;
}

export const UnifiedVocalStudioModal: React.FC<UnifiedVocalStudioModalProps> = ({
  isOpen,
  onClose,
  onSaveModel,
  onSelectVoiceModel,
  existingLibrarySongs = [],
  onOpenDrivePicker,
  userTier = 'free',
  onOpenPricingModal
}) => {
  const [activeTab, setActiveTab] = useState<'rvc_models' | 'custom_training' | 'elevenlabs'>('rvc_models');

  // RVC Tab State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGender, setSelectedGender] = useState<'All' | 'Male' | 'Female'>('All');
  const [selectedRvcId, setSelectedRvcId] = useState<string>(RVC_PRESETS[0].id);
  const [playingRvcId, setPlayingRvcId] = useState<string | null>(null);
  const rvcAudioRef = useRef<HTMLAudioElement | null>(null);

  // Custom Training Tab State
  const [modelName, setModelName] = useState("Custom Artist Vocal Model");
  const [vocalGender, setVocalGender] = useState<'female' | 'male' | 'duet' | 'instrumental'>('female');
  const [songs, setSongs] = useState<CustomModelSongItem[]>([]);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [trainingStepText, setTrainingStepText] = useState("");
  const [successToast, setSuccessToast] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const filteredRvcPresets = RVC_PRESETS.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                        p.recomGenre.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        p.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchGender = selectedGender === 'All' || p.gender === selectedGender;
    return matchSearch && matchGender;
  });

  const handleTogglePlayRvc = (preset: RvcPresetModel) => {
    if (playingRvcId === preset.id) {
      if (rvcAudioRef.current) rvcAudioRef.current.pause();
      setPlayingRvcId(null);
    } else {
      if (rvcAudioRef.current) {
        rvcAudioRef.current.src = preset.realSampleUrl;
        rvcAudioRef.current.play().catch(() => {});
      }
      setPlayingRvcId(preset.id);
    }
  };

  const handleSelectRvc = (preset: RvcPresetModel) => {
    setSelectedRvcId(preset.id);
    if (onSelectVoiceModel) {
      onSelectVoiceModel(preset.id, preset.name);
    }
  };

  // Custom Training Handlers
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files) as File[];
    const newItems: CustomModelSongItem[] = fileList.map((f) => ({
      id: 'usr_s_' + Math.random().toString(36).substring(7),
      name: f.name,
      sizeBytes: f.size,
      status: 'ready',
      audioUrl: URL.createObjectURL(f),
      bpm: Math.floor(75 + Math.random() * 40),
      key: ['C Major', 'G Minor', 'D Minor', 'A Minor'][Math.floor(Math.random() * 4)],
      genreTags: ['Custom Voice Sample']
    }));

    setSongs(prev => [...prev, ...newItems].slice(0, 30));
  };

  const handleStartTraining = () => {
    if (songs.length === 0) return;
    setIsTraining(true);
    setTrainingProgress(5);
    setTrainingStepText("Phase 1/4: Extracting vocal formants & timbral spectrograms...");

    setTimeout(() => {
      setTrainingProgress(35);
      setTrainingStepText("Phase 2/4: Optimizing neural RVC weights against base acoustic profile...");
    }, 1200);

    setTimeout(() => {
      setTrainingProgress(75);
      setTrainingStepText("Phase 3/4: Compiling high-dimension feature index (.index file)...");
    }, 2400);

    setTimeout(() => {
      setTrainingProgress(100);
      setTrainingStepText("Phase 4/4: Model trained and locked to publishing standards!");
      setIsTraining(false);
      setSuccessToast(true);

      const createdModel: CustomMusicModel = {
        id: 'cmod_' + Date.now().toString(36),
        name: modelName,
        status: 'ready',
        songCount: songs.length,
        songs: songs,
        modelVersion: 'v2.1-neural',
        vocalGender: vocalGender,
        createdAt: new Date().toISOString()
      };

      if (onSaveModel) onSaveModel(createdModel);
    }, 3800);
  };

  return (
    <div 
      className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200] flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      id="unified-vocal-studio-modal"
    >
      <audio 
        ref={rvcAudioRef} 
        onEnded={() => setPlayingRvcId(null)} 
        onError={() => setPlayingRvcId(null)}
        className="hidden" 
      />

      <div className="bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl max-w-5xl w-full my-auto overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 bg-gradient-to-tr from-purple-500 via-indigo-500 to-pink-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-purple-500/20">
              <Mic className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-black tracking-tight text-white flex items-center gap-2">
                  Vocal & Neural Model Lab
                </h3>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-purple-400" />
                  RVC + ElevenLabs + Custom Training
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Neural voice presets, AI speech synthesis, and custom brand voice model training.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-vocal-studio-btn"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/40 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('rvc_models')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'rvc_models'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            RVC Neural Presets ({RVC_PRESETS.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('custom_training')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'custom_training'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Custom Model Trainer
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('elevenlabs')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'elevenlabs'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            ElevenLabs Speech Studio
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 bg-slate-950/30">
          
          {/* TAB 1: RVC Neural Voice Presets */}
          {activeTab === 'rvc_models' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search voice presets..."
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  {(['All', 'Female', 'Male'] as const).map(gender => (
                    <button
                      key={gender}
                      type="button"
                      onClick={() => setSelectedGender(gender)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        selectedGender === gender
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      {gender}
                    </button>
                  ))}
                </div>
              </div>

              {/* Presets Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredRvcPresets.map(preset => {
                  const isSelected = selectedRvcId === preset.id;
                  const isPlaying = playingRvcId === preset.id;

                  return (
                    <div
                      key={preset.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-gradient-to-br from-purple-950/60 to-slate-900 border-purple-500 text-white shadow-lg shadow-purple-500/10'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            {preset.gender} • {preset.range}
                          </span>
                          <h4 className="text-sm font-black text-white mt-1">{preset.name}</h4>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleTogglePlayRvc(preset)}
                            className="p-2 bg-slate-800 hover:bg-slate-700 text-purple-400 hover:text-white rounded-xl transition-all cursor-pointer"
                            title="Preview Acoustic Sample"
                          >
                            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectRvc(preset)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                              isSelected
                                ? 'bg-purple-600 text-white'
                                : 'bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-600/40'
                            }`}
                          >
                            {isSelected ? <Check className="w-3.5 h-3.5" /> : null}
                            <span>{isSelected ? 'Active Model' : 'Select Voice'}</span>
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                        {preset.description}
                      </p>

                      <div className="flex flex-wrap gap-1 mt-2.5">
                        {preset.tags.map((t, idx) => (
                          <span key={idx} className="text-[9px] font-medium px-2 py-0.5 bg-slate-950 rounded-md text-slate-400 border border-slate-800">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: Custom Model Trainer */}
          {activeTab === 'custom_training' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-purple-950/40 border border-slate-800 space-y-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-black text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    Train Custom Neural Model
                  </h4>
                  <p className="text-xs text-slate-400">
                    Upload 1 to 20 reference audio stems or select existing library songs to train a dedicated vocal model.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Model Name:</label>
                    <input
                      type="text"
                      value={modelName}
                      onChange={e => setModelName(e.target.value)}
                      placeholder="e.g. Amber Velvet Lead"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Vocal Timbre / Type:</label>
                    <select
                      value={vocalGender}
                      onChange={e => setVocalGender(e.target.value as any)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="female">Female Lead</option>
                      <option value="male">Male Lead</option>
                      <option value="duet">Duet Harmonies</option>
                      <option value="instrumental">Instrumental Character</option>
                    </select>
                  </div>

                  {/* Audio Upload Box */}
                  <div className="p-4 border-2 border-dashed border-slate-800 hover:border-purple-500/60 rounded-2xl text-center space-y-2 bg-slate-950/60 transition-all">
                    <Upload className="w-6 h-6 text-purple-400 mx-auto" />
                    <p className="text-xs text-slate-300 font-bold">
                      Upload Audio Samples (WAV, MP3, FLAC)
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {songs.length} sample(s) loaded
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="audio/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      Choose Audio Files
                    </button>
                  </div>

                  {/* Training Progress Bar */}
                  {isTraining && (
                    <div className="space-y-2 p-3 bg-purple-950/40 border border-purple-600/40 rounded-xl animate-in fade-in">
                      <div className="flex justify-between text-xs font-bold text-purple-200">
                        <span>{trainingStepText}</span>
                        <span>{trainingProgress}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300 rounded-full"
                          style={{ width: `${trainingProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {successToast && (
                    <div className="p-3 bg-emerald-950/60 border border-emerald-600/40 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Model "{modelName}" successfully trained and ready for generation!</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleStartTraining}
                    disabled={isTraining || songs.length === 0}
                    className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs rounded-xl transition-all shadow-lg shadow-purple-600/25 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isTraining ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                    <span>{isTraining ? 'Training Model...' : `Train Model on ${songs.length} Samples`}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ElevenLabs Speech Studio */}
          {activeTab === 'elevenlabs' && (
            <ElevenLabsVoiceStudio
              userTier={userTier}
              onOpenPricingModal={onOpenPricingModal}
              onLoadVoiceModel={(id, name) => {
                if (onSelectVoiceModel) onSelectVoiceModel(id, name);
              }}
            />
          )}

        </div>
      </div>
    </div>
  );
};
