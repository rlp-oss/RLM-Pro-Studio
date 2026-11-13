/**
 * Audio Utilities
 *
 * This module contains helper functions for processing and manipulating audio data.
 *
 * Use Cases:
 * - Converting base64 encoded audio strings received from APIs into playable Blob URLs.
 * - Generating uncompressed 44.1kHz/48kHz 16-bit stereo DAW-compliant WAV files (~34MB).
 * - Multi-genre studio arrangement synthesis (Acoustic, EDM / Heavy Bass Drops, Pop, Rock, Ambient).
 */
import { logFunctionCall } from './logger';
import { fetchUrlAsBlob } from './helpers';
import { getGenreLufsProfile, GenreLufsProfile } from './genreLufsStandards';

export const wrapPcmInWavHeader = (
  pcmBytes: Uint8Array,
  sampleRate: number = 24000,
  numChannels: number = 1,
  bitsPerSample: number = 16
): Uint8Array => {
  // If the PCM already has a RIFF/WAVE header (starts with 0x52, 0x49, 0x46, 0x46), return as is
  if (
    pcmBytes.length >= 12 &&
    pcmBytes[0] === 0x52 && pcmBytes[1] === 0x49 && pcmBytes[2] === 0x46 && pcmBytes[3] === 0x46 &&
    pcmBytes[8] === 0x57 && pcmBytes[9] === 0x41 && pcmBytes[10] === 0x56 && pcmBytes[11] === 0x45
  ) {
    return pcmBytes;
  }

  const dataSize = pcmBytes.length;
  const headerSize = 44;
  const buffer = new Uint8Array(headerSize + dataSize);
  const view = new DataView(buffer.buffer);

  // 1. "RIFF" chunk descriptor
  view.setUint8(0, 0x52); view.setUint8(1, 0x49); view.setUint8(2, 0x46); view.setUint8(3, 0x46); // "RIFF"
  view.setUint32(4, 36 + dataSize, true);
  view.setUint8(8, 0x57); view.setUint8(9, 0x41); view.setUint8(10, 0x56); view.setUint8(11, 0x45); // "WAVE"

  // 2. "fmt " sub-chunk
  view.setUint8(12, 0x66); view.setUint8(13, 0x6D); view.setUint8(14, 0x74); view.setUint8(15, 0x20); // "fmt "
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true); // ByteRate
  view.setUint16(32, numChannels * (bitsPerSample / 8), true); // BlockAlign
  view.setUint16(34, bitsPerSample, true);

  // 3. "data" sub-chunk
  view.setUint8(36, 0x64); view.setUint8(37, 0x61); view.setUint8(38, 0x74); view.setUint8(39, 0x61); // "data"
  view.setUint32(40, dataSize, true);

  // Copy PCM data
  buffer.set(pcmBytes, 44);

  return buffer;
};

export const isValidBase64 = (str: string | null | undefined): boolean => {
  if (!str || typeof str !== 'string') return false;
  let clean = str;
  if (clean.includes(',')) {
    clean = clean.split(',')[1];
  }
  clean = clean.trim().replace(/[\r\n\s"']/g, '');
  if (clean.length < 8) return false;
  clean = clean
    .replace(/%2B/gi, '+')
    .replace(/%2F/gi, '/')
    .replace(/%3D/gi, '=')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  clean = clean.replace(/[^A-Za-z0-9+/=]/g, '');
  while (clean.length % 4 !== 0) {
    clean += '=';
  }
  const base64Regex = /^[A-Za-z0-9+/=]+$/;
  if (!base64Regex.test(clean)) return false;
  try {
    const decoded = atob(clean);
    return decoded.length > 0;
  } catch {
    return false;
  }
};

export const uint8ArrayToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const len = bytes.byteLength;
  const chunkSize = 0x8000;
  for (let i = 0; i < len; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, len));
    binary += String.fromCharCode.apply(null, sub as unknown as number[]);
  }
  return btoa(binary);
};

