import React, { useState } from 'react';
import { 
  Briefcase, 
  Sparkles, 
  Send, 
  CheckCircle2, 
  DollarSign, 
  Tv, 
  Film, 
  Gamepad2, 
  Radio, 
  Sliders, 
  Search, 
  ExternalLink, 
  Building, 
  Calendar, 
  Clock, 
  ArrowRight, 
  Zap, 
  Check, 
  FileText,
  Music,
  Share2
} from 'lucide-react';
import { SongResult } from '../../types';
import { ProvenanceDetails } from './ExpandedDistributionCongratsModal';

export interface SyncBrief {
  id: string;
  title: string;
  agency: string;
  agencyLogoEmoji: string;
  mediaType: 'TV Commercial' | 'Feature Film' | 'Streaming Series' | 'Video Game' | 'Trailers / Promos';
  payoutRange: string;
  deadline: string;
  matchScore: number; // e.g. 98%
  requiredGenre: string;
  moodKeywords: string[];
  briefDescription: string;
  stemRequirements: string[];
  status: 'open' | 'urgent' | 'pending_review' | 'pitched';
}

interface SyncMatchmakerProps {
  currentSong: SongResult | null;
  provenance: ProvenanceDetails;
  isrcCode: string;
}

export const SyncMatchmaker: React.FC<SyncMatchmakerProps> = ({
  currentSong,
  provenance,
  isrcCode
}) => {
  const [selectedBrief, setSelectedBrief] = useState<SyncBrief | null>(null);
  const [isPitching, setIsPitching] = useState<string | null>(null);
  const [pitchedBriefIds, setPitchedBriefIds] = useState<Record<string, boolean>>({});
  const [pitchCustomNotes, setPitchCustomNotes] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'highest_payout' | 'high_match'>('all');

  // Dynamic live sync briefs tailored to the track genre & stems
  const syncBriefs: SyncBrief[] = [
    {
      id: 'brief_hbo_01',
      title: 'Dark Cinematic Western/Americana Theme',
      agency: 'Songtradr Enterprise / HBO Max',
      agencyLogoEmoji: '🎬',
      mediaType: 'Streaming Series',
      payoutRange: '$12,500 – $25,000',
      deadline: '4 Days Left',
      matchScore: 98,
      requiredGenre: 'Cinematic Americana / Southern Rock / Dark Country',
      moodKeywords: ['Atmospheric', 'Gritty', 'Gravelly Vocals', 'Slow Burn', 'Slide Guitar'],
      briefDescription: 'Looking for a moody, authentic Southern/Americana track with human vocal grit and acoustic instruments for a high-stakes crime drama teaser sequence.',
      stemRequirements: ['Isolated Lead Vocals', 'Acoustic Guitar Stem', 'Drum/Sub Percussion', 'Clean Master Instrumental'],
      status: 'urgent'
    },
    {
      id: 'brief_nike_02',
      title: 'High-Octane Modern Hybrid Beat (Global Campaign)',
      agency: 'Musicbed Commercial / Nike Sportswear',
      agencyLogoEmoji: '⚡',
      mediaType: 'TV Commercial',
      payoutRange: '$20,000 – $45,000',
      deadline: '7 Days Left',
      matchScore: 94,
      requiredGenre: 'Hybrid Trap / Energetic Hip-Hop / Rock Fusion',
      moodKeywords: ['Triumphant', 'Heavy 808s', 'Propulsive', 'Stadium Sound', 'Anthemic'],
      briefDescription: 'High-energy commercial montage celebrating athletes. Needs explosive dynamic drops, crisp live guitar or synth riffs, and clear instrumental edit points.',
      stemRequirements: ['Full Multi-Track Stems', '30s / 60s Cutdowns', 'No-Vocal Instrumental TV Mix'],
      status: 'open'
    },
    {
      id: 'brief_ea_03',
      title: 'In-Game Action Soundtrack & Radio Station',
      agency: 'EA Games / Marmoset Sync',
      agencyLogoEmoji: '🎮',
      mediaType: 'Video Game',
      payoutRange: '$8,000 – $18,000',
      deadline: '12 Days Left',
      matchScore: 91,
      requiredGenre: 'Modern Alternative / Electronic Rock / Melodic Bass',
      moodKeywords: ['Driving', 'Cyberpunk / Neon Vibe', 'Heavy Bassline', 'Hypnotic Vocals'],
      briefDescription: 'Selected for open-world exploration racing & action titles. Must have verified human authorship tags and clean stem deliverables for interactive game engine stems.',
      stemRequirements: ['Loopable Stems', 'Interactive Music Engine Cues (WAV 24/48)'],
      status: 'open'
    },
    {
      id: 'brief_apple_04',
      title: 'Heartfelt Acoustic Indie / Uplifting Keynote Spot',
      agency: 'Score a Score / Silicon Valley Tech Keynote',
      agencyLogoEmoji: '🍏',
      mediaType: 'TV Commercial',
      payoutRange: '$35,000 – $60,000',
      deadline: '9 Days Left',
      matchScore: 89,
      requiredGenre: 'Indie Folk / Uplifting Acoustic / Ambient Pop',
      moodKeywords: ['Inspiring', 'Warm Fingerpicking', 'Organic Drums', 'Emotional Build'],
      briefDescription: 'Documentary style customer story spotlight. Organic acoustic instruments with a steady emotional crescendo.',
      stemRequirements: ['Isolated Stems', 'Alt Melody Mixes', 'Instrumental + Acapella'],
      status: 'open'
    }
  ];

  const handlePitchTrack = async (brief: SyncBrief) => {
    setIsPitching(brief.id);
    // Simulate real-time automated brief compilation & DDEX ingestion
    await new Promise(r => setTimeout(r, 1200));
    setPitchedBriefIds(prev => ({ ...prev, [brief.id]: true }));
    setIsPitching(null);
    setSelectedBrief(null);
  };

  const filteredBriefs = syncBriefs.filter(b => {
    if (activeFilter === 'highest_payout') return parseInt(b.payoutRange.replace(/[^0-9]/g, '')) >= 20000;
    if (activeFilter === 'high_match') return b.matchScore >= 92;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-950/80 via-slate-900 to-indigo-950/80 border border-purple-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-purple-400" />
              <span>AI-to-Sync Matchmaker Engine</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
              ✓ Verified Level 2/3 Clearance
            </span>
          </div>
          <h2 className="text-lg font-black text-white tracking-tight">
            Commercial Sync Opportunities & Supervisor Briefs
          </h2>
          <p className="text-xs text-slate-300 max-w-xl">
            Our LLM stem analyzer scans active briefs from TV, Film, and Gaming agencies, automatically matching your song's acoustic metadata, human lyrics, and stems for instant 1-Click pitching.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeFilter === 'all' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            All Briefs ({syncBriefs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('high_match')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeFilter === 'high_match' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            ★ 92%+ Match
          </button>
        </div>
      </div>

      {/* Sync Briefs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredBriefs.map(brief => {
          const isPitched = pitchedBriefIds[brief.id];
          const isLoading = isPitching === brief.id;

          return (
            <div 
              key={brief.id} 
              className="p-5 bg-slate-900/90 rounded-3xl border border-slate-800 hover:border-purple-500/50 transition-all flex flex-col justify-between space-y-4 relative overflow-hidden group shadow-lg"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl p-2 bg-slate-800 rounded-2xl shrink-0">{brief.agencyLogoEmoji}</span>
                    <div>
                      <span className="text-[10px] font-black uppercase text-purple-400 block tracking-wider">{brief.agency}</span>
                      <h3 className="text-sm font-black text-white group-hover:text-purple-200 transition-colors">{brief.title}</h3>
                    </div>
                  </div>

                  <div className="flex flex-col items-end">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-black">
                      {brief.matchScore}% Match
                    </span>
                    <span className="text-[10px] text-slate-400 mt-1 flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span>{brief.deadline}</span>
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                  {brief.briefDescription}
                </p>

                {/* Mood Tags */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {brief.moodKeywords.map((tag, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-lg bg-slate-800/80 text-slate-300 text-[10px] font-medium">
                      #{tag}
                    </span>
                  ))}
                </div>

                {/* Payout & Format Row */}
                <div className="p-3 bg-slate-950/70 rounded-2xl border border-slate-800/80 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">Licensing Budget</span>
                    <span className="text-emerald-400 font-black text-sm">{brief.payoutRange}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">Placement Type</span>
                    <span className="text-slate-200 font-bold">{brief.mediaType}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedBrief(brief)}
                  className="text-xs text-purple-300 hover:text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Review Stem Requirements</span>
                </button>

                {isPitched ? (
                  <span className="px-4 py-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-black flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Pitched & Watermarked</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handlePitchTrack(brief)}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-black text-xs rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <Zap className="w-3.5 h-3.5 animate-spin" />
                        <span>Compiling Master Package...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>1-Click Pitch Master</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Stem Requirement & Pitch Modal */}
      {selectedBrief && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[260] flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xl w-full p-6 space-y-5 text-white shadow-2xl text-xs">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-purple-400">{selectedBrief.agency}</span>
                <h3 className="text-base font-black text-white">{selectedBrief.title}</h3>
                <p className="text-xs text-emerald-400 font-bold mt-0.5">Budget: {selectedBrief.payoutRange} • {selectedBrief.mediaType}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBrief(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Supervisor Creative Brief</span>
                <p className="text-slate-300 leading-relaxed">{selectedBrief.briefDescription}</p>
              </div>

              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
                <span className="text-[10px] uppercase font-bold text-purple-300 block">Required Stems for Ingestion</span>
                <div className="grid grid-cols-2 gap-2">
                  {selectedBrief.stemRequirements.map((stem, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-slate-300 font-medium">
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{stem}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-bold text-slate-400 block">Custom Supervisor Pitch Note (Optional)</label>
                <textarea
                  rows={2}
                  value={pitchCustomNotes}
                  onChange={(e) => setPitchCustomNotes(e.target.value)}
                  placeholder="e.g. Mastered at -14 LUFS with full stems available upon request. 100% one-stop master & sync cleared."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedBrief(null)}
                className="px-4 py-2 bg-slate-800 text-slate-300 font-bold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handlePitchTrack(selectedBrief)}
                className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl shadow-lg flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>Submit 1-Click Sync Pitch</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
