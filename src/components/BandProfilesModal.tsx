import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Disc, 
  Mic2, 
  Layers, 
  Sparkles, 
  X, 
  Plus, 
  Check, 
  Play, 
  Pause, 
  Music, 
  ShieldCheck, 
  Radio, 
  Search, 
  ChevronRight, 
  Sliders, 
  Trash2, 
  Edit3, 
  Link, 
  Unlink, 
  CheckSquare, 
  Square,
  AlertCircle,
  Filter
} from 'lucide-react';
import { BandProfile, SongResult } from '../../types';
import { 
  getStoredBandProfiles, 
  saveBandProfiles, 
  saveOrUpdateBandProfile,
  deleteBandProfile,
  assignTracksToBand,
  unassignTracksFromBand,
  PUBLISHING_LABEL, 
  generateCreativeBandName, 
  SONG_MOOD_PRESETS, 
  LYRIC_FLOW_PRESETS, 
  ALBUM_CUE_SETS, 
  getBandAlbumCueStatus 
} from '../services/bandProfileService';

interface BandProfilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  songs: SongResult[];
  onSelectBandForTrack: (band: BandProfile) => void;
  onQueueCompleteAlbum?: (band: BandProfile, selectedMoodId?: string, selectedFlowId?: string) => void;
  onQueueCueSet?: (band: BandProfile, setIndex: number, selectedMoodId?: string, selectedFlowId?: string) => void;
  currentlyPlayingId?: string | null;
  onTogglePlay?: (song: SongResult) => void;
  onBatchUpdateSongs?: (updatedSongs: SongResult[]) => void;
  onUpdateBandProfiles?: (profiles: BandProfile[]) => void;
}