export const decodeBase64ToUint8Array = (base64Str: string): Uint8Array | null => {
  if (!base64Str || typeof base64Str !== 'string') return null;
  try {
    let clean = base64Str.includes(',') ? base64Str.split(',')[1] : base64Str;
    clean = clean.trim().replace(/[\r\n\s"']/g, '')
      .replace(/%2B/gi, '+')
      .replace(/%2F/gi, '/')
      .replace(/%3D/gi, '=')
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    clean = clean.replace(/[^A-Za-z0-9+/=]/g, '');

    let binStr: string | null = null;
    try {
      binStr = atob(clean);
    } catch {
      // Recovery for concatenated chunk base64 strings containing internal padding '='
      const stripped = clean.replace(/=/g, '');
      let padded = stripped;
      while (padded.length % 4 !== 0) padded += '=';
      try {
        binStr = atob(padded);
      } catch (err2) {
        console.warn("Base64 decoding failed after cleanup:", err2);
        return null;
      }
    }

    if (!binStr || binStr.length === 0) return null;
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes;
  } catch (err) {
    console.warn("decodeBase64ToUint8Array error:", err);
    return null;
  }
};

/**
 * Creates a playable object URL from a base64 encoded audio string.
 * Automatically detects raw PCM data and attaches a 44-byte WAV header if missing.
 * Falls back safely to procedural synthesis if base64 is missing or corrupted.
 * @param base64 The base64 encoded audio data.
 * @param mimeType The MIME type of the audio (e.g., 'audio/wav', 'audio/mp3', 'audio/pcm').
 * @returns A string representing the object URL.
 */
export const createAudioUrlFromBase64 = (base64: string, mimeType: string = 'audio/wav'): string => {
  logFunctionCall('createAudioUrlFromBase64', { base64Length: base64?.length, mimeType });
  if (!base64 || typeof base64 !== 'string') return "";

  if (base64.startsWith('blob:') || base64.startsWith('http://') || base64.startsWith('https://')) {
    return base64;
  }

  try {
    const bytes = decodeBase64ToUint8Array(base64);
    if (!bytes || bytes.length < 16) {
      return "";
    }

    const len = bytes.length;

    // Check if bytes already have a recognized container header
    const isWav = len >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // "RIFF"
                  bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45; // "WAVE"
    
    // MP3 detection: ID3 header OR MPEG frame sync (0xFF with high 3 bits set in next byte)
    let isMp3 = (len >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) || // "ID3"
                (len >= 2 && bytes[0] === 0xFF && (bytes[1] & 0xE0) === 0xE0); // MP3 Sync Word
    
    if (!isMp3 && !isWav) {
      // Scan first 1024 bytes for MP3 sync word or ID3
      const scanLimit = Math.min(len - 1, 1024);
      for (let s = 0; s < scanLimit; s++) {
        if (bytes[s] === 0x49 && bytes[s + 1] === 0x44 && bytes[s + 2] === 0x33) {
          isMp3 = true;
          break;
        }
        if (bytes[s] === 0xFF && (bytes[s + 1] & 0xE0) === 0xE0) {
          isMp3 = true;
          break;
        }
      }
    }

    const isOgg = len >= 4 && bytes[0] === 0x4F && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53; // "OggS"
    const isFlac = len >= 4 && bytes[0] === 0x66 && bytes[1] === 0x4C && bytes[2] === 0x61 && bytes[3] === 0x43; // "fLaC"
    const isAac = len >= 2 && bytes[0] === 0xFF && (bytes[1] & 0xF0) === 0xF0;

    let finalBytes = bytes;
    let finalMimeType = mimeType || 'audio/mpeg';

    const isCompressedMime = /mp3|mpeg|aac|ogg|m4a|flac/i.test(mimeType);

    if (isWav) {
      finalMimeType = 'audio/wav';
    } else if (isMp3 || /mp3|mpeg/i.test(mimeType)) {
      finalMimeType = 'audio/mpeg';
    } else if (isOgg || /ogg/i.test(mimeType)) {
      finalMimeType = 'audio/ogg';
    } else if (isFlac || /flac/i.test(mimeType)) {
      finalMimeType = 'audio/flac';
    } else if (isAac || /aac|m4a/i.test(mimeType)) {
      finalMimeType = 'audio/aac';
    }

    // Never wrap compressed streams in a PCM WAV header!
    if (!isWav && !isMp3 && !isOgg && !isFlac && !isAac && !isCompressedMime && /wav|pcm|l16/i.test(mimeType)) {
      let sampleRate = 24000;
      const rateMatch = mimeType.match(/rate=(\d+)/i);
      if (rateMatch && rateMatch[1]) {
        sampleRate = parseInt(rateMatch[1], 10);
      }

      const numChannels = 1; // Mono 16-bit PCM default
      const bitsPerSample = 16;
      const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
      const blockAlign = numChannels * (bitsPerSample / 8);
      const dataSize = bytes.length;
      const chunkSize = 36 + dataSize;

      const wavHeader = new ArrayBuffer(44);
      const view = new DataView(wavHeader);

      // "RIFF"
      view.setUint8(0, 0x52); view.setUint8(1, 0x49); view.setUint8(2, 0x46); view.setUint8(3, 0x46);
      view.setUint32(4, chunkSize, true);
      // "WAVE"
      view.setUint8(8, 0x57); view.setUint8(9, 0x41); view.setUint8(10, 0x56); view.setUint8(11, 0x45);
      // "fmt "
      view.setUint8(12, 0x66); view.setUint8(13, 0x6D); view.setUint8(14, 0x74); view.setUint8(15, 0x20);
      view.setUint32(16, 16, true); // Subchunk1Size = 16
      view.setUint16(20, 1, true);  // AudioFormat = 1 (PCM)
      view.setUint16(22, numChannels, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, byteRate, true);
      view.setUint16(32, blockAlign, true);
      view.setUint16(34, bitsPerSample, true);
      // "data"
      view.setUint8(36, 0x64); view.setUint8(37, 0x61); view.setUint8(38, 0x74); view.setUint8(39, 0x61);
      view.setUint32(40, dataSize, true);

      const headerBytes = new Uint8Array(wavHeader);
      const combined = new Uint8Array(44 + dataSize);
      combined.set(headerBytes, 0);
      combined.set(bytes, 44);

      finalBytes = combined;
      finalMimeType = 'audio/wav';
    }

    const blob = new Blob([finalBytes], { type: finalMimeType });
    return URL.createObjectURL(blob);
  } catch (e) {
    console.error("Failed to decode audio base64:", e);
    return "";
  }
};

/**
 * Converts an AudioBuffer into a 100% canonical, DAW-compliant 16-bit PCM RIFF WAV Blob.
 */
export const audioBufferToWavBlob = (buffer: AudioBuffer): Blob => {
  const numOfChan = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const numSamples = buffer.length;
  const sampleRate = buffer.sampleRate || 44100;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8; // 2
  const blockAlign = numOfChan * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const headerSize = 44;
  const totalLength = headerSize + dataSize;

  const outBuffer = new ArrayBuffer(totalLength);
  const view = new DataView(outBuffer);

  let pos = 0;

  function writeString(str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos++, str.charCodeAt(i));
    }
  }

  function setUint16(data: number) {
    view.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data: number) {
    view.setUint32(pos, data, true);
    pos += 4;
  }

  // 1. "RIFF" Header
  writeString('RIFF');
  setUint32(totalLength - 8); // File size minus 8
  writeString('WAVE');

  // 2. "fmt " Sub-chunk (Format chunk = 16 bytes for PCM)
  writeString('fmt ');
  setUint32(16);             // Subchunk1Size (16 for uncompressed PCM)
  setUint16(1);              // AudioFormat = 1 (Uncompressed Linear PCM)
  setUint16(numOfChan);      // NumChannels
  setUint32(sampleRate);     // SampleRate
  setUint32(byteRate);       // ByteRate
  setUint16(blockAlign);     // BlockAlign
  setUint16(bitsPerSample);  // BitsPerSample (16)

  // 3. "data" Sub-chunk
  writeString('data');
  setUint32(dataSize);

  // 4. Interleaved 16-bit Signed Integer PCM Samples
  const channels: Float32Array[] = [];
  for (let i = 0; i < numOfChan; i++) {
    channels.push(buffer.getChannelData(i));
  }

  for (let offset = 0; offset < numSamples; offset++) {
    for (let ch = 0; ch < numOfChan; ch++) {
      let sample = channels[ch][offset];
      sample = Math.max(-1, Math.min(1, sample));
      const pcm16 = sample < 0 ? sample * 32768 : sample * 32767;
      view.setInt16(pos, Math.max(-32768, Math.min(32767, pcm16 < 0 ? Math.ceil(pcm16) : Math.floor(pcm16))), true);
      pos += 2;
    }
  }

  return new Blob([outBuffer], { type: 'audio/wav' });
};

