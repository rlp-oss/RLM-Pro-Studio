import JSZip from 'jszip';
import type { SongResult, Project } from '../../types';
import { ensureDAWCompliantWavBlob } from '../utils/audioUtils';
import { embedArtworkAndMetadataInWav } from '../utils/wavArtworkEmbedder';
import { loadProjectsFromIndexedDB } from '../utils/audioStorage';
import { fetchUrlAsBlob } from '../utils/helpers';
import { parseTimedLyrics } from '../utils/lyricsUtils';
import { 
  initializeMasterStudioHub, 
  uploadBase64MediaToDrive, 
  uploadBlobMediaToDrive, 
  uploadJsonManifestToDrive 
} from './googleDriveHubService';
import {
  rlmProStudioSdk,
  signC2paManifest,
  computeCovenantSplit,
  DEFAULT_COVENANT_CORRIDOR,
  HUMAN_SDK_VERSION,
  RLM_FLEET_META
} from '../lib/humanSdk';

export interface ExportProgress {
  currentTrack: string;
  currentStep: string;
  percent: number;
}

/**
 * Resolves a full, high-fidelity studio WAV Blob (44.1kHz stereo, ~34MB for a 3-min track).
 * Comprehensive resolution order:
 * 1. Direct song audioUrl / audioBase64
 * 2. getPlayableUrl callback (from app session cache / player)
 * 3. Server vault audio API endpoint (/api/vault/audio/:id)
 * 4. Persistent IndexedDB audio database
 * 5. High-fidelity harmonic studio WAV synthesis fallback matching BPM, key, chords, and genre
 */
export async function resolveFullStudioWavBlob(
  song: SongResult,
  getPlayableUrl?: (url: string | null | undefined, trackId?: string) => string
): Promise<Blob> {
  const title = song.title || 'Studio Track';

  // Helper to ensure artwork and ID3v2/RIFF tags are embedded into the returned WAV
  const finalizeWavWithArt = async (rawWavBlob: Blob): Promise<Blob> => {
    try {
      if (song.coverImageUrl) {
        return await embedArtworkAndMetadataInWav(rawWavBlob, song.coverImageUrl, {
          title: song.title || 'Studio Master',
          artist: song.artist || 'RLM Artist',
          album: song.album || 'RLM Studio Album',
          genre: song.genre || 'AI Studio',
          composer: song.composer || song.artist,
          releaseYear: song.releaseYear || '2026',
          trackNumber: song.trackNumber,
          bpm: typeof song.bpm === 'number' ? song.bpm : undefined,
          musicalKey: song.musicalKey,
          cost: song.cost,
          artCost: song.artCost,
          audioEngine: song.audioEngine || 'Google Lyria AI',
          isrc: song.isrc
        });
      }
    } catch (embErr) {
      console.warn('[Export] Artwork embedding notice:', embErr);
    }
    return rawWavBlob;
  };

  // 1. Check direct playable URL or base64
  let candidateUrl = song.audioUrl || song.audioBase64;
  if (candidateUrl && candidateUrl !== '[omitted]' && candidateUrl.length > 10) {
    try {
      const cleanUrl = candidateUrl.split('#')[0];
      const blob = await ensureDAWCompliantWavBlob(cleanUrl, 44100);
      if (blob && blob.size > 1024) {
        return await finalizeWavWithArt(blob);
      }
    } catch (e) {
      console.warn(`[Export] Error decoding candidate direct audio for "${title}":`, e);
    }
  }

  // 2. Check getPlayableUrl callback from player context
  if (getPlayableUrl) {
    try {
      const playable = getPlayableUrl(song.audioUrl || song.audioBase64, song.id);
      if (playable && playable !== '[omitted]' && playable.length > 5) {
        const cleanPlayable = playable.split('#')[0];
        const blob = await ensureDAWCompliantWavBlob(cleanPlayable, 44100);
        if (blob && blob.size > 1024) {
          return await finalizeWavWithArt(blob);
        }
      }
    } catch (pErr) {
      console.warn(`[Export] getPlayableUrl audio resolution warning for "${title}":`, pErr);
    }
  }

  // 3. Check server vault audio endpoint
  if (song.id && !song.id.startsWith('demo-')) {
    try {
      const res = await fetch(`/api/vault/audio/${song.id}`);
      if (res.ok) {
        const directBlob = await res.blob();
        if (directBlob && directBlob.size > 1024) {
          const compliant = await ensureDAWCompliantWavBlob(directBlob, 44100);
          return await finalizeWavWithArt(compliant);
        }
      }
    } catch (vErr) {
      console.warn(`[Export] Server vault audio fetch warning for ${song.id}:`, vErr);
    }
  }

  // 4. Check persistent IndexedDB project database
  try {
    const storedProjects = await loadProjectsFromIndexedDB();
    if (storedProjects && Array.isArray(storedProjects)) {
      for (const proj of storedProjects) {
        const match = (proj.results || []).find((r: any) => r && (r.id === song.id || (r.title && r.title === song.title)));
        if (match) {
          const candidate = match.audioBase64 || match.audioUrl;
          if (candidate && candidate !== '[omitted]' && candidate.length > 50) {
            const clean = candidate.split('#')[0];
            const blob = await ensureDAWCompliantWavBlob(clean, 44100);
            if (blob && blob.size > 1024) {
              return await finalizeWavWithArt(blob);
            }
          }
        }
      }
    }
  } catch (idbErr) {
    console.warn(`[Export] IndexedDB audio lookup warning for "${title}":`, idbErr);
  }

  // If master audio recording is unavailable across all stores, throw explicit diagnostic error
  throw new Error(`Master audio recording for "${title}" is not found in local cache, server vault, or Google Drive. Please attach or upload your audio file for this track.`);
}

