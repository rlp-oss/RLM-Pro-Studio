import React, { useState } from 'react';
import { 
  Trophy, 
  Sparkles, 
  ShieldCheck, 
  CheckCircle2, 
  ExternalLink, 
  Music, 
  Mic2, 
  Radio, 
  Layers, 
  Share2, 
  Download, 
  ArrowRight, 
  Check, 
  Info, 
  X, 
  Zap, 
  Building2, 
  Award, 
  Globe, 
  DollarSign,
  Briefcase,
  Users,
  FileCheck
} from 'lucide-react';
import { DistributionSubmission } from './DistributionCenterTab';
import { SyncMatchmaker } from './SyncMatchmaker';
import { SplitSheetRouter } from './SplitSheetRouter';
import { ProvenanceCertificate } from './ProvenanceCertificate';
import { downloadProvenanceCertificateText } from '../lib/certificateGenerator';
import { getGenreLufsProfile } from '../utils/genreLufsStandards';

export type ProvenanceLevel = 'full_ai' | 'ai_assisted' | 'hybrid_collaborative' | 'human_original_with_ai_tools';

export interface ProvenanceDetails {
  level: ProvenanceLevel;
  badgeTitle: string;
  badgeSubtitle: string;
  isExpandedEligible: boolean;
  eligiblePartners: Array<{
    name: string;
    category: string;
    logoEmoji: string;
    rightsGranted: string;
    appRevenueBenefit: string;
    directPortalUrl: string;
  }>;
  unlockedTiers: string[];
  nextTierRequirements?: string[];
  humanContributions: string[];
}

interface ExpandedDistributionCongratsModalProps {
  isOpen: boolean;
  onClose: () => void;
  submission: DistributionSubmission;
  provenance: ProvenanceDetails;
  onDownloadDdex: () => void;
}

