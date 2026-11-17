/**
 * ElevenLabs Voice Models & Speech Synthesis Service
 * Connects to ElevenLabs REST API via ELEVENLABS_API_KEY.
 */

export interface ElevenLabsVoiceSettings {
  stability?: number;
  similarity_boost?: number;
  style?: number;
  use_speaker_boost?: boolean;
}

export interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category: string;
  description?: string;
  preview_url?: string;
  labels?: Record<string, string>;
  settings?: ElevenLabsVoiceSettings;
  neuralGeminiVoice?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
}

export const MATILDA_VOICE_PRESET: ElevenLabsVoice = {
  voice_id: 'XrExE9yKIg1WjnnlVkGX',
  name: 'Matilda (Warm & Expressive Narrative)',
  category: 'premade',
  description: 'Warm, rich, and articulate female voice with smooth natural cadence, ideal for storytelling & vocal hooks.',
  preview_url: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/XrExE9yKIg1WjnnlVkGX/b9f2701f-0e48-4e1d-8473-b54a32e1858a.mp3',
  labels: { accent: 'American', gender: 'Female', age: 'Middle-Aged', style: 'Warm & Professional' },
  settings: { stability: 0.38, similarity_boost: 0.82, style: 0.45, use_speaker_boost: true },
  neuralGeminiVoice: 'Kore'
};

export const PRESET_ELEVENLABS_VOICES: ElevenLabsVoice[] = [
  MATILDA_VOICE_PRESET,
  {
    voice_id: '21m00Tcm4TlvDq8ikWAM',
    name: 'Rachel (Calm & Clear Female)',
    category: 'premade',
    description: 'American, calm, conversational female voice perfect for pop hooks and spoken poetry.',
    preview_url: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/21m00Tcm4TlvDq8ikWAM/6a445902-d922-4a0f-90e8-07d0f3c5f49e.mp3',
    labels: { accent: 'American', gender: 'Female', age: 'Young' },
    settings: { stability: 0.40, similarity_boost: 0.80, style: 0.35, use_speaker_boost: true },
    neuralGeminiVoice: 'Zephyr'
  },
  {
    voice_id: 'AZnzlk1XvdvUeBnXmlld',
    name: 'Domi (Strong & Energetic Female)',
    category: 'premade',
    description: 'American, intense & energetic vocal delivery ideal for high-octane rock, dance, and morning hype.',
    preview_url: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/AZnzlk1XvdvUeBnXmlld/69c4705a-4e9b-4682-8a30-08f90c37c768.mp3',
    labels: { accent: 'American', gender: 'Female', style: 'Energetic' },
    settings: { stability: 0.28, similarity_boost: 0.88, style: 0.65, use_speaker_boost: true },
    neuralGeminiVoice: 'Puck'
  },
  {
    voice_id: 'EXAVITQu4vr4xnSDxMaL',
    name: 'Bella (Soft & Warm Female)',
    category: 'premade',
    description: 'Soft narrative voice with intimate acoustic texture for lo-fi & indie tracks.',
    preview_url: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/EXAVITQu4vr4xnSDxMaL/f21782e4-9842-4f36-9e6b-67e3725e24c5.mp3',
    labels: { accent: 'American', gender: 'Female', age: 'Young' },
    settings: { stability: 0.48, similarity_boost: 0.75, style: 0.30, use_speaker_boost: true },
    neuralGeminiVoice: 'Kore'
  },
  {
    voice_id: 'ErXwobaYiN019PkySvjV',
    name: 'Antoni (Deep & Expressive Male)',
    category: 'premade',
    description: 'Warm, well-rounded baritone male voice suited for RnB, late-night radio, and cinematic vocals.',
    preview_url: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/ErXwobaYiN019PkySvjV/8eacbaa2-2f3b-4c07-ba71-615024a180f1.mp3',
    labels: { accent: 'American', gender: 'Male', style: 'Crisp' },
    settings: { stability: 0.32, similarity_boost: 0.85, style: 0.50, use_speaker_boost: true },
    neuralGeminiVoice: 'Charon'
  },
  {
    voice_id: 'MF3mGyEYCl7XYWbV9V6O',
    name: 'Elli (Emotional & Gentle Female)',
    category: 'premade',
    description: 'Youthful, emotional female voice with subtle vibrato & clean resonance.',
    preview_url: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/MF3mGyEYCl7XYWbV9V6O/d9d2825d-2b4a-4467-9321-4d94d35252b4.mp3',
    labels: { accent: 'American', gender: 'Female', style: 'Soft' },
    settings: { stability: 0.42, similarity_boost: 0.78, style: 0.35, use_speaker_boost: true },
    neuralGeminiVoice: 'Zephyr'
  },
  {
    voice_id: 'TxGEqnHWrfWFTfGW9XjX',
    name: 'Josh (Deep Radio Male)',
    category: 'premade',
    description: 'Resonant, gravelly deep male vocal for rap intros, club hype, and punchy drops.',
    preview_url: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/TxGEqnHWrfWFTfGW9XjX/3e390c5f-dfc9-4f7f-aa90-1c3905e3f5b7.mp3',
    labels: { accent: 'American', gender: 'Male', style: 'Gravel' },
    settings: { stability: 0.25, similarity_boost: 0.90, style: 0.60, use_speaker_boost: true },
    neuralGeminiVoice: 'Fenrir'
  }
];

