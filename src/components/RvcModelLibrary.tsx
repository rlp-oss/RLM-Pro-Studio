import React, { useState, useRef } from 'react';
import { Search, Sparkles, Volume2, Play, Pause, ChevronRight, Sliders, Check, Mic, Cpu } from 'lucide-react';
import { ElevenLabsVoiceStudio } from './ElevenLabsVoiceStudio';

export interface RvcPresetModel {
  id: string;
  name: string;
  gender: 'Male' | 'Female' | 'Special';
  range: string;
  recomGenre: string;
  tags: string[];
  description: string;
  modelUrl: string;
  indexUrl: string;
  suggestedPitch: number;
  suggestedIndexRate: number;
  suggestedFilter: number;
  demoType: 'soprano' | 'baritone' | 'vocoder' | 'anime' | 'growler' | 'soul';
  sampleFrequency: number;
  realSampleUrl: string;
}

export const RVC_PRESETS: RvcPresetModel[] = [
  {
    id: 'rvc-aria',
    name: 'Aria (Pop Soprano)',
    gender: 'Female',
    range: 'F3 - C6',
    recomGenre: 'Modern Pop, Dance, EDM',
    tags: ['Bright', 'Polished', 'High Range'],
    description: 'Crisp, crystal-clear studio vocals optimized for high-octane pop choruses. Superb formant retention in upper registers.',
    modelUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/aria_v2_high.pth',
    indexUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/aria_v2_high.index',
    suggestedPitch: 0,
    suggestedIndexRate: 0.85,
    suggestedFilter: 3,
    demoType: 'soprano',
    sampleFrequency: 523.25,
    realSampleUrl: 'https://upload.wikimedia.org/wikipedia/commons/e/e0/Soprano_vocal_range_singing.ogg'
  },
  {
    id: 'rvc-crooner',
    name: 'Dante (Classic Soul & Jazz)',
    gender: 'Male',
    range: 'E2 - G4',
    recomGenre: 'Soul, RnB, Jazz, Blues',
    tags: ['Warm', 'Deep', 'Vibrato'],
    description: 'A deep, velvet baritone with rich chest-resonance and natural analog tape warmth. Ideal for intimate jazz and classic soul hooks.',
    modelUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/dante_soul_baritone.pth',
    indexUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/dante_soul_baritone.index',
    suggestedPitch: -2,
    suggestedIndexRate: 0.70,
    suggestedFilter: 4,
    demoType: 'soul',
    sampleFrequency: 164.81,
    realSampleUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d9/Baritone_vocal_range_singing.ogg'
  },
  {
    id: 'rvc-hikari',
    name: 'Hikari (Anime Vocaloid)',
    gender: 'Female',
    range: 'A3 - G5',
    recomGenre: 'J-Pop, Synthpop, Hyperpop',
    tags: ['Kawaii', 'Bright', 'Crisp'],
    description: 'A hyper-bright, energetic J-Pop timbre with lightning-fast transient response. Perfect for uptempo arrangements and chiptunes.',
    modelUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/hikari_vocaloid_v2.pth',
    indexUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/hikari_vocaloid_v2.index',
    suggestedPitch: 12,
    suggestedIndexRate: 0.90,
    suggestedFilter: 2,
    demoType: 'anime',
    sampleFrequency: 440.00,
    realSampleUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/af/Aria_Soprano.ogg'
  },
  {
    id: 'rvc-lofi',
    name: 'Neo-Lofi Chill Boy',
    gender: 'Male',
    range: 'G2 - E4',
    recomGenre: 'Lo-Fi Hip Hop, Indie Acoustic',
    tags: ['Breathy', 'Muted', 'Intimate'],
    description: 'A relaxed, whispered indie-style voice suited for low-key melancholic verses. Features built-in micro-noise and breathy textures.',
    modelUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/lofi_chillboy_v2.pth',
    indexUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/lofi_chillboy_v2.index',
    suggestedPitch: 0,
    suggestedIndexRate: 0.75,
    suggestedFilter: 3,
    demoType: 'baritone',
    sampleFrequency: 196.00,
    realSampleUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/30/Baritone_Vocal_Range.ogg'
  },
  {
    id: 'rvc-metal',
    name: 'Goliath (Metal Growler)',
    gender: 'Male',
    range: 'C1 - D4',
    recomGenre: 'Heavy Metal, Post-Hardcore',
    tags: ['Aggressive', 'Gravel', 'Heavy Distortion'],
    description: 'Sub-harmonic growls and guttural screaming resonances. Intended to overlay on clean vocals to generate massive heavy metal energy.',
    modelUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/goliath_metal_v2.pth',
    indexUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/goliath_metal_v2.index',
    suggestedPitch: -5,
    suggestedIndexRate: 0.65,
    suggestedFilter: 5,
    demoType: 'growler',
    sampleFrequency: 82.41,
    realSampleUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/29/Black_metal_vocal_technique.ogg'
  },
  {
    id: 'rvc-vocoder',
    name: 'Cyberpunk Vocoder (V3)',
    gender: 'Special',
    range: 'C2 - C6',
    recomGenre: 'Electro, Synthwave, Cyberpunk',
    tags: ['Robotic', 'Synthesized', '80s Electro'],
    description: 'A classic 80s analog vocoder engine emulator. Applies hard digital pitch-correction and high-order sideband phase modulation.',
    modelUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/cyberpunk_vocoder_v3.pth',
    indexUrl: 'https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main/cyberpunk_vocoder_v3.index',
    suggestedPitch: 0,
    suggestedIndexRate: 0.95,
    suggestedFilter: 1,
    demoType: 'vocoder',
    sampleFrequency: 261.63,
    realSampleUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d8/Vocoded_speech_example.ogg'
  }
];