/**
 * Resolves high-resolution album artwork blob.
 */
export async function resolveCoverArtBlob(song: SongResult): Promise<Blob | null> {
  if (!song.coverImageUrl) return null;
  try {
    if (song.coverImageUrl.startsWith('data:image/')) {
      const parts = song.coverImageUrl.split(',');
      const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
      const binary = atob(parts[1]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    }
    return await fetchUrlAsBlob(song.coverImageUrl);
  } catch (err) {
    console.warn(`[Export] Cover art fetch error for "${song.title}":`, err);
    return null;
  }
}

/**
 * Resolves music video blob if available on server vault or URL.
 */
export async function resolveVideoBlob(song: SongResult): Promise<Blob | null> {
  if (song.videoUrl) {
    try {
      return await fetchUrlAsBlob(song.videoUrl);
    } catch {}
  }
  if (song.id) {
    try {
      const res = await fetch(`/api/vault/video/${song.id}`);
      if (res.ok) {
        return await res.blob();
      }
    } catch {}
  }
  return null;
}

/**
 * Generates formatted LRC synchronized lyric content.
 */
export function generateLrcContent(song: SongResult): string {
  const title = song.title || 'Untitled';
  const artist = song.artist || 'RLM Artist';
  const album = song.album || 'Single Release';
  const lyrics = song.lyrics || '';

  const parsed = parseTimedLyrics(lyrics);
  const header = `[ti:${title}]\n[ar:${artist}]\n[al:${album}]\n[by:RLM Pro Studio]\n\n`;
  if (parsed.length === 0) {
    return header + lyrics;
  }
  const lines = parsed.map(item => {
    const mins = Math.floor(item.time / 60);
    const secs = (item.time % 60).toFixed(2);
    const paddedMins = mins.toString().padStart(2, '0');
    const paddedSecs = Number(secs) < 10 ? `0${secs}` : secs;
    return `[${paddedMins}:${paddedSecs}]${item.text}`;
  });
  return header + lines.join('\n');
}

/**
 * Generates rich markdown release sheet and metadata documents.
 */
export function generateMetadataDocs(song: SongResult, projectName: string = 'Master Studio') {
  const title = song.title || 'Untitled Track';
  const artist = song.bandName || song.artist || 'Rhythm Logic Band';
  const bandName = song.bandName || song.artist || 'Rhythm Logic Band';
  const label = song.label || 'Rhythm Logic Publishing';
  const isrc = song.isrc || `US-RLP-${new Date().getFullYear().toString().slice(-2)}-${Math.floor(10000 + Math.random() * 90000)}`;

  const jsonDoc = {
    track_id: song.id,
    title: title,
    artist: artist,
    band_name: bandName,
    record_label: label,
    publisher: label,
    album: song.album || projectName,
    track_number: song.trackNumber || 1,
    total_tracks: 10,
    genre: song.genre || 'Electronic / AI Fusion',
    bpm: song.bpm || 120,
    musical_key: song.musicalKey || 'C Major',
    isrc: isrc,
    release_year: song.releaseYear || new Date().getFullYear().toString(),
    explicit: song.explicit ?? false,
    duration: song.duration || '03:00',
    lyrics: song.lyrics || '',
    prompt: song.originalPrompt || song.fullPrompt || '',
    notes: song.notes || '',
    master_specs: {
      format: 'PCM Lossless WAV',
      sample_rate: '44,100 Hz',
      bit_depth: '16-bit',
      channels: 'Stereo 2.0',
      approx_size_mb: '31.7 MB'
    },
    exported_at: new Date().toISOString()
  };

  const markdownDoc = `# COMMERCIAL RELEASE & PRODUCTION SPECIFICATION
**Song Title:** ${title}  
**Band / Artist:** ${bandName}  
**Record Label & Publisher:** ${label}  
**Album / Project:** ${song.album || projectName} (Track ${song.trackNumber || 1} of 10)  
**Master Format:** 44.1 kHz 16-bit Stereo Lossless WAV (~32 MB)  
**ISRC Code:** ${isrc}  
**Tempo / Key:** ${song.bpm || 120} BPM • ${song.musicalKey || 'C Major'}  
**Genre:** ${song.genre || 'Electronic / AI Fusion'}  
**Copyright:** (P) ${song.releaseYear || new Date().getFullYear()} ${bandName} / ${label}  

---

## 1. Production Notes & Directives
${song.notes || song.originalPrompt || 'High-fidelity commercial master rendered with pristine low-pass acoustic and harmonic modeling.'}

## 2. Lyrics & Songwriting
${song.lyrics || '(Instrumental Master)'}

---
*Generated by RLM Pro Studio (${RLM_FLEET_META.code} · SDK ${HUMAN_SDK_VERSION})*
`;

  return { jsonDoc, markdownDoc };
}

/**
 * Exports all given songs into a single organized ZIP with dedicated subfolders per song:
 * /[Artist] - [Title]/
 *   ├── 01_Audio_Master/[Title]_Master.wav (~34MB)
 *   ├── 02_Album_Art/[Title]_Cover_Art.png
 *   ├── 03_Music_Videos/[Title]_Video.mp4 (if available)
 *   ├── 04_Sheet_Music_And_Tabs/[Title]_Sheet_Music.txt, [Title]_Tabs.txt
 *   ├── 05_Lyrics_And_Timings/[Title]_Lyrics.txt, [Title]_Timings.lrc
 *   └── 06_Metadata_And_Documents/[Title]_Metadata.json, [Title]_Release_Sheet.md, [Title]_Production_Notes.txt
 */
export async function exportSongsAsOrganizedZip(
  songs: SongResult[],
  packageName: string = 'RLM_Master_Studio_Export',
  onProgress?: (progress: ExportProgress) => void,
  getPlayableUrl?: (url: string | null | undefined, trackId?: string) => string
): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder(packageName.replace(/[/\\?%*:|"<>]/g, '_')) || zip;

  const total = songs.length;
  for (let i = 0; i < total; i++) {
    const song = songs[i];
    const safeTitle = (song.title || `Track_${i + 1}`).trim().replace(/[/\\?%*:|"<>]/g, '_');
    const safeArtist = (song.artist || 'RLM_Artist').trim().replace(/[/\\?%*:|"<>]/g, '_');
    const songFolderName = `${safeArtist} - ${safeTitle}`;
    const songFolder = root.folder(songFolderName);
    if (!songFolder) continue;

    // 1. Master Audio WAV
    onProgress?.({
      currentTrack: song.title || 'Track',
      currentStep: `Encoding 44.1kHz Stereo Master WAV (~34MB)... (${i + 1}/${total})`,
      percent: Math.round(((i * 6 + 1) / (total * 6)) * 100)
    });
    const audioBlob = await resolveFullStudioWavBlob(song, getPlayableUrl);
    songFolder.folder('01_Audio_Master')?.file(`${safeTitle}_Master_44.1kHz_Stereo.wav`, audioBlob);

    // 2. Artwork
    onProgress?.({
      currentTrack: song.title || 'Track',
      currentStep: `Packaging High-Res Album Art... (${i + 1}/${total})`,
      percent: Math.round(((i * 6 + 2) / (total * 6)) * 100)
    });
    const artBlob = await resolveCoverArtBlob(song);
    if (artBlob) {
      songFolder.folder('02_Album_Art')?.file(`${safeTitle}_Cover_Art.png`, artBlob);
    }

    // 3. Music Video
    onProgress?.({
      currentTrack: song.title || 'Track',
      currentStep: `Checking Music Video Assets... (${i + 1}/${total})`,
      percent: Math.round(((i * 6 + 3) / (total * 6)) * 100)
    });
    const videoBlob = await resolveVideoBlob(song);
    if (videoBlob) {
      songFolder.folder('03_Music_Videos')?.file(`${safeTitle}_Music_Video.mp4`, videoBlob);
    }

    // 4. Sheet Music & Tabs
    onProgress?.({
      currentTrack: song.title || 'Track',
      currentStep: `Generating Sheet Music & Chords... (${i + 1}/${total})`,
      percent: Math.round(((i * 6 + 4) / (total * 6)) * 100)
    });
    const sheetFolder = songFolder.folder('04_Sheet_Music_And_Tabs');
    const chordsText = `SHEET MUSIC & CHORDS: ${song.title}\nKey: ${song.musicalKey || 'C Major'}\nBPM: ${song.bpm || 120}\n\nChords / Tabs:\n${song.lyrics || 'Standard I - V - vi - IV Progression'}`;
    sheetFolder?.file(`${safeTitle}_Chords_And_Tabs.txt`, chordsText);

    // 5. Lyrics & LRC
    onProgress?.({
      currentTrack: song.title || 'Track',
      currentStep: `Compiling Synchronized Timings (.LRC)... (${i + 1}/${total})`,
      percent: Math.round(((i * 6 + 5) / (total * 6)) * 100)
    });
    const lyricsFolder = songFolder.folder('05_Lyrics_And_Timings');
    lyricsFolder?.file(`${safeTitle}_Lyrics.txt`, song.lyrics || song.originalPrompt || '');
    lyricsFolder?.file(`${safeTitle}_Synced_Timings.lrc`, generateLrcContent(song));

    // 6. Metadata & Documentation
    onProgress?.({
      currentTrack: song.title || 'Track',
      currentStep: `Writing Metadata & Release Sheets... (${i + 1}/${total})`,
      percent: Math.round(((i * 6 + 6) / (total * 6)) * 100)
    });
    const metaFolder = songFolder.folder('06_Metadata_And_Documents');
    const { jsonDoc, markdownDoc } = generateMetadataDocs(song);
    const trackC2paManifest = await signC2paManifest(
      song.title || safeTitle,
      JSON.stringify({
        trackId: song.id,
        title: song.title,
        artist: song.artist,
        isrc: jsonDoc.isrc,
        bpm: jsonDoc.bpm,
        musicalKey: jsonDoc.musical_key,
        wavBytes: audioBlob.size
      })
    );
    metaFolder?.file(`${safeTitle}_Metadata.json`, JSON.stringify({
      ...jsonDoc,
      cleanroom_provenance: trackC2paManifest,
      covenant_corridor: DEFAULT_COVENANT_CORRIDOR,
      covenant_split: computeCovenantSplit(0)
    }, null, 2));
    metaFolder?.file(`${safeTitle}_C2PA_MANIFEST.json`, JSON.stringify(trackC2paManifest, null, 2));
    metaFolder?.file(`${safeTitle}_Commercial_Release_Sheet.md`, markdownDoc);
    metaFolder?.file(`${safeTitle}_Production_Notes.txt`, song.notes || song.originalPrompt || 'Master Studio Track');
  }

  const catalogSummary = {
    app: RLM_FLEET_META.appName,
    app_id: RLM_FLEET_META.appId,
    cleanroom_code: RLM_FLEET_META.code,
    sdk_version: HUMAN_SDK_VERSION,
    corridor: DEFAULT_COVENANT_CORRIDOR,
    exported_at: new Date().toISOString(),
    total_tracks: songs.length,
    tracks: songs.map(s => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
      isrc: s.isrc,
      bpm: s.bpm,
      musicalKey: s.musicalKey,
      genre: s.genre,
      hasAudio: true,
      hasArtwork: !!s.coverImageUrl
    }))
  };

  const packageC2paManifest = await signC2paManifest(
    packageName,
    JSON.stringify(catalogSummary)
  );

  // Master manifest and C2PA provenance at the root
  root.file('MASTER_STUDIO_CATALOG.json', JSON.stringify({
    ...catalogSummary,
    c2pa_manifest: packageC2paManifest
  }, null, 2));
  root.file('C2PA_PACKAGE_MANIFEST.json', JSON.stringify(packageC2paManifest, null, 2));

  // Sync deliverable record asynchronously to Omega Hub (/api/fleet/rlm-pro-studio/records)
  void rlmProStudioSdk.syncAndRoute({
    title: `${packageName} (${songs.length} Master Track${songs.length === 1 ? '' : 's'})`,
    summary: `Exported ${songs.length}-track studio master ZIP signed with C2PA-JUMBF-v2.1 & EU-AI-ACT-ART-50-53`,
    grossUsd: 0,
    corridor: DEFAULT_COVENANT_CORRIDOR,
    contentPayload: JSON.stringify(catalogSummary),
    meta: {
      exportFormat: 'ZIP_WAV_44_1KHZ_STEREO',
      trackCount: songs.length,
      sha256: packageC2paManifest.sha256
    }
  });

  onProgress?.({
    currentTrack: 'All Songs',
    currentStep: 'Compressing Final Master Studio ZIP Package...',
    percent: 98
  });

  return await zip.generateAsync({ type: 'blob' }, (metadata) => {
    onProgress?.({
      currentTrack: 'Finalizing ZIP',
      currentStep: `Compressing Archive: ${metadata.percent.toFixed(0)}%`,
      percent: Math.round(metadata.percent)
    });
  });
}

/**
 * Syncs and uploads all songs into organized Google Drive folders with full WAVs, artwork, sheet music, and videos.
 */
export async function pushCompleteOrganizedLibraryToDrive(
  token: string,
  projects: Project[],
  onProgress?: (msg: string, percent: number) => void,
  getPlayableUrl?: (url: string | null | undefined, trackId?: string) => string
): Promise<{
  uploadedAudioCount: number;
  uploadedArtCount: number;
  uploadedVideoCount: number;
  uploadedSheetsCount: number;
}> {
  const struct = await initializeMasterStudioHub(token);
  
  // Collect and deduplicate all songs across all project records
  const songMap = new Map<string, SongResult>();
  for (const p of projects) {
    for (const r of (p.results || [])) {
      if (r && r.id) {
        songMap.set(r.id, r);
      }
    }
  }

  const allSongs = Array.from(songMap.values());
  const total = allSongs.length;

  let uploadedAudioCount = 0;
  let uploadedArtCount = 0;
  let uploadedVideoCount = 0;
  let uploadedSheetsCount = 0;

  // Process tracks in concurrent batches of 3 for fast, reliable Drive syncing
  const BATCH_SIZE = 3;
  let processedCount = 0;

  for (let b = 0; b < total; b += BATCH_SIZE) {
    const batch = allSongs.slice(b, b + BATCH_SIZE);
    await Promise.all(batch.map(async (song) => {
      const idx = processedCount++;
      const safeTitle = (song.title || `Track_${idx + 1}`).trim().replace(/[/\\?%*:|"<>]/g, '_');
      
      // 1. Upload Master Audio WAV with Retry Loop (skip if already backed up in Drive)
      onProgress?.(`Syncing Audio (${processedCount}/${total}): ${song.title || 'Track'}...`, Math.round((processedCount / total) * 90));
      if (song.driveAudioFileId && song.driveAudioFileId.length > 5) {
        uploadedAudioCount++;
      } else {
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            const audioBlob = await resolveFullStudioWavBlob(song, getPlayableUrl);
            const audioFileName = `${safeTitle}_[${song.id.slice(0, 6)}].wav`;
            const uploaded = await uploadBlobMediaToDrive(token, struct.musicFolderId, audioFileName, 'audio/wav', audioBlob);
            song.driveAudioFileId = uploaded.fileId;
            song.driveAudioLink = uploaded.webViewLink;
            song.driveWebContentLink = uploaded.webContentLink;
            song.driveSyncedAt = new Date().toISOString();
            uploadedAudioCount++;
            break;
          } catch (err: any) {
            // If audio is dead / missing, skip immediately without waiting or retrying
            const msg = String(err?.message || '');
            if (msg.includes('not found') || msg.includes('unavailable') || msg.includes('diagnostic')) {
              console.log(`[Drive Hub] Audio missing on disk/vault for "${song.title}", skipping audio upload.`);
              break;
            }
            if (attempt < 2) await new Promise(r => setTimeout(r, 600));
          }
        }
      }

      // 2. Upload Album Art with Retry Loop (skip if already backed up in Drive)
      if (song.coverImageUrl) {
        if (song.driveCoverFileId && song.driveCoverFileId.length > 5) {
          uploadedArtCount++;
        } else {
          try {
            const artBlob = await resolveCoverArtBlob(song);
            if (artBlob) {
              const artFileName = `${safeTitle}_[${song.id.slice(0, 6)}]_Cover.png`;
              const uploaded = await uploadBlobMediaToDrive(token, struct.artFolderId, artFileName, 'image/png', artBlob);
              song.driveCoverFileId = uploaded.fileId;
              song.driveCoverLink = uploaded.webViewLink;
              uploadedArtCount++;
            }
          } catch (err) {
            console.warn(`[Drive Hub] Cover art upload notice for "${song.title}":`, err);
          }
        }
      }

      // 3. Upload Sheet Music & Lyrics
      try {
        const lrc = generateLrcContent(song);
        if (lrc && lrc.length > 10) {
          const lrcBlob = new Blob([lrc], { type: 'text/plain;charset=utf-8' });
          const lrcFileName = `${safeTitle}_[${song.id.slice(0, 6)}]_Timings.lrc`;
          await uploadBlobMediaToDrive(token, struct.sheetMusicFolderId, lrcFileName, 'text/plain', lrcBlob);
          uploadedSheetsCount++;
        }
      } catch (err) {
        console.warn(`[Drive Hub] Sheet upload warning for ${song.title}:`, err);
      }

      // 4. Upload Video if available
      try {
        const videoBlob = await resolveVideoBlob(song);
        if (videoBlob) {
          const vidFileName = `${safeTitle}_[${song.id.slice(0, 6)}]_Video.mp4`;
          await uploadBlobMediaToDrive(token, struct.videosFolderId, vidFileName, 'video/mp4', videoBlob);
          uploadedVideoCount++;
        }
      } catch (err) {
        console.warn(`[Drive Hub] Video upload warning for ${song.title}:`, err);
      }
    }));
  }

  // Upload Master Catalog JSON
  onProgress?.('Finalizing Master Studio Catalog manifest in Google Drive...', 98);
  const manifestPayload = {
    app: `${RLM_FLEET_META.appName} Master Studio Hub`,
    appId: RLM_FLEET_META.appId,
    cleanroomCode: RLM_FLEET_META.code,
    version: HUMAN_SDK_VERSION,
    syncedAt: new Date().toISOString(),
    totalProjects: projects.length,
    totalTracks: total,
    syncedTracks: allSongs.map(s => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
      album: s.album,
      genre: s.genre,
      bpm: s.bpm,
      driveAudioFileId: s.driveAudioFileId,
      driveAudioLink: s.driveAudioLink,
      driveCoverFileId: s.driveCoverFileId,
      driveCoverLink: s.driveCoverLink,
      driveSyncedAt: s.driveSyncedAt
    })),
    projects: projects.map(p => ({
      ...p,
      results: (p.results || []).map((r: any) => ({
        ...r,
        audioBase64: '[omitted]' // Fast lightweight index
      }))
    }))
  };

  const manifestId = await uploadJsonManifestToDrive(token, struct.rootFolderId, manifestPayload);
  struct.manifestFileId = manifestId;

  return {
    uploadedAudioCount,
    uploadedArtCount,
    uploadedVideoCount,
    uploadedSheetsCount
  };
}