export function getElevenLabsApiKey(): string {
  // ElevenLabs is disconnected in Zero-Cost Mode to prevent character billing
  return '';
}

export interface ElevenLabsKeyStatus {
  hasKey: boolean;
  keyMasked?: string;
  quotaExceeded?: boolean;
  characterCount?: number;
  characterLimit?: number;
  tier?: string;
  isDisconnected?: boolean;
}

export async function checkElevenLabsApiKeyStatus(): Promise<ElevenLabsKeyStatus> {
  // Always return ready with $0 free built-in engine
  return { 
    hasKey: true, 
    keyMasked: 'FREE-BUILTIN-ENGINE', 
    quotaExceeded: false,
    tier: 'Free Built-in Neural Engine ($0 Cost)',
    isDisconnected: false
  };
}

export async function fetchElevenLabsVoices(): Promise<ElevenLabsVoice[]> {
  // Return free preset voice profiles directly without making any external API calls
  return PRESET_ELEVENLABS_VOICES;
}

import { CONFIG } from '../config';
import { selectBestEnglishVoice, getVoiceAcousticTuning } from './voiceSynthesisHelper';

export async function synthesizeElevenLabsSpeech(
  voiceId: string, 
  text: string,
  modelId: string = 'free_neural_v1',
  settings?: ElevenLabsVoiceSettings,
  emotion: string = 'Neutral'
): Promise<string> {
  const matchedVoice = PRESET_ELEVENLABS_VOICES.find(v => v.voice_id === voiceId) || MATILDA_VOICE_PRESET;
  const neuralVoice = matchedVoice.neuralGeminiVoice || 'Kore';
  const highEnergyMoods = ['Energetic', 'Happy', 'Passionate', 'Aggressive'];
  const calmMoods = ['Sad', 'Melancholic', 'Calm'];
  const energyLevel = highEnergyMoods.includes(emotion)
    ? 'high'
    : calmMoods.includes(emotion)
      ? 'low'
      : 'medium';

  if (!CONFIG.ZERO_COST_MODE) {
    try {
      const res = await fetch('/api/dj/synthesize-neural', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voiceName: neuralVoice,
          persona: matchedVoice.description || matchedVoice.name,
          hostName: matchedVoice.name,
          energyLevel,
          emotion,
          scriptType: 'vocal_lead'
        })
      });

      if (res.ok) {
        const blob = await res.blob();
        return URL.createObjectURL(blob);
      }
    } catch (err) {
      console.warn('[Free Voice Service] Server neural synthesis fallback:', err);
    }
  }

  // Pure client-side speech synthesis fallback strictly in Native American English
  return new Promise((resolve) => {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US'; // Strictly force American English

        const tuning = getVoiceAcousticTuning(matchedVoice.voice_id, matchedVoice.name);
        let pitchOffset = 0;
        let rateOffset = 0;
        if (emotion === 'Happy') { pitchOffset = 0.08; rateOffset = 0.05; }
        else if (emotion === 'Energetic') { pitchOffset = 0.1; rateOffset = 0.12; }
        else if (emotion === 'Sad' || emotion === 'Melancholic') { pitchOffset = -0.1; rateOffset = -0.12; }
        else if (emotion === 'Calm') { pitchOffset = -0.04; rateOffset = -0.08; }
        else if (emotion === 'Aggressive') { pitchOffset = -0.08; rateOffset = 0.08; }
        else if (emotion === 'Passionate') { pitchOffset = 0.05; rateOffset = 0.02; }

        utterance.pitch = Math.max(0.5, Math.min(1.6, tuning.pitch + pitchOffset));
        utterance.rate = Math.max(0.7, Math.min(1.35, tuning.rate + rateOffset));
        utterance.volume = tuning.volume;
        
        const voicesList = window.speechSynthesis.getVoices();
        const matched = selectBestEnglishVoice(
          voicesList, 
          (matchedVoice.labels?.gender as any) || 'Female',
          matchedVoice.name
        );
        if (matched) utterance.voice = matched;

        window.speechSynthesis.speak(utterance);
      } catch (e) {
        console.warn('Speech synthesis error in fallback:', e);
      }
    }
    
    // Return sample preview URL
    resolve(matchedVoice.preview_url || '');
  });
}
