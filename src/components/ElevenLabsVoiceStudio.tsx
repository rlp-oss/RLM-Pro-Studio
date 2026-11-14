import React, { useState, useEffect, useRef } from 'react';
import { 
  fetchElevenLabsVoices, 
  synthesizeElevenLabsSpeech, 
  checkElevenLabsApiKeyStatus,
  ElevenLabsVoice, 
  PRESET_ELEVENLABS_VOICES 
} from '../services/elevenlabsService';
import { selectBestEnglishVoice, getVoiceAcousticTuning } from '../services/voiceSynthesisHelper';
import { 
  Mic, 
  Sparkles, 
  Play, 
  Pause, 
  Check, 
  RefreshCw, 
  Send, 
  Music, 
  Info,
  Download,
  Wand2,
  Volume2,
  ShieldCheck,
  Zap
} from 'lucide-react';

import { SubscriptionTierId, getTierConfig } from '../config/subscriptionTiers';

interface ElevenLabsVoiceStudioProps {
  onLoadVoiceModel?: (voiceId: string, voiceName: string) => void;
  userTier?: SubscriptionTierId;
  onOpenPricingModal?: () => void;
}

const PRESET_LYRICS_PROMPTS = [
  { label: '🎵 Pop Hook', text: 'Shining like gold in the city lights, we own the night and feel alive!' },
  { label: '🎷 R&B Verse', text: 'Late night conversations, soft rhythm in the rain, lost in harmony.' },
  { label: '⚡ EDM Drop', text: 'Feel the bass rise inside your heart. 3, 2, 1... let it drop!' },
  { label: '🎙️ Radio Intro', text: 'Welcome to RLM Studio FM. Creating your AI tracks in real time.' }
];

const PRESET_VOCAL_EMOTIONS = [
  'Neutral',
  'Happy',
  'Sad',
  'Energetic',
  'Passionate',
  'Melancholic',
  'Calm',
  'Aggressive'
] as const;

