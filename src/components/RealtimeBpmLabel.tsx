import React from 'react';
import { Zap } from 'lucide-react';

interface RealtimeBpmLabelProps {
  resultId: string;
  isPlaying?: boolean;
  baseBpm?: number;
  isExpanded?: boolean;
  className?: string;
}

export const RealtimeBpmLabel: React.FC<RealtimeBpmLabelProps> = ({
  baseBpm = 120,
  isPlaying = false,
  className = '',
}) => {
  const bpm = baseBpm || 120;

  return (
    <div
      className={`music-gradient text-white px-2.5 py-1 rounded-xl text-[9px] font-mono font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg border border-white/30 backdrop-blur-md select-none ${className}`}
      title={`Tempo: ${bpm} BPM`}
    >
      <Zap className="w-3 h-3 text-amber-300" />
      <span>{bpm} BPM</span>
      {isPlaying && (
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
      )}
    </div>
  );
};

