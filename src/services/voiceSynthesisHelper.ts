/**
 * Voice Synthesis & English Radio Host Engine
 * Enforces native unaccented American English across all models.
 * Strictly eliminates foreign/French accent bleed and provides distinct character voices.
 */

export interface EnglishVoiceTuning {
  pitch: number;
  rate: number;
  volume: number;
  stylePrompt: string;
}

/**
 * Filter and select a distinct, native English browser voice matching gender and character style.
 * Explicitly rejects non-English / French voices.
 */
export function selectBestEnglishVoice(
  voices: SpeechSynthesisVoice[],
  gender: 'Male' | 'Female' = 'Female',
  voiceName: string = ''
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  // 1. Strictly filter to English language voices only (en-US, en-GB, en-CA, en-AU, en)
  // and explicitly exclude any non-English language or French keywords
  const englishVoices = voices.filter(v => {
    const lang = (v.lang || '').toLowerCase().trim();
    const name = (v.name || '').toLowerCase();
    
    // Explicit blacklist for non-English / French voices
    if (
      lang.startsWith('fr') ||
      lang.startsWith('de') ||
      lang.startsWith('es') ||
      lang.startsWith('it') ||
      lang.startsWith('nl') ||
      lang.startsWith('pt') ||
      lang.startsWith('ru') ||
      lang.startsWith('ja') ||
      lang.startsWith('zh') ||
      name.includes('français') ||
      name.includes('francais') ||
      name.includes('french') ||
      name.includes('france')
    ) {
      return false;
    }

    // Must be English
    return lang.startsWith('en');
  });

  if (englishVoices.length === 0) {
    // If no voice is tagged 'en', fall back to any voice that doesn't say French
    const nonFrench = voices.filter(v => {
      const name = (v.name || '').toLowerCase();
      const lang = (v.lang || '').toLowerCase();
      return !name.includes('fr') && !name.includes('french') && !lang.startsWith('fr');
    });
    return nonFrench[0] || voices[0] || null;
  }

  const vNameLower = voiceName.toLowerCase();
  const isMale = gender === 'Male' || vNameLower.includes('antoni') || vNameLower.includes('josh');

  if (isMale) {
    // Priority order for male English voices
    const preferredMaleNames = [
      'guy', 'david', 'daniel', 'alex', 'fred', 'george', 'mark', 
      'oliver', 'rishi', 'james', 'thomas (english)', 'google us english male',
      'google uk english male', 'english male', 'male'
    ];

    for (const pref of preferredMaleNames) {
      const found = englishVoices.find(v => v.name.toLowerCase().includes(pref));
      if (found) return found;
    }

    // Secondary: look for US English voices that do not say 'female'
    const usMale = englishVoices.find(v => 
      v.lang.toLowerCase().includes('en-us') && 
      !v.name.toLowerCase().includes('female') &&
      !v.name.toLowerCase().includes('samantha') &&
      !v.name.toLowerCase().includes('victoria') &&
      !v.name.toLowerCase().includes('zira')
    );
    if (usMale) return usMale;

    return englishVoices[0];
  } else {
    // Priority order for female English voices
    const preferredFemaleNames = [
      'samantha', 'victoria', 'karen', 'zira', 'jenny', 'ava', 
      'allison', 'catherine', 'fiona', 'moira', 'tessa', 
      'google us english female', 'google us english', 'natural', 'female'
    ];

    for (const pref of preferredFemaleNames) {
      const found = englishVoices.find(v => v.name.toLowerCase().includes(pref));
      if (found) return found;
    }

    // Fall back to first US English voice
    const usVoice = englishVoices.find(v => v.lang.toLowerCase().includes('en-us'));
    if (usVoice) return usVoice;

    return englishVoices[0];
  }
}

/**
 * Returns distinct acoustic pitch, rate, and delivery styling matching the voice model & persona.
 * Gives each character an audibly unique signature.
 */
export function getVoiceAcousticTuning(voiceId: string, voiceName: string = ''): EnglishVoiceTuning {
  const name = voiceName.toLowerCase();

  // Josh: Deep, gravelly powerhouse radio announcer male (Fenrir)
  if (voiceId === 'TxGEqnHWrfWFTfGW9XjX' || name.includes('josh')) {
    return {
      pitch: 0.76, // deep booming baritone
      rate: 1.04,
      volume: 1.0,
      stylePrompt: 'Deep, resonant, gravelly American radio host voice with booming punch and confident stadium swagger.'
    };
  }

  // Antoni: Velvet, warm, intimate late-night baritone male (Charon)
  if (voiceId === 'ErXwobaYiN019PkySvjV' || name.includes('antoni')) {
    return {
      pitch: 0.84, // smooth rich baritone
      rate: 0.94,
      volume: 0.95,
      stylePrompt: 'Smooth, relaxed, intimate late-night radio baritone with warm velvet resonance and conversational ease.'
    };
  }

  // Domi: High-energy, intense, punchy morning hype female (Puck)
  if (voiceId === 'AZnzlk1XvdvUeBnXmlld' || name.includes('domi')) {
    return {
      pitch: 1.14,
      rate: 1.12,
      volume: 1.0,
      stylePrompt: 'High-octane, punchy morning drive-time radio host with fast-talking excitement and vibrant hype.'
    };
  }

  // Rachel: Calm, clear, conversational American female (Zephyr)
  if (voiceId === '21m00Tcm4TlvDq8ikWAM' || name.includes('rachel')) {
    return {
      pitch: 1.06,
      rate: 1.0,
      volume: 0.95,
      stylePrompt: 'Crisp, calm, conversational American female radio host with bright clarity and effortless modern delivery.'
    };
  }

  // Bella: Soft, warm, acoustic narrative female (Kore)
  if (voiceId === 'EXAVITQu4vr4xnSDxMaL' || name.includes('bella')) {
    return {
      pitch: 1.02,
      rate: 0.92,
      volume: 0.92,
      stylePrompt: 'Gentle, intimate acoustic female voice with soft, soothing, close-mic storytelling warmth.'
    };
  }

  // Elli: Youthful, emotional, melodic female (Zephyr)
  if (voiceId === 'MF3mGyEYCl7XYWbV9V6O' || name.includes('elli')) {
    return {
      pitch: 1.20,
      rate: 1.04,
      volume: 0.95,
      stylePrompt: 'Youthful, melodic, and emotional female voice with clean bright cadence and enthusiastic warmth.'
    };
  }

  // Matilda (Default): Warm, articulate, narrative female storyteller (Kore)
  return {
    pitch: 0.98,
    rate: 0.96,
    volume: 1.0,
    stylePrompt: 'Warm, articulate, and rich American narrative female voice with sophisticated cadence and studio polish.'
  };
}
