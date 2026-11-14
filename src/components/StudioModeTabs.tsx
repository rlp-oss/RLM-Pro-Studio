import React, { useRef, useState, useEffect } from 'react';
import { 
  Radio, 
  Layers, 
  Sparkles, 
  RefreshCw, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown, 
  Check,
  Grid,
  Globe,
  Mic
} from 'lucide-react';

export type StudioMode = 'radio' | 'batch' | 'create' | 'remix' | 'vocal-tester' | 'distribution';

interface ModeDefinition {
  id: StudioMode;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  activeBorder: string;
  activeText: string;
  activeBg: string;
  badge?: string;
}

const STUDIO_MODES: ModeDefinition[] = [
  {
    id: 'radio',
    label: 'Radio Station & On-Air',
    shortLabel: 'Radio Station',
    subtitle: 'Live broadcast player, DJ host commentary & playlist rotations',
    icon: Radio,
    accentColor: 'purple',
    activeBorder: 'border-purple-600',
    activeText: 'text-purple-600 font-extrabold',
    activeBg: 'bg-purple-50/70',
    badge: 'Live On-Air'
  },
  {
    id: 'batch',
    label: '10-Song AI Batch Builder',
    shortLabel: '10-Song Batch',
    subtitle: 'Generate 10 station tracks in 1 click with Google Lyria AI',
    icon: Layers,
    accentColor: 'indigo',
    activeBorder: 'border-indigo-600',
    activeText: 'text-indigo-600 font-extrabold',
    activeBg: 'bg-indigo-50/70',
    badge: '10 Tracks'
  },
  {
    id: 'create',
    label: 'Single Track Generator',
    shortLabel: 'Track Creator',
    subtitle: 'Generate individual station tracks, jingles, and station IDs',
    icon: Sparkles,
    accentColor: 'blue',
    activeBorder: 'border-blue-600',
    activeText: 'text-blue-600 font-extrabold',
    activeBg: 'bg-blue-50/70'
  },
  {
    id: 'remix',
    label: 'Remix & Format Shifter',
    shortLabel: 'Remix',
    subtitle: 'Re-style and adapt tracks for different radio genres',
    icon: RefreshCw,
    accentColor: 'emerald',
    activeBorder: 'border-emerald-600',
    activeText: 'text-emerald-600 font-extrabold',
    activeBg: 'bg-emerald-50/70'
  },
  {
    id: 'vocal-tester',
    label: 'Vocal Tester Studio',
    shortLabel: 'Vocal Tester',
    subtitle: 'Audition trained & preset vocal models with custom Emotion, lyrics & backing tracks',
    icon: Mic,
    accentColor: 'amber',
    activeBorder: 'border-amber-600',
    activeText: 'text-amber-700 font-extrabold',
    activeBg: 'bg-amber-50/70',
    badge: 'Vocal Lab'
  },
  {
    id: 'distribution',
    label: 'Global DSP Distribution & Publishing',
    shortLabel: 'Distribution & DSPs',
    subtitle: 'DDEX ERN 4.3 metadata, ISRC codes, C2PA Provenance & Spotify/Apple delivery',
    icon: Globe,
    accentColor: 'rose',
    activeBorder: 'border-rose-600',
    activeText: 'text-rose-600 font-extrabold',
    activeBg: 'bg-rose-50/70',
    badge: 'DDEX Certified'
  }
];

interface StudioModeTabsProps {
  currentMode: StudioMode;
  onSelectMode: (mode: StudioMode) => void;
}

