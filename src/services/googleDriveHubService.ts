/**
 * Google Drive Master Studio Hub Service
 * Handles:
 * 1. Root folder structure creation & retrieval:
 *    - RemixLyria Master Studio Hub/
 *      ├── 🎵 Music & Audio/
 *      ├── 🖼️ Album & Cover Art/
 *      ├── 🎼 Sheet Music & Tabs/
 *      ├── 🎬 Music Videos/
 *      └── studio_library.json (Metadata & project manifest)
 * 2. Instant cross-browser synchronization & hydration
 * 3. File streaming and binary uploading (WAV, MP3, PNG, JPG, XML, MP4)
 * 4. Local storage bloat analyzer & intelligent cache cleaner
 */

import { ensureDAWCompliantWavBlob } from '../utils/audioUtils';
import { fetchWithJitToken } from '../lib/securityClient';

export interface DriveFolderStructure {
  rootFolderId: string;
  musicFolderId: string;
  artFolderId: string;
  sheetMusicFolderId: string;
  videosFolderId: string;
  manifestFileId?: string;
}

export interface DriveUploadResult {
  fileId: string;
  name: string;
  webViewLink?: string;
  webContentLink?: string;
  size?: number;
}

export interface DriveHubSyncStatus {
  isConnected: boolean;
  folderStructure: DriveFolderStructure | null;
  lastSyncedTime: string | null;
  syncedTracksCount: number;
  syncedArtCount: number;
  syncedSheetsCount: number;
  syncedVideosCount: number;
  totalDriveBytes: number;
  localBloatBytes: number;
}

const ROOT_FOLDER_NAME = 'RemixLyria Master Studio Hub';
const FOLDERS = {
  music: '🎵 Music & Audio',
  art: '🖼️ Album & Cover Art',
  sheet: '🎼 Sheet Music & Tabs',
  videos: '🎬 Music Videos'
};

const MANIFEST_FILENAME = 'studio_library.json';

/**
 * Robust fetch wrapper with exponential backoff for Google Drive API rate-limiting and transient network hiccups
 */
async function fetchWithRetry(url: string, options: RequestInit = {}, maxRetries = 3): Promise<Response> {
  let attempt = 0;
  while (attempt < maxRetries) {
    attempt++;
    try {
      const res = await fetch(url, options);
      if (res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503 || res.status === 504) {
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000 + Math.random() * 500;
          console.warn(`[Drive Hub] Rate-limited or server status (${res.status}). Retrying attempt ${attempt + 1}/${maxRetries} in ${Math.round(delay)}ms...`);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }
      }
      return res;
    } catch (err: any) {
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000 + Math.random() * 500;
        console.warn(`[Drive Hub] Network exception (${err?.message || err}). Retrying attempt ${attempt + 1}/${maxRetries} in ${Math.round(delay)}ms...`);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  return await fetch(url, options);
}

async function handleDriveApiError(res: Response, defaultMsg: string): Promise<never> {
  let errMsg = defaultMsg;
  try {
    const err = await res.json();
    if (err?.error?.message) {
      errMsg = err.error.message;
    }
  } catch {}

  const isAuth = res.status === 401 || 
    errMsg.includes('invalid authentication credentials') || 
    errMsg.includes('Invalid Credentials') || 
    errMsg.includes('OAuth 2') ||
    errMsg.includes('not granted the app') ||
    errMsg.includes('write access');

  if (isAuth) {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem('lyria_googleAccessToken');
      }
    } catch {}
    if (errMsg.includes('not granted the app') || errMsg.includes('write access')) {
      throw new Error(`Google Drive write permission required. Please reconnect your Google account to grant write access: ${errMsg}`);
    }
    throw new Error('Google Drive authorization expired or invalid. Please connect your Google account.');
  }
  throw new Error(errMsg || `${defaultMsg}: ${res.statusText}`);
}

/**
 * Searches for a folder by name inside a parent (or root)
 */
