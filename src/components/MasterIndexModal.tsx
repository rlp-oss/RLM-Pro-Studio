import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Database,
  Sparkles,
  Zap,
  Search,
  Filter,
  DollarSign,
  Play,
  ArrowRight,
  Plus,
  Download,
  Upload,
  CheckCircle2,
  ShieldCheck,
  Music,
  Sliders,
  Layers,
  Radio,
  BookOpen,
  RefreshCw,
  Cpu,
  Flame,
  Award,
  Trash2,
  HardDrive,
  Check,
  AlertCircle,
  FileJson,
  FolderSync
} from 'lucide-react';
import {
  MasterIndexItem,
  MasterIndexMetrics,
  getMasterIndexCatalog,
  getMasterIndexMetrics,
  saveMasterIndexMetrics,
  recordMasterIndexDraw,
  addCustomMasterIndexItem,
  removeSongFromIndex,
  getMasterIndexStorageStats,
  getMasterIndexAutoSyncSetting,
  setMasterIndexAutoSyncSetting,
  pruneOrphanedIndexItems,
  resetMasterIndexToDefault
} from '../services/masterIndexService';

interface MasterIndexModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyBlueprint: (item: MasterIndexItem) => void;
  onOpenCostMeter?: () => void;
  projects?: any[];
}

