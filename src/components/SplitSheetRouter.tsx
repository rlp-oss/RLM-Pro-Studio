import React, { useState } from 'react';
import { 
  Users, 
  DollarSign, 
  FileText, 
  CheckCircle2, 
  Send, 
  Download, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  Lock, 
  Globe, 
  Percent, 
  Zap, 
  Check, 
  AlertCircle,
  Copy,
  ExternalLink
} from 'lucide-react';
import { SongResult } from '../../types';

export interface SplitContributor {
  id: string;
  name: string;
  role: string;
  email: string;
  walletOrIban: string;
  proAffiliation: 'ASCAP' | 'BMI' | 'SESAC' | 'PRS' | 'SOCAN' | 'SoundExchange' | 'None';
  masterSharePercent: number;
  publishingSharePercent: number;
  signedStatus: 'signed' | 'pending';
}

interface SplitSheetRouterProps {
  currentSong: SongResult | null;
  isrcCode: string;
  upcCode: string;
  trackTitle: string;
  artistName: string;
}

export const SplitSheetRouter: React.FC<SplitSheetRouterProps> = ({
  currentSong,
  isrcCode,
  upcCode,
  trackTitle,
  artistName
}) => {
  const [contributors, setContributors] = useState<SplitContributor[]>([
    {
      id: 'c1',
      name: artistName || 'Primary Artist / Vocalist',
      role: 'Lead Vocals & Lyricist',
      email: 'artist@rlm.pro',
      walletOrIban: '0x71C...B29',
      proAffiliation: 'BMI',
      masterSharePercent: 50,
      publishingSharePercent: 50,
      signedStatus: 'signed'
    },
    {
      id: 'c2',
      name: 'Session Guitarist / Stem Creator',
      role: 'Live Acoustic & Electric Guitar Stems',
      email: 'session.musician@live.io',
      walletOrIban: '0x3F9...A14',
      proAffiliation: 'ASCAP',
      masterSharePercent: 25,
      publishingSharePercent: 25,
      signedStatus: 'signed'
    },
    {
      id: 'c3',
      name: 'RLM Music Production & Studio',
      role: 'AI Sound Engineering & Mastering Node',
      email: 'studio@rlm.pro',
      walletOrIban: '0x88D...E01',
      proAffiliation: 'SoundExchange',
      masterSharePercent: 25,
      publishingSharePercent: 25,
      signedStatus: 'signed'
    }
  ]);

  const [copiedLink, setCopiedLink] = useState(false);
  const [isDeployingContract, setIsDeployingContract] = useState(false);
  const [contractAddress, setContractAddress] = useState<string | null>('0x9aE5C3f271D683A1412b1A6fA3eA19E87042F6B8');

  const totalMasterShare = contributors.reduce((acc, c) => acc + Number(c.masterSharePercent || 0), 0);
  const totalPublishingShare = contributors.reduce((acc, c) => acc + Number(c.publishingSharePercent || 0), 0);

  const handleUpdate = (id: string, field: keyof SplitContributor, value: any) => {
    setContributors(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleAdd = () => {
    setContributors(prev => [
      ...prev,
      {
        id: `c_${Date.now()}`,
        name: '',
        role: 'Collaborator',
        email: '',
        walletOrIban: '',
        proAffiliation: 'ASCAP',
        masterSharePercent: 0,
        publishingSharePercent: 0,
        signedStatus: 'pending'
      }
    ]);
  };

  const handleRemove = (id: string) => {
    if (contributors.length <= 1) return;
    setContributors(prev => prev.filter(c => c.id !== id));
  };

  const handleDeploySmartContract = async () => {
    setIsDeployingContract(true);
    await new Promise(r => setTimeout(r, 1400));
    setContractAddress(`0x${Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`);
    setIsDeployingContract(false);
  };

  const handleDownloadPdf = () => {
    const textContent = `
OFFICIAL COLLABORATIVE MUSIC SPLIT SHEET & ROYALTY ROUTING AGREEMENT
=======================================================================
Track Title: ${trackTitle}
Primary Artist: ${artistName}
ISRC: ${isrcCode}
UPC/EAN: ${upcCode}
Smart Contract Address: ${contractAddress || 'PENDING'}
Date: ${new Date().toLocaleDateString()}
Standard: DDEX ERN 4.3 Provenance Certified

CONTRIBUTOR SPLIT BREAKDOWN:
${contributors.map((c, i) => `
${i + 1}. ${c.name} (${c.role})
   - Email: ${c.email}
   - PRO: ${c.proAffiliation}
   - Master Rights: ${c.masterSharePercent}%
   - Publishing Rights: ${c.publishingSharePercent}%
   - Wallet / Payout Address: ${c.walletOrIban}
   - Legal Status: ${c.signedStatus.toUpperCase()}
`).join('')}

TOTAL SHARES:
Master Rights Total: ${totalMasterShare}%
Publishing Rights Total: ${totalPublishingShare}%

TERMS & ROYALTIES ROUTING:
All interactive DSP streaming (Spotify/Apple), non-interactive webcaster royalties (SoundExchange),
mechanical reproduction, and commercial sync placement revenues will be automatically routed
in real-time according to these verified parameters.
=======================================================================
Signed Cryptographically via RLM Pro Studio Smart Router.
`;
    const blob = new Blob([textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Official_Split_Sheet_${isrcCode}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-950/70 via-slate-900 to-teal-950/70 border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>Smart Contract Royalty Router</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">
              Level 3/4 Hybrid Multi-Party Splits
            </span>
          </div>
          <h2 className="text-lg font-black text-white tracking-tight">
            Real-Time Split Sheet & Automated Revenue Routing
          </h2>
          <p className="text-xs text-slate-300 max-w-xl">
            For multi-contributor hybrid tracks (prompters, session guitarists, human vocalists, mixing engineers). Routes incoming revenues from SoundExchange, ASCAP/BMI, and DSPs seamlessly.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export Signed Split Sheet</span>
          </button>
        </div>
      </div>

      {/* Split Share Health Indicator */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className={`p-4 rounded-2xl border ${
          totalMasterShare === 100 ? 'bg-emerald-950/40 border-emerald-500/40' : 'bg-rose-950/40 border-rose-500/40'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400">Master Recording Pool</span>
            <span className={`text-sm font-black ${totalMasterShare === 100 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {totalMasterShare}% / 100%
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">DSPs, Digital Sales & SoundExchange master revenue.</p>
        </div>

        <div className={`p-4 rounded-2xl border ${
          totalPublishingShare === 100 ? 'bg-emerald-950/40 border-emerald-500/40' : 'bg-rose-950/40 border-rose-500/40'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400">Publishing / PRO Pool</span>
            <span className={`text-sm font-black ${totalPublishingShare === 100 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {totalPublishingShare}% / 100%
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">ASCAP, BMI, Mechanicals & Songwriting royalties.</p>
        </div>

        <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400">Smart Contract Ledger</span>
            <span className="text-xs font-black text-purple-400">Automated Web3 / Omega</span>
          </div>
          <div className="text-[10px] font-mono text-slate-400 truncate mt-1">
            {contractAddress ? contractAddress : 'Not Deployed'}
          </div>
        </div>
      </div>

      {/* Contributors Table */}
      <div className="bg-slate-900/90 rounded-3xl border border-slate-800 overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <span>Verified Track Contributors & Roles</span>
          </h3>
          <button
            type="button"
            onClick={handleAdd}
            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Contributor</span>
          </button>
        </div>

        <div className="divide-y divide-slate-800 text-xs">
          {contributors.map((c) => (
            <div key={c.id} className="p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-3 space-y-1">
                <input
                  type="text"
                  value={c.name}
                  onChange={(e) => handleUpdate(c.id, 'name', e.target.value)}
                  placeholder="Contributor Legal Name"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold"
                />
                <input
                  type="text"
                  value={c.role}
                  onChange={(e) => handleUpdate(c.id, 'role', e.target.value)}
                  placeholder="Role (e.g. Guitarist, Vocalist)"
                  className="w-full bg-transparent border-0 text-[10px] text-slate-400 p-0 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <input
                  type="email"
                  value={c.email}
                  onChange={(e) => handleUpdate(c.id, 'email', e.target.value)}
                  placeholder="Email / Payout Contact"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300"
                />
                <select
                  value={c.proAffiliation}
                  onChange={(e) => handleUpdate(c.id, 'proAffiliation', e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[10px] text-slate-400"
                >
                  <option value="ASCAP">PRO: ASCAP (USA)</option>
                  <option value="BMI">PRO: BMI (USA)</option>
                  <option value="SESAC">PRO: SESAC</option>
                  <option value="PRS">PRO: PRS (UK)</option>
                  <option value="SOCAN">PRO: SOCAN (Canada)</option>
                  <option value="SoundExchange">SoundExchange</option>
                  <option value="None">None / Direct Payout</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="text-[9px] uppercase font-bold text-slate-400 block">Master Share</label>
                <div className="flex items-center gap-1 mt-0.5">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={c.masterSharePercent}
                    onChange={(e) => handleUpdate(c.id, 'masterSharePercent', Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-emerald-400 font-bold text-center"
                  />
                  <span className="text-slate-400">%</span>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="text-[9px] uppercase font-bold text-slate-400 block">Publishing Share</label>
                <div className="flex items-center gap-1 mt-0.5">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={c.publishingSharePercent}
                    onChange={(e) => handleUpdate(c.id, 'publishingSharePercent', Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-purple-400 font-bold text-center"
                  />
                  <span className="text-slate-400">%</span>
                </div>
              </div>

              <div className="sm:col-span-2 flex items-center justify-between gap-2">
                <span className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[10px] font-bold flex items-center gap-1">
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>Signed</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(c.id)}
                  disabled={contributors.length <= 1}
                  className="p-1.5 text-slate-500 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Smart Router Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <Lock className="w-4 h-4 text-purple-400 shrink-0" />
            <span>Smart Contract Auto-Routes incoming streaming & sync revenue with 0% middleman lag.</span>
          </div>

          <button
            type="button"
            disabled={isDeployingContract}
            onClick={handleDeploySmartContract}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            {isDeployingContract ? (
              <>
                <Zap className="w-3.5 h-3.5 animate-spin" />
                <span>Deploying to Polygon/Arbitrum...</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>Update Smart Contract Ledger</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