async function findFolder(token: string, name: string, parentId?: string): Promise<string | null> {
  const parentQuery = parentId ? `'${parentId}' in parents and ` : '';
  const query = `${parentQuery}name = '${name.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,capabilities)&spaces=drive`;

  const res = await fetchWithRetry(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    return null;
  }

  const data = await res.json();
  if (data.files && data.files.length > 0) {
    // Prefer a folder that allows adding children / editing
    const writable = data.files.find((f: any) => f.capabilities?.canAddChildren !== false);
    return writable ? writable.id : data.files[0].id;
  }
  return null;
}

/**
 * Creates a folder in Google Drive
 */
async function createFolder(token: string, name: string, parentId?: string): Promise<string> {
  const metadata: any = {
    name,
    mimeType: 'application/vnd.google-apps.folder'
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await fetchWithRetry('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(metadata)
  });

  if (!res.ok) {
    await handleDriveApiError(res, 'Failed to create Google Drive folder');
  }

  const data = await res.json();
  return data.id;
}

/**
 * Ensures the entire Master Studio Hub folder hierarchy exists and returns all IDs
 */
export async function initializeMasterStudioHub(token: string): Promise<DriveFolderStructure> {
  if (!token || typeof token !== 'string' || token.trim() === '' || token === 'undefined' || token === 'null') {
    throw new Error('Google Drive access token required. Please connect your Google account.');
  }
  
  // 1. Root folder
  let rootFolderId = await findFolder(token, ROOT_FOLDER_NAME);
  if (!rootFolderId) {
    rootFolderId = await createFolder(token, ROOT_FOLDER_NAME);
  }

  // 2. Subfolders with fallback if existing root is not writable
  let musicFolderId: string | null = null;
  let artFolderId: string | null = null;
  let sheetMusicFolderId: string | null = null;
  let videosFolderId: string | null = null;

  try {
    [musicFolderId, artFolderId, sheetMusicFolderId, videosFolderId] = await Promise.all([
      findFolder(token, FOLDERS.music, rootFolderId),
      findFolder(token, FOLDERS.art, rootFolderId),
      findFolder(token, FOLDERS.sheet, rootFolderId),
      findFolder(token, FOLDERS.videos, rootFolderId)
    ]);

    if (!musicFolderId) musicFolderId = await createFolder(token, FOLDERS.music, rootFolderId);
    if (!artFolderId) artFolderId = await createFolder(token, FOLDERS.art, rootFolderId);
    if (!sheetMusicFolderId) sheetMusicFolderId = await createFolder(token, FOLDERS.sheet, rootFolderId);
    if (!videosFolderId) videosFolderId = await createFolder(token, FOLDERS.videos, rootFolderId);
  } catch (err: any) {
    const errMsg = err?.message || String(err);
    if (errMsg.includes('write access') || errMsg.includes('403') || errMsg.includes('not granted')) {
      console.warn('[Drive Hub] Existing root folder is not writable by current app credentials. Creating a fresh studio root folder...');
      rootFolderId = await createFolder(token, `${ROOT_FOLDER_NAME} (Studio)`);
      musicFolderId = await createFolder(token, FOLDERS.music, rootFolderId);
      artFolderId = await createFolder(token, FOLDERS.art, rootFolderId);
      sheetMusicFolderId = await createFolder(token, FOLDERS.sheet, rootFolderId);
      videosFolderId = await createFolder(token, FOLDERS.videos, rootFolderId);
    } else {
      throw err;
    }
  }

  // Check for manifest
  let manifestFileId: string | undefined;
  try {
    const found = await findFileInFolder(token, MANIFEST_FILENAME, rootFolderId);
    manifestFileId = found || undefined;
  } catch {}

  return {
    rootFolderId,
    musicFolderId: musicFolderId!,
    artFolderId: artFolderId!,
    sheetMusicFolderId: sheetMusicFolderId!,
    videosFolderId: videosFolderId!,
    manifestFileId
  };
}

/**
 * Searches for a file by name inside a parent folder
 */
export async function findFileInFolder(token: string, name: string, parentId: string): Promise<string | null> {
  const query = `'${parentId}' in parents and name = '${name.replace(/'/g, "\\'")}' and trashed = false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,size,mimeType,capabilities)&spaces=drive`;

  const res = await fetchWithRetry(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) return null;
  const data = await res.json();
  if (data.files && data.files.length > 0) {
    const writable = data.files.find((f: any) => f.capabilities?.canEdit !== false);
    return writable ? writable.id : data.files[0].id;
  }
  return null;
}

