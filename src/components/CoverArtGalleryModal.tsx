import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Download, 
  Cloud, 
  Check, 
  Image as ImageIcon, 
  Music, 
  ChevronRight, 
  Info,
  Loader2,
  RefreshCw,
  Upload,
  Sparkles,
  Plus
} from 'lucide-react';
import { Project, SongResult } from '../../types';
import { createProceduralCoverArtSvg } from '../services/genaiService';
import { fetchUrlAsBlob } from '../utils/helpers';

interface CoverArtGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  onApplyCoverToTrack: (trackId: string, coverImageUrl: string) => void;
  onUploadCoverToDrive: (coverImageUrl: string, songTitle: string) => Promise<void>;
  isUploadingCoverId: string | null;
  initialSelectedTrackId?: string | null;
  onRegenerateCoverArt?: (trackId: string, customArtPrompt?: string) => void;
  onUploadCustomArt?: (trackId: string | null, coverImageUrl: string) => void;
  generatingCoverArtIds?: Record<string, boolean>;
}

export const CoverArtGalleryModal: React.FC<CoverArtGalleryModalProps> = ({
  isOpen,
  onClose,
  project,
  onApplyCoverToTrack,
  onUploadCoverToDrive,
  isUploadingCoverId,
  initialSelectedTrackId = null,
  onRegenerateCoverArt,
  onUploadCustomArt,
  generatingCoverArtIds = {}
}) => {
  const [selectedArt, setSelectedArt] = useState<SongResult | null>(null);
  const [targetTrackId, setTargetTrackId] = useState<string>(initialSelectedTrackId || '');
  const [isApplying, setIsApplying] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [customArtPromptText, setCustomArtPromptText] = useState<string>('');
  const [isGeneratingCustom, setIsGeneratingCustom] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync state if initialSelectedTrackId changes
  useEffect(() => {
    if (initialSelectedTrackId) {
      setTargetTrackId(initialSelectedTrackId);
    }
  }, [initialSelectedTrackId]);

  if (!isOpen) return null;

  // Map results to ensure every result has a valid cover image URL
  const coverArtResults = (project.results || []).map(r => ({
    ...r,
    coverImageUrl: r.coverImageUrl || createProceduralCoverArtSvg(r.title || 'Music Track', r.originalPrompt || 'Music')
  }));

  const completedTracks = (project.results || []).filter(r => r.status === 'completed');

  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert("Please upload a valid image file (PNG, JPG, WEBP, SVG).");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const effectiveTrackId = targetTrackId || selectedArt?.id || initialSelectedTrackId || (completedTracks[0]?.id || null);
      if (onUploadCustomArt) {
        onUploadCustomArt(effectiveTrackId, dataUrl);
        alert("Success! Custom cover image uploaded and set for album track.");
      } else if (effectiveTrackId) {
        onApplyCoverToTrack(effectiveTrackId, dataUrl);
        alert("Success! Custom cover image applied to track.");
      }
    };
    reader.readAsDataURL(file);
    if (e.target) e.target.value = '';
  };

  // Clear broken image marker for a track when regenerating or when artwork updates
  const handleRegenerate = (trackId: string, customPrompt?: string) => {
    setBrokenImages(prev => {
      const updated = { ...prev };
      delete updated[trackId];
      return updated;
    });
    if (onRegenerateCoverArt) {
      onRegenerateCoverArt(trackId, customPrompt || customArtPromptText);
    }
  };
  const handleDownloadArtLocal = async (artResult: SongResult) => {
    if (!artResult.coverImageUrl) return;
    try {
      const blob = await fetchUrlAsBlob(artResult.coverImageUrl);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Cover_${(artResult.title || 'Untitled').replace(/[\/\\?%*:|"<>]/g, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to download via blob, falling back to direct link:", error);
      const link = document.createElement('a');
      link.href = artResult.coverImageUrl;
      link.target = '_blank';
      link.download = `Cover_${(artResult.title || 'Untitled').replace(/[\/\\?%*:|"<>]/g, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleApply = (artUrl: string) => {
    const trackIdToUse = targetTrackId || initialSelectedTrackId;
    if (!trackIdToUse) {
      alert("Please select a track to apply this cover design to.");
      return;
    }
    
    setIsApplying(true);
    onApplyCoverToTrack(trackIdToUse, artUrl);
    
    // Simple visual success confirmation
    setTimeout(() => {
      setIsApplying(false);
      const matchedTrack = completedTracks.find(t => t.id === trackIdToUse);
      alert(`Success! Applied the selected cover design to track: "${matchedTrack?.title || 'Untitled'}"`);
    }, 400);
  };

  // If a track was pre-selected when opening, auto-set it as the target track
  // Handled by safe useEffect and initial state configuration

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-5xl h-[85vh] bg-white rounded-[32px] border border-gray-200 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        
        {/* Hidden File Input for Album Art Upload */}
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleCustomImageUpload} 
          accept="image/*" 
          className="hidden" 
        />

        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-150 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="text-left">
              <h3 className="text-base font-extrabold text-gray-900">Album Cover Art Gallery</h3>
              <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">
                {project.name} • {coverArtResults.length} Designs
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border border-indigo-150 shadow-xs"
              title="Upload your own album cover art image file"
            >
              <Upload className="w-4 h-4 text-indigo-600" />
              <span>Upload Art</span>
            </button>
            <button 
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body Container */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* Left Grid Area: Gallery of designs */}
          <div className="flex-1 p-6 overflow-y-auto custom-scrollbar border-b md:border-b-0 md:border-r border-gray-150">
            {coverArtResults.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-4 p-8">
                <div className="w-16 h-16 rounded-2xl bg-gray-50 border border-gray-150 flex items-center justify-center text-gray-400">
                  <ImageIcon className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-gray-700">No generated cover art found</h4>
                  <p className="text-xs text-gray-400 max-w-sm leading-relaxed">
                    Once songs are fully synthesized, their high-resolution generated album art will automatically populate in this shared project gallery.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-xs font-bold text-gray-500 uppercase tracking-widest text-left mb-2">
                  Select a design to preview, apply, or download
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {coverArtResults.map((result) => {
                    const isSelected = selectedArt?.id === result.id;
                    const isBroken = brokenImages[result.id];
                    const isGenerating = generatingCoverArtIds?.[result.id];
                    return (
                      <div
                        key={result.id}
                        onClick={() => {
                          setSelectedArt(result);
                        }}
                        className={`group relative aspect-square rounded-2xl overflow-hidden border cursor-pointer transition-all ${
                          isSelected 
                            ? 'ring-2 ring-rose-500 border-rose-500 shadow-md scale-95' 
                            : 'border-gray-150 hover:border-gray-300 hover:shadow-sm hover:scale-[1.02]'
                        }`}
                      >
                        {isGenerating ? (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-white gap-2 p-3 text-center">
                            <Loader2 className="w-6 h-6 animate-spin text-rose-500" />
                            <span className="text-[9px] font-bold tracking-wider uppercase animate-pulse">Generating...</span>
                          </div>
                        ) : isBroken ? (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-slate-800 via-rose-950 to-indigo-950 text-white p-3 text-center relative">
                            <ImageIcon className="w-6 h-6 text-rose-400 mb-1" />
                            <span className="text-[9px] font-bold leading-tight">Cover art failed</span>
                            <span className="text-[8px] text-gray-400 mt-1 font-semibold">Click to select/fix</span>
                          </div>
                        ) : (
                          <img 
                            src={result.coverImageUrl || ''} 
                            alt={result.title || 'Album Art'} 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={() => {
                              setBrokenImages(prev => ({ ...prev, [result.id]: true }));
                            }}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 text-left">
                          <p className="text-[10px] font-bold text-white truncate">{result.title || 'Untitled track'}</p>
                          <p className="text-[8px] text-gray-300 font-medium truncate font-mono">
                            {result.duration}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="absolute top-2 right-2 bg-rose-600 text-white rounded-lg p-1">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Action Bar / Detailed Preview */}
          <div className="w-full md:w-[360px] bg-gray-50/50 flex flex-col shrink-0 overflow-y-auto custom-scrollbar p-6 space-y-6 text-left">
            {selectedArt ? (
              <div className="space-y-6 flex-1 flex flex-col">
                <div className="space-y-4">
                  {/* Aspect ratio lock image preview */}
                  <div className="aspect-square rounded-2xl overflow-hidden border border-gray-150 shadow-md bg-white relative">
                    {generatingCoverArtIds?.[selectedArt.id] ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-white gap-3 p-6 text-center">
                        <Loader2 className="w-8 h-8 animate-spin text-rose-500" />
                        <span className="text-xs font-bold tracking-widest uppercase animate-pulse">Rendering Design...</span>
                        <p className="text-[10px] text-gray-400">Applying deep visual synthesis algorithms to your track's aesthetic style.</p>
                      </div>
                    ) : brokenImages[selectedArt.id] ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-slate-900 via-rose-950 to-indigo-950 text-white p-6 text-center">
                        <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-400 mb-2 border border-rose-500/20">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-extrabold text-white">Cover Art Loading Error</span>
                        <p className="text-[9px] text-gray-400 max-w-xs mt-1.5 leading-relaxed">
                          This image failed to load or has a broken format. You can easily regenerate it!
                        </p>
                        {onRegenerateCoverArt && (
                          <button
                            onClick={() => handleRegenerate(selectedArt.id)}
                            className="mt-3.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[9px] font-bold uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Regenerate Art
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="relative w-full h-full group/preview">
                        <img 
                          src={selectedArt.coverImageUrl || ''} 
                          alt={selectedArt.title || 'Selected Design'} 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={() => {
                            setBrokenImages(prev => ({ ...prev, [selectedArt.id]: true }));
                          }}
                        />
                        {onRegenerateCoverArt && (
                          <button
                            onClick={() => handleRegenerate(selectedArt.id)}
                            className="absolute bottom-3 right-3 bg-black/60 hover:bg-black/85 text-white rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider backdrop-blur-md transition-all shadow-md cursor-pointer border border-white/20 hover:scale-[1.03]"
                            title="Regenerate this cover art design"
                          >
                            <RefreshCw className="w-3 h-3 text-rose-400" />
                            <span>Regenerate</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Metadata labels */}
                  <div className="space-y-1.5">
                    <h4 className="text-sm font-bold text-gray-900 leading-tight">
                      {selectedArt.title || 'Untitled Design'}
                    </h4>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                      Generated for: {selectedArt.duration} track
                    </p>
                  </div>

                  {/* Custom Art Prompt / Description Input */}
                  <div className="bg-white border border-gray-150 rounded-2xl p-3.5 space-y-2 shadow-xs text-left">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-purple-600">
                        <Sparkles className="w-3.5 h-3.5" />
                        Custom Art Description
                      </span>
                      <span className="text-[9px] text-gray-400 font-normal">Optional</span>
                    </label>
                    <textarea
                      value={customArtPromptText}
                      onChange={(e) => setCustomArtPromptText(e.target.value)}
                      placeholder="e.g. Vintage 80s synthwave neon sunset with surreal metallic guitar, dark violet atmospheric tones..."
                      rows={2}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none font-sans"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const trackIdToUse = targetTrackId || selectedArt.id;
                          if (!trackIdToUse) {
                            alert("Please select a target track from the dropdown below.");
                            return;
                          }
                          handleRegenerate(trackIdToUse, customArtPromptText);
                        }}
                        disabled={generatingCoverArtIds?.[selectedArt.id] || generatingCoverArtIds?.[targetTrackId]}
                        className="flex-1 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-[9.5px] font-extrabold uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
                      >
                        <Sparkles className="w-3 h-3 text-purple-200" />
                        Generate With Prompt
                      </button>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[9.5px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 border border-gray-200"
                        title="Upload an image file from disk"
                      >
                        <Upload className="w-3 h-3 text-gray-600" />
                        Upload
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-150 mt-auto">
                  {/* Apply Section */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-indigo-500" />
                      Apply to Track
                    </label>
                    
                    {completedTracks.length === 0 ? (
                      <p className="text-[10.5px] text-gray-400 italic">
                        No completed tracks available in this album yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <select
                          value={targetTrackId}
                          onChange={(e) => setTargetTrackId(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
                        >
                          <option value="" disabled>Select track in this project...</option>
                          {completedTracks.map(track => (
                            <option key={track.id} value={track.id}>
                              {track.title || 'Untitled Track'}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleApply(selectedArt.coverImageUrl!)}
                          disabled={isApplying || !targetTrackId}
                          className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-98"
                        >
                          {isApplying ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Applying...
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Re-Apply Cover Design
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Download Options */}
                  <div className="space-y-2 pt-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                      Export Options
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleDownloadArtLocal(selectedArt)}
                        className="py-2.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-500" />
                        Local
                      </button>
                      <button
                        onClick={() => onUploadCoverToDrive(selectedArt.coverImageUrl!, selectedArt.title || 'Design')}
                        disabled={isUploadingCoverId === selectedArt.coverImageUrl}
                        className="py-2.5 bg-white hover:bg-emerald-50 text-gray-700 border border-gray-200 hover:border-emerald-200 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
                      >
                        {isUploadingCoverId === selectedArt.coverImageUrl ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
                        ) : (
                          <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                        Cloud (Drive)
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 space-y-4 p-4">
                <ImageIcon className="w-10 h-10 text-gray-300" />
                <p className="text-[11px] font-medium leading-relaxed max-w-[220px]">
                  Select any album cover art from the gallery grid to view full details, or create a custom design below:
                </p>

                <div className="w-full bg-white border border-gray-150 rounded-2xl p-4 space-y-3 text-left shadow-xs">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-purple-600 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    Custom Art Creator
                  </div>
                  <textarea
                    value={customArtPromptText}
                    onChange={(e) => setCustomArtPromptText(e.target.value)}
                    placeholder="Describe custom cover art (e.g., 'Retro cyberpunk sunset with surreal floating neon guitar')..."
                    rows={2}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none font-sans"
                  />
                  {completedTracks.length > 0 && (
                    <select
                      value={targetTrackId}
                      onChange={(e) => setTargetTrackId(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2 text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-purple-500"
                    >
                      <option value="" disabled>Select track to apply to...</option>
                      {completedTracks.map(track => (
                        <option key={track.id} value={track.id}>
                          {track.title || 'Untitled Track'}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        const trackIdToUse = targetTrackId || completedTracks[0]?.id;
                        if (!trackIdToUse) {
                          alert("Please select a track first.");
                          return;
                        }
                        handleRegenerate(trackIdToUse, customArtPromptText);
                      }}
                      className="py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[9.5px] font-extrabold uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                    >
                      <Sparkles className="w-3 h-3 text-purple-200" />
                      Generate
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[9.5px] font-extrabold uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 border border-indigo-150"
                    >
                      <Upload className="w-3 h-3 text-indigo-600" />
                      Upload File
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
};
