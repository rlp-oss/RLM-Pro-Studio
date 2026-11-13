import React from 'react';
import { SongResult } from '../../types';
import { ChordsAndSheetMusicView } from './ChordsAndSheetMusicView';
import { X, Music } from 'lucide-react';

interface SheetMusicModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: SongResult | null;
  onRecreateAsInstrumental?: (directive: string, key: string, bpm: number) => void;
}

export const SheetMusicModal: React.FC<SheetMusicModalProps> = ({
  isOpen,
  onClose,
  track,
  onRecreateAsInstrumental
}) => {
  if (!isOpen || !track) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col my-auto">
        {/* Modal Top Bar */}
        <div className="p-4 sm:p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-2xl">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <span>Sheet Music & Chords Legend</span>
              </h3>
              <p className="text-xs text-slate-400 truncate max-w-xs sm:max-w-md">
                {track.title || 'Untitled Track'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 rounded-xl transition cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <ChordsAndSheetMusicView
            track={track}
            onRecreateAsInstrumental={(directive, key, bpm) => {
              if (onRecreateAsInstrumental) {
                onRecreateAsInstrumental(directive, key, bpm);
                onClose();
              }
            }}
          />
        </div>
      </div>
    </div>
  );
};