/**
 * Lists all files inside a specific folder
 */
export async function listFilesInFolder(token: string, folderId: string): Promise<any[]> {
  const query = `'${folderId}' in parents and trashed = false`;
  let allFiles: any[] = [];
  let pageToken = '';

  do {
    const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=nextPageToken,files(id,name,size,mimeType,webContentLink,webViewLink,createdTime,modifiedTime)&pageSize=1000${pageParam}`;

    const res = await fetchWithRetry(url, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      if (allFiles.length > 0) break;
      return [];
    }

    const data = await res.json();
    if (data.files && data.files.length > 0) {
      allFiles = [...allFiles, ...data.files];
    }
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return allFiles;
}

/**
 * Uploads a text or JSON file (like manifest) to Google Drive (creates or updates with safe POST fallback)
 */
export async function uploadJsonManifestToDrive(token: string, folderId: string, jsonData: any): Promise<string> {
  const existingId = await findFileInFolder(token, MANIFEST_FILENAME, folderId);
  const boundary = '-------314159265358979323846';
  const delimiter = "\r\n--" + boundary + "\r\n";
  const closeDelim = "\r\n--" + boundary + "--";

  if (existingId) {
    try {
      const patchMetadata = {
        name: MANIFEST_FILENAME,
        mimeType: 'application/json'
      };

      const patchMultipart =
        delimiter +
        'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
        JSON.stringify(patchMetadata) +
        delimiter +
        'Content-Type: application/json\r\n\r\n' +
        JSON.stringify(jsonData, null, 2) +
        closeDelim;

      const patchUrl = `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`;
      const res = await fetchWithRetry(patchUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body: patchMultipart
      });

      if (res.ok) {
        const data = await res.json();
        return data.id;
      }
      console.warn(`[Drive Hub] PATCH manifest (${existingId}) failed (${res.status}). Attempting POST creation...`);
    } catch (patchErr) {
      console.warn('[Drive Hub] PATCH manifest exception, falling back to POST:', patchErr);
    }
  }

  // POST create new manifest in folder
  const postMetadata = {
    name: MANIFEST_FILENAME,
    mimeType: 'application/json',
    parents: [folderId]
  };

  const postMultipart =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(postMetadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    JSON.stringify(jsonData, null, 2) +
    closeDelim;

  const postUrl = `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;
  const postRes = await fetchWithRetry(postUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body: postMultipart
  });

  if (!postRes.ok) {
    await handleDriveApiError(postRes, 'Failed to save studio library manifest to Drive');
  }

  const postData = await postRes.json();
  return postData.id;
}

/**
 * Reads JSON manifest from Google Drive
 */
export async function readJsonManifestFromDrive(token: string, fileId: string): Promise<any | null> {
  try {
    const res = await fetchWithRetry(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn('[Drive Hub] Error reading manifest:', err);
    return null;
  }
}

/**
 * Uploads a binary/base64 file (audio WAV/MP3, image PNG/JPG, Sheet Music XML/PDF, Video MP4) to Google Drive
 */
export async function uploadBase64MediaToDrive(
  token: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  base64Data: string
): Promise<DriveUploadResult> {
  // Strip data prefix if present
  let cleanBase64 = base64Data;
  if (base64Data.startsWith('data:')) {
    const comma = base64Data.indexOf(',');
    if (comma !== -1) cleanBase64 = base64Data.substring(comma + 1);
  }
  cleanBase64 = cleanBase64.replace(/\s+/g, '');

  // Convert base64 to byte Uint8Array
  const byteCharacters = atob(cleanBase64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: mimeType });

  return await uploadBlobMediaToDrive(token, folderId, fileName, mimeType, blob);
}

/**
 * Uploads a Blob directly (Audio WAV, Image PNG, Video MP4, Document) to Google Drive
 */
