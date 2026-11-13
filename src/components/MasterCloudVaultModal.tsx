import React, { useState, useEffect, useMemo } from 'react';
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
  Info,
  LifeBuoy,
  RotateCcw,
  Download,
  Play,
  Pause,
  Search,
  Clock,
  Archive,
  Flame,
  Sliders,
  Filter,
  Link,
  Layers
} from 'lucide-react';
import { SongResult } from '../../types';
import { TrashTrack } from './LifesaverVaultModal';
import {
  initializeMasterStudioHub,
  uploadJsonManifestToDrive,
  readJsonManifestFromDrive,
  uploadBase64MediaToDrive,
  estimateLocalStorageBloat,
  purgeLocalAudioBase64Bloat,
  DriveFolderStructure
} from '../services/googleDriveHubService';
import { exportSongsAsOrganizedZip, pushCompleteOrganizedLibraryToDrive } from '../services/exportService';
import { DriveFile, DriveImportTarget } from './GoogleDriveFilePickerModal';

export interface MasterCloudVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'vault' | 'trash' | 'drive_sync' | 'drive_import' | 'media_links';
  // Project & Songs
  projects: any[];
  onUpdateProjects?: (updatedProjects: any[]) => void;
  trashTracks?: TrashTrack[];
  onRestoreTrack?: (trackId: string) => void;
  onPermanentDeleteTrack?: (trackId: string) => void;
  onEmptyVault?: () => void;
  onPurge30sBlobs?: () => Promise<void> | void;
  onPurgeBrokenTracks?: () => void;
  onOptimizeMemory?: () => void;
  // Google Drive
  googleAccessToken?: string | null;
  onEnsureToken?: (forceRefresh?: boolean) => Promise<string | null>;
  onImportDriveFile?: (fileId: string, fileName: string, mimeType: string, target: DriveImportTarget) => Promise<void>;
  // Audio playback
  getPlayableAudioUrl?: (url: string | null | undefined, trackId?: string) => string;
  currentlyPlayingId?: string | null;
  onTogglePlay?: (e: React.MouseEvent, trackId: string, audioUrl?: string | null) => void;
  onNotification?: (msg: string) => void;
}

