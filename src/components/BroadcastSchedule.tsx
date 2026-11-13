import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Calendar, 
  Clock, 
  Play, 
  Pause, 
  Plus, 
  Trash2, 
  X, 
  Search, 
  Filter, 
  Shuffle, 
  Layers, 
  Music, 
  Radio, 
  RadioTower, 
  ChevronRight, 
  ChevronDown, 
  Sparkles, 
  GripVertical, 
  ArrowUp, 
  ArrowDown, 
  Check, 
  Copy, 
  Download, 
  Upload, 
  Sliders, 
  Zap, 
  Disc, 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  CheckCircle2, 
  ListMusic, 
  Eye, 
  Flame, 
  Sun, 
  Moon, 
  Sunset, 
  Sunrise 
} from 'lucide-react';
import { SongResult } from '../../types';
import { detectTrackGenre } from '../utils/genreDetector';
import { sortTracksForSmoothTransitions } from '../utils/tempoUtils';

export type ScheduleDay = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday' | 'daily_default';

export interface HourlySlot {
  hour: number; // 0 to 23
  label: string; // "00:00 - 01:00", "01:00 - 02:00", etc.
  display12h: string; // "12:00 AM - 01:00 AM"
  timePeriod: 'late_night' | 'early_morning' | 'morning_drive' | 'midday' | 'afternoon_drive' | 'evening' | 'prime_night';
  themeTitle: string;
  genre: string;
  trackIds: string[];
  targetMinutes: number; // default 60
  customNotes?: string;
}

export interface BroadcastScheduleData {
  version: number;
  lastUpdated: string;
  activeDay: ScheduleDay;
  days: Record<ScheduleDay, HourlySlot[]>;
  autoAdvanceLiveHour?: boolean;
}

export interface BroadcastScheduleProps {
  allSongs: SongResult[];
  onClose?: () => void;
  onLoadHourToOnAirCue?: (tracks: SongResult[]) => void;
  onLaunchStationWithTracks?: (tracks: SongResult[]) => void;
  getPlayableAudioUrl?: (url: string | null | undefined, trackId?: string) => string;
}

const DAYS_CONFIG: { id: ScheduleDay; label: string; short: string }[] = [
  { id: 'daily_default', label: '⚡ Daily Master', short: 'Master' },
  { id: 'monday', label: 'Monday', short: 'Mon' },
  { id: 'tuesday', label: 'Tuesday', short: 'Tue' },
  { id: 'wednesday', label: 'Wednesday', short: 'Wed' },
  { id: 'thursday', label: 'Thursday', short: 'Thu' },
  { id: 'friday', label: 'Friday', short: 'Fri' },
  { id: 'saturday', label: 'Saturday', short: 'Sat' },
  { id: 'sunday', label: 'Sunday', short: 'Sun' },
];

const CURATED_GENRES = [
  'Synthwave / Cyberpunk',
  'Pop / Contemporary',
  'Rock / Hard Rock',
  'Hip-Hop / Rap',
  'EDM / House',
  'Lo-Fi Chill / Chillhop',
  'R&B / Soul',
  'Acoustic / Folk',
  'Ambient / Experimental',
  'Industrial Prog Metal',
  'Cinematic / Orchestral',
  'Jazz / Fusion',
];

const PERIOD_THEMES: Record<number, { period: HourlySlot['timePeriod']; defaultGenre: string; defaultTitle: string; icon: any }> = {
  0: { period: 'late_night', defaultGenre: 'Lo-Fi Chill / Chillhop', defaultTitle: 'Midnight Lo-Fi & Beats', icon: Moon },
  1: { period: 'late_night', defaultGenre: 'Ambient / Experimental', defaultTitle: 'Deep Midnight Soundscapes', icon: Moon },
  2: { period: 'late_night', defaultGenre: 'Ambient / Experimental', defaultTitle: 'Overnight Drift', icon: Moon },
  3: { period: 'late_night', defaultGenre: 'Lo-Fi Chill / Chillhop', defaultTitle: 'The 3 AM Chill Zone', icon: Moon },
  4: { period: 'early_morning', defaultGenre: 'Ambient / Experimental', defaultTitle: 'Dawn Horizon Transitions', icon: Sunrise },
  5: { period: 'early_morning', defaultGenre: 'Acoustic / Folk', defaultTitle: 'Early Bird Acoustic Awakening', icon: Sunrise },
  6: { period: 'morning_drive', defaultGenre: 'Acoustic / Folk', defaultTitle: 'Morning Coffee Acoustic', icon: Sunrise },
  7: { period: 'morning_drive', defaultGenre: 'Pop / Contemporary', defaultTitle: 'Morning Drive Time Hits', icon: Sun },
  8: { period: 'morning_drive', defaultGenre: 'Pop / Contemporary', defaultTitle: 'Morning Energy & Upbeat Flow', icon: Sun },
  9: { period: 'midday', defaultGenre: 'Pop / Contemporary', defaultTitle: 'Mid-Morning Station Prime', icon: Sun },
  10: { period: 'midday', defaultGenre: 'R&B / Soul', defaultTitle: 'Smooth Midday Soul & R&B', icon: Sun },
  11: { period: 'midday', defaultGenre: 'Pop / Contemporary', defaultTitle: 'Lunchtime Top Rotation', icon: Sun },
  12: { period: 'midday', defaultGenre: 'Rock / Hard Rock', defaultTitle: 'High Noon Rock Anthems', icon: Sun },
  13: { period: 'midday', defaultGenre: 'Hip-Hop / Rap', defaultTitle: 'Afternoon Beats & Hip-Hop', icon: Sun },
  14: { period: 'afternoon_drive', defaultGenre: 'EDM / House', defaultTitle: 'Club Energy Afternoon Drive', icon: Sun },
  15: { period: 'afternoon_drive', defaultGenre: 'Rock / Hard Rock', defaultTitle: 'Drive Home Rock Hour', icon: Sunset },
  16: { period: 'afternoon_drive', defaultGenre: 'Synthwave / Cyberpunk', defaultTitle: 'Sunset Synthwave Cruising', icon: Sunset },
  17: { period: 'afternoon_drive', defaultGenre: 'Pop / Contemporary', defaultTitle: 'Rush Hour Hit Parade', icon: Sunset },
  18: { period: 'evening', defaultGenre: 'Hip-Hop / Rap', defaultTitle: 'Evening Urban Heavy Rotation', icon: Sunset },
  19: { period: 'evening', defaultGenre: 'Synthwave / Cyberpunk', defaultTitle: 'Neon Twilight Synthwave', icon: Sunset },
  20: { period: 'prime_night', defaultGenre: 'EDM / House', defaultTitle: 'Prime Time Dance & Club Hits', icon: Moon },
  21: { period: 'prime_night', defaultGenre: 'Rock / Hard Rock', defaultTitle: 'Late Prime Power Rock', icon: Moon },
  22: { period: 'prime_night', defaultGenre: 'Synthwave / Cyberpunk', defaultTitle: 'Cyberpunk Night Drive', icon: Moon },
  23: { period: 'late_night', defaultGenre: 'Lo-Fi Chill / Chillhop', defaultTitle: 'Late Night Chilldown', icon: Moon }
};

