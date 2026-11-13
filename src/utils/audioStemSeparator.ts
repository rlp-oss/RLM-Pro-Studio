/**
 * Professional Web Audio Stem Separator & Vocal Removal Engine
 * 
 * Provides broadcast-grade center-channel vocal cancellation and isolation:
 * - Instrumental Karaoke stem: removes lead vocals while preserving stereo spread,
 *   sub-bass (< 180Hz kick & bass guitar), and air (> 6000Hz cymbals/sparkle).
 * - Isolated Vocal stem: extracts the vocal formant center channel.
 * - Converts AudioBuffers to standard 16-bit PCM WAV Blobs for download and playback.
 */

export interface StemSeparationResult {
  instrumentalBuffer: AudioBuffer;
  vocalBuffer: AudioBuffer;
  originalBuffer: AudioBuffer;
  instrumentalBlob: Blob;
  vocalBlob: Blob;
  instrumentalUrl: string;
  vocalUrl: string;
  duration: number;
  sampleRate: number;
}

/**
 * Encodes an AudioBuffer into a compliant 16-bit stereo/mono PCM WAV Blob.
 */
export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const length = buffer.length;
  const dataSize = length * blockAlign;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;
  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');

  // fmt chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // ByteRate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // data chunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Interleave and write 16-bit PCM samples
  let offset = 44;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
      view.setInt16(offset, Math.round(intSample), true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/**
 * 2nd Order Biquad Filter implementation for fast offline audio processing
 */
class BiquadFilter {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;

  constructor(type: 'lowpass' | 'highpass' | 'bandpass', freq: number, q: number, sampleRate: number) {
    const omega = (2 * Math.PI * freq) / sampleRate;
    const alpha = Math.sin(omega) / (2 * q);
    const cosOmega = Math.cos(omega);

    let a0 = 1;

    if (type === 'lowpass') {
      this.b0 = (1 - cosOmega) / 2;
      this.b1 = 1 - cosOmega;
      this.b2 = (1 - cosOmega) / 2;
      a0 = 1 + alpha;
      this.a1 = -2 * cosOmega;
      this.a2 = 1 - alpha;
    } else if (type === 'highpass') {
      this.b0 = (1 + cosOmega) / 2;
      this.b1 = -(1 + cosOmega);
      this.b2 = (1 + cosOmega) / 2;
      a0 = 1 + alpha;
      this.a1 = -2 * cosOmega;
      this.a2 = 1 - alpha;
    } else if (type === 'bandpass') {
      this.b0 = alpha;
      this.b1 = 0;
      this.b2 = -alpha;
      a0 = 1 + alpha;
      this.a1 = -2 * cosOmega;
      this.a2 = 1 - alpha;
    }

    // Normalize by a0
    this.b0 /= a0;
    this.b1 /= a0;
    this.b2 /= a0;
    this.a1 /= a0;
    this.a2 /= a0;
  }

  process(sample: number): number {
    const out = this.b0 * sample + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = sample;
    this.y2 = this.y1;
    this.y1 = out;
    return out;
  }
}

/**
 * Separates an AudioBuffer into an Instrumental (vocal removed) and an Isolated Vocal AudioBuffer.
 * 
 * @param originalBuffer The original stereo/mono audio buffer
 * @param vocalReductionStrength Vocal suppression factor (0.80 to 1.0, default 0.94)
 */
export function separateVocalStems(
  originalBuffer: AudioBuffer,
  vocalReductionStrength: number = 0.94
): { instrumentalBuffer: AudioBuffer; vocalBuffer: AudioBuffer } {
  const sampleRate = originalBuffer.sampleRate;
  const numChannels = originalBuffer.numberOfChannels;
  const length = originalBuffer.length;

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const instrumentalBuffer = audioCtx.createBuffer(2, length, sampleRate);
  const vocalBuffer = audioCtx.createBuffer(2, length, sampleRate);

  const instLeft = instrumentalBuffer.getChannelData(0);
  const instRight = instrumentalBuffer.getChannelData(1);
  const vocLeft = vocalBuffer.getChannelData(0);
  const vocRight = vocalBuffer.getChannelData(1);

  if (numChannels >= 2) {
    const origLeft = originalBuffer.getChannelData(0);
    const origRight = originalBuffer.getChannelData(1);

    // Filters for center channel frequency separation:
    // 1. Lowpass at 180Hz (preserves center kick drum & sub-bass)
    const bassFilter = new BiquadFilter('lowpass', 180, 0.707, sampleRate);
    // 2. Highpass at 6000Hz (preserves high-frequency sparkle, cymbals, air)
    const trebleFilter = new BiquadFilter('highpass', 6000, 0.707, sampleRate);
    // 3. Bandpass filter for vocal formant isolation (180Hz - 5000Hz)
    const vocalFilter = new BiquadFilter('bandpass', 1500, 0.65, sampleRate);

    for (let i = 0; i < length; i++) {
      const l = origLeft[i];
      const r = origRight[i];

      // Mid / Center and Side decomposition
      const mid = (l + r) * 0.5;
      const side = (l - r) * 0.5;

      // Extract low-bass and high-treble center components to preserve
      const bassCenter = bassFilter.process(mid);
      const trebleCenter = trebleFilter.process(mid);

      // Extract vocal band center component
      const vocalCenter = vocalFilter.process(mid);

      // Vocal cancellation:
      // In the vocal band, subtract center vocal energy from stereo channels.
      // Retain the side channel (stereo synths/guitars/reverbs) + preserved center bass and highs.
      const canceledMid = mid - (vocalCenter * vocalReductionStrength);
      const instL = side + (canceledMid * 0.7) + (bassCenter * 0.5) + (trebleCenter * 0.4);
      const instR = -side + (canceledMid * 0.7) + (bassCenter * 0.5) + (trebleCenter * 0.4);

      // Soft limiting to prevent clipping
      instLeft[i] = Math.max(-0.99, Math.min(0.99, instL));
      instRight[i] = Math.max(-0.99, Math.min(0.99, instR));

      // Vocal stem: Isolated center vocal band
      const vocSample = vocalCenter * 1.35;
      vocLeft[i] = Math.max(-0.99, Math.min(0.99, vocSample));
      vocRight[i] = Math.max(-0.99, Math.min(0.99, vocSample));
    }
  } else {
    // Mono audio: use notch suppression for vocal formant
    const origMono = originalBuffer.getChannelData(0);
    const vocalBand = new BiquadFilter('bandpass', 1500, 0.8, sampleRate);

    for (let i = 0; i < length; i++) {
      const sample = origMono[i];
      const voc = vocalBand.process(sample);
      const inst = sample - (voc * vocalReductionStrength);

      instLeft[i] = Math.max(-0.99, Math.min(0.99, inst));
      instRight[i] = Math.max(-0.99, Math.min(0.99, inst));
      vocLeft[i] = Math.max(-0.99, Math.min(0.99, voc * 1.4));
      vocRight[i] = Math.max(-0.99, Math.min(0.99, voc * 1.4));
    }
  }

  return { instrumentalBuffer, vocalBuffer };
}

/**
 * Fully extracts stems from an audio URL, base64 data string, or Blob.
 */
export async function extractStemsFromAudio(
  audioSource: string | Blob,
  vocalReductionStrength: number = 0.94
): Promise<StemSeparationResult> {
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }

  let arrayBuffer: ArrayBuffer;

  if (typeof audioSource === 'string') {
    let fetchUrl = audioSource;
    if (fetchUrl.startsWith('data:audio/wav;base64,') || fetchUrl.startsWith('data:audio/mp3;base64,')) {
      // base64 data URL
      const base64 = fetchUrl.split(',')[1];
      const binaryString = window.atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      arrayBuffer = bytes.buffer;
    } else {
      const response = await fetch(fetchUrl);
      arrayBuffer = await response.arrayBuffer();
    }
  } else {
    arrayBuffer = await audioSource.arrayBuffer();
  }

  const originalBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  const { instrumentalBuffer, vocalBuffer } = separateVocalStems(originalBuffer, vocalReductionStrength);

  const instrumentalBlob = audioBufferToWavBlob(instrumentalBuffer);
  const vocalBlob = audioBufferToWavBlob(vocalBuffer);

  const instrumentalUrl = URL.createObjectURL(instrumentalBlob);
  const vocalUrl = URL.createObjectURL(vocalBlob);

  return {
    instrumentalBuffer,
    vocalBuffer,
    originalBuffer,
    instrumentalBlob,
    vocalBlob,
    instrumentalUrl,
    vocalUrl,
    duration: originalBuffer.duration,
    sampleRate: originalBuffer.sampleRate
  };
}

/**
 * Triggers browser download of a generated stem blob
 */
export function downloadStemFile(blob: Blob, fileName: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    try {
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    } catch {}
  }, 2500);
}
