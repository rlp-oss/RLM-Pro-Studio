import React, { useState, useEffect } from 'react';
import {
  Cloud,
  FolderSync,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  Music,
  Image as ImageIcon,
  FileText,
  Video,
  ExternalLink,
  ShieldCheck,
  Zap,
  ArrowDownToLine,
  ArrowUpToLine,
  X,
  Database,
  Sparkles,
  Info
} from 'lucide-react';
import {
  initializeMasterStudioHub,
  uploadJsonManifestToDrive,
  readJsonManifestFromDrive,
  uploadBase64MediaToDrive,
  estimateLocalStorageBloat,
  purgeLocalAudioBase64Bloat,
  listFilesInFolder,
  scanAndRelinkDriveAudio,
  DriveFolderStructure
} from '../services/googleDriveHubService';
import { exportSongsAsOrganizedZip, pushCompleteOrganizedLibraryToDrive } from '../services/exportService';

export interface GoogleDriveHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  googleAccessToken: string | null;
  onEnsureToken: (forceRefresh?: boolean) => Promise<string | null>;
  projects: any[];
  onUpdateProjects: (updatedProjects: any[]) => void;
  onNotification?: (msg: string) => void;
  getPlayableAudioUrl?: (url: string | null | undefined, trackId?: string) => string;
  onOpenPicker?: () => void;
}