export const StudioModeTabs: React.FC<StudioModeTabsProps> = ({
  currentMode,
  onSelectMode
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Check scroll positions
  const checkScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, []);

  // Auto-scroll active tab into view
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeBtn = el.querySelector(`[data-mode="${currentMode}"]`) as HTMLElement;
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
    setTimeout(checkScroll, 350);
  }, [currentMode]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = direction === 'left' ? -280 : 280;
    el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    setTimeout(checkScroll, 300);
  };

  const activeModeDef = STUDIO_MODES.find(m => m.id === currentMode) || STUDIO_MODES[0];

  return (
    <div className="relative w-full border-b border-gray-100 pb-3 sm:pb-4" id="radio-station-mode-tabs">
      {/* Top Header bar */}
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-gray-400">
            Station Builder Modes
          </span>
          <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
          <span className="text-xs text-gray-600 font-medium">
            Active: <strong className="text-gray-900 font-bold">{activeModeDef.label}</strong>
          </span>
        </div>

        {/* Quick Mode Jump Dropdown Menu */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="px-2.5 py-1 sm:px-3 sm:py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 hover:text-gray-900 border border-gray-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            title="View station builder modes"
          >
            <Grid className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-[11px] sm:text-xs">All Modes</span>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white border border-gray-200 rounded-2xl shadow-2xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Radio Station Workspace</span>
                <span className="text-[10px] font-mono text-purple-600 font-bold">{STUDIO_MODES.length} Modes</span>
              </div>
              <div className="py-1 space-y-1">
                {STUDIO_MODES.map((mode) => {
                  const Icon = mode.icon;
                  const isActive = mode.id === currentMode;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        onSelectMode(mode.id);
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isActive ? `${mode.activeBg} ${mode.activeText}` : 'hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`p-1.5 rounded-lg ${isActive ? 'bg-white shadow-xs' : 'bg-gray-100 text-gray-600'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{mode.label}</p>
                          <p className="text-[10px] text-gray-400 truncate">{mode.subtitle}</p>
                        </div>
                      </div>
                      {isActive && <Check className="w-4 h-4 text-purple-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Tabs with Left/Right Nav Arrows */}
      <div className="relative flex items-center group">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => handleScroll('left')}
            className="absolute left-0 z-20 p-1.5 sm:p-2 bg-white/95 hover:bg-white text-gray-700 hover:text-purple-600 rounded-full shadow-lg border border-gray-200 transition-all -ml-1 cursor-pointer flex items-center justify-center"
            title="Scroll tabs left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <div
          ref={scrollContainerRef}
          onScroll={checkScroll}
          className="flex gap-2 sm:gap-3 justify-start overflow-x-auto whitespace-nowrap scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent touch-pan-x w-full py-1 px-1 scroll-smooth"
        >
          {STUDIO_MODES.map((mode) => {
            const Icon = mode.icon;
            const isActive = mode.id === currentMode;

            return (
              <button
                key={mode.id}
                data-mode={mode.id}
                type="button"
                onClick={() => onSelectMode(mode.id)}
                className={`group/tab shrink-0 px-3.5 py-2.5 sm:px-4 sm:py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? `bg-white shadow-sm border-purple-300 ${mode.activeText} ring-2 ring-purple-500/20`
                    : 'bg-gray-50/80 hover:bg-gray-100 text-gray-500 hover:text-gray-800 border-gray-200/80'
                }`}
                title={mode.subtitle}
              >
                <Icon className={`w-4 h-4 shrink-0 transition-transform group-hover/tab:scale-110 ${isActive ? 'text-purple-600' : 'text-gray-400 group-hover/tab:text-gray-600'}`} />
                <span>{mode.label}</span>

                {mode.badge && (
                  <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md uppercase tracking-tight ${
                    isActive 
                      ? 'bg-purple-100 text-purple-700' 
                      : 'bg-gray-200 text-gray-600'
                  }`}>
                    {mode.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => handleScroll('right')}
            className="absolute right-0 z-20 p-1.5 sm:p-2 bg-white/95 hover:bg-white text-gray-700 hover:text-purple-600 rounded-full shadow-lg border border-gray-200 transition-all -mr-1 cursor-pointer flex items-center justify-center"
            title="Scroll to see more modes"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
