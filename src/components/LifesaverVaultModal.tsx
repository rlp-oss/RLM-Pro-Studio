import React from 'react';
import { SongResult } from '../../types';
import { MasterCloudVaultModal, MasterCloudVaultModalProps } from './MasterCloudVaultModal';

export interface TrashTrack extends SongResult {
  deletedAt?: string;
  originalProjectId?: string;
  originalProjectName?: string;
}

export interface LifesaverVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  trashTracks: TrashTrack[];
  onRestoreTrack: (trackId: string) => void;
  onPermanentDeleteTrack: (trackId: string) => void;
  onEmptyVault: () => void;
  onExportVaultBackup?: () => void;
  onScanAndRecover?: () => void;
  onExportFullLibrary?: () => void;
  onImportFullLibrary?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onForceCloudSync?: () => void;
  onPurgeBrokenTracks?: () => void;
  onPurge30sBlobs?: () => Promise<void> | void;
  onOptimizeMemory?: () => void;
  totalActiveTracksCount?: number;
  getPlayableAudioUrl: (url: string | null | undefined, id?: string) => string;
  currentlyPlayingId: string | null;
  onTogglePlay: (e: React.MouseEvent, trackId: string, audioUrl?: string | null) => void;
  googleAccessToken?: string | null;
  onEnsureToken?: (forceRefresh?: boolean) => Promise<string | null>;
  projects?: any[];
}

export const LifesaverVaultModal: React.FC<LifesaverVaultModalProps> = (props) => {
  return (
    <MasterCloudVaultModal
      isOpen={props.isOpen}
      onClose={props.onClose}
      initialTab="trash"
      projects={props.projects || []}
      trashTracks={props.trashTracks}
      onRestoreTrack={props.onRestoreTrack}
      onPermanentDeleteTrack={props.onPermanentDeleteTrack}
      onEmptyVault={props.onEmptyVault}
      onPurge30sBlobs={props.onPurge30sBlobs}
      onPurgeBrokenTracks={props.onPurgeBrokenTracks}
      onOptimizeMemory={props.onOptimizeMemory}
      googleAccessToken={props.googleAccessToken}
      onEnsureToken={props.onEnsureToken}
      getPlayableAudioUrl={props.getPlayableAudioUrl}
      currentlyPlayingId={props.currentlyPlayingId}
      onTogglePlay={props.onTogglePlay}
    />
  );
};
