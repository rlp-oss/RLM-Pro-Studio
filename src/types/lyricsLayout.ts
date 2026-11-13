/**
 * Lyric Layout & Placement Types
 * 
 * Supports interactive drag-and-drop bounding box coordinates,
 * layout presets (bottom screen, top screen, left side, right side),
 * and reading directions (horizontal, vertical top-to-bottom).
 */

export type LyricPlacementPreset = 'bottom' | 'top' | 'left' | 'right' | 'custom';
export type LyricReadingDirection = 'horizontal' | 'vertical-top-to-bottom';

export interface LyricBoxPlacement {
  preset: LyricPlacementPreset;
  // Normalized coordinates (0 to 100 percentage of stage width & height)
  xPercent: number; // Center X (0-100)
  yPercent: number; // Center Y (0-100)
  widthPercent: number; // Width (0-100)
  heightPercent: number; // Height (0-100)
  direction: LyricReadingDirection;
  textAlign: 'center' | 'left' | 'right';
  fontSize: 'small' | 'medium' | 'large' | 'cinematic';
  fontColor?: string;
  glowColor?: string;
  backgroundColor?: string;
  showBackground?: boolean;
}

export const LYRIC_PLACEMENT_PRESETS: Record<Exclude<LyricPlacementPreset, 'custom'>, LyricBoxPlacement> = {
  bottom: {
    preset: 'bottom',
    xPercent: 50,
    yPercent: 82,
    widthPercent: 86,
    heightPercent: 22,
    direction: 'horizontal',
    textAlign: 'center',
    fontSize: 'large',
    showBackground: true
  },
  top: {
    preset: 'top',
    xPercent: 50,
    yPercent: 16,
    widthPercent: 86,
    heightPercent: 22,
    direction: 'horizontal',
    textAlign: 'center',
    fontSize: 'large',
    showBackground: true
  },
  left: {
    preset: 'left',
    xPercent: 18,
    yPercent: 50,
    widthPercent: 28,
    heightPercent: 78,
    direction: 'vertical-top-to-bottom',
    textAlign: 'center',
    fontSize: 'medium',
    showBackground: true
  },
  right: {
    preset: 'right',
    xPercent: 82,
    yPercent: 50,
    widthPercent: 28,
    heightPercent: 78,
    direction: 'vertical-top-to-bottom',
    textAlign: 'center',
    fontSize: 'medium',
    showBackground: true
  }
};