export async function uploadBlobMediaToDrive(
  token: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  blob: Blob
): Promise<DriveUploadResult> {
  const existingId = await findFileInFolder(token, fileName, folderId);

  // If file exists, try PATCH first. If PATCH fails (e.g. 403 write permission not granted), fallback to POST.
  if (existingId) {
    try {
      const patchMetadata = {
        name: fileName,
        mimeType: mimeType
      };
      const patchForm = new FormData();
      patchForm.append('metadata', new Blob([JSON.stringify(patchMetadata)], { type: 'application/json' }));
      patchForm.append('file', blob);

      const patchUrl = `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id,name,webViewLink,webContentLink,size`;
      const res = await fetchWithRetry(patchUrl, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: patchForm
      });

      if (res.ok) {
        const result = await res.json();
        return {
          fileId: result.id,
          name: result.name,
          webViewLink: result.webViewLink,
          webContentLink: result.webContentLink,
          size: result.size ? parseInt(result.size, 10) : blob.size
        };
      } else {
        const errText = await res.text().catch(() => '');
        console.warn(`[Drive Hub] PATCH ${fileName} (${existingId}) failed (${res.status}): ${errText}. Attempting POST create...`);
      }
    } catch (patchErr) {
      console.warn(`[Drive Hub] PATCH ${fileName} exception:`, patchErr, 'Attempting POST create...');
    }
  }

  // POST create new file
  const postMetadata = {
    name: fileName,
    mimeType: mimeType,
    parents: [folderId]
  };
  const postForm = new FormData();
  postForm.append('metadata', new Blob([JSON.stringify(postMetadata)], { type: 'application/json' }));
  postForm.append('file', blob);

  const postUrl = `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink,size`;
  const postRes = await fetchWithRetry(postUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: postForm
  });

  if (!postRes.ok) {
    await handleDriveApiError(postRes, `Failed to upload ${fileName} to Drive`);
  }

  const postResult = await postRes.json();
  return {
    fileId: postResult.id,
    name: postResult.name,
    webViewLink: postResult.webViewLink,
    webContentLink: postResult.webContentLink,
    size: postResult.size ? parseInt(postResult.size, 10) : blob.size
  };
}

/**
 * Downloads a binary media file from Google Drive as a Blob or Data URL
 */
export async function downloadMediaAsBlob(token: string, fileId: string): Promise<Blob> {
  const res = await fetchWithRetry(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await handleDriveApiError(res, `Failed to download media file ${fileId} from Drive`);
  }

  return await res.blob();
}


/**
 * Calculates current browser storage usage across localStorage and IndexedDB
 */
export async function estimateLocalStorageBloat(): Promise<{
  localStorageBytes: number;
  indexedDbBytes: number;
  totalBloatBytes: number;
  formattedBloat: string;
}> {
  let localStorageBytes = 0;
  try {
    for (let key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        localStorageBytes += (localStorage[key]?.length || 0) * 2;
      }
    }
  } catch {}

  let indexedDbBytes = 0;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      indexedDbBytes = estimate.usage || 0;
    }
  } catch {}

  const totalBloatBytes = Math.max(localStorageBytes + indexedDbBytes, 0);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return {
    localStorageBytes,
    indexedDbBytes,
    totalBloatBytes,
    formattedBloat: formatBytes(totalBloatBytes)
  };
}

/**
 * Purges bloated raw base64 payloads from client memory/cache only after confirming remote/disk permanence
 */
export function purgeLocalAudioBase64Bloat(projects: any[]): { cleanedProjects: any[]; purgedCount: number } {
  let purgedCount = 0;
  const cleanedProjects = projects.map(p => ({
    ...p,
    results: (p.results || []).map((r: any) => {
      // ONLY purge base64 if song is confirmed in Google Drive or has verified permanent storage
      // Never purge base64 if it is the only existing master audio representation
      const isBackedUpInDrive = Boolean(r.driveAudioFileId && r.driveAudioFileId.length > 5);
      const isExternalPermanent = Boolean(r.audioUrl && r.audioUrl.startsWith('http') && !r.audioUrl.includes('/api/vault/audio/'));
      
      if (r.audioBase64 && r.audioBase64 !== '[omitted]' && (isBackedUpInDrive || isExternalPermanent || r.hasVerifiedDiskAudio)) {
        purgedCount++;
        return {
          ...r,
          audioBase64: '[omitted]'
        };
      }
      return r;
    })
  }));

  return { cleanedProjects, purgedCount };
}

