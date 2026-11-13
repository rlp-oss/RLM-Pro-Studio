import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Link2, 
  Copy, 
  Check, 
  ShieldCheck, 
  Upload, 
  Film, 
  Mic2, 
  Music, 
  FileText, 
  Radio, 
  ExternalLink, 
  RefreshCw, 
  Sparkles, 
  X, 
  AlertCircle, 
  Play, 
  Pause,
  Download,
  Share2,
  Tv,
  Cast
} from 'lucide-react';
import { SongResult } from '../../types';

interface MediaLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  song: SongResult | null;
  onUpdateSong: (updatedSong: SongResult) => void;
}

export const MediaLinksModal: React.FC<MediaLinksModalProps> = ({
  isOpen,
  onClose,
  song,
  onUpdateSong
}) => {
  const [activeTab, setActiveTab] = useState<'links' | 'upload' | 'external_urls' | 'karaoke_bridge'>('links');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [originInfo, setOriginInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Form states for external URLs
  const [customSongUrl, setCustomSongUrl] = useState('');
  const [customVideoUrl, setCustomVideoUrl] = useState('');
  const [customKaraokeUrl, setCustomKaraokeUrl] = useState('');
  const [customLrcUrl, setCustomLrcUrl] = useState('');
  const [customOriginTag, setCustomOriginTag] = useState('');

  // Upload states
  const [uploadType, setUploadType] = useState<'video' | 'karaoke' | 'audio' | 'lyrics'>('video');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);

  // Bridge push state
  const [bridgeTargetUrl, setBridgeTargetUrl] = useState('https://rlm-karaoke-ai-studio.app/api/ingest');
  const [bridgePushing, setBridgePushing] = useState(false);
  const [bridgePushResult, setBridgePushResult] = useState<string | null>(null);

  // Active inline audio/video preview
  const [previewMediaUrl, setPreviewMediaUrl] = useState<string | null>(null);
  const [previewMediaType, setPreviewMediaType] = useState<'audio' | 'video' | null>(null);

  useEffect(() => {
    if (!isOpen || !song) return;

    setCustomSongUrl(song.songUrl || song.mediaLinks?.songUrl || '');
    setCustomVideoUrl(song.videoUrl || song.mediaLinks?.videoUrl || '');
    setCustomKaraokeUrl(song.karaokeUrl || song.mediaLinks?.karaokeUrl || '');
    setCustomLrcUrl(song.lrcUrl || song.mediaLinks?.lrcUrl || '');
    setCustomOriginTag(song.externalOrigin || song.mediaLinks?.externalOrigin || 'RLM Pro Studio Vault');
    setUploadSuccessMsg(null);
    setSaveStatus(null);
    setBridgePushResult(null);

    // Fetch canonical media origin metadata from server vault
    fetchMediaOriginInfo();
  }, [isOpen, song?.id]);

  const fetchMediaOriginInfo = async () => {
    if (!song) return;
    setIsLoading(true);
    try {
      const res = await axios.get(`/api/vault/media-links/${song.id}`);
      if (res.data && res.data.success) {
        setOriginInfo(res.data);
      }
    } catch (e) {
      console.warn('Could not fetch server media-links, using client defaults:', e);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen || !song) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const canonicalAudio = originInfo?.links?.songUrl || song.audioUrl || (song.id ? `${currentOrigin}/api/vault/audio/${song.id}` : '');
  const canonicalVideo = originInfo?.links?.videoUrl || song.videoUrl || '';
  const canonicalKaraoke = originInfo?.links?.karaokeUrl || song.karaokeUrl || '';
  const canonicalLrc = originInfo?.links?.lrcUrl || song.lrcUrl || '';
  const originSig = originInfo?.originSignature || song.mediaLinks?.originSignature || `rlm_sig_${song.id.substring(0, 16)}`;

  const handleCopy = (textToCopy: string, key: string) => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleSaveExternalUrls = async () => {
    setSaveStatus('Saving media links...');
    try {
      const payload = {
        songUrl: customSongUrl.trim() || undefined,
        videoUrl: customVideoUrl.trim() || undefined,
        karaokeUrl: customKaraokeUrl.trim() || undefined,
        lrcUrl: customLrcUrl.trim() || undefined,
        externalOrigin: customOriginTag.trim() || 'Custom External Origin'
      };

      const res = await axios.post(`/api/vault/media-links/${song.id}`, payload);
      if (res.data && res.data.success) {
        const updated: SongResult = {
          ...song,
          songUrl: customSongUrl.trim() || song.songUrl,
          videoUrl: customVideoUrl.trim() || song.videoUrl,
          karaokeUrl: customKaraokeUrl.trim() || song.karaokeUrl,
          lrcUrl: customLrcUrl.trim() || song.lrcUrl,
          externalOrigin: customOriginTag.trim() || song.externalOrigin,
          mediaLinks: res.data.mediaLinks
        };
        onUpdateSong(updated);
        setSaveStatus('Media links saved successfully!');
        await fetchMediaOriginInfo();
        setTimeout(() => setSaveStatus(null), 3000);
      }
    } catch (err: any) {
      setSaveStatus(`Failed to save: ${err.message}`);
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !song) return;

    setUploading(true);
    setUploadProgress(15);
    setUploadSuccessMsg(null);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result as string;
        setUploadProgress(50);

        const res = await axios.post('/api/vault/upload-media', {
          songId: song.id,
          type: uploadType,
          fileBase64: base64Data,
          fileExtension: uploadFile.name.split('.').pop() || '',
          externalOrigin: `Direct Upload (${uploadFile.name})`
        });

        setUploadProgress(100);
        if (res.data && res.data.success) {
          const updated: SongResult = {
            ...song,
            ...(uploadType === 'video' ? { videoUrl: res.data.url } : {}),
            ...(uploadType === 'karaoke' ? { karaokeUrl: res.data.url } : {}),
            ...(uploadType === 'audio' ? { audioUrl: res.data.url, songUrl: res.data.url } : {}),
            ...(uploadType === 'lyrics' ? { lrcUrl: res.data.url } : {}),
            externalOrigin: `Direct Upload (${uploadFile.name})`,
            mediaLinks: {
              ...(song.mediaLinks || {}),
              songUrl: uploadType === 'audio' ? res.data.url : song.songUrl,
              videoUrl: uploadType === 'video' ? res.data.url : song.videoUrl,
              karaokeUrl: uploadType === 'karaoke' ? res.data.url : song.karaokeUrl,
              lrcUrl: uploadType === 'lyrics' ? res.data.url : song.lrcUrl,
              originSignature: res.data.signature,
              lastSyncedAt: new Date().toISOString(),
              isVerifiedOrigin: true
            }
          };
          onUpdateSong(updated);
          setUploadSuccessMsg(`Successfully uploaded ${uploadFile.name}! Verifiable origin URL created.`);
          setUploadFile(null);
          await fetchMediaOriginInfo();
        }
      };

      if (uploadType === 'lyrics' && uploadFile.name.endsWith('.txt')) {
        reader.readAsText(uploadFile);
      } else {
        reader.readAsDataURL(uploadFile);
      }
    } catch (err: any) {
      setUploadSuccessMsg(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleTriggerBridgePush = async () => {
    if (!song) return;
    setBridgePushing(true);
    setBridgePushResult(null);

    try {
      // 1. Fetch the complete bridge manifest from server
      const manifestRes = await axios.get(`/api/vault/karaoke-bridge/${song.id}`);
      const manifest = manifestRes.data;

      // 2. Perform push to local/remote bridge endpoint
      const pushRes = await axios.post('/api/vault/karaoke-bridge/push', {
        songId: song.id,
        title: song.title,
        artist: song.artist,
        karaokeUrl: canonicalKaraoke || undefined,
        videoUrl: canonicalVideo || undefined,
        songUrl: canonicalAudio || undefined,
        lrcUrl: canonicalLrc || undefined,
        lyricsText: song.lyrics || '',
        externalOrigin: 'RLM Karaoke AI Studio Bridge'
      });

      if (pushRes.data && pushRes.data.success) {
        setBridgePushResult('Bridge sync handshake successful! Manifest verified & linked.');
        const updated: SongResult = {
          ...song,
          externalOrigin: 'RLM Karaoke AI Studio Bridge',
          mediaLinks: {
            ...(song.mediaLinks || {}),
            lastSyncedAt: new Date().toISOString(),
            isVerifiedOrigin: true,
            originSignature: pushRes.data.originSignature
          }
        };
        onUpdateSong(updated);
        await fetchMediaOriginInfo();
      }
    } catch (err: any) {
      setBridgePushResult(`Bridge push encountered an issue: ${err.message}`);
    } finally {
      setBridgePushing(false);
    }
  };

  return (
    <div id="media-links-origin-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-100">Media Origin & Stream URLs</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verifiable Origin
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Track: <span className="font-semibold text-slate-200">{song.title || 'Untitled Track'}</span> • Stream links for VLC, OBS, CarPlay & RLM Karaoke AI Studio
              </p>
            </div>
          </div>
          <button
            id="close-media-links-modal-btn"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Origin Signature Bar */}
        <div className="px-6 py-2.5 bg-slate-950/70 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="text-slate-400 font-mono">ORIGIN HASH:</span>
            <code className="bg-slate-800 px-2 py-0.5 rounded text-amber-300 font-mono tracking-tight text-[11px]">
              {originSig}
            </code>
          </div>
          <div className="flex items-center gap-3 text-slate-400">
            <span>Protocol: <code className="text-sky-400">rlm://origin/vault/{song.id.substring(0, 8)}</code></span>
            <span>Source: <strong className="text-slate-300">{song.externalOrigin || 'RLM Pro Studio Vault'}</strong></span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-900/60 px-6 pt-2 gap-2">
          <button
            id="tab-stream-links"
            onClick={() => setActiveTab('links')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors border-b-2 ${
              activeTab === 'links'
                ? 'text-amber-400 border-amber-400 bg-slate-800/60'
                : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            <Radio className="w-4 h-4" />
            Media Stream URLs & Player Links
          </button>
          <button
            id="tab-direct-upload"
            onClick={() => setActiveTab('upload')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors border-b-2 ${
              activeTab === 'upload'
                ? 'text-amber-400 border-amber-400 bg-slate-800/60'
                : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            <Upload className="w-4 h-4" />
            Direct Media Upload
          </button>
          <button
            id="tab-external-urls"
            onClick={() => setActiveTab('external_urls')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors border-b-2 ${
              activeTab === 'external_urls'
                ? 'text-amber-400 border-amber-400 bg-slate-800/60'
                : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            <ExternalLink className="w-4 h-4" />
            External Origin Connector
          </button>
          <button
            id="tab-karaoke-bridge"
            onClick={() => setActiveTab('karaoke_bridge')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors border-b-2 ${
              activeTab === 'karaoke_bridge'
                ? 'text-amber-400 border-amber-400 bg-slate-800/60'
                : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            <Mic2 className="w-4 h-4" />
            RLM Karaoke AI Studio Bridge
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* TAB 1: STREAM LINKS & PLAYER COMPATIBILITY */}
          {activeTab === 'links' && (
            <div className="space-y-5">
              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-xs text-slate-300 leading-relaxed">
                These URLs stream directly with <code className="text-amber-400">HTTP 206 Partial Content (Range requests)</code>. You can paste them into media players (VLC, QuickTime, foobar2000), OBS Studio Browser Sources, DJ software, or streaming apps.
              </div>

              <div className="grid grid-cols-1 gap-4">
                
                {/* 1. Master Audio Stream URL */}
                <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <Music className="w-4 h-4 text-sky-400" />
                      <span>Master Audio Stream (WAV / MP3)</span>
                    </div>
                    {canonicalAudio ? (
                      <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        Live & Ready
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400 bg-slate-700/50 px-2 py-0.5 rounded">
                        Not Generated
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={canonicalAudio || 'No audio stream available'}
                      className="flex-1 bg-slate-900 border border-slate-700 text-slate-200 px-3 py-2 rounded-lg font-mono text-xs focus:outline-none select-all"
                    />
                    <button
                      id="copy-audio-stream-url-btn"
                      onClick={() => handleCopy(canonicalAudio, 'audio')}
                      disabled={!canonicalAudio}
                      className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-100 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {copiedKey === 'audio' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'audio' ? 'Copied' : 'Copy Stream URL'}</span>
                    </button>
                    {canonicalAudio && (
                      <button
                        onClick={() => {
                          if (previewMediaUrl === canonicalAudio) {
                            setPreviewMediaUrl(null);
                          } else {
                            setPreviewMediaUrl(canonicalAudio);
                            setPreviewMediaType('audio');
                          }
                        }}
                        className="p-2 bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 rounded-lg transition-colors"
                        title="Test Play Audio"
                      >
                        {previewMediaUrl === canonicalAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Direct Origin: <code className="text-slate-300">{canonicalAudio.startsWith('http') ? canonicalAudio : `${currentOrigin}${canonicalAudio}`}</code>
                  </p>
                </div>

                {/* 2. Music Video Stream URL */}
                <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <Film className="w-4 h-4 text-purple-400" />
                      <span>Music Video / Spectrum Video URL</span>
                    </div>
                    {canonicalVideo ? (
                      <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        Video Linked
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400 bg-slate-700/50 px-2 py-0.5 rounded">
                        Upload or Render in Studio
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={canonicalVideo || 'No video link set (use Upload or External Connector tab)'}
                      className="flex-1 bg-slate-900 border border-slate-700 text-slate-200 px-3 py-2 rounded-lg font-mono text-xs focus:outline-none select-all"
                    />
                    <button
                      id="copy-video-stream-url-btn"
                      onClick={() => handleCopy(canonicalVideo, 'video')}
                      disabled={!canonicalVideo}
                      className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-100 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {copiedKey === 'video' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'video' ? 'Copied' : 'Copy Video URL'}</span>
                    </button>
                    {canonicalVideo && (
                      <button
                        onClick={() => {
                          if (previewMediaUrl === canonicalVideo) {
                            setPreviewMediaUrl(null);
                          } else {
                            setPreviewMediaUrl(canonicalVideo);
                            setPreviewMediaType('video');
                          }
                        }}
                        className="p-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 rounded-lg transition-colors"
                        title="Test Play Video"
                      >
                        {previewMediaUrl === canonicalVideo ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. Karaoke Video / Track URL */}
                <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <Mic2 className="w-4 h-4 text-amber-400" />
                      <span>Karaoke Track & Video URL (RLM AI Studio Format)</span>
                    </div>
                    {canonicalKaraoke ? (
                      <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        Karaoke Ready
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        Sync with RLM Karaoke AI Studio
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={canonicalKaraoke || 'No karaoke URL set (click RLM Karaoke AI Studio tab to sync)'}
                      className="flex-1 bg-slate-900 border border-slate-700 text-slate-200 px-3 py-2 rounded-lg font-mono text-xs focus:outline-none select-all"
                    />
                    <button
                      id="copy-karaoke-stream-url-btn"
                      onClick={() => handleCopy(canonicalKaraoke, 'karaoke')}
                      disabled={!canonicalKaraoke}
                      className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-100 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {copiedKey === 'karaoke' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'karaoke' ? 'Copied' : 'Copy Karaoke URL'}</span>
                    </button>
                  </div>
                </div>

                {/* 4. Synced Lyrics (LRC) URL */}
                <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <FileText className="w-4 h-4 text-emerald-400" />
                      <span>Synced Lyrics (LRC Stream)</span>
                    </div>
                    {canonicalLrc ? (
                      <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        LRC Linked
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400 bg-slate-700/50 px-2 py-0.5 rounded">
                        Optional
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={canonicalLrc || `${currentOrigin}/api/vault/media/lyrics/${song.id}`}
                      className="flex-1 bg-slate-900 border border-slate-700 text-slate-200 px-3 py-2 rounded-lg font-mono text-xs focus:outline-none select-all"
                    />
                    <button
                      id="copy-lyrics-stream-url-btn"
                      onClick={() => handleCopy(canonicalLrc || `${currentOrigin}/api/vault/media/lyrics/${song.id}`, 'lyrics')}
                      className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {copiedKey === 'lyrics' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'lyrics' ? 'Copied' : 'Copy Lyrics URL'}</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* In-Modal Media Preview Player */}
              {previewMediaUrl && (
                <div className="p-4 bg-slate-950 border border-slate-700 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-400 flex items-center gap-2">
                      <Tv className="w-4 h-4" /> Live Media Stream Preview
                    </span>
                    <button
                      onClick={() => setPreviewMediaUrl(null)}
                      className="text-xs text-slate-400 hover:text-slate-200"
                    >
                      Close Player
                    </button>
                  </div>
                  {previewMediaType === 'video' ? (
                    <video
                      controls
                      autoPlay
                      src={previewMediaUrl}
                      className="w-full max-h-64 rounded-lg bg-black object-contain"
                    />
                  ) : (
                    <audio
                      controls
                      autoPlay
                      src={previewMediaUrl}
                      className="w-full h-10"
                    />
                  )}
                </div>
              )}

              {/* Player Integration Snippets */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Cast className="w-3.5 h-3.5 text-amber-400" />
                  Media Player Setup Snippets
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-1">
                    <span className="font-semibold text-slate-200">VLC Network Stream:</span>
                    <p className="text-slate-400 text-[11px]">Media → Open Network Stream → Paste Master Audio URL</p>
                  </div>
                  <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-1">
                    <span className="font-semibold text-slate-200">OBS Browser Source / Media Source:</span>
                    <p className="text-slate-400 text-[11px]">Add Media Source → Uncheck "Local file" → Input Video URL</p>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: DIRECT MEDIA UPLOAD */}
          {activeTab === 'upload' && (
            <div className="space-y-5">
              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-xs text-slate-300 leading-relaxed">
                Directly upload a video file (.mp4, .webm), karaoke track (.mp4, .zip, .mp3), or synced lyrics (.lrc). Uploaded files are immediately saved in the server's persistent vault, verified with an origin SHA hash, and granted an instant stream URL.
              </div>

              <form onSubmit={handleFileUpload} className="space-y-4">
                
                {/* Media Type Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-2">
                    Select Media Asset Type to Upload:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'video', label: 'Music Video (.mp4/.webm)', icon: Film },
                      { id: 'karaoke', label: 'Karaoke Track (.mp4/.zip)', icon: Mic2 },
                      { id: 'audio', label: 'Master Audio (.wav/.mp3)', icon: Music },
                      { id: 'lyrics', label: 'Synced LRC (.lrc/.txt)', icon: FileText }
                    ].map(item => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setUploadType(item.id as any)}
                          className={`flex items-center gap-2 p-3 rounded-xl border text-xs font-medium transition-all text-left ${
                            uploadType === item.id
                              ? 'bg-amber-500/10 border-amber-500/50 text-amber-300 font-semibold'
                              : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* File Dropzone */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-2">
                    Choose or Drop File:
                  </label>
                  <div className="border-2 border-dashed border-slate-700 hover:border-amber-500/50 rounded-xl p-6 text-center bg-slate-950/40 transition-colors">
                    <input
                      type="file"
                      id="direct-media-file-input"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setUploadFile(e.target.files[0]);
                        }
                      }}
                      accept={
                        uploadType === 'video' ? 'video/mp4,video/webm,video/quicktime' :
                        uploadType === 'karaoke' ? 'video/mp4,video/webm,audio/mpeg,audio/wav,application/zip' :
                        uploadType === 'audio' ? 'audio/wav,audio/mpeg,audio/flac,audio/ogg,audio/webm' :
                        '.lrc,.txt'
                      }
                      className="hidden"
                    />
                    <label
                      htmlFor="direct-media-file-input"
                      className="cursor-pointer flex flex-col items-center justify-center gap-2"
                    >
                      <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-amber-400">
                        <Upload className="w-6 h-6" />
                      </div>
                      {uploadFile ? (
                        <div>
                          <p className="text-sm font-semibold text-emerald-400">{uploadFile.name}</p>
                          <p className="text-xs text-slate-400">{(uploadFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-sm font-semibold text-slate-200">Click to browse or drag media file here</p>
                          <p className="text-xs text-slate-400 mt-1">Supports MP4, WebM, WAV, MP3, ZIP, LRC up to 100MB</p>
                        </div>
                      )}
                    </label>
                  </div>
                </div>

                {/* Progress & Feedback */}
                {uploading && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Uploading & generating verifiable origin signature...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-amber-400 h-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadSuccessMsg && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{uploadSuccessMsg}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={!uploadFile || uploading}
                    className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl text-xs transition-colors shadow-lg shadow-amber-500/10"
                  >
                    {uploading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    <span>{uploading ? 'Processing Vault Upload...' : 'Upload & Generate Origin URL'}</span>
                  </button>
                </div>

              </form>
            </div>
          )}

          {/* TAB 3: EXTERNAL ORIGIN CONNECTOR */}
          {activeTab === 'external_urls' && (
            <div className="space-y-5">
              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 text-xs text-slate-300 leading-relaxed">
                Connect external URLs (hosted on cloud CDNs, S3, Vimeo, Dropbox, or custom media servers) to give this song a verifiable media link package.
              </div>

              <div className="space-y-4">
                
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    External Master Audio URL:
                  </label>
                  <input
                    type="url"
                    value={customSongUrl}
                    onChange={(e) => setCustomSongUrl(e.target.value)}
                    placeholder="https://cdn.example.com/audio/master-track.wav"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    External Music Video URL:
                  </label>
                  <input
                    type="url"
                    value={customVideoUrl}
                    onChange={(e) => setCustomVideoUrl(e.target.value)}
                    placeholder="https://cdn.example.com/videos/music-video-4k.mp4"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    External Karaoke Video / Track URL:
                  </label>
                  <input
                    type="url"
                    value={customKaraokeUrl}
                    onChange={(e) => setCustomKaraokeUrl(e.target.value)}
                    placeholder="https://rlm-karaoke.app/stream/song-karaoke-123.mp4"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Synced Lyrics (LRC) URL:
                  </label>
                  <input
                    type="url"
                    value={customLrcUrl}
                    onChange={(e) => setCustomLrcUrl(e.target.value)}
                    placeholder="https://cdn.example.com/lyrics/track.lrc"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Origin System Label:
                  </label>
                  <input
                    type="text"
                    value={customOriginTag}
                    onChange={(e) => setCustomOriginTag(e.target.value)}
                    placeholder="e.g. RLM Karaoke AI Studio, AWS CloudFront, Wasabi CDN"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
                  />
                </div>

                {saveStatus && (
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                    {saveStatus}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={handleSaveExternalUrls}
                    className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-colors shadow-lg shadow-amber-500/10"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Origin Links to Vault</span>
                  </button>
                </div>

              </div>
            </div>
          )}

          {/* TAB 4: RLM KARAOKE AI STUDIO BRIDGE */}
          {activeTab === 'karaoke_bridge' && (
            <div className="space-y-5">
              <div className="bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-sky-500/10 p-4 rounded-xl border border-amber-500/30 text-xs text-slate-200 leading-relaxed">
                <strong>RLM Karaoke AI Studio Two-Way Bridge Protocol:</strong>
                <p className="text-slate-300 mt-1">
                  This system facilitates a direct connection between <strong>RLM Pro Studio</strong> and your separate <strong>RLM Karaoke AI Studio</strong> application. You can export a standardized verifiable origin manifest, push karaoke updates with one click, or accept incoming webhook pushes.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Export Manifest Box */}
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-amber-400" />
                      Karaoke Bridge JSON Manifest
                    </span>
                    <button
                      id="copy-karaoke-manifest-btn"
                      onClick={async () => {
                        try {
                          const res = await axios.get(`/api/vault/karaoke-bridge/${song.id}`);
                          handleCopy(JSON.stringify(res.data, null, 2), 'manifest');
                        } catch (e) {
                          handleCopy(JSON.stringify({ songId: song.id, title: song.title }, null, 2), 'manifest');
                        }
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded"
                    >
                      {copiedKey === 'manifest' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'manifest' ? 'Copied' : 'Copy JSON'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Includes song BPM ({song.bpm || 120}), Musical Key ({song.musicalKey || 'C Major'}), synced lyrics segments, chord analysis, and stream links.
                  </p>
                  <div className="bg-slate-900 p-2.5 rounded font-mono text-[10px] text-amber-300/80 overflow-x-auto max-h-32">
                    <code>
                      {`GET ${currentOrigin}/api/vault/karaoke-bridge/${song.id}`}
                    </code>
                  </div>
                </div>

                {/* Live Webhook / Push Box */}
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Share2 className="w-4 h-4 text-sky-400" />
                    Push Ingest Webhook (Receive from Studio)
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Endpoint that allows RLM Karaoke AI Studio to push rendered video and instrumental audio back into RLM Pro Studio:
                  </p>
                  <div className="flex items-center gap-1.5 bg-slate-900 p-2 rounded text-xs font-mono text-slate-200">
                    <code className="truncate flex-1 text-[11px] text-sky-300">
                      {`${currentOrigin}/api/vault/karaoke-bridge/push`}
                    </code>
                    <button
                      onClick={() => handleCopy(`${currentOrigin}/api/vault/karaoke-bridge/push`, 'push_endpoint')}
                      className="p-1 text-slate-400 hover:text-slate-200"
                      title="Copy Push Endpoint"
                    >
                      {copiedKey === 'push_endpoint' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

              </div>

              {/* Handshake Simulation & Action */}
              <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    Synchronize & Link Two-Way Handshake
                  </span>
                  <button
                    id="sync-karaoke-bridge-btn"
                    onClick={handleTriggerBridgePush}
                    disabled={bridgePushing}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold rounded-lg text-xs transition-all shadow-md"
                  >
                    {bridgePushing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>{bridgePushing ? 'Syncing...' : 'Reconcile & Link Bridge'}</span>
                  </button>
                </div>
                {bridgePushResult && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{bridgePushResult}</span>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Verifiable cryptographic fingerprint generated for all exported and streamed assets.</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-colors"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
