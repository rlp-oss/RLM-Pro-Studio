import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, ChevronDown, Check, Wand2, Plus, Music, Mic, Award, Zap } from 'lucide-react';
import { CustomMusicModel } from '../../types';

export interface LyriaModelOption {
  id: string;
  name: string;
  badge: string;
  badgeColor: string;
  description: string;
  features: string[];
  isCustom?: boolean;
}

interface LyriaModelSelectorDropdownProps {
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  customModels?: CustomMusicModel[];
  onOpenModelStudio?: () => void;
}

export const STANDARD_LYRIA_MODELS: LyriaModelOption[] = [
  {
    id: 'lyria-3.5',
    name: 'Google Lyria 3.5 (Full Studio Track)',
    badge: 'Lyria 3.5 Flagship',
    badgeColor: 'bg-purple-500/10 text-purple-700 border-purple-500/30',
    description: 'DeepMind Lyria 3.5 Architecture. Native Gemini API footprint, variable song structures up to 3 minutes, granular arrangement & tempo controls, 44.1 kHz studio stereo master.',
    features: ['Variable Full Length (Up to 3 Min)', '44.1 kHz Stereo Master', 'Granular Arrangement & Tempo', 'Nuanced Neural Vocals & Lyrics']
  },
  {
    id: 'lyria-3-pro-preview',
    name: 'Google Lyria 3 Pro (Studio Master)',
    badge: 'Pro Master',
    badgeColor: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    description: 'DeepMind Lyria 3 Pro Architecture. Multi-track harmonic arrangements, rich acoustic dynamics & extended lyric structures.',
    features: ['Full Length 3 Min Tracks', 'High-Fidelity Stereo Master', 'Dynamic Verse-Chorus Arrangements', 'Authentic Neural Vocals']
  },
  {
    id: 'lyria-3-clip-preview',
    name: 'Google Lyria Clip (Fast 30s Hook)',
    badge: 'Fast Clip',
    badgeColor: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
    description: 'DeepMind Lyria 3 Clip Engine. Lightning-fast 30-second music clips, ideal for hooks, social clips, instrumental loops, and rapid drafting.',
    features: ['30-Second Generation', 'Ultra-Low Latency', 'Instant Chorus Hooks', 'Radio Fidelity']
  }
];

export const LyriaModelSelectorDropdown: React.FC<LyriaModelSelectorDropdownProps> = ({
  selectedModelId,
  onSelectModel,
  customModels = [],
  onOpenModelStudio
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Merge built-in models with custom models
  const allModels: LyriaModelOption[] = [
    ...STANDARD_LYRIA_MODELS,
    ...customModels.map(m => ({
      id: m.id,
      name: m.name,
      badge: 'Trained Model',
      badgeColor: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
      description: m.dnaProfile?.signaturePrompt || `Custom Lyria model fine-tuned on ${m.songCount} track catalogue.`,
      features: m.dnaProfile?.instrumentation || ['Custom Acoustic Signature', 'User Fine-Tuned', 'Specialized Vocal Timbre'],
      isCustom: true
    }))
  ];

  const currentModel = allModels.find(m => m.id === selectedModelId) || STANDARD_LYRIA_MODELS[0];

  return (
    <div className="relative inline-block text-left z-50" ref={dropdownRef} id="lyria-model-selector-container">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        id="lyria-model-selector-btn"
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100/80 border border-purple-200/80 text-purple-900 transition-all text-xs font-semibold shadow-xs hover:border-purple-300 cursor-pointer"
        title="Select Lyria Engine"
      >
        <Sparkles className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
        <span className="truncate max-w-[140px] md:max-w-[190px] font-bold text-gray-900">
          {currentModel.name.replace('Google Lyria ', '')}
        </span>
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${currentModel.badgeColor}`}>
          {currentModel.badge}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-purple-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div 
          id="lyria-model-dropdown-menu"
          className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-80 md:w-96 rounded-2xl bg-white shadow-2xl border border-gray-100 overflow-hidden ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-150 z-[100]"
        >
          {/* Header */}
          <div className="p-3.5 bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white border-b border-purple-800/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-purple-300" />
                <span className="font-bold text-xs uppercase tracking-wider text-purple-200">Google Lyria Music Engine</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-purple-200 font-medium border border-white/10">
                Official Engine
              </span>
            </div>
            <p className="text-[11px] text-purple-200/80 mt-1 leading-relaxed">
              Synthesize high-fidelity studio music powered directly by Google DeepMind's Lyria AI.
            </p>
          </div>

          {/* Model Options List */}
          <div className="p-2 space-y-1.5 max-h-[340px] overflow-y-auto">
            {allModels.map((model) => {
              const isSelected = model.id === currentModel.id;
              return (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => {
                    onSelectModel(model.id);
                    setIsOpen(false);
                  }}
                  id={`lyria-model-option-${model.id}`}
                  className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer border ${
                    isSelected 
                      ? 'bg-purple-50/90 border-purple-300 ring-1 ring-purple-400/40' 
                      : 'hover:bg-gray-50 border-gray-100/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`p-1.5 rounded-lg ${isSelected ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-bold text-xs text-gray-900 truncate">
                        {model.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${model.badgeColor}`}>
                        {model.badge}
                      </span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-purple-600" />
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-gray-600 mt-1.5 leading-snug">
                    {model.description}
                  </p>

                  <div className="flex flex-wrap gap-1 mt-2">
                    {model.features.map((feat, idx) => (
                      <span key={idx} className="text-[9px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 font-medium">
                        {feat}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Model Studio Footer */}
          {onOpenModelStudio && (
            <div className="p-2.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
              <div className="text-[11px] text-gray-600">
                Want a personalized sound?
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenModelStudio();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Custom Voice Model</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