/**
 * Normalizes title / filename for high-accuracy audio matching
 */
function normalizeMusicTitle(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/\.(wav|mp3|flac|ogg|m4a|aac|webm)$/i, '')
    .replace(/_\[[a-zA-Z0-9_-]+\]/g, '')
    .replace(/\[[a-zA-Z0-9_-]+\]/g, '')
    .replace(/\([^\)]*(remix|mix|master|cut|edit|ver|audio)[^\)]*\)/gi, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Scans Google Drive for all user audio files and automatically matches, downloads,
 * and relinks them to existing studio tracks in projects.
 */
export async function scanAndRelinkDriveAudio(
  token: string,
  projects: any[],
  onProgress?: (msg: string, percent: number) => void
): Promise<{
  updatedProjects: any[];
  relinkedCount: number;
  totalDriveAudioFilesFound: number;
}> {
  if (!token) {
    throw new Error('Google Drive access token required to scan and relink audio files.');
  }

  onProgress?.('Connecting to Google Drive and scanning for audio tracks...', 5);

  // 1. Fetch files from Master Studio Hub music folder and general Drive
  let driveFiles: any[] = [];
  try {
    const hubStructure = await initializeMasterStudioHub(token).catch(() => null);
    if (hubStructure?.musicFolderId) {
      onProgress?.('Scanning Master Studio Hub Music Folder...', 15);
      const hubMusic = await listFilesInFolder(token, hubStructure.musicFolderId);
      driveFiles = [...hubMusic];
    }
  } catch (hubErr) {
    console.warn('[Drive Hub Relink] Hub music scan notice:', hubErr);
  }

  // 2. Query general Drive for all audio files
  onProgress?.('Searching your Google Drive library for all audio recordings...', 25);
  try {
    const q = encodeURIComponent("mimeType contains 'audio/' or mimeType = 'application/octet-stream'");
    let pageToken = '';
    let pageCount = 0;
    do {
      pageCount++;
      const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,size,webViewLink,createdTime)&orderBy=createdTime desc${pageParam}`;
      const res = await fetchWithRetry(url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        if (data.files && data.files.length > 0) {
          const existingIds = new Set(driveFiles.map(f => f.id));
          data.files.forEach((f: any) => {
            if (!existingIds.has(f.id)) {
              driveFiles.push(f);
            }
          });
        }
        pageToken = data.nextPageToken || '';
      } else {
        break;
      }
    } while (pageToken && pageCount < 5);
  } catch (genScanErr) {
    console.warn('[Drive Hub Relink] General audio query notice:', genScanErr);
  }

  onProgress?.(`Found ${driveFiles.length} audio files in Google Drive. Matching tracks...`, 40);

  // 3. Build index of Drive files by normalized name and ID
  const driveById = new Map<string, any>();
  const driveByNormTitle = new Map<string, any>();

  driveFiles.forEach(f => {
    driveById.set(f.id, f);
    const norm = normalizeMusicTitle(f.name);
    if (norm && !driveByNormTitle.has(norm)) {
      driveByNormTitle.set(norm, f);
    }
  });

  // 4. Match against all project tracks
  let relinkedCount = 0;
  const itemsToIngestOnServer: { songId: string; driveFileId: string; title: string }[] = [];
  const allTracks = projects.flatMap(p => p.results || []);
  const totalTracks = allTracks.length;

  for (let i = 0; i < totalTracks; i++) {
    const track = allTracks[i];
    if (!track || !track.id) continue;

    // Check if track needs relinking (no local base64 and not confirmed on server)
    let matchingDriveFile: any = null;

    // A. Match by exact driveAudioFileId or driveFileId
    if (track.driveAudioFileId && driveById.has(track.driveAudioFileId)) {
      matchingDriveFile = driveById.get(track.driveAudioFileId);
    } else if (track.driveFileId && driveById.has(track.driveFileId)) {
      matchingDriveFile = driveById.get(track.driveFileId);
    }

    // B. Match by normalized track title
    if (!matchingDriveFile && track.title) {
      const trackNorm = normalizeMusicTitle(track.title);
      if (driveByNormTitle.has(trackNorm)) {
        matchingDriveFile = driveByNormTitle.get(trackNorm);
      } else {
        // Fuzzy match: check if filename contains title or vice versa
        for (const [normTitle, dFile] of driveByNormTitle.entries()) {
          if (normTitle && trackNorm && (normTitle.includes(trackNorm) || trackNorm.includes(normTitle))) {
            matchingDriveFile = dFile;
            break;
          }
        }
      }
    }

    // If matched, instantly link track metadata (sub-second)
    if (matchingDriveFile) {
      track.driveAudioFileId = matchingDriveFile.id;
      track.driveFileId = matchingDriveFile.id;
      track.driveAudioLink = matchingDriveFile.webViewLink;
      track.driveWebContentLink = matchingDriveFile.webContentLink;
      track.audioUrl = `/api/vault/audio/${track.id}`;
      track.status = 'completed';
      track.driveSyncedAt = new Date().toISOString();
      relinkedCount++;

      itemsToIngestOnServer.push({
        songId: track.id,
        driveFileId: matchingDriveFile.id,
        title: track.title || matchingDriveFile.name
      });
    }
  }

  onProgress?.(`Matched ${relinkedCount} tracks in <1s! Starting high-speed parallel server cache...`, 85);

  // 5. Trigger fast parallel server-side disk streaming in background
  if (itemsToIngestOnServer.length > 0) {
    fetchWithJitToken('/api/vault/drive/batch-ingest', 'egress-proxy', 'egress.drive_ingest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        token,
        items: itemsToIngestOnServer
      })
    }).then(res => res.json()).then(data => {
      console.log(`[Fast Drive Sync] Server background ingestion:`, data);
      if (typeof window !== 'undefined' && data?.ingestedCount > 0) {
        window.dispatchEvent(new CustomEvent('rlm_vault_audio_updated', {
          detail: { ingestedCount: data.ingestedCount }
        }));
      }
    }).catch(err => {
      console.warn('[Fast Drive Sync] Background server ingest notice:', err);
    });
  }

  onProgress?.(`⚡ Instant Relink Complete! ${relinkedCount} tracks linked and ready for high-fidelity playback.`, 100);

  return {
    updatedProjects: [...projects],
    relinkedCount,
    totalDriveAudioFilesFound: driveFiles.length
  };
}

/**
 * Uploads or updates a single complete song track (audio, cover art, and metadata) directly to Google Drive
 */
export async function uploadSingleTrackCompleteToDrive(
  token: string,
  song: any,
  options?: {
    projectName?: string;
  }
): Promise<{
  updatedSong: any;
  uploadedAudioFileId?: string;
  uploadedCoverFileId?: string;
  uploadedMetadataFileId?: string;
  webViewLink?: string;
}> {
  if (!token) {
    throw new Error('Google Drive access token is required');
  }

  // 1. Ensure master folder structure exists
  const structure = await initializeMasterStudioHub(token);
  const sanitizedTitle = (song.title || 'Untitled Track').replace(/[/\\?%*:|"<>]/g, '-').trim();
  const safeId = song.id || Math.random().toString(36).substring(7);

  let uploadedAudioFileId = song.driveAudioFileId;
  let webViewLink = song.driveWebViewLink;
  let webContentLink = song.driveWebContentLink;

  // 2. Upload Audio: resolve full WAV blob if available or from URL/IDB/Server Vault
  try {
    let audioBlob: Blob | null = null;
    if (song.audioBase64 && song.audioBase64 !== '[omitted]' && song.audioBase64.length > 50) {
      audioBlob = await ensureDAWCompliantWavBlob(song.audioBase64, 44100);
    } else if (song.audioUrl && song.audioUrl !== '[omitted]' && song.audioUrl.length > 5) {
      audioBlob = await ensureDAWCompliantWavBlob(song.audioUrl, 44100);
    } else if (song.id && !song.id.startsWith('demo-')) {
      try {
        const res = await fetchWithRetry(`/api/vault/audio/${song.id}`);
        if (res.ok) {
          const directBlob = await res.blob();
          if (directBlob && directBlob.size > 1000) {
            audioBlob = await ensureDAWCompliantWavBlob(directBlob, 44100);
          }
        }
      } catch {}
    }

    if (!audioBlob) {
      console.warn(`[Drive Hub] No master audio found for track "${song.title}" (${song.id}). Skipping audio upload.`);
    }

    if (audioBlob) {
      const audioFileName = `${sanitizedTitle} [${safeId.slice(0, 6)}].wav`;
      const audioUpload = await uploadBlobMediaToDrive(
        token,
        structure.musicFolderId,
        audioFileName,
        'audio/wav',
        audioBlob
      );
      uploadedAudioFileId = audioUpload.fileId;
      webViewLink = audioUpload.webViewLink || webViewLink;
      webContentLink = audioUpload.webContentLink || webContentLink;
    }
  } catch (audioErr) {
    console.warn(`[Drive Hub] Audio upload warning for "${song.title}":`, audioErr);
  }

  // 3. Upload Cover Art if present
  let uploadedCoverFileId = song.driveCoverFileId;
  if (song.coverImageUrl && song.coverImageUrl.startsWith('data:image')) {
    const artFileName = `${sanitizedTitle} [${safeId.slice(0, 6)}]_cover.png`;
    try {
      const artUpload = await uploadBase64MediaToDrive(
        token,
        structure.artFolderId,
        artFileName,
        'image/png',
        song.coverImageUrl
      );
      uploadedCoverFileId = artUpload.fileId;
    } catch (artErr) {
      console.warn('[Drive Hub] Cover art upload warning:', artErr);
    }
  }

  // 4. Upload Rich Metadata Manifest
  const metadataPayload = {
    id: song.id,
    title: song.title,
    artist: song.artist || 'RLM AI Studio',
    album: song.album || options?.projectName || 'Master Album',
    composer: song.composer || 'RLM AI & Studio Artist',
    releaseYear: song.releaseYear || new Date().getFullYear().toString(),
    trackNumber: song.trackNumber || 1,
    genre: song.genre || 'AI Modern / Fusion',
    bpm: song.bpm || null,
    musicalKey: song.musicalKey || null,
    explicit: song.explicit || false,
    isrc: song.isrc || null,
    lyrics: song.lyrics || '',
    notes: song.notes || '',
    duration: song.duration || 'Pro',
    originalPrompt: song.originalPrompt || '',
    fullPrompt: song.fullPrompt || '',
    createdAt: song.timestamp || new Date().toISOString(),
    driveAudioFileId: uploadedAudioFileId,
    driveCoverFileId: uploadedCoverFileId,
    driveSyncedAt: new Date().toISOString()
  };

  const metaFileName = `${sanitizedTitle} [${safeId.slice(0, 6)}]_metadata.json`;
  let uploadedMetadataFileId: string | undefined;
  try {
    const metaUpload = await uploadBase64MediaToDrive(
      token,
      structure.musicFolderId,
      metaFileName,
      'application/json',
      btoa(unescape(encodeURIComponent(JSON.stringify(metadataPayload, null, 2))))
    );
    uploadedMetadataFileId = metaUpload.fileId;
  } catch (mErr) {
    console.warn('[Drive Hub] Metadata json upload warning:', mErr);
  }

  // 5. Construct updated song object
  const updatedSong = {
    ...song,
    driveAudioFileId: uploadedAudioFileId || song.driveAudioFileId,
    driveCoverFileId: uploadedCoverFileId || song.driveCoverFileId,
    driveLyricsFileId: uploadedMetadataFileId || song.driveLyricsFileId,
    driveFolderId: structure.musicFolderId,
    driveWebViewLink: webViewLink || song.driveWebViewLink,
    driveWebContentLink: webContentLink || song.driveWebContentLink,
    driveSyncedAt: new Date().toISOString(),
    // Keep playback fast via server proxy or direct url
    songUrl: song.songUrl || (song.id ? `/api/vault/media/audio/${song.id}` : undefined)
  };

  return {
    updatedSong,
    uploadedAudioFileId,
    uploadedCoverFileId,
    uploadedMetadataFileId,
    webViewLink
  };
}