function formatHour12(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? 'AM' : 'PM';
  const nextH = (hour + 1) % 12 === 0 ? 12 : (hour + 1) % 12;
  const nextAmpm = (hour + 1) < 12 || (hour + 1) === 24 ? (hour + 1 === 24 ? 'AM' : ampm) : 'PM';
  return `${h}:00 ${ampm} - ${nextH}:00 ${nextAmpm}`;
}

function formatHour24(hour: number): string {
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const next = (hour + 1) % 24;
  return `${pad(hour)}:00 - ${pad(next)}:00`;
}

function getTrackEstimatedSeconds(song: SongResult): number {
  if (typeof (song as any).durationSeconds === 'number' && (song as any).durationSeconds > 0) {
    return (song as any).durationSeconds;
  }
  if (typeof (song as any).durationMs === 'number' && (song as any).durationMs > 0) {
    return Math.round((song as any).durationMs / 1000);
  }
  if (song.duration === 'Clip (30s)') return 30;
  if (song.duration === 'Lyria 3.5 (3 Min)') return 180;
  if (song.duration === 'Pro') return 120;
  return 195; // default ~3:15
}

function formatDurationMinSec(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function createDefault24Slots(): HourlySlot[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const config = PERIOD_THEMES[hour] || {
      period: 'midday',
      defaultGenre: 'Pop / Contemporary',
      defaultTitle: `Hour ${hour} Program`,
      icon: Sun
    };
    return {
      hour,
      label: formatHour24(hour),
      display12h: formatHour12(hour),
      timePeriod: config.period,
      themeTitle: config.defaultTitle,
      genre: config.defaultGenre,
      trackIds: [],
      targetMinutes: 60
    };
  });
}

const STORAGE_KEY = 'rlm_broadcast_schedule_v2';