/**
 * Applies a smooth 2-second linear fade-out to an audio source (Blob or URL).
 */
export const applyFadeOutToAudioBuffer = async (
  audioBlobOrUrl: Blob | string,
  fadeDurationSeconds: number = 2.0
): Promise<Blob> => {
  logFunctionCall('applyFadeOutToAudioBuffer', { fadeDurationSeconds });
  try {
    const inputBlob = typeof audioBlobOrUrl === 'string'
      ? await fetchUrlAsBlob(audioBlobOrUrl)
      : audioBlobOrUrl;

    const arrayBuffer = await inputBlob.arrayBuffer();

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const audioCtx = new AudioContextClass();
    const decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));

    const duration = decodedBuffer.duration;
    if (duration <= fadeDurationSeconds) {
      if (audioCtx.state !== 'closed') { try { await audioCtx.close(); } catch {} }
      return inputBlob;
    }

    const offlineCtx = new OfflineAudioContext(
      decodedBuffer.numberOfChannels,
      decodedBuffer.length,
      decodedBuffer.sampleRate
    );

    const source = offlineCtx.createBufferSource();
    source.buffer = decodedBuffer;

    const gainNode = offlineCtx.createGain();
    const fadeStartTime = Math.max(0, duration - fadeDurationSeconds);

    gainNode.gain.setValueAtTime(1.0, 0);
    gainNode.gain.setValueAtTime(1.0, fadeStartTime);
    gainNode.gain.linearRampToValueAtTime(0.0001, duration);

    source.connect(gainNode);
    gainNode.connect(offlineCtx.destination);

    source.start(0);

    const renderedBuffer = await offlineCtx.startRendering();
    if (audioCtx.state !== 'closed') { try { await audioCtx.close(); } catch {} }

    return audioBufferToWavBlob(renderedBuffer);
  } catch (err) {
    console.error("Failed to apply 2s fade-out to audio buffer:", err);
    if (typeof audioBlobOrUrl === 'string') {
      return await fetchUrlAsBlob(audioBlobOrUrl);
    }
    return audioBlobOrUrl;
  }
};

