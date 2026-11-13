import React from 'react';
import { TabEditorView, InstrumentType } from './TabEditorView';
import { X, Guitar } from 'lucide-react';

interface TabEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTitle?: string;
  initialInstrument?: InstrumentType;
  onSaveTab?: (asciiTab: string) => void;
}

export const TabEditorModal: React.FC<TabEditorModalProps> = ({
  isOpen,
  onClose,
  initialTitle = 'Custom Riff',
  initialInstrument = 'guitar6',
  onSaveTab
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col my-auto">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-2xl">
              <Guitar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">
                Guitar & Bass Tablature Writer
              </h3>
              <p className="text-xs text-slate-400">
                Interactive tab creator, audio synthesizer preview, and ASCII exporter
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 rounded-xl transition cursor-pointer"
            title="Close Editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <TabEditorView
            initialTitle={initialTitle}
            initialInstrument={initialInstrument}
            onSaveTab={(tab) => {
              if (onSaveTab) onSaveTab(tab);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
};