export const MasterIndexModal: React.FC<MasterIndexModalProps> = ({
  isOpen,
  onClose,
  onApplyBlueprint,
  onOpenCostMeter,
  projects = []
}) => {
  const [activeMainTab, setActiveMainTab] = useState<'catalog' | 'data_management'>('catalog');
  const [catalog, setCatalog] = useState<MasterIndexItem[]>([]);
  const [metrics, setMetrics] = useState<MasterIndexMetrics>(getMasterIndexMetrics());
  const [storageStats, setStorageStats] = useState(getMasterIndexStorageStats());
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(getMasterIndexAutoSyncSetting());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedItem, setSelectedItem] = useState<MasterIndexItem | null>(null);
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Custom blueprint form state
  const [customName, setCustomName] = useState('');
  const [customGenre, setCustomGenre] = useState('Alternative Rock');
  const [customSubgenre, setCustomSubgenre] = useState('Indie Rock');
  const [customBpm, setCustomBpm] = useState(120);
  const [customKey, setCustomKey] = useState('A minor');
  const [customMood, setCustomMood] = useState('Atmospheric & Driving');
  const [customPrompt, setCustomPrompt] = useState('');
  const [customInstruments, setCustomInstruments] = useState('Electric Guitar, Bass, Drum Kit, Synth Pad');
  const [customVocalStyle, setCustomVocalStyle] = useState('Emotive Tenor Lead');
  const [customVocalGender, setCustomVocalGender] = useState<'Male' | 'Female' | 'Duet' | 'Group' | 'Instrumental'>('Male');
  const [customLyrics, setCustomLyrics] = useState('');
  const [customBandName, setCustomBandName] = useState('');

  const refreshState = () => {
    const items = getMasterIndexCatalog();
    setCatalog(items);
    setMetrics(getMasterIndexMetrics());
    setStorageStats(getMasterIndexStorageStats());
    setAutoSyncEnabled(getMasterIndexAutoSyncSetting());
    if (items.length > 0 && (!selectedItem || !items.some(i => i.id === selectedItem.id))) {
      setSelectedItem(items[0]);
    }
  };

  useEffect(() => {
    if (isOpen) {
      refreshState();
    }
  }, [isOpen]);

  // Listen to cross-module metric updates
  useEffect(() => {
    const handleUpdated = (e: any) => {
      if (e.detail) {
        setMetrics(e.detail);
      }
      refreshState();
    };
    window.addEventListener('rlm_master_index_updated', handleUpdated);
    return () => window.removeEventListener('rlm_master_index_updated', handleUpdated);
  }, []);

  if (!isOpen) return null;

  const categories = ['All', 'Genre Blueprint', 'Acoustic Sound Palette', 'Vocal Styling', 'Arrangement Structure', 'Library Auto-Indexed'];

  const filteredItems = catalog.filter(item => {
    let matchesCat = true;
    if (selectedCategory === 'Library Auto-Indexed') {
      matchesCat = item.source === 'library';
    } else if (selectedCategory !== 'All') {
      matchesCat = item.category === selectedCategory;
    }
    const query = searchQuery.toLowerCase();
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.genre.toLowerCase().includes(query) ||
      item.subgenre.toLowerCase().includes(query) ||
      item.mood.toLowerCase().includes(query) ||
      item.suggestedPrompt.toLowerCase().includes(query) ||
      item.tags.some(t => t.toLowerCase().includes(query));
    return matchesCat && matchesQuery;
  });

  const handleApply = (item: MasterIndexItem) => {
    const updatedMetrics = recordMasterIndexDraw(item, 0.135);
    setMetrics(updatedMetrics);
    onApplyBlueprint(item);
    setAppliedNotice(`"${item.name}" drawn from Master Index! ($0.135 API cost saved)`);
    setTimeout(() => {
      setAppliedNotice(null);
      onClose();
    }, 1200);
  };

  const handleToggleZeroApiMode = () => {
    const nextMode = !metrics.masterIndexOnlyMode;
    const updated = saveMasterIndexMetrics({ masterIndexOnlyMode: nextMode });
    setMetrics(updated);
  };

  const handleToggleAutoSync = () => {
    const next = !autoSyncEnabled;
    setAutoSyncEnabled(next);
    setMasterIndexAutoSyncSetting(next);
    setAppliedNotice(next ? '⚡ Auto-Sync enabled: Library additions/deletions will update the index automatically.' : 'Auto-Sync disabled.');
    setTimeout(() => setAppliedNotice(null), 3500);
  };

  const handleManualSyncNow = () => {
    if (projects && projects.length > 0) {
      import('../services/masterIndexService').then(({ syncLibraryWithMasterIndex }) => {
        const count = syncLibraryWithMasterIndex(projects);
        refreshState();
        setAppliedNotice(`🔄 Library Synced! Indexed ${count} songs into the master sound database.`);
        setTimeout(() => setAppliedNotice(null), 3500);
      });
    } else {
      setAppliedNotice('ℹ️ No songs found in active library to sync.');
      setTimeout(() => setAppliedNotice(null), 3000);
    }
  };

  const handlePruneOrphans = () => {
    const allSongIds = projects.flatMap((p: any) => (p.results || []).map((r: any) => r.id));
    const pruned = pruneOrphanedIndexItems(allSongIds);
    refreshState();
    setAppliedNotice(`🧹 Pruned ${pruned} orphaned blueprint(s) from local index!`);
    setTimeout(() => setAppliedNotice(null), 3500);
  };

  const handleDeleteItem = (item: MasterIndexItem, e: React.MouseEvent) => {
    e.stopPropagation();
    removeSongFromIndex(item.id);
    if (item.associatedSongId) {
      removeSongFromIndex(item.associatedSongId);
    }
    refreshState();
    setAppliedNotice(`Removed "${item.name}" from local index.`);
    setTimeout(() => setAppliedNotice(null), 2500);
  };

  const handleResetDefaults = () => {
    if (window.confirm('Reset Master Knowledge Index to factory precomputed catalog? (Custom items will be purged)')) {
      resetMasterIndexToDefault();
      refreshState();
      setAppliedNotice('↺ Master Index reset to factory default archetypes.');
      setTimeout(() => setAppliedNotice(null), 3000);
    }
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customPrompt.trim()) return;

    const newItem = addCustomMasterIndexItem({
      category: 'Genre Blueprint',
      name: customName,
      genre: customGenre,
      subgenre: customSubgenre,
      bpm: Number(customBpm) || 120,
      bpmRange: [Math.max(60, customBpm - 10), Math.min(180, customBpm + 10)],
      musicalKey: customKey,
      mood: customMood,
      vocalStyle: customVocalStyle,
      vocalGender: customVocalGender,
      instruments: customInstruments.split(',').map(s => s.trim()).filter(Boolean),
      sonicCharacter: 'Master indexed custom acoustic profile with high-fidelity studio mastering',
      targetLufs: -11.0,
      arrangement: ['Intro', 'Verse 1', 'Chorus', 'Verse 2', 'Bridge', 'Chorus', 'Outro'],
      chordProgression: 'I - V - vi - IV',
      suggestedPrompt: customPrompt,
      suggestedLyricsHook: customLyrics || 'Custom master indexed lyrical motif',
      suggestedCoverArtPrompt: `High fidelity album cover art for ${customGenre} track titled "${customName}"`,
      suggestedBandName: customBandName || 'Master Sound Collective',
      tags: [customGenre.toLowerCase(), 'custom', 'master-index'],
      tokensSavedPerDraw: 950
    });

    refreshState();
    setSelectedItem(newItem);
    setIsAddingCustom(false);
    setAppliedNotice(`Custom Blueprint "${newItem.name}" added to Master Index!`);
    setTimeout(() => setAppliedNotice(null), 3000);
  };

  const handleExportIndex = () => {
    const fullCatalog = getMasterIndexCatalog();
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(fullCatalog, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `rlm_master_index_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setAppliedNotice('💾 Master Index JSON exported successfully!');
    setTimeout(() => setAppliedNotice(null), 3000);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed)) {
          localStorage.setItem('rlm_master_knowledge_index', JSON.stringify(parsed));
          window.dispatchEvent(new CustomEvent('rlm_master_index_updated'));
          refreshState();
          setAppliedNotice(`🎉 Imported ${parsed.length} blueprints into Master Knowledge Index!`);
          setTimeout(() => setAppliedNotice(null), 4000);
        } else {
          setAppliedNotice('❌ Invalid JSON format. Expected an array of blueprints.');
          setTimeout(() => setAppliedNotice(null), 4000);
        }
      } catch (parseErr) {
        setAppliedNotice('❌ Failed to parse JSON file.');
        setTimeout(() => setAppliedNotice(null), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 sm:p-6 animate-in fade-in-50 duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-800/80 bg-slate-950/50 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 rounded-2xl text-emerald-400">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg sm:text-xl font-black text-white">Master Knowledge &amp; Sound Index</h3>
                <span className="px-2.5 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-extrabold uppercase tracking-widest rounded-full">
                  100% Zero-API Cost
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Draw instantly from pre-computed musical archetypes, genre blueprints &amp; auto-indexed library tracks to eliminate API token costs.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tab navigation */}
            <div className="flex bg-slate-950 p-1 border border-slate-800 rounded-2xl">
              <button
                onClick={() => setActiveMainTab('catalog')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeMainTab === 'catalog'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Catalog ({catalog.length})</span>
              </button>
              <button
                onClick={() => setActiveMainTab('data_management')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeMainTab === 'data_management'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Data Management</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Metrics Savings Bar */}
        <div className="px-6 py-3 bg-emerald-950/20 border-b border-emerald-500/20 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-emerald-500/20 rounded-lg text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">API Costs Saved</div>
              <div className="font-mono font-bold text-emerald-400 text-sm">${metrics.dollarsSaved.toFixed(2)}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-teal-500/20 rounded-lg text-teal-400">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">API Calls Eliminated</div>
              <div className="font-mono font-bold text-teal-300 text-sm">{metrics.apiCallsSaved} Queries</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-purple-500/20 rounded-lg text-purple-400">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Tokens Saved</div>
              <div className="font-mono font-bold text-purple-300 text-sm">{(metrics.tokensSaved / 1000).toFixed(1)}k Tokens</div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-300">Master-Only Mode</span>
              <button
                onClick={handleToggleZeroApiMode}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                  metrics.masterIndexOnlyMode ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
                title="Force Zero-Cost Master Index Mode: Bypasses external Gemini calls and draws strictly from master blueprints"
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    metrics.masterIndexOnlyMode ? 'translate-x-4' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Notice Toast */}
        {appliedNotice && (
          <div className="mx-6 mt-4 p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl text-xs text-emerald-300 font-bold flex items-center gap-2 animate-in fade-in-50">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{appliedNotice}</span>
          </div>
        )}

        {/* Main Content: Split View OR Data Management */}
        {activeMainTab === 'data_management' ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-950/40">
            
            {/* Storage Quota Footprint */}
            <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-400">
                    <HardDrive className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Database Storage Footprint &amp; Analytics</h4>
                    <p className="text-xs text-slate-400">Live storage utilization of local blueprint archetypes</p>
                  </div>
                </div>
                <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-xs font-bold rounded-xl">
                  {storageStats.storageSizeKB} KB Indexed
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl text-xs">
                  <div className="text-[10px] text-slate-400 font-medium">Total Blueprints</div>
                  <div className="text-lg font-bold font-mono text-white mt-0.5">{storageStats.totalItems}</div>
                </div>
                <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl text-xs">
                  <div className="text-[10px] text-slate-400 font-medium">Pre-computed Base</div>
                  <div className="text-lg font-bold font-mono text-emerald-400 mt-0.5">{storageStats.precomputedCount}</div>
                </div>
                <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl text-xs">
                  <div className="text-[10px] text-slate-400 font-medium">Library Auto-Indexed</div>
                  <div className="text-lg font-bold font-mono text-teal-400 mt-0.5">{storageStats.libraryCount}</div>
                </div>
                <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl text-xs">
                  <div className="text-[10px] text-slate-400 font-medium">Custom User Blueprints</div>
                  <div className="text-lg font-bold font-mono text-purple-400 mt-0.5">{storageStats.customCount}</div>
                </div>
              </div>
            </div>

            {/* Auto-Sync & Library Management */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Auto-Sync Control Card */}
              <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FolderSync className="w-5 h-5 text-emerald-400" />
                      <h4 className="text-sm font-bold text-white">Automatic Library Indexing</h4>
                    </div>
                    <button
                      onClick={handleToggleAutoSync}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                        autoSyncEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          autoSyncEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    When enabled, any song added or edited in your studio library is instantly turned into a zero-cost blueprint in the Master Index. Deletions are cleaned up automatically.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    onClick={handleManualSyncNow}
                    className="w-full py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-bold text-xs rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Sync Entire Library to Index Now</span>
                  </button>
                </div>
              </div>

              {/* Data Cleanup & Maintenance */}
              <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-5 h-5 text-amber-400" />
                    <h4 className="text-sm font-bold text-white">Orphan Pruning &amp; Integrity</h4>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Scan the Master Index for blueprints linked to songs that were previously removed from the vault or deleted from albums.
                  </p>
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    onClick={handlePruneOrphans}
                    className="flex-1 py-2.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold text-xs rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Prune Orphan Blueprints</span>
                  </button>

                  <button
                    onClick={handleResetDefaults}
                    className="px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 font-bold text-xs rounded-2xl transition-all cursor-pointer"
                    title="Reset to Factory Precomputed Catalog"
                  >
                    <span>Reset</span>
                  </button>
                </div>
              </div>

            </div>

            {/* JSON Backup & Migration */}
            <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileJson className="w-5 h-5 text-blue-400" />
                  <h4 className="text-sm font-bold text-white">Import &amp; Export Blueprint Catalog</h4>
                </div>
                <span className="text-xs text-slate-400 font-mono">Portable JSON Schema v1.0</span>
              </div>

              <p className="text-xs text-slate-400">
                Export your custom sound profiles and auto-indexed blueprints to share across accounts or backup locally.
              </p>

              <div className="flex items-center gap-3 pt-1">
                <button
                  onClick={handleExportIndex}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Export Master Index JSON</span>
                </button>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImportFile}
                  accept=".json"
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4 text-blue-400" />
                  <span>Import Index from JSON</span>
                </button>
              </div>
            </div>

          </div>
        ) : (
          /* Catalog Split View */
          <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-800">
            
            {/* Left Panel: Catalog List & Filter (5 cols) */}
            <div className="md:col-span-5 flex flex-col h-full overflow-hidden bg-slate-950/30">
              
              {/* Search & Categories */}
              <div className="p-4 space-y-3 border-b border-slate-800/60">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search 150+ master blueprints, genres, tags..."
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-sans"
                  />
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {categories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        selectedCategory === cat
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm'
                          : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {filteredItems.map(item => {
                  const isSelected = selectedItem?.id === item.id;
                  const isCustom = item.isCustom || item.source === 'custom';
                  const isLibrary = item.source === 'library';

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedItem(item);
                        setIsAddingCustom(false);
                      }}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer text-left relative group ${
                        isSelected
                          ? 'bg-emerald-950/30 border-emerald-500/50 shadow-md shadow-emerald-950/50'
                          : 'bg-slate-900/60 border-slate-800/70 hover:bg-slate-850 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span>{item.name}</span>
                            {isLibrary && (
                              <span className="px-1.5 py-0.2 bg-teal-500/20 text-teal-300 text-[9px] font-bold rounded-md">
                                Song Blueprint
                              </span>
                            )}
                            {isCustom && (
                              <span className="px-1.5 py-0.2 bg-purple-500/20 text-purple-300 text-[9px] font-bold rounded-md">
                                Custom
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-emerald-400 font-mono mt-0.5">
                            {item.genre} • {item.subgenre}
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 bg-slate-800 text-slate-300 rounded-md">
                            {item.bpm} BPM
                          </span>

                          {(isCustom || isLibrary) && (
                            <button
                              onClick={(e) => handleDeleteItem(item, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded transition-all cursor-pointer"
                              title="Delete blueprint from local index"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 text-[10px] text-slate-400 line-clamp-1">
                        {item.suggestedPrompt}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500 font-mono">Key: {item.musicalKey}</span>
                        <span className="text-emerald-400 font-bold font-mono">+$0.135 Saved</span>
                      </div>
                    </div>
                  );
                })}

                {filteredItems.length === 0 && (
                  <div className="py-12 text-center text-slate-500 text-xs">
                    No master blueprints found matching "{searchQuery}".
                  </div>
                )}
              </div>

              {/* Bottom Actions on List */}
              <div className="p-3 border-t border-slate-800/60 bg-slate-950/40 flex items-center justify-between gap-2">
                <button
                  onClick={() => setIsAddingCustom(true)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Add Custom Blueprint</span>
                </button>

                <button
                  onClick={handleExportIndex}
                  className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Export Master Index as JSON"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right Panel: Blueprint Inspector & Details (7 cols) */}
            <div className="md:col-span-7 flex flex-col h-full overflow-hidden bg-slate-900/40">
              {isAddingCustom ? (
                /* Add Custom Blueprint Form */
                <form onSubmit={handleSaveCustom} className="p-6 overflow-y-auto space-y-4 flex-1">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <h4 className="text-sm font-bold text-white">Create Custom Master Blueprint</h4>
                      <p className="text-xs text-slate-400">Save your prompt archetype to the permanent local index</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddingCustom(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">Blueprint Name</label>
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="e.g. 90s Grunge Anthem"
                        required
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">Genre</label>
                      <input
                        type="text"
                        value={customGenre}
                        onChange={(e) => setCustomGenre(e.target.value)}
                        placeholder="e.g. Alternative Rock"
                        required
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">BPM</label>
                      <input
                        type="number"
                        value={customBpm}
                        onChange={(e) => setCustomBpm(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">Musical Key</label>
                      <input
                        type="text"
                        value={customKey}
                        onChange={(e) => setCustomKey(e.target.value)}
                        placeholder="A minor"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">Vocal Gender</label>
                      <select
                        value={customVocalGender}
                        onChange={(e) => setCustomVocalGender(e.target.value as any)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Duet">Duet</option>
                        <option value="Group">Group</option>
                        <option value="Instrumental">Instrumental</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Suggested Studio Prompt</label>
                    <textarea
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      rows={3}
                      placeholder="Describe the sonic structure, atmosphere, and mix..."
                      required
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Instruments (comma-separated)</label>
                    <input
                      type="text"
                      value={customInstruments}
                      onChange={(e) => setCustomInstruments(e.target.value)}
                      placeholder="Electric Guitar, Distorted Bass, Live Drums"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">Band / Artist Alias</label>
                      <input
                        type="text"
                        value={customBandName}
                        onChange={(e) => setCustomBandName(e.target.value)}
                        placeholder="e.g. Sonic Velocity"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">Mood</label>
                      <input
                        type="text"
                        value={customMood}
                        onChange={(e) => setCustomMood(e.target.value)}
                        placeholder="e.g. Euphoric & Energetic"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all cursor-pointer"
                  >
                    Save &amp; Index into Master Catalog
                  </button>
                </form>
              ) : selectedItem ? (
                /* Selected Blueprint Inspector */
                <div className="flex-1 flex flex-col h-full overflow-hidden">
                  <div className="p-6 overflow-y-auto space-y-5 flex-1">
                    
                    {/* Top Header info */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-mono font-bold tracking-widest text-emerald-400">
                          {selectedItem.category} • {selectedItem.genre}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-full font-bold">
                          Zero API Token Cost
                        </span>
                      </div>
                      <h3 className="text-xl font-black text-white">{selectedItem.name}</h3>
                      <p className="text-xs text-slate-300">{selectedItem.sonicCharacter}</p>
                    </div>

                    {/* Quick Specs Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl text-xs font-mono">
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">Tempo</div>
                        <div className="font-bold text-slate-200">{selectedItem.bpm} BPM</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">Key / Scale</div>
                        <div className="font-bold text-slate-200">{selectedItem.musicalKey}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">Vocal Gender</div>
                        <div className="font-bold text-slate-200">{selectedItem.vocalGender}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">Master LUFS</div>
                        <div className="font-bold text-emerald-400">{selectedItem.targetLufs} dB</div>
                      </div>
                    </div>

                    {/* Suggested Studio Prompt */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Pre-Computed Studio Prompt</span>
                      </div>
                      <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs text-slate-300 leading-relaxed font-sans select-all">
                        {selectedItem.suggestedPrompt}
                      </div>
                    </div>

                    {/* Instruments & Acoustic Sound Palette */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-purple-400" />
                        <span>Acoustic Sound Palette &amp; Instruments</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedItem.instruments.map((inst, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 bg-purple-950/40 border border-purple-800/60 text-purple-200 text-xs rounded-xl font-medium"
                          >
                            {inst}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Chord Progression & Arrangement */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <Music className="w-3.5 h-3.5 text-amber-400" />
                          <span>Harmonic Chords</span>
                        </div>
                        <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-amber-300 font-mono">
                          {selectedItem.chordProgression}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-teal-400" />
                          <span>Band / Artist Alias</span>
                        </div>
                        <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-teal-300 font-mono">
                          {selectedItem.suggestedBandName}
                        </div>
                      </div>
                    </div>

                    {/* Lyric Hook Preview */}
                    {selectedItem.suggestedLyricsHook && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-blue-400" />
                          <span>Master Lyric Hook</span>
                        </div>
                        <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs text-blue-200 italic leading-relaxed">
                          "{selectedItem.suggestedLyricsHook}"
                        </div>
                      </div>
                    )}

                    {/* Artwork Prompt */}
                    {selectedItem.suggestedCoverArtPrompt && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 text-rose-400" />
                          <span>Album Art Directive</span>
                        </div>
                        <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-400">
                          {selectedItem.suggestedCoverArtPrompt}
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Draw to Studio Bottom Bar */}
                  <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">Drawing saves</span>
                      <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono font-bold text-xs rounded-lg">
                        +$0.135 &amp; 850 Tokens
                      </span>
                    </div>

                    <button
                      onClick={() => handleApply(selectedItem)}
                      className="px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-emerald-500/20 transition-all cursor-pointer transform hover:scale-[1.02] active:scale-95 flex items-center gap-2"
                    >
                      <span>Draw to Studio</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-24 text-center text-slate-500 text-xs">
                  Select a blueprint from the master index list to inspect and draw.
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