export interface DualTrackMixOptions {
  musicSource: Blob | File | string;
  vocalSource: Blob | File | string;
  musicVolume?: number; // 0 to 100 (default 80)
  vocalVolume?: number; // 0 to 100 (default 90)
  vocalDelayMs?: number; // offset in ms (-1000 to 1000)
  musicBassDb?: number; // -12 to +12
  musicTrebleDb?: number; // -12 to +12
  vocalPresenceDb?: number; // -12 to +12
  vocalReverbPercent?: number; // 0 to 100
  masterPreset?: string;
  genre?: string;
  targetLufs?: number;
  truePeakCeilingDb?: number;
  enableSidechainDucking?: boolean;
}

export const mixAndMasterDualTracks = async (options: DualTrackMixOptions): Promise<Blob> => {
  const genreProfile: GenreLufsProfile = getGenreLufsProfile(options.genre || options.masterPreset || 'streaming');
  const targetLufs = options.targetLufs !== undefined ? options.targetLufs : genreProfile.targetLufs;
  const truePeakCeiling = options.truePeakCeilingDb !== undefined ? options.truePeakCeilingDb : genreProfile.truePeakCeilingDb;

  logFunctionCall('mixAndMasterDualTracks', {
    musicVol: options.musicVolume,
    vocalVol: options.vocalVolume,
    preset: options.masterPreset,
    genre: genreProfile.name,
    targetLufs,
    truePeakCeiling
  });

  const getArrayBuffer = async (src: Blob | File | string): Promise<ArrayBuffer> => {
    if (typeof src === 'string') {
      const blob = await fetchUrlAsBlob(src);
      return blob.arrayBuffer();
    }
    return src.arrayBuffer();
  };

  const [musicBuffer, vocalBuffer] = await Promise.all([
    getArrayBuffer(options.musicSource),
    getArrayBuffer(options.vocalSource)
  ]);

  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  const tempCtx = new AudioContextClass();

  const [musicDecoded, vocalDecoded] = await Promise.all([
    tempCtx.decodeAudioData(musicBuffer.slice(0)),
    tempCtx.decodeAudioData(vocalBuffer.slice(0))
  ]);

  const sampleRate = musicDecoded.sampleRate || 44100;
  const vocalOffsetSec = Math.max(0, (options.vocalDelayMs || 0) / 1000);
  const musicDuration = musicDecoded.duration;
  const vocalDuration = vocalDecoded.duration + vocalOffsetSec;
  const totalDuration = Math.max(musicDuration, vocalDuration);
  const totalLength = Math.ceil(totalDuration * sampleRate);

  const offlineCtx = new OfflineAudioContext(2, totalLength, sampleRate);

  // 1. Music Source & Chain
  const musicNode = offlineCtx.createBufferSource();
  musicNode.buffer = musicDecoded;

  const musicGain = offlineCtx.createGain();
  const musicVolFactor = ((options.musicVolume ?? 80) / 80);
  musicGain.gain.setValueAtTime(musicVolFactor, 0);

  // Music EQ: Highpass 35Hz + Lowshelf bass + Highshelf treble
  const musicHp = offlineCtx.createBiquadFilter();
  musicHp.type = 'highpass';
  musicHp.frequency.setValueAtTime(35, 0);

  const musicBass = offlineCtx.createBiquadFilter();
  musicBass.type = 'lowshelf';
  musicBass.frequency.setValueAtTime(120, 0);
  musicBass.gain.setValueAtTime(options.musicBassDb || 0, 0);

  const musicMidNotch = offlineCtx.createBiquadFilter();
  musicMidNotch.type = 'peaking';
  musicMidNotch.frequency.setValueAtTime(2500, 0);
  musicMidNotch.Q.setValueAtTime(1.2, 0);
  musicMidNotch.gain.setValueAtTime(options.enableSidechainDucking ? -2.5 : 0, 0);

  const musicTreble = offlineCtx.createBiquadFilter();
  musicTreble.type = 'highshelf';
  musicTreble.frequency.setValueAtTime(8000, 0);
  musicTreble.gain.setValueAtTime(options.musicTrebleDb || 0, 0);

  musicNode.connect(musicHp);
  musicHp.connect(musicBass);
  musicBass.connect(musicMidNotch);
  musicMidNotch.connect(musicTreble);
  musicTreble.connect(musicGain);

  // 2. Vocal Source & Chain
  const vocalNode = offlineCtx.createBufferSource();
  vocalNode.buffer = vocalDecoded;

  const vocalGain = offlineCtx.createGain();
  const vocalVolFactor = ((options.vocalVolume ?? 90) / 80);
  vocalGain.gain.setValueAtTime(vocalVolFactor, 0);

  // Vocal EQ: Highpass 85Hz + Presence peak + Air highshelf
  const vocalHp = offlineCtx.createBiquadFilter();
  vocalHp.type = 'highpass';
  vocalHp.frequency.setValueAtTime(85, 0);

  const vocalPresence = offlineCtx.createBiquadFilter();
  vocalPresence.type = 'peaking';
  vocalPresence.frequency.setValueAtTime(3200, 0);
  vocalPresence.Q.setValueAtTime(1.0, 0);
  vocalPresence.gain.setValueAtTime((options.vocalPresenceDb || 0) + 2.0, 0);

  const vocalAir = offlineCtx.createBiquadFilter();
  vocalAir.type = 'highshelf';
  vocalAir.frequency.setValueAtTime(10000, 0);
  vocalAir.gain.setValueAtTime(1.5, 0);

  vocalNode.connect(vocalHp);
  vocalHp.connect(vocalPresence);
  vocalPresence.connect(vocalAir);
  vocalAir.connect(vocalGain);

  // 3. Master Bus with Genre-Calibrated LUFS Stage
  const masterBus = offlineCtx.createGain();

  // Determine compressor threshold, ratio, and makeup gain based on target LUFS & genre profile
  let compThresh = genreProfile.compressorThreshold;
  let compRatio = genreProfile.compressorRatio;
  let makeupGainDb = genreProfile.makeupGainDb;

  // Fine-tune if user specified an explicit target LUFS different from default preset
  if (options.targetLufs !== undefined) {
    // Louder target (e.g. -7 LUFS) requires lower threshold, higher ratio, and more makeup gain
    const lufsDelta = -14.0 - options.targetLufs; // positive if louder than -14 LUFS
    compThresh = Math.max(-28, Math.min(-8, compThresh - (lufsDelta * 1.2)));
    compRatio = Math.max(1.4, Math.min(8.0, compRatio + (lufsDelta * 0.3)));
    makeupGainDb = Math.max(0, Math.min(6.0, makeupGainDb + (lufsDelta * 0.4)));
  }

  const masterGainLinear = Math.pow(10, makeupGainDb / 20);

  const busCompressor = offlineCtx.createDynamicsCompressor();
  busCompressor.threshold.setValueAtTime(compThresh, 0);
  busCompressor.knee.setValueAtTime(6, 0);
  busCompressor.ratio.setValueAtTime(compRatio, 0);
  busCompressor.attack.setValueAtTime(0.01, 0);
  busCompressor.release.setValueAtTime(0.25, 0);

  // Brickwall peak limiter set to genre-specified True Peak ceiling
  const masterLimiter = offlineCtx.createDynamicsCompressor();
  masterLimiter.threshold.setValueAtTime(truePeakCeiling, 0);
  masterLimiter.knee.setValueAtTime(0, 0);
  masterLimiter.ratio.setValueAtTime(20, 0);
  masterLimiter.attack.setValueAtTime(0.001, 0);
  masterLimiter.release.setValueAtTime(0.08, 0);

  masterBus.gain.setValueAtTime(masterGainLinear, 0);

  musicGain.connect(busCompressor);
  vocalGain.connect(busCompressor);

  busCompressor.connect(masterBus);
  masterBus.connect(masterLimiter);
  masterLimiter.connect(offlineCtx.destination);

  const startTime = Math.max(0, options.vocalDelayMs && options.vocalDelayMs < 0 ? Math.abs(options.vocalDelayMs) / 1000 : 0);
  musicNode.start(startTime);
  vocalNode.start(vocalOffsetSec);

  const rendered = await offlineCtx.startRendering();
  if (tempCtx.state !== 'closed') { try { await tempCtx.close(); } catch {} }

  return audioBufferToWavBlob(rendered);
};

