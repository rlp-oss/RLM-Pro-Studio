import React, { useState, useRef } from 'react';
import { Upload, Music, Mic, Play, Pause, Sliders, RefreshCw, Trash2, Sparkles, Check, Activity, Volume2, Globe, Radio, Disc, Shield } from 'lucide-react';
import { SongResult } from '../../types';
import { mixAndMasterDualTracks } from '../utils/audioUtils';
import { createProceduralCoverArtSvg } from '../services/genaiService';
import { GENRE_LUFS_PROFILES, getGenreLufsProfile, getAlbumGenreCohesionAnalysis, GenreLufsProfile } from '../utils/genreLufsStandards';

interface TrackFile {
  data?: string;
  blob?: Blob;
  name: string;
  size: string;
  type: string;
  previewUrl: string;
}

interface DualTrackMixerStudioProps {
  onMasterComplete: (newSong: SongResult) => void;
  existingSongs?: SongResult[];
  activeProjectId?: string;
  onOpenDriveModal?: (target: 'music' | 'vocal') => void;
}

export const DualTrackMixerStudio: React.FC<DualTrackMixerStudioProps> = ({
  onMasterComplete,
  existingSongs = [],
  activeProjectId = 'default',
  onOpenDriveModal
}) => {
  // Track 1: Music
  const [musicTrack, setMusicTrack] = useState<TrackFile | null>(null);
  const musicFileInputRef = useRef<HTMLInputElement>(null);
  const [musicVolume, setMusicVolume] = useState<number>(80);
  const [musicBass, setMusicBass] = useState<number>(0);
  const [musicTreble, setMusicTreble] = useState<number>(0);
  const [sidechainDucking, setSidechainDucking] = useState<boolean>(true);

  // Track 2: Vocal
  const [vocalTrack, setVocalTrack] = useState<TrackFile | null>(null);
  const vocalFileInputRef = useRef<HTMLInputElement>(null);
  const [vocalVolume, setVocalVolume] = useState<number>(90);
  const [vocalPresence, setVocalPresence] = useState<number>(2);
  const [vocalDelayMs, setVocalDelayMs] = useState<number>(0);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const recordingTimerRef = useRef<any>(null);

  // Mastering & Output Settings
  const [masterPreset, setMasterPreset] = useState<string>('radio');
  const [selectedGenre, setSelectedGenre] = useState<string>('pop');
  const [targetLufs, setTargetLufs] = useState<number>(-9.5);
  const [isCustomLufs, setIsCustomLufs] = useState<boolean>(false);
  const [trackTitle, setTrackTitle] = useState<string>('Music + Vocal Master Mix');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [isSyncPlaying, setIsSyncPlaying] = useState<boolean>(false);
  
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const vocalAudioRef = useRef<HTMLAudioElement | null>(null);

  const activeGenreProfile = getGenreLufsProfile(selectedGenre);
  const cohesionAnalysis = getAlbumGenreCohesionAnalysis(selectedGenre, existingSongs);

  const handleGenreChange = (genreId: string) => {
    setSelectedGenre(genreId);
    const profile = getGenreLufsProfile(genreId);
    setTargetLufs(profile.targetLufs);
    setIsCustomLufs(false);
  };

  // Handle Music File Upload
  const handleMusicUpload = (file: File) => {
    const url = URL.createObjectURL(file);
    setMusicTrack({
      blob: file,
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      type: file.type,
      previewUrl: url
    });
  };

  // Handle Vocal File Upload
  const handleVocalUpload = (file: File) => {
    const url = URL.createObjectURL(file);
    setVocalTrack({
      blob: file,
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      type: file.type,
      previewUrl: url
    });
  };

  // Select from existing album tracks
  const handleSelectExistingAsMusic = (song: SongResult) => {
    if (!song.audioUrl) return;
    setMusicTrack({
      name: song.title || 'Album Track',
      size: 'Album Track',
      type: 'audio/wav',
      previewUrl: song.audioUrl
    });
  };

  const handleSelectExistingAsVocal = (song: SongResult) => {
    if (!song.audioUrl) return;
    setVocalTrack({
      name: song.title || 'Vocal Track',
      size: 'Album Track',
      type: 'audio/wav',
      previewUrl: song.audioUrl
    });
  };

  // Start Live Vocal Recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const recordedBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        const url = URL.createObjectURL(recordedBlob);
        setVocalTrack({
          blob: recordedBlob,
          name: `Live Vocal Take (${new Date().toLocaleTimeString()})`,
          size: `${(recordedBlob.size / (1024 * 1024)).toFixed(2)} MB`,
          type: 'audio/wav',
          previewUrl: url
        });
        stream.getTracks().forEach(t => t.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } catch (err) {
      alert("Microphone access is required to record vocals. Please check browser permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    }
  };

  // Synchronized Pre-listen Playback
  const toggleSyncPlayback = () => {
    if (isSyncPlaying) {
      if (musicAudioRef.current) musicAudioRef.current.pause();
      if (vocalAudioRef.current) vocalAudioRef.current.pause();
      setIsSyncPlaying(false);
    } else {
      if (!musicTrack && !vocalTrack) {
        alert("Please upload at least one track to play!");
        return;
      }
      if (musicAudioRef.current) {
        musicAudioRef.current.currentTime = 0;
        musicAudioRef.current.volume = musicVolume / 100;
        musicAudioRef.current.play().catch(() => {});
      }
      if (vocalAudioRef.current) {
        vocalAudioRef.current.currentTime = Math.max(0, vocalDelayMs / 1000);
        vocalAudioRef.current.volume = vocalVolume / 100;
        vocalAudioRef.current.play().catch(() => {});
      }
      setIsSyncPlaying(true);
    }
  };

  // Perform Real-Time Web Audio Mix & Master
  const handleExecuteMixAndMaster = async () => {
    if (!musicTrack || !vocalTrack) {
      alert("Please upload both a Music Track and a Vocal Track in the two input boxes above before mixing.");
      return;
    }

    setIsProcessing(true);
    setProcessingStatus("Step 1/3: Loading and decoding dual audio tracks...");

    try {
      setProcessingStatus("Step 2/3: Applying EQ balance, sidechain ducking & vocal presence...");
      
      const musicSource = musicTrack.blob || musicTrack.previewUrl;
      const vocalSource = vocalTrack.blob || vocalTrack.previewUrl;

      const masterWavBlob = await mixAndMasterDualTracks({
        musicSource,
        vocalSource,
        musicVolume,
        vocalVolume,
        vocalDelayMs,
        musicBassDb: musicBass,
        musicTrebleDb: musicTreble,
        vocalPresenceDb: vocalPresence,
        masterPreset,
        genre: selectedGenre,
        targetLufs: targetLufs,
        truePeakCeilingDb: activeGenreProfile.truePeakCeilingDb,
        enableSidechainDucking: sidechainDucking
      });

      setProcessingStatus(`Step 3/3: Finalizing ${targetLufs} LUFS limiter & generating album track...`);

      const masterAudioUrl = URL.createObjectURL(masterWavBlob);
      const coverArtSvg = createProceduralCoverArtSvg(trackTitle || 'Dual Track Master');

      const newResult: SongResult = {
        id: `master-${Math.random().toString(36).substring(7)}`,
        title: trackTitle.trim() || 'Music + Vocal Master Mix',
        audioUrl: masterAudioUrl,
        coverImageUrl: coverArtSvg,
        status: 'completed',
        logs: [
          'Mixed & Mastered with Dual Track Engine',
          `Genre Mastering Profile: ${activeGenreProfile.name}`,
          `Target Loudness: ${targetLufs} LUFS (Ceiling: ${activeGenreProfile.truePeakCeilingDb} dBFS)`,
          `Reference Track Benchmark: ${activeGenreProfile.referenceTracks[0] || 'Standard'}`
        ],
        fullPrompt: `Dual Track ${activeGenreProfile.name} Mix (${targetLufs} LUFS)`,
        error: null,
        lyrics: `[Verse 1]\n(Mixed & Mastered Vocal + Music Track)\n\n[Master Details]\nGenre: ${activeGenreProfile.name}\nTarget Loudness: ${targetLufs} LUFS\nTrue Peak Ceiling: ${activeGenreProfile.truePeakCeilingDb} dBFS\nMusic Vol: ${musicVolume}%\nVocal Vol: ${vocalVolume}%\nVocal Alignment: ${vocalDelayMs}ms`,
        metadata: JSON.stringify({
          genre: activeGenreProfile.name,
          bpm: 120,
          key: 'Auto',
          targetLufs: `${targetLufs} LUFS`,
          truePeakCeiling: `${activeGenreProfile.truePeakCeilingDb} dBFS`,
          referenceBenchmark: activeGenreProfile.referenceTracks.join(' | '),
          masteringNotes: `Mastered to ${targetLufs} LUFS for ${activeGenreProfile.name} profile (${activeGenreProfile.sonicCharacter}). Sidechain ducking: ${sidechainDucking ? 'Enabled' : 'Disabled'}. Reference models: ${activeGenreProfile.referenceTracks[0] || 'Industry standard'}.`
        }),
        duration: 'Clip (30s)',
        timestamp: new Date(),
        isExpanded: true,
        originalPrompt: `Dual Track ${activeGenreProfile.name} Mix`,
        originalDuration: 'Clip (30s)',
        originalLyricsOption: 'Custom'
      };

      onMasterComplete(newResult);
      setProcessingStatus("🎉 Success! Master track rendered and added to your Album!");
      setTimeout(() => {
        setIsProcessing(false);
        setProcessingStatus('');
      }, 1500);

    } catch (err) {
      console.error("Mix and master failed:", err);
      alert("Failed to mix and master tracks. Please ensure both audio files are valid audio formats.");
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  return (
    <div className="space-y-8 text-left animate-in fade-in duration-300">
      {/* Hidden audio refs for sync preview */}
      {musicTrack && <audio ref={musicAudioRef} src={musicTrack.previewUrl} onEnded={() => setIsSyncPlaying(false)} className="hidden" />}
      {vocalTrack && <audio ref={vocalAudioRef} src={vocalTrack.previewUrl} onEnded={() => setIsSyncPlaying(false)} className="hidden" />}

      {/* Top Banner Header */}
      <div className="p-6 bg-gradient-to-r from-indigo-900 via-slate-900 to-purple-950 text-white rounded-3xl border border-indigo-800/50 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="space-y-1.5 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-400/30 rounded-full text-[10px] font-bold uppercase tracking-widest text-indigo-300">
            <Sliders className="w-3.5 h-3.5 text-indigo-400" />
            Dual Track Mixing & Mastering Console
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            2-Track Music & Vocal Studio
          </h3>
          <p className="text-xs text-indigo-200/80 leading-relaxed max-w-xl">
            Upload your background music track and vocal track separately into the two dropzone boxes below. Our Web Audio DAW engine will balance levels, apply vocal presence, glue compressor, and render a broadcast-quality master WAV track.
          </p>
        </div>

        {/* Transport Sync Control */}
        <div className="flex items-center gap-3 relative z-10 shrink-0">
          <button
            onClick={toggleSyncPlayback}
            className={`px-5 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-lg cursor-pointer border ${
              isSyncPlaying
                ? 'bg-rose-600 border-rose-500 text-white hover:bg-rose-700 shadow-rose-900/40'
                : 'bg-indigo-600 border-indigo-500 text-white hover:bg-indigo-500 shadow-indigo-900/40'
            }`}
          >
            {isSyncPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isSyncPlaying ? 'Pause Sync Preview' : 'Pre-Listen Both Tracks'}</span>
          </button>
        </div>
      </div>

      {/* DOUBLE INPUT BOXES GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* INPUT BOX 1: MUSIC / INSTRUMENTAL TRACK */}
        <div className="bg-white rounded-3xl p-6 border-2 border-indigo-100 hover:border-indigo-300 transition-all shadow-sm space-y-5 flex flex-col justify-between relative">
          <div className="space-y-4">
            {/* Box Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  <Music className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-gray-900">1. Music / Instrumental Track</h4>
                  <p className="text-[10px] text-gray-400">Background beats, backing track, synth pad</p>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200/50">
                Box #1
              </span>
            </div>

            {/* Hidden Input */}
            <input
              type="file"
              ref={musicFileInputRef}
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleMusicUpload(file);
              }}
            />

            {/* Dropzone / Upload Area */}
            {!musicTrack ? (
              <div
                onClick={() => musicFileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleMusicUpload(file);
                }}
                className="border-2 border-dashed border-gray-200 hover:border-indigo-400 bg-gray-50/50 hover:bg-indigo-50/10 rounded-2xl p-8 text-center space-y-3 cursor-pointer transition-all group"
              >
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mx-auto text-gray-400 group-hover:text-indigo-600 shadow-sm border border-gray-100 group-hover:scale-105 transition-transform">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-gray-800 group-hover:text-indigo-900">Upload Music Track</div>
                  <p className="text-[10px] text-gray-400">Drag & drop audio or click to browse (.wav, .mp3, .m4a)</p>
                </div>
                {onOpenDriveModal && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDriveModal('music');
                    }}
                    className="mt-2 text-[10px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Globe className="w-3 h-3" />
                    <span>Import from Google Drive</span>
                  </button>
                )}
              </div>
            ) : (
              /* Uploaded Music Track Card */
              <div className="bg-indigo-50/40 border border-indigo-200/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 pr-2 space-y-0.5">
                    <div className="text-xs font-bold text-indigo-950 truncate flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>{musicTrack.name}</span>
                    </div>
                    <div className="text-[10px] font-mono text-indigo-500">{musicTrack.size}</div>
                  </div>
                  <button
                    onClick={() => setMusicTrack(null)}
                    className="p-1.5 text-gray-400 hover:text-rose-600 bg-white hover:bg-rose-50 rounded-lg transition-colors border border-gray-200 shadow-xs"
                    title="Remove Track"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <audio controls src={musicTrack.previewUrl} className="w-full h-8" />
              </div>
            )}

            {/* Select from existing album tracks option */}
            {existingSongs.length > 0 && !musicTrack && (
              <div className="pt-2 border-t border-gray-100">
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1.5">Or choose from Album Songs:</label>
                <select
                  onChange={(e) => {
                    const song = existingSongs.find(s => s.id === e.target.value);
                    if (song) handleSelectExistingAsMusic(song);
                  }}
                  defaultValue=""
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 cursor-pointer focus:outline-none"
                >
                  <option value="" disabled>-- Select generated track --</option>
                  {existingSongs.map(s => (
                    <option key={s.id} value={s.id}>🎵 {s.title || 'Untitled Track'}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Music Track Controls */}
          <div className="space-y-3 pt-4 border-t border-gray-100 bg-gray-50/50 p-4 rounded-2xl">
            <h5 className="text-[10px] font-bold uppercase tracking-widest text-indigo-900 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-indigo-600" />
              Music Channel FX
            </h5>

            {/* Volume Fader */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-gray-500">
                <span>MUSIC VOLUME</span>
                <span className="font-bold text-indigo-700">{musicVolume}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="150"
                value={musicVolume}
                onChange={(e) => setMusicVolume(parseInt(e.target.value))}
                className="w-full accent-indigo-600 h-1.5 bg-gray-200 rounded-lg cursor-pointer"
              />
            </div>

            {/* Bass & Treble */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-gray-400">
                  <span>BASS BOOST</span>
                  <span className="font-bold text-gray-700">{musicBass > 0 ? `+${musicBass}` : musicBass} dB</span>
                </div>
                <input
                  type="range"
                  min="-12"
                  max="12"
                  value={musicBass}
                  onChange={(e) => setMusicBass(parseInt(e.target.value))}
                  className="w-full accent-indigo-500 h-1 bg-gray-200 rounded-lg cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-gray-400">
                  <span>TREBLE AIR</span>
                  <span className="font-bold text-gray-700">{musicTreble > 0 ? `+${musicTreble}` : musicTreble} dB</span>
                </div>
                <input
                  type="range"
                  min="-12"
                  max="12"
                  value={musicTreble}
                  onChange={(e) => setMusicTreble(parseInt(e.target.value))}
                  className="w-full accent-indigo-500 h-1 bg-gray-200 rounded-lg cursor-pointer"
                />
              </div>
            </div>

            {/* Sidechain Ducking Toggle */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] font-bold text-gray-600 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-indigo-500" />
                Sidechain Vocal Ducking (-2.5dB notch)
              </span>
              <button
                type="button"
                onClick={() => setSidechainDucking(!sidechainDucking)}
                className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                  sidechainDucking ? 'bg-indigo-600' : 'bg-gray-300'
                }`}
              >
                <div className={`w-4 h-4 bg-white rounded-full transition-transform ${sidechainDucking ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>
        </div>

        {/* INPUT BOX 2: VOCAL TRACK */}
        <div className="bg-white rounded-3xl p-6 border-2 border-rose-100 hover:border-rose-300 transition-all shadow-sm space-y-5 flex flex-col justify-between relative">
          <div className="space-y-4">
            {/* Box Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-gray-900">2. Vocal Track</h4>
                  <p className="text-[10px] text-gray-400">Isolated lead vocals, voice recording, acapella</p>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full border border-rose-200/50">
                Box #2
              </span>
            </div>

            {/* Hidden Input */}
            <input
              type="file"
              ref={vocalFileInputRef}
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleVocalUpload(file);
              }}
            />

            {/* Dropzone / Upload Area or Record */}
            {!vocalTrack ? (
              <div className="space-y-3">
                <div
                  onClick={() => vocalFileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleVocalUpload(file);
                  }}
                  className="border-2 border-dashed border-gray-200 hover:border-rose-400 bg-gray-50/50 hover:bg-rose-50/10 rounded-2xl p-8 text-center space-y-3 cursor-pointer transition-all group"
                >
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mx-auto text-gray-400 group-hover:text-rose-600 shadow-sm border border-gray-100 group-hover:scale-105 transition-transform">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-gray-800 group-hover:text-rose-900">Upload Vocal Track</div>
                    <p className="text-[10px] text-gray-400">Drag & drop acapella or click to browse (.wav, .mp3)</p>
                  </div>
                </div>

                {/* Record Vocal Live Button */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                      isRecording
                        ? 'bg-rose-600 border-rose-700 text-white animate-pulse'
                        : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    <Mic className="w-4 h-4" />
                    <span>{isRecording ? `Recording Vocal (${recordingSeconds}s)... Stop` : 'Record Live Voice'}</span>
                  </button>

                  {onOpenDriveModal && (
                    <button
                      type="button"
                      onClick={() => onOpenDriveModal('vocal')}
                      className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold rounded-xl flex items-center gap-1 transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Drive</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Uploaded Vocal Track Card */
              <div className="bg-rose-50/40 border border-rose-200/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 pr-2 space-y-0.5">
                    <div className="text-xs font-bold text-rose-950 truncate flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>{vocalTrack.name}</span>
                    </div>
                    <div className="text-[10px] font-mono text-rose-500">{vocalTrack.size}</div>
                  </div>
                  <button
                    onClick={() => setVocalTrack(null)}
                    className="p-1.5 text-gray-400 hover:text-rose-600 bg-white hover:bg-rose-50 rounded-lg transition-colors border border-gray-200 shadow-xs"
                    title="Remove Vocal Track"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <audio controls src={vocalTrack.previewUrl} className="w-full h-8" />
              </div>
            )}

            {/* Select from existing album tracks option */}
            {existingSongs.length > 0 && !vocalTrack && (
              <div className="pt-2 border-t border-gray-100">
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-1.5">Or choose from Album Songs:</label>
                <select
                  onChange={(e) => {
                    const song = existingSongs.find(s => s.id === e.target.value);
                    if (song) handleSelectExistingAsVocal(song);
                  }}
                  defaultValue=""
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 cursor-pointer focus:outline-none"
                >
                  <option value="" disabled>-- Select vocal track --</option>
                  {existingSongs.map(s => (
                    <option key={s.id} value={s.id}>🎙️ {s.title || 'Untitled Track'}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Vocal Track Controls */}
          <div className="space-y-3 pt-4 border-t border-gray-100 bg-gray-50/50 p-4 rounded-2xl">
            <h5 className="text-[10px] font-bold uppercase tracking-widest text-rose-900 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-rose-600" />
              Vocal Channel Processing
            </h5>

            {/* Volume Fader */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-gray-500">
                <span>VOCAL VOLUME</span>
                <span className="font-bold text-rose-700">{vocalVolume}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="150"
                value={vocalVolume}
                onChange={(e) => setVocalVolume(parseInt(e.target.value))}
                className="w-full accent-rose-600 h-1.5 bg-gray-200 rounded-lg cursor-pointer"
              />
            </div>

            {/* Vocal Presence & Delay Offset */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-gray-400">
                  <span>PRESENCE CLARITY</span>
                  <span className="font-bold text-gray-700">{vocalPresence > 0 ? `+${vocalPresence}` : vocalPresence} dB</span>
                </div>
                <input
                  type="range"
                  min="-6"
                  max="10"
                  value={vocalPresence}
                  onChange={(e) => setVocalPresence(parseInt(e.target.value))}
                  className="w-full accent-rose-500 h-1 bg-gray-200 rounded-lg cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-gray-400">
                  <span>TIMING ALIGNMENT</span>
                  <span className="font-bold text-gray-700">{vocalDelayMs} ms</span>
                </div>
                <input
                  type="range"
                  min="-500"
                  max="500"
                  step="10"
                  value={vocalDelayMs}
                  onChange={(e) => setVocalDelayMs(parseInt(e.target.value))}
                  className="w-full accent-rose-500 h-1 bg-gray-200 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* MASTERING CONSOLE & EXECUTION BAR */}
      <div className="p-6 bg-slate-900 text-white rounded-3xl border border-slate-800 space-y-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h4 className="text-sm font-extrabold uppercase tracking-widest text-indigo-400 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-400" />
              Genre-Calibrated Mastering & Dynamic LUFS Target
            </h4>
            <p className="text-xs text-slate-400">
              Select your genre to automatically apply industry-standard LUFS loudness, true-peak ceiling, and dynamic compression curve based on commercial reference hits.
            </p>
          </div>

          {/* Genre Preset Selector */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Genre Target:</span>
            <select
              value={selectedGenre}
              onChange={(e) => handleGenreChange(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-indigo-200 text-xs font-bold rounded-xl px-4 py-2 cursor-pointer focus:outline-none focus:border-indigo-500"
            >
              <option value="edm">🚀 EDM / Club / Dance (-7.5 LUFS)</option>
              <option value="hiphop">🎤 Hip-Hop / Trap / Rap (-8.5 LUFS)</option>
              <option value="pop">✨ Pop / Top 40 Commercial (-9.5 LUFS)</option>
              <option value="rock">🎸 Rock / Metal / Alternative (-8.5 LUFS)</option>
              <option value="latin">🌴 Latin / Reggaeton / Afrobeat (-8.5 LUFS)</option>
              <option value="reggae">🦁 Reggae / Dub / Dancehall (-10.0 LUFS)</option>
              <option value="rnb">💜 R&B / Soul / Neo-Soul (-11.0 LUFS)</option>
              <option value="country">🤠 Country / Americana / Folk (-11.5 LUFS)</option>
              <option value="lofi">🕯️ Lo-Fi / Chillhop / Downtempo (-12.5 LUFS)</option>
              <option value="acoustic">🪕 Acoustic / Singer-Songwriter (-13.5 LUFS)</option>
              <option value="jazz">🎷 Jazz / Blues / Audiophile (-14.0 LUFS)</option>
              <option value="streaming">🌐 Universal DSP Standard (-14.0 LUFS)</option>
              <option value="classical">🎻 Classical / Orchestral (-18.0 LUFS)</option>
            </select>
          </div>
        </div>

        {/* GENRE REFERENCE BENCHMARK & TARGET LUFS DISPLAY CARD */}
        <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center font-mono font-black text-indigo-400 text-sm">
                {targetLufs}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">{activeGenreProfile.name}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono font-bold">
                    Peak: {activeGenreProfile.truePeakCeilingDb} dBFS
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold">
                    Range: {activeGenreProfile.lufsRange[0]} to {activeGenreProfile.lufsRange[1]} LUFS
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {activeGenreProfile.sonicCharacter}
                </p>
              </div>
            </div>

            {/* Album Cohesion Badge */}
            {cohesionAnalysis.matchingSongsCount > 0 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/30 text-[10px] text-emerald-300 font-medium">
                <Check className="w-3 h-3 text-emerald-400" />
                <span>{cohesionAnalysis.cohesionNote}</span>
              </div>
            )}
          </div>

          {/* Reference Tracks in this Genre */}
          <div className="pt-2 border-t border-slate-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Disc className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="font-semibold text-slate-300">Reference Benchmarks:</span>
              <span className="text-slate-400 italic">{activeGenreProfile.referenceTracks.slice(0, 2).join(' • ')}</span>
            </div>

            {/* Fine Tune Target LUFS Slider */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="text-[10px] font-mono text-slate-400">Fine-tune:</span>
              <input
                type="range"
                min="-22"
                max="-6"
                step="0.5"
                value={targetLufs}
                onChange={(e) => {
                  setTargetLufs(parseFloat(e.target.value));
                  setIsCustomLufs(true);
                }}
                className="w-24 accent-indigo-500 h-1 bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-[10px] font-mono font-bold text-indigo-300 w-12 text-right">{targetLufs} LUFS</span>
            </div>
          </div>
        </div>

        {/* Title Input & Mix Master Button */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="md:col-span-2 space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Master Track Title</label>
            <input
              type="text"
              value={trackTitle}
              onChange={(e) => setTrackTitle(e.target.value)}
              placeholder="Enter master track name..."
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm font-bold text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-end h-full pt-4 md:pt-0">
            <button
              onClick={handleExecuteMixAndMaster}
              disabled={isProcessing || !musicTrack || !vocalTrack}
              className="w-full py-3.5 px-6 rounded-2xl text-xs font-black uppercase tracking-widest text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Processing Mix...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Master to {targetLufs} LUFS</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Processing Status Indicator */}
        {isProcessing && (
          <div className="p-4 bg-indigo-950/80 border border-indigo-700/60 rounded-2xl text-xs font-semibold text-indigo-200 flex items-center gap-3 animate-pulse">
            <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin shrink-0" />
            <span>{processingStatus}</span>
          </div>
        )}
      </div>
    </div>
  );
};