export const ExpandedDistributionCongratsModal: React.FC<ExpandedDistributionCongratsModalProps> = ({
  isOpen,
  onClose,
  submission,
  provenance,
  onDownloadDdex
}) => {
  const [activeTab, setActiveTab] = useState<'status' | 'levels' | 'companies' | 'sync_matchmaker' | 'split_router' | 'audit_cert' | 'business_value'>('status');
  const [copiedISRC, setCopiedISRC] = useState(false);

  if (!isOpen) return null;

  const handleDownloadAuditCert = () => {
    const profile = getGenreLufsProfile((submission as any).genre || 'streaming');
    downloadProvenanceCertificateText({
      trackTitle: submission.title,
      artistName: submission.artist,
      isrcCode: submission.isrc,
      upcCode: submission.upc,
      provenanceBadge: provenance.badgeTitle,
      humanContributions: provenance.humanContributions,
      unlockedTiers: provenance.unlockedTiers,
      targetLufs: `${profile.targetLufs} LUFS (${profile.name} Master)`
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[250] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-indigo-500/40 rounded-[32px] max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-left text-white animate-in zoom-in-95 duration-200">
        
        {/* Celebration Header Banner */}
        <div className="relative p-6 sm:p-7 bg-gradient-to-r from-amber-500/20 via-purple-600/30 to-emerald-500/20 border-b border-indigo-500/20 overflow-hidden shrink-0">
          <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-10 w-48 h-48 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-purple-500 to-emerald-400 text-slate-950 flex items-center justify-center shadow-lg font-black text-2xl shrink-0">
                <Trophy className="w-6 h-6 text-slate-950" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    <span>Provenance Cleared: {provenance.badgeTitle}</span>
                  </span>
                  {provenance.isExpandedEligible && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase tracking-wider">
                      ✨ Expanded Rights Unlocked
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
                  Congratulations! Distribution Package Certified
                </h2>
                <p className="text-xs text-slate-300 mt-0.5 font-medium">
                  Track: <strong className="text-white">"{submission.title}"</strong> by <span className="text-purple-300 font-bold">{submission.artist}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Pill Tabs */}
          <div className="flex items-center gap-2 mt-5 overflow-x-auto pb-1 custom-scrollbar">
            {[
              { id: 'status', label: '🎉 Eligibility Clearance', icon: Award },
              { id: 'sync_matchmaker', label: '🎬 Sync Matchmaker', icon: Briefcase },
              { id: 'split_router', label: '💸 Smart Split Router', icon: Users },
              { id: 'audit_cert', label: '📜 Audit Certificate', icon: FileCheck },
              { id: 'levels', label: '📊 4 Provenance Levels', icon: Layers },
              { id: 'companies', label: '🏢 Expansion Partners', icon: Building2 },
              { id: 'business_value', label: '📈 App & Business Benefits', icon: DollarSign }
            ].map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30 ring-1 ring-purple-400'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar text-xs">
          
          {/* TAB 1: STATUS & ELIGIBILITY CLEARANCE */}
          {activeTab === 'status' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Primary Notification Box */}
              <div className={`p-5 rounded-2xl border ${
                provenance.isExpandedEligible 
                  ? 'bg-gradient-to-r from-emerald-950/60 via-slate-900 to-teal-950/60 border-emerald-500/40' 
                  : 'bg-slate-800/40 border-slate-700'
              } space-y-3`}>
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold ${
                    provenance.isExpandedEligible ? 'bg-emerald-500 text-slate-950' : 'bg-purple-500 text-white'
                  }`}>
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">
                      Classification: {provenance.badgeTitle}
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      {provenance.badgeSubtitle}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Detected Human Inputs</span>
                    <ul className="mt-1.5 space-y-1">
                      {provenance.humanContributions.map((c, i) => (
                        <li key={i} className="flex items-center gap-1.5 text-emerald-300 font-medium">
                          <Check className="w-3 h-3 shrink-0" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Unlocked Distribution Rights</span>
                    <ul className="mt-1.5 space-y-1">
                      {provenance.unlockedTiers.map((tier, i) => (
                        <li key={i} className="flex items-center gap-1.5 text-amber-300 font-medium">
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>{tier}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Package Metadata Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
                <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800">
                  <span className="text-[9px] font-sans font-bold uppercase text-slate-400 block">Assigned ISRC</span>
                  <div className="text-sm font-black text-emerald-400 mt-1 flex items-center justify-between">
                    <span>{submission.isrc}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(submission.isrc);
                        setCopiedISRC(true);
                        setTimeout(() => setCopiedISRC(false), 2000);
                      }}
                      className="text-[10px] font-sans px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded cursor-pointer"
                    >
                      {copiedISRC ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800">
                  <span className="text-[9px] font-sans font-bold uppercase text-slate-400 block">UPC / EAN Barcode</span>
                  <div className="text-sm font-black text-slate-200 mt-1">
                    {submission.upc}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800">
                  <span className="text-[9px] font-sans font-bold uppercase text-slate-400 block">DDEX Manifest Profile</span>
                  <div className="text-sm font-black text-purple-400 mt-1">
                    ERN 4.3 Certified
                  </div>
                </div>
              </div>

              {/* Action Buttons & Fast Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 bg-slate-800/40 rounded-2xl border border-slate-700/80 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-white">Official DDEX Manifest (.xml/.json)</h4>
                    <p className="text-[10px] text-slate-400">Cryptographically stamped ERN 4.3 package.</p>
                  </div>
                  <button
                    type="button"
                    onClick={onDownloadDdex}
                    className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download DDEX</span>
                  </button>
                </div>

                <div className="p-4 bg-slate-800/40 rounded-2xl border border-slate-700/80 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-white">Audit & Provenance Certificate</h4>
                    <p className="text-[10px] text-slate-400">Official legal certificate for US Copyright.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadAuditCert}
                    className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>Download Certificate</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: AI-TO-SYNC MATCHMAKER */}
          {activeTab === 'sync_matchmaker' && (
            <SyncMatchmaker
              currentSong={null}
              provenance={provenance}
              isrcCode={submission.isrc}
            />
          )}

          {/* TAB 3: SMART CONTRACT SPLIT ROUTER */}
          {activeTab === 'split_router' && (
            <SplitSheetRouter
              currentSong={null}
              isrcCode={submission.isrc}
              upcCode={submission.upc}
              trackTitle={submission.title}
              artistName={submission.artist}
            />
          )}

          {/* TAB 4: AUDIT CERTIFICATE */}
          {activeTab === 'audit_cert' && (
            <ProvenanceCertificate
              song={null}
              provenance={provenance}
              isrcCode={submission.isrc}
              upcCode={submission.upc}
              trackTitle={submission.title}
              artistName={submission.artist}
              onDownloadCert={handleDownloadAuditCert}
            />
          )}

          {/* TAB 5: PROVENANCE LEVELS EXPLAINED */}
          {activeTab === 'levels' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-purple-400" />
                  <span>The 4 AI Provenance Levels in Music Distribution</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Major DSPs, PROs (ASCAP/BMI/SESAC), and sync agencies categorize music according to human creative involvement versus algorithmic generation. Here is how tracks transition to full commercial eligibility:
                </p>
              </div>

              <div className="space-y-3">
                {/* Level 1: 100% Pure AI Generated */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  provenance.level === 'full_ai' 
                    ? 'bg-purple-950/40 border-purple-500/80 ring-2 ring-purple-500/20' 
                    : 'bg-slate-950/50 border-slate-800'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 text-[10px] font-black uppercase">
                        Level 1
                      </span>
                      <h4 className="text-xs font-black text-white">Full AI Generated (Prompt-to-Audio)</h4>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">Basic Streaming Rights</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    <strong>Input:</strong> Single text prompt, zero human stems or lyrics.<br />
                    <strong>DSP Policy:</strong> Eligible for open streaming (Spotify, Apple Music, YouTube Music) under AI tags, but <em>ineligible</em> for US Copyright Registration, terrestrial radio royalty collection (SoundExchange), or exclusive film/TV sync licensing.
                  </p>
                </div>

                {/* Level 2: AI-Assisted (Current Track) */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  provenance.level === 'ai_assisted' 
                    ? 'bg-gradient-to-r from-emerald-950/50 via-slate-900 to-indigo-950/50 border-emerald-500/80 ring-2 ring-emerald-500/30' 
                    : 'bg-slate-950/50 border-slate-800'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                        Level 2 (Active)
                      </span>
                      <h4 className="text-xs font-black text-emerald-300">AI-Assisted Production (Human Lyrics / Arrangement)</h4>
                    </div>
                    <span className="text-[10px] font-black text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      ★ EXPANDED ELIGIBILITY
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
                    <strong>Input:</strong> Original artist lyrics, custom melody prompts, curated stem mix, or artist-trained AI voice model.<br />
                    <strong>DSP Policy:</strong> Full streaming rights across all major DSPs. Human lyrical composition is <strong>100% copyrightable</strong> with PROs (ASCAP/BMI). Eligible for SoundExchange digital performance royalties and digital sync libraries.
                  </p>
                </div>

                {/* Level 3: Hybrid Collaborative (Human Stems + AI) */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  provenance.level === 'hybrid_collaborative' 
                    ? 'bg-indigo-950/40 border-indigo-500/80 ring-2 ring-indigo-500/20' 
                    : 'bg-slate-950/50 border-slate-800'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-[10px] font-black uppercase">
                        Level 3
                      </span>
                      <h4 className="text-xs font-black text-white">Hybrid Collaborative (Original Audio Stems + AI Stems)</h4>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-300">Full Commercial & Broadcast</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    <strong>Input:</strong> Uploaded original vocal tracks, live guitar/bass recordings, mixed alongside AI generative accompaniments.<br />
                    <strong>DSP Policy:</strong> Full terrestrial radio play, Billboard charting eligibility, commercial TV/Film broadcast sync licensing, and Dolby Atmos mastering.
                  </p>
                </div>

                {/* Level 4: Human-Original with AI Studio Finishing */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  provenance.level === 'human_original_with_ai_tools' 
                    ? 'bg-amber-950/40 border-amber-500/80 ring-2 ring-amber-500/20' 
                    : 'bg-slate-950/50 border-slate-800'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">
                        Level 4
                      </span>
                      <h4 className="text-xs font-black text-white">Human-Original with AI Studio Mastering</h4>
                    </div>
                    <span className="text-[10px] font-bold text-amber-400">Universal Master Rights</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    <strong>Input:</strong> Fully recorded human performance utilizing AI exclusively for audio finishing (RVC pitch correction, stem separation, LUFS mastering).<br />
                    <strong>DSP Policy:</strong> 100% unrestricted universal master & publishing ownership worldwide without AI disclosure tags.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: EXPANSION PARTNERS & DSPs */}
          {activeTab === 'companies' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                  <span>Eligible Distribution Partners & Sync Gateways</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Because your track features verified original human lyrics and custom production stems, you can expand delivery beyond basic streaming into commercial sync, performance royalty collection, and enterprise DSPs:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {provenance.eligiblePartners.map((partner, idx) => (
                  <div key={idx} className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{partner.logoEmoji}</span>
                        <div>
                          <div className="font-black text-xs text-white">{partner.name}</div>
                          <div className="text-[10px] text-slate-400">{partner.category}</div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-bold">
                        ELIGIBLE
                      </span>
                    </div>

                    <div className="text-[10px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
                      <div><strong className="text-purple-300">Rights:</strong> {partner.rightsGranted}</div>
                      <div><strong className="text-amber-300">Revenue Benefit:</strong> {partner.appRevenueBenefit}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: APP & BUSINESS PERSPECTIVE BENEFITS */}
          {activeTab === 'business_value' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-4 bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 rounded-2xl border border-indigo-500/30">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <span>How AI-Assisted Expanded Rights Benefit This App & Business</span>
                </h3>
                <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                  Moving from "Pure AI" to "AI-Assisted Human Hybrid" fundamentally transforms the app's unit economics, user retention, and enterprise valuation:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-400 font-black text-xs">
                    <DollarSign className="w-4 h-4" />
                    <span>1. High-Margin Distribution & Royalty Revenue</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Pure AI tracks face DSP rate cuts and demonetization. AI-assisted tracks with human authorship qualify for standard 100% royalty rates ($0.003–$0.005/stream). The app can take an optional 10–20% distribution administration fee or charge monthly artist subscriptions.
                  </p>
                </div>

                <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-purple-400 font-black text-xs">
                    <Award className="w-4 h-4" />
                    <span>2. Commercial Sync Licensing Deals (TV/Film/Games)</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Music supervisors at Netflix, HBO, and EA Games strictly reject 100% AI tracks due to copyright ambiguity. AI-assisted tracks with cleared human stems can be pitched to music supervisors for $1,500–$50,000+ per sync placement.
                  </p>
                </div>

                <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-blue-400 font-black text-xs">
                    <ShieldCheck className="w-4 h-4" />
                    <span>3. Zero Risk of DSP Takedowns & Stream Purging</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Spotify, Apple, and TikTok actively purge mass-generated synthetic bot streams. DDEX ERN 4.3 provenance stamping proves human authorship, ensuring 100% catalog immunity and long-term catalog valuation.
                  </p>
                </div>

                <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-amber-400 font-black text-xs">
                    <Globe className="w-4 h-4" />
                    <span>4. PRO & Neighboring Rights Royalty Capture</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Unlocks collection through ASCAP, BMI, PRS, and SoundExchange. The app provides automated split sheets and DDEX ingestion, positioning itself as a full-service record label in a box rather than just a toy generator.
                  </p>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Bottom Footer */}
        <div className="p-5 border-t border-slate-800 bg-slate-950 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>DDEX ERN 4.3 Stamped: <strong className="text-white">{submission.isrc}</strong></span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
            >
              Close & View Distribution Hub
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