export const MasterCloudVaultModal: React.FC<MasterCloudVaultModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'vault',
  projects = [],
  onUpdateProjects,
  trashTracks = [],
  onRestoreTrack,
  onPermanentDeleteTrack,
  onEmptyVault,
  onPurge30sBlobs,
  onPurgeBrokenTracks,
  onOptimizeMemory,
  googleAccessToken,
  onEnsureToken,
  onImportDriveFile,
  getPlayableAudioUrl = (url) => url || '',
  currentlyPlayingId = null,
  onTogglePlay,
  onNotification
}) => {
  const [activeTab, setActiveTab] = useState<'vault' | 'trash' | 'drive_sync' | 'drive_import'>('vault');

  // Vault / Trash State
  const [searchTerm, setSearchTerm] = useState('');
  const [showConfirmEmpty, setShowConfirmEmpty] = useState(false);
  const [showConfirmPurge30s, setShowConfirmPurge30s] = useState(false);
  const [isPurging30s, setIsPurging30s] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Google Drive State
  const [isInitializingDrive, setIsInitializingDrive] = useState(false);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [folderStructure, setFolderStructure] = useState<DriveFolderStructure | null>(null);
  const [driveStatus, setDriveStatus] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveImportTarget, setDriveImportTarget] = useState<DriveImportTarget>('finisher_stem');
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [isLoadingDriveFiles, setIsLoadingDriveFiles] = useState(false);
  const [importingFileId, setImportingFileId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && initialTab) {
      if (initialTab === 'media_links') setActiveTab('vault');
      else setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  // Flatten all active songs across projects
  const allSongs: SongResult[] = projects.flatMap(p => p.results || []);

  const filteredTrashTracks = (trashTracks || []).filter(t => {
    if (!t) return false;
    const title = (t.title || t.fullPrompt || 'Untitled').toLowerCase();
    const genre = (t.metadata || t.genre || '').toLowerCase();
    return title.includes(searchTerm.toLowerCase()) || genre.includes(searchTerm.toLowerCase());
  });

  // Handler: Purge 30s Blobs
  const handleExecutePurge30s = async () => {
    if (!onPurge30sBlobs) return;
    setIsPurging30s(true);
    try {
      await onPurge30sBlobs();
      setShowConfirmPurge30s(false);
      if (onNotification) onNotification('30-second procedural music blobs purged successfully.');
    } catch (err) {
      console.error('Error purging 30s blobs:', err);
    } finally {
      setIsPurging30s(false);
    }
  };

  // Handler: Optimize Storage
  const handleExecuteOptimize = async () => {
    setIsOptimizing(true);
    try {
      if (onOptimizeMemory) onOptimizeMemory();
      const { cleanedProjects, purgedCount } = purgeLocalAudioBase64Bloat(projects);
      if (onUpdateProjects && cleanedProjects) {
        onUpdateProjects(cleanedProjects);
      }
      if (onNotification) onNotification(`Storage optimized. Cleaned base64 bloat on ${purgedCount} tracks.`);
    } finally {
      setIsOptimizing(false);
    }
  };

  // Handler: Connect and Init Google Drive
  const handleInitGoogleDrive = async () => {
    if (!onEnsureToken) return;
    setIsInitializingDrive(true);
    setDriveError(null);
    try {
      const token = await onEnsureToken();
      if (!token) throw new Error('Could not acquire Google Drive access token.');
      const structure = await initializeMasterStudioHub(token);
      setFolderStructure(structure);
      setDriveStatus('Google Drive Master Studio Hub connected & verified.');
    } catch (err: any) {
      setDriveError(err?.message || 'Failed to initialize Google Drive.');
    } finally {
      setIsInitializingDrive(false);
    }
  };

  // Handler: Push Full Library to Drive
  const handlePushLibraryToDrive = async () => {
    if (!onEnsureToken || projects.length === 0) return;
    setIsSyncingDrive(true);
    setDriveError(null);
    try {
      const token = await onEnsureToken();
      if (!token) throw new Error('Google Drive authorization required.');
      const result = await pushCompleteOrganizedLibraryToDrive(token, projects, (msg, percent) => {
        setDriveStatus(`Syncing to Drive (${percent}%): ${msg}`);
      });
      setDriveStatus(`Sync complete! Uploaded ${result.uploadedAudioCount} audio masters, ${result.uploadedArtCount} art items, and updated cloud manifest.`);
    } catch (err: any) {
      setDriveError(err?.message || 'Drive sync failed.');
    } finally {
      setIsSyncingDrive(false);
    }
  };

  // Handler: Export Local Zip Backup
  const handleExportZipBackup = async () => {
    if (allSongs.length === 0) return;
    try {
      await exportSongsAsOrganizedZip(allSongs, 'RLM_Studio_Master_Backup');
      if (onNotification) onNotification('Full organized studio backup archive downloaded.');
    } catch (err) {
      console.error('Backup download error:', err);
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200] flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      id="master-cloud-vault-modal"
    >
      <div className="bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl max-w-5xl w-full my-auto overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <HardDrive className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-black tracking-tight text-white flex items-center gap-2">
                  Cloud Vault & Storage Center
                </h3>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/40 rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-blue-400" />
                  Master Cloud Vault
                </span>
                <span className="px-2.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-800 rounded-full">
                  {allSongs.length} Active Tracks
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Google Drive synchronization, audio recovery, 30s blob purge, and master zip backups.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-master-vault-btn"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/40 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('vault')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'vault'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            Vault & Maintenance
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('drive_sync')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'drive_sync'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            Google Drive Cloud Sync
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('trash')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'trash'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Trash & Recovery ({trashTracks.length})
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 bg-slate-950/30">
          
          {/* TAB 1: Vault & Maintenance (Includes 30s Blob Purge & Local Storage Cleaners) */}
          {activeTab === 'vault' && (
            <div className="space-y-5">
              {/* Top Action Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 30s Blob Purge Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-rose-950/30 border border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-400">
                    <Flame className="w-4 h-4" />
                    Purge 30s Music Blobs
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Remove stuck or unfinished 30-second placeholder audio clips and optimize generation queues.
                  </p>
                  <button
                    type="button"
                    id="purge-30s-blobs-btn"
                    onClick={() => setShowConfirmPurge30s(true)}
                    disabled={isPurging30s}
                    className="w-full py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-600/40 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isPurging30s ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Flame className="w-3.5 h-3.5" />}
                    <span>Purge 30s Blobs</span>
                  </button>
                </div>

                {/* Storage Memory Optimization */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-blue-950/30 border border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-400">
                    <Database className="w-4 h-4" />
                    Optimize Memory
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Strip bloated inline audio base64 strings from localStorage and consolidate cache in IndexedDB.
                  </p>
                  <button
                    type="button"
                    onClick={handleExecuteOptimize}
                    disabled={isOptimizing}
                    className="w-full py-2 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-600/40 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isOptimizing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    <span>Clean Storage Cache</span>
                  </button>
                </div>

                {/* Download Full Studio Zip Archive */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-emerald-950/30 border border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-400">
                    <Archive className="w-4 h-4" />
                    Download Studio Archive
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Export all {allSongs.length} tracks, cover artwork, and metadata into an organized zip backup.
                  </p>
                  <button
                    type="button"
                    onClick={handleExportZipBackup}
                    className="w-full py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-600/40 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Master Zip</span>
                  </button>
                </div>
              </div>

              {/* Confirmation for 30s Blob Purge */}
              {showConfirmPurge30s && (
                <div className="p-4 bg-rose-950/80 border border-rose-600 rounded-2xl space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center gap-2 text-sm font-black text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-400" />
                    Confirm 30-Second Blob Purge
                  </div>
                  <p className="text-xs text-rose-200/90">
                    This will safely remove 30s clips and temporary procedural placeholders from your project while leaving all master 3-minute songs untouched.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleExecutePurge30s}
                      disabled={isPurging30s}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl cursor-pointer"
                    >
                      {isPurging30s ? 'Purging...' : 'Yes, Purge 30s Blobs'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowConfirmPurge30s(false)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Health Summary */}
              <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  Library Health & Diagnostics
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 uppercase font-mono">Master Tracks</span>
                    <p className="text-base font-black text-white mt-0.5">{allSongs.length}</p>
                  </div>
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 uppercase font-mono">In Trash</span>
                    <p className="text-base font-black text-white mt-0.5">{trashTracks.length}</p>
                  </div>
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 uppercase font-mono">Drive Sync</span>
                    <p className="text-base font-black text-emerald-400 mt-0.5">{googleAccessToken ? 'Ready' : 'Not Linked'}</p>
                  </div>
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 uppercase font-mono">IndexedDB Storage</span>
                    <p className="text-base font-black text-cyan-400 mt-0.5">Active</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Google Drive Cloud Sync */}
          {activeTab === 'drive_sync' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-blue-950/40 border border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-blue-400" />
                      Google Drive Master Studio Hub
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Automatically sync audio masters, artwork, sheet music, and metadata into Google Drive folders.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleInitGoogleDrive}
                      disabled={isInitializingDrive}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/20"
                    >
                      {isInitializingDrive ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FolderSync className="w-3.5 h-3.5" />}
                      <span>Initialize Drive Hub</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePushLibraryToDrive}
                      disabled={isSyncingDrive || allSongs.length === 0}
                      className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
                    >
                      {isSyncingDrive ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ArrowUpToLine className="w-3.5 h-3.5" />}
                      <span>Sync All Tracks to Drive</span>
                    </button>
                  </div>
                </div>

                {driveStatus && (
                  <div className="p-3 bg-blue-950/60 border border-blue-600/40 rounded-xl text-xs text-blue-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{driveStatus}</span>
                  </div>
                )}

                {driveError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-xl text-xs text-rose-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{driveError}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Trash & Recovery */}
          {activeTab === 'trash' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Search trash by title or genre..."
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {trashTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowConfirmEmpty(true)}
                    className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-600/40 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Empty Vault Trash</span>
                  </button>
                )}
              </div>

              {showConfirmEmpty && (
                <div className="p-4 bg-rose-950/90 border border-rose-600 rounded-2xl space-y-2 text-xs">
                  <p className="font-bold text-rose-200">Permanently empty all {trashTracks.length} deleted tracks?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (onEmptyVault) onEmptyVault();
                        setShowConfirmEmpty(false);
                      }}
                      className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
                    >
                      Yes, Empty Trash
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowConfirmEmpty(false)}
                      className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {filteredTrashTracks.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-800 rounded-2xl space-y-2">
                  <LifeBuoy className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-xs text-slate-400 font-medium">Vault Trash is empty.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-1">
                  {filteredTrashTracks.map(track => {
                    const isPlaying = currentlyPlayingId === track.id;
                    return (
                      <div
                        key={track.id}
                        className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 flex items-center justify-between text-xs gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {onTogglePlay && (
                            <button
                              type="button"
                              onClick={(e) => onTogglePlay(e, track.id, track.audioUrl || getPlayableAudioUrl(track.audioUrl, track.id))}
                              className="p-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg shrink-0 cursor-pointer"
                            >
                              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            </button>
                          )}
                          <div className="min-w-0">
                            <h5 className="font-bold text-white truncate">{track.title || 'Untitled Composition'}</h5>
                            <p className="text-[10px] text-slate-400 truncate">{track.metadata || track.genre || 'Master Track'}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {onRestoreTrack && (
                            <button
                              type="button"
                              onClick={() => onRestoreTrack(track.id)}
                              className="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-600/40 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restore</span>
                            </button>
                          )}
                          {onPermanentDeleteTrack && (
                            <button
                              type="button"
                              onClick={() => onPermanentDeleteTrack(track.id)}
                              className="p-1.5 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 rounded-lg transition-all cursor-pointer"
                              title="Delete Permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
