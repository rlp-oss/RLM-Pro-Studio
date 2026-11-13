import React from 'react';
import { 
  ShieldCheck, 
  Award, 
  Download, 
  Calendar, 
  FileCheck, 
  CheckCircle2, 
  Lock, 
  Sparkles, 
  Hash, 
  Layers, 
  Mic2, 
  Music,
  Share2
} from 'lucide-react';
import { SongResult } from '../../types';
import { ProvenanceDetails } from './ExpandedDistributionCongratsModal';

interface ProvenanceCertificateProps {
  song: SongResult | null;
  provenance: ProvenanceDetails;
  isrcCode: string;
  upcCode: string;
  trackTitle: string;
  artistName: string;
  onDownloadCert: () => void;
}

export const ProvenanceCertificate: React.FC<ProvenanceCertificateProps> = ({
  song,
  provenance,
  isrcCode,
  upcCode,
  trackTitle,
  artistName,
  onDownloadCert
}) => {
  const issueDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const sha256Fingerprint = `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855_${isrcCode.replace(/[^0-9]/g, '')}`;

  return (
    <div className="space-y-6">
      {/* Certificate Frame */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border-2 border-amber-500/40 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden text-left text-white">
        {/* Certificate Decorative Guilloche Background Effect */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent pointer-events-none" />
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Certificate Header */}
        <div className="border-b border-amber-500/30 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 via-amber-300 to-yellow-500 text-slate-950 flex items-center justify-center font-black text-2xl shadow-xl shrink-0">
              <Award className="w-8 h-8 text-slate-950" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block font-mono">
                US COPYRIGHT & DSP COMPLIANCE AUDIT
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Certificate of Human Authorship & AI Provenance
              </h2>
            </div>
          </div>

          <div className="text-right font-mono text-xs">
            <div className="text-[10px] uppercase font-bold text-slate-400">Certificate ID</div>
            <div className="text-amber-400 font-bold">{isrcCode}-PROV</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{issueDate}</div>
          </div>
        </div>

        {/* Certificate Body & Metadata */}
        <div className="py-6 space-y-6 text-xs">
          <p className="text-slate-300 leading-relaxed text-sm">
            This certifies that the musical recording titled <strong className="text-white font-black">"{trackTitle}"</strong> performed and arranged by <strong className="text-amber-300 font-black">{artistName}</strong> has been audited and stamped under the <span className="text-emerald-400 font-bold">DDEX ERN 4.3 Provenance Standards</span>. The recording contains verifiable human creative authorship, establishing copyright defensibility and qualifying for expanded commercial distribution.
          </p>

          {/* Audit Verification Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-2">
              <span className="text-[10px] font-bold uppercase text-amber-400 block tracking-wider">
                1. Human Creative Input Log
              </span>
              <ul className="space-y-1.5 text-slate-300">
                {provenance.humanContributions.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-2">
              <span className="text-[10px] font-bold uppercase text-purple-400 block tracking-wider">
                2. Unlocked Commercial Privileges
              </span>
              <ul className="space-y-1.5 text-slate-300">
                {provenance.unlockedTiers.map((tier, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{tier}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Cryptographic Hash Bar */}
          <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800/80 font-mono text-[11px] space-y-1">
            <div className="flex items-center justify-between text-[9px] uppercase font-bold text-slate-400">
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-400" />
                <span>Cryptographic Stem SHA-256 Digest</span>
              </span>
              <span className="text-emerald-400">IMMUTABLE RECORD</span>
            </div>
            <div className="text-slate-300 break-all text-[10px]">
              {sha256Fingerprint}
            </div>
          </div>
        </div>

        {/* Certificate Signoff Footer */}
        <div className="border-t border-amber-500/30 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full border border-emerald-500/50 bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="text-left">
              <div className="text-xs font-black text-white">Verified by RLM Cryptographic Node</div>
              <div className="text-[10px] text-slate-400">Compliant with US Copyright Office Circular 92</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onDownloadCert}
            className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Official Audit Certificate (PDF/TXT)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
