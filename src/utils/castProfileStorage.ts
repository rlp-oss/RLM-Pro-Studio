import { CastProfileFolder, CustomUploadedModel } from '../../types';
import { createProceduralCoverArtSvg } from '../services/genaiService';

// Photorealistic Ultra-HD Character & Scene Assets
import cowgirlImg from '../assets/images/cowgirl_portrait_1786761123267.jpg';
import cowboyImg from '../assets/images/cowboy_portrait_1786761136213.jpg';
import bandImg from '../assets/images/americana_band_1786761345261.jpg';
import vehiclesImg from '../assets/images/western_vehicles_1786761503231.jpg';
import crowdImg from '../assets/images/festival_crowd_1786761519379.jpg';

const STORAGE_KEY = 'rlm_music_video_cast_folders_v2';

export const DEFAULT_CAST_FOLDERS: CastProfileFolder[] = [
  {
    id: 'folder_western_romance',
    name: 'Western Romance & Canyon Cast',
    description: 'Lead cowgirl, handsome cowboy, Echo Canyon live band, vehicles & festival crowd.',
    colorTag: '#f59e0b',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isDefault: true,
    models: [
      {
        id: 'model_cowgirl_default',
        folderId: 'folder_western_romance',
        name: 'Beautiful Cowgirl (Lead)',
        role: 'lead_character',
        mediaUrl: cowgirlImg || createProceduralCoverArtSvg('Cowgirl', 'Denim Stetson Portrait'),
        mediaType: 'image',
        ageGender: 'Female, late 20s',
        hairStyleColor: 'Wavy caramel honey-blonde hair',
        accessories: 'Turquoise teardrop earrings, cream Stetson hat with silver concho band',
        expressionEmotion: 'Confident, emotive, subtle nostalgic longing',
        faceConsistencyPrompt: 'striking cowgirl with caramel sunlit hair, turquoise earrings, cream Stetson hat, confident emotive eyes, golden hour skin tone',
        wardrobePrompt: 'fitted tailored denim jacket with turquoise embroidery, suede fringe accents, cream felt Stetson hat, hand-tooled leather belt',
        isCrowdGroup: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'model_cowboy_default',
        folderId: 'folder_western_romance',
        name: 'Handsome Cowboy (Lead)',
        role: 'lead_character',
        mediaUrl: cowboyImg || createProceduralCoverArtSvg('Cowboy', 'Weathered Leather Ford'),
        mediaType: 'image',
        ageGender: 'Male, late 20s',
        hairStyleColor: 'Short textured dark brown hair with slight wave',
        accessories: 'Distressed brown felt cowboy hat, silver belt buckle',
        expressionEmotion: 'Contemplative, stoic, tender gaze',
        faceConsistencyPrompt: 'rugged handsome cowboy, late 20s, light stubble beard, contemplative blue eyes, weathered brown cowboy hat, sun-weathered jawline',
        wardrobePrompt: 'faded blue pearl-snap western work shirt, worn leather belt with silver buckle, broken-in cowboy boots, dark denim jeans',
        isCrowdGroup: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'model_band_default',
        folderId: 'folder_western_romance',
        name: 'Echo Canyon Band',
        role: 'performer',
        mediaUrl: bandImg || createProceduralCoverArtSvg('Echo Canyon Band', 'Americana Stage'),
        mediaType: 'image',
        ageGender: '4-Piece Americana Band',
        hairStyleColor: 'Rustic musician styles',
        accessories: 'Vintage Telecaster, upright double bass, acoustic guitar, brushed snare drums',
        expressionEmotion: 'Passionate live performance energy',
        faceConsistencyPrompt: '4-piece Americana band: lead acoustic guitarist, vintage Telecaster player, upright bassist, and drummer under warm stage filament bulbs',
        wardrobePrompt: 'vintage western stage suits, rustic vests, leather boots, rolled up sleeves',
        isCrowdGroup: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'model_vehicles_default',
        folderId: 'folder_western_romance',
        name: 'Vehicles (Jeep & Ford Truck)',
        role: 'vehicle_prop',
        mediaUrl: vehiclesImg || createProceduralCoverArtSvg('Vehicles', 'Jeep & Ford Truck'),
        mediaType: 'image',
        faceConsistencyPrompt: 'High-gloss black metallic Jeep Rubicon with polished chrome trim vs. weathered rustic 1978 Ford F-150 truck with faded red paint and patina',
        wardrobePrompt: 'Polished modern black luxury trim vs vintage rusted matte farm truck',
        isCrowdGroup: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'model_crowd_default',
        folderId: 'folder_western_romance',
        name: 'Canyon Festival Crowd',
        role: 'crowd_extra',
        mediaUrl: crowdImg || createProceduralCoverArtSvg('Crowd Scene', 'Saloon Festival Fans'),
        mediaType: 'image',
        faceConsistencyPrompt: 'Diverse crowd of enthusiastic concertgoers and rodeo fans cheering, clapping, and raising boots to the beat under glowing string lights',
        wardrobePrompt: 'Western hats, denim, flannel shirts, leather boots, festival wristbands',
        isCrowdGroup: true,
        createdAt: new Date().toISOString()
      }
    ]
  },
  {
    id: 'folder_cyberpunk_syndicate',
    name: 'Cyberpunk Syndicate & Megacity',
    description: 'Neon couriers, cybernetic hackers, synthwave performers & drone scouts.',
    colorTag: '#06b6d4',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isDefault: false,
    models: [
      {
        id: 'model_neon_runner',
        folderId: 'folder_cyberpunk_syndicate',
        name: 'Kira (Lead Cyber Courier)',
        role: 'lead_character',
        mediaUrl: createProceduralCoverArtSvg('Kira', 'Cyberpunk Neon Portrait'),
        mediaType: 'image',
        ageGender: 'Female, mid 20s',
        hairStyleColor: 'Asymmetrical neon cyan bob with shaved undercut',
        accessories: 'Holographic ocular implant, glowing collar lights',
        expressionEmotion: 'Hyper-focused, sharp, rebellious',
        faceConsistencyPrompt: 'athletic female cyber courier with glowing cyan ocular implant, sharp cheekbones, asymmetrical cyan hair, neon rain reflections',
        wardrobePrompt: 'matte black waterproof techwear jacket with glowing fiber-optic cyan piping, carbon fiber knee pads, high-top cyber boots',
        isCrowdGroup: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'model_hacker_zero',
        folderId: 'folder_cyberpunk_syndicate',
        name: 'Zero (Rival Cyber Hacker)',
        role: 'supporting',
        mediaUrl: createProceduralCoverArtSvg('Zero', 'Cyber Hacker Magenta'),
        mediaType: 'image',
        ageGender: 'Male, early 30s',
        hairStyleColor: 'Platinum white messy spikes',
        accessories: 'Neural cyberdeck wrist gauntlet, tinted visor',
        expressionEmotion: 'Cynical smirk, calculating gaze',
        faceConsistencyPrompt: 'stealthy male hacker, platinum messy hair, neural interface tattoo on neck, reflective magenta visor, pale urban complexion',
        wardrobePrompt: 'oversized dark trench coat with holographic circuitry embroidery, high-collar armor vest, tactical cargo harness',
        isCrowdGroup: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'model_cyber_crowd',
        folderId: 'folder_cyberpunk_syndicate',
        name: 'Neon Metropolis Crowd',
        role: 'crowd_extra',
        mediaUrl: createProceduralCoverArtSvg('City Crowd', 'Cyberpunk Rain Streets'),
        mediaType: 'image',
        faceConsistencyPrompt: 'Crowd of dystopian city dwellers holding glowing transparent umbrellas in rainy neon streets under towering holograms',
        wardrobePrompt: 'Translucent raincoats, cyberpunk LED face masks, dark street techwear',
        isCrowdGroup: true,
        createdAt: new Date().toISOString()
      }
    ]
  },
  {
    id: 'folder_retro_rock',
    name: '90s Grunge & Garage Rock Band',
    description: 'Distorted guitars, vintage amplifiers, basement mosh pit and charismatic frontman.',
    colorTag: '#ec4899',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isDefault: false,
    models: [
      {
        id: 'model_rock_frontman',
        folderId: 'folder_retro_rock',
        name: 'Jax (Lead Vocalist & Rhythm Guitar)',
        role: 'lead_character',
        mediaUrl: createProceduralCoverArtSvg('Jax', '90s Grunge Frontman'),
        mediaType: 'image',
        ageGender: 'Male, early 20s',
        hairStyleColor: 'Shoulder-length unkempt bleach blonde hair',
        accessories: 'Vintage 1965 Fender Mustang, striped sweater',
        expressionEmotion: 'Raw vocal intensity, emotive strain',
        faceConsistencyPrompt: 'charismatic 90s grunge rock singer, shoulder-length messy bleach blonde hair, piercing hazel eyes, sweaty live performance intensity',
        wardrobePrompt: 'oversized distressed striped green and black knit sweater, ripped denim jeans, worn Converse sneakers',
        isCrowdGroup: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'model_grunge_crowd',
        folderId: 'folder_retro_rock',
        name: 'Basement Club Mosh Pit',
        role: 'crowd_extra',
        mediaUrl: createProceduralCoverArtSvg('Mosh Pit', '90s Garage Stage Fans'),
        mediaType: 'image',
        faceConsistencyPrompt: 'Energetic basement crowd jumping, crowd surfing, and headbanging to heavy drums in hazy amber stage lighting',
        wardrobePrompt: 'Vintage band t-shirts, flannel overshirts, ripped jeans, combat boots',
        isCrowdGroup: true,
        createdAt: new Date().toISOString()
      }
    ]
  }
];

