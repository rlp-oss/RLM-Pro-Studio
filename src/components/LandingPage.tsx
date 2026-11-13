import React, { useState, useRef } from 'react';
import { selectBestEnglishVoice } from '../services/voiceSynthesisHelper';
import { 
  Sparkles, 
  Music, 
  Mic, 
  Sliders, 
  Database, 
  Volume2, 
  Play, 
  Pause, 
  ChevronRight, 
  ShieldCheck,
  Zap,
  Radio,
  Globe,
  Film,
  Disc,
  Download,
  Share2,
  Flame,
  LifeBuoy,
  FileText,
  Cloud,
  Layers,
  Users,
  Award
} from 'lucide-react';
import { MATILDA_VOICE_PRESET } from '../services/elevenlabsService';

interface LandingPageProps {
  onSignIn: () => void;
  onGuestMode: () => void;
  isLoading: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onSignIn, onGuestMode, isLoading }) => {
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);
  const [isPlayingRadioDemo, setIsPlayingRadioDemo] = useState(false);
  const [activeFeatureTab, setActiveFeatureTab] = useState<'radio' | 'publishing' | 'video' | 'vocals' | 'vault'>('radio');
  
  const demoAudioRef = useRef<HTMLAudioElement | null>(null);
  const radioAudioRef = useRef<HTMLAudioElement | null>(null);
  const stopFallbackRef = useRef<(() => void) | null>(null);
  const stopRadioFallbackRef = useRef<(() => void) | null>(null);

  // 1. Matilda Vocal Demo
  const startMatildaDemo = () => {
    stopMatildaDemo();
    stopRadioDemo();

    const sampleText = "Welcome to RLM Studio. I am Matilda, your free AI voice model, ready to generate studio-quality vocal stems and commercial masters.";

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(sampleText);
        utterance.lang = 'en-US';
        utterance.pitch = 1.0;
        utterance.rate = 0.96;

        const voices = window.speechSynthesis.getVoices();
        const femaleVoice = selectBestEnglishVoice(voices, 'Female', 'Matilda');
        if (femaleVoice) utterance.voice = femaleVoice;

        utterance.onstart = () => setIsPlayingDemo(true);
        utterance.onend = () => setIsPlayingDemo(false);
        utterance.onerror = () => {
          setIsPlayingDemo(false);
          tryAudioUrlFallback();
        };

        window.speechSynthesis.speak(utterance);
        setIsPlayingDemo(true);
        return;
      } catch (err) {
        console.warn('SpeechSynthesis failed, trying audio URL:', err);
      }
    }

    tryAudioUrlFallback();

    function tryAudioUrlFallback() {
      try {
        const audioUrl = MATILDA_VOICE_PRESET.preview_url;
        if (!audioUrl) {
          playWebAudioVocalMelody();
          return;
        }

        const audio = new Audio(audioUrl);
        audio.crossOrigin = 'anonymous';
        demoAudioRef.current = audio;

        audio.onplay = () => setIsPlayingDemo(true);
        audio.onpause = () => setIsPlayingDemo(false);
        audio.onended = () => {
          setIsPlayingDemo(false);
          demoAudioRef.current = null;
        };
        audio.onerror = () => {
          demoAudioRef.current = null;
          playWebAudioVocalMelody();
        };

        audio.play().catch(() => {
          playWebAudioVocalMelody();
        });
      } catch {
        playWebAudioVocalMelody();
      }
    }

    function playWebAudioVocalMelody() {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }

        setIsPlayingDemo(true);
        const now = ctx.currentTime;
        const notes = [329.63, 415.30, 493.88, 659.25]; // Warm vocal frequencies (E4, G#4, B4, E5)
        
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.35);

          gain.gain.setValueAtTime(0.001, now + i * 0.35);
          gain.gain.linearRampToValueAtTime(0.12, now + i * 0.35 + 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.35 + 0.55);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.35);
          osc.stop(now + i * 0.35 + 0.6);
        });

        stopFallbackRef.current = () => {
          if (ctx.state !== 'closed') { try { ctx.close(); } catch {} }
          setIsPlayingDemo(false);
        };

        setTimeout(() => {
          if (ctx.state !== 'closed') { try { ctx.close(); } catch {} }
          setIsPlayingDemo(false);
        }, 2200);
      } catch {
        setIsPlayingDemo(false);
      }
    }
  };

  const stopMatildaDemo = () => {
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    if (demoAudioRef.current) {
      demoAudioRef.current.pause();
      demoAudioRef.current = null;
    }
    if (stopFallbackRef.current) {
      stopFallbackRef.current();
      stopFallbackRef.current = null;
    }
    setIsPlayingDemo(false);
  };

  // 2. Radio Broadcast Station Demo Synthesizer
  const startRadioDemo = () => {
    stopRadioDemo();
    stopMatildaDemo();

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      setIsPlayingRadioDemo(true);
      const now = ctx.currentTime;
      
      // Synthesize rhythmic radio beat & warm chord progression (128 BPM)
      const bpm = 124;
      const beatLen = 60 / bpm;
      const chords = [
        [261.63, 329.63, 392.00], // C
        [220.00, 261.63, 329.63], // Am
        [174.61, 220.00, 261.63], // F
        [196.00, 246.94, 293.66], // G
      ];

      chords.forEach((chordNotes, bar) => {
        const barStart = now + bar * (beatLen * 4);
        chordNotes.forEach(freq => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, barStart);

          // Warm lowpass filter
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(800, barStart);

          gain.gain.setValueAtTime(0.001, barStart);
          gain.gain.linearRampToValueAtTime(0.04, barStart + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, barStart + beatLen * 3.8);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(barStart);
          osc.stop(barStart + beatLen * 4);
        });

        // Add 4-on-the-floor kick impulses
        for (let k = 0; k < 4; k++) {
          const kickTime = barStart + k * beatLen;
          const kickOsc = ctx.createOscillator();
          const kickGain = ctx.createGain();
          kickOsc.frequency.setValueAtTime(120, kickTime);
          kickOsc.frequency.exponentialRampToValueAtTime(35, kickTime + 0.12);

          kickGain.gain.setValueAtTime(0.2, kickTime);
          kickGain.gain.exponentialRampToValueAtTime(0.001, kickTime + 0.15);

          kickOsc.connect(kickGain);
          kickGain.connect(ctx.destination);
          kickOsc.start(kickTime);
          kickOsc.stop(kickTime + 0.16);
        }
      });

      stopRadioFallbackRef.current = () => {
        if (ctx.state !== 'closed') { try { ctx.close(); } catch {} }
        setIsPlayingRadioDemo(false);
      };

      setTimeout(() => {
        if (ctx.state !== 'closed') { try { ctx.close(); } catch {} }
        setIsPlayingRadioDemo(false);
      }, 7700);
    } catch {
      setIsPlayingRadioDemo(false);
    }
  };

  const stopRadioDemo = () => {
    if (radioAudioRef.current) {
      radioAudioRef.current.pause();
      radioAudioRef.current = null;
    }
    if (stopRadioFallbackRef.current) {
      stopRadioFallbackRef.current();
      stopRadioFallbackRef.current = null;
    }
    setIsPlayingRadioDemo(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col relative overflow-hidden" id="landing-page-root">
      
      {/* Visual background ambient decorations */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-400/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-[600px] h-[600px] bg-indigo-400/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Header Navigation */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200/50 h-16 flex items-center px-4 sm:px-8 justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gradient-to-tr from-purple-600 via-indigo-600 to-rose-600 rounded-xl flex items-center justify-center text-white font-extrabold text-xs shadow-md shadow-purple-500/10">
            RLM
          </div>
          <div>
            <span className="font-extrabold text-lg sm:text-xl tracking-tight text-gray-900">
              RLM Pro<span className="text-purple-600">Studio</span>
            </span>
            <span className="hidden sm:inline-block ml-2 px-2 py-0.5 bg-purple-50 border border-purple-200/60 rounded-full text-[9px] font-black text-purple-700 uppercase tracking-wider">
              v3.5 Commercial Release
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button 
            type="button"
            onClick={onGuestMode}
            className="text-xs font-bold text-gray-600 hover:text-gray-900 px-3 py-1.5 transition-colors cursor-pointer"
          >
            Guest Preview
          </button>
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Main Content container */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 md:py-16 flex flex-col lg:grid lg:grid-cols-12 gap-10 items-center relative z-10">
        
        {/* Left Column: Hero & Interactive Feature Suite Showcase */}
        <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
          
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 rounded-full border border-blue-200/50">
            <Sparkles className="w-4 h-4 text-blue-600 animate-pulse" />
            <span className="text-xs font-bold text-blue-700 uppercase tracking-wider">Complete AI Music Production & Commercial Publishing Suite</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-gray-900 leading-[1.1] max-w-2xl">
              From Song Idea to <br />
              <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent">
                Worldwide Commercial Release
              </span>
            </h1>
            <p className="text-sm sm:text-base md:text-lg text-gray-600 max-w-xl mx-auto lg:mx-0 leading-relaxed font-light">
              AI Radio Station broadcasting, 44.1kHz studio WAV master generation, DDEX ERN 4.3 metadata compilation, music video rendering, and royalty split sheets in one professional workspace.
            </p>
          </div>

              {/* Interactive Feature Suite Switcher */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200/80 shadow-sm space-y-4 text-left">
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-3 overflow-x-auto text-xs font-bold scrollbar-none">
              <button
                type="button"
                onClick={() => setActiveFeatureTab('radio')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap ${
                  activeFeatureTab === 'radio'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Radio Station Studio</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveFeatureTab('publishing')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap ${
                  activeFeatureTab === 'publishing'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Commercial Distribution</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveFeatureTab('video')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap ${
                  activeFeatureTab === 'video'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Music Video & Karaoke</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveFeatureTab('vocals')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap ${
                  activeFeatureTab === 'vocals'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Neural Vocals & Stems</span>
              </button>
            </div>

            {/* TAB 1: Radio Station Studio */}
            {activeFeatureTab === 'radio' && (
              <div className="space-y-3.5 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
                      <span>Dual-Deck 24/7 AI Radio Station Studio</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold uppercase">Live Crossover</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Dual-deck audio crossfading with AI Co-Host DJ commentary, automatic BPM energy transition scoring, zero-delay pre-buffered segues, and AzuraCast web broadcasting.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={isPlayingRadioDemo ? stopRadioDemo : startRadioDemo}
                    className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer active:scale-95 shrink-0"
                  >
                    {isPlayingRadioDemo ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                    <span>{isPlayingRadioDemo ? 'Stop Stream' : 'Audition Station'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="p-2 bg-blue-50/60 rounded-xl border border-blue-100 text-center">
                    <Sliders className="w-4 h-4 text-blue-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-blue-900 block">Dual Deck A/B</span>
                    <span className="text-[9px] text-blue-700">3s Seamless Crossfade</span>
                  </div>
                  <div className="p-2 bg-blue-50/60 rounded-xl border border-blue-100 text-center">
                    <Volume2 className="w-4 h-4 text-blue-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-blue-900 block">AI Co-Host DJs</span>
                    <span className="text-[9px] text-blue-700">Dynamic Voice Intros</span>
                  </div>
                  <div className="p-2 bg-blue-50/60 rounded-xl border border-blue-100 text-center">
                    <Zap className="w-4 h-4 text-blue-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-blue-900 block">Harmonic Flow</span>
                    <span className="text-[9px] text-blue-700">BPM & Key Transition</span>
                  </div>
                  <div className="p-2 bg-blue-50/60 rounded-xl border border-blue-100 text-center">
                    <Globe className="w-4 h-4 text-blue-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-blue-900 block">AzuraCast Ready</span>
                    <span className="text-[9px] text-blue-700">Public Live Streams</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Commercial Distribution & Publishing */}
            {activeFeatureTab === 'publishing' && (
              <div className="space-y-3.5 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
                      <span>Commercial Distribution & Label Ingestion</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold uppercase">DDEX ERN 4.3</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Export full 44.1kHz / 24-bit studio WAV/FLAC packages, compile DDEX ERN 4.3 XML, issue ISRC/UPC codes, generate royalty split sheets, and dispatch to DSPs.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="p-2 bg-emerald-50/60 rounded-xl border border-emerald-100 text-center">
                    <Award className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-emerald-900 block">C2PA Provenance</span>
                    <span className="text-[9px] text-emerald-700">Copyright Safe</span>
                  </div>
                  <div className="p-2 bg-emerald-50/60 rounded-xl border border-emerald-100 text-center">
                    <FileText className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-emerald-900 block">DDEX ERN 4.3</span>
                    <span className="text-[9px] text-emerald-700">DSP Standard Ingestion</span>
                  </div>
                  <div className="p-2 bg-emerald-50/60 rounded-xl border border-emerald-100 text-center">
                    <Users className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-emerald-900 block">Split Sheets</span>
                    <span className="text-[9px] text-emerald-700">BMI / ASCAP Ready</span>
                  </div>
                  <div className="p-2 bg-emerald-50/60 rounded-xl border border-emerald-100 text-center">
                    <Cloud className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-emerald-900 block">Lossless Exporter</span>
                    <span className="text-[9px] text-emerald-700">44.1kHz WAV Masters</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Music Video & Karaoke Studio */}
            {activeFeatureTab === 'video' && (
              <div className="space-y-3.5 animate-in fade-in">
                <div>
                  <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
                    <span>Music Video Studio & Synced Karaoke</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-bold uppercase">4K Visual Engine</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Generate multi-scene HD/4K music videos with audio-reactive visualizers, 3000x3000px cover art, and timestamped bouncing-ball lyric karaoke video rendering.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="p-2 bg-rose-50/60 rounded-xl border border-rose-100 text-center">
                    <Film className="w-4 h-4 text-rose-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-rose-900 block">Multi-Scene Video</span>
                    <span className="text-[9px] text-rose-700">Cinematic Prompting</span>
                  </div>
                  <div className="p-2 bg-rose-50/60 rounded-xl border border-rose-100 text-center">
                    <Music className="w-4 h-4 text-rose-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-rose-900 block">Karaoke Lyrics</span>
                    <span className="text-[9px] text-rose-700">Bouncing Ball Sync</span>
                  </div>
                  <div className="p-2 bg-rose-50/60 rounded-xl border border-rose-100 text-center">
                    <Sparkles className="w-4 h-4 text-rose-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-rose-900 block">Cover Art Studio</span>
                    <span className="text-[9px] text-rose-700">3000x3000px High-Res</span>
                  </div>
                  <div className="p-2 bg-rose-50/60 rounded-xl border border-rose-100 text-center">
                    <Layers className="w-4 h-4 text-rose-600 mx-auto mb-1" />
                    <span className="text-[10px] font-bold text-rose-900 block">Sheet & Tablature</span>
                    <span className="text-[9px] text-rose-700">Interactive Notation</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Neural Vocals */}
            {activeFeatureTab === 'vocals' && (
              <div className="space-y-3.5 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
                      <span>Matilda Neural Voice & Stem Separation</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 font-bold uppercase">Free Voice Engine</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Synthesize expressive vocal stems with Matilda, isolate 4-stems (vocals, drums, bass, instruments), and train custom RVC models.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={isPlayingDemo ? stopMatildaDemo : startMatildaDemo}
                    className="flex items-center gap-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer active:scale-95 shrink-0"
                  >
                    {isPlayingDemo ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                    <span>{isPlayingDemo ? 'Stop Voice' : 'Audition Voice'}</span>
                  </button>
                </div>

                <div className="h-9 flex items-end justify-between px-3 bg-purple-50 rounded-xl overflow-hidden relative border border-purple-100/60">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-purple-800/80">
                      {isPlayingDemo ? '🎙️ Playing Matilda Vocal Stream...' : 'Click audition voice to listen'}
                    </span>
                  </div>
                  {[40, 60, 25, 75, 45, 90, 30, 85, 55, 70, 20, 95, 65, 50, 80, 35, 70, 45, 90, 60].map((height, i) => (
                    <div
                      key={i}
                      className={`w-1 rounded-t-full transition-all duration-300 ${
                        isPlayingDemo ? 'bg-gradient-to-t from-purple-600 to-indigo-500' : 'bg-purple-200/60'
                      }`}
                      style={{
                        height: isPlayingDemo ? `${Math.max(20, Math.floor(Math.random() * 85))}%` : '25%'
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick core badges summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 max-w-lg mx-auto lg:mx-0">
            {[
              { label: 'Lossless Masters', desc: '44.1kHz Studio WAV & FLAC', icon: Disc, color: 'text-blue-600 bg-blue-50' },
              { label: 'Lifesaver Vault', desc: 'Sliding Recovery Window', icon: LifeBuoy, color: 'text-amber-600 bg-amber-50' },
              { label: 'Split Sheets', desc: 'Automated Royalties & DDEX', icon: FileText, color: 'text-emerald-600 bg-emerald-50' },
            ].map((feat, i) => (
              <div key={i} className="bg-white rounded-2xl p-3.5 border border-gray-200/70 flex flex-col items-start text-left space-y-1.5 shadow-xs">
                <div className={`p-1.5 rounded-xl ${feat.color}`}>
                  <feat.icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-gray-900 leading-tight">{feat.label}</div>
                  <div className="text-[10px] text-gray-500 font-medium leading-tight">{feat.desc}</div>
                </div>
              </div>
            ))}
          </div>

        </div>

        {/* Right Column: Register/Sign In Box */}
        <div className="lg:col-span-5 w-full max-w-md mx-auto relative">
          
          <div className="bg-white rounded-[32px] p-6 sm:p-8 md:p-10 shadow-xl border border-gray-100 space-y-6 relative z-10">
            
            <div className="space-y-1.5 text-center">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Access RLM Pro Studio</h2>
              <p className="text-xs text-gray-500 font-normal leading-relaxed">
                Connect your account to save projects, access the continuous radio stream, and publish commercial masters.
              </p>
            </div>

            {/* Auth CTA Box */}
            <div className="space-y-3.5">
              <button
                type="button"
                disabled={isLoading}
                onClick={onSignIn}
                className="w-full flex items-center justify-center gap-3 py-3.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white text-xs font-black uppercase tracking-wider rounded-2xl shadow-lg shadow-blue-600/10 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-wait cursor-pointer"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    <span>Sign In / Sign Up with Google</span>
                  </>
                )}
              </button>

              <div className="flex items-center my-3">
                <div className="flex-1 border-t border-gray-200" />
                <span className="px-3 text-[10px] font-bold text-gray-400 uppercase tracking-widest">or</span>
                <div className="flex-1 border-t border-gray-200" />
              </div>

              <button
                type="button"
                onClick={onGuestMode}
                className="w-full flex items-center justify-center gap-1.5 py-3 border border-gray-200 hover:border-blue-400 bg-white hover:bg-slate-50 text-gray-700 text-xs font-bold uppercase tracking-wider rounded-2xl transition-all shadow-xs active:scale-95 cursor-pointer"
              >
                <span>Continue as Guest</span>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </button>
            </div>

            {/* Value Propositions */}
            <div className="space-y-2.5 pt-1 text-left border-t border-gray-100">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                <p className="text-[11px] text-gray-600 leading-normal font-medium">
                  <strong>Zero Data Loss Protection:</strong> Automatic cloud persistence to Firebase Firestore & local IndexedDB storage.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Zap className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <p className="text-[11px] text-gray-600 leading-normal font-medium">
                  <strong>3 Free Monthly Runs:</strong> Enjoy free generative studio cycles renewed every single month.
                </p>
              </div>
            </div>

            {/* Security Notice */}
            <div className="text-center text-[10px] text-gray-400 leading-normal font-medium">
              🔒 Powered by secure Google Cloud identity & Rhythm Logic Publishing.
            </div>

          </div>

          {/* Graphic shadow accent */}
          <div className="absolute inset-4 bg-gradient-to-r from-blue-600/10 to-indigo-600/10 rounded-[36px] blur-xl -z-10 pointer-events-none" />
        </div>

      </main>

      {/* Footer bar & Integration Credits */}
      <footer className="py-6 border-t border-gray-200/60 bg-white/60 text-center space-y-2.5 px-4">
        <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md border border-blue-100">Google Gemini & Lyria AI</span>
          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md border border-emerald-100">Free Neural Voice Engine</span>
          <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded-md border border-purple-100">DDEX ERN 4.3 Exporter</span>
          <span className="px-2 py-0.5 bg-rose-50 text-rose-700 rounded-md border border-rose-100">C2PA Provenance Certified</span>
          <span className="px-2 py-0.5 bg-amber-50 text-amber-700 rounded-md border border-amber-100">Continuous AI Radio</span>
        </div>
        <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest">
          © 2026 RLM Pro Studio • Built with Google Gemini, RVC & Rhythm Logic Publishing
        </p>
      </footer>
    </div>
  );
};