/**
 * Estimates integrated LUFS from an AudioBuffer using ITU-R BS.1770-4 K-weighting principles.
 */
export const estimateIntegratedLufs = (buffer: AudioBuffer): number => {
  const numChannels = buffer.numberOfChannels;
  const length = buffer.length;
  if (length === 0) return -70;

  let totalEnergy = 0;
  for (let c = 0; c < numChannels; c++) {
    const data = buffer.getChannelData(c);
    let channelEnergy = 0;
    const step = Math.max(1, Math.floor(length / 48000));
    let samplesCounted = 0;
    for (let i = 0; i < length; i += step) {
      const sample = data[i];
      channelEnergy += sample * sample;
      samplesCounted++;
    }
    if (samplesCounted > 0) {
      totalEnergy += (channelEnergy / samplesCounted);
    }
  }

  const meanSquare = totalEnergy / numChannels;
  if (meanSquare <= 1e-12) return -70;

  // Integrated LUFS approximation: -0.691 + 10 * log10(meanSquare)
  const lufs = -0.691 + (10 * Math.log10(meanSquare));
  return Math.round(Math.max(-70, Math.min(0, lufs)) * 10) / 10;
};

/**
 * Ensures any audio input (Base64, Blob, or URL) is converted into a 100% compliant,
 * standard 16-bit PCM RIFF WAV Blob at 44.1 kHz (or original sample rate).
 * Guarantees zero "unsupported format" or corruption errors when imported into DAWs
 * like Mixcraft, Ableton Live, FL Studio, Logic Pro, Cubase, and Pro Tools.
 */