export const GoogleDriveHubModal: React.FC<GoogleDriveHubModalProps> = ({
  isOpen,
  onClose,
  googleAccessToken,
  onEnsureToken,
  projects,
  onUpdateProjects,
  onNotification,
  getPlayableAudioUrl,
  onOpenPicker
}) => {
  const [isInitializing, setIsInitializing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isPurgingBloat, setIsPurgingBloat] = useState(false);
  const [folderStructure, setFolderStructure] = useState<DriveFolderStructure | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bloatInfo, setBloatInfo] = useState<{
    localStorageBytes: number;
    indexedDbBytes: number;
    totalBloatBytes: number;
    formattedBloat: string;
  } | null>(null);

  const [hubStats, setHubStats] = useState<{
    musicFilesCount: number;
    artFilesCount: number;
    sheetFilesCount: number;
    videoFilesCount: number;
    manifestLastUpdated?: string;
  }>({
    musicFilesCount: 0,
    artFilesCount: 0,
    sheetFilesCount: 0,
    videoFilesCount: 0
  });

  const [activeTab, setActiveTab] = useState<'overview' | 'sync' | 'cleanup'>('overview');

  // Load storage bloat and Hub status upon open
  useEffect(() => {
    if (isOpen) {
      refreshStorageStats();
      if (googleAccessToken) {
        initOrFetchHub(false);
      } else {
        setError('Google Drive connection requires signing in with your Google account.');
      }
    }
  }, [isOpen, googleAccessToken]);

  const refreshStorageStats = async () => {
    try {
      const bloat = await estimateLocalStorageBloat();
      setBloatInfo(bloat);
    } catch (e) {
      console.warn('Storage estimate notice:', e);
    }
  };

  const initOrFetchHub = async (forceInit = false) => {
    setIsInitializing(true);
    setError(null);
    try {
      let token = await onEnsureToken(forceInit);
      if (!token) {
        setError('Google Drive connection requires signing in with your Google account.');
        setIsInitializing(false);
        return;
      }

      setSyncStatus('Connecting to Google Drive Master Hub...');
      let struct: any = null;
      try {
        struct = await initializeMasterStudioHub(token);
      } catch (firstErr: any) {
        const isAuthErr = firstErr?.message?.includes('authentication credentials') ||
                          firstErr?.message?.includes('401') ||
                          firstErr?.message?.includes('Invalid Credentials') ||
                          firstErr?.message?.includes('authorization expired');
        if (isAuthErr && !forceInit) {
          console.warn('[Drive Hub] Token expired or invalid, requesting forced refresh...');
          token = await onEnsureToken(true);
          if (token) {
            struct = await initializeMasterStudioHub(token);
          } else {
            throw firstErr;
          }
        } else {
          throw firstErr;
        }
      }

      setFolderStructure(struct);

      // Load folder contents stats
      const [musicFiles, artFiles, sheetFiles, videoFiles] = await Promise.all([
        listFilesInFolder(token, struct.musicFolderId),
        listFilesInFolder(token, struct.artFolderId),
        listFilesInFolder(token, struct.sheetMusicFolderId),
        listFilesInFolder(token, struct.videosFolderId)
      ]);

      setHubStats({
        musicFilesCount: musicFiles.length,
        artFilesCount: artFiles.length,
        sheetFilesCount: sheetFiles.length,
        videoFilesCount: videoFiles.length,
        manifestLastUpdated: struct.manifestFileId ? 'Synchronized' : 'Not yet created'
      });

      setSyncStatus('Master Studio Hub linked & verified');
    } catch (err: any) {
      console.warn('[Drive Hub Notice]:', err);
      const isAuthErr = err?.message?.includes('authentication credentials') ||
                        err?.message?.includes('401') ||
                        err?.message?.includes('Invalid Credentials') ||
                        err?.message?.includes('authorization expired');
      if (isAuthErr) {
        try {
          sessionStorage.removeItem('lyria_googleAccessToken');
        } catch {}
        setError('Google Drive session expired or not authenticated. Click "Connect Google Account" to authorize.');
      } else {
        setError(err.message || 'Could not connect to Google Drive Master Hub');
      }
    } finally {
      setIsInitializing(false);
    }
  };

  /**
   * PUSH: Syncs all local songs, art, tabs, and metadata to the user's Master Drive Hub
   */
  const handlePushAllToDrive = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      const token = await onEnsureToken();
      if (!token) throw new Error('Google Sign-in token required');

      let struct = folderStructure;
      if (!struct) {
        struct = await initializeMasterStudioHub(token);
        setFolderStructure(struct);
      }

      setSyncStatus('Analyzing studio library and preparing full media upload...');
      const summary = await pushCompleteOrganizedLibraryToDrive(
        token,
        projects,
        (msg, percent) => {
          setSyncStatus(`[${percent}%] ${msg}`);
        },
        getPlayableAudioUrl
      );

      // Update local state and refresh
      onUpdateProjects([...projects]);
      await initOrFetchHub(false);
      await refreshStorageStats();

      const successMsg = `☁️ Master Drive Hub updated: Uploaded ${summary.uploadedAudioCount} lossless WAV masters, ${summary.uploadedArtCount} art covers, ${summary.uploadedSheetsCount} sheet documents & synced master catalog!`;
      setSyncStatus(successMsg);
      if (onNotification) onNotification(successMsg);
    } catch (err: any) {
      console.error('[Drive Push Error]:', err);
      setError(err.message || 'Failed to sync library to Google Drive');
    } finally {
      setIsSyncing(false);
    }
  };

  const [isExportingZip, setIsExportingZip] = useState(false);
  const [zipProgress, setZipProgress] = useState<string | null>(null);

  const handleExportOrganizedZip = async () => {
    setIsExportingZip(true);
    setError(null);
    try {
      const allSongs = projects.flatMap(p => p.results || []).filter(s => s && s.id);
      if (allSongs.length === 0) {
        throw new Error('No songs available in your studio library to export.');
      }
      const zipBlob = await exportSongsAsOrganizedZip(
        allSongs,
        'Master_Studio_Commercial_Library_WAV',
        (prog) => {
          setZipProgress(`[${prog.percent}%] ${prog.currentStep}`);
        },
        getPlayableAudioUrl
      );

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Master_Studio_Library_All_WAV_Organized_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      const doneMsg = `📦 Successfully exported ${allSongs.length} songs with 44.1kHz WAV masters, high-res art, tabs, and documents into organized subfolders ZIP!`;
      setZipProgress(doneMsg);
      if (onNotification) onNotification(doneMsg);
    } catch (err: any) {
      console.error('[Zip Export Error]:', err);
      setError(err.message || 'Failed to create organized ZIP package');
    } finally {
      setIsExportingZip(false);
    }
  };

  /**
   * PULL: Imports and hydrates all projects and media from the user's Master Drive Hub into this browser
   */
  const handlePullFromDrive = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      const token = await onEnsureToken();
      if (!token) throw new Error('Google Sign-in token required');

      let struct = folderStructure;
      if (!struct) {
        struct = await initializeMasterStudioHub(token);
        setFolderStructure(struct);
      }

      if (!struct.manifestFileId) {
        throw new Error('No studio_library.json found in your Google Drive Master Hub yet. Try pushing your current library first.');
      }

      setSyncStatus('Fetching studio library manifest from Google Drive...');
      const manifest = await readJsonManifestFromDrive(token, struct.manifestFileId);

      if (!manifest || !Array.isArray(manifest.projects)) {
        throw new Error('Invalid or unreadable studio manifest file in Google Drive');
      }

      setSyncStatus(`Hydrating ${manifest.projects.length} projects and tracks from Drive Hub...`);

      // Merge Drive projects with current browser projects
      const existingProjectIds = new Set(projects.map(p => p.id));
      const mergedProjects = [...projects];

      manifest.projects.forEach((driveProj: any) => {
        const existingIdx = mergedProjects.findIndex(p => p.id === driveProj.id);
        if (existingIdx === -1) {
          mergedProjects.push(driveProj);
        } else {
          // Merge results
          const existingResults = [...(mergedProjects[existingIdx].results || [])];
          (driveProj.results || []).forEach((driveTrack: any) => {
            const trackIdx = existingResults.findIndex(r => r.id === driveTrack.id);
            if (trackIdx === -1) {
              existingResults.push(driveTrack);
            } else {
              existingResults[trackIdx] = {
                ...existingResults[trackIdx],
                ...driveTrack,
                audioUrl: existingResults[trackIdx].audioUrl || driveTrack.audioUrl
              };
            }
          });
          mergedProjects[existingIdx] = {
            ...mergedProjects[existingIdx],
            ...driveProj,
            results: existingResults
          };
        }
      });

      onUpdateProjects(mergedProjects);
      await refreshStorageStats();

      const successMsg = `✨ Instantly populated ${manifest.totalTracks || 'all'} tracks from your Master Google Drive Hub!`;
      setSyncStatus(successMsg);
      if (onNotification) onNotification(successMsg);
    } catch (err: any) {
      console.error('[Drive Pull Error]:', err);
      setError(err.message || 'Failed to populate from Google Drive Hub');
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * SCAN & RELINK: Automatically searches Google Drive for all user audio files and relinks them
   */
  const handleRelinkFromDrive = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      const token = await onEnsureToken();
      if (!token) throw new Error('Google Sign-in token required');

      setSyncStatus('Scanning your Google Drive for all audio files and matching with studio tracks...');
      const { updatedProjects, relinkedCount, totalDriveAudioFilesFound } = await scanAndRelinkDriveAudio(
        token,
        projects,
        (msg) => setSyncStatus(msg)
      );

      onUpdateProjects(updatedProjects);
      await initOrFetchHub(false);
      await refreshStorageStats();

      const successMsg = `✓ Scan complete! Found ${totalDriveAudioFilesFound} audio files in Google Drive and successfully relinked ${relinkedCount} studio tracks with master audio!`;
      setSyncStatus(successMsg);
      if (onNotification) onNotification(successMsg);
    } catch (err: any) {
      console.error('[Drive Relink Error]:', err);
      setError(err.message || 'Failed to scan and relink audio files from Google Drive');
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * CLEANUP: Purges heavy in-memory/cache base64 strings after confirming files are securely in Drive/Server
   */
  const handlePurgeBloat = async () => {
    setIsPurgingBloat(true);
    setError(null);
    try {
      const { cleanedProjects, purgedCount } = purgeLocalAudioBase64Bloat(projects);
      onUpdateProjects(cleanedProjects);
      await refreshStorageStats();

      const msg = `🧹 Cleaned up ${purgedCount} heavy audio cache payloads! Browser storage freed.`;
      setSyncStatus(msg);
      if (onNotification) onNotification(msg);
    } catch (err: any) {
      setError(err.message || 'Failed to clean local storage bloat');
    } finally {
      setIsPurgingBloat(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[200] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 text-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh] transition-all">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-800 bg-gradient-to-r from-blue-900/40 via-indigo-900/20 to-purple-900/30 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400 shadow-inner">
              <Cloud className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-white">Google Drive Master Studio Hub</h2>
                <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full">
                  Network Drive
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                Centralized cloud directory syncing music, tabs, art & videos across all browsers
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-6 pt-3 gap-2">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'overview'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FolderSync className="w-4 h-4" /> Hub Overview
          </button>
          <button
            onClick={() => setActiveTab('sync')}
            className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'sync'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <RefreshCw className="w-4 h-4" /> Cross-Browser Sync
          </button>
          <button
            onClick={() => setActiveTab('cleanup')}
            className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'cleanup'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trash2 className="w-4 h-4" /> Storage Bloat Cleaner
            {bloatInfo && bloatInfo.totalBloatBytes > 1024 * 1024 * 5 && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            )}
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
          
          {/* Status Message / Error Banner */}
          {(!googleAccessToken || error) && (
            <div className="p-4 bg-blue-600/10 border border-blue-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-blue-200 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <strong className="font-bold text-white block text-sm">Google Drive Authorization Required</strong>
                  <span>{error || 'Connect your Google account to sync lossless WAV masters, album artwork, and project manifests to your Master Studio Hub.'}</span>
                </div>
              </div>
              <button
                onClick={async () => {
                  try {
                    setIsInitializing(true);
                    const freshToken = await onEnsureToken(true);
                    if (freshToken) {
                      setError(null);
                      await initOrFetchHub(false);
                    }
                  } catch (e: any) {
                    setError(e.message || 'Authorization failed');
                  } finally {
                    setIsInitializing(false);
                  }
                }}
                disabled={isInitializing}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold rounded-xl text-xs shrink-0 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
              >
                <RefreshCw className={`w-4 h-4 ${isInitializing ? 'animate-spin' : ''}`} />
                Connect Google Account
              </button>
            </div>
          )}

          {syncStatus && (
            <div className="p-3.5 bg-blue-500/10 border border-blue-500/30 rounded-2xl flex items-center gap-3 text-blue-300 text-xs animate-in fade-in">
              <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
              <div className="font-medium">{syncStatus}</div>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Folder Architecture Map */}
              <div className="bg-slate-950/60 rounded-2xl p-4 border border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-blue-400" /> Google Drive Folder Structure
                  </span>
                  {folderStructure?.rootFolderId && (
                    <a
                      href={`https://drive.google.com/drive/folders/${folderStructure.rootFolderId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      Open in Google Drive <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                      <Music className="w-4 h-4" /> Music & Stems
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-black text-white">{hubStats.musicFilesCount}</span>
                      <span className="text-[10px] text-slate-400">files</span>
                    </div>
                  </div>

                  <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-purple-400 font-bold text-xs">
                      <ImageIcon className="w-4 h-4" /> Cover Artwork
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-black text-white">{hubStats.artFilesCount}</span>
                      <span className="text-[10px] text-slate-400">files</span>
                    </div>
                  </div>

                  <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                      <FileText className="w-4 h-4" /> Sheet Music
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-black text-white">{hubStats.sheetFilesCount}</span>
                      <span className="text-[10px] text-slate-400">tabs</span>
                    </div>
                  </div>

                  <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                      <Video className="w-4 h-4" /> Music Videos
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-xl font-black text-white">{hubStats.videoFilesCount}</span>
                      <span className="text-[10px] text-slate-400">videos</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Connected Account & Manifest Info */}
              <div className="bg-slate-950/60 rounded-2xl p-4 border border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      Master Hub Status
                      <span className="px-1.5 py-0.5 text-[9px] bg-emerald-500/20 text-emerald-300 rounded font-black">
                        LIVE
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Manifest: {hubStats.manifestLastUpdated || 'Ready to create'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => initOrFetchHub(true)}
                  disabled={isInitializing}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isInitializing ? 'animate-spin' : ''}`} />
                  Refresh Hub
                </button>
              </div>

              {/* Key Benefits & Google Picker Direct Action */}
              {onOpenPicker && (
                <div className="p-4 bg-gradient-to-r from-emerald-950/50 via-teal-950/30 to-blue-950/50 border border-emerald-500/30 rounded-2xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-400/30 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-amber-300" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        Official Google Picker
                        <span className="text-[9px] px-2 py-0.5 font-bold uppercase bg-emerald-500/20 text-emerald-300 rounded-full">
                          Cloud Dialog
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Directly select, preview, and import individual audio tracks, stems, and files from any Google Drive folder.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPicker();
                    }}
                    className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer shrink-0"
                  >
                    <FolderSync className="w-4 h-4" />
                    <span>Open Picker</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60 flex items-start gap-2.5">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-200">Instant Cross-Browser Setup:</span>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      Open the app on Safari, Chrome, iOS, or Android; one tap hydrates your entire studio.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60 flex items-start gap-2.5">
                  <Database className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-200">Zero Browser Bloat:</span>
                    <p className="text-slate-400 text-[11px] mt-0.5">
                      Heavy binary audio is safely hosted in Google Drive; your browser cache stays light and fast.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CROSS-BROWSER SYNC */}
          {activeTab === 'sync' && (
            <div className="space-y-5">
              <div className="bg-slate-950/60 rounded-2xl p-5 border border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                  <h3 className="text-sm font-bold text-white">Bi-Directional Master Hub Synchronization</h3>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Transfer full music libraries, high-resolution cover art, generated sheet music tabs, and visualizers between this browser and your central Google Drive Hub.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                  {/* Push to Drive Button */}
                  <button
                    onClick={handlePushAllToDrive}
                    disabled={isSyncing}
                    className="p-4 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 hover:from-blue-500 hover:to-indigo-600 text-white font-bold text-xs flex flex-col items-center justify-center gap-2 transition-all shadow-lg shadow-blue-500/20 cursor-pointer disabled:opacity-50"
                  >
                    <ArrowUpToLine className={`w-5 h-5 ${isSyncing ? 'animate-bounce' : ''}`} />
                    <span>Push Current Studio to Drive Hub</span>
                    <span className="text-[10px] font-normal text-blue-200">
                      Uploads audio, art, and manifest to Google Drive
                    </span>
                  </button>

                  {/* Pull from Drive Button */}
                  <button
                    onClick={handlePullFromDrive}
                    disabled={isSyncing}
                    className="p-4 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold text-xs flex flex-col items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
                  >
                    <ArrowDownToLine className={`w-5 h-5 ${isSyncing ? 'animate-bounce' : ''}`} />
                    <span>Pull & Populate from Drive Hub</span>
                    <span className="text-[10px] font-normal text-emerald-200">
                      Instantly restores all music and projects from Drive
                    </span>
                  </button>
                </div>

                {/* Scan & Relink Button */}
                <div className="pt-2">
                  <button
                    onClick={handleRelinkFromDrive}
                    disabled={isSyncing}
                    className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-between transition-all shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3 text-left">
                      <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-white">
                        <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">Scan & Relink All Google Drive Music</div>
                        <div className="text-[10px] text-emerald-100 font-normal">
                          Searches Google Drive for audio files matching your tracks, downloads master audio, and restores playback instantly
                        </div>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-white/20 hover:bg-white/30 rounded-lg text-[11px] font-bold text-white shrink-0">
                      {isSyncing ? 'Scanning...' : 'Scan & Relink'}
                    </span>
                  </button>
                </div>

                {/* Local Organized ZIP Export Option */}
                <div className="pt-3 border-t border-slate-800/80">
                  <button
                    onClick={handleExportOrganizedZip}
                    disabled={isExportingZip}
                    className="w-full p-4 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-600 hover:to-indigo-600 text-white font-bold text-xs flex items-center justify-between transition-all shadow-lg shadow-purple-500/20 cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3 text-left">
                      <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white">
                        <HardDrive className={`w-5 h-5 ${isExportingZip ? 'animate-spin' : ''}`} />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">Download Complete Studio Library (Organized ZIP)</div>
                        <div className="text-[10px] text-purple-200 font-normal">
                          Converts all songs to 44.1kHz Stereo WAVs (~34MB each), separates into subfolders with art, sheet music & metadata
                        </div>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-white/20 hover:bg-white/30 rounded-lg text-[11px] font-bold text-white shrink-0">
                      {isExportingZip ? 'Exporting...' : 'Export ZIP'}
                    </span>
                  </button>
                  {zipProgress && (
                    <div className="mt-2 text-[11px] text-purple-300 font-medium bg-purple-950/40 p-2.5 rounded-xl border border-purple-800/50">
                      {zipProgress}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: STORAGE BLOAT CLEANER */}
          {activeTab === 'cleanup' && (
            <div className="space-y-5">
              <div className="bg-slate-950/60 rounded-2xl p-5 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-bold text-white">Browser Storage Bloat Analyzer</h3>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-mono bg-amber-500/20 text-amber-300 rounded-full font-bold">
                    {bloatInfo ? bloatInfo.formattedBloat : 'Calculating...'}
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Browsers can run out of memory when holding hundreds of uncompressed raw base64 WAV/audio strings. Once your tracks are synced to Google Drive or the cloud vault, you can safely clean local memory bloat without losing any music playback or song metadata.
                </p>

                <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-200">Local Base64 Audio Cache</div>
                    <div className="text-[11px] text-slate-400">
                      Estimated usage: {bloatInfo?.formattedBloat || '0 B'}
                    </div>
                  </div>
                  <button
                    onClick={handlePurgeBloat}
                    disabled={isPurgingBloat}
                    className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {isPurgingBloat ? 'Purging...' : 'Purge Bloated Memory'}
                  </button>
                </div>

                <div className="flex items-start gap-2 text-[11px] text-slate-400 bg-slate-900/40 p-3 rounded-xl border border-slate-800/60">
                  <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <span>
                    Purging bloat replaces heavy in-memory audio strings with direct cloud streaming endpoints (`/api/vault/audio/*` and Google Drive IDs), making your app run smoothly on low-memory mobile browsers.
                  </span>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between">
          <div className="text-[11px] text-slate-500 font-medium">
            Google Drive API • Scopes: <code className="text-blue-400">drive.file</code>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
