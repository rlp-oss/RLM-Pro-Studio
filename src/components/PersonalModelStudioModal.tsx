import React from 'react';
import { CustomMusicModel, SongResult } from '../../types';
import { UnifiedVocalStudioModal } from './UnifiedVocalStudioModal';

export interface PersonalModelStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveModel: (newModel: CustomMusicModel) => void;
  existingLibrarySongs?: SongResult[];
  onOpenDrivePicker?: () => void;
}

export const PersonalModelStudioModal: React.FC<PersonalModelStudioModalProps> = (props) => {
  return (
    <UnifiedVocalStudioModal
      isOpen={props.isOpen}
      onClose={props.onClose}
      onSaveModel={props.onSaveModel}
      existingLibrarySongs={props.existingLibrarySongs}
      onOpenDrivePicker={props.onOpenDrivePicker}
    />
  );
};
