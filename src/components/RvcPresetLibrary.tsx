import React, { useState, useEffect } from 'react';
import { 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../services/firebaseService';
import { 
  Sparkles, 
  Sliders, 
  Check, 
  Trash2, 
  Save, 
  FolderHeart, 
  ShieldAlert, 
  CircleDot, 
  RefreshCw,
  Info
} from 'lucide-react';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMessage = error instanceof Error ? error.message : String(error);
  if (errMessage.includes('resource-exhausted') || errMessage.includes('Quota') || errMessage.includes('exhausted')) {
    console.warn('[RvcPresetLibrary] Firestore Quota limit reached.');
    return;
  }
  const errInfo: FirestoreErrorInfo = {
    error: errMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface RvcPresetItem {
  id: string;
  name: string;
  pitchShift: number;
  indexRate: number;
  filterRadius: number;
  protectVoiceless: number;
  modelUrl: string;
  indexUrl: string;
  apiMode: string;
  createdAt: any;
}

interface RvcPresetLibraryProps {
  userId: string | null | undefined;
  currentSettings: {
    pitchShift: number;
    indexRate: number;
    filterRadius: number;
    protectVoiceless: number;
    modelUrl: string;
    indexUrl: string;
    apiMode: string;
  };
  onLoadPreset: (preset: {
    pitchShift: number;
    indexRate: number;
    filterRadius: number;
    protectVoiceless: number;
    modelUrl: string;
    indexUrl: string;
    apiMode: string;
  }) => void;
}

export const RvcPresetLibrary: React.FC<RvcPresetLibraryProps> = ({
  userId,
  currentSettings,
  onLoadPreset,
}) => {
  const [presets, setPresets] = useState<RvcPresetItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch presets from Firestore
  const fetchPresets = async () => {
    if (!userId) return;
    setIsLoading(true);
    setErrorMsg('');
    if (localStorage.getItem('lyria_firestore_quota_date') === new Date().toDateString()) {
      setIsLoading(false);
      return;
    }
    const path = `users/${userId}/rvc_presets`;
    try {
      const q = query(
        collection(db, 'users', userId, 'rvc_presets'),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const loadedPresets: RvcPresetItem[] = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        loadedPresets.push({
          id: docSnap.id,
          name: data.name || 'Unnamed Preset',
          pitchShift: typeof data.pitchShift === 'number' ? data.pitchShift : 0,
          indexRate: typeof data.indexRate === 'number' ? data.indexRate : 0.75,
          filterRadius: typeof data.filterRadius === 'number' ? data.filterRadius : 3,
          protectVoiceless: typeof data.protectVoiceless === 'number' ? data.protectVoiceless : 0.33,
          modelUrl: data.modelUrl || '',
          indexUrl: data.indexUrl || '',
          apiMode: data.apiMode || 'replicate',
          createdAt: data.createdAt,
        });
      });
      setPresets(loadedPresets);
    } catch (err: any) {
      if (String(err).includes('resource-exhausted') || String(err).includes('Quota')) {
        try { localStorage.setItem('lyria_firestore_quota_date', new Date().toDateString()); } catch {}
      }
      console.error("Failed to fetch presets:", err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (jsonErr: any) {
        setErrorMsg('Could not fetch presets. Check your authorization and database permissions.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchPresets();
    } else {
      setPresets([]);
    }
  }, [userId]);

  // Save current settings as a new preset
  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      setErrorMsg('You must be signed in to save custom profiles.');
      return;
    }

    const trimmedName = presetName.trim();
    if (!trimmedName) {
      setErrorMsg('Please specify a preset name.');
      return;
    }

    if (trimmedName.length > 50) {
      setErrorMsg('Preset name is too long (maximum 50 characters).');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    const path = `users/${userId}/rvc_presets`;
    const isQuota = localStorage.getItem('lyria_firestore_quota_date') === new Date().toDateString();

    const localPreset: RvcPresetItem = {
      id: `local_${Date.now()}`,
      name: trimmedName,
      pitchShift: currentSettings.pitchShift,
      indexRate: currentSettings.indexRate,
      filterRadius: currentSettings.filterRadius,
      protectVoiceless: currentSettings.protectVoiceless,
      modelUrl: currentSettings.modelUrl,
      indexUrl: currentSettings.indexUrl,
      apiMode: currentSettings.apiMode,
      createdAt: new Date().toISOString(),
    };

    if (isQuota) {
      setPresets(prev => [localPreset, ...prev]);
      setPresetName('');
      setSuccessMsg(`Preset "${trimmedName}" saved locally!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      setIsSaving(false);
      return;
    }

    try {
      const newPreset = {
        name: trimmedName,
        pitchShift: currentSettings.pitchShift,
        indexRate: currentSettings.indexRate,
        filterRadius: currentSettings.filterRadius,
        protectVoiceless: currentSettings.protectVoiceless,
        modelUrl: currentSettings.modelUrl,
        indexUrl: currentSettings.indexUrl,
        apiMode: currentSettings.apiMode,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'users', userId, 'rvc_presets'), newPreset);
      setPresetName('');
      setSuccessMsg(`Preset "${trimmedName}" saved successfully!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      await fetchPresets();
    } catch (err: any) {
      if (String(err).includes('resource-exhausted') || String(err).includes('Quota')) {
        try { localStorage.setItem('lyria_firestore_quota_date', new Date().toDateString()); } catch {}
      }
      console.error("Failed to save preset:", err);
      setPresets(prev => [localPreset, ...prev]);
      setPresetName('');
      setSuccessMsg(`Preset "${trimmedName}" saved locally!`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  // Delete a saved preset
  const handleDeletePreset = async (presetId: string, name: string) => {
    if (!userId) return;
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) {
      return;
    }

    const isQuota = localStorage.getItem('lyria_firestore_quota_date') === new Date().toDateString();
    if (isQuota || presetId.startsWith('local_')) {
      setPresets(prev => prev.filter(p => p.id !== presetId));
      setSuccessMsg(`Deleted "${name}"`);
      setTimeout(() => setSuccessMsg(''), 3000);
      return;
    }

    const path = `users/${userId}/rvc_presets/${presetId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'rvc_presets', presetId));
      setSuccessMsg(`Deleted "${name}"`);
      setTimeout(() => setSuccessMsg(''), 3000);
      await fetchPresets();
    } catch (err: any) {
      if (String(err).includes('resource-exhausted') || String(err).includes('Quota')) {
        try { localStorage.setItem('lyria_firestore_quota_date', new Date().toDateString()); } catch {}
      }
      console.error("Failed to delete preset:", err);
      setPresets(prev => prev.filter(p => p.id !== presetId));
      setSuccessMsg(`Deleted "${name}"`);
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  };

  return (
    <div className="bg-white rounded-[32px] border border-gray-150 p-6 space-y-6" id="rvc-preset-library">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-gray-100">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <FolderHeart className="w-4 h-4 text-rose-500" />
            Cloud Preset Library
          </h4>
          <p className="text-[11px] text-gray-500 mt-0.5 font-sans">
            Save and reload your exact pitch tuning, feature indexes, filter ranges, and weight files directly from your cloud profile.
          </p>
        </div>
        {userId && (
          <button 
            type="button"
            onClick={fetchPresets}
            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-400 hover:text-gray-700 transition-all flex items-center gap-1 cursor-pointer self-start md:self-center"
            title="Refresh library"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-rose-500' : ''}`} />
            <span className="text-[9px] font-bold uppercase tracking-wider px-1">Sync</span>
          </button>
        )}
      </div>

      {!userId ? (
        <div className="bg-rose-50/30 border border-rose-100 p-6 rounded-2xl text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
          <div className="space-y-1">
            <h5 className="text-xs font-bold text-gray-800">Authentication Required</h5>
            <p className="text-[10px] text-gray-500 leading-normal max-w-sm mx-auto font-sans">
              Please sign in using your Google account at the top of the interface to unlock personal cloud storage and preset capabilities.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6 text-left">
          {/* Notification Messages */}
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 text-xs font-medium flex items-start gap-2 animate-in slide-in-from-top-2 duration-250">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-sans">{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-150 rounded-xl text-emerald-600 text-xs font-medium flex items-start gap-2 animate-in slide-in-from-top-2 duration-250">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-sans">{successMsg}</span>
            </div>
          )}

          {/* Save New Preset Form */}
          <form onSubmit={handleSavePreset} className="bg-slate-50 border border-slate-200/60 p-5 rounded-2xl space-y-4">
            <div className="flex items-center gap-2">
              <Save className="w-4 h-4 text-rose-500" />
              <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-800">Save Current Configuration</h5>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
              <div className="md:col-span-8 space-y-1.5">
                <label className="text-[9.5px] font-bold uppercase tracking-wider text-gray-400 font-sans">
                  Vocal Profile Name
                </label>
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => {
                    setPresetName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="e.g. Dreamy High Soprano, Smooth Jazz Dante"
                  className="w-full px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-sans focus:outline-none focus:ring-1 focus:ring-rose-500 focus:border-rose-500 transition-all font-medium"
                />
              </div>
              <div className="md:col-span-4">
                <button
                  type="submit"
                  disabled={isSaving || !presetName.trim()}
                  className="w-full px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-gray-300 text-white text-xs font-extrabold uppercase tracking-widest rounded-xl transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Settings</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Parameter summary preview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-3 rounded-xl border border-slate-150/80 text-[10px] font-mono">
              <div className="flex flex-col gap-0.5">
                <span className="text-gray-400 uppercase tracking-wide font-sans text-[8.5px]">Transpose</span>
                <span className="font-bold text-rose-600">{currentSettings.pitchShift > 0 ? `+${currentSettings.pitchShift}` : currentSettings.pitchShift} semitones</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-gray-400 uppercase tracking-wide font-sans text-[8.5px]">Index Rate</span>
                <span className="font-bold text-rose-600">{(currentSettings.indexRate * 100).toFixed(0)}%</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-gray-400 uppercase tracking-wide font-sans text-[8.5px]">Filter Radius</span>
                <span className="font-bold text-rose-600">{currentSettings.filterRadius} px</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-gray-400 uppercase tracking-wide font-sans text-[8.5px]">API Pipeline</span>
                <span className="font-bold text-rose-600 capitalize">{currentSettings.apiMode}</span>
              </div>
            </div>
          </form>

          {/* Preset list */}
          <div className="space-y-3">
            <h5 className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5 font-sans">
              <CircleDot className="w-3.5 h-3.5 text-rose-500" />
              Your Saved Custom Profiles ({presets.length})
            </h5>

            {isLoading ? (
              <div className="text-center py-10 bg-slate-50 border border-dashed border-gray-200 rounded-2xl space-y-2">
                <RefreshCw className="w-6 h-6 animate-spin text-rose-500 mx-auto" />
                <p className="text-xs text-gray-400 font-sans font-medium">Synchronizing cloud library...</p>
              </div>
            ) : presets.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 border border-dashed border-gray-200 rounded-2xl text-xs text-gray-400 font-medium font-sans">
                You haven't saved any voice presets yet. Configure the sliders and weights above to save your first profile!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {presets.map((preset) => {
                  const matchesCurrent = 
                    preset.pitchShift === currentSettings.pitchShift &&
                    preset.indexRate === currentSettings.indexRate &&
                    preset.filterRadius === currentSettings.filterRadius &&
                    preset.modelUrl === currentSettings.modelUrl &&
                    preset.indexUrl === currentSettings.indexUrl &&
                    preset.apiMode === currentSettings.apiMode;

                  return (
                    <div
                      key={preset.id}
                      className={`border rounded-2xl p-4 flex flex-col justify-between transition-all relative ${
                        matchesCurrent
                          ? 'border-rose-500 bg-rose-50/10 shadow-xs'
                          : 'border-gray-150 hover:border-rose-300 bg-white hover:shadow-sm'
                      }`}
                    >
                      {/* Current settings match tag */}
                      {matchesCurrent && (
                        <span className="absolute top-3 right-3 px-1.5 py-0.5 bg-rose-600 text-white text-[8px] font-extrabold uppercase tracking-wider rounded flex items-center gap-1">
                          <Check className="w-2.5 h-2.5" />
                          ACTIVE PROFILE
                        </span>
                      )}

                      <div className="space-y-3">
                        <div className="space-y-0.5">
                          <h6 className="text-xs font-bold text-gray-900 truncate pr-16">{preset.name}</h6>
                          <span className="text-[8.5px] font-mono text-gray-400 capitalize">Mode: {preset.apiMode}</span>
                        </div>

                        {/* Parameter Grid */}
                        <div className="grid grid-cols-3 gap-1.5 bg-gray-50/50 p-2 rounded-xl text-[9px] font-mono">
                          <div className="text-center">
                            <div className="text-gray-400 font-sans text-[8px] uppercase">Pitch</div>
                            <div className="font-extrabold text-rose-600">{preset.pitchShift > 0 ? `+${preset.pitchShift}` : preset.pitchShift}st</div>
                          </div>
                          <div className="text-center border-x border-gray-150">
                            <div className="text-gray-400 font-sans text-[8px] uppercase">Index</div>
                            <div className="font-extrabold text-rose-600">{(preset.indexRate * 100).toFixed(0)}%</div>
                          </div>
                          <div className="text-center">
                            <div className="text-gray-400 font-sans text-[8px] uppercase">Filter</div>
                            <div className="font-extrabold text-rose-600">{preset.filterRadius}px</div>
                          </div>
                        </div>

                        {/* File details */}
                        <div className="space-y-1 text-[9px] text-gray-500 max-w-full font-mono bg-slate-50 p-2 rounded-lg border border-gray-150/40">
                          <div className="truncate" title={preset.modelUrl}>
                            <strong className="font-sans text-gray-400">Weights:</strong> {preset.modelUrl ? preset.modelUrl.substring(preset.modelUrl.lastIndexOf('/') + 1) : 'No weights URL'}
                          </div>
                          <div className="truncate" title={preset.indexUrl}>
                            <strong className="font-sans text-gray-400">Index:</strong> {preset.indexUrl ? preset.indexUrl.substring(preset.indexUrl.lastIndexOf('/') + 1) : 'No index URL'}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleDeletePreset(preset.id, preset.name)}
                          className="p-1.5 bg-red-50 hover:bg-red-100 text-red-500 rounded-lg transition-colors cursor-pointer flex items-center justify-center"
                          title="Delete preset profile"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onLoadPreset({
                              pitchShift: preset.pitchShift,
                              indexRate: preset.indexRate,
                              filterRadius: preset.filterRadius,
                              protectVoiceless: preset.protectVoiceless,
                              modelUrl: preset.modelUrl,
                              indexUrl: preset.indexUrl,
                              apiMode: preset.apiMode,
                            });
                          }}
                          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-[9px] font-extrabold uppercase tracking-widest transition-all cursor-pointer ${
                            matchesCurrent
                              ? 'bg-rose-50 text-rose-500 border border-rose-200 cursor-default'
                              : 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs active:scale-95'
                          }`}
                          disabled={matchesCurrent}
                        >
                          <span>Apply Preset</span>
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
