import React, { useState, useRef } from 'react';
import { 
  Folder, Plus, Trash2, Edit3, Check, X, Copy, Download, Upload, 
  Sparkles, Users, User, ArrowRight, Video, Image as ImageIcon, 
  AlertCircle, ShieldCheck, Palette, FileText, CheckCircle2
} from 'lucide-react';
import { CastProfileFolder, CustomUploadedModel } from '../../types';
import { 
  createCastProfileFolder, 
  updateCastProfileFolder, 
  deleteCastProfileFolder, 
  deleteModelFromFolder, 
  saveCastFolders,
  saveModelToFolder
} from '../utils/castProfileStorage';

interface CastProfileManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  folders: CastProfileFolder[];
  onFoldersUpdated: (updatedFolders: CastProfileFolder[]) => void;
  onOpenModelGenerator: (folderId: string, modelToEdit?: CustomUploadedModel) => void;
  onApplyFolderToProject: (folder: CastProfileFolder, mode: 'replace' | 'merge') => void;
  activeProjectModelCount?: number;
}

export const CastProfileManagerModal: React.FC<CastProfileManagerModalProps> = ({
  isOpen,
  onClose,
  folders,
  onFoldersUpdated,
  onOpenModelGenerator,
  onApplyFolderToProject,
  activeProjectModelCount = 0
}) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string>(() => folders[0]?.id || '');
  
  // Folder Creation State
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');
  const [newFolderColor, setNewFolderColor] = useState('#8b5cf6');

  // Folder Editing State
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editFolderName, setEditFolderName] = useState('');
  const [editFolderDesc, setEditFolderDesc] = useState('');
  const [editFolderColor, setEditFolderColor] = useState('#8b5cf6');

  // Toast / Status Message
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const jsonImportInputRef = useRef<HTMLInputElement | null>(null);

  // Sync selected folder
  const currentFolder = folders.find(f => f.id === selectedFolderId) || folders[0];

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  // CREATE FOLDER
  const handleCreateFolder = () => {
    if (!newFolderName.trim()) return;
    const newFolder = createCastProfileFolder(newFolderName.trim(), newFolderDesc.trim(), newFolderColor);
    const updated = [newFolder, ...folders];
    onFoldersUpdated(updated);
    setSelectedFolderId(newFolder.id);
    setIsCreatingFolder(false);
    setNewFolderName('');
    setNewFolderDesc('');
    showToast(`Created folder "${newFolder.name}"`);
  };

  // START EDITING FOLDER
  const handleStartEditFolder = (folder: CastProfileFolder) => {
    setEditingFolderId(folder.id);
    setEditFolderName(folder.name);
    setEditFolderDesc(folder.description || '');
    setEditFolderColor(folder.colorTag || '#8b5cf6');
  };

  // SAVE FOLDER EDIT
  const handleSaveEditFolder = () => {
    if (!editingFolderId || !editFolderName.trim()) return;
    const updated = updateCastProfileFolder(editingFolderId, {
      name: editFolderName.trim(),
      description: editFolderDesc.trim(),
      colorTag: editFolderColor
    });
    onFoldersUpdated(updated);
    setEditingFolderId(null);
    showToast('Folder updated successfully');
  };

  // DELETE FOLDER
  const handleDeleteFolder = (folderId: string, folderName: string) => {
    if (confirm(`Are you sure you want to delete profile folder "${folderName}" and all its cast models?`)) {
      const updated = deleteCastProfileFolder(folderId);
      onFoldersUpdated(updated);
      if (selectedFolderId === folderId && updated.length > 0) {
        setSelectedFolderId(updated[0].id);
      }
      showToast(`Deleted folder "${folderName}"`);
    }
  };

  // DUPLICATE FOLDER
  const handleDuplicateFolder = (folder: CastProfileFolder) => {
    const duplicated: CastProfileFolder = {
      ...folder,
      id: `folder_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: `${folder.name} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDefault: false,
      models: folder.models.map(m => ({
        ...m,
        id: `model_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: `${m.name}`
      }))
    };
    const updated = [duplicated, ...folders];
    saveCastFolders(updated);
    onFoldersUpdated(updated);
    setSelectedFolderId(duplicated.id);
    showToast(`Duplicated "${folder.name}"`);
  };

  // DELETE MODEL FROM FOLDER
  const handleDeleteModel = (modelId: string, modelName: string) => {
    if (!currentFolder) return;
    if (confirm(`Remove "${modelName}" from folder "${currentFolder.name}"?`)) {
      const updated = deleteModelFromFolder(currentFolder.id, modelId);
      onFoldersUpdated(updated);
      showToast(`Removed "${modelName}"`);
    }
  };

  // EXPORT JSON
  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(folders, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `music_video_cast_profiles_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Exported cast folders to JSON');
  };

  // IMPORT JSON
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed)) {
          saveCastFolders(parsed);
          onFoldersUpdated(parsed);
          if (parsed[0]) setSelectedFolderId(parsed[0].id);
          showToast(`Successfully imported ${parsed.length} cast folders`);
        }
      } catch (err) {
        alert('Invalid JSON file format for cast profiles');
      }
    };
    reader.readAsText(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-6xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-left font-sans">
        
        {/* MODAL HEADER */}
        <div className="bg-gradient-to-r from-slate-950 via-purple-950/80 to-slate-950 px-6 py-5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-500/25">
              <Folder className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                <span>Saved Cast Profile Folders & Roster Library</span>
                <span className="text-[10px] bg-purple-900/80 text-purple-300 border border-purple-700/60 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Data Management
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                Organize character models into named profile folders, generate new cast members, and sync with your music video studio.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Export / Import buttons */}
            <button
              type="button"
              onClick={handleExportJSON}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer text-xs font-bold flex items-center gap-1.5 border border-slate-700/60"
              title="Export all folders to JSON"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export</span>
            </button>

            <input
              ref={jsonImportInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJSON}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonImportInputRef.current?.click()}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer text-xs font-bold flex items-center gap-1.5 border border-slate-700/60"
              title="Import folders from JSON"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">Import</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* STATUS TOAST */}
        {statusMessage && (
          <div className="bg-emerald-950 border-b border-emerald-800 text-emerald-300 px-6 py-2 text-xs font-bold flex items-center gap-2 animate-in slide-in-from-top">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* MAIN BODY: 2 COLUMN (Folders on Left, Folder Content & Models on Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto divide-y lg:divide-y-0 lg:divide-x divide-slate-800 flex-1">
          
          {/* LEFT SIDEBAR: PROFILE FOLDERS LIST */}
          <div className="lg:col-span-4 p-5 space-y-4 bg-slate-950/70 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                <Folder className="w-4 h-4" />
                <span>Profile Folders ({folders.length})</span>
              </span>

              {!isCreatingFolder && (
                <button
                  type="button"
                  onClick={() => setIsCreatingFolder(true)}
                  className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl flex items-center gap-1 cursor-pointer transition-all shadow-md shadow-purple-500/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Folder</span>
                </button>
              )}
            </div>

            {/* CREATE FOLDER FORM */}
            {isCreatingFolder && (
              <div className="bg-slate-900 border border-purple-800/80 rounded-2xl p-4 space-y-3 shadow-lg animate-in fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Create New Cast Folder</span>
                  <button
                    type="button"
                    onClick={() => setIsCreatingFolder(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Folder Name (e.g. Neo-Tokyo Cyber Cast)"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 text-xs text-white rounded-xl px-3 py-2 focus:ring-1 focus:ring-purple-500 focus:outline-none"
                  />

                  <textarea
                    placeholder="Short description or visual genre theme..."
                    rows={2}
                    value={newFolderDesc}
                    onChange={(e) => setNewFolderDesc(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 text-xs text-slate-300 rounded-xl px-3 py-1.5 focus:ring-1 focus:ring-purple-500 focus:outline-none"
                  />

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 font-medium">Color:</span>
                      <input
                        type="color"
                        value={newFolderColor}
                        onChange={(e) => setNewFolderColor(e.target.value)}
                        className="w-7 h-7 rounded-lg bg-transparent border-0 cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleCreateFolder}
                      disabled={!newFolderName.trim()}
                      className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold px-4 py-1.5 rounded-xl cursor-pointer transition-colors"
                    >
                      Save Folder
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* FOLDERS LIST */}
            <div className="space-y-2">
              {folders.map(folder => {
                const isSelected = folder.id === (currentFolder?.id || selectedFolderId);
                const isEditing = editingFolderId === folder.id;

                if (isEditing) {
                  return (
                    <div key={folder.id} className="bg-slate-900 border border-purple-600 rounded-2xl p-3.5 space-y-2.5 shadow-md">
                      <input
                        type="text"
                        value={editFolderName}
                        onChange={(e) => setEditFolderName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 text-xs text-white font-bold rounded-lg px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        placeholder="Description"
                        value={editFolderDesc}
                        onChange={(e) => setEditFolderDesc(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 text-xs text-slate-300 rounded-lg px-2.5 py-1"
                      />
                      <div className="flex items-center justify-between">
                        <input
                          type="color"
                          value={editFolderColor}
                          onChange={(e) => setEditFolderColor(e.target.value)}
                          className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingFolderId(null)}
                            className="text-slate-400 hover:text-white text-xs px-2 py-1"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveEditFolder}
                            className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-3 py-1 rounded-lg"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={folder.id}
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer group flex flex-col gap-2 relative ${
                      isSelected
                        ? 'bg-slate-900 border-purple-500/80 shadow-lg shadow-purple-500/10'
                        : 'bg-slate-900/40 border-slate-800 hover:bg-slate-900/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div 
                          className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: folder.colorTag || '#8b5cf6' }}
                        />
                        <span className="font-extrabold text-sm text-white truncate">
                          {folder.name}
                        </span>
                      </div>

                      {/* Action buttons (hover) */}
                      <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateFolder(folder);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-purple-300 hover:bg-slate-800"
                          title="Duplicate Folder"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditFolder(folder);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                          title="Edit Folder Info"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {!folder.isDefault && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFolder(folder.id, folder.name);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-red-400 hover:bg-slate-800"
                            title="Delete Folder"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {folder.description && (
                      <p className="text-[11px] text-slate-400 line-clamp-1">
                        {folder.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/60">
                      <span>{folder.models.length} {folder.models.length === 1 ? 'model' : 'models'}</span>
                      {folder.isDefault && (
                        <span className="text-purple-400 font-bold">Preset</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANEL: SELECTED FOLDER CONTENT & MODELS */}
          <div className="lg:col-span-8 p-6 space-y-6 overflow-y-auto bg-slate-900/30 flex flex-col justify-between">
            {currentFolder ? (
              <div className="space-y-6">
                
                {/* FOLDER TOP BAR & QUICK ACTIONS */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <div 
                        className="w-4 h-4 rounded-full shadow-md"
                        style={{ backgroundColor: currentFolder.colorTag || '#8b5cf6' }}
                      />
                      <h4 className="text-lg font-black text-white">{currentFolder.name}</h4>
                    </div>
                    <p className="text-xs text-slate-400 max-w-xl">
                      {currentFolder.description || 'Character and actor model collection.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenModelGenerator(currentFolder.id)}
                      className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-purple-500/25 cursor-pointer transition-all"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>+ Generate Model</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onApplyFolderToProject(currentFolder, 'replace')}
                      className="bg-slate-800 hover:bg-slate-700 text-purple-300 hover:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-purple-900/60 flex items-center gap-1.5 cursor-pointer transition-colors"
                      title="Replace current video project models with this cast"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>Load into Video Project</span>
                    </button>
                  </div>
                </div>

                {/* MODELS GRID */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-purple-400" />
                      <span>Cast Members ({currentFolder.models.length})</span>
                    </span>

                    <span className="text-[11px] text-slate-500">
                      Click any model to edit attributes or preview consistency locks
                    </span>
                  </div>

                  {currentFolder.models.length === 0 ? (
                    <div className="bg-slate-950/40 border border-dashed border-slate-800 rounded-3xl p-8 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-purple-950/50 text-purple-400 flex items-center justify-center mx-auto border border-purple-800/60">
                        <User className="w-6 h-6" />
                      </div>
                      <h5 className="text-sm font-bold text-white">This folder has no models yet</h5>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        Use the AI Model Generator to synthesize character models, upload JPG/PNG references, and build your cast.
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenModelGenerator(currentFolder.id)}
                        className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generate First Model</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      {currentFolder.models.map(model => (
                        <div
                          key={model.id}
                          className="bg-slate-950 border border-slate-800 hover:border-purple-600/70 rounded-2xl overflow-hidden shadow-lg group transition-all flex flex-col justify-between"
                        >
                          {/* Image Thumbnail */}
                          <div className="aspect-video w-full bg-slate-900 relative overflow-hidden flex items-center justify-center">
                            {model.mediaUrl ? (
                              model.mediaType === 'video' ? (
                                <video src={model.mediaUrl} autoPlay loop muted className="w-full h-full object-cover" />
                              ) : (
                                <img src={model.mediaUrl} alt={model.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                              )
                            ) : (
                              <ImageIcon className="w-8 h-8 text-slate-700" />
                            )}

                            {/* Badge */}
                            <div className="absolute top-2 left-2 bg-black/75 backdrop-blur-md px-2 py-0.5 rounded-lg text-[9px] font-extrabold text-purple-300 uppercase tracking-wider border border-white/10">
                              {model.role.replace('_', ' ')}
                            </div>

                            {model.isCrowdGroup && (
                              <div className="absolute top-2 right-2 bg-pink-950/80 backdrop-blur-md px-2 py-0.5 rounded-lg text-[9px] font-extrabold text-pink-300 uppercase tracking-wider border border-pink-700">
                                Crowd Extra
                              </div>
                            )}
                          </div>

                          {/* Info */}
                          <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="font-extrabold text-white text-sm truncate">
                                {model.name}
                              </div>
                              <p className="text-[11px] text-purple-300 line-clamp-2 mt-0.5">
                                {model.faceConsistencyPrompt}
                              </p>
                            </div>

                            {model.wardrobePrompt && (
                              <div className="text-[10px] text-slate-400 line-clamp-1 border-t border-slate-900 pt-1.5 font-mono">
                                👗 {model.wardrobePrompt}
                              </div>
                            )}

                            {/* Card Footer Actions */}
                            <div className="flex items-center justify-between pt-2 border-t border-slate-900/90">
                              <button
                                type="button"
                                onClick={() => onOpenModelGenerator(currentFolder.id, model)}
                                className="text-[11px] font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit Model</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteModel(model.id, model.name)}
                                className="text-[11px] font-bold text-slate-500 hover:text-red-400 flex items-center gap-1 cursor-pointer"
                                title="Delete from folder"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            ) : (
              <div className="text-center py-12 text-slate-500">
                Select or create a cast profile folder to view models.
              </div>
            )}

            {/* SYNC STATUS FOOTER */}
            <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-2xl flex items-center justify-between mt-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Active Project Cast: <strong className="text-white font-bold">{activeProjectModelCount} models active</strong></span>
              </div>

              <div className="text-[11px] text-slate-500 font-mono">
                Auto-saved in local database
              </div>
            </div>
          </div>

        </div>

        {/* MODAL BOTTOM BAR */}
        <div className="bg-slate-950 px-6 py-4 border-t border-slate-800 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-6 py-2.5 rounded-xl cursor-pointer transition-colors"
          >
            Close Console
          </button>
        </div>

      </div>
    </div>
  );
};