export const ElevenLabsVoiceStudio: React.FC<ElevenLabsVoiceStudioProps> = ({ 
  onLoadVoiceModel,
  userTier = 'free',
  onOpenPricingModal
}) => {
  const [voices, setVoices] = useState<ElevenLabsVoice[]>(PRESET_ELEVENLABS_VOICES);
  const tierConfig = getTierConfig(userTier);
  const voiceLimit = tierConfig.voiceModelsLimit;
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(PRESET_ELEVENLABS_VOICES[0].voice_id);
  const [selectedEmotion, setSelectedEmotion] = useState<string>('Neutral');
  const [loadingVoices, setLoadingVoices] = useState(false);
  
  const [sampleText, setSampleText] = useState('Shining like gold in the city lights, we own the night and feel alive!');
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const loadVoices = async () => {
    setLoadingVoices(true);
    try {
      const vList = await fetchElevenLabsVoices();
      setVoices(vList);
      if (vList.length > 0 && !vList.some(v => v.voice_id === selectedVoiceId)) {
        setSelectedVoiceId(vList[0].voice_id);
      }
    } catch (err) {
      console.warn('Failed to load preset voices:', err);
    } finally {
      setLoadingVoices(false);
    }
  };

  useEffect(() => {
    loadVoices();
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  const handleSynthesize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVoiceId || !sampleText.trim()) return;

    setIsSynthesizing(true);
    setAudioError(null);
    try {
      const url = await synthesizeElevenLabsSpeech(selectedVoiceId, sampleText.trim(), 'free_neural_v1', undefined, selectedEmotion);
      setGeneratedAudioUrl(url);
    } catch (err: any) {
      console.error('Voice synthesis failed:', err);
      setAudioError(err.message || 'Synthesis encountered an issue. Using built-in audio fallback.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const playPreview = (voice: ElevenLabsVoice) => {
    if (playingVoiceId === voice.voice_id) {
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      setPlayingVoiceId(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }

    const phrase = `Hi there! I am ${voice.name}. Ready to synthesize your vocals in RLM Studio.`;

    const speakFallback = () => {
      if ('speechSynthesis' in window) {
        try {
          const utterance = new SpeechSynthesisUtterance(phrase);
          utterance.lang = 'en-US'; // Strictly force Native American English

          const tuning = getVoiceAcousticTuning(voice.voice_id, voice.name);
          utterance.pitch = tuning.pitch;
          utterance.rate = tuning.rate;
          utterance.volume = tuning.volume;

          const voicesList = window.speechSynthesis.getVoices();
          const matched = selectBestEnglishVoice(
            voicesList,
            (voice.labels?.gender as any) || 'Female',
            voice.name
          );
          if (matched) utterance.voice = matched;

          utterance.onstart = () => setPlayingVoiceId(voice.voice_id);
          utterance.onend = () => setPlayingVoiceId(null);
          utterance.onerror = () => setPlayingVoiceId(null);

          window.speechSynthesis.speak(utterance);
          setPlayingVoiceId(voice.voice_id);
          return;
        } catch (e) {
          setPlayingVoiceId(null);
        }
      } else {
        setPlayingVoiceId(null);
      }
    };

    if (voice.preview_url) {
      try {
        const audio = new Audio(voice.preview_url);
        audio.crossOrigin = 'anonymous';
        previewAudioRef.current = audio;
        setPlayingVoiceId(voice.voice_id);
        
        audio.play().catch(err => {
          console.warn('Voice preview playback failed, using vocal speech fallback:', err);
          speakFallback();
        });
        audio.onended = () => {
          setPlayingVoiceId(null);
          previewAudioRef.current = null;
        };
        audio.onerror = () => {
          console.warn('Voice preview URL error, using vocal speech fallback');
          speakFallback();
        };
      } catch (err) {
        speakFallback();
      }
    } else {
      speakFallback();
    }
  };

  const activeVoice = voices.find(v => v.voice_id === selectedVoiceId) || voices[0];

  return (
    <div className="bg-white rounded-[28px] border border-gray-200 p-5 md:p-6 space-y-6 shadow-sm" id="elevenlabs-voice-studio">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-150">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-2xl shrink-0">
            <Mic className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
              <span>AI Vocal & Voice Studio</span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full uppercase">
                100% Free Engine
              </span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Zero-cost neural vocal and speech synthesis. No ElevenLabs subscription or API key needed.
            </p>
          </div>
        </div>

        {/* Free Engine Ready Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Free Voice Engine Active ($0 Cost)</span>
          </div>
          <button 
            type="button"
            onClick={loadVoices}
            disabled={loadingVoices}
            className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 transition-all cursor-pointer"
            title="Refresh Preset Voices"
          >
            <RefreshCw className={`w-4 h-4 ${loadingVoices ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-2xl flex items-start gap-3 text-left">
        <Zap className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
        <p className="text-xs text-emerald-900 leading-relaxed">
          <strong>Zero-Cost Vocal Studio:</strong> All voice generation and artist presets run 100% free with the built-in neural speech synthesizer. You do not need an ElevenLabs account, credit card, or API key.
        </p>
      </div>

      {audioError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-medium space-y-1 text-left">
          <div className="font-bold flex items-center gap-1.5 text-rose-700">
            <Info className="w-4 h-4" />
            <span>Voice Generation Notice</span>
          </div>
          <p className="text-[11px] font-mono bg-white/80 p-2 rounded-xl border border-rose-150 leading-relaxed">
            {audioError}
          </p>
        </div>
      )}

      {/* 3-Step Simple Layout */}
      <div className="space-y-6 text-left">
        {/* STEP 1: Select Voice */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-black flex items-center justify-center">1</span>
              <span>Pick a Vocal Artist</span>
            </label>
            <span className="text-xs text-gray-400 font-medium">{voices.length} voices available</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {voices.map((v, idx) => {
              const isSelected = selectedVoiceId === v.voice_id;
              const isPlaying = playingVoiceId === v.voice_id;
              const isLocked = idx >= voiceLimit;

              return (
                <div
                  key={v.voice_id}
                  onClick={() => {
                    if (isLocked) {
                      if (onOpenPricingModal) onOpenPricingModal();
                      else alert(`This voice model is locked on the ${tierConfig.name}. Upgrade your plan to unlock up to 25 (Creator), 50 (Pro), or 100 (Producer) voice models!`);
                    } else {
                      setSelectedVoiceId(v.voice_id);
                    }
                  }}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 relative ${
                    isLocked
                      ? 'border-amber-200 bg-amber-50/20 opacity-80 hover:opacity-100 hover:border-amber-400'
                      : isSelected
                      ? 'border-purple-600 bg-purple-50/40 ring-2 ring-purple-600/20 shadow-xs'
                      : 'border-gray-200 hover:border-purple-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                        <span>{v.name}</span>
                        {isSelected && !isLocked && <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />}
                        {isLocked && (
                          <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[9px] font-extrabold uppercase rounded border border-amber-300">
                            🔒 Upgrade Plan
                          </span>
                        )}
                      </h4>
                      <p className="text-[11px] text-gray-500 line-clamp-1">
                        {v.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                    <span className="text-[10px] font-semibold text-purple-700 bg-purple-100/60 px-2 py-0.5 rounded-md uppercase">
                      {v.labels?.gender || v.category || 'Vocal'}
                    </span>

                    {v.preview_url && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playPreview(v);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                          isPlaying 
                            ? 'bg-purple-600 text-white shadow-xs' 
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        <span>{isPlaying ? 'Stop' : 'Listen'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* STEP 2: Input Text / Lyrics */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-black flex items-center justify-center">2</span>
              <span>Type Words or Lyrics to Sing</span>
            </label>
            <div className="flex items-center gap-1 text-[11px] text-gray-500">
              <span>Selected Voice:</span>
              <strong className="text-purple-700 font-bold">{activeVoice?.name}</strong>
            </div>
          </div>

          <textarea
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            placeholder="Type lyrics or spoken words to generate..."
            rows={3}
            className="w-full p-3.5 bg-slate-50 border border-gray-200 rounded-2xl text-xs text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/30 focus:border-purple-600 transition-all leading-relaxed"
          />

          {/* Preset Prompts */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-bold text-gray-400 mr-1 flex items-center gap-1">
              <Wand2 className="w-3 h-3 text-purple-500" />
              Quick Prompts:
            </span>
            {PRESET_LYRICS_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSampleText(prompt.text)}
                className="px-2.5 py-1 bg-white hover:bg-purple-50 border border-gray-200 hover:border-purple-300 rounded-xl text-[11px] font-medium text-gray-700 hover:text-purple-700 transition-all cursor-pointer"
              >
                {prompt.label}
              </button>
            ))}
          </div>
        </div>

        {/* STEP 3: Select Vocal Emotion */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="elevenlabs-emotion-select" className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-black flex items-center justify-center">3</span>
              <span>Vocal Emotion & Mood</span>
            </label>
            <span className="text-[11px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-lg">
              Mood: {selectedEmotion}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              id="elevenlabs-emotion-select"
              value={selectedEmotion}
              onChange={(e) => setSelectedEmotion(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/30 focus:border-purple-600"
            >
              {PRESET_VOCAL_EMOTIONS.map((mood) => (
                <option key={mood} value={mood}>{mood}</option>
              ))}
            </select>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_VOCAL_EMOTIONS.map((mood) => (
                <button
                  key={mood}
                  type="button"
                  onClick={() => setSelectedEmotion(mood)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    selectedEmotion === mood
                      ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                      : 'bg-white hover:bg-purple-50 text-gray-700 border-gray-200 hover:border-purple-300'
                  }`}
                >
                  {mood}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* STEP 4: Generate Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleSynthesize}
            disabled={isSynthesizing || !sampleText.trim()}
            className="w-full py-3.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 disabled:from-gray-300 disabled:to-gray-400 text-white text-xs font-extrabold uppercase tracking-wider rounded-2xl transition-all shadow-md active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSynthesizing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Generating Free Voice Audio...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>✨ Generate Free Voice Audio ($0 Cost)</span>
              </>
            )}
          </button>
        </div>

        {/* Output Audio Result */}
        {generatedAudioUrl && (
          <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-2xl space-y-3 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-purple-900 font-bold text-xs">
                <Music className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Synthesized Audio Stem</span>
              </div>

              {onLoadVoiceModel && (
                <button
                  type="button"
                  onClick={() => onLoadVoiceModel(selectedVoiceId, activeVoice?.name || 'Voice Artist')}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs self-start sm:self-auto"
                >
                  Use in Song Creator
                </button>
              )}
            </div>

            <audio
              src={generatedAudioUrl}
              controls
              autoPlay
              className="w-full h-10 rounded-xl"
            />
          </div>
        )}
      </div>
    </div>
  );
};
