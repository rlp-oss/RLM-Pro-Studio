import React, { useState } from 'react';
import { SongResult, ChordsAndSheetMusicData, InstrumentSheetMusic } from '../../types';
import { generateChordsAndSheetMusic, generateAiCustomSheetMusic, adjustSheetMusicWithAi } from '../utils/musicNotationUtils';
import { TabEditorModal } from './TabEditorModal';
import { 
  Music, 
  Copy, 
  Download, 
  Check, 
  Sparkles, 
  Mic, 
  Guitar, 
  Disc, 
  Sliders, 
  FileText, 
  Zap, 
  Volume2, 
  RefreshCw,
  Clock,
  Key,
  Layers,
  HelpCircle,
  PenTool,
  Wand2,
  X,
  Send,
  MessageSquareCode
} from 'lucide-react';

interface ChordsAndSheetMusicViewProps {
  track: SongResult;
  onRecreateAsInstrumental?: (directive: string, key: string, bpm: number) => void;
  className?: string;
  isCompact?: boolean;
}

export const ChordsAndSheetMusicView: React.FC<ChordsAndSheetMusicViewProps> = ({
  track,
  onRecreateAsInstrumental,
  className = '',
  isCompact = false
}) => {
  // Obtain or generate sheet music data
  const [data, setData] = useState<ChordsAndSheetMusicData>(() => {
    if (track.chordsAndSheetMusic) return track.chordsAndSheetMusic;
    return generateChordsAndSheetMusic({
      title: track.title || undefined,
      prompt: track.originalPrompt || track.fullPrompt || undefined,
      bpm: track.bpm,
      genre: track.genre,
      key: track.musicalKey,
      lyrics: track.lyrics
    });
  });

  const [activePartId, setActivePartId] = useState<string>('all');
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [isTabWriterOpen, setIsTabWriterOpen] = useState<boolean>(false);

  // AI Sheet Music Adjustment Box State
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState<boolean>(false);
  const [adjustmentPrompt, setAdjustmentPrompt] = useState<string>('');
  const [isAdjusting, setIsAdjusting] = useState<boolean>(false);
  const [adjustmentSuccessMsg, setAdjustmentSuccessMsg] = useState<string | null>(null);

  const copyToClipboard = async (text: string, label: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedType(label);
      setTimeout(() => setCopiedType(null), 2500);
    } catch (err) {
      console.warn('[Clipboard] Copy failed:', err);
    }
  };

  const handleDownloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleDeepAiAnalyze = async () => {
    setIsAiLoading(true);
    try {
      const result = await generateAiCustomSheetMusic(track);
      setData(result);
    } catch (e) {
      console.error("Deep AI analysis failed:", e);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleApplyAiAdjustments = async () => {
    if (!adjustmentPrompt.trim() || isAdjusting) return;
    setIsAdjusting(true);
    setAdjustmentSuccessMsg(null);
    try {
      const updatedData = await adjustSheetMusicWithAi(data, adjustmentPrompt, track);
      setData(updatedData);
      setAdjustmentSuccessMsg("Successfully updated sheet music, chords, tabs, and instructions!");
      setTimeout(() => setAdjustmentSuccessMsg(null), 5000);
    } catch (e) {
      console.error("Failed to apply AI adjustments:", e);
    } finally {
      setIsAdjusting(false);
    }
  };

  const PRESET_ADJUSTMENTS = [
    "Transpose key to E Major",
    "Change guitar tabs to fingerpicked acoustic arpeggios",
    "Add slap bass instructions & tab",
    "Simplify chords for acoustic guitar beginners",
    "Heavy metal Drop D arrangement",
    "Upbeat reggae strumming pattern & cues"
  ];

  const getIconForPart = (iconName: string) => {
    switch (iconName) {
      case 'mic': return <Mic className="w-4 h-4" />;
      case 'guitar': return <Guitar className="w-4 h-4" />;
      case 'disc': return <Disc className="w-4 h-4" />;
      case 'sliders': return <Sliders className="w-4 h-4" />;
      default: return <Music className="w-4 h-4" />;
    }
  };

  const currentPart = data.instruments.find(i => i.id === activePartId);

  return (
    <div className={`w-full bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 text-slate-100 space-y-6 ${className}`}>
      {/* Top Header & Key Signature Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-3 py-1 bg-purple-500/20 border border-purple-500/30 text-purple-300 font-bold text-xs rounded-full flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5" />
              Sheet Music & Chords Legend
            </span>
            <span className="px-2.5 py-1 bg-slate-800 text-slate-300 font-mono text-xs rounded-full border border-slate-700">
              {data.key} ({data.bpm} BPM)
            </span>
          </div>
          <h3 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <span>{track.title || 'Untitled Track'}</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Complete musical notation, chord progressions, and separated tabs for vocals & instruments
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {onRecreateAsInstrumental && (
            <button
              onClick={() => onRecreateAsInstrumental(data.instrumentalPromptDirective, data.key, data.bpm)}
              className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-900/20 flex items-center gap-1.5 transition-all transform active:scale-95 cursor-pointer"
              title="Copy musical composition recipe and auto-fill generator to create this song as an instrumental without vocals"
            >
              <Zap className="w-4 h-4 text-amber-300 animate-pulse" />
              <span>Re-create as Instrumental</span>
            </button>
          )}

          <button
            onClick={() => copyToClipboard(data.instrumentalPromptDirective, 'recipe')}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-purple-300 text-xs font-semibold rounded-xl border border-purple-500/30 flex items-center gap-1.5 transition cursor-pointer"
          >
            {copiedType === 'recipe' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedType === 'recipe' ? 'Copied Recipe!' : 'Copy Instrumental Recipe'}</span>
          </button>

          <button
            onClick={() => handleDownloadFile(`${(track.title || 'track').replace(/[^a-z0-9]/gi, '_')}_Sheet_Music.txt`, data.fullSheetMarkdown)}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Download Sheet (.txt)</span>
          </button>

          <button
            onClick={() => setIsTabWriterOpen(true)}
            className="px-3.5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 transition cursor-pointer"
            title="Open Tablature Writer to compose guitar or bass tabs"
          >
            <Guitar className="w-3.5 h-3.5" />
            <span>Write Custom Tab</span>
          </button>

          <button
            onClick={() => setIsAdjustmentOpen(!isAdjustmentOpen)}
            className={`px-3.5 py-2 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-950/40 flex items-center gap-1.5 transition transform active:scale-95 cursor-pointer border border-purple-400/30 ${
              isAdjustmentOpen ? 'ring-2 ring-purple-400' : ''
            }`}
            title="Open AI prompt box to describe adjustments to sheet music, chords, tabs, and playing instructions"
          >
            <Wand2 className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>{isAdjustmentOpen ? 'Close AI Adjuster' : 'Adjust / Regenerate Sheet'}</span>
          </button>

          <button
            onClick={handleDeepAiAnalyze}
            disabled={isAiLoading}
            className="px-3 py-2 bg-purple-900/40 hover:bg-purple-800/50 text-purple-300 text-xs font-semibold rounded-xl border border-purple-700/50 flex items-center gap-1.5 transition cursor-pointer"
            title="Use Gemini AI to re-analyze harmonic structures"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isAiLoading ? 'animate-spin' : ''}`} />
            <span>{isAiLoading ? 'Analyzing...' : 'AI Deep Analysis'}</span>
          </button>
        </div>
      </div>

      {/* AI ADJUSTMENT & RE-GENERATION PROMPT BOX PANEL */}
      {isAdjustmentOpen && (
        <div className="bg-gradient-to-r from-slate-950 via-purple-950/40 to-slate-950 border border-purple-500/50 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl relative overflow-hidden animate-in fade-in slide-in-from-top-3 duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-purple-800/40">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-xl shadow-md">
                <Wand2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-black text-purple-200 flex items-center gap-2">
                  <span>AI Sheet Music & Instruction Adjuster</span>
                  <span className="px-2 py-0.5 bg-purple-500/20 text-purple-300 font-bold text-[10px] rounded-full border border-purple-500/30">
                    Gemini Powered
                  </span>
                </h4>
                <p className="text-xs text-slate-300">
                  Describe any changes you want to apply to keys, chord progressions, instrument tabs, or playing instructions.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsAdjustmentOpen(false)}
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Preset Quick Suggestion Chips */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300/80 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Quick Adjustment Ideas:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_ADJUSTMENTS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => setAdjustmentPrompt(preset)}
                  className="px-2.5 py-1 bg-slate-900/90 hover:bg-purple-900/50 text-slate-300 hover:text-purple-200 text-xs rounded-lg border border-purple-800/40 transition cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Text Area Input */}
          <div className="space-y-2">
            <textarea
              value={adjustmentPrompt}
              onChange={(e) => setAdjustmentPrompt(e.target.value)}
              placeholder="E.g., Transpose sheet music to F Major, change guitar part to fingerpicked acoustic arpeggios, add slap bass instructions for chorus, and simplify chords..."
              rows={3}
              className="w-full bg-slate-900/90 border border-purple-500/40 focus:border-purple-400 focus:ring-1 focus:ring-purple-400 rounded-xl p-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none shadow-inner"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-slate-400 italic">
                AI will recalculate all key signatures, chord legends, instrument tabs, and performance notes.
              </span>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  onClick={() => setAdjustmentPrompt('')}
                  disabled={!adjustmentPrompt || isAdjusting}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition cursor-pointer disabled:opacity-50"
                >
                  Clear
                </button>

                <button
                  onClick={handleApplyAiAdjustments}
                  disabled={!adjustmentPrompt.trim() || isAdjusting}
                  className="px-5 py-2 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white text-xs font-black rounded-xl shadow-lg shadow-purple-950 flex items-center gap-2 transition cursor-pointer disabled:opacity-50 transform active:scale-95"
                >
                  <Send className={`w-3.5 h-3.5 ${isAdjusting ? 'animate-bounce' : ''}`} />
                  <span>{isAdjusting ? 'Applying AI Adjustments...' : 'Apply Changes & Render New Sheet'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Feedback Messages */}
          {isAdjusting && (
            <div className="p-3 bg-purple-950/80 border border-purple-700/60 rounded-xl text-xs text-purple-200 flex items-center gap-2 animate-pulse">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
              <span>Gemini AI is re-analyzing harmonics, updating chord progressions, and rendering customized tabs & instructions...</span>
            </div>
          )}

          {adjustmentSuccessMsg && (
            <div className="p-3 bg-emerald-950/80 border border-emerald-700/60 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{adjustmentSuccessMsg}</span>
            </div>
          )}
        </div>
      )}

      <TabEditorModal
        isOpen={isTabWriterOpen}
        onClose={() => setIsTabWriterOpen(false)}
        initialTitle={track.title || 'Custom Track Tab'}
        onSaveTab={(tabText) => {
          // Append written tab to the instrument tabs or copy to clipboard
          copyToClipboard(tabText, 'written-tab');
        }}
      />

      {/* Musical Properties Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 flex items-center gap-3">
          <div className="p-2.5 bg-purple-500/10 rounded-xl text-purple-400">
            <Key className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Musical Key</div>
            <div className="text-sm font-extrabold text-purple-300">{data.key}</div>
          </div>
        </div>

        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 flex items-center gap-3">
          <div className="p-2.5 bg-blue-500/10 rounded-xl text-blue-400">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Tempo & Meter</div>
            <div className="text-sm font-extrabold text-blue-300">{data.bpm} BPM | {data.timeSignature}</div>
          </div>
        </div>

        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 rounded-xl text-emerald-400">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Scale Profile</div>
            <div className="text-xs font-bold text-emerald-300 truncate max-w-[140px]">{data.scale}</div>
          </div>
        </div>

        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/10 rounded-xl text-amber-400">
            <Guitar className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Tuning</div>
            <div className="text-xs font-bold text-amber-300 truncate max-w-[140px]">{data.tuning}</div>
          </div>
        </div>
      </div>

      {/* CHORDS LEGEND SECTION */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <Music className="w-3.5 h-3.5 text-purple-400" />
            <span>Chords Legend & Fingerings ({data.chordsLegend.length} Chords)</span>
          </h4>
          <span className="text-[11px] text-slate-500">Click any chord to copy fingering</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {data.chordsLegend.map((item, idx) => (
            <div
              key={idx}
              onClick={() => copyToClipboard(`${item.chord} (${item.name}): Guitar/Piano Fingering: ${item.fingering}, Notes: ${item.notes.join('-')}`, `chord-${item.chord}`)}
              className="bg-slate-950/90 border border-slate-800 hover:border-purple-500/50 rounded-2xl p-3 space-y-2 cursor-pointer transition-all hover:bg-slate-900/80 group"
            >
              <div className="flex items-center justify-between">
                <span className="text-lg font-black text-purple-300 group-hover:text-purple-200">{item.chord}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-950 text-purple-400 border border-purple-800/40">
                  {item.type || 'Chord'}
                </span>
              </div>
              <div className="text-xs font-medium text-slate-300 truncate">{item.name}</div>
              <div className="text-[11px] font-mono text-slate-400 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800 flex justify-between">
                <span>Notes:</span>
                <span className="text-amber-300 font-bold">{item.notes.join(' ')}</span>
              </div>
              <div className="text-[10px] font-mono text-slate-400 flex justify-between">
                <span>Tab/Finger:</span>
                <span className="text-emerald-400">{item.fingering}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ARRANGEMENT & TIMELINE CHORD PROGRESSIONS */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-blue-400" />
          <span>Arrangement & Chord Progression Timeline</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.sectionProgressions.map((sec, idx) => (
            <div key={idx} className="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-blue-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  {sec.section}
                </span>
                <span className="text-[11px] font-mono font-bold text-slate-400 bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">
                  {sec.timeRange}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {sec.chords.map((ch, cIdx) => (
                  <span key={cIdx} className="px-2.5 py-1 bg-purple-950/80 text-purple-300 font-mono font-black text-sm rounded-lg border border-purple-800/50 shadow-sm">
                    {ch}
                  </span>
                ))}
              </div>

              <p className="text-xs text-slate-400 italic pt-1 border-t border-slate-900">
                {sec.timingCues}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* SEPARATED INSTRUMENT SHEET MUSIC & TABS DECK */}
      <div className="space-y-4 pt-4 border-t border-slate-800/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span>Separated Instrument Sheet Music & Tablature</span>
            </h4>
            <p className="text-xs text-slate-500">Select a part below to view, copy, or download individual instrument sheets</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const textToCopy = activePartId === 'all'
                  ? data.fullSheetMarkdown
                  : (currentPart?.tablatureOrNotation || '');
                copyToClipboard(textToCopy, `part-${activePartId}`);
              }}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
            >
              {copiedType === `part-${activePartId}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedType === `part-${activePartId}` ? 'Copied Part!' : 'Copy Current Part'}</span>
            </button>
          </div>
        </div>

        {/* Part Selection Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
          <button
            onClick={() => setActivePartId('all')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              activePartId === 'all'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-900/30'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Instruments Combined</span>
          </button>

          {data.instruments.map((inst) => (
            <button
              key={inst.id}
              onClick={() => setActivePartId(inst.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                activePartId === inst.id
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-900/30'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              {getIconForPart(inst.iconName)}
              <span>{inst.partName}</span>
            </button>
          ))}
        </div>

        {/* Tab Content Display */}
        {activePartId === 'all' ? (
          <div className="space-y-6">
            {data.instruments.map((inst) => (
              <div key={inst.id} className="bg-slate-950/90 border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-900">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-purple-500/10 text-purple-400 rounded-xl">
                      {getIconForPart(inst.iconName)}
                    </div>
                    <div>
                      <h5 className="text-sm font-extrabold text-slate-100">{inst.partName}</h5>
                      <span className="text-[11px] text-slate-400 font-mono">Clef: {inst.clef} | Key: {inst.keySignature}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => copyToClipboard(inst.tablatureOrNotation, `subpart-${inst.id}`)}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-bold rounded-lg border border-slate-800 flex items-center gap-1 transition self-start sm:self-auto cursor-pointer"
                  >
                    {copiedType === `subpart-${inst.id}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedType === `subpart-${inst.id}` ? 'Copied' : 'Copy Part'}</span>
                  </button>
                </div>

                <div className="text-xs text-slate-400 italic">
                  <span className="font-bold text-slate-300">Performance Guide:</span> {inst.playingInstructions}
                </div>

                <pre className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl font-mono text-xs text-emerald-300/90 overflow-x-auto whitespace-pre leading-relaxed select-all">
                  {inst.tablatureOrNotation}
                </pre>
              </div>
            ))}
          </div>
        ) : currentPart ? (
          <div className="bg-slate-950/90 border border-slate-800/90 rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-900">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-purple-500/10 text-purple-400 rounded-2xl">
                  {getIconForPart(currentPart.iconName)}
                </div>
                <div>
                  <h5 className="text-base font-extrabold text-slate-100">{currentPart.partName}</h5>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="text-xs text-slate-400 font-mono">Clef: {currentPart.clef}</span>
                    <span className="text-xs text-slate-400 font-mono">• Key: {currentPart.keySignature}</span>
                    <span className="text-xs text-slate-400 font-mono">• Time: {currentPart.timeSignature}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadFile(`${(track.title || 'track').replace(/[^a-z0-9]/gi, '_')}_${currentPart.id}_Sheet.txt`, `${currentPart.partName}\nClef: ${currentPart.clef}\n\n${currentPart.tablatureOrNotation}`)}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-xl border border-slate-800 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Download Part</span>
                </button>
              </div>
            </div>

            <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-800/80 text-xs text-slate-300">
              <span className="font-bold text-purple-300">Playing & Performance Directive:</span> {currentPart.playingInstructions}
            </div>

            <pre className="p-4 sm:p-5 bg-slate-900/95 border border-slate-800 rounded-2xl font-mono text-xs sm:text-sm text-emerald-300/90 overflow-x-auto whitespace-pre leading-relaxed shadow-inner select-all">
              {currentPart.tablatureOrNotation}
            </pre>
          </div>
        ) : null}

        {/* Instrumental Re-creation Prompt Banner */}
        <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 border border-purple-800/40 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs uppercase tracking-wider">
              <Zap className="w-4 h-4" />
              <span>Copy Instrumental Directive</span>
            </div>
            <p className="text-xs text-slate-300">
              Want this exact song composition without the vocals? Copy the directive below to paste into the track generator!
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => copyToClipboard(data.instrumentalPromptDirective, 'recipe-banner')}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-md shadow-purple-950 flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              {copiedType === 'recipe-banner' ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copiedType === 'recipe-banner' ? 'Copied Instrumental Prompt!' : 'Copy Instrumental Prompt'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