/**
 * Load all cast profile folders from localStorage or return defaults
 */
export function loadSavedCastFolders(): CastProfileFolder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveCastFolders(DEFAULT_CAST_FOLDERS);
      return DEFAULT_CAST_FOLDERS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return DEFAULT_CAST_FOLDERS;
  } catch (err) {
    console.warn('[CastStorage] Failed to load saved cast folders from localStorage:', err);
    return DEFAULT_CAST_FOLDERS;
  }
}

/**
 * Save all cast profile folders to localStorage
 */
export function saveCastFolders(folders: CastProfileFolder[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(folders));
    return true;
  } catch (err) {
    console.error('[CastStorage] Failed to save cast folders to localStorage:', err);
    return false;
  }
}

/**
 * Create a new folder
 */
export function createCastProfileFolder(name: string, description?: string, colorTag: string = '#8b5cf6'): CastProfileFolder {
  const newFolder: CastProfileFolder = {
    id: `folder_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: name.trim() || 'Untitled Cast Folder',
    description: description?.trim() || '',
    colorTag,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    models: []
  };

  const current = loadSavedCastFolders();
  const updated = [newFolder, ...current];
  saveCastFolders(updated);
  return newFolder;
}

/**
 * Update an existing folder
 */
export function updateCastProfileFolder(folderId: string, updates: Partial<CastProfileFolder>): CastProfileFolder[] {
  const current = loadSavedCastFolders();
  const updated = current.map(f => {
    if (f.id === folderId) {
      return {
        ...f,
        ...updates,
        updatedAt: new Date().toISOString()
      };
    }
    return f;
  });
  saveCastFolders(updated);
  return updated;
}

/**
 * Delete a folder
 */
export function deleteCastProfileFolder(folderId: string): CastProfileFolder[] {
  const current = loadSavedCastFolders();
  const updated = current.filter(f => f.id !== folderId);
  saveCastFolders(updated);
  return updated;
}

/**
 * Add or update a model in a folder
 */
export function saveModelToFolder(folderId: string, model: CustomUploadedModel): CastProfileFolder[] {
  const current = loadSavedCastFolders();
  const updated = current.map(f => {
    if (f.id === folderId) {
      const existingIdx = f.models.findIndex(m => m.id === model.id);
      let updatedModels: CustomUploadedModel[];
      if (existingIdx >= 0) {
        updatedModels = [...f.models];
        updatedModels[existingIdx] = { ...model, folderId, updatedAt: new Date().toISOString() };
      } else {
        updatedModels = [{ ...model, folderId, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...f.models];
      }
      return {
        ...f,
        models: updatedModels,
        updatedAt: new Date().toISOString()
      };
    }
    return f;
  });
  saveCastFolders(updated);
  return updated;
}

/**
 * Delete a model from a folder
 */
export function deleteModelFromFolder(folderId: string, modelId: string): CastProfileFolder[] {
  const current = loadSavedCastFolders();
  const updated = current.map(f => {
    if (f.id === folderId) {
      return {
        ...f,
        models: f.models.filter(m => m.id !== modelId),
        updatedAt: new Date().toISOString()
      };
    }
    return f;
  });
  saveCastFolders(updated);
  return updated;
}

/**
 * Generate a procedural portrait image data URL using HTML Canvas
 */
export function generateProceduralPortrait(
  name: string,
  role: string,
  hairColor: string = '#78350f',
  skinTone: string = '#fed7aa',
  eyeColor: string = '#2563eb',
  accentColor: string = '#9333ea',
  gender: string = 'Female'
): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return createProceduralCoverArtSvg(name, role);

    // Background Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 512, 512);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.5, '#1e1b4b');
    bgGrad.addColorStop(1, accentColor);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Studio Rim Light Glow
    const glowGrad = ctx.createRadialGradient(256, 200, 50, 256, 200, 220);
    glowGrad.addColorStop(0, `${accentColor}88`);
    glowGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(256, 200, 220, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders / Wardrobe
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(256, 440, 160, 90, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wardrobe Accent Collar
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(210, 360);
    ctx.lineTo(256, 430);
    ctx.lineTo(302, 360);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = skinTone;
    ctx.fillRect(230, 280, 52, 70);

    // Face / Head Shape
    ctx.fillStyle = skinTone;
    ctx.beginPath();
    ctx.ellipse(256, 230, 75, 95, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair Background (for longer styles)
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(256, 200, 88, Math.PI, 0);
    ctx.lineTo(350, 340);
    ctx.lineTo(162, 340);
    ctx.closePath();
    ctx.fill();

    // Hair Front Fringe / Top
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(256, 190, 80, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(225, 225, 12, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(287, 225, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Irises
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(225, 225, 6, 0, Math.PI * 2);
    ctx.arc(287, 225, 6, 0, Math.PI * 2);
    ctx.fill();

    // Eye Highlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(227, 223, 2, 0, Math.PI * 2);
    ctx.arc(289, 223, 2, 0, Math.PI * 2);
    ctx.fill();

    // Eyebrows
    ctx.strokeStyle = hairColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(212, 212);
    ctx.quadraticCurveTo(225, 207, 238, 212);
    ctx.moveTo(274, 212);
    ctx.quadraticCurveTo(287, 207, 300, 212);
    ctx.stroke();

    // Nose
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(256, 230);
    ctx.lineTo(252, 255);
    ctx.lineTo(260, 255);
    ctx.stroke();

    // Lips
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.ellipse(256, 280, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Model Name Tag Banner
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(16, 450, 480, 48);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 450, 480, 48);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name.toUpperCase(), 256, 474);

    ctx.fillStyle = accentColor;
    ctx.font = '12px sans-serif';
    ctx.fillText(role.toUpperCase().replace('_', ' '), 256, 490);

    return canvas.toDataURL('image/png');
  } catch (err) {
    console.warn('Canvas procedural portrait failed:', err);
    return createProceduralCoverArtSvg(name, role);
  }
}