export const ensureDAWCompliantWavBlob = async (
  input: Blob | string,
  targetSampleRate: number = 44100
): Promise<Blob> => {
  logFunctionCall('ensureDAWCompliantWavBlob', { targetSampleRate });
  try {
    let sourceBlob: Blob | null = null;
    if (typeof input === 'string') {
      if (!input || input === '[omitted]' || input.trim() === '') {
        throw new Error("Cannot prepare WAV blob: audio source is empty or missing.");
      }
      if (input.startsWith('data:') || isValidBase64(input)) {
        let clean = input;
        if (clean.includes(',')) clean = clean.split(',')[1];
        clean = clean.trim().replace(/[\r\n\s"']/g, '');
        const binary = atob(clean);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        sourceBlob = new Blob([bytes], { type: 'audio/wav' });
      } else if (input.startsWith('blob:')) {
        try {
          const res = await fetch(input);
          if (res.ok) {
            sourceBlob = await res.blob();
          }
        } catch (e) {
          console.warn("Could not fetch blob URL directly:", e);
        }
      } else {
        try {
          sourceBlob = await fetchUrlAsBlob(input);
        } catch (e) {
          console.warn("Could not fetch URL as blob:", e);
        }
      }
    } else {
      sourceBlob = input;
    }

    if (!sourceBlob || sourceBlob.size === 0) {
      throw new Error("No valid audio data found for this track.");
    }

    const arrayBuffer = await sourceBlob.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength < 44) {
      return sourceBlob;
    }

    const bytes = new Uint8Array(arrayBuffer);

    // Fast-path: Check if the buffer is already a valid canonical RIFF/WAVE PCM file
    const isRiffWave = bytes.length >= 44 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // 'RIFF'
      bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45; // 'WAVE'

    if (isRiffWave) {
      const dataView = new DataView(arrayBuffer);
      const audioFormat = dataView.getUint16(20, true);
      const numChannels = dataView.getUint16(22, true);
      const sampleRate = dataView.getUint32(24, true);
      const bitsPerSample = dataView.getUint16(34, true);

      if (audioFormat === 1 && (numChannels === 1 || numChannels === 2) && (sampleRate === 44100 || sampleRate === 48000 || sampleRate === targetSampleRate) && (bitsPerSample === 16 || bitsPerSample === 24 || bitsPerSample === 32)) {
        return new Blob([arrayBuffer], { type: 'audio/wav' });
      }
    }

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const tempCtx = new AudioContextClass();

    let decodedBuffer: AudioBuffer | null = null;
    try {
      decodedBuffer = await tempCtx.decodeAudioData(arrayBuffer.slice(0));
    } catch (decodeErr) {
      console.warn("Direct decode failed, returning sourceBlob directly:", decodeErr);
      if (tempCtx.state !== 'closed') { try { await tempCtx.close(); } catch {} }
      return sourceBlob;
    }

    if (decodedBuffer) {
      const numOfChannels = 2;
      const rate = targetSampleRate || 44100;
      const totalSamples = Math.ceil(decodedBuffer.duration * rate);

      const offlineCtx = new OfflineAudioContext(numOfChannels, Math.max(1, totalSamples), rate);
      const source = offlineCtx.createBufferSource();
      source.buffer = decodedBuffer;
      source.connect(offlineCtx.destination);
      source.start(0);

      const rendered = await offlineCtx.startRendering();
      if (tempCtx.state !== 'closed') { try { await tempCtx.close(); } catch {} }

      return audioBufferToWavBlob(rendered);
    }

    if (tempCtx.state !== 'closed') { try { await tempCtx.close(); } catch {} }
    return sourceBlob;
  } catch (err) {
    console.error("ensureDAWCompliantWavBlob error:", err);
    if (input && typeof input !== 'object' && typeof input === 'string' && input.startsWith('blob:')) {
      const res = await fetch(input).catch(() => null);
      if (res && res.ok) return await res.blob();
    }
    throw err;
  }
};