export const BroadcastSchedule: React.FC<BroadcastScheduleProps> = ({
  allSongs,
  onClose,
  onLoadHourToOnAirCue,
  onLaunchStationWithTracks,
  getPlayableAudioUrl
}) => {
  // Current real-world time for live highlight
  const [currentHour, setCurrentHour] = useState<number>(new Date().getHours());
  const [currentDayOfWeek, setCurrentDayOfWeek] = useState<ScheduleDay>(() => {
    const d = new Date().getDay();
    const map: Record<number, ScheduleDay> = {
      0: 'sunday',
      1: 'monday',
      2: 'tuesday',
      3: 'wednesday',
      4: 'thursday',
      5: 'friday',
      6: 'saturday'
    };
    return map[d] || 'monday';
  });

  // Selected Day View
  const [selectedDay, setSelectedDay] = useState<ScheduleDay>('daily_default');

  // Broadcast Schedule State
  const [scheduleData, setScheduleData] = useState<BroadcastScheduleData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.days) {
          return parsed;
        }
      }
    } catch {}

    const defaultDays: Record<ScheduleDay, HourlySlot[]> = {
      daily_default: createDefault24Slots(),
      monday: createDefault24Slots(),
      tuesday: createDefault24Slots(),
      wednesday: createDefault24Slots(),
      thursday: createDefault24Slots(),
      friday: createDefault24Slots(),
      saturday: createDefault24Slots(),
      sunday: createDefault24Slots()
    };

    return {
      version: 2,
      lastUpdated: new Date().toISOString(),
      activeDay: 'daily_default',
      days: defaultDays,
      autoAdvanceLiveHour: true
    };
  });

  // Audio Preview State
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Library Search & Filter State
  const [librarySearch, setLibrarySearch] = useState('');
  const [selectedLibraryGenre, setSelectedLibraryGenre] = useState<string>('All');
  const [libraryBpmFilter, setLibraryBpmFilter] = useState<'all' | 'slow' | 'mid' | 'fast'>('all');
  const [sidebarTab, setSidebarTab] = useState<'tracks' | 'genre_playlists'>('tracks');

  // Drag & Drop State
  const [draggedTrackId, setDraggedTrackId] = useState<string | null>(null);
  const [draggedGenre, setDraggedGenre] = useState<string | null>(null);
  const [dragOverHour, setDragOverHour] = useState<number | null>(null);

  // Expanded Slot details
  const [expandedHours, setExpandedHours] = useState<Record<number, boolean>>({});
  const [notification, setNotification] = useState<string | null>(null);

  // Auto-save to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scheduleData));
    } catch (e) {
      console.warn('Failed to save broadcast schedule to localStorage', e);
    }
  }, [scheduleData]);

  // Real-time clock updater
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentHour(now.getHours());
      const d = now.getDay();
      const map: Record<number, ScheduleDay> = {
        0: 'sunday',
        1: 'monday',
        2: 'tuesday',
        3: 'wednesday',
        4: 'thursday',
        5: 'friday',
        6: 'saturday'
      };
      setCurrentDayOfWeek(map[d] || 'monday');
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Quick Notification Banner
  const showNotice = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Map of all tracks by ID for rapid lookup
  const songMap = useMemo(() => {
    const map = new Map<string, SongResult>();
    allSongs.forEach(s => map.set(s.id, s));
    return map;
  }, [allSongs]);

  // Compute detected genres for all tracks
  const enrichedSongs = useMemo(() => {
    return allSongs.map(s => {
      const detection = detectTrackGenre(s);
      return {
        ...s,
        detectedGenre: (s as any).genre || detection.detectedGenre,
        estimatedDuration: getTrackEstimatedSeconds(s)
      };
    });
  }, [allSongs]);

  // Group library songs by genre for the "Genre Playlists" tab
  const genrePlaylists = useMemo(() => {
    const map = new Map<string, typeof enrichedSongs>();
    enrichedSongs.forEach(s => {
      const g = s.detectedGenre || 'Alternative';
      const existing = map.get(g) || [];
      existing.push(s);
      map.set(g, existing);
    });

    return Array.from(map.entries()).map(([genre, tracks]) => {
      const totalSec = tracks.reduce((acc, t) => acc + t.estimatedDuration, 0);
      return {
        genre,
        tracks,
        trackCount: tracks.length,
        totalSeconds: totalSec,
        durationFormatted: formatDurationMinSec(totalSec)
      };
    }).sort((a, b) => b.trackCount - a.trackCount);
  }, [enrichedSongs]);

  // Filtered Library Tracks
  const filteredLibrarySongs = useMemo(() => {
    return enrichedSongs.filter(s => {
      // Search
      if (librarySearch.trim()) {
        const q = librarySearch.toLowerCase();
        const matchesTitle = (s.title || '').toLowerCase().includes(q);
        const matchesGenre = (s.detectedGenre || '').toLowerCase().includes(q);
        const matchesPrompt = (s.fullPrompt || '').toLowerCase().includes(q) || (s.originalPrompt || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesGenre && !matchesPrompt) return false;
      }

      // Genre filter
      if (selectedLibraryGenre !== 'All' && s.detectedGenre !== selectedLibraryGenre) {
        return false;
      }

      // BPM filter
      if (libraryBpmFilter !== 'all') {
        const bpm = (s as any).bpm || 110;
        if (libraryBpmFilter === 'slow' && bpm > 95) return false;
        if (libraryBpmFilter === 'mid' && (bpm < 95 || bpm > 125)) return false;
        if (libraryBpmFilter === 'fast' && bpm < 125) return false;
      }

      return true;
    });
  }, [enrichedSongs, librarySearch, selectedLibraryGenre, libraryBpmFilter]);

  // Current active day's slots
  const currentSlots: HourlySlot[] = useMemo(() => {
    const daySlots = scheduleData.days[selectedDay];
    if (daySlots && daySlots.length === 24) {
      return daySlots;
    }
    return createDefault24Slots();
  }, [scheduleData, selectedDay]);

  // Preview track audio playback
  const handleTogglePreview = (track: SongResult) => {
    if (previewTrackId === track.id && isPlayingPreview) {
      previewAudioRef.current?.pause();
      setIsPlayingPreview(false);
      setPreviewTrackId(null);
      return;
    }

    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
      previewAudioRef.current.onended = () => {
        setIsPlayingPreview(false);
        setPreviewTrackId(null);
      };
    }

    const audioUrl = getPlayableAudioUrl 
      ? getPlayableAudioUrl(track.audioUrl, track.id)
      : (track.audioUrl || (track.id ? `/api/vault/audio/${track.id}` : ''));

    if (audioUrl) {
      previewAudioRef.current.src = audioUrl;
      previewAudioRef.current.play().then(() => {
        setPreviewTrackId(track.id);
        setIsPlayingPreview(true);
      }).catch(err => {
        console.warn('Preview playback failed:', err);
        showNotice('Could not play track preview');
      });
    }
  };

  // --- SLOT MODIFICATION HELPERS ---
  const updateSlot = (hour: number, updater: (prev: HourlySlot) => HourlySlot) => {
    setScheduleData(prev => {
      const currentDaySlots = [...(prev.days[selectedDay] || createDefault24Slots())];
      const targetIdx = currentDaySlots.findIndex(s => s.hour === hour);
      if (targetIdx >= 0) {
        currentDaySlots[targetIdx] = updater(currentDaySlots[targetIdx]);
      }
      return {
        ...prev,
        lastUpdated: new Date().toISOString(),
        days: {
          ...prev.days,
          [selectedDay]: currentDaySlots
        }
      };
    });
  };

  // Add a track to a specific hour
  const handleAddTrackToHour = (hour: number, trackId: string) => {
    updateSlot(hour, slot => {
      if (slot.trackIds.includes(trackId)) {
        showNotice('Track is already scheduled in this hour');
        return slot;
      }
      showNotice(`Added track to ${slot.display12h}`);
      return {
        ...slot,
        trackIds: [...slot.trackIds, trackId]
      };
    });
  };

  // Remove a track from an hour
  const handleRemoveTrackFromHour = (hour: number, trackIndex: number) => {
    updateSlot(hour, slot => {
      const next = [...slot.trackIds];
      next.splice(trackIndex, 1);
      return { ...slot, trackIds: next };
    });
  };

  // Reorder tracks inside an hour
  const handleMoveTrackOrder = (hour: number, index: number, direction: 'up' | 'down') => {
    updateSlot(hour, slot => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= slot.trackIds.length) return slot;
      const next = [...slot.trackIds];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return { ...slot, trackIds: next };
    });
  };

  // Add Entire Genre Playlist to an Hour
  const handleAddGenrePlaylistToHour = (hour: number, genreName: string, fillTarget: 'all' | 'target_60m' = 'all') => {
    const matchingTracks = enrichedSongs.filter(s => s.detectedGenre === genreName);
    if (matchingTracks.length === 0) {
      showNotice(`No tracks found matching genre: ${genreName}`);
      return;
    }

    updateSlot(hour, slot => {
      let selectedIds: string[] = [];
      if (fillTarget === 'target_60m') {
        let accSec = 0;
        for (const t of matchingTracks) {
          selectedIds.push(t.id);
          accSec += t.estimatedDuration;
          if (accSec >= 54 * 60) break; // ~54 to 60 mins
        }
      } else {
        selectedIds = matchingTracks.map(t => t.id);
      }

      // Merge avoiding duplicates while preserving order
      const newIds = Array.from(new Set([...slot.trackIds, ...selectedIds]));
      showNotice(`Added ${selectedIds.length} ${genreName} tracks to ${slot.display12h}`);
      return {
        ...slot,
        genre: genreName,
        themeTitle: `${genreName.split('/')[0].trim()} Hour`,
        trackIds: newIds
      };
    });
  };

  // Auto-Fill Hour to ~60 Minutes using Slot's assigned genre
  const handleSmartFillHour = (hour: number) => {
    const slot = currentSlots.find(s => s.hour === hour);
    if (!slot) return;

    const genre = slot.genre || 'Pop / Contemporary';
    handleAddGenrePlaylistToHour(hour, genre, 'target_60m');
  };

  // Shuffle Tracks in an Hour
  const handleShuffleHour = (hour: number) => {
    updateSlot(hour, slot => {
      const shuffled = [...slot.trackIds].sort(() => Math.random() - 0.5);
      showNotice(`Shuffled tracks in ${slot.display12h}`);
      return { ...slot, trackIds: shuffled };
    });
  };

  // Sort by BPM smooth arc
  const handleBpmSmoothArcHour = (hour: number) => {
    updateSlot(hour, slot => {
      const tracks = slot.trackIds.map(id => songMap.get(id)).filter(Boolean) as SongResult[];
      const sorted = sortTracksForSmoothTransitions(tracks, 'energy_arc');
      showNotice(`Sorted ${slot.display12h} into smooth BPM energy arc`);
      return { ...slot, trackIds: sorted.map(s => s.id) };
    });
  };

  // Clear an Hour
  const handleClearHour = (hour: number) => {
    updateSlot(hour, slot => ({ ...slot, trackIds: [] }));
    showNotice(`Cleared Hour ${hour}`);
  };

  // 1-Click Smart 24-Hour Genre Template Program
  const handleApplySmartStationTemplate = () => {
    if (!window.confirm('Apply the 24-Hour Smart Radio Dayparting Template? This will set genre themes across all 24 hours and auto-schedule your library tracks into matching blocks.')) {
      return;
    }

    setScheduleData(prev => {
      const templateSlots: HourlySlot[] = createDefault24Slots().map(slot => {
        // Find matching tracks in library for this slot's default genre
        const matching = enrichedSongs.filter(s => s.detectedGenre === slot.genre);
        let chosenIds: string[] = [];
        let accSec = 0;
        // Grab up to ~55-60 min of music
        for (const t of matching) {
          chosenIds.push(t.id);
          accSec += t.estimatedDuration;
          if (accSec >= 54 * 60) break;
        }

        // Fallback: If no genre match, distribute general tracks
        if (chosenIds.length === 0 && enrichedSongs.length > 0) {
          const sliceStart = (slot.hour * 3) % enrichedSongs.length;
          chosenIds = enrichedSongs.slice(sliceStart, sliceStart + 5).map(s => s.id);
        }

        return {
          ...slot,
          trackIds: chosenIds
        };
      });

      return {
        ...prev,
        lastUpdated: new Date().toISOString(),
        days: {
          ...prev.days,
          [selectedDay]: templateSlots
        }
      };
    });

    showNotice(`Programmed complete 24-hour smart radio schedule for ${selectedDay.toUpperCase()}`);
  };

  // Copy Current Day Schedule to All Days
  const handleCopyDayToAllDays = () => {
    if (!window.confirm(`Copy ${selectedDay.toUpperCase()}'s 24-hour schedule to ALL days of the week?`)) {
      return;
    }
    const currentDaySlots = scheduleData.days[selectedDay] || createDefault24Slots();
    setScheduleData(prev => ({
      ...prev,
      lastUpdated: new Date().toISOString(),
      days: {
        daily_default: JSON.parse(JSON.stringify(currentDaySlots)),
        monday: JSON.parse(JSON.stringify(currentDaySlots)),
        tuesday: JSON.parse(JSON.stringify(currentDaySlots)),
        wednesday: JSON.parse(JSON.stringify(currentDaySlots)),
        thursday: JSON.parse(JSON.stringify(currentDaySlots)),
        friday: JSON.parse(JSON.stringify(currentDaySlots)),
        saturday: JSON.parse(JSON.stringify(currentDaySlots)),
        sunday: JSON.parse(JSON.stringify(currentDaySlots))
      }
    }));
    showNotice('Copied schedule to all 7 days of the week!');
  };

  // Clear entire day
  const handleClearEntireDay = () => {
    if (!window.confirm(`Clear all tracks from ${selectedDay.toUpperCase()}'s schedule?`)) {
      return;
    }
    setScheduleData(prev => {
      const resetSlots = (prev.days[selectedDay] || createDefault24Slots()).map(s => ({ ...s, trackIds: [] }));
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDay]: resetSlots
        }
      };
    });
    showNotice(`Cleared all tracks from ${selectedDay}`);
  };

  // Export Schedule JSON
  const handleExportScheduleJson = () => {
    const jsonStr = JSON.stringify(scheduleData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `radio_station_broadcast_schedule_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Broadcast schedule exported to JSON');
  };

  // Import Schedule JSON
  const handleImportScheduleJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed && parsed.days) {
          setScheduleData(parsed);
          showNotice('Broadcast schedule imported successfully!');
        } else {
          showNotice('Invalid schedule JSON file format');
        }
      } catch {
        showNotice('Failed to parse schedule JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Send hour to on-air cue
  const handleSendHourToOnAir = (hour: number) => {
    const slot = currentSlots.find(s => s.hour === hour);
    if (!slot || slot.trackIds.length === 0) {
      showNotice('No tracks scheduled in this hour to send');
      return;
    }

    const scheduledTracks = slot.trackIds
      .map(id => songMap.get(id))
      .filter(Boolean) as SongResult[];

    if (onLoadHourToOnAirCue) {
      onLoadHourToOnAirCue(scheduledTracks);
      showNotice(`Loaded ${scheduledTracks.length} tracks from ${slot.display12h} into On-Air Rotation Cue!`);
    } else {
      // Direct localStorage sync
      localStorage.setItem('rlm_radio_rotation_ids', JSON.stringify(scheduledTracks.map(s => s.id)));
      showNotice(`Loaded ${scheduledTracks.length} tracks into On-Air Cue List!`);
    }
  };

  // --- DRAG AND DROP EVENT HANDLERS ---
  const handleDragStartTrack = (e: React.DragEvent, trackId: string) => {
    setDraggedTrackId(trackId);
    setDraggedGenre(null);
    e.dataTransfer.setData('text/plain', trackId);
    e.dataTransfer.setData('application/x-rlm-track-id', trackId);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const handleDragStartGenre = (e: React.DragEvent, genreName: string) => {
    setDraggedGenre(genreName);
    setDraggedTrackId(null);
    e.dataTransfer.setData('text/plain', genreName);
    e.dataTransfer.setData('application/x-rlm-genre', genreName);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDragOverSlot = (e: React.DragEvent, hour: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (dragOverHour !== hour) {
      setDragOverHour(hour);
    }
  };

  const handleDragLeaveSlot = (hour: number) => {
    if (dragOverHour === hour) {
      setDragOverHour(null);
    }
  };

  const handleDropOnSlot = (e: React.DragEvent, hour: number) => {
    e.preventDefault();
    setDragOverHour(null);

    const droppedTrackId = e.dataTransfer.getData('application/x-rlm-track-id') || draggedTrackId;
    const droppedGenre = e.dataTransfer.getData('application/x-rlm-genre') || draggedGenre;

    if (droppedTrackId) {
      handleAddTrackToHour(hour, droppedTrackId);
    } else if (droppedGenre) {
      handleAddGenrePlaylistToHour(hour, droppedGenre, 'target_60m');
    }

    setDraggedTrackId(null);
    setDraggedGenre(null);
  };

  // Scroll to current hour
  const scrollToCurrentHour = () => {
    const el = document.getElementById(`schedule-hour-slot-${currentHour}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Flash highlight
      el.classList.add('ring-2', 'ring-rose-500');
      setTimeout(() => el.classList.remove('ring-2', 'ring-rose-500'), 2500);
    }
  };

  // Toggle slot expansion
  const toggleHourExpand = (hour: number) => {
    setExpandedHours(prev => ({
      ...prev,
      [hour]: !prev[hour]
    }));
  };

  // Compute total statistics
  const scheduleStats = useMemo(() => {
    let totalScheduledTracks = 0;
    let totalScheduledSeconds = 0;
    let filledHoursCount = 0;

    currentSlots.forEach(s => {
      if (s.trackIds.length > 0) {
        filledHoursCount++;
        totalScheduledTracks += s.trackIds.length;
        s.trackIds.forEach(id => {
          const song = songMap.get(id);
          if (song) {
            totalScheduledSeconds += getTrackEstimatedSeconds(song);
          }
        });
      }
    });

    return {
      filledHoursCount,
      totalScheduledTracks,
      totalHoursMinutes: Math.round(totalScheduledSeconds / 60)
    };
  }, [currentSlots, songMap]);

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100 overflow-hidden select-none">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-20 right-6 z-50 bg-purple-600 text-white px-4 py-2.5 rounded-xl shadow-xl border border-purple-400/50 flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-top-3">
          <Sparkles className="w-4 h-4 text-purple-200" />
          <span>{notification}</span>
        </div>
      )}

      {/* TOP HEADER & DAY SELECTOR */}
      <div className="bg-slate-900/90 border-b border-slate-800 p-3 sm:p-4 shrink-0 flex flex-col gap-3 backdrop-blur-md">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-purple-900/40">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                  Broadcast Schedule
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-purple-950 text-purple-300 border border-purple-700/50">
                  24/7 AI Radio Grid
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800 text-slate-300">
                  {scheduleStats.filledHoursCount}/24 Hours Scheduled ({scheduleStats.totalScheduledTracks} Tracks)
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Drag tracks or drop whole genre playlists into 1-hour slots. Synchronized to live radio clock.
              </p>
            </div>
          </div>

          {/* Quick Action Tools */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={scrollToCurrentHour}
              className="px-2.5 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="Jump to Current Live Hour"
            >
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>Live Slot ({formatHour12(currentHour).split('-')[0].trim()})</span>
            </button>

            <button
              onClick={handleApplySmartStationTemplate}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="Auto-program all 24 hours with cohesive genre dayparting (Morning, Pop, Rock, Synthwave, Lo-Fi)"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-200" />
              <span className="hidden sm:inline">24H Smart Template</span>
            </button>

            <button
              onClick={handleCopyDayToAllDays}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all border border-slate-700 cursor-pointer"
              title="Copy current day schedule to all days"
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sync All Days</span>
            </button>

            <button
              onClick={handleExportScheduleJson}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
              title="Export Schedule JSON"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <label
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
              title="Import Schedule JSON"
            >
              <Upload className="w-3.5 h-3.5" />
              <input type="file" accept=".json" onChange={handleImportScheduleJson} className="hidden" />
            </label>

            <button
              onClick={handleClearEntireDay}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 border border-slate-700 hover:border-rose-700/50 cursor-pointer"
              title="Clear all tracks in current day"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* DAY TABS */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide border-t border-slate-800/80 pt-2">
          {DAYS_CONFIG.map(day => {
            const isToday = currentDayOfWeek === day.id;
            const isSelected = selectedDay === day.id;
            const daySlots = scheduleData.days[day.id] || [];
            const trackCount = daySlots.reduce((acc, s) => acc + s.trackIds.length, 0);

            return (
              <button
                key={day.id}
                onClick={() => setSelectedDay(day.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer relative ${
                  isSelected
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-900/30'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <span>{day.label}</span>
                {isToday && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" title="Today" />
                )}
                <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono ${
                  isSelected ? 'bg-purple-800 text-purple-200' : 'bg-slate-700 text-slate-300'
                }`}>
                  {trackCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN CONTENT WORKSPACE: 2-COLUMN SPLIT */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        
        {/* LEFT DOCK: LIBRARY & GENRE PLAYLISTS (DRAGGABLE SOURCE) */}
        <div className="w-full md:w-80 lg:w-96 bg-slate-900/70 border-r border-slate-800 flex flex-col shrink-0 h-1/3 md:h-full overflow-hidden">
          {/* Dock Tab Selector */}
          <div className="p-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl w-full">
              <button
                onClick={() => setSidebarTab('tracks')}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  sidebarTab === 'tracks' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>Library Tracks ({filteredLibrarySongs.length})</span>
              </button>
              <button
                onClick={() => setSidebarTab('genre_playlists')}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  sidebarTab === 'genre_playlists' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Playlists by Genre ({genrePlaylists.length})</span>
              </button>
            </div>
          </div>

          {/* DOCK CONTENT: TRACKS TAB */}
          {sidebarTab === 'tracks' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Search & Genre Filters */}
              <div className="p-2.5 border-b border-slate-800/80 flex flex-col gap-2 bg-slate-900/40">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Filter tracks by title, genre, prompt..."
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
                  />
                  {librarySearch && (
                    <button
                      onClick={() => setLibrarySearch('')}
                      className="absolute right-2 top-2 text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Genre Filter Pills */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide">
                  {['All', ...CURATED_GENRES.map(g => g.split('/')[0].trim())].map(gName => (
                    <button
                      key={gName}
                      onClick={() => setSelectedLibraryGenre(gName === 'All' ? 'All' : gName)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        selectedLibraryGenre === gName || (selectedLibraryGenre !== 'All' && selectedLibraryGenre.includes(gName))
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {gName}
                    </button>
                  ))}
                </div>
              </div>

              {/* Draggable Tracks List */}
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5 scrollbar-thin">
                {filteredLibrarySongs.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    <Music className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p>No tracks match current filters.</p>
                  </div>
                ) : (
                  filteredLibrarySongs.map(song => {
                    const isPreviewing = previewTrackId === song.id && isPlayingPreview;
                    return (
                      <div
                        key={song.id}
                        draggable={true}
                        onDragStart={(e) => handleDragStartTrack(e, song.id)}
                        className="group flex items-center justify-between p-2 rounded-xl bg-slate-850 hover:bg-slate-800 border border-slate-800 hover:border-purple-500/50 transition-all cursor-grab active:cursor-grabbing shadow-sm"
                        title="Drag into any hourly slot to schedule"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <GripVertical className="w-3.5 h-3.5 text-slate-600 group-hover:text-purple-400 shrink-0" />
                          
                          {/* Play Preview Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTogglePreview(song);
                            }}
                            className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              isPreviewing ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {isPreviewing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                          </button>

                          {/* Track Details */}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-200 truncate group-hover:text-white">
                              {song.title || 'Untitled Track'}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                              <span className="text-purple-400 font-semibold truncate max-w-[90px]">
                                {song.detectedGenre.split('/')[0].trim()}
                              </span>
                              <span>•</span>
                              <span className="font-mono">{formatDurationMinSec(song.estimatedDuration)}</span>
                              {(song as any).bpm && (
                                <>
                                  <span>•</span>
                                  <span className="font-mono">{(song as any).bpm} BPM</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Quick Add Menu */}
                        <div className="shrink-0 flex items-center gap-1">
                          <button
                            onClick={() => handleAddTrackToHour(currentHour, song.id)}
                            className="p-1 rounded bg-slate-800 hover:bg-purple-600 text-slate-400 hover:text-white text-[10px] font-bold transition-colors cursor-pointer"
                            title={`Add to current live hour (${formatHour12(currentHour).split('-')[0].trim()})`}
                          >
                            + Live
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* DOCK CONTENT: GENRE PLAYLISTS TAB */}
          {sidebarTab === 'genre_playlists' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="p-2.5 border-b border-slate-800/80 bg-slate-900/40 text-[11px] text-slate-400">
                Drag a whole genre playlist into any hour, or drop to replace an entire time slot.
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 scrollbar-thin">
                {genrePlaylists.map(gp => (
                  <div
                    key={gp.genre}
                    draggable={true}
                    onDragStart={(e) => handleDragStartGenre(e, gp.genre)}
                    className="p-3 rounded-xl bg-slate-850 hover:bg-slate-800 border border-slate-800 hover:border-purple-500/60 transition-all cursor-grab active:cursor-grabbing group shadow-sm flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-3.5 h-3.5 text-slate-600 group-hover:text-purple-400 shrink-0" />
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-white group-hover:text-purple-300 truncate">
                            {gp.genre}
                          </h4>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {gp.trackCount} Tracks • ~{gp.durationFormatted} min total
                          </span>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-purple-950 text-purple-300 border border-purple-800/50 text-[10px] font-extrabold">
                        Playlist
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px]">
                      <span className="text-slate-400 italic">Drag to drop into slot</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleAddGenrePlaylistToHour(currentHour, gp.genre, 'target_60m')}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-purple-600 text-slate-300 hover:text-white font-bold transition-colors cursor-pointer"
                          title="Fill current hour with ~60 min from this genre"
                        >
                          + Live Hour
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT AREA: 24 HOURLY TIME SLOTS GRID */}
        <div className="flex-1 flex flex-col overflow-y-auto p-3 sm:p-5 bg-slate-950 scrollbar-thin">
          <div className="max-w-5xl mx-auto w-full space-y-3">
            
            {/* Legend / Instructions Bar */}
            <div className="flex items-center justify-between text-xs text-slate-400 px-1 pb-1">
              <span className="font-semibold text-slate-300">
                24-Hour Programming Matrix ({DAYS_CONFIG.find(d => d.id === selectedDay)?.label})
              </span>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="flex items-center gap-1 text-rose-400">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" /> Live Now
                </span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Full (~60m)
                </span>
                <span className="flex items-center gap-1 text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-amber-500" /> Partial
                </span>
              </div>
            </div>

            {/* 24 HOURLY SLOTS LIST */}
            {currentSlots.map(slot => {
              const isCurrentLive = currentHour === slot.hour && (selectedDay === currentDayOfWeek || selectedDay === 'daily_default');
              const isDragOver = dragOverHour === slot.hour;
              const isExpanded = expandedHours[slot.hour] ?? (slot.trackIds.length > 0 || isCurrentLive);

              // Calculate total minutes in this slot
              const slotTracks = slot.trackIds
                .map(id => songMap.get(id))
                .filter(Boolean) as SongResult[];

              const totalSlotSeconds = slotTracks.reduce((acc, t) => acc + getTrackEstimatedSeconds(t), 0);
              const totalSlotMinutes = Math.round(totalSlotSeconds / 60);
              const targetMinutes = slot.targetMinutes || 60;
              const percentFilled = Math.min(100, Math.round((totalSlotSeconds / (targetMinutes * 60)) * 100));

              // Fill status badge color
              let fillBadgeClass = 'bg-slate-800 text-slate-400';
              if (totalSlotMinutes >= 50 && totalSlotMinutes <= 65) {
                fillBadgeClass = 'bg-emerald-950 text-emerald-300 border border-emerald-700/50';
              } else if (totalSlotMinutes > 0 && totalSlotMinutes < 50) {
                fillBadgeClass = 'bg-amber-950 text-amber-300 border border-amber-700/50';
              } else if (totalSlotMinutes > 65) {
                fillBadgeClass = 'bg-rose-950 text-rose-300 border border-rose-700/50';
              }

              const PeriodIcon = PERIOD_THEMES[slot.hour]?.icon || Clock;

              return (
                <div
                  key={slot.hour}
                  id={`schedule-hour-slot-${slot.hour}`}
                  onDragOver={(e) => handleDragOverSlot(e, slot.hour)}
                  onDragLeave={() => handleDragLeaveSlot(slot.hour)}
                  onDrop={(e) => handleDropOnSlot(e, slot.hour)}
                  className={`rounded-2xl transition-all border ${
                    isDragOver
                      ? 'bg-purple-950/40 border-purple-500 ring-2 ring-purple-500/50 shadow-xl'
                      : isCurrentLive
                      ? 'bg-slate-900 border-rose-500/60 ring-1 ring-rose-500/40 shadow-lg shadow-rose-950/20'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* SLOT HEADER */}
                  <div 
                    onClick={() => toggleHourExpand(slot.hour)}
                    className="p-3 sm:p-4 flex items-center justify-between flex-wrap gap-2.5 cursor-pointer hover:bg-slate-850/60 rounded-t-2xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Time Badge */}
                      <div className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-black flex items-center gap-1.5 shrink-0 ${
                        isCurrentLive
                          ? 'bg-rose-600 text-white shadow-md shadow-rose-900/50'
                          : 'bg-slate-800 text-slate-200 border border-slate-700'
                      }`}>
                        <PeriodIcon className="w-3.5 h-3.5" />
                        <span>{slot.display12h}</span>
                      </div>

                      {/* Live Badge */}
                      {isCurrentLive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-950 text-rose-300 border border-rose-700 flex items-center gap-1 animate-pulse">
                          <Radio className="w-3 h-3" />
                          <span>LIVE ON AIR NOW</span>
                        </span>
                      )}

                      {/* Slot Title & Genre Pill */}
                      <div className="min-w-0 flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-white truncate">
                          {slot.themeTitle || `Hour ${slot.hour} Show`}
                        </span>

                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800/40">
                          {slot.genre}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar & Actions */}
                    <div className="flex items-center gap-3 shrink-0 ml-auto">
                      {/* Fill Meter */}
                      <div className="flex items-center gap-2">
                        <div className="w-16 sm:w-24 h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700/50 hidden sm:block">
                          <div 
                            className={`h-full transition-all duration-300 ${
                              percentFilled >= 85 ? 'bg-emerald-500' : percentFilled > 0 ? 'bg-amber-500' : 'bg-slate-700'
                            }`}
                            style={{ width: `${percentFilled}%` }}
                          />
                        </div>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${fillBadgeClass}`}>
                          {totalSlotMinutes}m / {targetMinutes}m
                        </span>
                      </div>

                      <span className="text-xs text-slate-400 font-mono hidden xs:inline">
                        {slot.trackIds.length} {slot.trackIds.length === 1 ? 'Track' : 'Tracks'}
                      </span>

                      {/* Expand / Collapse Chevron */}
                      <button 
                        type="button" 
                        className="p-1 text-slate-400 hover:text-white"
                        aria-label="Toggle Details"
                      >
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* DROP ZONE NOTIFICATION WHEN HOVERING */}
                  {isDragOver && (
                    <div className="p-3 bg-purple-900/30 border-y border-purple-500/50 text-center text-xs font-bold text-purple-200 animate-pulse flex items-center justify-center gap-2">
                      <Sparkles className="w-4 h-4 text-purple-300" />
                      <span>Drop here to schedule for {slot.display12h}!</span>
                    </div>
                  )}

                  {/* EXPANDED CONTENT: SCHEDULED TRACKS & ACTIONS */}
                  {isExpanded && (
                    <div className="px-3 sm:px-4 pb-4 pt-1 border-t border-slate-800/70 flex flex-col gap-3">
                      
                      {/* ACTION TOOLBAR PER SLOT */}
                      <div className="flex items-center justify-between flex-wrap gap-2 pt-2 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Add Playlist by Genre Dropdown */}
                          <div className="relative inline-block">
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleAddGenrePlaylistToHour(slot.hour, e.target.value, 'target_60m');
                                }
                              }}
                              className="bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer hover:border-purple-500 transition-colors"
                            >
                              <option value="" disabled>➕ Add Genre Playlist...</option>
                              {CURATED_GENRES.map(g => (
                                <option key={g} value={g}>{g}</option>
                              ))}
                            </select>
                          </div>

                          {/* Quick Fill ~60 min */}
                          <button
                            onClick={() => handleSmartFillHour(slot.hour)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Auto-fill slot with matching genre tracks up to ~60 min"
                          >
                            <Sparkles className="w-3 h-3 text-purple-400" />
                            <span>Auto-Fill ~60m</span>
                          </button>

                          {/* BPM Energy Arc Sort */}
                          {slot.trackIds.length > 2 && (
                            <button
                              onClick={() => handleBpmSmoothArcHour(slot.hour)}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                              title="Sort tracks in this hour for smooth BPM energy transition"
                            >
                              <Sliders className="w-3 h-3 text-indigo-400" />
                              <span>BPM Arc</span>
                            </button>
                          )}

                          {/* Shuffle */}
                          {slot.trackIds.length > 1 && (
                            <button
                              onClick={() => handleShuffleHour(slot.hour)}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="Shuffle tracks in this hour"
                            >
                              <Shuffle className="w-3 h-3" />
                              <span>Shuffle</span>
                            </button>
                          )}
                        </div>

                        {/* Send To On-Air Station Cue */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleSendHourToOnAir(slot.hour)}
                            disabled={slot.trackIds.length === 0}
                            className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                              slot.trackIds.length === 0
                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                : 'bg-amber-600 hover:bg-amber-500 text-white shadow-sm'
                            }`}
                            title="Load this hour's playlist directly into the active Radio Player On-Air rotation"
                          >
                            <RadioTower className="w-3.5 h-3.5" />
                            <span>Send to On-Air Cue</span>
                          </button>

                          {slot.trackIds.length > 0 && (
                            <button
                              onClick={() => handleClearHour(slot.hour)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Clear all tracks in this hour"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* TRACK LIST INSIDE THIS HOUR */}
                      {slotTracks.length === 0 ? (
                        <div className="p-6 rounded-xl border border-dashed border-slate-800 bg-slate-950/60 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
                          <GripVertical className="w-5 h-5 opacity-40 text-purple-400 animate-bounce" />
                          <p>No tracks scheduled for this hour yet.</p>
                          <p className="text-[11px] text-slate-600">
                            Drag tracks from the Library dock on the left, or click <strong className="text-purple-400">"➕ Add Genre Playlist"</strong> above.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {slotTracks.map((track, trackIdx) => {
                            const isPreviewing = previewTrackId === track.id && isPlayingPreview;
                            const durationSec = getTrackEstimatedSeconds(track);
                            return (
                              <div
                                key={`${slot.hour}-${track.id}-${trackIdx}`}
                                className="flex items-center justify-between p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 hover:border-slate-700 transition-all text-xs"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  {/* Track Sequence # */}
                                  <span className="w-5 text-[11px] font-mono font-bold text-slate-500 text-right">
                                    #{trackIdx + 1}
                                  </span>

                                  {/* Play preview */}
                                  <button
                                    type="button"
                                    onClick={() => handleTogglePreview(track)}
                                    className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                                      isPreviewing ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {isPreviewing ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5 fill-current" />}
                                  </button>

                                  {/* Title & Details */}
                                  <div className="min-w-0 flex-1">
                                    <p className="font-bold text-slate-200 truncate">
                                      {track.title || 'Untitled Track'}
                                    </p>
                                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                      <span className="text-purple-400">
                                        {(track as any).detectedGenre || (track as any).genre || 'AI Track'}
                                      </span>
                                      <span>•</span>
                                      <span className="font-mono">{formatDurationMinSec(durationSec)}</span>
                                      {(track as any).bpm && (
                                        <>
                                          <span>•</span>
                                          <span className="font-mono">{(track as any).bpm} BPM</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Reorder & Remove buttons */}
                                <div className="flex items-center gap-1 shrink-0 ml-2">
                                  <button
                                    onClick={() => handleMoveTrackOrder(slot.hour, trackIdx, 'up')}
                                    disabled={trackIdx === 0}
                                    className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                    title="Move track earlier"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleMoveTrackOrder(slot.hour, trackIdx, 'down')}
                                    disabled={trackIdx === slotTracks.length - 1}
                                    className="p-1 text-slate-500 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                    title="Move track later"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleRemoveTrackFromHour(slot.hour, trackIdx)}
                                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                                    title="Remove from this hour"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};

export default BroadcastSchedule;