export const BandProfilesModal: React.FC<BandProfilesModalProps> = ({
  isOpen,
  onClose,
  songs,
  onSelectBandForTrack,
  onQueueCompleteAlbum,
  onQueueCueSet,
  currentlyPlayingId,
  onTogglePlay,
  onBatchUpdateSongs,
  onUpdateBandProfiles
}) => {
  const [bands, setBands] = useState<BandProfile[]>([]);
  const [selectedBandId, setSelectedBandId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('all');
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [editingBandId, setEditingBandId] = useState<string | null>(null);

  // Active view tab inside band profile: 'overview' | 'connected_tracks' | 'album_cues'
  const [activeTab, setActiveTab] = useState<'overview' | 'connected_tracks' | 'album_cues'>('overview');

  // Track connection filter inside the modal
  const [trackSearch, setTrackSearch] = useState('');
  const [trackFilterType, setTrackFilterType] = useState<'all' | 'connected' | 'unassigned'>('all');
  const [selectedTrackIdsForBatch, setSelectedTrackIdsForBatch] = useState<string[]>([]);

  // Cue Set generation customizer state
  const [selectedMoodId, setSelectedMoodId] = useState<string>('uplifting_euphoric');
  const [selectedFlowId, setSelectedFlowId] = useState<string>('melodic_rhyme_hooks');

  // Form state for Create / Edit
  const [formName, setFormName] = useState('');
  const [formGenre, setFormGenre] = useState('');
  const [formVocalStyle, setFormVocalStyle] = useState('');
  const [formVocalGender, setFormVocalGender] = useState<'Female' | 'Male' | 'Duet' | 'Group' | 'Instrumental'>('Female');
  const [formInstruments, setFormInstruments] = useState('');
  const [formAlbumTitle, setFormAlbumTitle] = useState('');
  const [formBio, setFormBio] = useState('');
  const [formSelectedTrackIds, setFormSelectedTrackIds] = useState<string[]>([]);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const stored = getStoredBandProfiles();
      setBands(stored);
      if (stored.length > 0 && !selectedBandId) {
        setSelectedBandId(stored[0].id);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedBand = bands.find(b => b.id === selectedBandId) || bands[0];

  // Find all songs connected to this band (either by bandId, bandName, or ID in songIds array)
  const bandSongs = songs.filter(s => 
    s.bandId === selectedBand?.id || 
    selectedBand?.songIds?.includes(s.id) ||
    s.bandName?.toLowerCase() === selectedBand?.name?.toLowerCase()
  );

  const cueStatus = selectedBand ? getBandAlbumCueStatus(selectedBand, songs) : null;
  const tracksCompleted = bandSongs.length % 10;
  const albumsFinished = Math.floor(bandSongs.length / 10);

  const filteredBands = bands.filter(b => {
    const matchesSearch = b.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          b.genre.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGenre = genreFilter === 'all' || b.genre.toLowerCase().includes(genreFilter.toLowerCase());
    return matchesSearch && matchesGenre;
  });

  const availableGenres = Array.from(new Set(bands.map(b => b.genre.split('&')[0].trim())));

  // Open Create Form
  const handleOpenCreateForm = () => {
    setEditingBandId(null);
    setFormName('');
    setFormGenre('');
    setFormVocalStyle('');
    setFormVocalGender('Female');
    setFormInstruments('Master Guitars & Synths, Drum Rhythm Kit, Bassline');
    setFormAlbumTitle('');
    setFormBio('');
    setFormSelectedTrackIds([]);
    setIsCreatingNew(true);
  };

  // Open Edit Form
  const handleOpenEditForm = (band: BandProfile) => {
    setEditingBandId(band.id);
    setFormName(band.name);
    setFormGenre(band.genre);
    setFormVocalStyle(band.vocalStyle);
    setFormVocalGender(band.vocalGender);
    setFormInstruments(band.instruments?.join(', ') || '');
    setFormAlbumTitle(band.currentAlbumTitle || `${band.name} - Studio Album`);
    setFormBio(band.bio);
    setFormSelectedTrackIds(band.songIds || []);
    setIsCreatingNew(true);
  };

  // Save (Create or Edit) Band Profile
  const handleSaveBand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formGenre.trim()) return;

    const instrumentsArray = formInstruments.split(',').map(i => i.trim()).filter(Boolean);
    const bandId = editingBandId || ('band-' + formName.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 30) + '-' + Math.random().toString(36).substring(7));

    const existingBand = bands.find(b => b.id === bandId);

    const savedBand: BandProfile = {
      id: bandId,
      name: formName.trim(),
      genre: formGenre.trim(),
      subgenre: formGenre.trim(),
      label: PUBLISHING_LABEL,
      vocalStyle: formVocalStyle.trim() || `Expressive ${formGenre.trim()} lead vocal with polished stereo dynamics`,
      vocalGender: formVocalGender,
      instruments: instrumentsArray.length > 0 ? instrumentsArray : ['Master Guitars & Synths', 'Drum Rhythm Kit', 'Bassline'],
      tempoRange: existingBand?.tempoRange || { min: 100, max: 140, default: 120 },
      musicalKeys: existingBand?.musicalKeys || ['C Major', 'G Major', 'D Minor'],
      bio: formBio.trim() || `Artist signed to ${PUBLISHING_LABEL} specializing in ${formGenre.trim()}.`,
      songIds: formSelectedTrackIds,
      albumCount: Math.max(1, Math.floor(formSelectedTrackIds.length / 10) + 1),
      currentAlbumTitle: formAlbumTitle.trim() || `${formName.trim()} - Debut (Vol. 1)`,
      tracksInCurrentAlbum: formSelectedTrackIds.length % 10,
      createdAt: existingBand?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedBands = saveOrUpdateBandProfile(savedBand);
    setBands(updatedBands);
    setSelectedBandId(savedBand.id);
    setIsCreatingNew(false);
    setEditingBandId(null);

    // If tracks were selected in the create/edit form, assign them
    if (formSelectedTrackIds.length > 0) {
      const { updatedSongs } = assignTracksToBand(savedBand.id, formSelectedTrackIds, songs);
      if (onBatchUpdateSongs) onBatchUpdateSongs(updatedSongs);
    }

    if (onUpdateBandProfiles) onUpdateBandProfiles(updatedBands);
  };

  // Delete Band Profile
  const handleDeleteBand = (bandId: string) => {
    const updated = deleteBandProfile(bandId);
    setBands(updated);
    setDeleteConfirmId(null);
    if (selectedBandId === bandId) {
      setSelectedBandId(updated[0]?.id || null);
    }
    if (onUpdateBandProfiles) onUpdateBandProfiles(updated);
  };

  const handleRandomizeName = () => {
    const genre = formGenre || 'Alternative';
    const randName = generateCreativeBandName(genre);
    setFormName(randName);
    if (!formAlbumTitle) {
      setFormAlbumTitle(`${randName} - Vol. 1`);
    }
  };

  // Interactive Track Connection Handlers
  const handleToggleTrackConnection = (trackId: string) => {
    if (!selectedBand) return;

    const isConnected = bandSongs.some(s => s.id === trackId);
    if (isConnected) {
      const { updatedSongs, bandProfiles } = unassignTracksFromBand(selectedBand.id, [trackId], songs);
      setBands(bandProfiles);
      if (onBatchUpdateSongs) onBatchUpdateSongs(updatedSongs);
    } else {
      const { updatedSongs, bandProfiles } = assignTracksToBand(selectedBand.id, [trackId], songs);
      setBands(bandProfiles);
      if (onBatchUpdateSongs) onBatchUpdateSongs(updatedSongs);
    }
  };

  const handleBatchConnectTracks = () => {
    if (!selectedBand || selectedTrackIdsForBatch.length === 0) return;
    const { updatedSongs, bandProfiles } = assignTracksToBand(selectedBand.id, selectedTrackIdsForBatch, songs);
    setBands(bandProfiles);
    setSelectedTrackIdsForBatch([]);
    if (onBatchUpdateSongs) onBatchUpdateSongs(updatedSongs);
  };

  const handleBatchDisconnectTracks = () => {
    if (!selectedBand || selectedTrackIdsForBatch.length === 0) return;
    const { updatedSongs, bandProfiles } = unassignTracksFromBand(selectedBand.id, selectedTrackIdsForBatch, songs);
    setBands(bandProfiles);
    setSelectedTrackIdsForBatch([]);
    if (onBatchUpdateSongs) onBatchUpdateSongs(updatedSongs);
  };

  // Filtered Library Tracks for Connection Hub
  const filteredLibraryTracks = useMemo(() => {
    return songs.filter(song => {
      const isConnectedToBand = song.bandId === selectedBand?.id || 
                                selectedBand?.songIds?.includes(song.id) ||
                                song.bandName?.toLowerCase() === selectedBand?.name?.toLowerCase();

      if (trackFilterType === 'connected' && !isConnectedToBand) return false;
      if (trackFilterType === 'unassigned' && (song.bandId || isConnectedToBand)) return false;

      if (trackSearch) {
        const q = trackSearch.toLowerCase();
        const matchTitle = (song.title || '').toLowerCase().includes(q);
        const matchGenre = (song.genre || '').toLowerCase().includes(q);
        const matchArtist = (song.artist || song.bandName || '').toLowerCase().includes(q);
        return matchTitle || matchGenre || matchArtist;
      }
      return true;
    });
  }, [songs, selectedBand, trackFilterType, trackSearch]);

  return (
    <div 
      className="fixed inset-0 bg-black/85 backdrop-blur-md z-[200] flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      id="band-profiles-modal"
    >
      <div className="bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl max-w-5xl w-full my-auto overflow-hidden flex flex-col max-h-[94vh]">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-orange-500/20">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-black tracking-tight text-white flex items-center gap-2">
                  Band Profiles & Discography Hub
                </h3>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-amber-400" />
                  {PUBLISHING_LABEL}
                </span>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 rounded-full">
                  Batch Limit: 3 Songs / Cue
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Create artist profiles, connect library tracks, and build 10-song studio albums with locked vocal & instrument styles.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-band-profiles-modal-btn"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Layout: Sidebar + Main Stage */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden min-h-0">
          
          {/* Left: Band Roster List */}
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-800/80 bg-slate-900/40 flex flex-col p-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                <Disc className="w-3.5 h-3.5" />
                Artist Roster ({bands.length})
              </span>
              <button
                type="button"
                id="create-new-band-toggle-btn"
                onClick={handleOpenCreateForm}
                className="px-2.5 py-1 text-[11px] font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-sm shadow-orange-500/30"
              >
                <Plus className="w-3 h-3" />
                New Band
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search bands or genres..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            {/* Band Cards List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar max-h-[220px] md:max-h-none">
              {filteredBands.map(band => {
                const isSelected = selectedBand?.id === band.id;
                const songCount = songs.filter(s => s.bandId === band.id || band.songIds?.includes(s.id) || s.bandName?.toLowerCase() === band.name.toLowerCase()).length;
                const albumProgress = songCount % 10;
                const albumNum = Math.floor(songCount / 10) + 1;

                return (
                  <div
                    key={band.id}
                    className={`group relative rounded-xl border transition-all ${
                      isSelected
                        ? 'bg-gradient-to-r from-orange-950/70 to-slate-900 border-orange-500 text-white ring-1 ring-orange-500/40'
                        : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-900 text-slate-300'
                    }`}
                  >
                    <button
                      id={`band-item-${band.id}`}
                      type="button"
                      onClick={() => {
                        setSelectedBandId(band.id);
                        setIsCreatingNew(false);
                      }}
                      className="w-full text-left p-3 cursor-pointer flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold line-clamp-1 flex items-center gap-1.5 pr-12">
                          <span className="w-2 h-2 rounded-full bg-orange-400 shrink-0" />
                          {band.name}
                        </h4>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {albumProgress}/10 Trk
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span className="line-clamp-1">{band.genre}</span>
                        <span className="shrink-0 text-orange-400 font-semibold">Album #{albumNum}</span>
                      </div>
                    </button>

                    {/* Quick Edit / Delete Buttons */}
                    <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditForm(band);
                        }}
                        title="Edit Band Profile"
                        className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      {bands.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmId(band.id);
                          }}
                          title="Delete Band Profile"
                          className="p-1 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 rounded"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {/* Delete Confirmation Overlay */}
                    {deleteConfirmId === band.id && (
                      <div className="p-2 bg-rose-950/90 border border-rose-600 rounded-lg m-2 text-center text-xs space-y-1.5">
                        <p className="text-[11px] font-bold text-rose-200">Delete "{band.name}"?</p>
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteBand(band.id)}
                            className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Band Details, Track Connection Hub & 3-Song Cue Progression */}
          <div className="flex-1 p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 bg-slate-950/30">
            {isCreatingNew ? (
              /* Create / Edit Band Profile Form */
              <form onSubmit={handleSaveBand} className="space-y-4 max-w-xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h4 className="text-sm font-black text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-orange-400" />
                    {editingBandId ? `Edit Band: ${formName}` : `Create & Sign Band to ${PUBLISHING_LABEL}`}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreatingNew(false);
                      setEditingBandId(null);
                    }}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Band Name:</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={e => setFormName(e.target.value)}
                        placeholder="e.g. Cobalt Horizon"
                        className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={handleRandomizeName}
                        title="Generate creative name"
                        className="px-2 py-2 bg-slate-800 hover:bg-slate-700 text-orange-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      >
                        🎲
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Primary Genre & Style:</label>
                    <input
                      type="text"
                      required
                      value={formGenre}
                      onChange={e => setFormGenre(e.target.value)}
                      placeholder="e.g. Progressive Dark Synthwave"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Vocal Gender / Type:</label>
                    <select
                      value={formVocalGender}
                      onChange={e => setFormVocalGender(e.target.value as any)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-orange-500"
                    >
                      <option value="Female">Female Lead</option>
                      <option value="Male">Male Lead</option>
                      <option value="Duet">Duet (Male + Female)</option>
                      <option value="Group">Group / Choir Harmonies</option>
                      <option value="Instrumental">Instrumental (No Vocals)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Debut 10-Track Album Title:</label>
                    <input
                      type="text"
                      value={formAlbumTitle}
                      onChange={e => setFormAlbumTitle(e.target.value)}
                      placeholder="e.g. First Horizon"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300">Singer's Vocal Dynamic & Style (Consistent for all songs):</label>
                  <input
                    type="text"
                    value={formVocalStyle}
                    onChange={e => setFormVocalStyle(e.target.value)}
                    placeholder="e.g. Silky expressive falsetto with tape delay and wide stereo chorus"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300">Signature Instruments (comma separated):</label>
                  <input
                    type="text"
                    value={formInstruments}
                    onChange={e => setFormInstruments(e.target.value)}
                    placeholder="e.g. Roland Juno-106, Vintage Rickenbacker Bass, 808 Trap Drums, Plucked Strat"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300">Band Sonic Bio / Lore:</label>
                  <textarea
                    rows={2}
                    value={formBio}
                    onChange={e => setFormBio(e.target.value)}
                    placeholder="Sonic identity and artistic vision..."
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 resize-none"
                  />
                </div>

                {/* Pre-Connect Existing Songs from Library */}
                {songs.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                      <Link className="w-3 h-3 text-orange-400" />
                      Connect Existing Tracks from Library ({formSelectedTrackIds.length} selected):
                    </label>
                    <div className="max-h-36 overflow-y-auto space-y-1 bg-slate-900/80 p-2 rounded-xl border border-slate-800 custom-scrollbar">
                      {songs.map(s => {
                        const isChecked = formSelectedTrackIds.includes(s.id);
                        return (
                          <label 
                            key={s.id} 
                            className="flex items-center gap-2 p-1.5 hover:bg-slate-800 rounded-lg cursor-pointer text-xs text-slate-200"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  setFormSelectedTrackIds(formSelectedTrackIds.filter(id => id !== s.id));
                                } else {
                                  setFormSelectedTrackIds([...formSelectedTrackIds, s.id]);
                                }
                              }}
                              className="rounded text-orange-500 focus:ring-orange-500"
                            />
                            <span className="font-semibold truncate">{s.title || 'Untitled Track'}</span>
                            <span className="text-[10px] text-slate-400 ml-auto font-mono">{s.genre || 'Master'}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  id="save-new-band-btn"
                  className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-orange-500/25 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  {editingBandId ? 'Update Band Profile' : 'Register Band & Lock Sound Model'}
                </button>
              </form>
            ) : selectedBand ? (
              /* Selected Band View */
              <div className="space-y-5">
                
                {/* Hero Band Profile Card */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-orange-950/40 border border-slate-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-500/20 text-orange-400 border border-orange-500/40">
                          {selectedBand.genre}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
                          Label: {PUBLISHING_LABEL}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          Album #{selectedBand.albumCount || 1}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-2">
                        <h2 className="text-xl font-black text-white">
                          {selectedBand.name}
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleOpenEditForm(selectedBand)}
                          className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit Profile
                        </button>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 max-w-xl">
                        {selectedBand.bio}
                      </p>
                    </div>

                    {/* Quick Generation Actions (3-Song Batch Enforced) */}
                    <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                      {onQueueCompleteAlbum && (
                        <button
                          type="button"
                          id="queue-complete-album-cue-btn"
                          onClick={() => {
                            onQueueCompleteAlbum(selectedBand, selectedMoodId, selectedFlowId);
                            onClose();
                          }}
                          className="px-4 py-2.5 bg-gradient-to-r from-orange-500 via-amber-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white text-xs font-black rounded-xl transition-all shadow-md shadow-orange-500/25 flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Disc className="w-4 h-4" />
                          <span>Build 10-Song Album (3–4 Sets of 3 Cues)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        id="select-band-for-single-song-btn"
                        onClick={() => {
                          onSelectBandForTrack(selectedBand);
                          onClose();
                        }}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all border border-slate-700 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5 text-orange-400" />
                        <span>Queue 1 Single Song</span>
                      </button>
                    </div>
                  </div>

                  {/* Singer and Signature Instruments Traits */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-800/80">
                    <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800/80 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-orange-400">
                        <Mic2 className="w-3.5 h-3.5" />
                        Locked Vocal Dynamic ({selectedBand.vocalGender})
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedBand.vocalStyle}
                      </p>
                    </div>

                    <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800/80 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-400">
                        <Layers className="w-3.5 h-3.5" />
                        Signature Instruments Pool
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selectedBand.instruments?.map((inst, idx) => (
                          <span key={idx} className="text-[10px] font-medium px-2 py-0.5 bg-slate-900 border border-slate-700/80 rounded-md text-slate-300">
                            {inst}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sub-Tabs: 1. Connected Tracks Hub | 2. Album Cue Sets | 3. Sonic Customizer */}
                <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTab === 'overview'
                        ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <Disc className="w-3.5 h-3.5" />
                    Album & Discography ({bandSongs.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('connected_tracks')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTab === 'connected_tracks'
                        ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <Link className="w-3.5 h-3.5" />
                    Connect Tracks Hub ({songs.length} Library Tracks)
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('album_cues')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTab === 'album_cues'
                        ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Album Cue Arcs (3-Song Sets)
                  </button>
                </div>

                {/* TAB 1: Connected Tracks Hub */}
                {activeTab === 'connected_tracks' && (
                  <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                          <Link className="w-3.5 h-3.5" />
                          Track Connection Manager
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Link existing generated tracks to {selectedBand.name} or remove them from this band.
                        </p>
                      </div>

                      {/* Quick Filters */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-2" />
                          <input
                            type="text"
                            value={trackSearch}
                            onChange={e => setTrackSearch(e.target.value)}
                            placeholder="Filter library tracks..."
                            className="pl-7 pr-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 w-44"
                          />
                        </div>

                        <select
                          value={trackFilterType}
                          onChange={e => setTrackFilterType(e.target.value as any)}
                          className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 focus:outline-none focus:border-orange-500"
                        >
                          <option value="all">All Tracks ({songs.length})</option>
                          <option value="connected">Connected ({bandSongs.length})</option>
                          <option value="unassigned">Unassigned</option>
                        </select>
                      </div>
                    </div>

                    {/* Batch Actions Bar */}
                    {selectedTrackIdsForBatch.length > 0 && (
                      <div className="p-2.5 bg-orange-950/40 border border-orange-500/40 rounded-xl flex items-center justify-between gap-3 animate-in fade-in duration-150">
                        <span className="text-xs font-bold text-orange-200">
                          {selectedTrackIdsForBatch.length} track(s) selected
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleBatchConnectTracks}
                            className="px-3 py-1 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Link className="w-3 h-3" />
                            Connect to {selectedBand.name}
                          </button>
                          <button
                            type="button"
                            onClick={handleBatchDisconnectTracks}
                            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Unlink className="w-3 h-3" />
                            Disconnect
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedTrackIdsForBatch([])}
                            className="text-xs text-slate-400 hover:text-white px-1"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Track List */}
                    {filteredLibraryTracks.length === 0 ? (
                      <div className="p-8 text-center border border-dashed border-slate-800 rounded-xl space-y-2">
                        <Music className="w-7 h-7 text-slate-600 mx-auto" />
                        <p className="text-xs text-slate-400 font-medium">
                          No matching tracks found in library.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
                        {filteredLibraryTracks.map((song) => {
                          const isConnected = song.bandId === selectedBand.id || 
                                              selectedBand.songIds?.includes(song.id) ||
                                              song.bandName?.toLowerCase() === selectedBand.name.toLowerCase();
                          const isSelectedInBatch = selectedTrackIdsForBatch.includes(song.id);
                          const isPlaying = currentlyPlayingId === song.id;

                          return (
                            <div
                              key={song.id}
                              className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                                isConnected
                                  ? 'bg-orange-950/20 border-orange-500/40 text-white'
                                  : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:bg-slate-900'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isSelectedInBatch}
                                  onChange={() => {
                                    if (isSelectedInBatch) {
                                      setSelectedTrackIdsForBatch(selectedTrackIdsForBatch.filter(id => id !== song.id));
                                    } else {
                                      setSelectedTrackIdsForBatch([...selectedTrackIdsForBatch, song.id]);
                                    }
                                  }}
                                  className="rounded text-orange-500 focus:ring-orange-500 shrink-0"
                                />

                                {onTogglePlay && (
                                  <button
                                    type="button"
                                    onClick={() => onTogglePlay(song)}
                                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-all cursor-pointer shrink-0"
                                  >
                                    {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                  </button>
                                )}

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h5 className="font-extrabold truncate">
                                      {song.title || 'Studio Master Track'}
                                    </h5>
                                    {isConnected ? (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-orange-500/20 text-orange-300 font-bold border border-orange-500/30 shrink-0">
                                        Connected to {selectedBand.name}
                                      </span>
                                    ) : song.bandName ? (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 shrink-0">
                                        Linked to {song.bandName}
                                      </span>
                                    ) : (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-500 shrink-0">
                                        Unassigned
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {song.genre || 'Various'} • {song.duration || '3:00'} • {song.bpm || 120} BPM
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleToggleTrackConnection(song.id)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0 ml-2 ${
                                  isConnected
                                    ? 'bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/60'
                                    : 'bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 border border-orange-500/40'
                                }`}
                              >
                                {isConnected ? (
                                  <>
                                    <Unlink className="w-3 h-3" />
                                    <span>Disconnect</span>
                                  </>
                                ) : (
                                  <>
                                    <Link className="w-3 h-3" />
                                    <span>Connect Track</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2 & 3: Overview & Album Progression */}
                {(activeTab === 'overview' || activeTab === 'album_cues') && (
                  <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div>
                        <span className="text-[11px] font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                          <Disc className="w-4 h-4" />
                          10-Song Album Engine • 3-Song Batch Flow
                        </span>
                        <h3 className="text-sm font-black text-white mt-0.5">
                          {selectedBand.currentAlbumTitle || `${selectedBand.name} - Studio Master Album`}
                        </h3>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs font-black text-white">
                            {tracksCompleted} / 10 Tracks Recorded
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {tracksCompleted === 10 ? '🎉 Full Album Complete!' : `${10 - tracksCompleted} tracks left (${Math.ceil((10 - tracksCompleted) / 3)} cues remaining)`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 10-Track Step Indicator */}
                    <div className="grid grid-cols-10 gap-1.5">
                      {Array.from({ length: 10 }).map((_, i) => {
                        const isFilled = i < tracksCompleted;
                        const setIdx = i < 3 ? 1 : i < 6 ? 2 : i < 9 ? 3 : 4;
                        return (
                          <div
                            key={i}
                            className={`h-2.5 rounded-full transition-all ${
                              isFilled
                                ? 'bg-gradient-to-r from-orange-500 to-amber-400 shadow-sm shadow-orange-500/50'
                                : 'bg-slate-800'
                            }`}
                            title={`Track ${i + 1} of 10 (Set ${setIdx})`}
                          />
                        );
                      })}
                    </div>

                    {/* The 4 Sets of 3-Song Cues Progression Breakdown */}
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-orange-400" />
                          Album Cue Sets (3 Songs Max per Batch)
                        </h4>
                        <span className="text-[11px] text-slate-400">
                          Keeps album content, sound, and mood consistent
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {ALBUM_CUE_SETS.map((cueSet) => {
                          const isSetComplete = cueSet.trackNumbers.every(tn => tn <= tracksCompleted);
                          const isCurrentActiveSet = cueStatus?.currentSetIndex === cueSet.setIndex && !isSetComplete;
                          const tracksInSetDone = cueSet.trackNumbers.filter(tn => tn <= tracksCompleted).length;

                          return (
                            <div 
                              key={cueSet.setIndex}
                              className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                                isSetComplete 
                                  ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-200'
                                  : isCurrentActiveSet
                                    ? 'bg-orange-950/40 border-orange-500/80 text-white ring-1 ring-orange-500/40'
                                    : 'bg-slate-950/50 border-slate-800/80 text-slate-400'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-black ${
                                    isSetComplete ? 'bg-emerald-500 text-slate-950' : isCurrentActiveSet ? 'bg-orange-500 text-white' : 'bg-slate-800 text-slate-400'
                                  }`}>
                                    {isSetComplete ? '✓' : cueSet.setIndex}
                                  </span>
                                  <span className="text-xs font-extrabold line-clamp-1">{cueSet.setName.split(':')[1] || cueSet.setName}</span>
                                </div>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                                  {tracksInSetDone} / {cueSet.trackNumbers.length}
                                </span>
                              </div>

                              <p className="text-[10px] text-slate-300/80 line-clamp-2 leading-relaxed">
                                {cueSet.arcDescription}
                              </p>

                              <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-800/60">
                                <span className="font-semibold text-slate-400">{cueSet.trackRange}</span>
                                {onQueueCompleteAlbum && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onQueueCompleteAlbum(selectedBand, selectedMoodId, selectedFlowId);
                                      onClose();
                                    }}
                                    className="text-[10px] font-extrabold text-orange-400 hover:text-orange-300 cursor-pointer flex items-center gap-1"
                                  >
                                    {isSetComplete ? 'Re-queue Set' : 'Queue 3-Song Cue'}
                                    <ChevronRight className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selectable Song Mood & Lyric Flow for next album cue */}
                    <div className="p-4 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5" />
                          Sonic Customization for Cue Sets
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Locks consistent mood and vocal flow across all 3-song batches
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Mood Selector */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-extrabold uppercase text-slate-400">Song Mood</label>
                          <select
                            value={selectedMoodId}
                            onChange={e => setSelectedMoodId(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-orange-500"
                          >
                            {SONG_MOOD_PRESETS.map(m => (
                              <option key={m.id} value={m.id}>
                                {m.emoji} {m.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Lyric Flow Selector */}
                        <div className="space-y-1">
                          <label className="text-[10px] font-extrabold uppercase text-slate-400">Lyric Flow Style</label>
                          <select
                            value={selectedFlowId}
                            onChange={e => setSelectedFlowId(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-orange-500"
                          >
                            {LYRIC_FLOW_PRESETS.map(f => (
                              <option key={f.id} value={f.id}>
                                {f.emoji} {f.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Recorded Songs in Discography */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                          Recorded Tracks in Discography ({bandSongs.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => setActiveTab('connected_tracks')}
                          className="text-[11px] text-orange-400 hover:text-orange-300 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Link className="w-3 h-3" />
                          + Connect More Tracks
                        </button>
                      </div>

                      {bandSongs.length === 0 ? (
                        <div className="p-6 text-center border border-dashed border-slate-800 rounded-xl space-y-2">
                          <Music className="w-8 h-8 text-slate-600 mx-auto" />
                          <p className="text-xs text-slate-400 font-medium">
                            No songs connected to {selectedBand.name} yet.
                          </p>
                          <div className="flex justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveTab('connected_tracks')}
                              className="px-3 py-1.5 bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 border border-orange-500/40 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Link className="w-3.5 h-3.5" />
                              Connect Existing Tracks
                            </button>
                            {onQueueCompleteAlbum && (
                              <button
                                type="button"
                                onClick={() => {
                                  onQueueCompleteAlbum(selectedBand, selectedMoodId, selectedFlowId);
                                  onClose();
                                }}
                                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
                              >
                                <Plus className="w-3.5 h-3.5 text-orange-400" />
                                Queue New 3-Song Cue Set
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                          {bandSongs.map((song, idx) => {
                            const isPlaying = currentlyPlayingId === song.id;
                            const trackNumInAlbum = (idx % 10) + 1;
                            const cueSetForSong = trackNumInAlbum <= 3 ? 1 : trackNumInAlbum <= 6 ? 2 : trackNumInAlbum <= 9 ? 3 : 4;

                            return (
                              <div
                                key={song.id}
                                className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-800/80 flex items-center justify-between text-xs"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="text-[11px] font-mono font-bold text-orange-400 w-6">
                                    #{trackNumInAlbum}
                                  </span>
                                  {onTogglePlay && (
                                    <button
                                      type="button"
                                      onClick={() => onTogglePlay(song)}
                                      className="p-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-all cursor-pointer"
                                    >
                                      {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                    </button>
                                  )}
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h5 className="font-extrabold text-white line-clamp-1">
                                        {song.title || 'Studio Master Track'}
                                      </h5>
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono">
                                        Cue Set {cueSetForSong}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-400">
                                      {song.genre || selectedBand.genre} • {song.bpm || selectedBand.tempoRange.default} BPM • ISRC: {song.isrc || 'Pending'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleTrackConnection(song.id)}
                                    title="Disconnect from band"
                                    className="p-1 text-slate-500 hover:text-rose-400 rounded"
                                  >
                                    <Unlink className="w-3 h-3" />
                                  </button>
                                  <span className="text-[10px] text-slate-500 font-mono hidden sm:inline-block">
                                    {PUBLISHING_LABEL}
                                  </span>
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
            ) : null}
          </div>

        </div>

      </div>
    </div>
  );
};
