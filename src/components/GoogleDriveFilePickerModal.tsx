import React, { useState, useEffect } from 'react';
import { Globe, X, Search, RefreshCw, Music, HardDrive, Filter, CheckCircle2, AlertCircle, ArrowDownToLine, Layers, Mic, AudioWaveform, FileAudio, Sparkles, ExternalLink } from 'lucide-react';
import { showGooglePicker, GooglePickerDoc } from '../services/googlePickerService';

export type DriveImportTarget = 'finisher_stem' | 'voice_train' | 'rvc_upload' | 'audio_storage';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: number;
  webViewLink?: string;
  createdTime?: string;
}

export interface GoogleDriveFilePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportFile: (fileId: string, fileName: string, mimeType: string, target: DriveImportTarget) => Promise<void>;
  defaultTarget?: DriveImportTarget;
  googleAccessToken: string | null;
  onEnsureToken: (forceRefresh?: boolean) => Promise<string | null>;
}

export const GoogleDriveFilePickerModal: React.FC<GoogleDriveFilePickerModalProps> = ({
  isOpen,
  onClose,
  onImportFile,
  defaultTarget = 'finisher_stem',
  googleAccessToken,
  onEnsureToken
}) => {
  const [target, setTarget] = useState<DriveImportTarget>(defaultTarget);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'wav' | 'mp3' | 'stem'>('all');
  const [folderInput, setFolderInput] = useState<string>('https://drive.google.com/drive/folders/1v1TUCmCKHPu1fKg50iiBKP1qPTFce_QD?usp=drive_link');
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number; status: string } | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [importingFileId, setImportingFileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultTarget) {
      setTarget(defaultTarget);
    }
  }, [defaultTarget]);

  useEffect(() => {
    if (isOpen) {
      fetchDriveFiles(false);
    }
  }, [isOpen]);

  const extractFolderId = (input: string): string | null => {
    if (!input) return null;
    const clean = input.trim();
    if (clean.includes('/folders/')) {
      const after = clean.split('/folders/')[1];
      return after.split('?')[0].split('/')[0];
    }
    if (/^[a-zA-Z0-9_-]{20,}$/.test(clean)) {
      return clean;
    }
    return null;
  };

  const fetchDriveFiles = async (forceReauth: boolean = false, overrideFolderInput?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const token = await onEnsureToken(forceReauth);
      if (!token) {
        setError("Google authentication required. Please connect your Google account.");
        setIsLoading(false);
        return;
      }

      const rawFolder = overrideFolderInput !== undefined ? overrideFolderInput : folderInput;
      const parsedFolderId = extractFolderId(rawFolder);

      let queryStr = "mimeType contains 'audio/' or mimeType = 'application/octet-stream'";
      if (parsedFolderId) {
        queryStr = `'${parsedFolderId}' in parents and (mimeType contains 'audio/' or mimeType = 'application/octet-stream' or mimeType contains 'video/' or mimeType = 'application/vnd.google-apps.folder')`;
      }

      let q = encodeURIComponent(queryStr);
      let allFiles: DriveFile[] = [];
      let pageToken = '';
      let fetchCount = 0;

      do {
        fetchCount++;
        const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
        const fetchUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,size,webViewLink,createdTime)&orderBy=createdTime desc${pageParam}`;
        
        let response = await fetch(fetchUrl, { headers: { Authorization: `Bearer ${token}` } });

        // Fallback on first page if specific parent query returns no access or empty
        if (!response.ok && parsedFolderId && fetchCount === 1) {
          const fallbackQ = encodeURIComponent("mimeType contains 'audio/' or mimeType = 'application/octet-stream'");
          response = await fetch(
            `https://www.googleapis.com/drive/v3/files?q=${fallbackQ}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,size,webViewLink,createdTime)&orderBy=createdTime desc`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
        }

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          const errMsg = errData.error?.message || '';
          if (response.status === 401 || errMsg.includes('invalid authentication credentials') || errMsg.includes('Invalid Credentials')) {
            try {
              sessionStorage.removeItem('lyria_googleAccessToken');
            } catch {}
            throw new Error("Google Drive authorization expired. Please connect your Google account.");
          }
          if (allFiles.length > 0) break; // If we already got some files, don't fail completely
          throw new Error(errMsg || `Google Drive API error (${response.status})`);
        }

        const data = await response.json();
        if (data.files && data.files.length > 0) {
          allFiles = [...allFiles, ...data.files];
        }
        pageToken = data.nextPageToken || '';
      } while (pageToken);

      setFiles(allFiles);
    } catch (err: any) {
      console.warn("Google Drive fetch notice:", err);
      setError(err.message || "Failed to fetch files from Google Drive");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBatchImportFolder = async () => {
    if (!files || files.length === 0) {
      alert("No audio files found in this folder to import.");
      return;
    }
    const audioFiles = files.filter(f => !f.mimeType.includes('folder'));
    if (audioFiles.length === 0) {
      alert("No audio files found in folder.");
      return;
    }

    setError(null);
    setBatchProgress({ current: 0, total: audioFiles.length, status: 'Initializing batch transcode...' });

    let successCount = 0;
    for (let i = 0; i < audioFiles.length; i++) {
      const file = audioFiles[i];
      setBatchProgress({
        current: i + 1,
        total: audioFiles.length,
        status: `Downloading & Transcoding track ${i + 1}/${audioFiles.length}: ${file.name}...`
      });
      try {
        await onImportFile(file.id, file.name, file.mimeType, target);
        successCount++;
      } catch (err: any) {
        console.warn(`Error importing track ${file.name}:`, err);
      }
    }

    setBatchProgress(null);
    alert(`✅ Successfully imported and transcoded ${successCount} of ${audioFiles.length} songs into standard 44.1kHz Broadcast WAV format!`);
    onClose();
  };

  const [isLaunchingPicker, setIsLaunchingPicker] = useState(false);

  const handleLaunchNativePicker = async () => {
    setIsLaunchingPicker(true);
    setError(null);
    try {
      const token = await onEnsureToken();
      if (!token) {
        setError("Google authentication required. Please connect your Google account.");
        setIsLaunchingPicker(false);
        return;
      }
      await showGooglePicker({
        accessToken: token,
        title: 'Select Audio or Files from Google Drive',
        multiselect: false,
        viewMode: 'audio',
        onPick: async (docs: GooglePickerDoc[]) => {
          if (docs.length > 0) {
            const doc = docs[0];
            await handleSelectFile({
              id: doc.id,
              name: doc.name,
              mimeType: doc.mimeType
            });
          }
        },
        onError: (err) => {
          setError(err.message || 'Failed to open Google Picker');
        }
      });
    } catch (err: any) {
      setError(err.message || 'Failed to launch Google Picker');
    } finally {
      setIsLaunchingPicker(false);
    }
  };

  const handleSelectFile = async (file: DriveFile) => {
    setImportingFileId(file.id);
    setError(null);
    try {
      await onImportFile(file.id, file.name, file.mimeType, target);
      onClose();
    } catch (err: any) {
      console.error("Error importing file:", err);
      setError(err.message || "Failed to import selected file");
    } finally {
      setImportingFileId(null);
    }
  };

  if (!isOpen) return null;

  const filteredFiles = files.filter(f => {
    const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (filterType === 'wav') return f.name.toLowerCase().endsWith('.wav');
    if (filterType === 'mp3') return f.name.toLowerCase().endsWith('.mp3');
    if (filterType === 'stem') {
      const name = f.name.toLowerCase();
      return name.includes('stem') || name.includes('vocal') || name.includes('drum') || name.includes('bass') || name.includes('guitar');
    }
    return true;
  });

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[200] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-slate-800 max-w-xl w-full overflow-hidden flex flex-col max-h-[85vh] transition-all">
        {/* Header */}
        <div className="p-5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center shadow-inner">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Google Drive Picker
                <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-full">
                  Live API
                </span>
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 font-medium">
                Select audio files directly from your cloud drive
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Official Google Picker Banner Action */}
        <div className="p-4 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-blue-500/15 border-b border-emerald-500/20 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
            </div>
            <div>
              <div className="text-xs font-black text-gray-900 dark:text-white flex items-center gap-2">
                Native Google Picker
                <span className="text-[9px] px-2 py-0.5 font-bold uppercase bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-full">
                  Official Dialog
                </span>
              </div>
              <div className="text-[11px] text-gray-600 dark:text-slate-300">
                Browse all folders, shared drives, and audio files with the Google cloud dialog
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLaunchNativePicker}
            disabled={isLaunchingPicker}
            id="btn-launch-google-picker"
            className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white text-xs font-black rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 disabled:opacity-50"
          >
            {isLaunchingPicker ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Opening Picker...</span>
              </>
            ) : (
              <>
                <Globe className="w-4 h-4" />
                <span>Open Google Picker</span>
              </>
            )}
          </button>
        </div>

        {/* Auto Transcoder Notice */}
        <div className="px-4 py-2 bg-indigo-500/10 border-b border-indigo-500/20 flex items-center gap-2 text-[11px] text-indigo-700 dark:text-indigo-300 font-medium">
          <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>
            <strong>Auto Broadcast WAV Transcoder Active:</strong> All imported Google Drive audio files (M4A, AAC, MP3, OGG, WMA) are automatically converted into 44.1kHz Broadcast WAV for 100% smooth playback.
          </span>
        </div>

        {/* Target Destination selector */}
        <div className="px-5 py-3 bg-gray-50/80 dark:bg-slate-800/50 border-b border-gray-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-slate-400 mr-1 flex items-center gap-1">
            <HardDrive className="w-3 h-3" /> Target:
          </span>
          
          <button
            type="button"
            onClick={() => setTarget('finisher_stem')}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              target === 'finisher_stem'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700'
            }`}
          >
            <Layers className="w-3 h-3" /> Stem Mixer
          </button>

          <button
            type="button"
            onClick={() => setTarget('audio_storage')}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              target === 'audio_storage'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700'
            }`}
          >
            <FileAudio className="w-3 h-3" /> Track Library
          </button>

          <button
            type="button"
            onClick={() => setTarget('voice_train')}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              target === 'voice_train'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700'
            }`}
          >
            <Mic className="w-3 h-3" /> Voice Trainer
          </button>

          <button
            type="button"
            onClick={() => setTarget('rvc_upload')}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              target === 'rvc_upload'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700'
            }`}
          >
            <AudioWaveform className="w-3 h-3" /> RVC Transform
          </button>
        </div>

        {/* Folder URL / ID Direct Input Bar */}
        <div className="px-5 pt-3 pb-2 flex flex-col gap-1.5 bg-emerald-500/5 border-b border-emerald-500/10">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-emerald-500" /> Google Drive Folder URL / ID:
            </span>
            {files.length > 0 && (
              <button
                type="button"
                onClick={handleBatchImportFolder}
                disabled={!!batchProgress || isLoading}
                className="px-3 py-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-[11px] font-black rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                <span>Batch Import & Transcode All ({files.length})</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Paste folder link or ID (e.g. 1v1TUCmCKHPu1fKg50iiBKP1qPTFce_QD)..."
              value={folderInput}
              onChange={(e) => setFolderInput(e.target.value)}
              className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-emerald-500/30 rounded-xl text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
            <button
              type="button"
              onClick={() => fetchDriveFiles(false, folderInput)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1 transition-all cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Fetch Folder</span>
            </button>
          </div>
        </div>

        {batchProgress && (
          <div className="mx-5 my-2 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-3">
            <RefreshCw className="w-5 h-5 text-emerald-500 animate-spin shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                Converting {batchProgress.current} of {batchProgress.total} tracks into Broadcast WAV
              </div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 truncate">
                {batchProgress.status}
              </div>
            </div>
          </div>
        )}

        {/* Search & Filter bar */}
        <div className="px-5 pt-4 pb-2 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Search files in Google Drive..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          </div>

          <div className="flex items-center gap-1 bg-gray-50 dark:bg-slate-800 p-1 rounded-xl border border-gray-200 dark:border-slate-700">
            <Filter className="w-3.5 h-3.5 text-gray-400 ml-1.5 mr-0.5" />
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                filterType === 'all'
                  ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-gray-500 dark:text-slate-400'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilterType('wav')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                filterType === 'wav'
                  ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-gray-500 dark:text-slate-400'
              }`}
            >
              WAV
            </button>
            <button
              type="button"
              onClick={() => setFilterType('mp3')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                filterType === 'mp3'
                  ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-gray-500 dark:text-slate-400'
              }`}
            >
              MP3
            </button>
          </div>
        </div>

        {/* Error notification if any */}
        {error && (
          <div className="mx-5 my-2 p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-xl flex items-center justify-between gap-2 text-rose-700 dark:text-rose-300 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span className="text-[11px] font-medium">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchDriveFiles(true)}
              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded-lg shrink-0 transition-colors cursor-pointer"
            >
              Connect
            </button>
          </div>
        )}

        {/* Modal File List */}
        <div className="p-5 flex-1 overflow-y-auto min-h-[280px] flex flex-col space-y-2">
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 space-y-3">
              <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
              <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">
                Fetching audio files from Google Drive...
              </p>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-3">
              <div className="w-12 h-12 bg-gray-100 dark:bg-slate-800 rounded-full flex items-center justify-center text-gray-400">
                <Music className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-700 dark:text-slate-300">
                  {searchQuery ? 'No matching audio files found' : 'No audio files in Google Drive'}
                </p>
                <p className="text-[10px] text-gray-400 dark:text-slate-500 max-w-[260px] mx-auto mt-1">
                  Upload .mp3 or .wav files to your Google Drive account, then click Refresh.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fetchDriveFiles(false)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider rounded-xl shadow-sm transition-all cursor-pointer"
              >
                Refresh List
              </button>
            </div>
          ) : (
            filteredFiles.map((file) => {
              const isImportingThis = importingFileId === file.id;
              const formatExt = file.name.split('.').pop()?.toUpperCase() || 'AUDIO';
              const sizeMB = file.size ? (file.size / (1024 * 1024)).toFixed(2) + ' MB' : 'Unknown size';

              return (
                <div
                  key={file.id}
                  className="p-3.5 bg-gray-50 dark:bg-slate-800/80 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 border border-gray-200/80 dark:border-slate-700 hover:border-emerald-300 rounded-2xl flex items-center justify-between transition-all group"
                >
                  <div className="flex items-center gap-3.5 min-w-0 pr-3">
                    <div className="w-9 h-9 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Music className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-800 dark:text-slate-200 truncate group-hover:text-emerald-800 dark:group-hover:text-emerald-300">
                        {file.name}
                      </p>
                      <p className="text-[10px] text-gray-400 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatExt}</span>
                        <span>•</span>
                        <span>{sizeMB}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isImportingThis}
                    onClick={() => handleSelectFile(file)}
                    className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white text-[11px] font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer flex-shrink-0"
                  >
                    {isImportingThis ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Importing...</span>
                      </>
                    ) : (
                      <>
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                        <span>Import</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-gray-50/80 dark:bg-slate-800/80 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[10px] text-gray-400 dark:text-slate-500 font-medium flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Connected to Google Workspace Drive
          </span>
          <button
            type="button"
            onClick={() => fetchDriveFiles(false)}
            className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Refresh Drive
          </button>
        </div>
      </div>
    </div>
  );
};