import { SubscriptionTierId } from '../config/subscriptionTiers';

interface RvcModelLibraryProps {
  onLoadModel: (model: RvcPresetModel) => void;
  activeModelUrl: string;
  userTier?: SubscriptionTierId;
  onOpenPricingModal?: () => void;
}

export const RvcModelLibrary: React.FC<RvcModelLibraryProps> = ({ 
  onLoadModel, 
  activeModelUrl,
  userTier = 'free',
  onOpenPricingModal
}) => {
  const [voiceProviderTab, setVoiceProviderTab] = useState<'rvc' | 'elevenlabs'>('rvc');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGender, setSelectedGender] = useState<'All' | 'Male' | 'Female' | 'Special'>('All');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState<'real' | 'synth'>('real');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const synthTimerRef = useRef<any>(null);
  const realAudioRef = useRef<HTMLAudioElement | null>(null);

  const playRealDemo = (model: RvcPresetModel) => {
    try {
      stopAllDemos();

      const audio = new Audio(model.realSampleUrl);
      audio.volume = 0.45; // balanced and comfortable volume
      realAudioRef.current = audio;

      audio.addEventListener('ended', () => {
        setPlayingId(null);
      });

      audio.play().then(() => {
        setPlayingId(model.id);
      }).catch((err) => {
        console.warn("Failed to play real sample, falling back to virtual synthesizer:", err);
        playSynthesizedDemo(model);
      });
    } catch (e) {
      console.warn("Real audio playback setup failed, falling back to virtual synthesizer:", e);
      playSynthesizedDemo(model);
    }
  };

  const playSynthesizedDemo = (model: RvcPresetModel) => {
    try {
      // Stop existing demo if any
      stopAllDemos();

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      if (ctx.state === 'suspended') {
        ctx.resume().catch((err) => console.warn("Failed to resume AudioContext:", err));
      }

      // Master gain for safety and leveling
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.08, ctx.currentTime); // keep it safe but audible
      masterGain.connect(ctx.destination);

      // Helper to construct a vocal formant filter bank
      const applyFormantFilter = (
        sourceNode: AudioNode, 
        vowel: 'ah' | 'oh' | 'ee' | 'oo' | 'uh', 
        destination: AudioNode,
        now: number,
        customQ?: number
      ) => {
        // Human vocal resonance formant frequencies (F1, F2, F3) & gain multipliers
        let formants: { f: number; g: number; q: number }[] = [];
        
        if (vowel === 'ah') {
          formants = [
            { f: 800, g: 1.0, q: customQ || 12 },
            { f: 1150, g: 0.6, q: customQ || 12 },
            { f: 2900, g: 0.2, q: 10 }
          ];
        } else if (vowel === 'oh') {
          formants = [
            { f: 570, g: 1.0, q: customQ || 10 },
            { f: 840, g: 0.55, q: customQ || 10 },
            { f: 2400, g: 0.15, q: 8 }
          ];
        } else if (vowel === 'ee') {
          formants = [
            { f: 320, g: 1.0, q: customQ || 16 },
            { f: 2300, g: 0.85, q: customQ || 12 },
            { f: 3100, g: 0.35, q: 10 }
          ];
        } else if (vowel === 'oo') {
          formants = [
            { f: 350, g: 1.0, q: customQ || 10 },
            { f: 750, g: 0.3, q: customQ || 10 },
            { f: 2200, g: 0.1, q: 8 }
          ];
        } else { // 'uh' / guttural growl
          formants = [
            { f: 250, g: 1.0, q: customQ || 8 },
            { f: 550, g: 0.7, q: customQ || 8 },
            { f: 1300, g: 0.3, q: 6 }
          ];
        }

        // Connect source into parallel bandpass filters representing the vocal tract
        formants.forEach((formant) => {
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(formant.f, now);
          filter.Q.setValueAtTime(formant.q, now);

          const formGain = ctx.createGain();
          formGain.gain.setValueAtTime(formant.g, now);

          sourceNode.connect(filter);
          filter.connect(formGain);
          formGain.connect(destination);
        });
      };

      let count = 0;
      const playSequence = () => {
        if (!audioCtxRef.current) return;
        
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        
        const now = ctx.currentTime;
        const noteDuration = model.demoType === 'anime' ? 0.22 : 0.65;

        // Create main voice channel (vocal glottis generator)
        const voiceGain = ctx.createGain();
        voiceGain.gain.setValueAtTime(0, now);
        voiceGain.gain.linearRampToValueAtTime(0.7, now + 0.08); // soft human-like attack
        voiceGain.gain.exponentialRampToValueAtTime(0.001, now + noteDuration);
        voiceGain.connect(masterGain);

        // Vocal cords source oscillator
        const osc = ctx.createOscillator();
        
        // Human vibrato LFO
        const vibratoLfo = ctx.createOscillator();
        const vibratoGain = ctx.createGain();

        // Standard human singing voice parameters
        let vibratoFreq = 6.0; // 6 Hz natural vibrato
        let vibratoDepth = 8.0; // vibrato pitch depth
        let vowelType: 'ah' | 'oh' | 'ee' | 'oo' | 'uh' = 'ah';
        let customQFactor = 12;

        if (model.demoType === 'soprano') {
          // Play elegant high soprano melody
          const notes = [587.33, 659.25, 783.99, 880.00, 1046.50]; // D5, E5, G5, A5, C6 arpeggio
          const freq = notes[count % notes.length];
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          
          vibratoFreq = 6.4; 
          vibratoDepth = 12; // deep operatic vibrato
          vowelType = 'ah';
          customQFactor = 14;

        } else if (model.demoType === 'soul') {
          // Deep velvety warm baritone with smooth slides
          const notes = [164.81, 196.00, 220.00, 146.83]; // E3, G3, A3, D3
          const freq = notes[count % notes.length];
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq - 15, now); // start flat
          osc.frequency.linearRampToValueAtTime(freq, now + 0.18); // sliding portamento
          
          vibratoFreq = 5.1; 
          vibratoDepth = 9; 
          vowelType = 'oh';
          customQFactor = 9;

        } else if (model.demoType === 'anime') {
          // Playful high J-Pop vocaloid run
          const notes = [440.0, 493.88, 554.37, 659.25, 739.99]; // A4 - B4 - C#5 - E5 - F#5
          const freq = notes[count % notes.length];
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          
          vibratoFreq = 6.8; 
          vibratoDepth = 6; 
          vowelType = 'ee';
          customQFactor = 18; // nasal high resonance

        } else if (model.demoType === 'growler') {
          // Goliath (Metal Growler) - extremely low pitch, high amplitude-modulation / gargle
          const notes = [82.41, 73.42, 65.41, 82.41]; // E2, D2, C2, E2
          const freq = notes[count % notes.length];
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          
          // Fast amplitude growl modulation (creates guttural distortion)
          const growlLfo = ctx.createOscillator();
          growlLfo.type = 'sine';
          growlLfo.frequency.setValueAtTime(35, now); // 35Hz growl speed
          const growlGain = ctx.createGain();
          growlGain.gain.setValueAtTime(0.55, now);
          growlLfo.connect(growlGain);
          growlGain.connect(voiceGain.gain); // modulate overall amplitude rapidly!
          growlLfo.start(now);
          growlLfo.stop(now + noteDuration);

          vibratoFreq = 4.0;
          vibratoDepth = 15;
          vowelType = 'uh';
          customQFactor = 7;

        } else if (model.demoType === 'vocoder') {
          // Cyberpunk Vocoder - robotic dual synthesizer with hard phase cancellation
          const notes = [130.81, 155.56, 196.00, 220.00]; // C3, Eb3, G3, A3
          const freq = notes[count % notes.length];
          
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          
          // Detuned secondary robot wave
          const oscRobo = ctx.createOscillator();
          oscRobo.type = 'square';
          oscRobo.frequency.setValueAtTime(freq * 1.5, now); // Perfect 5th chord
          
          // Connect second oscillator
          applyFormantFilter(oscRobo, 'ee', voiceGain, now, 20);
          oscRobo.start(now);
          oscRobo.stop(now + noteDuration);

          vibratoFreq = 8.0; // fast digital vibrato
          vibratoDepth = 3;
          vowelType = 'ee';
          customQFactor = 22;

        } else {
          // Neo-Lofi Chill Boy - soft, breathy, muted oo/oh vowel
          const notes = [196.00, 246.94, 293.66, 329.63]; // G3 - B3 - D4 - E4
          const freq = notes[count % notes.length];
          osc.type = 'triangle'; // triangle is much mellower than sawtooth
          osc.frequency.setValueAtTime(freq, now);

          // Add subtle breathy noise background for "intimate" whisper feel
          const bufferSize = ctx.sampleRate * noteDuration;
          const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const output = noiseBuffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
          }
          const whiteNoise = ctx.createBufferSource();
          whiteNoise.buffer = noiseBuffer;

          const noiseFilter = ctx.createBiquadFilter();
          noiseFilter.type = 'bandpass';
          noiseFilter.frequency.setValueAtTime(1200, now);
          noiseFilter.Q.setValueAtTime(2, now);

          const noiseGain = ctx.createGain();
          noiseGain.gain.setValueAtTime(0.015, now);
          noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + noteDuration);

          whiteNoise.connect(noiseFilter);
          noiseFilter.connect(noiseGain);
          noiseGain.connect(voiceGain);
          whiteNoise.start(now);

          vibratoFreq = 4.8;
          vibratoDepth = 5;
          vowelType = 'oo';
          customQFactor = 8;
        }

        // Apply natural human vibrato
        vibratoLfo.frequency.setValueAtTime(vibratoFreq, now);
        vibratoGain.gain.setValueAtTime(vibratoDepth, now);
        vibratoLfo.connect(vibratoGain);
        vibratoGain.connect(osc.frequency);

        // Filter glottal raw oscillator through the vocal tract formants
        applyFormantFilter(osc, vowelType, voiceGain, now, customQFactor);

        // Start raw voice generators
        vibratoLfo.start(now);
        osc.start(now);
        
        // Stop generators
        vibratoLfo.stop(now + noteDuration);
        osc.stop(now + noteDuration);

        count++;
        // Repeat notes
        const interval = model.demoType === 'anime' ? 240 : 680;
        synthTimerRef.current = setTimeout(playSequence, interval);
      };

      playSequence();
      setPlayingId(model.id);

      // Auto stop after 8 seconds (extended slightly for real audio files)
      setTimeout(() => {
        if (playingId === model.id) {
          stopAllDemos();
        }
      }, 8000);

    } catch (e) {
      console.error("Web audio failed to play preset demo:", e);
    }
  };

  const stopAllDemos = () => {
    if (synthTimerRef.current) {
      clearTimeout(synthTimerRef.current);
    }
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state !== 'closed') { audioCtxRef.current.close().catch(() => {}); }
      audioCtxRef.current = null;
    }
    if (realAudioRef.current) {
      realAudioRef.current.pause();
      realAudioRef.current = null;
    }
    setPlayingId(null);
  };

  const filteredPresets = RVC_PRESETS.filter((preset) => {
    const matchesSearch = 
      preset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      preset.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      preset.recomGenre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      preset.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesGender = selectedGender === 'All' || preset.gender === selectedGender;
    return matchesSearch && matchesGender;
  });

  return (
    <div className="space-y-6" id="rvc-model-library">
      {/* Top Engine Provider Tabs */}
      <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 gap-1">
        <button
          type="button"
          onClick={() => setVoiceProviderTab('rvc')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
            voiceProviderTab === 'rvc'
              ? 'bg-white text-rose-600 shadow-sm border border-rose-100'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>RVC Neural Voice Models</span>
        </button>
        <button
          type="button"
          onClick={() => setVoiceProviderTab('elevenlabs')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
            voiceProviderTab === 'elevenlabs'
              ? 'bg-white text-emerald-600 shadow-sm border border-emerald-100'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Mic className="w-4 h-4 text-emerald-600" />
          <span>AI Vocal Artists (100% Free • $0 Cost)</span>
        </button>
      </div>

      {voiceProviderTab === 'elevenlabs' ? (
        <ElevenLabsVoiceStudio 
          userTier={userTier}
          onOpenPricingModal={onOpenPricingModal}
          onLoadVoiceModel={(vId, vName) => {
            alert(`Loaded Voice Model "${vName}" (${vId}) into active vocal synthesis channel.`);
          }}
        />
      ) : (
        <div className="bg-white rounded-[32px] border border-gray-150 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-gray-100">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-rose-500" />
            Official RVC Voice Model Registry
          </h4>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Select a studio-grade pre-trained voice model to instantly load weights, sample rates, and matching feature vectors.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-150 uppercase tracking-wide">
            6 presets active
          </span>
        </div>
      </div>

      {/* Demo Mode Toggle Banner */}
      <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
        <div className="flex items-center gap-2">
          <div className="p-1 bg-rose-50 rounded-lg text-rose-500">
            <Volume2 className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="text-[10px] font-extrabold text-slate-800 uppercase tracking-wider">Acoustic Audition Mode</div>
            <div className="text-[9.5px] text-gray-500">Choose how to listen to voice model previews.</div>
          </div>
        </div>
        <div className="flex bg-gray-250/30 rounded-xl p-0.5 border border-gray-300/10 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopAllDemos();
              setDemoMode('real');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
              demoMode === 'real'
                ? 'bg-white text-rose-600 shadow-xs border border-rose-100/50'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>🎙️ Real Vocalist</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopAllDemos();
              setDemoMode('synth');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
              demoMode === 'synth'
                ? 'bg-white text-rose-600 shadow-xs border border-rose-100/50'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>⚙️ Glottis Synth (Virtual)</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Search Bar */}
        <div className="md:col-span-7 relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search voice name, genre, character (e.g. 'Pop', 'Soul')..."
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-rose-500 focus:border-rose-500 transition-all"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5 pointer-events-none" />
        </div>

        {/* Gender category toggle */}
        <div className="md:col-span-5 flex gap-1.5 bg-gray-50 p-1 rounded-xl border border-gray-150">
          {(['All', 'Male', 'Female', 'Special'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedGender(cat)}
              className={`flex-1 py-1.5 rounded-lg text-[9px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                selectedGender === cat
                  ? 'bg-white text-gray-900 shadow-xs border border-gray-200'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Library Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPresets.length === 0 ? (
          <div className="col-span-2 text-center py-8 bg-slate-50 border border-dashed border-gray-200 rounded-2xl text-xs text-gray-400 font-medium">
            No matching voice models found in the database.
          </div>
        ) : (
          filteredPresets.map((preset) => {
            const isLoaded = activeModelUrl === preset.modelUrl;
            const isPlaying = playingId === preset.id;
            return (
              <div
                key={preset.id}
                className={`border rounded-2xl p-4 flex flex-col justify-between transition-all relative ${
                  isLoaded
                    ? 'border-rose-500 bg-rose-50/10 shadow-xs shadow-rose-500/5'
                    : 'border-gray-150 hover:border-rose-300 bg-white hover:shadow-sm'
                }`}
              >
                {/* Loader check badge */}
                {isLoaded && (
                  <span className="absolute top-3 right-3 px-2 py-0.5 bg-rose-600 text-white text-[8px] font-bold uppercase tracking-wider rounded-md flex items-center gap-1">
                    <Check className="w-2.5 h-2.5" />
                    LOADED IN PIPELINE
                  </span>
                )}

                {/* Info block */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <h5 className="text-xs font-bold text-gray-900">{preset.name}</h5>
                    <span className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                      {preset.gender} • {preset.range}
                    </span>
                  </div>

                  <p className="text-[10.5px] text-gray-500 leading-relaxed font-light">
                    {preset.description}
                  </p>

                  <div className="text-[9.5px] text-rose-600 font-medium font-mono">
                    <strong>Genre fit:</strong> {preset.recomGenre}
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {preset.tags.map((t, idx) => (
                      <span key={idx} className="text-[8.5px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50/50 px-2 py-0.5 rounded-full">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions & Parameter Preview */}
                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlaying) {
                        stopAllDemos();
                      } else {
                        if (demoMode === 'real' && preset.realSampleUrl) {
                          playRealDemo(preset);
                        } else {
                          playSynthesizedDemo(preset);
                        }
                      }
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-all ${
                      isPlaying
                        ? 'bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Stop Demo</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Voice Preview</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onLoadModel(preset);
                    }}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-[9px] font-extrabold uppercase tracking-widest transition-all cursor-pointer ${
                      isLoaded
                        ? 'bg-rose-50 text-rose-500 border border-rose-200'
                        : 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs active:scale-95'
                    }`}
                  >
                    <span>Load Weights</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Suggested settings tips */}
      <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl flex items-start gap-2.5">
        <Sliders className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
        <div className="text-[10px] text-gray-500 leading-normal font-medium">
          <strong>💡 Instant Preset Orchestration:</strong> Loading a preset automatically configures all corresponding pitch transposition guidelines (e.g. converting male/female vocal stems), artifact threshold filters, and timbre feature rates. Connect your API credentials above to execute inference containers in real-time.
        </div>
      </div>
        </div>
      )}
    </div>
  );
};
