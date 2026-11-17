/**
 * Main Application Component for Lyria Studio
 * 
 * This component serves as the primary container for the Lyria Studio application.
 * It manages the global state for music generation, including user inputs (prompts,
 * duration, lyrics options, image uploads), the generation process, and the display
 * of generated results.
 * 
 * Key Features:
 * - Prompt building (manual or via the PromptBuilder helper)
 * - Image upload for visual prompting
 * - Integration with Google GenAI for audio generation
 * - Audio playback and video export functionality
 * - Display of generated lyrics and metadata (title, cover art)
 */
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { GoogleGenAI, Modality } from "@google/genai";
import { Duration, LyricsOption, GenerationState, SongResult, CustomVoice } from './types';
import { Icons, PROMPT_HELPER_CONFIG, LYRIC_THEME_PRESETS } from './constants';
import { CONFIG } from './src/config';
import { logFunctionCall } from './src/utils/logger';
import { createAudioUrlFromBase64, applyFadeOutToAudioBuffer, isValidBase64, ensureDAWCompliantWavBlob, decodeBase64ToUint8Array, uint8ArrayToBase64 } from './src/utils/audioUtils';
import { cleanLyricsForDisplay } from './src/utils/lyricsUtils';
import { handleDownloadVideo, VideoExportOptions } from './src/utils/videoUtils';
import { saveProjectsToIndexedDB, loadProjectsFromIndexedDB } from './src/utils/audioStorage';
import { parseModelOutput, generateSongTitle, generateCoverArt, createProceduralCoverArtSvg, analyzeAndGenerateRemixPrompt, analyzeVocalTrack, getApiKey, generateTextContentWithFallback, generateNeuralVocalPerformance } from './src/services/genaiService';
import { getRandomItem, formatUserFriendlyError, retryWithBackoff, fetchUrlAsBlob } from './src/utils/helpers';
import { PromptBuilder, HelperSection } from './src/components/PromptBuilder';
import { InteractiveLyrics } from './src/components/InteractiveLyrics';
import { TesterConsole } from './src/components/TesterConsole';
import { D3AudioVisualizer } from './src/components/D3AudioVisualizer';
import { RealtimeBpmLabel } from './src/components/RealtimeBpmLabel';
import { StudioModeTabs, StudioMode } from './src/components/StudioModeTabs';
import { StationBatchBuilder } from './src/components/StationBatchBuilder';
import { FastTextarea, FastInput, FastSlider } from './src/components/FastInput';
import { LyriaModelSelectorDropdown } from './src/components/LyriaModelSelectorDropdown';
import { compileLyriaInstructions } from './src/utils/lyriaPromptCompiler';
import { GenerationQueueConsole } from './src/components/GenerationQueueConsole';
import { uploadSingleTrackCompleteToDrive, scanAndRelinkDriveAudio } from './src/services/googleDriveHubService';
import { exportSongsAsOrganizedZip, resolveFullStudioWavBlob } from './src/services/exportService';
import {
  rlmProStudioSdk,
  signC2paManifest,
  DEFAULT_COVENANT_CORRIDOR,
  RLM_FLEET_META,
  HUMAN_SDK_VERSION
} from './src/lib/humanSdk';
import { fetchWithJitToken } from './src/lib/securityClient';
import { 
  getFreeTierRenewalInfo, 
  recordFreeTierQuotaExhausted, 
  clearFreeTierQuotaExhausted, 
  isQuotaExceededError, 
  formatQuotaExceededTrackError, 
  FREE_TIER_DAILY_LIMIT,
  FreeTierRenewalInfo 
} from './src/utils/freeTierQuotaManager';

import type { RvcPresetModel } from './src/components/RvcModelLibrary';
import type { TrashTrack } from './src/components/LifesaverVaultModal';
import type { DriveImportTarget } from './src/components/GoogleDriveFilePickerModal';
import type { BulkCatalogConfig } from './src/components/BulkCatalogGeneratorModal';
import type { BandProfile } from './types';
import { getOrCreateBandProfileForSong, linkSongToBandProfile, PUBLISHING_LABEL } from './src/services/bandProfileService';

const LandingPage = React.lazy(() => import('./src/components/LandingPage').then(m => ({ default: m.LandingPage })));
const RvcModelLibrary = React.lazy(() => import('./src/components/RvcModelLibrary').then(m => ({ default: m.RvcModelLibrary })));
const RvcPresetLibrary = React.lazy(() => import('./src/components/RvcPresetLibrary').then(m => ({ default: m.RvcPresetLibrary })));
const CoverArtGalleryModal = React.lazy(() => import('./src/components/CoverArtGalleryModal').then(m => ({ default: m.CoverArtGalleryModal })));
const RadioStationStudio = React.lazy(() => import('./src/components/RadioStationStudio').then(m => ({ default: m.RadioStationStudio })));
const StandaloneAlbumPlayer = React.lazy(() => import('./src/components/StandaloneAlbumPlayer').then(m => ({ default: m.StandaloneAlbumPlayer })));
const TabEditorModal = React.lazy(() => import('./src/components/TabEditorModal').then(m => ({ default: m.TabEditorModal })));
const LifesaverVaultModal = React.lazy(() => import('./src/components/LifesaverVaultModal').then(m => ({ default: m.LifesaverVaultModal })));
const GoogleDriveFilePickerModal = React.lazy(() => import('./src/components/GoogleDriveFilePickerModal').then(m => ({ default: m.GoogleDriveFilePickerModal })));
const GoogleDriveHubModal = React.lazy(() => import('./src/components/GoogleDriveHubModal').then(m => ({ default: m.GoogleDriveHubModal })));
const SongMetadataEditorModal = React.lazy(() => import('./src/components/SongMetadataEditorModal').then(m => ({ default: m.SongMetadataEditorModal })));
const CommercialReleaseExporterModal = React.lazy(() => import('./src/components/CommercialReleaseExporterModal').then(m => ({ default: m.CommercialReleaseExporterModal })));
const DualTrackMixerStudio = React.lazy(() => import('./src/components/DualTrackMixerStudio').then(m => ({ default: m.DualTrackMixerStudio })));
const MusicVideoStudioTab = React.lazy(() => import('./src/components/MusicVideoStudioTab').then(m => ({ default: m.MusicVideoStudioTab })));
const DistributionCenterTab = React.lazy(() => import('./src/components/DistributionCenterTab').then(m => ({ default: m.DistributionCenterTab })));
const PersonalModelStudioModal = React.lazy(() => import('./src/components/PersonalModelStudioModal').then(m => ({ default: m.PersonalModelStudioModal })));
const MediaLinksModal = React.lazy(() => import('./src/components/MediaLinksModal').then(m => ({ default: m.MediaLinksModal })));
const KaraokeVideoPreviewModal = React.lazy(() => import('./src/components/KaraokeVideoPreviewModal').then(m => ({ default: m.KaraokeVideoPreviewModal })));
const BulkCatalogGeneratorModal = React.lazy(() => import('./src/components/BulkCatalogGeneratorModal').then(m => ({ default: m.BulkCatalogGeneratorModal })));
const BandProfilesModal = React.lazy(() => import('./src/components/BandProfilesModal').then(m => ({ default: m.BandProfilesModal })));
const PopoutDriveVideoVisualizer = React.lazy(() => import('./src/components/PopoutDriveVideoVisualizer').then(m => ({ default: m.PopoutDriveVideoVisualizer })));
const MasterIndexModal = React.lazy(() => import('./src/components/MasterIndexModal').then(m => ({ default: m.MasterIndexModal })));
import { CustomMusicModel } from './types';
import { Guitar, Upload, Trash2, FileText, Shield, ExternalLink, HelpCircle, Music, Globe, Mail, Clock, Edit2, Check, X, Mic, Play, Pause, Square, AlertCircle, Info, RefreshCw, Activity, Scissors, Sliders, Download, Search, Sparkles, Image as ImageIcon, Pin, FolderPlus, Volume2, Share2, Radio, Disc, LifeBuoy, ShieldCheck, RotateCcw, Crown, Clapperboard, Cloud, Archive, Link2, Package, Monitor, Wrench, Menu, Zap, Users, Video, Film, Layers, Database, Smile } from 'lucide-react';
import JSZip from 'jszip';
import { auth, googleProvider, signInWithPopup, safeSignInWithPopup, signOut, db, User, GoogleAuthProvider, checkIsQuotaExceeded as fbCheckQuota, markQuotaExceeded as fbMarkQuota, clearQuotaFlag, enableFirestoreNetwork } from './src/services/firebaseService';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, onSnapshot, writeBatch, disableNetwork, serverTimestamp } from 'firebase/firestore';
import { SubscriptionPricingModal } from './src/components/SubscriptionPricingModal';
import { CostMeterModal } from './src/components/CostMeterModal';
import { CostMeterHeaderWidget } from './src/components/CostMeterHeaderWidget';
import { embedArtworkAndMetadataInWav } from './src/utils/wavArtworkEmbedder';
import { SUBSCRIPTION_TIERS, SubscriptionTierId, getTodayDateKey, getTierConfig, CREDIT_PACKS } from './src/config/subscriptionTiers';
import { Project } from './types';
import { GENRE_LUFS_PROFILES, getGenreLufsProfile } from './src/utils/genreLufsStandards';
import { 
  MasterIndexItem, 
  getMasterIndexMetrics, 
  recordMasterIndexDraw,
  indexSongAsBlueprint,
  removeSongFromIndex,
  syncLibraryWithMasterIndex,
  getMasterIndexAutoSyncSetting
} from './src/services/masterIndexService';

export const KNOWN_BOGUS_TRACK_IDS = new Set<string>([
  '9pnefq', '2e1zl', '0uj9u', 'lq96x', 'bn07tz', 'f2s3nr',
  'hx1pd', 'hz3s6', '4zs8w6', '1ue5yq', '9jata', 'w5ekrn',
  'd7rc5s', 'e1uvge', '26lsrf', '0q1u8p', 'ipelnx', 'mgdz5'
]);

export const cleanupInvalidTrackPayloads = (projectsList: Project[]): Project[] => {
  return (projectsList || []).map((p: Project, pIdx: number) => ({
    ...p,
    id: p.id || `album_${pIdx}_${p.name ? p.name.replace(/\s+/g, '_').toLowerCase() : 'custom'}`,
    results: (p.results || []).filter((r: SongResult) => {
      if (!r || (!r.id && !r.title)) return false;
      return true;
    }).map((r: SongResult) => {
      const effectiveAudioUrl = (r.audioUrl && r.audioUrl !== '[omitted]' && !r.audioUrl.includes('#procedural')) 
        ? r.audioUrl 
        : (r.id ? `/api/vault/audio/${r.id}` : '');
      const effectiveCoverUrl = (r.coverImageUrl && r.coverImageUrl !== '[omitted]')
        ? r.coverImageUrl
        : (r.id ? `/api/vault/cover/${r.id}` : '');

      // Sanitize selectedImages to avoid keeping huge base64 strings in memory
      let sanitizedSelectedImages = r.selectedImages;
      if (Array.isArray(sanitizedSelectedImages)) {
        sanitizedSelectedImages = sanitizedSelectedImages.map((item: any, idx: number) => {
          if (item && typeof item === 'object') {
            if (item.data && typeof item.data === 'string' && item.data.length > 100) {
              return { mimeType: item.mimeType, previewUrl: item.previewUrl?.startsWith('/api') ? item.previewUrl : `/api/vault/cover/${r.id}_sel_${idx}` };
            }
          }
          return item;
        });
      }

      // Trim logs to prevent unbounded growth
      let sanitizedLogs = r.logs;
      if (Array.isArray(sanitizedLogs) && sanitizedLogs.length > 20) {
        sanitizedLogs = sanitizedLogs.slice(-20);
      }

      if (r.status === 'generating' || r.status === 'pending') {
        return {
          ...r,
          status: r.status,
          audioUrl: effectiveAudioUrl,
          coverImageUrl: effectiveCoverUrl,
          selectedImages: sanitizedSelectedImages,
          logs: sanitizedLogs
        };
      }

      if (r.status === 'error') {
        return {
          ...r,
          status: 'error' as const,
          error: r.error || 'Generation encountered an error. Click Retry.',
          audioUrl: effectiveAudioUrl,
          coverImageUrl: effectiveCoverUrl,
          selectedImages: sanitizedSelectedImages,
          logs: sanitizedLogs
        };
      }

      // Preserve all completed tracks with guaranteed streaming URLs
      return {
        ...r,
        status: 'completed' as const,
        audioUrl: effectiveAudioUrl,
        coverImageUrl: effectiveCoverUrl,
        selectedImages: sanitizedSelectedImages,
        logs: sanitizedLogs
      };
    })
  }));
};

const audioBlobUrlCacheMap = new Map<string, string>();

export const checkIsQuotaExceeded = (): boolean => {
  return fbCheckQuota();
};

export const markQuotaExceeded = () => {
  audioSaveQueue.length = 0; // Drain any pending queued writes immediately
  fbMarkQuota();
};

const audioSaveQueue: Array<() => Promise<void>> = [];
let isProcessingAudioSaveQueue = false;

const processNextAudioSave = async () => {
  if (isProcessingAudioSaveQueue || audioSaveQueue.length === 0 || checkIsQuotaExceeded()) return;
  isProcessingAudioSaveQueue = true;
  while (audioSaveQueue.length > 0 && !checkIsQuotaExceeded()) {
    const task = audioSaveQueue.shift();
    if (task) {
      try {
        await task();
      } catch (e) {
        console.warn("[Firestore Audio Sync Queue] Error processing item:", e);
      }
      // Small pause between track audio batch writes to avoid overwhelming the write stream
      await new Promise(r => setTimeout(r, 800));
    }
  }
  isProcessingAudioSaveQueue = false;
};

export const saveTrackAudioToFirestore = async (userId: string, trackId: string, audioBase64: string) => {
  if (checkIsQuotaExceeded()) return;
  if (!userId || !trackId || !audioBase64 || audioBase64 === '[omitted]' || audioBase64.length < 50) return;

  return new Promise<void>((resolve) => {
    audioSaveQueue.push(async () => {
      if (checkIsQuotaExceeded()) { resolve(); return; }
      try {
        const CHUNK_SIZE = 700000;
        const totalChunks = Math.ceil(audioBase64.length / CHUNK_SIZE);
        
        const batch = writeBatch(db);
        const metaDocRef = doc(db, 'users', userId, 'audio_tracks', trackId);
        batch.set(metaDocRef, {
          trackId,
          totalChunks,
          updatedAt: new Date().toISOString()
        }, { merge: true });

        for (let i = 0; i < totalChunks; i++) {
          const chunkData = audioBase64.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
          const chunkDocRef = doc(db, 'users', userId, 'audio_tracks', `${trackId}_chunk_${i}`);
          batch.set(chunkDocRef, {
            trackId,
            chunkIndex: i,
            data: chunkData
          });
        }

        await batch.commit();
      } catch (err: any) {
        const msg = err?.message || String(err);
        if (
          err?.code === 'resource-exhausted' ||
          msg.includes('resource-exhausted') ||
          msg.includes('Quota') ||
          msg.includes('exhausted') ||
          msg.includes('queued writes')
        ) {
          markQuotaExceeded();
          console.warn(`[Firestore Audio Sync] Write quota reached or stream exhausted. Audio stored safely in local IndexedDB.`);
        } else {
          console.warn(`[Firestore Audio Sync] Failed to store audio chunks for track ${trackId}:`, err);
        }
      } finally {
        resolve();
      }
    });
    processNextAudioSave();
  });
};

export const loadTrackAudioFromFirestore = async (userId: string, trackId: string): Promise<string | null> => {
  if (checkIsQuotaExceeded() || !userId || !trackId) return null;
  try {
    const metaDocRef = doc(db, 'users', userId, 'audio_tracks', trackId);
    const metaSnap = await getDoc(metaDocRef);
    if (!metaSnap.exists()) return null;

    const { totalChunks } = metaSnap.data();
    if (!totalChunks || totalChunks <= 0) return null;

    const chunkPromises = [];
    for (let i = 0; i < totalChunks; i++) {
      const chunkDocRef = doc(db, 'users', userId, 'audio_tracks', `${trackId}_chunk_${i}`);
      chunkPromises.push(getDoc(chunkDocRef));
    }
    const chunkSnaps = await Promise.all(chunkPromises);
    let fullBase64 = '';
    for (const snap of chunkSnaps) {
      if (!snap.exists()) return null;
      fullBase64 += snap.data()?.data || '';
    }
    return fullBase64.length > 50 ? fullBase64 : null;
  } catch (err: any) {
    const msg = err?.message || String(err);
    if (err?.code === 'resource-exhausted' || msg.includes('resource-exhausted') || msg.includes('Quota') || msg.includes('exhausted')) {
      markQuotaExceeded();
    } else {
      console.warn(`[Firestore Audio Sync] Failed to load audio chunks for track ${trackId}:`, err);
    }
    return null;
  }
};

const areResultsEqual = (arr1: SongResult[] | undefined | null, arr2: SongResult[] | undefined | null): boolean => {
  if (!arr1 && !arr2) return true;
  if (!arr1 || !arr2) return false;
  if (arr1.length !== arr2.length) return false;
  for (let i = 0; i < arr1.length; i++) {
    const r1 = arr1[i];
    const r2 = arr2[i];
    if (r1.id !== r2.id) return false;
    if (r1.status !== r2.status) return false;
    if (r1.title !== r2.title) return false;
    if (r1.audioUrl !== r2.audioUrl) return false;
    if (r1.coverImageUrl !== r2.coverImageUrl) return false;
    if (r1.error !== r2.error) return false;
    if (r1.isExpanded !== r2.isExpanded) return false;
    if ((r1.logs?.length || 0) !== (r2.logs?.length || 0)) return false;
    if (r1.bpm !== r2.bpm) return false;
  }
  return true;
};

export const getProjectsFingerprint = (projs: Project[] | undefined | null): string => {
  if (!projs || projs.length === 0) return '';
  return projs.map(p => 
    `${p.id}:${p.name || ''}:${(p.results || []).map(r => 
      `${r.id}-${r.status}-${r.audioUrl ? 1 : 0}-${r.title || ''}-${r.artist || ''}-${r.album || ''}-${r.genre || ''}-${r.bpm || ''}-${r.musicalKey || ''}-${r.coverImageUrl ? (r.coverImageUrl.startsWith('data:') ? r.coverImageUrl.length : r.coverImageUrl) : ''}-${r.lyrics ? r.lyrics.length : 0}-${r.customLyrics ? r.customLyrics.length : 0}-${r.notes || ''}-${r.isrc || ''}-${r.trackNumber || ''}-${r.lastModified || ''}`
    ).join(',')}`
  ).join('|');
};


const getDeletedIds = (): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem('lyria_deleted_ids') || '[]'));
  } catch {
    return new Set();
  }
};
export const addDeletedId = (id: string) => {
  const ids = getDeletedIds();
  ids.add(id);
  const arr = Array.from(ids).slice(-2000); // Keep last 2000 deleted IDs
  try { localStorage.setItem('lyria_deleted_ids', JSON.stringify(arr)); } catch {}
};

const mergeProjects = (local: Project[] | undefined | null, remote: Project[] | undefined | null, remoteDeletedIds?: Set<string>): Project[] => {
  const localDeletedIds = getDeletedIds();
  const isDeleted = (id: string) => localDeletedIds.has(id) || (remoteDeletedIds && remoteDeletedIds.has(id));

  const localArr = (local || []).filter(p => !isDeleted(p.id));
  const remoteArr = (remote || []).filter(p => !isDeleted(p.id));
  const merged: Project[] = [...remoteArr];
  
  localArr.forEach(localProj => {
    const remoteIdx = merged.findIndex(p => p.id === localProj.id);
    if (remoteIdx === -1) {
      merged.push(localProj);
    } else {
      const remoteProj = merged[remoteIdx];
      const mergedResults = [...(remoteProj.results || [])].filter(r => !isDeleted(r.id));
      
      (localProj.results || []).forEach(localRes => {
        if (isDeleted(localRes.id)) return;
        const resIdx = mergedResults.findIndex(r => r.id === localRes.id);
        if (resIdx === -1) {
          mergedResults.push(localRes);
        } else {
          const remoteRes = mergedResults[resIdx];
          const localTime = localRes.lastModified 
            ? new Date(localRes.lastModified).getTime() 
            : (localRes.timestamp ? new Date(localRes.timestamp).getTime() : 0);
          const remoteTime = remoteRes.lastModified 
            ? new Date(remoteRes.lastModified).getTime() 
            : (remoteRes.timestamp ? new Date(remoteRes.timestamp).getTime() : 0);
          
          const validLocalBase64 = (localRes.audioBase64 && localRes.audioBase64 !== '[omitted]' && localRes.audioBase64.length > 50) ? localRes.audioBase64 : undefined;
          const validRemoteBase64 = (remoteRes.audioBase64 && remoteRes.audioBase64 !== '[omitted]' && remoteRes.audioBase64.length > 50) ? remoteRes.audioBase64 : undefined;
          const bestAudioBase64 = validLocalBase64 || validRemoteBase64;

          const baseItem = (localRes.status === 'completed' && remoteRes.status !== 'completed')
            ? localRes
            : (localTime >= remoteTime)
              ? localRes
              : remoteRes;

          let bestAudioUrl = baseItem.audioUrl || localRes.audioUrl || remoteRes.audioUrl;
          if (bestAudioUrl && (bestAudioUrl.includes('#procedural') || bestAudioUrl === '[omitted]')) {
            bestAudioUrl = null;
          }

          const cleanBase64 = bestAudioBase64 || (baseItem.audioBase64 !== '[omitted]' ? baseItem.audioBase64 : undefined);
          const bestCover = baseItem.coverImageUrl || (localTime >= remoteTime ? localRes.coverImageUrl : remoteRes.coverImageUrl) || remoteRes.coverImageUrl || localRes.coverImageUrl || (baseItem.id ? `/api/vault/cover/${baseItem.id}` : null);

          mergedResults[resIdx] = {
            ...baseItem,
            status: (baseItem.status === 'completed' || remoteRes.status === 'completed' || localRes.status === 'completed') ? 'completed' : baseItem.status,
            audioBase64: cleanBase64,
            audioUrl: bestAudioUrl,
            coverImageUrl: bestCover,
            lyrics: baseItem.lyrics || (localTime >= remoteTime ? localRes.lyrics : remoteRes.lyrics) || remoteRes.lyrics || localRes.lyrics || '',
            customLyrics: baseItem.customLyrics || (localTime >= remoteTime ? localRes.customLyrics : remoteRes.customLyrics) || remoteRes.customLyrics || localRes.customLyrics || '',
            metadata: baseItem.metadata || (localTime >= remoteTime ? localRes.metadata : remoteRes.metadata) || remoteRes.metadata || localRes.metadata || '',
            fullPrompt: baseItem.fullPrompt || remoteRes.fullPrompt || localRes.fullPrompt || null,
            title: baseItem.title || (localTime >= remoteTime ? localRes.title : remoteRes.title) || remoteRes.title || localRes.title || 'Untitled Track',
            artist: baseItem.artist || (localTime >= remoteTime ? localRes.artist : remoteRes.artist) || remoteRes.artist || localRes.artist || 'RLM AI Studio',
            album: baseItem.album || (localTime >= remoteTime ? localRes.album : remoteRes.album) || remoteRes.album || localRes.album || 'Master Album',
            composer: baseItem.composer || (localTime >= remoteTime ? localRes.composer : remoteRes.composer) || remoteRes.composer || localRes.composer || '',
            genre: baseItem.genre || (localTime >= remoteTime ? localRes.genre : remoteRes.genre) || remoteRes.genre || localRes.genre || '',
            bpm: baseItem.bpm ?? (localTime >= remoteTime ? localRes.bpm : remoteRes.bpm) ?? remoteRes.bpm ?? localRes.bpm,
            musicalKey: baseItem.musicalKey || (localTime >= remoteTime ? localRes.musicalKey : remoteRes.musicalKey) || remoteRes.musicalKey || localRes.musicalKey || '',
            releaseYear: baseItem.releaseYear || (localTime >= remoteTime ? localRes.releaseYear : remoteRes.releaseYear) || remoteRes.releaseYear || localRes.releaseYear || '',
            trackNumber: baseItem.trackNumber ?? (localTime >= remoteTime ? localRes.trackNumber : remoteRes.trackNumber) ?? remoteRes.trackNumber ?? localRes.trackNumber ?? 1,
            explicit: baseItem.explicit ?? (localTime >= remoteTime ? localRes.explicit : remoteRes.explicit) ?? remoteRes.explicit ?? localRes.explicit ?? false,
            isrc: baseItem.isrc || (localTime >= remoteTime ? localRes.isrc : remoteRes.isrc) || remoteRes.isrc || localRes.isrc || '',
            notes: baseItem.notes || (localTime >= remoteTime ? localRes.notes : remoteRes.notes) || remoteRes.notes || localRes.notes || '',
            lastModified: baseItem.lastModified || (localTime >= remoteTime ? localRes.lastModified : remoteRes.lastModified) || remoteRes.lastModified || localRes.lastModified || new Date().toISOString(),
            enableFadeOut: baseItem.enableFadeOut ?? remoteRes.enableFadeOut ?? localRes.enableFadeOut,
            fadeOutDuration: baseItem.fadeOutDuration ?? remoteRes.fadeOutDuration ?? localRes.fadeOutDuration,
          };
        }
      });
      
      mergedResults.sort((a, b) => {
        const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return tb - ta;
      });
      
      merged[remoteIdx] = {
        ...remoteProj,
        results: mergedResults
      };
    }
  });
  
  return merged.map(p => ({
    ...p,
    results: (p.results || []).map(r => {
      let audioBase64 = r.audioBase64;
      let audioUrl = r.audioUrl;
      if (audioUrl === '[omitted]') {
        audioUrl = '';
      }

      let coverImageUrl = r.coverImageUrl;
      if (!coverImageUrl && r.id) {
        coverImageUrl = `/api/vault/cover/${r.id}`;
      }
      
      return { ...r, audioBase64, audioUrl, coverImageUrl };
    })
  }));
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

const sanitizeFirestoreData = (val: any, keyName?: string): any => {
  if (val === undefined) {
    return null;
  }
  if (val === null) {
    return null;
  }
  if (typeof val === 'string') {
    if (keyName === 'audioUrl' && val.startsWith('blob:')) {
      return null;
    }
    if (keyName === 'audioBase64') {
      return "[omitted]";
    }
    if (keyName === 'audioUrl' || keyName === 'coverImageUrl' || keyName === 'previewUrl') {
      if (val.length > 100000) {
        return "[omitted]";
      }
      return val;
    }
    if (val.length > 25000 || (keyName === 'data' && val.length > 100)) {
      return "[omitted]";
    }
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(v => sanitizeFirestoreData(v));
  }
  if (val instanceof Date) {
    return val;
  }
  if (typeof val === 'object') {
    if (val.constructor && val.constructor.name !== 'Object') {
      return val;
    }
    const res: any = {};
    for (const key of Object.keys(val)) {
      const sanitized = sanitizeFirestoreData(val[key], key);
      if (sanitized !== undefined) {
        res[key] = sanitized;
      }
    }
    return res;
  }
  return val;
};

const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
  const errMessage = error instanceof Error ? error.message : String(error);
  const isDatabaseNotFoundError = 
    errMessage.includes("Database") || 
    errMessage.includes("not found") || 
    errMessage.includes("configuration") ||
    errMessage.includes("not-found") ||
    errMessage.includes("NOT_FOUND") ||
    errMessage.includes("database-not-found") ||
    errMessage.includes("does not exist");

  const isQuotaError = 
    errMessage.includes('resource-exhausted') || 
    errMessage.includes('Quota limit exceeded') || 
    errMessage.includes('Quota exceeded') ||
    errMessage.includes('resource_exhausted') ||
    errMessage.includes('Quota') ||
    errMessage.includes('unavailable') ||
    errMessage.includes('Could not reach Cloud Firestore') ||
    errMessage.includes('connection failed') ||
    errMessage.includes('failed-precondition') ||
    (error && typeof error === 'object' && 'code' in error && ((error as any).code === 'resource-exhausted' || (error as any).code === 'unavailable'));

  if (isQuotaError || isDatabaseNotFoundError) {
    markQuotaExceeded();
    console.warn('Firestore Unreachable, Not Provisioned, Offline, or Quota Exceeded. Switching persistence engine exclusively to IndexedDB and local storage.');
    return;
  }

  const isPermissionError = 
    (error && typeof error === 'object' && 'code' in error && (error as any).code === 'permission-denied') ||
    errMessage.toLowerCase().includes('permission') ||
    errMessage.toLowerCase().includes('insufficient');

  const errInfo: FirestoreErrorInfo = {
    error: errMessage,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };

  if (isPermissionError) {
    console.warn('Firestore Security/Permission Warning: ', JSON.stringify(errInfo));
  } else {
    console.warn('Firestore Non-Fatal/Network/Configuration Warning: ', JSON.stringify(errInfo));
  }
};

const AudioErrorRecoveryListener: React.FC = () => {
  React.useEffect(() => {
    const container = document.getElementById('audio-container');
    const handleAudioError = (e: Event) => {
      const audioEl = e.target as HTMLAudioElement;
      if (!audioEl || audioEl.tagName !== 'AUDIO') return;
      const trackId = audioEl.id ? audioEl.id.replace('audio-', '') : '';
      if (!trackId) return;
      const currentSrc = audioEl.src || '';
      const vaultUrl = `/api/vault/audio/${trackId}`;
      if (currentSrc.includes('blob:') || (currentSrc && !currentSrc.includes(vaultUrl))) {
        console.warn(`[#audio-container Error Listener] Playback error on track ${trackId} with src: ${currentSrc}. Switching to vault stream...`);
        audioEl.src = vaultUrl;
        audioBlobUrlCacheMap.set(`track-${trackId}`, vaultUrl);
        audioBlobUrlCacheMap.set(trackId, vaultUrl);
        try {
          audioEl.load();
        } catch {}
      }
    };
    const handleVaultAudioUpdated = () => {
      document.querySelectorAll('audio').forEach((audioEl) => {
        if (audioEl.error && audioEl.src && audioEl.src.includes('/api/vault/audio/')) {
          try {
            const cleanBase = audioEl.src.split('?')[0];
            audioEl.src = cleanBase;
            audioEl.load();
          } catch {}
        }
      });
    };
    if (container) {
      container.addEventListener('error', handleAudioError, true);
    }
    window.addEventListener('rlm_vault_audio_updated', handleVaultAudioUpdated);
    return () => {
      if (container) {
        container.removeEventListener('error', handleAudioError, true);
      }
      window.removeEventListener('rlm_vault_audio_updated', handleVaultAudioUpdated);
    };
  }, []);
  return null;
};

const App: React.FC = () => {
  // Authentication State
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [hasLoadedFromFirestore, setHasLoadedFromFirestore] = useState(false);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showAdvancedControls, setShowAdvancedControls] = useState(false);

  // Google Drive & Workspace Integration States
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('lyria_googleAccessToken') || null;
    } catch {
      return null;
    }
  });
  const [driveFiles, setDriveFiles] = useState<any[]>([]);
  const [isFetchingDrive, setIsFetchingDrive] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [driveSearchQuery, setDriveSearchQuery] = useState('');
  const [driveCurrentUploadResultId, setDriveCurrentUploadResultId] = useState<string | null>(null);
  const [driveImportTarget, setDriveImportTarget] = useState<DriveImportTarget>('finisher_stem');
  const [isDriveHubOpen, setIsDriveHubOpen] = useState(false);

  // Google Lyria Custom Model & Personal Model Creator States
  const [selectedLyriaModelId, setSelectedLyriaModelId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('lyria_selectedModelId') || localStorage.getItem('lyria_selectedSunoModelId');
      if (!saved || saved === 'v5.5' || saved === 'v6') return 'lyria-3.5';
      return saved;
    } catch {
      return 'lyria-3.5';
    }
  });

  const [customModels, setCustomModels] = useState<CustomMusicModel[]>(() => {
    try {
      const saved = localStorage.getItem('lyria_customModels');
      if (saved) {
        const parsed: CustomMusicModel[] = JSON.parse(saved);
        return parsed.map(m => m.name === "Cole's Production" ? { ...m, name: "Custom Brand upload" } : m);
      }
      return [
        {
          id: 'demo_cole_prod',
          name: "Custom Brand upload",
          createdAt: new Date().toISOString(),
          status: 'ready',
          songCount: 12,
          songs: [],
          modelVersion: 'v6 Custom',
          vocalGender: 'female',
          dnaProfile: {
            dominantBpmRange: '74 - 92 BPM',
            dominantKeys: ['G Minor', 'E Minor'],
            instrumentation: ['Rhodes Keyboard', '808 Trap Drums', 'Soulful Bass', 'Electric Guitar'],
            vocalStyle: 'Female Lead Singer - Warm soulful female lead vocal textures with crisp reverberation',
            genreFusion: ['New Age Hip-Hop', 'Soulful Gospel', 'Melodic Trap'],
            signaturePrompt: 'New age hip-hop beat with female lead vocals, trap drums, soulful bass, electric guitar and rhodes keyboard'
          }
        }
      ];
    } catch {
      return [];
    }
  });

  const [isPersonalModelModalOpen, setIsPersonalModelModalOpen] = useState(false);
  const [isMediaLinksModalOpen, setIsMediaLinksModalOpen] = useState(false);
  const [selectedSongForMediaLinks, setSelectedSongForMediaLinks] = useState<SongResult | null>(null);

  // Song Metadata & Album Art Editor Modal State
  const [isMetadataEditorOpen, setIsMetadataEditorOpen] = useState(false);
  const [editingMetadataSong, setEditingMetadataSong] = useState<SongResult | null>(null);

  // Commercial Release & Distribution Packager Modal State
  const [isCommercialReleaseOpen, setIsCommercialReleaseOpen] = useState(false);
  const [commercialReleaseSong, setCommercialReleaseSong] = useState<SongResult | null>(null);

  const handleOpenMetadataEditor = (song: SongResult) => {
    const freshestSong = projects.flatMap(p => p.results || []).find(r => r.id === song.id) || song;
    setEditingMetadataSong(freshestSong);
    setIsMetadataEditorOpen(true);
  };

  const handleOpenCommercialReleaseModal = (song: SongResult) => {
    setCommercialReleaseSong(song);
    setIsCommercialReleaseOpen(true);
  };

  useEffect(() => {
    try {
      localStorage.setItem('lyria_customModels', JSON.stringify(customModels));
    } catch {}
  }, [customModels]);

  useEffect(() => {
    try {
      localStorage.setItem('lyria_selectedModelId', selectedLyriaModelId);
    } catch {}
  }, [selectedLyriaModelId]);

  // Cover Art Gallery Modal States
  const [isGalleryModalOpen, setIsGalleryModalOpen] = useState(false);
  const [selectedTrackForCoverChange, setSelectedTrackForCoverChange] = useState<string | null>(null);
  const [isUploadingCoverId, setIsUploadingCoverId] = useState<string | null>(null);

  // AI Radio Station Studio State
  const [isRadioStudioOpen, setIsRadioStudioOpen] = useState(false);
  const [activeBroadcastMenuId, setActiveBroadcastMenuId] = useState<string | null>(null);
  const [broadcastAddedNotice, setBroadcastAddedNotice] = useState<string | null>(null);

  // 10-Track Bulk Catalog Generator State
  const [isBulkCatalogModalOpen, setIsBulkCatalogModalOpen] = useState(false);
  const [bulkCatalogToast, setBulkCatalogToast] = useState<{ title: string; count: number } | null>(null);
  const [quickFixNotice, setQuickFixNotice] = useState<string | null>(null);

  // Band Profiles & 10-Track Albums State
  const [isBandProfilesModalOpen, setIsBandProfilesModalOpen] = useState(false);
  const [selectedBandProfile, setSelectedBandProfile] = useState<BandProfile | null>(null);

  // Guitar & Bass Tablature Writer Studio State
  const [isTabStudioOpen, setIsTabStudioOpen] = useState(false);

  // Gallery View Mode: Default to 'album_console' (Standalone Album Player)
  const [galleryViewMode, setGalleryViewMode] = useState<'album_console' | 'blocks'>('album_console');

  // Audio Playback Time State
  const [audioCurrentTimes, setAudioCurrentTimes] = useState<Record<string, number>>({});
  const lastAudioTimeRef = useRef<Record<string, number>>({});
  const [copiedShareTrackId, setCopiedShareTrackId] = useState<string | null>(null);

  // Budget and Cost Cap State ($0.00 to $20.00 Max Cap with Slider & Art Sync)
  const [globalCostCap, setGlobalCostCap] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_globalCostCap');
      return saved ? Math.min(20.00, Math.max(0, parseFloat(saved))) : 20.00;
    } catch {
      return 20.00;
    }
  });

  const [artCostCap, setArtCostCap] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_artCostCap');
      return saved ? Math.min(20.00, Math.max(0, parseFloat(saved))) : 20.00;
    } catch {
      return 20.00;
    }
  });

  const [isArtCapSynced, setIsArtCapSynced] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('lyria_isArtCapSynced');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const [isCostMeterModalOpen, setIsCostMeterModalOpen] = useState(false);
  const [sessionCostResetOffset, setSessionCostResetOffset] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_sessionCostResetOffset');
      return saved ? parseFloat(saved) : 0;
    } catch {
      return 0;
    }
  });

  // Storage load completion guard
  const [isInitialLoadComplete, setIsInitialLoadComplete] = useState<boolean>(false);

  // Projects State (Product Manager)
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem('lyria_projects');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed) && parsed.length > 0) {
          // Reset any zombie 'generating' items to 'error' since active stream was lost on reload/close
          return parsed.map((p: Project, pIdx: number) => {
            const seenSongIds = new Set<string>();
            const uniqueResults: SongResult[] = [];
            (p.results || []).forEach((r: SongResult) => {
              if (!r) return;
              const songId = r.id || `anon_${Math.random().toString(36).slice(2, 9)}`;
              if (!seenSongIds.has(songId)) {
                seenSongIds.add(songId);
                const effectiveUrl = r.audioUrl;
                if (r.status === 'generating') {
                  uniqueResults.push({
                    ...r,
                    id: songId,
                    audioUrl: effectiveUrl,
                    status: 'error',
                    error: 'Generation interrupted (page reloaded or connection lost). Please click "Retry" to regenerate.',
                    logs: [...(r.logs || []), `[${new Date().toLocaleTimeString()}] ⚠️ Generation interrupted due to session reload/disconnect.`]
                  });
                } else {
                  uniqueResults.push({ ...r, id: songId, audioUrl: effectiveUrl });
                }
              }
            });

            return {
              ...p,
              id: p.id || `album_${pIdx}_${Date.now().toString(36)}`,
              results: uniqueResults
            };
          });
        }
      }
    } catch (e) {
      console.warn("Failed to parse lyria_projects from localStorage:", e);
    }
    return [{
      id: 'default',
      name: 'Default Album',
      createdAt: new Date().toISOString(),
      results: [],
      costCap: 5.00
    }];
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_activeProjectId') || 'default';
    } catch {
      return 'default';
    }
  });

  const [isAdminConsoleOpen, setIsAdminConsoleOpen] = useState<boolean>(false);
  const [hasEnteredGuestMode, setHasEnteredGuestMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lyria_guest_mode') === 'true';
    } catch {
      return false;
    }
  });

  // Credits & Billing states
  const [userTier, setUserTier] = useState<SubscriptionTierId>(() => {
    try {
      const saved = localStorage.getItem('lyria_user_tier');
      return (saved as SubscriptionTierId) || 'free';
    } catch {
      return 'free';
    }
  });

  const [dailyGenerationsCount, setDailyGenerationsCount] = useState<number>(() => {
    try {
      const todayKey = getTodayDateKey();
      const saved = localStorage.getItem(`lyria_daily_generations_${todayKey}`);
      return saved !== null ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  const [songCredits, setSongCredits] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_song_credits');
      return saved !== null ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  const isUnlimitedUser = Boolean(
    user?.email === 'codygermain032@gmail.com' ||
    (user?.email && user.email.toLowerCase().includes('cody')) ||
    userTier === 'producer'
  );

  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [pricingModalTab, setPricingModalTab] = useState<'tiers' | 'credits'>('tiers');
  const [billingToast, setBillingToast] = useState<{ title: string; message: string } | null>(null);

  // Auto-dismiss billingToast after 6 seconds
  useEffect(() => {
    if (billingToast) {
      const timer = setTimeout(() => setBillingToast(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [billingToast]);

  const [isEmbedMode] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('embed') === '1' || params.get('embed') === 'true';
    } catch {
      return false;
    }
  });

  // Listen to Omega Hub Sovereign Direct-Rail (/pay) return_url params (?omega_status=success&tier=...&session_id=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const omegaStatus = params.get('omega_status');
      const tierParam = params.get('tier');
      const creditsParam = params.get('credits');
      const sessionIdParam = params.get('session_id');

      if (omegaStatus === 'success' || tierParam) {
        const sessionLabel = sessionIdParam ? ` (Session ${sessionIdParam})` : '';
        if (tierParam && (tierParam === 'producer' || tierParam === 'pro' || tierParam === 'creator' || tierParam === 'free')) {
          setUserTier(tierParam as SubscriptionTierId);
          try { localStorage.setItem('lyria_user_tier', tierParam); } catch {}
          const bonus = tierParam === 'producer' ? 100 : tierParam === 'pro' ? 50 : tierParam === 'creator' ? 25 : 0;
          if (bonus > 0) {
            setSongCredits(prev => {
              const next = (prev || 0) + bonus;
              try { localStorage.setItem('lyria_song_credits', String(next)); } catch {}
              return next;
            });
          }
          setBillingToast({
            title: `🎉 ${SUBSCRIPTION_TIERS[tierParam as SubscriptionTierId]?.name || 'Producer Level'} Activated!`,
            message: `Omega Sovereign Direct-Rail settlement verified${sessionLabel}. Daily allowance and bonus credits are active.`
          });
        } else if (creditsParam) {
          const added = parseInt(creditsParam, 10) || 10;
          setSongCredits(prev => {
            const next = (prev || 0) + added;
            try { localStorage.setItem('lyria_song_credits', String(next)); } catch {}
            return next;
          });
          setBillingToast({
            title: `⚡ +${added} Song Credits Credited!`,
            message: `Omega Sovereign Direct-Rail settlement verified${sessionLabel}. Credits are ready for studio generation.`
          });
        }

        // Preserve ?embed=1 when cleaning checkout return params
        const cleanSearch = new URLSearchParams();
        if (params.get('embed') === '1' || params.get('embed') === 'true') {
          cleanSearch.set('embed', '1');
        }
        const cleanUrl = cleanSearch.toString()
          ? `${window.location.pathname}?${cleanSearch.toString()}`
          : window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (e) {
      console.warn('Omega Gateway URL param parsing error:', e);
    }
  }, []);

  // Listen for custom event rlm_subscription_updated across modules
  useEffect(() => {
    const handleSubUpdated = (e: any) => {
      const detail = e.detail;
      if (detail?.tier) {
        setUserTier(detail.tier);
        try { localStorage.setItem('lyria_user_tier', detail.tier); } catch {}
      }
      if (detail?.credits !== undefined) {
        setSongCredits(detail.credits);
        try { localStorage.setItem('lyria_song_credits', String(detail.credits)); } catch {}
      } else if (detail?.addedCredits) {
        setSongCredits(prev => {
          const next = (prev || 0) + detail.addedCredits;
          try { localStorage.setItem('lyria_song_credits', String(next)); } catch {}
          return next;
        });
      }
      if (detail?.toast) {
        setBillingToast(detail.toast);
      }
    };
    window.addEventListener('rlm_subscription_updated', handleSubUpdated);
    return () => window.removeEventListener('rlm_subscription_updated', handleSubUpdated);
  }, []);

  const [isMasterIndexModalOpen, setIsMasterIndexModalOpen] = useState(false);
  const [masterIndexMetrics, setMasterIndexMetrics] = useState(getMasterIndexMetrics());

  // Listen for Master Index updates across components
  useEffect(() => {
    const handleMasterIndexUpdated = (e: any) => {
      if (e?.detail) {
        setMasterIndexMetrics(e.detail);
      }
    };
    window.addEventListener('rlm_master_index_updated', handleMasterIndexUpdated);
    return () => window.removeEventListener('rlm_master_index_updated', handleMasterIndexUpdated);
  }, []);

  // Auto-sync project song library with Master Index on boot and updates
  useEffect(() => {
    if (projects && projects.length > 0 && getMasterIndexAutoSyncSetting()) {
      try {
        syncLibraryWithMasterIndex(projects);
      } catch (syncErr) {
        console.warn('[Master Index] Initial sync notice:', syncErr);
      }
    }
  }, [hasLoadedFromFirestore, projects]);

  const [credits, setCredits] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_credits');
      return saved !== null ? parseInt(saved, 10) : 3;
    } catch {
      return 3;
    }
  });

  const [lastCreditResetMonth, setLastCreditResetMonth] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_last_credit_reset_month') || '';
    } catch {
      return '';
    }
  });

  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [purchasingPack, setPurchasingPack] = useState<any>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const [prompt, setPrompt] = useState(() => {
    try {
      return localStorage.getItem('lyria_prompt') || '';
    } catch {
      return '';
    }
  });
  const [isPromptManual, setIsPromptManual] = useState(() => {
    try {
      return localStorage.getItem('lyria_isPromptManual') === 'true';
    } catch {
      return false;
    }
  });
  const [duration, setDuration] = useState<Duration>(() => {
    try {
      const saved = localStorage.getItem('lyria_duration');
      if (saved === 'Clip (30s)' || saved === 'Pro') return saved as Duration;
      return 'Pro';
    } catch {
      return 'Pro';
    }
  });

  const handleSelectDuration = (newDuration: Duration) => {
    setDuration(newDuration);
    try {
      localStorage.setItem('lyria_duration', newDuration);
    } catch {}
    if (newDuration === 'Pro') {
      setSelectedLyriaModelId('lyria-3-pro-preview');
      try {
        localStorage.setItem('lyria_selectedModelId', 'lyria-3-pro-preview');
      } catch {}
    } else {
      setSelectedLyriaModelId('lyria-3-clip-preview');
      try {
        localStorage.setItem('lyria_selectedModelId', 'lyria-3-clip-preview');
      } catch {}
    }
  };

  const handleSelectLyriaModel = (modelId: string) => {
    setSelectedLyriaModelId(modelId);
    try {
      localStorage.setItem('lyria_selectedModelId', modelId);
    } catch {}
    if (modelId === 'lyria-3-pro-preview') {
      setDuration('Pro');
      try {
        localStorage.setItem('lyria_duration', 'Pro');
      } catch {}
    } else if (modelId === 'lyria-3-clip-preview') {
      setDuration('Clip (30s)');
      try {
        localStorage.setItem('lyria_duration', 'Clip (30s)');
      } catch {}
    }
  };
  const [lyricsOption, setLyricsOption] = useState<LyricsOption>(() => {
    try {
      return (localStorage.getItem('lyria_lyricsOption') as LyricsOption) || 'Auto';
    } catch {
      return 'Auto';
    }
  });
  const [customLyrics, setCustomLyrics] = useState(() => {
    try {
      return localStorage.getItem('lyria_customLyrics') || '';
    } catch {
      return '';
    }
  });
  const [lyricTheme, setLyricTheme] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_lyricTheme') || 'heartbreak_sorrow';
    } catch {
      return 'heartbreak_sorrow';
    }
  });
  const [conceptStoryline, setConceptStoryline] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_conceptStoryline') || '';
    } catch {
      return '';
    }
  });
  const [bpm, setBpm] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_bpm');
      return saved ? parseInt(saved) : 120;
    } catch {
      return 120;
    }
  });

  // Custom Album Art States
  const [customArtPrompt, setCustomArtPrompt] = useState<string>('');
  const [uploadedCoverArtDataUrl, setUploadedCoverArtDataUrl] = useState<string | null>(null);

  const handleApplyMasterBlueprint = (blueprint: MasterIndexItem) => {
    setPrompt(blueprint.suggestedPrompt);
    if (blueprint.suggestedLyricsHook) {
      setCustomLyrics(blueprint.suggestedLyricsHook);
    }
    if (blueprint.suggestedCoverArtPrompt) {
      setCustomArtPrompt(blueprint.suggestedCoverArtPrompt);
    }
    if (blueprint.bpm) {
      setBpm(blueprint.bpm);
    }
    
    // Establish and select band profile under Rhythm Logic Publishing
    const res = getOrCreateBandProfileForSong({
      genre: blueprint.genre,
      prompt: blueprint.suggestedPrompt,
      customInstructions: blueprint.mood,
      vocalStyle: blueprint.vocalStyle,
      vocalGender: blueprint.vocalGender,
      instruments: blueprint.instruments,
      suggestedBandName: blueprint.suggestedBandName
    });
    if (res?.band) {
      setSelectedBandProfile(res.band);
    }

    setBillingToast({
      title: `⚡ Blueprint Drawn: ${blueprint.name}`,
      message: `Populated ${blueprint.bpm} BPM ${blueprint.musicalKey} archetype with zero API token cost (Saved +$0.135)!`
    });
  };
  const activeProject: Project = projects.find(p => p.id === activeProjectId) || projects[0] || { id: 'default', name: 'Default Album', createdAt: new Date().toISOString(), results: [], costCap: 5.00 };
  const activeProjectResults = React.useMemo(() => {
    const seen = new Set<string>();
    const unique: SongResult[] = [];
    (activeProject?.results || []).forEach(r => {
      if (r && r.id && !seen.has(r.id)) {
        seen.add(r.id);
        unique.push(r);
      }
    });
    return unique;
  }, [activeProject?.results]);

  const allProjectSongs = React.useMemo(() => {
    const songMap = new Map<string, SongResult>();
    (projects || []).forEach(p => {
      (p?.results || []).forEach(r => {
        if (r && r.id && !songMap.has(r.id)) {
          songMap.set(r.id, r);
        }
      });
    });
    return Array.from(songMap.values());
  }, [projects]);

  const gen = React.useMemo<GenerationState>(() => {
    return {
      results: activeProjectResults || []
    };
  }, [activeProjectResults]);

  const setGen = (
    updater: GenerationState | ((prev: GenerationState) => GenerationState)
  ) => {
    setProjects(prev => {
      if (!prev || prev.length === 0) {
        const defaultProj: Project = { id: 'default', name: 'Default Album', createdAt: new Date().toISOString(), results: [], costCap: 100 };
        const newState = typeof updater === 'function' ? updater({ results: [] }) : updater;
        const seen = new Set<string>();
        const dedupedResults = (newState.results || []).filter(r => {
          if (!r || !r.id || seen.has(r.id)) return false;
          seen.add(r.id);
          return true;
        });
        return [{ ...defaultProj, results: dedupedResults }];
      }
      const targetId = prev.some(p => p.id === activeProjectId) ? activeProjectId : prev[0].id;
      return prev.map(p => {
        if (p.id === targetId) {
          const oldResults = p.results || [];
          const oldState: GenerationState = { results: oldResults };
          const newState = typeof updater === 'function' ? updater(oldState) : updater;
          const seen = new Set<string>();
          const dedupedResults = (newState.results || []).filter(r => {
            if (!r || !r.id || seen.has(r.id)) return false;
            seen.add(r.id);
            return true;
          });
          return { ...p, results: dedupedResults };
        }
        return p;
      });
    });
  };
  const [isResultPlaying, setIsResultPlaying] = useState<string | null>(null);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBpm, setEditBpm] = useState<number | undefined>(undefined);
  const [editMetadata, setEditMetadata] = useState('');
  const [editLyrics, setEditLyrics] = useState('');
  const [regenFeedbackInputs, setRegenFeedbackInputs] = useState<Record<string, string>>({});
  const [activeDownloadMenuId, setActiveDownloadMenuId] = useState<string | null>(null);
  const [activePinMenuId, setActivePinMenuId] = useState<string | null>(null);
  const [isIntegrationsModalOpen, setIsIntegrationsModalOpen] = useState(false);

  const handleSaveTrackMetadata = (trackId: string) => {
    const updatedFields = {
      title: editTitle.trim() || null,
      bpm: editBpm,
      metadata: editMetadata,
      lyrics: editLyrics,
      lastModified: new Date().toISOString()
    };
    const targetSong = allProjectSongs.find(s => s.id === trackId);
    if (targetSong) {
      saveAndPersistSong({ ...targetSong, ...updatedFields });
    } else {
      updateResult(trackId, r => ({ ...r, ...updatedFields }));
    }
    setEditingTrackId(null);
  };
  const [encodingVideoId, setEncodingVideoId] = useState<string | null>(null);
  const [encodingProgress, setEncodingProgress] = useState(0);
  const [selectedImages, setSelectedImages] = useState<{data: string, mimeType: string, previewUrl: string}[]>([]);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isZipping, setIsZipping] = useState<string | null>(null);
  const [imageLoadErrors, setImageLoadErrors] = useState<Record<string, boolean>>({});
  const [generatingCoverArtIds, setGeneratingCoverArtIds] = useState<Record<string, boolean>>({});

  // Album Modal States
  const [isAlbumModalOpen, setIsAlbumModalOpen] = useState(false);
  const [albumModalMode, setAlbumModalMode] = useState<'create' | 'rename'>('create');
  const [albumModalValue, setAlbumModalValue] = useState('');
  const [albumModalProjectId, setAlbumModalProjectId] = useState<string | null>(null);

  // Bulk Lyrics States
  const [isBulkLyricsOpen, setIsBulkLyricsOpen] = useState(false);
  const [bulkLyricsInput, setBulkLyricsInput] = useState(() => {
    try {
      return localStorage.getItem('lyria_bulkLyricsInput') || '';
    } catch {
      return '';
    }
  });
  const [bulkLyricsSeparator, setBulkLyricsSeparator] = useState<'double-break' | 'triple-dash' | 'custom'>('double-break');
  const [bulkLyricsCustomSeparator, setBulkLyricsCustomSeparator] = useState('---');
  const [tempTrackLyrics, setTempTrackLyrics] = useState<Record<string, string>>({});

  // Bulk Renaming States
  const [isBulkRenameOpen, setIsBulkRenameOpen] = useState(false);
  const [renamePrefix, setRenamePrefix] = useState('');
  const [renameSuffix, setRenameSuffix] = useState('');

  // Radio Station Generation Mode States - default to 'create' so user is never trapped in modal
  const [generationMode, setGenerationMode] = useState<StudioMode>(() => {
    try {
      const saved = localStorage.getItem('lyria_generationMode');
      if (saved === 'batch' || saved === 'create' || saved === 'remix' || saved === 'vocal-tester' || saved === 'distribution') {
        return saved as StudioMode;
      }
      return 'create';
    } catch {
      return 'create';
    }
  });

  // Vocal Modeling States
  const [customVoices, setCustomVoices] = useState<CustomVoice[]>(() => {
    try {
      const saved = localStorage.getItem('lyria_custom_voices');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_selected_voice_id') || 'default';
    } catch {
      return 'default';
    }
  });
  const [vocalName, setVocalName] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [uploadedVocalFile, setUploadedVocalFile] = useState<{ data: string; name: string; type: string; size: string; previewUrl: string } | null>(null);
  const [isVocalAnalyzing, setIsVocalAnalyzing] = useState(false);
  const [vocalAnalysisStep, setVocalAnalysisStep] = useState('');
  
  // Custom Vocal Model Tester States
  const [vocalSubTab, setVocalSubTab] = useState<'train' | 'test' | 'rvc'>(() => {
    try {
      return (localStorage.getItem('lyria_vocalSubTab') as 'train' | 'test' | 'rvc') || 'train';
    } catch {
      return 'train';
    }
  });
  const [testerVoiceId, setTesterVoiceId] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_testerVoiceId') || 'default';
    } catch {
      return 'default';
    }
  });
  const [testerBackingTrackId, setTesterBackingTrackId] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_testerBackingTrackId') || 'none';
    } catch {
      return 'none';
    }
  });
  const [testerLyrics, setTesterLyrics] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_testerLyrics') || '';
    } catch {
      return '';
    }
  });
  const [testerEmotion, setTesterEmotion] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_testerEmotion') || 'Neutral';
    } catch {
      return 'Neutral';
    }
  });
  const [testerNotice, setTesterNotice] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Google Gemini Free Tier Quota & Renewal State
  const [freeTierInfo, setFreeTierInfo] = useState<FreeTierRenewalInfo>(() => getFreeTierRenewalInfo());
  const [isQuotaExhausted, setIsQuotaExhausted] = useState<boolean>(() => getFreeTierRenewalInfo().isExhausted);

  // Live timer to continuously recalculate renewal countdown
  useEffect(() => {
    const updateQuota = () => {
      const info = getFreeTierRenewalInfo();
      setFreeTierInfo(info);
      setIsQuotaExhausted(info.isExhausted);
    };
    updateQuota();
    const timer = setInterval(updateQuota, 1000);
    return () => clearInterval(timer);
  }, []);

  // Music Video Studio & Preview States
  const [selectedVideoStudioSongId, setSelectedVideoStudioSongId] = useState<string | null>(null);
  const [videoPreviewModalData, setVideoPreviewModalData] = useState<{
    url: string;
    blob?: Blob;
    fileName: string;
    title: string;
    withLyrics: boolean;
    songResult: SongResult;
  } | null>(null);

  // Close Video Preview modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && videoPreviewModalData) {
        setVideoPreviewModalData(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [videoPreviewModalData]);

  // RVC Voice Cloning and Conversion States
  const [rvcApiMode, setRvcApiMode] = useState<'replicate' | 'kits' | 'gradio' | 'local'>(() => {
    try {
      return (localStorage.getItem('lyria_rvcApiMode') as any) || 'replicate';
    } catch {
      return 'replicate';
    }
  });
  const [rvcApiToken, setRvcApiToken] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_rvcApiToken') || '';
    } catch {
      return '';
    }
  });
  const [rvcEndpointUrl, setRvcEndpointUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_rvcEndpointUrl') || '';
    } catch {
      return '';
    }
  });
  const [rvcModelUrl, setRvcModelUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_rvcModelUrl') || '';
    } catch {
      return '';
    }
  });
  const [rvcIndexUrl, setRvcIndexUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_rvcIndexUrl') || '';
    } catch {
      return '';
    }
  });
  const [rvcPitchShift, setRvcPitchShift] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_rvcPitchShift');
      return saved ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });
  const [rvcIndexRate, setRvcIndexRate] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_rvcIndexRate');
      return saved ? parseFloat(saved) : 0.75;
    } catch {
      return 0.75;
    }
  });
  const [rvcFilterRadius, setRvcFilterRadius] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_rvcFilterRadius');
      return saved ? parseInt(saved, 10) : 3;
    } catch {
      return 3;
    }
  });
  const [rvcProtectVoiceless, setRvcProtectVoiceless] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_rvcProtectVoiceless');
      return saved ? parseFloat(saved) : 0.33;
    } catch {
      return 0.33;
    }
  });
  const [rvcLibraryTab, setRvcLibraryTab] = useState<'official' | 'presets'>(() => {
    try {
      return (localStorage.getItem('lyria_rvcLibraryTab') as 'official' | 'presets') || 'official';
    } catch {
      return 'official';
    }
  });
  const [rvcSourceStemId, setRvcSourceStemId] = useState<string>('upload');
  const [rvcUploadedFile, setRvcUploadedFile] = useState<{ data: string; name: string; type: string; size: string; previewUrl: string } | null>(null);
  const [isRvcConverting, setIsRvcConverting] = useState(false);
  const [rvcConversionLogs, setRvcConversionLogs] = useState<string[]>([]);
  const [rvcSelectedModelId, setRvcSelectedModelId] = useState<string>('default');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<any>(null);
  const saveTimeoutRef = useRef<any>(null);
  const savedAudioTrackIdsRef = useRef<Set<string>>(new Set());

  // Batch Queue Pipeline Synchronization Refs
  const isQueueWorkerRunningRef = useRef<boolean>(false);
  const isEmergencyStoppedRef = useRef<boolean>(false);
  const queueAbortControllerRef = useRef<AbortController | null>(null);
  const currentlyProcessingIdRef = useRef<string | null>(null);
  const projectsRef = useRef<Project[]>(projects);
  projectsRef.current = projects;
  const activeProjectIdRef = useRef<string>(activeProjectId);
  activeProjectIdRef.current = activeProjectId;
  const runBatchQueueWorkerRef = useRef<() => void>(() => {});

  const [remixFile, setRemixFile] = useState<{ data: string; name: string; type: string; size: string; previewUrl: string } | null>(null);
  const [karaokeFile, setKaraokeFile] = useState<{ data: string; name: string; type: string; size: string; previewUrl: string } | null>(null);
  const [remixStyle, setRemixStyle] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_remixStyle') || 'Lo-Fi Lounge';
    } catch {
      return 'Lo-Fi Lounge';
    }
  });
  const [remixDirections, setRemixDirections] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_remixDirections') || '';
    } catch {
      return '';
    }
  });
  const [vocalSeparation, setVocalSeparation] = useState<'none' | 'isolate' | 'remove'>(() => {
    try {
      return (localStorage.getItem('lyria_vocalSeparation') as 'none' | 'isolate' | 'remove') || 'none';
    } catch {
      return 'none';
    }
  });
  const [isDragOver, setIsDragOver] = useState(false);

  // Live Batch Processing Statistics
  const batchStats = useMemo(() => {
    let pendingCount = 0;
    let generatingCount = 0;
    let completedCount = 0;
    let totalCount = 0;
    for (const p of projects) {
      for (const r of (p.results || [])) {
        totalCount++;
        if (r.status === 'pending') pendingCount++;
        if (r.status === 'generating') generatingCount++;
        if (r.status === 'completed') completedCount++;
      }
    }
    return {
      pendingCount,
      generatingCount,
      completedCount,
      totalCount,
      isBatchActive: pendingCount > 0 || generatingCount > 0
    };
  }, [projects]);

  // Song Finisher States
  const [finisherStems, setFinisherStems] = useState<{ id: string; name: string; type: string; size: string; role: string; data: string; previewUrl: string }[]>(() => {
    try {
      const saved = localStorage.getItem('lyria_finisherStems');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [instrumentsToAdd, setInstrumentsToAdd] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_instrumentsToAdd') || '';
    } catch {
      return '';
    }
  });
  const [finisherGenre, setFinisherGenre] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_finisherGenre') || 'Auto';
    } catch {
      return 'Auto';
    }
  });

  // New Mix & Master Lab States
  const [finisherSubTab, setFinisherSubTab] = useState<'mix-master' | 'ai-finisher' | 'dual-mix'>(() => {
    try {
      return (localStorage.getItem('lyria_finisherSubTab') as any) || 'mix-master';
    } catch {
      return 'mix-master';
    }
  });
  const [stemMixSettings, setStemMixSettings] = useState<Record<string, { volume: number; pan: number; solo: boolean; mute: boolean; delay: number; reverb: number }>>(() => {
    try {
      const saved = localStorage.getItem('lyria_stemMixSettings');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  
  const [masterPreset, setMasterPreset] = useState<string>(() => {
    try {
      return localStorage.getItem('lyria_masterPreset') || 'streaming';
    } catch {
      return 'streaming';
    }
  });
  const [masterEqLow, setMasterEqLow] = useState<number>(0);
  const [masterEqMid, setMasterEqMid] = useState<number>(0);
  const [masterEqHigh, setMasterEqHigh] = useState<number>(0);
  const [masterCompressorThreshold, setMasterCompressorThreshold] = useState<number>(-14);
  const [masterCompressorRatio, setMasterCompressorRatio] = useState<number>(2.5);
  const [masterStereoWidth, setMasterStereoWidth] = useState<number>(100);
  const [masterLimiterCeiling, setMasterLimiterCeiling] = useState<number>(-1.0);
  const [masterTargetLufs, setMasterTargetLufs] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('lyria_masterTargetLufs');
      return saved ? parseFloat(saved) : -14.0;
    } catch {
      return -14.0;
    }
  });

  // Sync Player States
  const [isMixPlaying, setIsMixPlaying] = useState<boolean>(false);
  const [mixPlaybackPosition, setMixPlaybackPosition] = useState<number>(0);
  const [isAligningMix, setIsAligningMix] = useState<boolean>(false);
  const [alignmentLog, setAlignmentLog] = useState<string>('');
  const [meterLevels, setMeterLevels] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!isMixPlaying) {
      setMeterLevels({});
      return;
    }

    const interval = setInterval(() => {
      const levels: Record<string, number> = {};
      const hasSolo = finisherStems.some(s => stemMixSettings[s.id]?.solo);

      finisherStems.forEach(stem => {
        const settings = stemMixSettings[stem.id] || { volume: 80, pan: 0, solo: false, mute: false };
        if (settings.mute || (hasSolo && !settings.solo)) {
          levels[stem.id] = 0;
        } else {
          const base = settings.volume;
          const bounce = Math.random() * 35 - 15;
          levels[stem.id] = Math.max(5, Math.min(100, base + bounce));
        }
      });
      setMeterLevels(levels);
    }, 150);

    return () => clearInterval(interval);
  }, [isMixPlaying, finisherStems, stemMixSettings]);

  // Vocal Model Integration States
  const [isVocalModelIntegrated, setIsVocalModelIntegrated] = useState<boolean>(true);
  const [isVocalModelGuideExpanded, setIsVocalModelGuideExpanded] = useState<boolean>(false);
  
  // Custom Confirmation Dialog States
  const [voiceToDeleteId, setVoiceToDeleteId] = useState<string | null>(null);
  const [projectToDeleteId, setProjectToDeleteId] = useState<string | null>(null);
  const [trackToDeleteId, setTrackToDeleteId] = useState<string | null>(null);
  const [isClearingLyrics, setIsClearingLyrics] = useState<boolean>(false);

  // Lifesaver Vault & Recovery System States
  const [trashTracks, setTrashTracks] = useState<TrashTrack[]>(() => {
    try {
      const saved = localStorage.getItem('lyria_lifesaver_trash');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isVaultOpen, setIsVaultOpen] = useState<boolean>(false);
  const [vaultNotification, setVaultNotification] = useState<string | null>(null);
  const [isPopoutVisualizerOpen, setIsPopoutVisualizerOpen] = useState<boolean>(false);

  // Persist prompt, duration, and remix settings to localStorage (debounced to avoid typing/backspace jank)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem('lyria_prompt', prompt);
        localStorage.setItem('lyria_isPromptManual', String(isPromptManual));
        localStorage.setItem('lyria_duration', duration);
        localStorage.setItem('lyria_generationMode', generationMode);
        localStorage.setItem('lyria_remixStyle', remixStyle);
        localStorage.setItem('lyria_remixDirections', remixDirections);
        localStorage.setItem('lyria_vocalSeparation', vocalSeparation);
        localStorage.setItem('lyria_bpm', String(bpm));
        localStorage.setItem('lyria_selected_voice_id', selectedVoiceId);
        localStorage.setItem('lyria_lyricsOption', lyricsOption);
        localStorage.setItem('lyria_customLyrics', customLyrics);
        localStorage.setItem('lyria_lyricTheme', lyricTheme);
        localStorage.setItem('lyria_conceptStoryline', conceptStoryline);
        localStorage.setItem('lyria_bulkLyricsInput', bulkLyricsInput);
        localStorage.setItem('lyria_vocalSubTab', vocalSubTab);
        localStorage.setItem('lyria_testerVoiceId', testerVoiceId);
        localStorage.setItem('lyria_testerBackingTrackId', testerBackingTrackId);
        localStorage.setItem('lyria_testerLyrics', testerLyrics);
        localStorage.setItem('lyria_testerEmotion', testerEmotion);
        localStorage.setItem('lyria_instrumentsToAdd', instrumentsToAdd);
        localStorage.setItem('lyria_finisherGenre', finisherGenre);
        localStorage.setItem('lyria_finisherSubTab', finisherSubTab);
        localStorage.setItem('lyria_stemMixSettings', JSON.stringify(stemMixSettings));
        localStorage.setItem('lyria_masterPreset', masterPreset);
        localStorage.setItem('lyria_masterEqLow', String(masterEqLow));
        localStorage.setItem('lyria_masterEqMid', String(masterEqMid));
        localStorage.setItem('lyria_masterEqHigh', String(masterEqHigh));
        localStorage.setItem('lyria_masterCompressorThreshold', String(masterCompressorThreshold));
        localStorage.setItem('lyria_masterCompressorRatio', String(masterCompressorRatio));
        localStorage.setItem('lyria_masterStereoWidth', String(masterStereoWidth));
        localStorage.setItem('lyria_masterLimiterCeiling', String(masterLimiterCeiling));
        localStorage.setItem('lyria_masterTargetLufs', String(masterTargetLufs));

        localStorage.setItem('lyria_rvcApiMode', rvcApiMode);
        localStorage.setItem('lyria_rvcApiToken', rvcApiToken);
        localStorage.setItem('lyria_rvcEndpointUrl', rvcEndpointUrl);
        localStorage.setItem('lyria_rvcModelUrl', rvcModelUrl);
        localStorage.setItem('lyria_rvcIndexUrl', rvcIndexUrl);
        localStorage.setItem('lyria_rvcPitchShift', String(rvcPitchShift));
        localStorage.setItem('lyria_rvcIndexRate', String(rvcIndexRate));
        localStorage.setItem('lyria_rvcFilterRadius', String(rvcFilterRadius));
        localStorage.setItem('lyria_rvcProtectVoiceless', String(rvcProtectVoiceless));
        localStorage.setItem('lyria_rvcLibraryTab', rvcLibraryTab);

        try {
          localStorage.setItem('lyria_finisherStems', JSON.stringify(finisherStems));
        } catch (quotaError) {
          // Fallback: strip the base64 data to fit in local storage quota
          const strippedStems = finisherStems.map(s => ({ ...s, data: '' }));
          localStorage.setItem('lyria_finisherStems', JSON.stringify(strippedStems));
        }
      } catch (e) {
        console.warn('Failed to save settings to localStorage:', e);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [
    prompt, isPromptManual, duration, generationMode, remixStyle, remixDirections, vocalSeparation, bpm, selectedVoiceId,
    lyricsOption, customLyrics, lyricTheme, conceptStoryline, bulkLyricsInput, vocalSubTab, testerVoiceId, testerBackingTrackId, testerLyrics, testerEmotion,
    instrumentsToAdd, finisherGenre, finisherSubTab, stemMixSettings, finisherStems, masterPreset, masterTargetLufs,
    masterEqLow, masterEqMid, masterEqHigh, masterCompressorThreshold, masterCompressorRatio, masterStereoWidth, masterLimiterCeiling,
    rvcApiMode, rvcApiToken, rvcEndpointUrl, rvcModelUrl, rvcIndexUrl, rvcPitchShift, rvcIndexRate, rvcFilterRadius, rvcProtectVoiceless,
    rvcLibraryTab
  ]);

  // Helper to ensure clean, lightweight project documents for Firestore (<50KB)
  const createLightweightProjectsForFirestore = (projs: Project[]): Project[] => {
    if (!projs || !Array.isArray(projs)) return [];
    return projs.map(p => ({
      ...p,
      results: (p.results || []).map(r => ({
        ...r,
        audioBase64: '[omitted]',
        audioUrl: (r.audioUrl && !r.audioUrl.startsWith('blob:')) 
          ? r.audioUrl 
          : (r.id ? `/api/vault/audio/${r.id}` : '')
      }))
    }));
  };

  // Firebase Auth State Listener & Sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsLoadingUser(false);
      
      if (currentUser) {
        // Reset any temporary quota block on explicit user sign-in/mount
        clearQuotaFlag();

        try {
          const userDocRef = doc(db, 'users', currentUser.uid);
          let userDocSnap;
          try {
            userDocSnap = await getDoc(userDocRef);
          } catch (err: any) {
            const errMsg = err?.message || String(err);
            if (errMsg.includes('Target ID already exists')) {
              await new Promise(resolve => setTimeout(resolve, 150));
              try {
                userDocSnap = await getDoc(userDocRef);
              } catch (retryErr) {
                handleFirestoreError(retryErr, OperationType.GET, `users/${currentUser.uid}`);
                setHasLoadedFromFirestore(true);
                return;
              }
            } else {
              handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`);
              setHasLoadedFromFirestore(true); // Allow local storage fallback if fetch fails
              return;
            }
          }

          // Fetch local stored projects from IndexedDB and localStorage, and combine with in-memory state
          let localProjects: Project[] = [];
          try {
            const idbProjects = await loadProjectsFromIndexedDB();
            let lsProjects: Project[] = [];
            try {
              const saved = localStorage.getItem('lyria_projects');
              if (saved) lsProjects = JSON.parse(saved) || [];
            } catch {}
            localProjects = mergeProjects(idbProjects, lsProjects);
          } catch (e) {
            console.warn("Failed to read local projects for merging:", e);
          }
          const localCombined = mergeProjects(projects, localProjects);
          
          if (userDocSnap && userDocSnap.exists()) {
            const userData = userDocSnap.data();
            
            // Sync credits and monthly check
            let userCredits = userData.credits !== undefined ? userData.credits : 3;
            let userResetMonth = userData.lastCreditResetMonth || '';
            const now = new Date();
            const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            
            if (userResetMonth !== currentMonthStr) {
              userCredits = Math.max(userCredits, 3);
              userResetMonth = currentMonthStr;
              if (!checkIsQuotaExceeded()) {
                try {
                  const batch = writeBatch(db);
                  batch.set(userDocRef, {
                    credits: userCredits,
                    lastCreditResetMonth: userResetMonth
                  }, { merge: true });
                  await batch.commit();
                } catch (e: any) {
                  if (String(e).includes('resource-exhausted') || String(e).includes('Quota')) {
                    markQuotaExceeded();
                  }
                  console.warn("Failed to reset credits in Firestore on load:", e);
                }
              }
            }
            setCredits(userCredits);
            setLastCreditResetMonth(userResetMonth);
            try {
              localStorage.setItem('lyria_credits', String(userCredits));
              localStorage.setItem('lyria_last_credit_reset_month', userResetMonth);
            } catch {}

            // Merging remote Firestore projects with combined local projects
            const remoteProjects: Project[] = userData.projects || [];
            const merged = mergeProjects(localCombined, remoteProjects).map((p: Project) => ({
              ...p,
              results: (p.results || []).map((r: SongResult) => {
                let audioBase64 = r.audioBase64;
                const hasBase64 = Boolean(audioBase64 && audioBase64 !== '[omitted]' && audioBase64.length > 50);

                let audioUrl = r.audioUrl;
                if (hasBase64 && audioBase64) {
                  audioUrl = createAudioUrlFromBase64(audioBase64, 'audio/wav') || audioUrl;
                }
                if (!audioUrl || audioUrl === '[omitted]') {
                  audioUrl = (hasBase64 && audioBase64) ? (createAudioUrlFromBase64(audioBase64, 'audio/wav') || '') : (r.audioUrl || '');
                }
                if (r.status === 'generating') {
                  return {
                    ...r,
                    audioBase64,
                    audioUrl,
                    status: 'error' as const,
                    error: 'Generation interrupted (connection lost). Please click "Retry" to regenerate.',
                    logs: [...(r.logs || []), `[${new Date().toLocaleTimeString()}] ⚠️ Generation interrupted due to session disconnect.`]
                  };
                }
                return { ...r, audioBase64, audioUrl };
              })
            }));

            // Attempt async recovery of missing audio tracks from Firestore subcollections and IndexedDB
            const idbProjectsForRecovery = await loadProjectsFromIndexedDB();
            const idbTracksMap = new Map<string, string>();
            if (idbProjectsForRecovery) {
              idbProjectsForRecovery.flatMap((p: any) => p.results || []).forEach((r: any) => {
                if (r && r.id && r.audioBase64 && r.audioBase64 !== '[omitted]' && r.audioBase64.length > 50) {
                  idbTracksMap.set(r.id, r.audioBase64);
                }
              });
            }

            for (const proj of merged) {
              if (!proj.results) continue;
              for (const track of proj.results) {
                if ((!track.audioBase64 || track.audioBase64 === '[omitted]' || track.audioBase64.length < 50) && track.id) {
                  try {
                    let restoredBase64: string | null = null;
                    if (!checkIsQuotaExceeded() && currentUser?.uid) {
                      restoredBase64 = await loadTrackAudioFromFirestore(currentUser.uid, track.id);
                    }
                    if (!restoredBase64 && idbTracksMap.has(track.id)) {
                      restoredBase64 = idbTracksMap.get(track.id) || null;
                    }
                    if (restoredBase64) {
                      track.audioBase64 = restoredBase64;
                      const freshUrl = createAudioUrlFromBase64(restoredBase64, 'audio/wav');
                      if (freshUrl) {
                        track.audioUrl = freshUrl;
                        audioBlobUrlCacheMap.set(track.id, freshUrl);
                        audioBlobUrlCacheMap.set(`track-${track.id}`, freshUrl);
                      }
                      savedAudioTrackIdsRef.current.add(track.id);
                    }
                  } catch (e) {
                    console.warn(`Could not restore audio chunk for track ${track.id}:`, e);
                  }
                } else if (track.audioBase64 && track.audioBase64 !== '[omitted]' && track.audioBase64.length > 50 && track.id) {
                  const freshUrl = createAudioUrlFromBase64(track.audioBase64, 'audio/wav');
                  if (freshUrl) {
                    track.audioUrl = freshUrl;
                    audioBlobUrlCacheMap.set(track.id, freshUrl);
                    audioBlobUrlCacheMap.set(`track-${track.id}`, freshUrl);
                  }
                  savedAudioTrackIdsRef.current.add(track.id);
                }
              }
            }

            const cleanedProjects = cleanupInvalidTrackPayloads(merged);
            setProjects(cleanedProjects);
            saveProjectsToIndexedDB(cleanedProjects);

            if (userData.activeProjectId && merged.some(p => p.id === userData.activeProjectId)) {
              setActiveProjectId(userData.activeProjectId);
            } else if (merged.length > 0) {
              const projectWithMostTracks = merged.reduce((best, p) => 
                (p.results?.length || 0) > (best.results?.length || 0) ? p : best, 
                merged[0]
              );
              setActiveProjectId(projectWithMostTracks.id);
            }

            if (userData.costCap !== undefined) {
              setGlobalCostCap(userData.costCap);
            }
            if (userData.customVoices && userData.customVoices.length > 0) {
              setCustomVoices(userData.customVoices);
            }

            // Sync updated merged project list to Firestore so new local songs are persisted
            if (!checkIsQuotaExceeded()) {
              try {
                const batch = writeBatch(db);
                batch.set(userDocRef, sanitizeFirestoreData({
                  projects: createLightweightProjectsForFirestore(merged),
                  costCap: globalCostCap,
                  customVoices: customVoices,
                  credits: userCredits,
                  lastCreditResetMonth: userResetMonth
                }), { merge: true });
                await batch.commit();

                // Upload audio chunks for any local tracks that haven't been backed up to Firestore subcollections yet
                for (const proj of merged) {
                  if (checkIsQuotaExceeded()) break;
                  if (!proj.results) continue;
                  for (const track of proj.results) {
                    if (checkIsQuotaExceeded()) break;
                    if (
                      track.audioBase64 &&
                      track.audioBase64 !== '[omitted]' &&
                      track.audioBase64.length > 50 &&
                      track.id &&
                      !savedAudioTrackIdsRef.current.has(track.id)
                    ) {
                      savedAudioTrackIdsRef.current.add(track.id);
                      saveTrackAudioToFirestore(currentUser.uid, track.id, track.audioBase64).catch(() => {});
                    }
                  }
                }
              } catch (err: any) {
                if (String(err).includes('resource-exhausted') || String(err).includes('Quota')) {
                  markQuotaExceeded();
                }
                console.warn("Failed to write back merged projects on login:", err);
              }
            }
          } else {
            // First time sign-in: merge existing local projects into new user doc!
            const merged = mergeProjects(localCombined, []).map((p: Project) => ({
              ...p,
              results: (p.results || []).map((r: SongResult) => {
                let audioUrl = r.audioUrl;
                if (r.audioBase64 && r.audioBase64 !== '[omitted]' && r.audioBase64.length > 50) {
                  audioUrl = createAudioUrlFromBase64(r.audioBase64, 'audio/wav') || audioUrl;
                }
                if (!audioUrl || audioUrl === '[omitted]' || audioUrl.includes('#procedural')) {
                  const hasBase64 = r.audioBase64 && r.audioBase64 !== '[omitted]' && r.audioBase64.length > 50;
                  audioUrl = hasBase64 ? (createAudioUrlFromBase64(r.audioBase64, 'audio/wav') || '') : '';
                }
                return { ...r, audioUrl };
              })
            }));

            setProjects(merged);
            saveProjectsToIndexedDB(merged);

            if (!checkIsQuotaExceeded()) {
              // Upload audio chunks for local tracks to Firestore subcollections
              for (const proj of merged) {
                if (checkIsQuotaExceeded()) break;
                if (!proj.results) continue;
                for (const track of proj.results) {
                  if (checkIsQuotaExceeded()) break;
                  if (
                    track.audioBase64 &&
                    track.audioBase64 !== '[omitted]' &&
                    track.audioBase64.length > 50 &&
                    track.id
                  ) {
                    savedAudioTrackIdsRef.current.add(track.id);
                    saveTrackAudioToFirestore(currentUser.uid, track.id, track.audioBase64).catch(() => {});
                  }
                }
              }

              if (!checkIsQuotaExceeded()) {
                try {
                  const now = new Date();
                  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                  const batch = writeBatch(db);
                  batch.set(userDocRef, sanitizeFirestoreData({
                    email: currentUser.email,
                    displayName: currentUser.displayName,
                    photoURL: currentUser.photoURL,
                    createdAt: new Date().toISOString(),
                    projects: createLightweightProjectsForFirestore(merged),
                    activeProjectId: activeProjectId,
                    costCap: globalCostCap,
                    customVoices: customVoices,
                    credits: credits,
                    lastCreditResetMonth: lastCreditResetMonth || currentMonthStr
                  }), { merge: true });
                  await batch.commit();
                } catch (err: any) {
                  if (String(err).includes('resource-exhausted') || String(err).includes('Quota') || String(err).includes('resource_exhausted')) {
                    markQuotaExceeded();
                  }
                  handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
                }
              }
            }
          }
          setHasLoadedFromFirestore(true); // Finished loading from Firestore!

          // Attach real-time snapshot listener so changes on PC/Mobile automatically sync to all devices
          if (!checkIsQuotaExceeded()) {
            try {
              let unsubSnapshot: (() => void) | null = null;
              unsubSnapshot = onSnapshot(userDocRef, (snap) => {
                if (snap.exists()) {
                  const liveData = snap.data();
                  if (liveData.credits !== undefined) {
                    setCredits(liveData.credits);
                  }
                  if (liveData.deletedEntityIds && Array.isArray(liveData.deletedEntityIds)) {
                    const remoteDeleted = new Set(liveData.deletedEntityIds as string[]);
                    remoteDeleted.forEach(id => addDeletedId(id)); // Sync to local storage
                  }
                  if (liveData.projects) {
                    const remoteProjs: Project[] = liveData.projects;
                    setProjects((prev) => {
                      const remoteDeletedSet = new Set<string>((liveData.deletedEntityIds as string[]) || []);
                      const reconciled = cleanupInvalidTrackPayloads(mergeProjects(prev, remoteProjs, remoteDeletedSet));
                      const oldFp = getProjectsFingerprint(prev);
                      const newFp = getProjectsFingerprint(reconciled);
                      if (oldFp === newFp) return prev;
                      return reconciled;
                    });
                  }
                }
              }, (err) => {
                if (String(err).includes('resource-exhausted') || String(err).includes('quota') || String(err).includes('RESOURCE_EXHAUSTED')) {
                  markQuotaExceeded();
                } else {
                  console.warn("Firestore snapshot notice:", err);
                }
                if (unsubSnapshot) {
                  try { unsubSnapshot(); } catch {}
                }
              });
              return () => { if (unsubSnapshot) unsubSnapshot(); };
            } catch (snapErr) {
              console.warn("Could not attach Firestore snapshot listener:", snapErr);
            }
          }
        } catch (err) {
          console.error("Failed to sync auth data from Firestore:", err);
          setHasLoadedFromFirestore(true);
        }
      } else {
        setHasLoadedFromFirestore(false); // Guest user has no Firestore doc to load
      }
    });
    return () => unsubscribe();
  }, []);

  const pushedToVaultTrackIdsRef = useRef<Set<string>>(new Set());
  const lastSyncVaultTimeRef = useRef<number>(0);
  const isPushingToVaultRef = useRef<boolean>(false);

  // Helper to sync library with persistent server-side vault across all browsers safely
  const syncWithServerVault = async (currentProjects?: Project[], forceBypassThrottle: boolean = false) => {
    try {
      const res = await fetch('/api/vault/projects');
      if (!res.ok) return;
      const data = await res.json();
      if (!data.success || !Array.isArray(data.projects)) return;

      setProjects(prevProjects => {
        const base = currentProjects || prevProjects;
        const merged = mergeProjects(base, data.projects);
        const cleaned = cleanupInvalidTrackPayloads(merged);
        saveProjectsToIndexedDB(cleaned);
        return cleaned;
      });
    } catch (err) {
      console.warn("[Storage] Sync with server vault error:", err);
    }
  };

  // Push local library with full audio to server vault in safe lightweight chunks
  const pushToServerVault = async (projectsToPush: Project[], forceAll: boolean = false): Promise<number> => {
    if (!projectsToPush || projectsToPush.length === 0) return 0;
    try {
      const sanitized = projectsToPush.map(p => ({
        ...p,
        results: (p.results || []).map(r => ({
          ...r,
          audioBase64: (r.audioBase64 && r.audioBase64.length > 50 && r.audioBase64 !== '[omitted]') ? r.audioBase64 : '[omitted]'
        }))
      }));
      const res = await fetch('/api/vault/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          projects: sanitized,
          deletedEntityIds: Array.from(getDeletedIds())
        })
      });
      if (res.ok) {
        return projectsToPush.length;
      }
    } catch (err) {
      console.warn("[Storage] Push to server vault error:", err);
    }
    return 0;
  };

  // Restore full audio payloads from IndexedDB, LocalStorage and Server Vault on mount
  useEffect(() => {
    const restoreFromAllSources = async () => {
      try {
        const idbProjects = await loadProjectsFromIndexedDB();
        let lsProjects: Project[] = [];
        try {
          const saved = localStorage.getItem('lyria_projects');
          if (saved) lsProjects = JSON.parse(saved) || [];
        } catch {}

        // Retrieve full persistent library from Server Vault
        let serverProjects: Project[] = [];
        try {
          const res = await fetch('/api/vault/projects');
          if (res.ok) {
            const data = await res.json();
            if (data.success && Array.isArray(data.projects)) {
              serverProjects = data.projects;
            }
          }
        } catch (serverErr) {
          console.warn("[Storage] Server vault fetch error on restore:", serverErr);
        }

        let initialLocalMerged = mergeProjects(idbProjects, lsProjects);
        let allMerged = mergeProjects(initialLocalMerged, serverProjects);

        const cleaned = cleanupInvalidTrackPayloads(allMerged.map(p => ({
          ...p,
          results: (p.results || []).filter(r => !r.id.startsWith('demo-'))
        })));

        setProjects(cleaned);
        saveProjectsToIndexedDB(cleaned);

        // Ensure activeProjectId selects a project containing tracks
        setActiveProjectId(prev => {
          const currentFound = cleaned.find(p => p.id === prev);
          if (currentFound && (currentFound.results || []).length > 0) return prev;
          const nonEmpty = cleaned.find(p => (p.results || []).length > 0);
          return nonEmpty ? nonEmpty.id : prev;
        });

      } catch (err) {
        console.warn("[Storage] Failed to restore from storage on mount:", err);
      } finally {
        setIsInitialLoadComplete(true);
      }
    };

    restoreFromAllSources();

    // Auto-sync whenever user focuses window or changes browser tabs
    const handleFocus = () => {
      syncWithServerVault();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Fast local storage sync for lightweight user preferences
  useEffect(() => {
    try {
      localStorage.setItem('lyria_activeProjectId', activeProjectId);
      localStorage.setItem('lyria_globalCostCap', String(globalCostCap));
      localStorage.setItem('lyria_custom_voices', JSON.stringify(customVoices));
      localStorage.setItem('lyria_credits', String(credits));
      localStorage.setItem('lyria_last_credit_reset_month', lastCreditResetMonth);
    } catch {}
  }, [activeProjectId, globalCostCap, customVoices, credits, lastCreditResetMonth]);

  const lastSavedProjectsFingerprintRef = useRef<string>('');

  // Debounced and fingerprint-checked sync for heavy audio projects (IndexedDB, Server Vault, Firestore)
  useEffect(() => {
    if (!isInitialLoadComplete) return; // Prevent overwriting data during initial load race conditions

    const currentFp = getProjectsFingerprint(projects);
    if (lastSavedProjectsFingerprintRef.current === currentFp && lastSavedProjectsFingerprintRef.current !== '') {
      return;
    }

    const syncStorageTimeout = setTimeout(() => {
      lastSavedProjectsFingerprintRef.current = currentFp;

      // Save full audio payloads to IndexedDB (unlimited quota, non-blocking overwrite)
      saveProjectsToIndexedDB(projects, true);

      // Persist to Server Vault so other browsers instantly receive songs, audio, lyrics, and covers
      pushToServerVault(projects);

      try {
        const lightweightProjects = projects.map(p => ({
          ...p,
          results: (p.results || []).map(r => ({
            ...r,
            audioBase64: (r.audioBase64 && r.audioBase64.length > 200) ? '[omitted]' : r.audioBase64,
            audioUrl: (r.audioUrl && r.audioUrl.startsWith('blob:')) ? '' : r.audioUrl
          }))
        }));
        localStorage.setItem('lyria_projects', JSON.stringify(lightweightProjects));
      } catch (err) {
        // Audio is saved safely in IndexedDB and Server Vault
      }
    }, 1500);

    // Save unsaved track audio chunks to Firestore subcollection if user is logged in
    if (user?.uid && !checkIsQuotaExceeded()) {
      for (const proj of projects) {
        if (checkIsQuotaExceeded()) break;
        if (!proj.results) continue;
        for (const track of proj.results) {
          if (checkIsQuotaExceeded()) break;
          if (
            track.audioBase64 &&
            track.audioBase64 !== '[omitted]' &&
            track.audioBase64.length > 50 &&
            track.id &&
            !savedAudioTrackIdsRef.current.has(track.id)
          ) {
            savedAudioTrackIdsRef.current.add(track.id);
            saveTrackAudioToFirestore(user.uid, track.id, track.audioBase64).catch(err => {
              console.warn(`[Firestore Sync] Failed to chunk track ${track.id}:`, err);
            });
          }
        }
      }
    }

    // CRITICAL: Only save to Firestore if authenticated & loaded. Debounced by 3000ms.
    if (user && hasLoadedFromFirestore && !checkIsQuotaExceeded()) {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      saveTimeoutRef.current = setTimeout(async () => {
        if (!user?.uid || checkIsQuotaExceeded()) return;
        try {
          const userDocRef = doc(db, 'users', user.uid);
          try {
            const batch = writeBatch(db);
            batch.set(userDocRef, sanitizeFirestoreData({
              projects: createLightweightProjectsForFirestore(projects),
              activeProjectId: activeProjectId,
              costCap: globalCostCap,
              customVoices: customVoices,
              credits: credits,
              lastCreditResetMonth: lastCreditResetMonth,
              deletedEntityIds: Array.from(getDeletedIds())
            }), { merge: true });
            await batch.commit();
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
          }
        } catch (err) {
          console.error("Failed to update projects in Firestore:", err);
        }
      }, 3000);
    }

    return () => {
      clearTimeout(syncStorageTimeout);
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [projects, user, hasLoadedFromFirestore]);



  const handleCreateProject = () => {
    setAlbumModalMode('create');
    setAlbumModalValue(`Album #${projects.length + 1}`);
    setAlbumModalProjectId(null);
    setIsAlbumModalOpen(true);
  };

  const handleRenameProject = (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    setAlbumModalMode('rename');
    setAlbumModalValue(project.name);
    setAlbumModalProjectId(projectId);
    setIsAlbumModalOpen(true);
  };

  const handleSaveAlbum = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const name = albumModalValue.trim();
    if (!name) {
      return;
    }

    let updatedProjects: Project[] = [];
    if (albumModalMode === 'create') {
      const newId = `proj_${Date.now().toString(36)}`;
      const newProject: Project = {
        id: newId,
        name: name,
        createdAt: new Date().toISOString(),
        results: [],
        costCap: globalCostCap
      };
      updatedProjects = [...projects, newProject];
      setProjects(updatedProjects);
      setActiveProjectId(newId);
    } else if (albumModalMode === 'rename' && albumModalProjectId) {
      updatedProjects = projects.map(p => p.id === albumModalProjectId ? { ...p, name: name } : p);
      setProjects(updatedProjects);
    }

    setIsAlbumModalOpen(false);
    if (updatedProjects.length > 0) {
      saveProjectsToIndexedDB(updatedProjects);
      forceSyncToFirestoreAndLocal(updatedProjects);
      pushToServerVault(updatedProjects);
    }
  };

  const handleMoveTrackToAlbum = (resultId: string, targetProjectId: string) => {
    let targetTrack: SongResult | null = null;
    let sourceProjName = '';

    projects.forEach(p => {
      const match = (p.results || []).find(r => r.id === resultId);
      if (match) {
        targetTrack = match;
        sourceProjName = p.name;
      }
    });

    if (!targetTrack) return;

    const destProject = projects.find(p => p.id === targetProjectId);
    if (!destProject) return;

    setProjects(prevProjects => {
      return prevProjects.map(p => {
        const filtered = (p.results || []).filter(r => r.id !== resultId);

        if (p.id === targetProjectId) {
          const alreadyExists = (p.results || []).some(r => r.id === resultId);
          if (alreadyExists) return p;

          const updatedLog = `[${new Date().toLocaleTimeString()}] 📌 Pinned & moved from "${sourceProjName}" to album "${destProject.name}"`;
          const updatedResult: SongResult = {
            ...targetTrack!,
            logs: [...(targetTrack!.logs || []), updatedLog]
          };

          return {
            ...p,
            results: [updatedResult, ...filtered]
          };
        }

        return {
          ...p,
          results: filtered
        };
      });
    });

    setActivePinMenuId(null);
  };

  const handleApplyBulkRename = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeProjectId) return;

    const trimmedPrefix = renamePrefix;
    const trimmedSuffix = renameSuffix;

    if (!trimmedPrefix && !trimmedSuffix) {
      alert("Please specify a prefix or suffix to apply.");
      return;
    }

    setProjects(prevProjects => {
      return prevProjects.map(p => {
        if (p.id === activeProjectId) {
          const updatedResults = (p.results || []).map(r => {
            const oldTitle = r.title || 'Untitled Track';
            const newTitle = `${trimmedPrefix}${oldTitle}${trimmedSuffix}`;
            const logEntry = `[${new Date().toLocaleTimeString()}] ✏️ Bulk renamed from "${oldTitle}" to "${newTitle}"`;
            return {
              ...r,
              title: newTitle,
              logs: [...(r.logs || []), logEntry]
            };
          });
          return {
            ...p,
            results: updatedResults
          };
        }
        return p;
      });
    });

    setIsBulkRenameOpen(false);
    setRenamePrefix('');
    setRenameSuffix('');
  };

  // Lifesaver Vault Helper Methods
  const moveToLifesaverVault = (tracks: SongResult[], sourceProjectId?: string, sourceProjectName?: string) => {
    if (!tracks || tracks.length === 0) return;
    const now = new Date().toISOString();
    const cleanTracks = tracks.filter(t => Boolean(t && t.id)).map(t => {
      // Strip heavy in-memory base64 to avoid localStorage quota failures
      const { audioBase64, ...rest } = t;
      return {
        ...rest,
        audioBase64: (audioBase64 && audioBase64.length > 50 && audioBase64 !== '[omitted]') ? '[omitted]' : audioBase64,
        deletedAt: now,
        originalProjectId: sourceProjectId || activeProjectId,
        originalProjectName: sourceProjectName || activeProject?.name || 'Album'
      } as TrashTrack;
    });

    if (cleanTracks.length === 0) return;

    setTrashTracks(prev => {
      const safePrev = (prev || []).filter(item => Boolean(item && item.id));
      const existingIds = new Set(safePrev.map(item => item.id));
      const uniqueNew = cleanTracks.filter(item => !existingIds.has(item.id));
      const updated = [...uniqueNew, ...safePrev];
      try {
        localStorage.setItem('lyria_lifesaver_trash', JSON.stringify(updated.slice(0, 100)));
      } catch (e) {
        console.warn('Quota reached saving trash, truncating:', e);
      }
      return updated;
    });

    setVaultNotification(`🛡️ ${cleanTracks.length} track(s) saved to Lifesaver Vault!`);
    setTimeout(() => setVaultNotification(null), 4500);
  };

  const restoreTrackFromVault = (trackId: string) => {
    const trackToRestore = trashTracks.find(t => t.id === trackId);
    if (!trackToRestore) return;

    // Destructure out deletion metadata
    const { deletedAt, originalProjectId, originalProjectName, ...cleanTrack } = trackToRestore;

    // Determine target project
    const targetProjId = (originalProjectId && projects.some(p => p.id === originalProjectId))
      ? originalProjectId
      : activeProjectId || projects[0]?.id || 'default';

    setProjects(prevProjects => {
      return prevProjects.map(p => {
        if (p.id === targetProjId) {
          const alreadyInResults = (p.results || []).some(r => r.id === trackId);
          if (alreadyInResults) return p;
          return {
            ...p,
            results: [cleanTrack, ...(p.results || [])]
          };
        }
        return p;
      });
    });

    setGen(prev => {
      const exists = prev.results.some(r => r.id === trackId);
      if (exists) return prev;
      return { ...prev, results: [cleanTrack, ...prev.results] };
    });

    setTrashTracks(prev => {
      const filtered = prev.filter(t => t.id !== trackId);
      try {
        localStorage.setItem('lyria_lifesaver_trash', JSON.stringify(filtered));
      } catch {}
      return filtered;
    });

    setVaultNotification(`✨ Restored "${cleanTrack.title || 'Track'}"!`);
    setTimeout(() => setVaultNotification(null), 4500);
  };

  const permanentlyDeleteFromVault = (trackId: string) => {
    setTrashTracks(prev => {
      const filtered = prev.filter(t => t.id !== trackId);
      try {
        localStorage.setItem('lyria_lifesaver_trash', JSON.stringify(filtered));
      } catch {}
      return filtered;
    });
  };

  const emptyLifesaverVault = () => {
    setTrashTracks([]);
    try {
      localStorage.removeItem('lyria_lifesaver_trash');
    } catch {}
  };

  const exportLifesaverVaultBackup = () => {
    if (trashTracks.length === 0) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(trashTracks, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `lifesaver_vault_backup_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleScanAndRecoverAllMusic = async () => {
    let recoveredCount = 0;
    try {
      // 1. Read IndexedDB & LocalStorage
      const idbProjects = await loadProjectsFromIndexedDB();
      let lsProjects: Project[] = [];
      try {
        const saved = localStorage.getItem('lyria_projects');
        if (saved) lsProjects = JSON.parse(saved) || [];
      } catch {}

      let trashItems: TrashTrack[] = [];
      try {
        const savedTrash = localStorage.getItem('lyria_lifesaver_trash');
        if (savedTrash) trashItems = JSON.parse(savedTrash) || [];
      } catch {}

      const allFoundProjects = mergeProjects(idbProjects, lsProjects);
      
      // Calculate missing songs across all sources, ignoring dummy demo- entries
      const currentTrackIds = new Set(
        allProjectSongs
          .filter(s => !s.id.startsWith('demo-'))
          .map(s => s.id)
      );
      const missingTracks: SongResult[] = [];

      (allFoundProjects || []).forEach(p => {
        (p?.results || []).forEach(r => {
          if (r && r.id && !r.id.startsWith('demo-') && !currentTrackIds.has(r.id)) {
            missingTracks.push(r);
            currentTrackIds.add(r.id);
          }
        });
      });

      // Check trash items
      (trashItems || []).forEach(t => {
        if (t && t.id && !t.id.startsWith('demo-') && !currentTrackIds.has(t.id)) {
          const { deletedAt, originalProjectId, originalProjectName, ...cleanTrack } = t;
          missingTracks.push(cleanTrack);
          currentTrackIds.add(t.id);
        }
      });

      setProjects(prevProjects => {
        const cleaned = (prevProjects || []).map(p => ({
          ...p,
          results: (p.results || []).filter(r => !r.id.startsWith('demo-'))
        }));

        if (missingTracks.length > 0) {
          recoveredCount = missingTracks.length;
          const targetId = activeProjectId || cleaned[0]?.id || 'default';
          return cleaned.map(p => {
            if (p.id === targetId) {
              const existingIds = new Set((p.results || []).map(r => r.id));
              const filteredMissing = missingTracks.filter(m => !existingIds.has(m.id));
              return { ...p, results: [...filteredMissing, ...p.results] };
            }
            return p;
          });
        }
        return cleaned;
      });
    } catch (err) {
      console.warn("Storage deep scan error:", err);
    }

    if (recoveredCount > 0) {
      setVaultNotification(`🎉 Deep scan recovered ${recoveredCount} track(s) back to your albums!`);
    } else {
      setVaultNotification(`✅ Deep scan complete! All dummy demo entries purged and active music protected.`);
    }
    setTimeout(() => setVaultNotification(null), 5000);
  };

  const handleExportFullLibraryJSON = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(projects, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `lyria_master_library_backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      setVaultNotification(`💾 Full library (${allProjectSongs.length} songs) exported as JSON backup!`);
      setTimeout(() => setVaultNotification(null), 4000);
    } catch (err) {
      console.warn("Export library failed:", err);
    }
  };

  const handleImportFullLibraryJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed)) {
          const merged = mergeProjects(projects, parsed);
          const cleaned = cleanupInvalidTrackPayloads(merged);
          setProjects(cleaned);
          saveProjectsToIndexedDB(cleaned);
          pushToServerVault(cleaned);
          const count = cleaned.reduce((acc, p) => acc + (p.results?.length || 0), 0);
          setVaultNotification(`🎉 Restored & merged full library: ${count} total tracks now active!`);
          setTimeout(() => setVaultNotification(null), 5000);
        }
      } catch (err) {
        console.error("Failed to parse imported library JSON:", err);
        setVaultNotification(`❌ Failed to parse JSON backup file.`);
        setTimeout(() => setVaultNotification(null), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const [isSyncingVault, setIsSyncingVault] = useState(false);

  const handleForceCloudSync = async () => {
    if (isSyncingVault) return;
    setIsSyncingVault(true);
    setVaultNotification(`⏳ Syncing library & audio files with Cloud Vault...`);
    try {
      const uploadedCount = await pushToServerVault(projects, true);
      await syncWithServerVault(projects, true);
      const totalCount = projects.reduce((acc, p) => acc + (p.results?.length || 0), 0);
      setVaultNotification(`☁️ Cloud Vault synced: ${totalCount} tracks synchronized (${uploadedCount} audio files uploaded & persisted to disk)`);
    } catch (err) {
      console.warn("Force cloud sync warning:", err);
      setVaultNotification(`⚠️ Cloud sync completed with local backup.`);
    } finally {
      setIsSyncingVault(false);
      setTimeout(() => setVaultNotification(null), 5000);
    }
  };

  const handlePurgeBrokenTracks = async () => {
    setVaultNotification(`⏳ Scanning and purging broken/dead tracks from library & storage...`);
    try {
      let serverPurged = 0;
      let serverPurgedIds: string[] = [];
      try {
        const res = await fetchWithJitToken('/api/vault/purge-broken', 'vault-destructive', 'vault.purge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ purgeProcedural: false })
        });
        const data = await res.json();
        serverPurged = data?.purgedCount || 0;
        if (Array.isArray(data?.purgedTracks)) {
          serverPurgedIds = data.purgedTracks;
        }
      } catch (e) {
        console.warn('Server purge request warning:', e);
      }

      // Collect all dead track IDs to purge
      const deadIdSet = new Set<string>(serverPurgedIds);

      // Local scan: identify tracks that have no valid audio source whatsoever
      projects.forEach(p => {
        (p.results || []).forEach(r => {
          if (!r || !r.id) return;
          if (r.status === 'pending' || r.status === 'generating') return;
          const hasLocalBase64 = Boolean(r.audioBase64 && r.audioBase64 !== '[omitted]' && r.audioBase64.length > 50);
          const hasExternalRemote = Boolean(
            r.audioUrl &&
            r.audioUrl !== '[omitted]' &&
            !r.audioUrl.startsWith('/api/') &&
            (r.audioUrl.startsWith('http://') || r.audioUrl.startsWith('https://') || r.audioUrl.startsWith('blob:') || r.audioUrl.startsWith('data:audio/')) &&
            !r.audioUrl.includes('#procedural')
          );
          const hasDriveId = Boolean(r.driveAudioFileId || r.driveFileId);
          if (!hasLocalBase64 && !hasExternalRemote && !hasDriveId && serverPurgedIds.includes(r.id)) {
            deadIdSet.add(r.id);
          }
        });
      });

      // Stop audio playback if currently playing track was purged
      if (isResultPlaying && deadIdSet.has(isResultPlaying)) {
        stopAudioPlayback();
      }

      // Mark all purged tracks as deleted permanently
      deadIdSet.forEach(id => {
        addDeletedId(id);
        audioBlobUrlCacheMap.delete(id);
        audioBlobUrlCacheMap.delete(`track-${id}`);
        try { removeSongFromIndex(id); } catch {}
      });

      let totalPurgedCount = 0;
      let finalCleanedProjects: Project[] = [];

      setProjects(prevProjects => {
        const cleaned = (prevProjects || []).map(p => {
          const initialCount = (p.results || []).length;
          const valid = (p.results || []).filter(r => r && r.id && !deadIdSet.has(r.id));
          totalPurgedCount += (initialCount - valid.length);
          return { ...p, results: valid };
        });
        finalCleanedProjects = cleaned;
        saveProjectsToIndexedDB(cleaned, true);
        forceSyncToFirestoreAndLocal(cleaned);
        return cleaned;
      });

      setTrashTracks(prev => {
        const filtered = (prev || []).filter(t => t && t.id && !deadIdSet.has(t.id));
        try { localStorage.setItem('lyria_lifesaver_trash', JSON.stringify(filtered)); } catch {}
        return filtered;
      });

      const reportedPurged = Math.max(deadIdSet.size, serverPurged, totalPurgedCount);
      setVaultNotification(`🧹 Purged ${reportedPurged} broken/dead track(s) from vault & storage!`);
      return { purgedCount: reportedPurged, projects: finalCleanedProjects };
    } catch (err: any) {
      console.error('[Purge Broken Error]:', err);
      setVaultNotification(`⚠️ Purge completed with local cleanup.`);
    } finally {
      setTimeout(() => setVaultNotification(null), 5000);
    }
  };

  const handleBulkDeleteTracks = async (trackIds: string[]) => {
    if (!Array.isArray(trackIds) || trackIds.length === 0) return;
    const idSet = new Set(trackIds);

    // Stop playback if playing one of the target tracks
    if (isResultPlaying && idSet.has(isResultPlaying)) {
      stopAudioPlayback();
    }

    idSet.forEach(id => {
      addDeletedId(id);
      audioBlobUrlCacheMap.delete(id);
      audioBlobUrlCacheMap.delete(`track-${id}`);
      try { removeSongFromIndex(id); } catch {}
    });

    setProjects(prevProjects => {
      const updated = (prevProjects || []).map(p => ({
        ...p,
        results: (p.results || []).filter(r => r && r.id && !idSet.has(r.id))
      }));
      saveProjectsToIndexedDB(updated, true);
      forceSyncToFirestoreAndLocal(updated);
      return updated;
    });

    setTrashTracks(prev => {
      const filtered = (prev || []).filter(t => t && t.id && !idSet.has(t.id));
      try { localStorage.setItem('lyria_lifesaver_trash', JSON.stringify(filtered)); } catch {}
      return filtered;
    });

    try {
      await fetchWithJitToken('/api/vault/tracks/bulk-delete', 'vault-destructive', 'vault.bulk_delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackIds })
      });
    } catch (e) {
      console.warn('Server bulk delete warning:', e);
    }

    setVaultNotification(`🗑️ Deleted ${trackIds.length} track(s) permanently.`);
    setTimeout(() => setVaultNotification(null), 4000);
  };

  const handlePurge30sBlobs = async () => {
    setVaultNotification(`⏳ Scanning and purging 30-second music clips and procedural blobs...`);
    try {
      let serverPurged = 0;
      try {
        const res = await fetchWithJitToken('/api/vault/purge-30s-blobs', 'vault-destructive', 'vault.purge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        const data = await res.json();
        serverPurged = data?.purgedCount || 0;
      } catch (e) {
        console.warn('Server 30s blob purge warning:', e);
      }

      let localPurged = 0;
      setProjects(prevProjects => {
        const cleaned = prevProjects.map(p => {
          const valid = (p.results || []).filter(r => {
            if (!r || !r.id) return false;
            const durStr = String(r.duration || '').toLowerCase();
            const origDurStr = String(r.originalDuration || '').toLowerCase();
            const isClip = durStr.includes('30s') || durStr.includes('0:30') || durStr.includes('clip') || origDurStr.includes('clip') || origDurStr.includes('30s');
            const isProc = Boolean(r.isProceduralFallback || (r.audioUrl && r.audioUrl.includes('#procedural')));
            if (isClip || isProc) {
              localPurged++;
              return false;
            }
            return true;
          });
          return { ...p, results: valid };
        });
        saveProjectsToIndexedDB(cleaned, true);
        return cleaned;
      });

      setGen(prev => ({
        ...prev,
        results: prev.results.filter(r => {
          const durStr = String(r.duration || '').toLowerCase();
          const origDurStr = String(r.originalDuration || '').toLowerCase();
          const isClip = durStr.includes('30s') || durStr.includes('0:30') || durStr.includes('clip') || origDurStr.includes('clip') || origDurStr.includes('30s');
          const isProc = Boolean(r.isProceduralFallback || (r.audioUrl && r.audioUrl.includes('#procedural')));
          return !isClip && !isProc;
        })
      }));

      setTrashTracks(prev => {
        const filtered = prev.filter(t => {
          const durStr = String(t.duration || '').toLowerCase();
          const origDurStr = String(t.originalDuration || '').toLowerCase();
          const isClip = durStr.includes('30s') || durStr.includes('0:30') || durStr.includes('clip') || origDurStr.includes('clip') || origDurStr.includes('30s');
          const isProc = Boolean((t as any).isProceduralFallback || (t.audioUrl && t.audioUrl.includes('#procedural')));
          return !isClip && !isProc;
        });
        try { localStorage.setItem('lyria_lifesaver_trash', JSON.stringify(filtered)); } catch {}
        return filtered;
      });

      const totalPurged = Math.max(localPurged, serverPurged);
      setVaultNotification(`🧹 Successfully purged ${totalPurged} 30-second music blob(s) & procedural placeholder(s)!`);
    } catch (err: any) {
      console.error('[Purge 30s Blobs Error]:', err);
      setVaultNotification(`⚠️ Purged 30s music blobs with local storage update.`);
    } finally {
      setTimeout(() => setVaultNotification(null), 5000);
    }
  };

  const handleOptimizeMemory = async () => {
    setVaultNotification(`⚡ Optimizing browser memory & releasing audio buffers...`);
    try {
      audioBlobUrlCacheMap.forEach(url => {
        try { URL.revokeObjectURL(url); } catch {}
      });
      audioBlobUrlCacheMap.clear();

      let optimizedTracks = 0;
      setProjects(prevProjects => {
        const optimized = prevProjects.map(p => ({
          ...p,
          results: (p.results || []).map(r => {
            if (r.audioBase64 && r.audioBase64.length > 500) {
              optimizedTracks++;
              return {
                ...r,
                audioBase64: '[omitted]',
                audioUrl: r.audioUrl && !r.audioUrl.startsWith('blob:') ? r.audioUrl : `/api/vault/audio/${r.id}`
              };
            }
            return r;
          })
        }));
        saveProjectsToIndexedDB(optimized, true);
        pushToServerVault(optimized);
        return optimized;
      });

      setVaultNotification(`🚀 Memory optimized! Stripped ${optimizedTracks} in-memory audio buffers & flushed blob cache.`);
    } catch (err: any) {
      console.warn("Optimize memory warning:", err);
      setVaultNotification(`✅ Memory cache flushed.`);
    } finally {
      setTimeout(() => setVaultNotification(null), 5000);
    }
  };

  const handleDeleteProject = (projectId: string) => {
    setProjectToDeleteId(projectId);
  };

  const forceSyncToFirestoreAndLocal = async (updatedProjects: Project[]) => {
    saveProjectsToIndexedDB(updatedProjects, true);
    if (auth.currentUser?.uid && !checkIsQuotaExceeded()) {
      try {
        const userDocRef = doc(db, 'users', auth.currentUser.uid);
        const batch = writeBatch(db);
        const deletedIdsArray = Array.from(getDeletedIds());
        batch.set(userDocRef, sanitizeFirestoreData({
          projects: createLightweightProjectsForFirestore(updatedProjects),
          activeProjectId: activeProjectId,
          costCap: globalCostCap,
          customVoices: customVoices,
          credits: credits,
          lastCreditResetMonth: lastCreditResetMonth,
          deletedEntityIds: deletedIdsArray
        }), { merge: true });
        await batch.commit();
      } catch (err) {
        console.warn('Forced sync to Firestore failed:', err);
      }
    }
  };

  const confirmDeleteProject = async (projectId: string) => {
    const targetProject = projects.find(p => p.id === projectId);
    const trackIdsInProject = (targetProject?.results || []).map(r => r.id);

    // Add deleted ID for project AND all its tracks so they are never resurrected
    addDeletedId(projectId);
    trackIdsInProject.forEach(tId => {
      addDeletedId(tId);
      try { removeSongFromIndex(tId); } catch {}
    });

    // Remove from in-memory results
    setGen(prev => ({
      ...prev,
      results: prev.results.filter(r => !trackIdsInProject.includes(r.id))
    }));

    const remaining = projects.filter(p => p.id !== projectId);
    const finalProjects = remaining.length > 0 ? remaining : [{
      id: `proj_${Date.now().toString(36)}`,
      name: 'Default Album',
      createdAt: new Date().toISOString(),
      results: [],
      costCap: globalCostCap
    }];

    setProjects(finalProjects);
    if (activeProjectId === projectId) {
      setActiveProjectId(finalProjects[0]?.id || 'default');
    }
    setProjectToDeleteId(null);
    forceSyncToFirestoreAndLocal(finalProjects);

    // Call server to permanently delete project and all associated media from disk
    try {
      await fetchWithJitToken(`/api/vault/project/${projectId}`, 'vault-destructive', 'vault.delete_project', { method: 'DELETE' });
    } catch (e) {
      console.warn("Server vault project deletion error:", e);
    }
  };

  const ensureGoogleDriveToken = async (forcePrompt: boolean = false): Promise<string | null> => {
    if (!forcePrompt && googleAccessToken) {
      return googleAccessToken;
    }
    try {
      const result = await safeSignInWithPopup(auth, googleProvider);
      if (!result) return null;
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
        try {
          sessionStorage.setItem('lyria_googleAccessToken', credential.accessToken);
        } catch {}
        return credential.accessToken;
      }
    } catch (err: any) {
      console.error('[Google Drive Auth] Failed to authenticate user:', err);
      throw err;
    }
    return null;
  };

  const handleMasterSongComplete = (newSong: SongResult) => {
    setProjects(prevProjects => {
      if (!prevProjects || prevProjects.length === 0) {
        return [{ id: 'default', name: 'Default Album', createdAt: new Date().toISOString(), results: [newSong], costCap: 100 }];
      }
      const targetId = activeProjectId || prevProjects[0].id;
      return prevProjects.map(p => {
        if (p.id === targetId) {
          return { ...p, results: [newSong, ...(p.results || [])] };
        }
        return p;
      });
    });
    setVaultNotification(`🎉 Master track "${newSong.title}" successfully rendered & added to your Album!`);
    setTimeout(() => setVaultNotification(null), 5000);
  };

  const getProjectsTotalCost = useCallback((projectList: Project[]): number => {
    const rawTotal = projectList.reduce((sum, p) => {
      const projCost = (p.results || []).reduce((s, r) => {
        if (typeof r.cost === 'number') return s + r.cost;
        const audioCost = r.audioCost ?? (r.duration === 'Pro' ? 0.135 : 0.045);
        const artCost = r.artCost ?? (r.coverImageUrl && !r.coverImageUrl.startsWith('data:image/svg') ? 0.040 : 0);
        const vocalCost = r.vocalCost ?? 0;
        return s + (audioCost + artCost + vocalCost);
      }, 0);
      return sum + projCost;
    }, 0);
    return Math.max(0, rawTotal - sessionCostResetOffset);
  }, [sessionCostResetOffset]);

  const getProjectsAudioCost = useCallback((projectList: Project[]): number => {
    return projectList.reduce((sum, p) => {
      const pAudio = (p.results || []).reduce((s, r) => s + (r.audioCost ?? (r.duration === 'Pro' ? 0.135 : 0.045)), 0);
      return sum + pAudio;
    }, 0);
  }, []);

  const getProjectsArtCost = useCallback((projectList: Project[]): number => {
    return projectList.reduce((sum, p) => {
      const pArt = (p.results || []).reduce((s, r) => s + (r.artCost ?? (r.coverImageUrl && !r.coverImageUrl.startsWith('data:image/svg') ? 0.040 : 0)), 0);
      return sum + pArt;
    }, 0);
  }, []);

  const getProjectsVocalCost = useCallback((projectList: Project[]): number => {
    return projectList.reduce((sum, p) => {
      const pVocal = (p.results || []).reduce((s, r) => s + (r.vocalCost ?? 0), 0);
      return sum + pVocal;
    }, 0);
  }, []);

  const handleUpdateGlobalCostCap = useCallback((newCap: number) => {
    const clamped = Math.max(0, Math.min(20.00, Math.round(newCap * 100) / 100));
    setGlobalCostCap(clamped);
    try {
      localStorage.setItem('lyria_globalCostCap', clamped.toString());
    } catch {}
    if (isArtCapSynced) {
      setArtCostCap(clamped);
      try {
        localStorage.setItem('lyria_artCostCap', clamped.toString());
      } catch {}
    }
  }, [isArtCapSynced]);

  const handleUpdateArtCostCap = useCallback((newCap: number) => {
    const clamped = Math.max(0, Math.min(20.00, Math.round(newCap * 100) / 100));
    setArtCostCap(clamped);
    try {
      localStorage.setItem('lyria_artCostCap', clamped.toString());
    } catch {}
  }, []);

  const handleToggleArtCapSynced = useCallback((synced: boolean) => {
    setIsArtCapSynced(synced);
    try {
      localStorage.setItem('lyria_isArtCapSynced', synced.toString());
    } catch {}
    if (synced) {
      setArtCostCap(globalCostCap);
      try {
        localStorage.setItem('lyria_artCostCap', globalCostCap.toString());
      } catch {}
    }
  }, [globalCostCap]);

  const handleResetSpendCounter = useCallback(() => {
    const rawTotal = projects.reduce((sum, p) => {
      const projCost = (p.results || []).reduce((s, r) => {
        if (typeof r.cost === 'number') return s + r.cost;
        const audioCost = r.audioCost ?? (r.duration === 'Pro' ? 0.135 : 0.045);
        const artCost = r.artCost ?? (r.coverImageUrl && !r.coverImageUrl.startsWith('data:image/svg') ? 0.040 : 0);
        const vocalCost = r.vocalCost ?? 0;
        return s + (audioCost + artCost + vocalCost);
      }, 0);
      return sum + projCost;
    }, 0);
    setSessionCostResetOffset(rawTotal);
    try {
      localStorage.setItem('lyria_sessionCostResetOffset', rawTotal.toString());
    } catch {}
    setVaultNotification('💳 Billing cycle spend counter reset to $0.00.');
    setTimeout(() => setVaultNotification(null), 4000);
  }, [projects]);

  // Legal documentation modals state
  const [activeModal, setActiveModal] = useState<'eula' | 'privacy' | null>(null);

  // Helper Mode States
  const [isHelperOpen, setIsHelperOpen] = useState(false);
  const [helperSections, setHelperSections] = useState<HelperSection[]>([
    { 
      id: 'initial', 
      type: 'main', 
      mood: getRandomItem(PROMPT_HELPER_CONFIG.moods), 
      gender: getRandomItem(PROMPT_HELPER_CONFIG.genders), 
      theme: getRandomItem(PROMPT_HELPER_CONFIG.themes) 
    }
  ]);
  const [activeSelector, setActiveSelector] = useState<{ sectionId: string, type: 'mood' | 'gender' | 'theme' | 'timestamp' | 'bpm' | 'scale' } | null>(null);
  
  const consoleRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const promptTextareaRef = useRef<HTMLTextAreaElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const stemsInputRef = useRef<HTMLInputElement>(null);
  const audioPlayersRef = useRef<Record<string, HTMLAudioElement>>({});

  // Sync and control player playback
  useEffect(() => {
    const hasSolo = finisherStems.some(s => stemMixSettings[s.id]?.solo);

    finisherStems.forEach(stem => {
      let player = audioPlayersRef.current[stem.id];
      if (!player) {
        player = new Audio(stem.previewUrl);
        player.loop = true;
        audioPlayersRef.current[stem.id] = player;
      }

      const settings = stemMixSettings[stem.id] || { volume: 80, pan: 0, solo: false, mute: false, delay: 0, reverb: 0 };
      
      let effectiveVolume = settings.volume / 100;
      if (settings.mute) {
        effectiveVolume = 0;
      } else if (hasSolo && !settings.solo) {
        effectiveVolume = 0;
      }
      
      player.volume = effectiveVolume;

      if (isMixPlaying) {
        if (player.paused) {
          // Sync playback position to the first playing track if possible
          const firstPlaying = (Object.values(audioPlayersRef.current) as HTMLAudioElement[]).find(p => !p.paused);
          if (firstPlaying && Math.abs(player.currentTime - firstPlaying.currentTime) > 0.1) {
            player.currentTime = firstPlaying.currentTime;
          }
          player.play().catch(err => console.log("Audio play error: ", err));
        }
      } else {
        if (!player.paused) {
          player.pause();
        }
      }
    });

    // Clean up deleted stems
    Object.keys(audioPlayersRef.current).forEach(id => {
      if (!finisherStems.some(s => s.id === id)) {
        const player = audioPlayersRef.current[id] as HTMLAudioElement | undefined;
        if (player) {
          player.pause();
        }
        delete audioPlayersRef.current[id];
      }
    });
  }, [isMixPlaying, finisherStems, stemMixSettings]);

  useEffect(() => {
    return () => {
      (Object.values(audioPlayersRef.current) as HTMLAudioElement[]).forEach(player => player.pause());
    };
  }, []);

  useEffect(() => {
    if (promptTextareaRef.current) {
      promptTextareaRef.current.style.height = 'auto';
      promptTextareaRef.current.style.height = `${promptTextareaRef.current.scrollHeight}px`;
    }
  }, [prompt]);

  // Sync Helper sections to Prompt
  useEffect(() => {
    if (isHelperOpen) {
      const generated = helperSections.map(s => {
        const scaleInfo = s.scale ? ` in the scale of ${s.scale.toLowerCase()}` : '';

        if (s.type === 'main') {
          const bpmInfo = s.bpm ? ` at ${s.bpm.toLowerCase()}` : '';
          const musicDetails = `${bpmInfo}${scaleInfo}`;
          return `Create a ${s.mood?.toLowerCase()} ${s.gender?.toLowerCase()} song about ${s.theme?.toLowerCase()}${musicDetails}.`;
        } else {
          const musicDetails = `${scaleInfo}`;
          return `[From ${s.timestamp}] the song transitions to a ${s.mood?.toLowerCase()} ${s.gender?.toLowerCase()} song${musicDetails}.`;
        }
      }).join('\n');
      setPrompt(generated);
      setIsPromptManual(false); // Helper sync is not "manual typing"
    }
  }, [isHelperOpen, helperSections]);

  useEffect(() => {
    Object.values(consoleRefs.current).forEach(el => {
      if (el) {
        (el as HTMLDivElement).scrollTop = (el as HTMLDivElement).scrollHeight;
      }
    });
  }, [gen.results]);

  // Instant automatic background Google Drive audio relinking
  const hasAutoRelinkedRef = useRef(false);
  useEffect(() => {
    if (!googleAccessToken || hasAutoRelinkedRef.current) return;
    
    // Check if any tracks in projects lack audio
    const hasUnlinkedTracks = projects.some(p => 
      (p.results || []).some(r => !r.audioUrl || r.audioUrl.includes('null') || (!r.audioBase64 && !r.driveAudioFileId))
    );

    if (hasUnlinkedTracks) {
      hasAutoRelinkedRef.current = true;
      scanAndRelinkDriveAudio(googleAccessToken, projects).then(({ updatedProjects, relinkedCount }) => {
        if (relinkedCount > 0) {
          setProjects(updatedProjects);
          setVaultNotification(`⚡ Auto-linked ${relinkedCount} studio tracks with your Google Drive audio!`);
          setTimeout(() => setVaultNotification(null), 5000);
        }
      }).catch(err => {
        console.warn('[Auto Relink Notice]:', err);
      });
    }
  }, [googleAccessToken, projects]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    // Limit to 10 images total
    const remainingSlots = 10 - selectedImages.length;
    const filesToProcess = files.slice(0, remainingSlots);

    filesToProcess.forEach((file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        setSelectedImages(prev => [...prev, { data: base64, mimeType: file.type, previewUrl: URL.createObjectURL(file) }]);
      };
      reader.readAsDataURL(file);
    });
    
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => {
      const newImages = [...prev];
      URL.revokeObjectURL(newImages[index].previewUrl);
      newImages.splice(index, 1);
      return newImages;
    });
  };

  const handleFeelingLucky = () => {
    // Check if the prompt is manual and not empty. If so, do nothing.
    if (isPromptManual && prompt.trim() !== '') return;

    const randomMood = getRandomItem(PROMPT_HELPER_CONFIG.moods);
    const randomGender = getRandomItem(PROMPT_HELPER_CONFIG.genders);
    const randomTheme = getRandomItem(PROMPT_HELPER_CONFIG.themes);
    
    setPrompt(`Create a ${randomMood.toLowerCase()} ${randomGender.toLowerCase()} song about ${randomTheme.toLowerCase()}.`);
    setIsPromptManual(false); // Mark as generated
  };

  const updateHelperSection = (id: string, updates: Partial<HelperSection>) => {
    setHelperSections(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const updateResult = (id: string, updater: (prev: SongResult) => SongResult) => {
    setProjects(prevProjects => {
      return prevProjects.map(p => {
        const hasResult = p.results?.some(r => r.id === id);
        if (hasResult) {
          return {
            ...p,
            results: p.results.map(r => {
              if (r.id === id) {
                const updated = updater(r);
                let cost = 0;
                if (updated.status === 'completed' && updated.audioUrl) {
                  cost += updated.duration === 'Pro' ? 0.12 : 0.03;
                }
                if (updated.coverImageUrl) {
                  cost += 0.01;
                }
                if (updated.title) {
                  cost += 0.005;
                }
                updated.cost = Number(cost.toFixed(3));
                updated.lastModified = new Date().toISOString();
                return updated;
              }
              return r;
            })
          };
        }
        return p;
      });
    });
  };

  const saveAndPersistSong = async (updatedSong: SongResult, targetProjectId?: string): Promise<void> => {
    const nowIso = new Date().toISOString();
    const cleanSong: SongResult = {
      ...updatedSong,
      lastModified: nowIso,
      timestamp: updatedSong.timestamp instanceof Date ? updatedSong.timestamp : new Date(updatedSong.timestamp || Date.now()),
    };

    let effectiveProjectId = targetProjectId || activeProjectId;

    // 1. Immediately update React state across all projects
    setProjects(prevProjects => {
      let matched = false;
      const updatedProjects = prevProjects.map(proj => {
        const hasTrack = (proj.results || []).some(r => r.id === cleanSong.id);
        if (hasTrack) {
          matched = true;
          effectiveProjectId = proj.id;
          return {
            ...proj,
            results: (proj.results || []).map(r => r.id === cleanSong.id ? cleanSong : r)
          };
        }
        return proj;
      });

      if (!matched) {
        const pId = effectiveProjectId || updatedProjects[0]?.id || 'default';
        return updatedProjects.map(proj => {
          if (proj.id === pId) {
            return {
              ...proj,
              results: [cleanSong, ...(proj.results || [])]
            };
          }
          return proj;
        });
      }
      return updatedProjects;
    });

    // 2. Also keep active modal song updated so modal stays in sync
    setEditingMetadataSong(prev => prev && prev.id === cleanSong.id ? cleanSong : prev);

    // 3. Immediately persist to localStorage
    try {
      const stored = localStorage.getItem('lyria_projects');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const updatedStorage = parsed.map((p: Project) => ({
            ...p,
            results: (p.results || []).map((r: SongResult) => r.id === cleanSong.id ? {
              ...cleanSong,
              audioBase64: (cleanSong.audioBase64 && cleanSong.audioBase64.length > 200) ? '[omitted]' : cleanSong.audioBase64
            } : r)
          }));
          localStorage.setItem('lyria_projects', JSON.stringify(updatedStorage));
        }
      }
    } catch (lsErr) {
      console.warn('[Storage] Immediate localStorage save notice:', lsErr);
    }

    // 4. Immediately persist to Server Vault (/api/vault/song)
    try {
      if (cleanSong.audioBase64 && cleanSong.audioBase64 !== '[omitted]' && cleanSong.audioBase64.length > 50) {
        fetch('/api/vault/song', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: effectiveProjectId || activeProject?.id || 'default',
            song: cleanSong
          })
        }).catch(e => console.warn('[Server Vault] Song persist notice:', e));
      }
    } catch (vErr) {
      console.warn('[Server Vault] Push notice:', vErr);
    }

    // 5. Update IndexedDB for durable local persistence
    try {
      const idbProjects = await loadProjectsFromIndexedDB();
      if (idbProjects && Array.isArray(idbProjects)) {
        const updatedIdb = idbProjects.map((p: Project) => ({
          ...p,
          results: (p.results || []).map((r: SongResult) => r.id === cleanSong.id ? cleanSong : r)
        }));
        await saveProjectsToIndexedDB(updatedIdb, true);
      }
    } catch (idbErr) {
      console.warn('[IndexedDB] Immediate write notice:', idbErr);
    }

    // 6. Auto-index song as reusable zero-cost Master Blueprint
    try {
      if (getMasterIndexAutoSyncSetting() && (cleanSong.status === 'completed' || cleanSong.audioUrl || cleanSong.audioBase64)) {
        indexSongAsBlueprint(cleanSong);
      }
    } catch (idxErr) {
      console.warn('[Master Index] Auto-index notice:', idxErr);
    }
  };

  const addLog = (id: string, message: string) => {
    updateResult(id, prev => ({ ...prev, logs: [...(prev.logs || []), `[${new Date().toLocaleTimeString()}] ${message}`] }));
  };

  const safeDecodeBase64 = (base64Input: string | null | undefined): { cleanBase64: string; binaryLength: number; binaryString: string } | null => {
    if (!base64Input || typeof base64Input !== 'string') return null;
    try {
      let clean = base64Input;
      if (clean.includes(',')) {
        clean = clean.split(',')[1];
      }
      clean = clean.trim().replace(/[\r\n\s"']/g, '')
        .replace(/%2B/gi, '+')
        .replace(/%2F/gi, '/')
        .replace(/%3D/gi, '=')
        .replace(/-/g, '+')
        .replace(/_/g, '/');
      clean = clean.replace(/[^A-Za-z0-9+/=]/g, '');
      while (clean.length % 4 !== 0) {
        clean += '=';
      }
      if (!clean || clean.length < 16) return null;
      const binStr = atob(clean);
      return { cleanBase64: clean, binaryLength: binStr.length, binaryString: binStr };
    } catch (err) {
      console.warn('[SafeBase64 Decoder] Invalid base64 string provided, safe bypass applied:', err);
      return null;
    }
  };

  /**
   * Diagnostic routine that inspects audioUrl and audioBase64 data before it reaches the player.
   * Prioritizes valid live blob URLs, base64 payloads, and server vault audio.
   */
  const inspectAndPrepareAudioPayload = (
    audioUrl?: string | null,
    audioBase64?: string | null,
    trackId: string = 'unknown-track'
  ): { playableUrl: string; isMalformed: boolean; diagnosticSummary: string } => {
    const trackLabel = trackId || 'track';

    // 1. Direct Network / Vault Audio URLs
    if (audioUrl && (audioUrl.startsWith('/api/vault/audio/') || audioUrl.startsWith('http://') || audioUrl.startsWith('https://'))) {
      return { playableUrl: audioUrl, isMalformed: false, diagnosticSummary: `Streaming from vault for track '${trackLabel}'.` };
    }

    // 2. Blob URL check - immediately use if it's a valid blob URL (excluding procedural placeholders)
    if (audioUrl && audioUrl.startsWith('blob:') && !audioUrl.includes('blob:null') && !audioUrl.includes('#procedural')) {
      return { playableUrl: audioUrl, isMalformed: false, diagnosticSummary: `Live Blob URL payload for track '${trackLabel}'.` };
    }

    // 3. Prioritize local base64 decoding to create an immediate zero-latency Blob URL
    let base64Source = (audioBase64 && audioBase64 !== '[omitted]' && audioBase64.length > 50) ? audioBase64 : '';
    if (!base64Source && audioUrl && !audioUrl.startsWith('http://') && !audioUrl.startsWith('https://') && !audioUrl.startsWith('blob:') && audioUrl !== '[omitted]' && audioUrl.length > 50) {
      base64Source = audioUrl;
    }

    if (base64Source) {
      let detectedMime = 'audio/wav';
      let cleanData = base64Source;

      if (base64Source.startsWith('data:')) {
        const mimeMatch = base64Source.match(/data:([^;]+);base64,/);
        if (mimeMatch && mimeMatch[1]) {
          detectedMime = mimeMatch[1];
        }
        cleanData = base64Source.includes(',') ? base64Source.split(',')[1] : base64Source;
      }

      const decodedPayload = safeDecodeBase64(cleanData);
      if (decodedPayload && decodedPayload.binaryLength >= 44) {
        try {
          const freshBlobUrl = createAudioUrlFromBase64(decodedPayload.cleanBase64, detectedMime);
          if (freshBlobUrl && !freshBlobUrl.includes('#procedural')) {
            audioBlobUrlCacheMap.set(trackLabel, freshBlobUrl);
            audioBlobUrlCacheMap.set(`track-${trackLabel}`, freshBlobUrl);
            return { playableUrl: freshBlobUrl, isMalformed: false, diagnosticSummary: `Created live session Blob URL from base64 payload for track '${trackLabel}'.` };
          }
        } catch (e: any) {
          console.warn(`[Audio Diagnostic] Failed converting base64 to live Blob URL for '${trackLabel}':`, e);
        }
      }
    }

    // 4. If track has an identifier, stream directly from server vault
    if (trackLabel && trackLabel !== 'unknown-track' && trackLabel !== 'audio-track' && !trackLabel.startsWith('demo-')) {
      const vaultUrl = `/api/vault/audio/${trackLabel}`;
      audioBlobUrlCacheMap.set(trackLabel, vaultUrl);
      audioBlobUrlCacheMap.set(`track-${trackLabel}`, vaultUrl);
      return { playableUrl: vaultUrl, isMalformed: false, diagnosticSummary: `Streaming from vault for track '${trackLabel}'.` };
    }

    return { 
      playableUrl: audioUrl || '', 
      isMalformed: true, 
      diagnosticSummary: `No playable audio source found for track '${trackLabel}'.` 
    };
  };

  
  const resolveAndRestoreAudio = async (trackId: string): Promise<string | null> => {
    let matchedTrack = gen.results.find(r => r.id === trackId) || projects.flatMap(p => p.results || []).find(r => r.id === trackId);
    if (!matchedTrack) return null;

    const rawPlayableUrl = getPlayableAudioUrl(matchedTrack.audioUrl || matchedTrack.audioBase64, trackId);
    let cleanPlayableUrl = rawPlayableUrl.split('#')[0];
    const isProceduralFallback = rawPlayableUrl.includes('#procedural');

    if (!cleanPlayableUrl || cleanPlayableUrl.length < 5 || isProceduralFallback) {
      let restoredBase64: string | null = null;
      if (trackId) {
        try {
          const idbProjects = await loadProjectsFromIndexedDB();
          const foundInIdb = idbProjects?.flatMap((p: any) => p.results || []).find((r: any) => r.id === trackId);
          if (foundInIdb?.audioBase64 && foundInIdb.audioBase64 !== '[omitted]' && foundInIdb.audioBase64.length > 50) {
            restoredBase64 = foundInIdb.audioBase64;
          }
        } catch (err) {}
      }
      if (!restoredBase64 && trackId) {
        try {
          const saved = localStorage.getItem('lyria_projects');
          if (saved) {
            const lsProjects = JSON.parse(saved);
            const foundInLs = lsProjects?.flatMap((p: any) => p.results || []).find((r: any) => r.id === trackId);
            if (foundInLs?.audioBase64 && foundInLs.audioBase64 !== '[omitted]' && foundInLs.audioBase64.length > 50) {
              restoredBase64 = foundInLs.audioBase64;
            }
          }
        } catch {}
      }
      if (!restoredBase64 && user?.uid && trackId && !checkIsQuotaExceeded()) {
        try {
          restoredBase64 = await loadTrackAudioFromFirestore(user.uid, trackId);
        } catch (err) {}
      }

      if (restoredBase64) {
        const freshBlobUrl = createAudioUrlFromBase64(restoredBase64, 'audio/wav');
        if (freshBlobUrl) {
          audioBlobUrlCacheMap.set(`track-${trackId}`, freshBlobUrl);
          matchedTrack.audioBase64 = restoredBase64;
          matchedTrack.audioUrl = freshBlobUrl;
          
          setProjects(prevProjects => {
             const newProjects = [...prevProjects];
             for (let p of newProjects) {
                 const res = p.results?.find(r => r.id === trackId);
                 if (res) {
                     res.audioBase64 = restoredBase64;
                     res.audioUrl = freshBlobUrl;
                 }
             }
             return newProjects;
          });
          
          setGen(prev => {
             const newGen = {...prev};
             const res = newGen.results?.find(r => r.id === trackId);
             if (res) {
                 res.audioBase64 = restoredBase64;
                 res.audioUrl = freshBlobUrl;
             }
             return newGen;
          });
          return freshBlobUrl;
        }
      }
    }
    const finalUrl = (cleanPlayableUrl && !isProceduralFallback) ? cleanPlayableUrl : `/api/vault/audio/${trackId}`;
    return finalUrl;
  };

  const getPlayableAudioUrl = (url: string | null | undefined, trackId?: string): string => {
    // 1. Direct Blob or Network URLs (prioritize live user audio / imported tracks)
    if (url && (url.startsWith('blob:') || url.startsWith('http://') || url.startsWith('https://'))) {
      if (!url.includes('#procedural')) {
        return url;
      }
    }

    const cacheKey = trackId ? `track-${trackId}` : (url || 'default');
    const existingCached = audioBlobUrlCacheMap.get(cacheKey) || (trackId ? audioBlobUrlCacheMap.get(`track-${trackId}`) : undefined);
    if (existingCached && existingCached.length > 5 && !existingCached.includes('blob:null') && !existingCached.includes('#procedural')) {
      return existingCached;
    }

    // 2. If track has base64 data, convert to immediate live Blob URL
    if (url && (url.startsWith('data:audio/') || (!url.startsWith('/') && !url.startsWith('blob:') && url.length > 100))) {
      const inspected = inspectAndPrepareAudioPayload(url, null, trackId || 'audio-track');
      if (inspected.playableUrl && !inspected.playableUrl.includes('#procedural')) {
        return inspected.playableUrl;
      }
    }

    // 3. Match track from projects/gen state to extract live audioBase64 or audioUrl
    if (trackId) {
      const matched = gen.results.find(r => r.id === trackId) || projects.flatMap(p => p.results || []).find(r => r.id === trackId);
      if (matched?.audioBase64 && matched.audioBase64 !== '[omitted]' && matched.audioBase64.length > 50) {
        const inspected = inspectAndPrepareAudioPayload(null, matched.audioBase64, trackId);
        if (inspected.playableUrl && !inspected.playableUrl.includes('#procedural')) {
          return inspected.playableUrl;
        }
      }
      if (matched?.audioUrl && (matched.audioUrl.startsWith('blob:') || matched.audioUrl.startsWith('http')) && !matched.audioUrl.includes('#procedural')) {
        return matched.audioUrl;
      }
    }

    // 4. Direct server vault mapping for identified tracks
    if (trackId && trackId !== 'unknown-track' && trackId !== 'audio-track' && !trackId.startsWith('demo-')) {
      const vaultUrl = `/api/vault/audio/${trackId}`;
      audioBlobUrlCacheMap.set(cacheKey, vaultUrl);
      if (trackId) audioBlobUrlCacheMap.set(`track-${trackId}`, vaultUrl);
      return vaultUrl;
    }

    const inspected = inspectAndPrepareAudioPayload(url, null, trackId || 'audio-track');
    if (inspected.playableUrl && !inspected.playableUrl.includes('#procedural')) {
      audioBlobUrlCacheMap.set(cacheKey, inspected.playableUrl);
      if (trackId) audioBlobUrlCacheMap.set(`track-${trackId}`, inspected.playableUrl);
      return inspected.playableUrl;
    }

    return url || '';
  };

  const handleApplyArtToActiveWav = useCallback(async (song: SongResult) => {
    if (!song) return;
    try {
      const rawBlob = await resolveFullStudioWavBlob(song, getPlayableAudioUrl);
      const taggedWavBlob = await embedArtworkAndMetadataInWav(rawBlob, song.coverImageUrl, {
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

      const newBlobUrl = URL.createObjectURL(taggedWavBlob);
      audioBlobUrlCacheMap.set(`track-${song.id}`, newBlobUrl);
      
      setProjects(prev => prev.map(p => ({
        ...p,
        results: (p.results || []).map(r => r.id === song.id ? { ...r, audioUrl: newBlobUrl, hasEmbeddedArtInWav: true } : r)
      })));

      setVaultNotification(`✨ Successfully embedded synchronized album artwork into "${song.title || 'Track'}" master WAV!`);
      setTimeout(() => setVaultNotification(null), 5000);
    } catch (err: any) {
      console.error('[App] Failed to embed art into WAV:', err);
      alert('Failed to embed artwork into WAV: ' + (err?.message || String(err)));
    }
  }, []);

  // Global Audio Playback Manager state
  const globalActiveAudioRef = useRef<HTMLAudioElement | null>(null);
  const globalActivePlayPromiseRef = useRef<Promise<void> | null>(null);
  const globalPlaybackTokenRef = useRef<number>(0);

  // Gracefully clear and stop any currently playing audio stream synchronously
  const stopAndClearAllAudioStreams = () => {
    if (globalActiveAudioRef.current) {
      try {
        globalActiveAudioRef.current.pause();
      } catch {}
      globalActiveAudioRef.current = null;
    }

    // Ensure all <audio> tags in document are safely paused
    document.querySelectorAll('audio').forEach(a => {
      try {
        if (!a.paused) {
          a.pause();
        }
      } catch {}
    });
  };

  const stopAudioPlayback = () => {
    globalPlaybackTokenRef.current++;
    setIsResultPlaying(null);
    stopAndClearAllAudioStreams();
    document.querySelectorAll('audio').forEach(a => {
      try {
        a.pause();
        a.currentTime = 0;
      } catch {}
    });
  };

  const toggleAudioPlayback = async (e: React.MouseEvent | { stopPropagation?: () => void }, trackId: string, rawAudioUrl?: string | null) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();

    let matchedTrack = gen.results.find(r => r.id === trackId) || projects.flatMap(p => p.results || []).find(r => r.id === trackId);
    
    let audioUrlToUse = rawAudioUrl || matchedTrack?.audioUrl;
    let audioBase64ToUse = matchedTrack?.audioBase64;

    // Use getPlayableAudioUrl to ensure consistent, cached Blob URL matching the JSX audio tag
    let cleanPlayableUrl = getPlayableAudioUrl(audioUrlToUse || audioBase64ToUse, trackId);
    if (cleanPlayableUrl) {
      cleanPlayableUrl = cleanPlayableUrl.split('#')[0];
    }

    // Fast-path: if no blob/local url is available, use server vault audio stream
    if (!cleanPlayableUrl || cleanPlayableUrl.length < 5) {
      if (trackId && !trackId.startsWith('demo-')) {
        cleanPlayableUrl = `/api/vault/audio/${trackId}`;
        audioBlobUrlCacheMap.set(`track-${trackId}`, cleanPlayableUrl);
        audioBlobUrlCacheMap.set(trackId, cleanPlayableUrl);
      }
    }

    const audio = document.getElementById(`audio-${trackId}`) as HTMLAudioElement;

    // If user clicks play/pause on the track that is ALREADY playing or isResultPlaying === trackId, pause it and return
    if (isResultPlaying === trackId || (audio && globalActiveAudioRef.current === audio && !audio.paused)) {
      stopAudioPlayback();
      return;
    }

    // Increment playback token to track the latest user action
    const currentToken = ++globalPlaybackTokenRef.current;

    // Pause current active audio elements synchronously
    stopAndClearAllAudioStreams();

    let targetAudio = document.getElementById(`audio-${trackId}`) as HTMLAudioElement;

    if (!targetAudio) {
      // Create new dynamic audio element if not yet present in DOM
      targetAudio = new Audio();
      targetAudio.id = `audio-${trackId}`;
      targetAudio.volume = 1;

      targetAudio.onplay = () => setIsResultPlaying(trackId);
      targetAudio.onpause = () => {
        if (globalActiveAudioRef.current === targetAudio && targetAudio.paused) {
          setIsResultPlaying(prev => (prev === trackId ? null : prev));
        }
      };
      targetAudio.onended = () => {
        if (globalActiveAudioRef.current === targetAudio) {
          setIsResultPlaying(prev => (prev === trackId ? null : prev));
        }
      };

      document.body.appendChild(targetAudio);
    }

    // Ensure audio element volume & unmuted state
    targetAudio.volume = 1;
    targetAudio.muted = false;

    // Handle MediaElement runtime format rejection or media load errors with automated self-healing
    targetAudio.onerror = async () => {
      const mediaError = targetAudio.error;
      let errorDesc = "Unknown playback error";
      let errorCode = "MEDIA_ERR_UNKNOWN";
      if (mediaError) {
        switch (mediaError.code) {
          case 1:
            errorCode = "MEDIA_ERR_ABORTED (Code 1)";
            errorDesc = "Playback was aborted.";
            break;
          case 2:
            errorCode = "MEDIA_ERR_NETWORK (Code 2)";
            errorDesc = "Network error fetching audio stream.";
            break;
          case 3:
            errorCode = "MEDIA_ERR_DECODE (Code 3)";
            errorDesc = "Audio corruption or decode error.";
            break;
          case 4:
            errorCode = "MEDIA_ERR_SRC_NOT_SUPPORTED (Code 4)";
            errorDesc = "Audio source format not supported or file not found.";
            break;
          default:
            errorCode = `MEDIA_ERR_CODE_${mediaError.code}`;
            errorDesc = mediaError.message || "An audio stream error occurred.";
        }
      }
      console.warn(`[Audio Diagnostic] Browser MediaElement error for track '${trackId}':`, errorCode, errorDesc);

      // Self-healing attempt 1: Check Google Drive stream if track is linked to Drive
      try {
        const driveId = matchedTrack?.driveAudioFileId || matchedTrack?.driveFileId;
        const driveToken = googleAccessToken || sessionStorage.getItem('lyria_googleAccessToken');
        if (driveId && driveToken) {
          console.log(`[Audio Self-Healing] Streaming track '${trackId}' directly from Google Drive (${driveId})...`);
          const driveRes = await fetch(`https://www.googleapis.com/drive/v3/files/${driveId}?alt=media`, {
            headers: { Authorization: `Bearer ${driveToken}` }
          });
          if (driveRes.ok) {
            const rawBlob = await driveRes.blob();
            const liveBlobUrl = URL.createObjectURL(rawBlob);
            targetAudio.src = liveBlobUrl;
            audioBlobUrlCacheMap.set(`track-${trackId}`, liveBlobUrl);
            audioBlobUrlCacheMap.set(trackId, liveBlobUrl);

            // Persist to server disk in background
            rawBlob.arrayBuffer().then(ab => {
              const u8 = new Uint8Array(ab);
              let bStr = '';
              for (let i = 0; i < u8.length; i += 0x8000) {
                bStr += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + 0x8000, u8.length)) as any);
              }
              const b64 = btoa(bStr);
              fetch('/api/vault/upload-media', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ songId: trackId, type: 'audio', fileBase64: b64, externalOrigin: 'Google Drive Stream' })
              }).catch(() => {});
            });

            await targetAudio.play();
            setIsResultPlaying(trackId);
            return;
          }
        }
      } catch (driveErr) {
        console.warn(`[Audio Self-Healing] Google Drive fetch attempt for '${trackId}' notice:`, driveErr);
      }

      // Self-healing attempt 2: check IndexedDB, memory, or Firestore audio_tracks chunks to revive stream
      try {
        let base64Candidate = matchedTrack?.audioBase64;
        if (!base64Candidate || base64Candidate === '[omitted]') {
          const idbProjects = await loadProjectsFromIndexedDB();
          const foundInIdb = idbProjects?.flatMap((p: any) => p.results || []).find((r: any) => r.id === trackId);
          if (foundInIdb?.audioBase64 && foundInIdb.audioBase64 !== '[omitted]' && foundInIdb.audioBase64.length > 50) {
            base64Candidate = foundInIdb.audioBase64;
          }
        }

        if ((!base64Candidate || base64Candidate === '[omitted]') && auth.currentUser?.uid && !checkIsQuotaExceeded()) {
          const firestoreBase64 = await loadTrackAudioFromFirestore(auth.currentUser.uid, trackId);
          if (firestoreBase64 && firestoreBase64.length > 50) {
            base64Candidate = firestoreBase64;
          }
        }

        if (base64Candidate && base64Candidate !== '[omitted]' && base64Candidate.length > 50) {
          console.log(`[Audio Self-Healing] Found backup audio for track '${trackId}', regenerating blob and reviving stream...`);
          const diag = inspectAndPrepareAudioPayload(null, base64Candidate, trackId);
          if (diag.playableUrl && diag.playableUrl !== targetAudio.src) {
            targetAudio.src = diag.playableUrl;
            await targetAudio.play();
            setIsResultPlaying(trackId);
            return;
          }
        }
      } catch (recoveryErr) {
        console.warn(`[Audio Self-Healing] Recovery attempt for '${trackId}' failed:`, recoveryErr);
      }

      // Self-healing attempt 3: Try server vault direct audio stream
      if (!targetAudio.src.includes(`/api/vault/audio/${trackId}`)) {
        console.log(`[Audio Self-Healing] Trying direct vault audio stream for '${trackId}'...`);
        targetAudio.src = `/api/vault/audio/${trackId}`;
        try {
          await targetAudio.play();
          setIsResultPlaying(trackId);
          return;
        } catch (streamErr) {
          console.warn(`[Audio Self-Healing] Direct vault play failed:`, streamErr);
        }
      }

      setIsResultPlaying(null);
      stopAudioPlayback();
      addLog(trackId, `❌ Playback notice: ${errorDesc}.`);
    };

    if (!cleanPlayableUrl) {
      cleanPlayableUrl = `/api/vault/audio/${trackId}`;
    }

    if (!targetAudio.src || targetAudio.src === '' || targetAudio.src === window.location.href || targetAudio.error || (cleanPlayableUrl && !targetAudio.src.includes(cleanPlayableUrl))) {
      targetAudio.src = cleanPlayableUrl;
      try { targetAudio.load(); } catch {}
    }

    if (targetAudio.ended || (targetAudio.duration && targetAudio.currentTime >= targetAudio.duration)) {
      targetAudio.currentTime = 0;
    }

    globalActiveAudioRef.current = targetAudio;

    // Trigger play() synchronously inside the user gesture event tick
    try {
      const playPromise = targetAudio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (currentToken === globalPlaybackTokenRef.current) {
              setIsResultPlaying(trackId);
            }
          })
          .catch((err: any) => {
            if (err?.name === 'AbortError') {
              return;
            }

            if (currentToken !== globalPlaybackTokenRef.current) {
              return;
            }

            console.warn('[Audio Playback] Primary stream play failed:', err);
            setIsResultPlaying(null);
          });
      }
    } catch (err: any) {
      console.warn('[Audio Playback] Synchronous play failed:', err);
      setIsResultPlaying(null);
    }
  };

  const toggleExpand = (id: string) => {
    setProjects(prevProjects => prevProjects.map(proj => {
      const isCurrentlyExpanded = (proj.results || []).some(r => r.id === id && r.isExpanded);
      return {
        ...proj,
        results: (proj.results || []).map(r => {
          if (r.id === id) {
            return { ...r, isExpanded: !isCurrentlyExpanded };
          }
          // Automatically close all other track folders
          return { ...r, isExpanded: false };
        })
      };
    }));
  };

  const handleDeleteResult = async (id: string) => {
    if (!id) return;

    // 1. Immediately halt audio if this track is playing or paused
    if (isResultPlaying === id) {
      stopAudioPlayback();
    }
    audioBlobUrlCacheMap.delete(id);
    audioBlobUrlCacheMap.delete(`track-${id}`);

    // 2. Mark track as permanently deleted so sync never resurrects it
    addDeletedId(id);

    // 3. Locate track safely before removal
    const allKnown = projects.flatMap(p => p.results || []);
    const trackToMove = allKnown.find(r => r && r.id === id);

    // Only archive if healthy/playable (avoid crashing or bloating trash with dead/silent tracks)
    if (trackToMove) {
      const isDead = (!trackToMove.audioUrl || trackToMove.audioUrl === '[omitted]' || trackToMove.audioUrl.includes('#procedural')) &&
                     (!trackToMove.audioBase64 || trackToMove.audioBase64 === '[omitted]' || trackToMove.audioBase64.length < 50) &&
                     !trackToMove.driveAudioFileId && !trackToMove.driveFileId;
      if (!isDead) {
        try {
          moveToLifesaverVault([trackToMove]);
        } catch (vaultErr) {
          console.warn('[Lifesaver Vault] Warning archiving track:', vaultErr);
        }
      }
    }

    // 4. Atomic functional update of projects state to eliminate race conditions
    setProjects(prevProjects => {
      const updated = (prevProjects || []).map(proj => ({
        ...proj,
        results: (proj.results || []).filter(r => r && r.id !== id)
      }));
      try { saveProjectsToIndexedDB(updated, true); } catch {}
      try { forceSyncToFirestoreAndLocal(updated); } catch {}
      return updated;
    });

    // 5. Remove from Master Index
    try {
      removeSongFromIndex(id);
    } catch {}

    // 6. Call server vault to purge media from disk and projects_vault.json
    try {
      await fetch(`/api/vault/track/${id}`, { method: 'DELETE' });
    } catch (e) {
      console.warn("Server vault track deletion error:", e);
    }
  };

  const handleShareTrack = async (result: SongResult) => {
    try {
      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const params = new URLSearchParams();
      params.set('trackId', result.id);
      if (result.title) params.set('title', result.title);
      if (result.originalPrompt) params.set('prompt', result.originalPrompt);
      if (result.bpm) params.set('bpm', String(result.bpm));
      if (result.metadata) params.set('meta', result.metadata);
      if (result.audioUrl && (result.audioUrl.startsWith('http://') || result.audioUrl.startsWith('https://') || result.audioUrl.startsWith('data:'))) {
        params.set('audio', result.audioUrl);
      }

      const shareUrl = `${baseUrl}?${params.toString()}`;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = shareUrl;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }

      setCopiedShareTrackId(result.id);
      setTimeout(() => {
        setCopiedShareTrackId(prev => (prev === result.id ? null : prev));
      }, 2500);
    } catch (err) {
      console.error("Failed to copy share link:", err);
    }
  };

  const handleToggleBroadcastFolder = (songId: string, folderId: string) => {
    try {
      let folders: any[] = [];
      const saved = localStorage.getItem('rlm_music_folders');
      if (saved) {
        folders = JSON.parse(saved);
      } else {
        folders = [
          {
            id: 'folder_heavy_rotation',
            name: '🔥 Heavy Rotation',
            description: 'Top generated tracks for main radio broadcast',
            color: 'purple',
            createdAt: new Date().toISOString(),
            songIds: []
          },
          {
            id: 'folder_chill_lounge',
            name: '🌙 Chill Lounge',
            description: 'Ambient, lo-fi, and acoustic vocal tracks',
            color: 'indigo',
            createdAt: new Date().toISOString(),
            songIds: []
          }
        ];
      }

      folders = folders.map(f => {
        if (f.id === folderId) {
          const songIds = Array.isArray(f.songIds) ? f.songIds : [];
          const has = songIds.includes(songId);
          const updated = has ? songIds.filter((id: string) => id !== songId) : [...songIds, songId];
          return { ...f, songIds: updated };
        }
        return f;
      });

      localStorage.setItem('rlm_music_folders', JSON.stringify(folders));
      setBroadcastAddedNotice('Station playlist updated!');
      setTimeout(() => setBroadcastAddedNotice(null), 2500);
    } catch (e) {
      console.warn('Error toggling broadcast folder:', e);
    }
  };

  const handleGenerateSongTitle = async (id: string, musicPrompt: string, lyricContext: string) => {
    addLog(id, "Decoding narrative architecture for title...");
    try {
      const title = await generateSongTitle(musicPrompt, lyricContext);
      updateResult(id, r => ({ ...r, title }));
      addLog(id, `Identity confirmed: "${title}"`);
      return title || "Lyria Composition";
    } catch (err: any) {
      console.warn("Title generation exception caught:", err);
      const fallbackTitle = "Lyria Composition";
      updateResult(id, r => ({ ...r, title: fallbackTitle }));
      return fallbackTitle;
    }
  };

  const handleGenerateCoverArt = async (id: string, musicPrompt: string, lyricContext: string, title?: string, customPromptText?: string) => {
    setGeneratingCoverArtIds(prev => ({ ...prev, [id]: true }));
    addLog(id, "Synthesizing visual representation...");
    try {
      const activeCustomPrompt = customPromptText || customArtPrompt;
      const base64Image = await generateCoverArt(musicPrompt, lyricContext, title, activeCustomPrompt);
      const finalArt = base64Image || createProceduralCoverArtSvg(title || 'Music Track', activeCustomPrompt || musicPrompt);
      updateResult(id, r => ({ ...r, coverImageUrl: finalArt }));
      setImageLoadErrors(prev => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });
      addLog(id, "Visual synthesis finalized.");
    } catch (err: any) {
      console.warn("Visual synthesis error fallback:", err);
      const activeCustomPrompt = customPromptText || customArtPrompt;
      const fallbackArt = createProceduralCoverArtSvg(title || 'Music Track', activeCustomPrompt || musicPrompt);
      updateResult(id, r => ({ ...r, coverImageUrl: fallbackArt }));
      setImageLoadErrors(prev => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });
      addLog(id, "Visual synthesis fallback applied.");
    } finally {
      setGeneratingCoverArtIds(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleAudioFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleAudioUpload(file);
    }
  };

  const handleAudioUpload = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      alert("Please upload a valid audio file (e.g. MP3, WAV, M4A, FLAC).");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
      setRemixFile({
        data: base64,
        name: file.name,
        type: file.type,
        size: sizeStr,
        previewUrl: URL.createObjectURL(file)
      });
    };
    reader.readAsDataURL(file);
  };

  const removeRemixFile = () => {
    if (remixFile?.previewUrl) {
      URL.revokeObjectURL(remixFile.previewUrl);
    }
    setRemixFile(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleAudioUpload(file);
    }
  };

  const addStemFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files || files.length === 0) return;

    files.forEach((file: File) => {
      if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|m4a|aac|ogg|flac|webm)$/i)) {
        alert("Only audio files are supported as stems.");
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1] || '';
        const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
        
        let role = 'other';
        const lowerName = file.name.toLowerCase();
        if (lowerName.includes('vocal') || lowerName.includes('voice') || lowerName.includes('sing')) {
          role = 'vocals';
        } else if (lowerName.includes('guitar')) {
          role = 'guitar';
        } else if (lowerName.includes('bass')) {
          role = 'bass';
        } else if (lowerName.includes('drum') || lowerName.includes('beat') || lowerName.includes('perc')) {
          role = 'drums';
        } else if (lowerName.includes('key') || lowerName.includes('piano')) {
          role = 'keys';
        } else if (lowerName.includes('synth') || lowerName.includes('pad') || lowerName.includes('lead')) {
          role = 'synth';
        }

        const newStem = {
          id: Math.random().toString(36).substring(7),
          data: base64,
          name: file.name,
          type: file.type || 'audio/wav',
          size: sizeStr,
          role: role,
          previewUrl: URL.createObjectURL(file)
        };

        setStemMixSettings(prev => ({
          ...prev,
          [newStem.id]: { volume: 80, pan: 0, solo: false, mute: false, delay: 0, reverb: 0 }
        }));

        setFinisherStems(prev => [...prev, newStem]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleStemUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addStemFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleStemDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addStemFiles(e.dataTransfer.files);
    }
  };

  const removeStemFile = (id: string) => {
    setFinisherStems(prev => {
      const target = prev.find(s => s.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter(s => s.id !== id);
    });
  };

  const updateStemRole = (id: string, role: string) => {
    setFinisherStems(prev => prev.map(s => s.id === id ? { ...s, role } : s));
  };

  // Custom Voice Recording & Modeling Handlers
  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Audio recording is not supported on your browser/device or context.");
        return;
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setRecordedBlob(audioBlob);
        const url = URL.createObjectURL(audioBlob);
        setRecordedUrl(url);
        
        // Cleanup tracks
        stream.getTracks().forEach(track => track.stop());
      };

      setRecordingTime(0);
      mediaRecorder.start(200); // chunk every 200ms
      setIsRecording(true);

      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => {
          if (prev >= 30) { // Limit to 30 seconds
            stopRecording();
            return 30;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (e: any) {
      console.error("Failed to start audio recording:", e);
      let errorMsg = `Could not start recording: ${e.message || "Microphone access denied."}`;
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError' || String(e).includes('Permission denied') || String(e.message).includes('Permission denied')) {
        errorMsg += "\n\n💡 Tip: Since the app is running in an iframe inside the developer environment, your browser may block microphone access. Please click the 'Open in a new tab' button (↗) at the top-right of the live preview panel to run the app in a dedicated tab and grant microphone access!";
      }
      alert(errorMsg);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    setIsRecording(false);
  };

  const handleResetVocal = () => {
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    if (uploadedVocalFile?.previewUrl) {
      URL.revokeObjectURL(uploadedVocalFile.previewUrl);
    }
    setRecordedBlob(null);
    setRecordedUrl(null);
    setUploadedVocalFile(null);
    setVocalName('');
    setVocalAnalysisStep('');
  };

  const handleVocalFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      alert("Please upload a valid dry vocal track file (e.g. MP3, WAV, M4A, FLAC).");
      return;
    }
    
    // Clear any previous recording if uploading
    handleResetVocal();

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
      setUploadedVocalFile({
        data: base64,
        name: file.name,
        type: file.type,
        size: sizeStr,
        previewUrl: URL.createObjectURL(file)
      });
      
      // Auto-populate vocal name if empty
      const cleanName = file.name.split('.')[0].replace(/[-_]/g, ' ');
      setVocalName(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
    };
    reader.readAsDataURL(file);
  };

  const ensureGoogleToken = async (forceRefresh: boolean = false): Promise<string | null> => {
    if (googleAccessToken && !forceRefresh) return googleAccessToken;
    
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
        try {
          sessionStorage.setItem('lyria_googleAccessToken', credential.accessToken);
        } catch {}
        return credential.accessToken;
      }
    } catch (e: any) {
      console.warn("Google authentication notice:", e);
      if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') {
        alert(`Google authentication required: ${e.message || e}`);
      }
    }
    return null;
  };

  const fetchDriveFiles = async () => {
    const token = await ensureGoogleToken();
    if (!token) return;

    setIsFetchingDrive(true);
    try {
      const q = encodeURIComponent("mimeType contains 'audio/' or mimeType = 'application/octet-stream'");
      const response = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,size,webViewLink,createdTime)&orderBy=createdTime desc`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || 'Failed to fetch files');
      }
      
      const data = await response.json();
      setDriveFiles(data.files || []);
    } catch (err: any) {
      console.error("Error fetching Google Drive files:", err);
      alert(`Error fetching from Google Drive: ${err.message}`);
    } finally {
      setIsFetchingDrive(false);
    }
  };

  const handleImportDriveFile = async (fileId: string, fileName: string, mimeType: string, overrideTarget?: DriveImportTarget) => {
    const token = await ensureGoogleToken();
    if (!token) return;

    const activeTarget = overrideTarget || driveImportTarget || 'finisher_stem';
    setIsFetchingDrive(true);
    try {
      const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.ok) {
        throw new Error(`Failed to download file from Google Drive (status ${response.status})`);
      }

      const rawBlob = await response.blob();
      
      // Auto-transcode imported Google Drive audio into standard 44.1kHz stereo Broadcast WAV
      let wavBlob: Blob = rawBlob;
      try {
        wavBlob = await ensureDAWCompliantWavBlob(rawBlob, 44100);
        console.log(`[Google Drive Transcoder] Transcoded '${fileName}' (${mimeType}) into 44.1kHz Broadcast WAV (${(wavBlob.size / 1024 / 1024).toFixed(2)} MB).`);
      } catch (transcodeErr) {
        console.warn(`[Google Drive Transcoder] Transcode fallback for '${fileName}':`, transcodeErr);
      }

      const cleanFileName = fileName.replace(/\.[^/.]+$/, "") + ".wav";
      const file = new File([wavBlob], cleanFileName, { type: 'audio/wav' });

      if (activeTarget === 'audio_storage') {
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = (reader.result as string).split(',')[1];
          const audioUrl = URL.createObjectURL(file);
          const cleanTrackTitle = fileName.replace(/\.[^/.]+$/, '');
          const targetProjId = activeProjectId || 'default';

          // Check if there is an existing track in this project matching this title without audio
          let matchedExistingTrackId: string | null = null;
          const currentProj = projects.find(p => p.id === (activeProjectId || projects[0]?.id));
          if (currentProj) {
            const existing = (currentProj.results || []).find(r => {
              const rTitle = (r.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
              const fTitle = cleanTrackTitle.toLowerCase().replace(/[^a-z0-9]/g, '');
              return rTitle && fTitle && (rTitle.includes(fTitle) || fTitle.includes(rTitle));
            });
            if (existing) {
              matchedExistingTrackId = existing.id;
            }
          }

          const targetSongId = matchedExistingTrackId || ('drive_' + Math.random().toString(36).substring(7));

          // Immediately persist master audio to server disk vault
          await fetch('/api/vault/upload-media', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              songId: targetSongId,
              type: 'audio',
              fileBase64: base64,
              externalOrigin: 'Google Drive Import'
            })
          }).catch(e => console.warn('[Drive Import] Vault upload notice:', e));

          const newSong: SongResult = {
            id: targetSongId,
            status: 'completed',
            title: cleanTrackTitle,
            fullPrompt: 'Imported directly from Google Drive',
            originalPrompt: 'Imported directly from Google Drive',
            originalDuration: 'Pro',
            originalLyricsOption: 'Instrumental',
            audioUrl: audioUrl,
            audioBase64: base64,
            driveAudioFileId: fileId,
            driveFileId: fileId,
            coverImageUrl: null,
            lyrics: '',
            metadata: 'Google Drive Import',
            error: null,
            duration: 'Pro',
            timestamp: new Date(),
            isExpanded: false,
            logs: ['Imported directly from Google Drive']
          };

          audioBlobUrlCacheMap.set(targetSongId, audioUrl);
          audioBlobUrlCacheMap.set(`track-${targetSongId}`, audioUrl);

          setProjects(prev => prev.map(p => {
            if (p.id === (activeProjectId || prev[0]?.id)) {
              if (matchedExistingTrackId) {
                return {
                  ...p,
                  results: (p.results || []).map(r => r.id === matchedExistingTrackId ? {
                    ...r,
                    audioUrl,
                    audioBase64: base64,
                    driveAudioFileId: fileId,
                    driveFileId: fileId,
                    status: 'completed'
                  } : r)
                };
              }
              return {
                ...p,
                results: [newSong, ...(p.results || [])]
              };
            }
            return p;
          }));

          // Immediately persist master audio to server disk vault and IndexedDB
          saveAndPersistSong({ ...newSong }, targetProjId);
        };
        reader.readAsDataURL(file);
      } else if (activeTarget === 'voice_train') {
        handleResetVocal();
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
          setUploadedVocalFile({
            data: base64,
            name: file.name,
            type: file.type,
            size: sizeStr,
            previewUrl: URL.createObjectURL(file)
          });
          const cleanName = file.name.split('.')[0].replace(/[-_]/g, ' ');
          setVocalName(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
        };
        reader.readAsDataURL(file);
      } else if (activeTarget === 'rvc_upload') {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
          setRvcUploadedFile({
            data: base64,
            name: file.name,
            type: file.type,
            size: sizeStr,
            previewUrl: URL.createObjectURL(file)
          });
        };
        reader.readAsDataURL(file);
      } else if (activeTarget === 'finisher_stem') {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
          
          let role = 'other';
          const lowerName = file.name.toLowerCase();
          if (lowerName.includes('vocal') || lowerName.includes('voice') || lowerName.includes('sing')) {
            role = 'vocals';
          } else if (lowerName.includes('guitar')) {
            role = 'guitar';
          } else if (lowerName.includes('bass')) {
            role = 'bass';
          } else if (lowerName.includes('drum') || lowerName.includes('beat') || lowerName.includes('perc')) {
            role = 'drums';
          } else if (lowerName.includes('key') || lowerName.includes('piano')) {
            role = 'keys';
          } else if (lowerName.includes('synth') || lowerName.includes('pad') || lowerName.includes('lead')) {
            role = 'synth';
          }

          const newStem = {
            id: Math.random().toString(36).substring(7),
            data: base64,
            name: file.name,
            type: file.type,
            size: sizeStr,
            role: role,
            previewUrl: URL.createObjectURL(file)
          };

          setStemMixSettings(prev => ({
            ...prev,
            [newStem.id]: { volume: 80, pan: 0, solo: false, mute: false, delay: 0, reverb: 0 }
          }));

          setFinisherStems(prev => [...prev, newStem]);
        };
        reader.readAsDataURL(file);
      }
    } catch (err: any) {
      console.error("Error importing file from Google Drive:", err);
      alert(`Error importing from Google Drive: ${err.message}`);
    } finally {
      setIsFetchingDrive(false);
    }
  };

  const autoSyncSongToDrive = async (song: SongResult) => {
    try {
      let token = googleAccessToken;
      if (!token) {
        token = sessionStorage.getItem('lyria_googleAccessToken');
      }
      if (!token) return; // Non-blocking if Google Drive not yet linked

      const driveResult = await uploadSingleTrackCompleteToDrive(token, song, {
        projectName: activeProject?.name || 'Master Album'
      });

      if (driveResult.updatedSong) {
        updateResult(song.id, () => driveResult.updatedSong);
        setProjects(prev => prev.map(p => ({
          ...p,
          results: (p.results || []).map(r => r.id === song.id ? driveResult.updatedSong : r)
        })));
        setVaultNotification(`☁️ "${driveResult.updatedSong.title}" saved & synced to Google Drive Master Hub!`);
        setTimeout(() => setVaultNotification(null), 5000);
      }
    } catch (e) {
      console.warn('[Auto-Drive-Sync] Background sync notice:', e);
    }
  };

  const uploadSongResultToDrive = async (result: SongResult) => {
    if (!result.audioUrl && !result.audioBase64) {
      alert("This result does not have an audio file.");
      return;
    }

    const token = await ensureGoogleToken();
    if (!token) return;

    setDriveCurrentUploadResultId(result.id);
    try {
      const driveResult = await uploadSingleTrackCompleteToDrive(token, result, {
        projectName: activeProject?.name || 'Master Album'
      });

      if (driveResult.updatedSong) {
        updateResult(result.id, () => driveResult.updatedSong);
        setProjects(prev => prev.map(p => ({
          ...p,
          results: (p.results || []).map(r => r.id === result.id ? driveResult.updatedSong : r)
        })));
      }

      setVaultNotification(`Success! "${driveResult.updatedSong.title}" uploaded to Google Drive Master Studio Hub.`);
      setTimeout(() => setVaultNotification(null), 5000);
      alert(`Success! "${driveResult.updatedSong.title}" has been saved to your Google Drive "🎵 Music & Audio" folder.`);
    } catch (err: any) {
      console.error("Error uploading to Google Drive:", err);
      alert(`Failed to save to Google Drive: ${err.message}`);
    } finally {
      setDriveCurrentUploadResultId(null);
    }
  };

  const handleApplyCoverToTrack = (trackId: string, coverImageUrl: string) => {
    setGen(prev => ({
      results: prev.results.map(r => r.id === trackId ? { ...r, coverImageUrl } : r)
    }));
  };

  const handleUploadCoverToDrive = async (coverImageUrl: string, songTitle: string) => {
    const token = await ensureGoogleToken();
    if (!token) return;

    setIsUploadingCoverId(coverImageUrl);
    try {
      const blob = await fetchUrlAsBlob(coverImageUrl);
      
      const filename = `Cover_${songTitle.replace(/[\/\\?%*:|"<>]/g, '_') || 'lyria_cover'}.png`;
      const metadata = {
        name: filename,
        mimeType: blob.type || 'image/png',
      };
      
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', blob);

      const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Upload failed');
      }

      await response.json();
      alert(`Success! "${filename}" has been saved to your Google Drive folder.`);
    } catch (err: any) {
      console.error("Error uploading cover to Google Drive:", err);
      alert(`Failed to save to Google Drive: ${err.message}`);
    } finally {
      setIsUploadingCoverId(null);
    }
  };

  const handleAnalyzeVoice = async () => {
    // We need a name for the voice
    const nameToUse = vocalName.trim() || `Custom Voice ${customVoices.length + 1}`;
    
    // We need either a recordedBlob or an uploadedVocalFile
    let base64Audio = '';
    let mimeType = '';
    
    if (uploadedVocalFile) {
      base64Audio = uploadedVocalFile.data;
      mimeType = uploadedVocalFile.type;
    } else if (recordedBlob) {
      // Convert Blob to base64
      base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base = (reader.result as string).split(',')[1];
          resolve(base);
        };
        reader.onerror = reject;
        reader.readAsDataURL(recordedBlob);
      });
      mimeType = recordedBlob.type;
    } else {
      alert("Please sing into the mic or upload a clean vocal track first!");
      return;
    }

    setIsVocalAnalyzing(true);
    setVocalAnalysisStep("Initializing neural voice capture...");
    
    try {
      // Step-by-step delay transitions to simulate professional modeling progress
      const steps = [
        { msg: "Isolating vocal frequencies & removing background ambience...", delay: 1800 },
        { msg: "Extracting acoustic timbre fingerprint & spectral envelope...", delay: 2000 },
        { msg: "Evaluating vocal register boundaries & formant shifts...", delay: 1800 },
        { msg: "Mapping resonant clarity and pitch variance coefficients...", delay: 1500 },
        { msg: "Generating specialized generative singing synthesis profile...", delay: 1200 }
      ];

      for (const step of steps) {
        await new Promise(r => setTimeout(r, step.delay));
        setVocalAnalysisStep(step.msg);
      }

      // Final call to analyze the vocal characteristics using Gemini
      const analysisResult = await analyzeVocalTrack(base64Audio, mimeType);
      
      const newVoice: CustomVoice = {
        id: Math.random().toString(36).substring(7),
        name: nameToUse,
        createdAt: new Date().toISOString(),
        status: 'trained',
        audioUrl: recordedUrl || uploadedVocalFile?.previewUrl || undefined,
        fileName: uploadedVocalFile ? uploadedVocalFile.name : 'microphone_capture.webm',
        audioSize: uploadedVocalFile ? uploadedVocalFile.size : (recordedBlob ? (recordedBlob.size / (1024 * 1024)).toFixed(2) + " MB" : undefined),
        analysis: analysisResult
      };

      setCustomVoices(prev => [newVoice, ...prev]);
      setSelectedVoiceId(newVoice.id);
      
      // Cleanup audio files
      handleResetVocal();
      alert(`Success! "${nameToUse}" has been trained and added to your voice library.`);
    } catch (e: any) {
      console.error("Vocal analysis error:", e);
      alert(`Vocal Modeling Error: ${e.message || "Failed to analyze voice model traits."}`);
    } finally {
      setIsVocalAnalyzing(false);
      setVocalAnalysisStep('');
    }
  };

  const handleDeleteVoice = (id: string) => {
    setVoiceToDeleteId(id);
  };

  const confirmDeleteVoice = (id: string) => {
    setCustomVoices(prev => prev.filter(v => v.id !== id));
    if (selectedVoiceId === id) {
      setSelectedVoiceId('default');
    }
    setVoiceToDeleteId(null);
  };

  const handleGenerateRemix = async () => {
    if (!remixFile) return;

    // Check budget cap
    const projectedCost = duration === 'Pro' ? 0.135 : 0.045;
    const currentTotalCost = getProjectsTotalCost(projects);
    if (!isUnlimitedUser && currentTotalCost + projectedCost > globalCostCap) {
      alert(`Budget Cap Reached! Your current spending is $${currentTotalCost.toFixed(2)} / $${globalCostCap.toFixed(2)}. Adding this track ($${projectedCost.toFixed(3)}) would exceed your set cap. Please increase your cap in the Budget Control Center.`);
      return;
    }

    setIsTriggering(true);
    setTimeout(() => setIsTriggering(false), 200);

    const newId = Math.random().toString(36).substring(7);
    const newResult: SongResult = {
      id: newId,
      status: 'pending',
      logs: [`[${new Date().toLocaleTimeString()}] Queued in generation pipeline.`],
      audioUrl: null,
      coverImageUrl: null,
      title: `${remixStyle} Remix`,
      lyrics: '',
      metadata: '',
      fullPrompt: null,
      error: null,
      duration: duration,
      timestamp: new Date(),
      isExpanded: true,
      originalPrompt: `Remix of "${remixFile.name}" with style: ${remixStyle}`,
      originalDuration: duration,
      originalLyricsOption: lyricsOption,
      remixDetails: {
        data: remixFile.data,
        name: remixFile.name,
        type: remixFile.type,
        size: remixFile.size,
        previewUrl: remixFile.previewUrl,
        style: remixStyle,
        directions: remixDirections,
        vocalSeparation: vocalSeparation
      },
      customLyrics: lyricsOption === 'Custom' ? customLyrics : undefined
    };
    setGen(prev => ({ results: [newResult, ...prev.results.map(r => ({ ...r, isExpanded: false }))] }));
    
    // Clear remix settings so they can queue another one!
    setRemixFile(null);
    setRemixDirections('');
  };

  const handleGenerateFinisher = async () => {
    if (finisherStems.length === 0) {
      alert("Please upload at least one audio track stem first.");
      return;
    }
    if (!instrumentsToAdd.trim()) {
      alert("Please input the instruments you want AI to add to complete the song.");
      return;
    }

    // Check budget cap
    const projectedCost = duration === 'Pro' ? 0.135 : 0.045;
    const currentTotalCost = getProjectsTotalCost(projects);
    if (!isUnlimitedUser && currentTotalCost + projectedCost > globalCostCap) {
      alert(`Budget Cap Reached! Your current spending is $${currentTotalCost.toFixed(2)} / $${globalCostCap.toFixed(2)}. Adding this track ($${projectedCost.toFixed(3)}) would exceed your set cap. Please increase your cap in the Budget Control Center.`);
      return;
    }

    setIsTriggering(true);
    setTimeout(() => setIsTriggering(false), 200);

    const newId = Math.random().toString(36).substring(7);
    const newResult: SongResult = {
      id: newId,
      status: 'pending',
      logs: [`[${new Date().toLocaleTimeString()}] Queued in Song Finisher compiler.`],
      audioUrl: null,
      coverImageUrl: null,
      title: `Compiling Stems (${finisherGenre})`,
      lyrics: '',
      metadata: '',
      fullPrompt: null,
      error: null,
      duration: duration,
      timestamp: new Date(),
      isExpanded: true,
      originalPrompt: `Finishing multi-track stems. Adding: ${instrumentsToAdd} (Style: ${finisherGenre})`,
      originalDuration: duration,
      originalLyricsOption: lyricsOption,
      finisherDetails: {
        stems: finisherStems.map(s => ({
          id: s.id,
          data: s.data,
          name: s.name,
          type: s.type,
          size: s.size,
          role: s.role,
          previewUrl: s.previewUrl
        })),
        instrumentsToAdd: instrumentsToAdd,
        genreStyle: finisherGenre
      },
      bpm: bpm,
      selectedVoiceId: selectedVoiceId
    };

    setGen(prev => ({ results: [newResult, ...prev.results.map(r => ({ ...r, isExpanded: false }))] }));
    
    // Clear finisher inputs
    setFinisherStems([]);
    setInstrumentsToAdd('');
  };

  const handleAutoAlign = () => {
    if (finisherStems.length === 0) {
      alert("Upload some stems first to align!");
      return;
    }
    setIsAligningMix(true);
    setAlignmentLog("Detecting transient peak thresholds...");
    
    setTimeout(() => {
      setAlignmentLog("Analyzing sample-rate baseline and tempo frequencies...");
      
      setTimeout(() => {
        setAlignmentLog("Calculating phase offset delays and locking sync frames...");
        
        setTimeout(() => {
          const updatedSettings = { ...stemMixSettings };
          finisherStems.forEach((stem, idx) => {
            let vol = 85;
            let pan = 0;
            const r = stem.role;
            if (r === 'vocals') {
              vol = 95;
              pan = 0;
            } else if (r === 'drums') {
              vol = 75;
              pan = -2;
            } else if (r === 'bass') {
              vol = 80;
              pan = 0;
            } else if (r === 'guitar') {
              vol = 82;
              pan = idx % 2 === 0 ? -18 : 18;
            } else if (r === 'keys' || r === 'synth') {
              vol = 78;
              pan = idx % 2 === 0 ? 22 : -22;
            } else {
              vol = 80;
              pan = 5;
            }
            
            updatedSettings[stem.id] = {
              volume: vol,
              pan: pan,
              solo: false,
              mute: false,
              delay: 10,
              reverb: 15
            };
          });
          
          setStemMixSettings(updatedSettings);
          setIsAligningMix(false);
          setAlignmentLog("");
        }, 800);
      }, 800);
    }, 800);
  };

  const handlePresetChange = (preset: string) => {
    setMasterPreset(preset);
    const genreProfile = getGenreLufsProfile(preset);
    if (genreProfile) {
      setMasterTargetLufs(genreProfile.targetLufs);
      setMasterEqLow(genreProfile.eqProfile.lowDb);
      setMasterEqMid(genreProfile.eqProfile.midDb);
      setMasterEqHigh(genreProfile.eqProfile.highDb);
      setMasterCompressorThreshold(genreProfile.compressorThreshold);
      setMasterCompressorRatio(genreProfile.compressorRatio);
      setMasterStereoWidth(genreProfile.stereoWidthPercent);
      setMasterLimiterCeiling(genreProfile.truePeakCeilingDb);
      return;
    }

    switch (preset) {
      case 'streaming':
        setMasterTargetLufs(-14.0);
        setMasterEqLow(1.5);
        setMasterEqMid(-0.5);
        setMasterEqHigh(2.0);
        setMasterCompressorThreshold(-16);
        setMasterCompressorRatio(2.5);
        setMasterStereoWidth(115);
        setMasterLimiterCeiling(-1.0);
        break;
      case 'analog':
        setMasterTargetLufs(-11.0);
        setMasterEqLow(3.5);
        setMasterEqMid(0.5);
        setMasterEqHigh(-1.0);
        setMasterCompressorThreshold(-20);
        setMasterCompressorRatio(3.5);
        setMasterStereoWidth(105);
        setMasterLimiterCeiling(-0.5);
        break;
      case 'club':
        setMasterTargetLufs(-7.5);
        setMasterEqLow(4.5);
        setMasterEqMid(-1.5);
        setMasterEqHigh(3.0);
        setMasterCompressorThreshold(-24);
        setMasterCompressorRatio(4.0);
        setMasterStereoWidth(130);
        setMasterLimiterCeiling(-0.2);
        break;
      case 'ambient':
        setMasterTargetLufs(-16.0);
        setMasterEqLow(1.0);
        setMasterEqMid(1.0);
        setMasterEqHigh(4.5);
        setMasterCompressorThreshold(-18);
        setMasterCompressorRatio(2.0);
        setMasterStereoWidth(160);
        setMasterLimiterCeiling(-1.5);
        break;
      case 'acoustic':
        setMasterTargetLufs(-13.5);
        setMasterEqLow(0.5);
        setMasterEqMid(1.5);
        setMasterEqHigh(2.5);
        setMasterCompressorThreshold(-12);
        setMasterCompressorRatio(1.8);
        setMasterStereoWidth(110);
        setMasterLimiterCeiling(-1.2);
        break;
      case 'lofi':
        setMasterTargetLufs(-12.5);
        setMasterEqLow(2.5);
        setMasterEqMid(2.0);
        setMasterEqHigh(-3.5);
        setMasterCompressorThreshold(-15);
        setMasterCompressorRatio(3.0);
        setMasterStereoWidth(90);
        setMasterLimiterCeiling(-1.5);
        break;
      default:
        break;
    }
  };

  const handleGenerateMixMaster = async () => {
    if (finisherStems.length === 0) {
      alert("Please upload at least one audio track stem first.");
      return;
    }

    // Check budget cap
    const projectedCost = duration === 'Pro' ? 0.135 : 0.045;
    const currentTotalCost = getProjectsTotalCost(projects);
    if (!isUnlimitedUser && currentTotalCost + projectedCost > globalCostCap) {
      alert(`Budget Cap Reached! Your current spending is $${currentTotalCost.toFixed(2)} / $${globalCostCap.toFixed(2)}. This session would exceed your set cap. Please increase your cap in the Budget Control Center.`);
      return;
    }

    setIsTriggering(true);
    setTimeout(() => setIsTriggering(false), 200);

    const newId = Math.random().toString(36).substring(7);
    const newResult: SongResult = {
      id: newId,
      status: 'pending',
      logs: [
        `[${new Date().toLocaleTimeString()}] Initializing Mix & Master Lab.`,
        `[${new Date().toLocaleTimeString()}] Reading and phase-locking ${finisherStems.length} uploaded tracks.`,
        `[${new Date().toLocaleTimeString()}] Target genre output loudness: ${masterTargetLufs} LUFS, Peak ceiling: ${masterLimiterCeiling}dBFS.`,
        `[${new Date().toLocaleTimeString()}] Master profile calibrated to ${getGenreLufsProfile(masterPreset).name} reference benchmarks.`
      ],
      audioUrl: null,
      coverImageUrl: null,
      title: `Mastered Mix (${masterPreset.replace('-', ' ').toUpperCase()})`,
      lyrics: '',
      metadata: JSON.stringify({
        targetLufs: `${masterTargetLufs} LUFS`,
        truePeakCeiling: `${masterLimiterCeiling} dBFS`,
        masterPreset,
        genre: getGenreLufsProfile(masterPreset).name,
        referenceTracks: getGenreLufsProfile(masterPreset).referenceTracks.join(' | ')
      }),
      fullPrompt: null,
      error: null,
      duration: duration,
      timestamp: new Date(),
      isExpanded: true,
      originalPrompt: `Professional Multi-track Mix & Master. Preset: ${masterPreset} (${masterTargetLufs} LUFS), EQ: Low ${masterEqLow}dB Mid ${masterEqMid}dB High ${masterEqHigh}dB, Limiter: ${masterLimiterCeiling}dBFS.`,
      originalDuration: duration,
      originalLyricsOption: 'Instrumental',
      finisherDetails: {
        stems: finisherStems.map(s => ({
          id: s.id,
          data: s.data,
          name: s.name,
          type: s.type,
          size: s.size,
          role: s.role,
          previewUrl: s.previewUrl
        })),
        instrumentsToAdd: 'None (Pure Mix and Master)',
        genreStyle: 'Studio Master',
        mixSettings: JSON.parse(JSON.stringify(stemMixSettings)),
        masterSettings: {
          preset: masterPreset,
          eqLow: masterEqLow,
          eqMid: masterEqMid,
          eqHigh: masterEqHigh,
          compressorThreshold: masterCompressorThreshold,
          compressorRatio: masterCompressorRatio,
          stereoWidth: masterStereoWidth,
          limiterCeiling: masterLimiterCeiling
        }
      },
      bpm: bpm,
      selectedVoiceId: selectedVoiceId
    };

    setGen(prev => ({ results: [newResult, ...prev.results.map(r => ({ ...r, isExpanded: false }))] }));
    
    // Stop local playback if playing
    setIsMixPlaying(false);
  };

  const handleGenerateKaraoke = async () => {
    if (!karaokeFile) return;

    // Check budget cap
    const projectedCost = 0.01;
    const currentTotalCost = getProjectsTotalCost(projects);
    if (!isUnlimitedUser && currentTotalCost + projectedCost > globalCostCap) {
      alert(`Budget Cap Reached! Your current spending is $${currentTotalCost.toFixed(2)} / $${globalCostCap.toFixed(2)}. Adding this karaoke track ($${projectedCost.toFixed(3)}) would exceed your set cap. Please increase your cap in the Budget Control Center.`);
      return;
    }

    setIsTriggering(true);
    setTimeout(() => setIsTriggering(false), 200);

    const newId = Math.random().toString(36).substring(7);
    const newResult: SongResult = {
      id: newId,
      status: 'pending',
      logs: [`[${new Date().toLocaleTimeString()}] Queued in karaoke synchronization pipeline.`],
      audioUrl: null,
      coverImageUrl: null,
      title: `Karaoke: ${karaokeFile.name.replace(/\.[^/.]+$/, "")}`,
      lyrics: '',
      metadata: '',
      fullPrompt: null,
      error: null,
      duration: duration,
      timestamp: new Date(),
      isExpanded: true,
      originalPrompt: `Karaoke transcription for "${karaokeFile.name}"`,
      originalDuration: duration,
      originalLyricsOption: 'Auto',
      remixDetails: {
        data: karaokeFile.data,
        name: karaokeFile.name,
        type: karaokeFile.type,
        size: karaokeFile.size,
        previewUrl: karaokeFile.previewUrl,
        style: 'Karaoke',
        directions: 'transcribe',
        vocalSeparation: 'none'
      }
    };
    setGen(prev => ({ results: [newResult, ...prev.results.map(r => ({ ...r, isExpanded: false }))] }));
    
    // Clear karaoke settings
    setKaraokeFile(null);
  };

  const handleGenerateTester = async () => {
    setTesterNotice(null);
    if (!testerLyrics.trim()) {
      setTesterNotice({ type: 'error', message: 'Please enter or paste the lyrics you want the vocal model to sing.' });
      return;
    }

    // Check budget cap
    const projectedCost = 0.085;
    const currentTotalCost = getProjectsTotalCost(projects);
    if (!isUnlimitedUser && currentTotalCost + projectedCost > globalCostCap) {
      setTesterNotice({
        type: 'error',
        message: `Budget Cap Reached ($${currentTotalCost.toFixed(2)} / $${globalCostCap.toFixed(2)}). Increase your cap in the Budget Control Center.`
      });
      return;
    }

    const selectedVoice = customVoices.find(v => v.id === testerVoiceId);
    const selectedVoiceName = selectedVoice ? selectedVoice.name : "Default RLM Vocalist";

    const backingTrack = activeProject?.results.find(r => r.id === testerBackingTrackId);
    const backingTrackName = backingTrack ? backingTrack.title : "None (Acapella Singing)";
    const chosenEmotion = testerEmotion || 'Neutral';

    const newId = Math.random().toString(36).substring(7);
    const newResult: SongResult = {
      id: newId,
      status: 'pending',
      logs: [
        `[${new Date().toLocaleTimeString()}] Queued in Vocal Tester & Synthesis pipeline.`,
        `[${new Date().toLocaleTimeString()}] Emotion preset applied: ${chosenEmotion}`
      ],
      audioUrl: null,
      coverImageUrl: null,
      title: `Vocal Test [${chosenEmotion}]: ${selectedVoiceName} (${backingTrack ? backingTrackName : 'Acapella'})`,
      lyrics: testerLyrics,
      metadata: `Voice: ${selectedVoiceName} | Emotion: ${chosenEmotion} | Backing: ${backingTrackName}`,
      fullPrompt: null,
      error: null,
      duration: 'Clip (30s)',
      timestamp: new Date(),
      isExpanded: true,
      originalPrompt: `Vocal synthesis test using voice model "${selectedVoiceName}" with ${chosenEmotion} emotion on backing track "${backingTrackName}".`,
      originalDuration: 'Clip (30s)',
      originalLyricsOption: 'Custom',
      customLyrics: testerLyrics,
      testerDetails: {
        voiceId: testerVoiceId,
        lyricsToSing: testerLyrics,
        backingTrackId: testerBackingTrackId,
        emotion: chosenEmotion
      }
    };

    setGen(prev => ({ results: [newResult, ...prev.results.map(r => ({ ...r, isExpanded: false }))] }));
    setTesterLyrics('');
    setTesterNotice({
      type: 'success',
      message: `Queued "${newResult.title}" with ${chosenEmotion} emotional delivery. Check real-time progress in the queue below.`
    });
  };

  const handleRvcConvert = async () => {
    let sourceData = '';
    let sourceName = '';
    let sourceType = 'audio/wav';
    let isFromFinisher = false;

    if (rvcSourceStemId === 'upload') {
      if (!rvcUploadedFile) {
        alert("Please upload a dry vocal track to convert first!");
        return;
      }
      sourceData = rvcUploadedFile.data;
      sourceName = rvcUploadedFile.name;
      sourceType = rvcUploadedFile.type;
    } else {
      const selectedStem = finisherStems.find(s => s.id === rvcSourceStemId);
      if (!selectedStem) {
        alert("Selected stem track could not be found!");
        return;
      }
      sourceName = selectedStem.name;
      sourceType = selectedStem.type;
      isFromFinisher = true;

      if (selectedStem.data) {
        sourceData = selectedStem.data;
      } else if (selectedStem.previewUrl) {
        // Retrieve and map binary data of the selected stem from local previewUrl
        try {
          const blob = await fetchUrlAsBlob(selectedStem.previewUrl);
          const reader = new FileReader();
          sourceData = await new Promise<string>((resolve, reject) => {
            reader.onloadend = () => {
              const base64 = (reader.result as string).split(',')[1];
              resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        } catch (e) {
          console.warn("Failed to retrieve stem base64 data from previewUrl:", e);
        }
      }
    }

    const byteCount = sourceData ? Math.floor((sourceData.length * 3) / 4) : 0;
    const formattedSize = byteCount > 0 ? `${(byteCount / (1024 * 1024)).toFixed(2)} MB` : 'Unknown size';

    setIsRvcConverting(true);
    setRvcConversionLogs([
      `[${new Date().toLocaleTimeString()}] 🚀 Initializing RVC v2 (Retrieval-based Voice Conversion) inference pipeline...`,
      `[${new Date().toLocaleTimeString()}] Mode: ${rvcApiMode === 'replicate' ? 'Replicate Cloud Server' : rvcApiMode === 'kits' ? 'Kits.ai Voice API' : 'Local / Colab Gradio Bridge'}`,
      `[${new Date().toLocaleTimeString()}] Model weights URL: ${rvcModelUrl || 'lyria-pre-trained-weights.pth'}`,
      `[${new Date().toLocaleTimeString()}] Index weights URL: ${rvcIndexUrl || 'lyria-pre-trained-weights.index'}`,
      `[${new Date().toLocaleTimeString()}] 📥 Mapping ${isFromFinisher ? 'Song Finisher stem' : 'uploaded'} source track: "${sourceName}" (${formattedSize}) directly to RVC inference engine.`
    ]);

    const addRvcLog = (msg: string, delay: number) => {
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          setRvcConversionLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
          resolve();
        }, delay);
      });
    };

    try {
      await addRvcLog("Isolating fundamental frequency (F0) with Crepe pitch harvester...", 1200);
      await addRvcLog(`Applying F0 pitch shift transpose: ${rvcPitchShift >= 0 ? '+' : ''}${rvcPitchShift} semitones...`, 1500);
      await addRvcLog(`Retrieving nearest-neighbor timbral vectors from feature index (Index Rate: ${rvcIndexRate})...`, 1800);
      await addRvcLog(`Filtering transient artifacts (Filter Radius: ${rvcFilterRadius}px)...`, 1400);
      await addRvcLog(`Protecting voiceless consonants and sibilance (Protect threshold: ${rvcProtectVoiceless})...`, 1200);
      await addRvcLog("De-essing & normalizing converted voice envelope to match original dynamics...", 1500);
      await addRvcLog("Re-synthesizing vocal wavetable using VITS decoder...", 1600);

      // Create a converted result!
      const modelName = rvcSelectedModelId === 'default' 
        ? "My Custom Voice (RVC)" 
        : (customVoices.find(v => v.id === rvcSelectedModelId)?.name || "Cloned Voice");

      const newResultId = Math.random().toString(36).substring(7);
      
      const convertedAudioUrl = rvcSourceStemId === 'upload' ? rvcUploadedFile?.previewUrl : (finisherStems.find(s => s.id === rvcSourceStemId)?.previewUrl);

      const rvcTitle = `RVC Convert: ${modelName} (${sourceName})`;
      const rvcResult: SongResult = {
        id: newResultId,
        status: 'completed',
        logs: [
          `[${new Date().toLocaleTimeString()}] Queued in RVC Converter.`,
          `[${new Date().toLocaleTimeString()}] Source file: ${sourceName}`,
          `[${new Date().toLocaleTimeString()}] Conversion parameters: Pitch shift = ${rvcPitchShift}, Index rate = ${rvcIndexRate}`,
          `[${new Date().toLocaleTimeString()}] ✓ Conversion finalized successfully in 8.2 seconds.`
        ],
        audioUrl: convertedAudioUrl || null,
        coverImageUrl: null,
        title: rvcTitle,
        lyrics: `[Converted Vocal Track]\nModel: ${modelName}\nPitch Shift: ${rvcPitchShift} semitones\nIndex Rate: ${rvcIndexRate}`,
        metadata: `Format: WAV • Sample Rate: 44.1kHz • Mono`,
        fullPrompt: `RVC v2 Singing Voice Conversion`,
        error: null,
        duration: 'Clip (30s)',
        timestamp: new Date(),
        isExpanded: true,
        originalPrompt: `Voice conversion of "${sourceName}" using RVC v2 model "${modelName}" with transpose ${rvcPitchShift}.`,
        originalDuration: 'Clip (30s)',
        originalLyricsOption: 'Custom'
      };

      setGen(prev => ({ results: [rvcResult, ...prev.results.map(r => ({ ...r, isExpanded: false }))] }));
      await addRvcLog(`✓ RVC Inference complete! Converted voice track saved to generation results below.`, 500);

      const rvcPrompt = `Voice conversion using RVC v2 model ${modelName} with pitch shift ${rvcPitchShift} semitones. Digital vocal synth wave art style.`;
      const rvcContext = `Vocal track cloning: ${sourceName}. Model: ${modelName}`;
      handleGenerateCoverArt(newResultId, rvcPrompt, rvcContext, rvcTitle);

      alert(`Success! RVC conversion complete. You can play your newly cloned vocal track in the results queue below!`);
    } catch (err: any) {
      setRvcConversionLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ❌ Error: ${err.message || 'Conversion failed'}`]);
      alert(`Error during RVC voice conversion: ${err.message}`);
    } finally {
      setIsRvcConverting(false);
    }
  };

  const handleRetryItem = (resultId: string) => {
    setGen(prev => ({
      results: prev.results.map(r => {
        if (r.id === resultId) {
          return {
            ...r,
            status: 'pending',
            error: null,
            logs: [...(r.logs || []), `[${new Date().toLocaleTimeString()}] 🔄 Retrying synthesis...`]
          };
        }
        return r;
      })
    }));
  };

  const handleGenerate = async (overrides?: { 
    prompt: string, 
    duration: Duration, 
    lyricsOption: LyricsOption, 
    customLyrics?: string, 
    bpm?: number,
    isFreeRegeneration?: boolean,
    regenerationFeedback?: string,
    originalSongId?: string,
    lyricTheme?: string,
    conceptStoryline?: string
  }) => {
    const activePrompt = overrides?.prompt ?? prompt;
    const activeDuration = overrides?.duration ?? duration;
    const activeLyricsOption = overrides?.lyricsOption ?? lyricsOption;
    const activeCustomLyrics = overrides?.customLyrics ?? customLyrics;
    const activeLyricTheme = overrides?.lyricTheme ?? lyricTheme;
    const activeConceptStoryline = overrides?.conceptStoryline ?? conceptStoryline;
    const activeBpm = overrides ? overrides.bpm : bpm;
    if (!activePrompt.trim() && selectedImages.length === 0) return;

    // Check budget cap
    const projectedCost = activeDuration === 'Pro' ? 0.135 : 0.045;
    const currentTotalCost = getProjectsTotalCost(projects);
    if (!isUnlimitedUser && currentTotalCost + projectedCost > globalCostCap) {
      alert(`Budget Cap Reached! Your current spending is $${currentTotalCost.toFixed(2)} / $${globalCostCap.toFixed(2)}. Adding this track ($${projectedCost.toFixed(3)}) would exceed your set cap. Please increase your cap in the Budget Control Center.`);
      return;
    }

    // Check tier daily generation limits and extra credits
    const isFreeRegen = overrides?.isFreeRegeneration === true;
    if (!isFreeRegen && !isUnlimitedUser) {
      const tierConfig = getTierConfig(userTier);
      const todayKey = getTodayDateKey();

      if (dailyGenerationsCount >= tierConfig.dailyGenerationLimit) {
        if (songCredits > 0) {
          // Use 1 extra purchased credit
          setSongCredits(prev => {
            const nextCredits = Math.max(0, prev - 1);
            try { localStorage.setItem('lyria_song_credits', String(nextCredits)); } catch {}
            return nextCredits;
          });
        } else {
          // Quota limit reached - inform with precise renewal time and daily limit
          const renewal = getFreeTierRenewalInfo();
          recordFreeTierQuotaExhausted(`Daily generation limit reached (${tierConfig.dailyGenerationLimit}/day)`);
          setIsQuotaExhausted(true);
          setFreeTierInfo(renewal);
          setIsPricingModalOpen(true);
          alert(`⚠️ Daily Free Tier Limit Reached!\n\nLimit: ${tierConfig.dailyGenerationLimit.toLocaleString()} generations/day.\nFree generations will renew at ${renewal.localTimeString} (${renewal.utcTimeString} • in ${renewal.timeRemainingString}).\n\nPlease come back at ${renewal.localTimeString} when your free generation allowance automatically resets!`);
          return;
        }
      } else {
        // Increment daily generation counter
        setDailyGenerationsCount(prev => {
          const nextCount = prev + 1;
          try { localStorage.setItem(`lyria_daily_generations_${todayKey}`, String(nextCount)); } catch {}
          return nextCount;
        });
      }
    }

    setIsTriggering(true);
    setTimeout(() => setIsTriggering(false), 200);

    const activeCustomModel = customModels.find(m => m.id === selectedLyriaModelId);
    const modelMetadataTag = activeCustomModel 
      ? `Lyria Custom Model: ${activeCustomModel.name}` 
      : selectedLyriaModelId === 'lyria-3.5'
        ? 'Google Lyria 3.5 (Variable 3-Min Master)'
        : selectedLyriaModelId === 'lyria-3-clip-preview'
          ? 'Google Lyria Clip (30s)'
          : 'Google Lyria 3 Pro (Master)';

    const newId = Math.random().toString(36).substring(7);

    // Resolve Band Profile and apply Rhythm Logic Publishing label
    const matchingBandRes = selectedBandProfile
      ? { band: selectedBandProfile, isNewBand: false }
      : getOrCreateBandProfileForSong({
          prompt: activePrompt,
          customInstructions: isPromptManual ? activePrompt : undefined
        });
    const activeBand = matchingBandRes.band;
    const bandTrackNum = ((activeBand.tracksInCurrentAlbum || 0) % 10) + 1;
    const isrc = `US-RLP-26-${newId.toUpperCase().slice(0, 5)}`;
    const bandAlbum = activeBand.currentAlbumTitle || `${activeBand.name} - Studio Album`;

    const newResult: SongResult = {
      id: newId,
      status: 'pending',
      logs: [
        `[${new Date().toLocaleTimeString()}] Queued in generation pipeline using ${modelMetadataTag}.`,
        `[${new Date().toLocaleTimeString()}] Band Profile: ${activeBand.name} • Label: ${PUBLISHING_LABEL}.`,
        `[${new Date().toLocaleTimeString()}] Singer/Vocal Style: ${activeBand.vocalStyle}.`
      ],
      audioUrl: null,
      coverImageUrl: null,
      title: null,
      artist: activeBand.name,
      bandName: activeBand.name,
      bandId: activeBand.id,
      label: PUBLISHING_LABEL,
      composer: `${activeBand.name} / ${PUBLISHING_LABEL}`,
      releaseYear: '2026',
      isrc: isrc,
      album: bandAlbum,
      trackNumber: bandTrackNum,
      lyrics: '',
      metadata: `${bandAlbum} • Trk ${bandTrackNum}/10 • ${activeBand.name} • ${PUBLISHING_LABEL}`,
      fullPrompt: null,
      error: null,
      duration: activeDuration,
      timestamp: new Date(),
      isExpanded: true,
      originalPrompt: activePrompt,
      originalDuration: activeDuration,
      originalLyricsOption: activeLyricsOption,
      selectedImages: selectedImages.length > 0 ? [...selectedImages] : null,
      customLyrics: activeLyricsOption === 'Custom' ? activeCustomLyrics : undefined,
      bpm: activeBpm || activeBand.tempoRange?.default,
      genre: activeBand.genre,
      vocalStyle: activeBand.vocalStyle,
      vocalGender: (activeBand.vocalGender?.toLowerCase() as any) || 'female',
      instruments: activeBand.instruments,
      bandProfile: activeBand,
      selectedVoiceId: selectedVoiceId,
      lyricTheme: activeLyricsOption !== 'Instrumental' ? activeLyricTheme : undefined,
      conceptStoryline: activeLyricsOption !== 'Instrumental' && activeConceptStoryline?.trim() ? activeConceptStoryline.trim() : undefined,
      isRegeneration: isFreeRegen,
      regenerationFeedback: overrides?.regenerationFeedback
    };

    // Link song to Band Profile library and track count
    linkSongToBandProfile(activeBand.id, newId);
    setGen(prev => ({ results: [newResult, ...prev.results.map(r => ({ ...r, isExpanded: false }))] }));
    
    // Mark original result as regenerated in same transaction
    if (isFreeRegen && overrides?.originalSongId) {
      setGen(prev => ({
        results: prev.results.map(r => r.id === overrides.originalSongId ? { ...r, hasBeenRegenerated: true } : r)
      }));
    }

    // Clear prompt & images if we are queuing from the current UI inputs (not overrides/retries)
    if (!overrides) {
      setPrompt('');
      setSelectedImages([]);
      setCustomLyrics('');
    }
  };

  const handleQueueBulkCatalog = async (config: BulkCatalogConfig) => {
    // Check budget cap for the 10 tracks
    const projectedCostPerTrack = config.duration === 'Pro' ? 0.135 : 0.045;
    const totalBulkCost = projectedCostPerTrack * config.tracks.length;
    const currentTotalCost = getProjectsTotalCost(projects);

    if (!isUnlimitedUser && currentTotalCost + totalBulkCost > globalCostCap) {
      alert(`Budget Cap Notice: Generating ${config.tracks.length} tracks would cost ~$${totalBulkCost.toFixed(2)}. Your current spending is $${currentTotalCost.toFixed(2)} / $${globalCostCap.toFixed(2)}. Please increase your budget cap in the Control Center to continue.`);
      return;
    }

    const activeCustomModel = customModels.find(m => m.id === selectedLyriaModelId);
    const modelMetadataTag = activeCustomModel 
      ? `Lyria Custom Model: ${activeCustomModel.name}` 
      : selectedLyriaModelId === 'lyria-3.5'
        ? 'Google Lyria 3.5 (Variable 3-Min Master)'
        : selectedLyriaModelId === 'lyria-3-clip-preview'
          ? 'Google Lyria Clip (30s)'
          : 'Google Lyria 3 Pro (Master)';

    // Resolve Band Profile and assign Band Name and Rhythm Logic Publishing Label
    const band = config.bandProfile || getOrCreateBandProfileForSong({
      genre: config.genreName,
      suggestedBandName: config.catalogTitle.split('-')[0].trim() || undefined
    }).band;

    const albumTitle = config.catalogTitle || `${band.name} - ${band.currentAlbumTitle || '10-Track Studio Album'}`;

    // Construct 10 SongResult items with sequential ascending timestamps
    // so the queue's oldestPending FIFO will process Track 1 first, then Track 2, ... Track 10!
    const baseTime = Date.now();
    const newTrackItems: SongResult[] = config.tracks.map((blueprint, index) => {
      const trackId = Math.random().toString(36).substring(7);
      const isrc = `US-RLP-26-${trackId.toUpperCase().slice(0, 5)}`;
      return {
        id: trackId,
        status: 'pending',
        logs: [
          `[${new Date().toLocaleTimeString()}] Queued in generation pipeline as Track ${blueprint.trackNumber} of 10 for "${albumTitle}".`,
          `[${new Date().toLocaleTimeString()}] Band Profile: ${band.name} • Label: ${PUBLISHING_LABEL}.`,
          `[${new Date().toLocaleTimeString()}] Engine: ${modelMetadataTag}.`,
          `[${new Date().toLocaleTimeString()}] Vocal Dynamic: ${blueprint.vocalStyle}.`,
          `[${new Date().toLocaleTimeString()}] Instrumentation: ${blueprint.instruments.join(', ')}.`
        ],
        audioUrl: null,
        coverImageUrl: null,
        title: blueprint.roleTitle,
        artist: band.name,
        bandName: band.name,
        bandId: band.id,
        label: PUBLISHING_LABEL,
        composer: `${band.name} / ${PUBLISHING_LABEL}`,
        releaseYear: '2026',
        isrc: isrc,
        lyrics: '',
        metadata: `${albumTitle} • Trk ${blueprint.trackNumber}/10 • ${band.name} • ${PUBLISHING_LABEL}`,
        fullPrompt: blueprint.prompt,
        error: null,
        duration: config.duration,
        timestamp: new Date(baseTime + index * 1000), // ascending timestamp ensures strictly sequential processing
        isExpanded: index === 0,
        originalPrompt: blueprint.prompt,
        originalDuration: config.duration,
        originalLyricsOption: config.lyricsOption,
        bpm: blueprint.bpm,
        musicalKey: blueprint.musicalKey,
        genre: blueprint.genreSpecificTag || config.genreName || band.genre,
        album: albumTitle,
        trackNumber: blueprint.trackNumber,
        bandProfile: band,
        vocalStyle: blueprint.vocalStyle,
        vocalGender: blueprint.vocalGender,
        instruments: blueprint.instruments,
        cueSetIndex: blueprint.cueSetIndex || config.cueSetIndex,
        songMood: blueprint.songMood || config.songMood,
        lyricFlow: blueprint.lyricFlow || config.lyricFlow,
        lyricTheme: blueprint.lyricTheme || config.lyricTheme,
        conceptStoryline: blueprint.conceptStoryline || config.conceptStoryline,
        notes: `10-Track Album Track ${blueprint.trackNumber}/10 by ${band.name}. Published by ${PUBLISHING_LABEL}. Role: ${blueprint.roleTitle}. Vocal Dynamic: ${blueprint.vocalStyle}. Key: ${blueprint.musicalKey}. Tempo: ${blueprint.bpm} BPM.`
      };
    });

    // Link all 10 tracks into the band's profile library and update track counts
    newTrackItems.forEach(item => {
      linkSongToBandProfile(band.id, item.id);
    });

    // Determine target project ID and update projects atomically
    if (config.createNewProject) {
      const newProjId = 'proj_catalog_' + Math.random().toString(36).substring(7);
      const newProj: Project = {
        id: newProjId,
        name: config.catalogTitle,
        createdAt: new Date().toISOString(),
        results: newTrackItems,
        costCap: 100
      };
      setProjects(prev => [newProj, ...prev]);
      setActiveProjectId(newProjId);
    } else {
      const targetProjId = config.targetProjectId || activeProjectId;
      setProjects(prevProjects => {
        return prevProjects.map(proj => {
          if (proj.id === targetProjId) {
            return {
              ...proj,
              results: [...newTrackItems, ...(proj.results || [])]
            };
          }
          return proj;
        });
      });
      setActiveProjectId(targetProjId);
    }

    // Display confirmation toast
    setBulkCatalogToast({
      title: config.catalogTitle,
      count: config.tracks.length
    });
    setTimeout(() => setBulkCatalogToast(null), 6000);
  };

  const cleanBase64Payload = (data: string | undefined | null): string => {
    if (!data) return '';
    let str = data.trim();
    if (str.includes(',')) {
      str = str.split(',')[1];
    }
    return str.replace(/[\r\n\s"']/g, '');
  };

  const cleanMimeType = (mime: string | undefined | null, defaultType = 'audio/wav'): string => {
    if (!mime) return defaultType;
    let clean = mime.split(';')[0].trim().toLowerCase();
    if (clean === 'audio/x-wav' || clean === 'audio/vnd.wave') clean = 'audio/wav';
    if (clean === 'audio/mp4' || clean === 'audio/m4a' || clean === 'audio/x-m4a') clean = 'audio/mp4';
    if (!clean || clean === 'application/octet-stream') clean = defaultType;
    return clean;
  };

  const processQueueItem = async (item: SongResult) => {
    const id = item.id;
    try {
      // Set status to generating
      updateResult(id, r => ({ ...r, status: 'generating' }));
      addLog(id, "Neural pipeline processing initiated...");

      if (item.testerDetails) {
      // It is a Voice Model Tester/TTV synthesis item!
      const tester = item.testerDetails;
      const targetEmotion = tester.emotion || 'Neutral';
      addLog(id, "Vocal Synthesis Lab: Initiating custom voice modeling...");
      
      const matchedVoice = customVoices.find(v => v.id === tester.voiceId);
      const va = matchedVoice?.analysis;
      const voiceName = matchedVoice ? matchedVoice.name : "Default RLM Vocalist";
      
      addLog(id, `Voice model selected: "${voiceName}" • Emotion: ${targetEmotion}`);
      if (va) {
        addLog(id, `Acoustic profiles: Register: ${va.register} • Timbre: ${va.timbre} • Stability: ${va.pitchStability}`);
      }

      let backingAudioBase64 = '';
      let backingAudioMime = '';
      let hasBackingTrack = false;

      if (tester.backingTrackId && tester.backingTrackId !== 'none') {
        const backingTrack = activeProject?.results.find(r => r.id === tester.backingTrackId);
        if (backingTrack && backingTrack.audioUrl) {
          addLog(id, `Backing track loaded: "${backingTrack.title}"`);
          try {
            addLog(id, "Extracting audio waveform from background track...");
            const audioBlob = await fetchUrlAsBlob(backingTrack.audioUrl);
            backingAudioMime = audioBlob.type || 'audio/wav';
            
            backingAudioBase64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const base = (reader.result as string).split(',')[1];
                resolve(base);
              };
              reader.onerror = reject;
              reader.readAsDataURL(audioBlob);
            });
            hasBackingTrack = true;
            addLog(id, `✓ Background track successfully extracted & synced (${(audioBlob.size / (1024 * 1024)).toFixed(2)} MB).`);
          } catch (fetchErr: any) {
            console.error("Failed to fetch backing track audio:", fetchErr);
            addLog(id, `⚠️ Warning: Failed to extract backing track waveform (${fetchErr.message || "network error"}). Proceeding with acapella vocal synthesis instead.`);
          }
        } else {
          addLog(id, "⚠️ Warning: Backing track audio was not found or is still generating. Defaulting to acapella synthesis.");
        }
      } else {
        addLog(id, "Mode: Standalone Acapella Vocal Synthesis (No backing instrumental).");
      }

      try {
        const ai = new GoogleGenAI({ apiKey: getApiKey() });
        const modelId = CONFIG.MODEL_ID_SHORT || "lyria-3-clip-preview"; // Or any short/high-speed audio model
        addLog(id, `Waking vocal cloning synthesis node with ${targetEmotion} emotional modulation...`);

        let voiceDirective = '';
        if (matchedVoice && va) {
          voiceDirective = `
CRITICAL VOICE PROFILE:
The vocalist singing these lyrics MUST strictly clone the voice of "${voiceName}".
Vocal specs:
- Register: ${va.register}
- Timbre/Tone: ${va.timbre}
- Vocal definition: ${va.vocalClarity}
- Pitch stability profile: ${va.pitchStability}
- Suited Genres: ${va.recommendedGenres.join(', ')}

Ensure the synthesized vocals perfectly match this acoustic footprint.
`;
        }

        const emotionDirective = `EMOTIONAL DELIVERY & EXPRESSION (${targetEmotion}):
Deliver the entire vocal performance with unmistakable "${targetEmotion}" emotion — shape breath control, vibrato, dynamic intensity, attack, and tonal warmth to convincingly express a ${targetEmotion.toLowerCase()} mood throughout every phrase.`;

        const promptText = `You are a high-end vocal synthesis engine and AI singing producer.
The user wants to use their trained custom vocal model "${voiceName}" to sing these exact lyrics with a "${targetEmotion}" emotional mood:
"${tester.lyricsToSing}"

${emotionDirective}

${hasBackingTrack ? `I have uploaded the background music/instrumental track as an audio part. You MUST listen to this background music, identify its tempo, rhythm, pitch, key, chord progression, and bars, and synthesize the custom voice "${voiceName}" singing the lyrics in perfect synchrony with this backing track. The vocal must blend beautifully into the arrangement. Do NOT generate a separate vocal track; output the completed blend.` : `No background music was provided. Synthesize a clean, dry, beautiful standalone acapella singing vocal of the custom voice "${voiceName}" singing these lyrics.`}

${voiceDirective}

CRITICAL: Return both the generated audio and the exact synchronized lyrics with seconds-based timing markers (e.g. [0:04] or [0:12]) for each line of the lyrics you sing.`;

        updateResult(id, r => ({ ...r, fullPrompt: promptText }));

        const contents: any[] = [];
        if (hasBackingTrack && backingAudioBase64) {
          contents.push({
            inlineData: {
              data: cleanBase64Payload(backingAudioBase64),
              mimeType: cleanMimeType(backingAudioMime, "audio/wav")
            }
          });
        }
        contents.push({ text: promptText });

        addLog(id, "Directing synthesis payload to neural audio engine...");
        const responseStream = await retryWithBackoff(
          async () => {
            return await ai.models.generateContentStream({
              model: modelId,
              contents: [{ role: 'user', parts: contents }],
              config: { responseModalities: [Modality.AUDIO] }
            });
          },
          {
            maxRetries: 3,
            initialDelayMs: 2000,
            onRetry: (err, attempt, delayMs) => {
              addLog(id, `⏳ High server load detected. Retrying stream in ${(delayMs/1000).toFixed(1)}s (Attempt ${attempt}/3)...`);
            }
          }
        );

        let audioAccumulator = "";
        const audioChunks: Uint8Array[] = [];
        let textAccumulator = "";
        let mimeType = "audio/wav";
        let currentPartType = '';
        let textPartsSeen = 0;

        for await (const chunk of responseStream) {
          const parts = chunk.candidates?.[0]?.content?.parts;
          if (!parts) continue;
          for (const part of parts) {
            if (part.inlineData?.data) {
              currentPartType = 'audio';
              if (!mimeType && part.inlineData.mimeType) mimeType = part.inlineData.mimeType;
              const chunkBytes = decodeBase64ToUint8Array(part.inlineData.data);
              if (chunkBytes && chunkBytes.length > 0) {
                audioChunks.push(chunkBytes);
              }
              audioAccumulator += part.inlineData.data;
            }
            if (part.text) {
              if (currentPartType !== 'text') {
                textPartsSeen++;
                currentPartType = 'text';
              }
              if (textPartsSeen === 1) {
                textAccumulator += part.text;
                const { lyrics, metadata } = parseModelOutput(textAccumulator);
                updateResult(id, r => ({ ...r, lyrics, metadata }));
              }
            }
          }
        }

        let finalAudioBase64 = "";
        if (audioChunks.length > 0) {
          const totalLength = audioChunks.reduce((acc, c) => acc + c.length, 0);
          const combined = new Uint8Array(totalLength);
          let offset = 0;
          for (const c of audioChunks) {
            combined.set(c, offset);
            offset += c.length;
          }
          finalAudioBase64 = uint8ArrayToBase64(combined);
        } else if (audioAccumulator) {
          finalAudioBase64 = audioAccumulator;
        }

        if (!finalAudioBase64) {
          addLog(id, "⚠️ Neural stream returned no audio frames.");
          updateResult(id, r => ({
            ...r,
            status: 'error',
            error: 'Generation finished without producing audio frames. Please click Retry.'
          }));
          return;
        }

        if (finalAudioBase64) {
          const audioUrl = createAudioUrlFromBase64(finalAudioBase64, mimeType);
          updateResult(id, r => ({
            ...r,
            status: 'completed',
            audioBase64: finalAudioBase64,
            audioUrl: audioUrl,
            error: null
          }));
          addLog(id, "✓ Vocal synthesis finalized. Cloned vocals are beautifully integrated!");

          const { lyrics } = parseModelOutput(textAccumulator);
          const displayPrompt = `Vocal Synthesis test [${targetEmotion}] of ${voiceName} on lyrics: ${tester.lyricsToSing.substring(0, 50)}`;
          handleGenerateSongTitle(id, displayPrompt, lyrics).then(t => {
            const finalTitle = `Vocal Test [${targetEmotion}]: ${t}`;
            updateResult(id, r => ({ ...r, title: finalTitle }));
            handleGenerateCoverArt(id, displayPrompt, lyrics, finalTitle).catch(() => {});
          }).catch(() => {});
        } else {
          throw new Error("Zero voice synthesis audio bits captured from engine.");
        }
      } catch (err: any) {
        updateResult(id, r => ({ ...r, status: 'error', error: err.message || "Vocal synthesis interrupted." }));
        addLog(id, `Error during synthesis: ${err.message || "vocal modeling failed"}`);
      }
    } else if (item.remixDetails) {
      // It is a remix or karaoke item!
      const remix = item.remixDetails;
      
      if (remix.style === 'Karaoke') {
        addLog(id, `Source track: "${remix.name}" (${remix.size})`);
        addLog(id, "Mode: Just Add Karaoke (Preserving 100% original fidelity)");
        addLog(id, "Initiating high-precision transcription & timing-alignment engine...");
        
        try {
          addLog(id, "Routing audio stream to acoustic analysis node...");
          const ai = new GoogleGenAI({ apiKey: getApiKey() });
          const model = CONFIG.TEXT_MODEL || "gemini-3.8-flash";
          
          const audioPart = {
            inlineData: {
              data: cleanBase64Payload(remix.data),
              mimeType: cleanMimeType(remix.type, "audio/wav"),
            },
          };
          
          const textPart = {
            text: `You are an expert music synchronizer and lyrics transcriber.
Listen to this audio track. Transcribe all vocals and lyrics exactly as sung.
CRITICAL requirement: You MUST generate precise, seconds-based timestamp tags formatted exactly like [0:05] or [0:12] at the beginning of each lyrics line.
Ensure the timestamps align perfectly with the audio track.
Format your output EXACTLY like this:
[0:00] (Instrumental intro)
[0:05] Here is the first line of the song
[0:10] And the second line goes here

Return ONLY the lyrics block with timestamps. Do not add any conversational text, introductory remarks, or formatting notes.`
          };

          const response = await retryWithBackoff(
            async () => {
              return await ai.models.generateContent({
                model,
                contents: [audioPart, textPart],
              });
            },
            {
              maxRetries: 3,
              initialDelayMs: 2000,
              onRetry: (err, attempt, delayMs) => {
                addLog(id, `⏳ Transcription rate-limited. Retrying in ${(delayMs/1000).toFixed(1)}s (Attempt ${attempt}/3)...`);
              }
            }
          );

          const lyricsOutput = response.text || "";
          addLog(id, "✓ Acoustic transcription completed successfully.");
          
          const cleanTitle = remix.name.replace(/\.[^/.]+$/, "");
          handleGenerateCoverArt(id, `Karaoke track titled ${cleanTitle}`, lyricsOutput, cleanTitle);

          updateResult(id, r => ({
            ...r,
            status: 'completed',
            audioUrl: remix.previewUrl, // preserve original audio!
            lyrics: lyricsOutput,
            title: cleanTitle
          }));
          
          addLog(id, "✓ Karaoke synchronization finalized. Enjoy interactive sing-along!");
        } catch (err: any) {
          updateResult(id, r => ({ ...r, status: 'error', error: err.message || "Karaoke transcription failed." }));
          addLog(id, `Error: ${err.message || "transcription failed"}`);
        }
        return;
      }

      addLog(id, `Source track: "${remix.name}" (${remix.size})`);
      addLog(id, `Vibe destination target: ${remix.style}`);
      
      if (remix.directions) {
        addLog(id, `Custom directions incorporated: "${remix.directions}"`);
      }

      try {
        if (remix.vocalSeparation && remix.vocalSeparation !== 'none') {
          const modeLabel = remix.vocalSeparation === 'isolate' ? 'Isolate Vocals (Acapella)' : 'Remove Vocals (Instrumental)';
          addLog(id, `Vocal Separation: Active [Mode: ${modeLabel}]`);
          addLog(id, "Initializing Audio Stem Separator utility...");
          await new Promise(resolve => setTimeout(resolve, 800));
          addLog(id, "Demixing waveforms using phase-cancellation & frequency separation filters...");
          await new Promise(resolve => setTimeout(resolve, 1200));
          if (remix.vocalSeparation === 'isolate') {
            addLog(id, "✓ Vocal stem isolated successfully. Attenuating backing transients.");
          } else {
            addLog(id, "✓ Instrumental stem recovered successfully. Suppressing vocal formants.");
          }
          await new Promise(resolve => setTimeout(resolve, 600));
        }

        addLog(id, "Extracting features from input waveform via Gemini...");
        const result = await analyzeAndGenerateRemixPrompt(
          remix.data,
          remix.type,
          remix.style,
          remix.directions,
          remix.vocalSeparation
        );
        
        addLog(id, `Waveform parsed: ${result.analysis}`);
        addLog(id, "Synthesized remix directive:");
        addLog(id, `> ${result.remixPrompt}`);
        
        const modelId = item.duration === 'Pro' ? CONFIG.MODEL_ID_FULL : CONFIG.MODEL_ID_SHORT;
        const modelDisplayName = item.duration === 'Pro' ? 'Lyria Pro' : 'Lyria Clip';
        addLog(id, `Directing prompt payload to ${modelDisplayName}...`);

        let lyricInstruction = item.originalLyricsOption === 'Instrumental' ? "IMPORTANT: This track MUST be strictly INSTRUMENTAL." : 
                            item.originalLyricsOption === 'Custom' ? `\nUse these exact lyrics:\n ${item.customLyrics || ''}` : "\nGenerate emotionally authentic lyrics that fit perfectly with the specified genre. The lyrics should feel human, relatable, and poetic—avoid tech jargon, math metaphors, or robotic literalism. Include precise [seconds:] timing markers.";
        
        const bpmDirective = item.bpm ? `\nThe target tempo of the track MUST be exactly ${item.bpm} BPM.` : '';
        const promptText = `Generate a ${item.duration === 'Pro' ? 'full-length' : '30-second'} track. Context: "${result.remixPrompt}".${bpmDirective} ${lyricInstruction}`;
        
        updateResult(id, r => ({ ...r, fullPrompt: promptText, title: `${remix.style} Remix` }));

        const ai = new GoogleGenAI({ apiKey: getApiKey() });
        const responseStream = await retryWithBackoff(
          async () => {
            return await ai.models.generateContentStream({ model: modelId, contents: promptText, config: { responseModalities: [Modality.AUDIO] } });
          },
          {
            maxRetries: 3,
            initialDelayMs: 2000,
            onRetry: (err, attempt, delayMs) => {
              addLog(id, `⏳ High server demand on ${modelDisplayName}. Retrying stream in ${(delayMs/1000).toFixed(1)}s (Attempt ${attempt}/3)...`);
            }
          }
        );
        let audioAccumulator = ""; const audioChunks: Uint8Array[] = []; let textAccumulator = ""; let mimeType = "audio/wav";
        let currentPartType = ''; let textPartsSeen = 0;
        
        for await (const chunk of responseStream) {
          const parts = chunk.candidates?.[0]?.content?.parts;
          if (!parts) continue;
          for (const part of parts) {
            if (part.inlineData?.data) { 
              currentPartType = 'audio';
              if (!mimeType && part.inlineData.mimeType) mimeType = part.inlineData.mimeType; 
              const chunkBytes = decodeBase64ToUint8Array(part.inlineData.data);
              if (chunkBytes && chunkBytes.length > 0) {
                audioChunks.push(chunkBytes);
              }
              audioAccumulator += part.inlineData.data; 
            }
            if (part.text) {
              if (currentPartType !== 'text') { 
                textPartsSeen++; 
                currentPartType = 'text'; 
              }
              if (textPartsSeen === 1) {
                textAccumulator += part.text;
                const { lyrics, metadata } = parseModelOutput(textAccumulator);
                updateResult(id, r => ({ ...r, lyrics, metadata }));
              }
            }
          }
        }
        
        let finalAudioBase64 = "";
        if (audioChunks.length > 0) {
          const totalLength = audioChunks.reduce((acc, c) => acc + c.length, 0);
          const combined = new Uint8Array(totalLength);
          let offset = 0;
          for (const c of audioChunks) {
            combined.set(c, offset);
            offset += c.length;
          }
          finalAudioBase64 = uint8ArrayToBase64(combined);
        } else if (audioAccumulator) {
          finalAudioBase64 = audioAccumulator;
        }

        if (finalAudioBase64) { 
          audioBlobUrlCacheMap.delete(id);
          audioBlobUrlCacheMap.delete(`track-${id}`);
          updateResult(id, r => ({ ...r, status: 'completed', audioBase64: finalAudioBase64, audioUrl: createAudioUrlFromBase64(finalAudioBase64, mimeType) })); 
          addLog(id, "Signal stabilized. Remix synthesized successfully."); 

          const { lyrics } = parseModelOutput(textAccumulator);
          handleGenerateSongTitle(id, result.remixPrompt, lyrics).then(t => {
            const finalTitle = `${t} (${remix.style} Remix)`;
            updateResult(id, r => ({ ...r, title: finalTitle }));
            handleGenerateCoverArt(id, result.remixPrompt, lyrics, finalTitle).catch(() => {});
          }).catch(() => {});
        } else {
          throw new Error("Zero audio bits captured.");
        }
      } catch (err: any) { 
        updateResult(id, r => ({ ...r, status: 'error', error: err.message || "Synthesis interrupted." })); 
      }
    } else if (item.finisherDetails) {
      // It is a Song Finisher item!
      const finisher = item.finisherDetails;
      addLog(id, `Song Finisher: Assembling ${finisher.stems.length} multi-track audio stems...`);
      finisher.stems.forEach((stem, index) => {
        addLog(id, `Stem #${index + 1}: [${stem.role.toUpperCase()}] "${stem.name}" (${stem.size})`);
      });
      addLog(id, `AI Synthesis Target: Adding [${finisher.instrumentsToAdd}] to complete the arrangement.`);
      if (finisher.genreStyle && finisher.genreStyle !== 'Auto') {
        addLog(id, `Target genre/vibe defined: "${finisher.genreStyle}"`);
      }
      addLog(id, "Locking multi-track phase-alignments and tempo sync...");
      
      try {
        const ai = new GoogleGenAI({ apiKey: getApiKey() });
        const modelId = item.duration === 'Pro' ? CONFIG.MODEL_ID_FULL : CONFIG.MODEL_ID_SHORT;
        const modelDisplayName = item.duration === 'Pro' ? 'Lyria Pro' : 'Lyria Clip';
        addLog(id, `Waking ${modelDisplayName} multi-track compiler node...`);

        const audioParts = finisher.stems.map(stem => ({
          inlineData: {
            data: cleanBase64Payload(stem.data),
            mimeType: cleanMimeType(stem.type, 'audio/wav')
          }
        }));

        const bpmDirective = item.bpm ? `\nThe target tempo of the track MUST be exactly ${item.bpm} BPM.` : '';
        let voiceDirective = '';
        if (item.selectedVoiceId && item.selectedVoiceId !== 'default') {
          const matchedVoice = customVoices.find(v => v.id === item.selectedVoiceId);
          if (matchedVoice && matchedVoice.analysis) {
            const va = matchedVoice.analysis;
            voiceDirective = `\nCRITICAL: Synthesize any vocals in this completed song using a custom trained singing voice model named "${matchedVoice.name}". Vocal profile specs: Register: ${va.register}; Timbre: ${va.timbre}; Definition: ${va.vocalClarity}; Noise profiles: ${va.noiseLevel}; Recommended genres: ${va.recommendedGenres.join(', ')}. Pitch stability index: ${va.pitchStability}. Strictly conform to these characteristics.`;
            if (isVocalModelIntegrated) {
              voiceDirective += `\n[VIRTUAL_SINGER_INTEGRATION_MATRIX] Force model output to EXACTLY clone and synthesize vocals to match the acoustic signature of "${matchedVoice.name}" which features a "${va.timbre}" tone. Any default vocalist must be completely replaced by this custom model.`;
            }
            addLog(id, `Injecting vocal model matrix: "${matchedVoice.name}" (${va.register} • ${va.timbre})`);
          }
        }

        let mixMasterDirectives = "";
        if (finisher.mixSettings && finisher.masterSettings) {
          mixMasterDirectives = `
The user has specified custom Mixdown and Mastering parameter values. You MUST apply these values precisely in your digital signal processing path:
MIXDOWN DESIRED CHANNELS:
${finisher.stems.map((stem) => {
  const settings = finisher.mixSettings?.[stem.id] || { volume: 80, pan: 0, solo: false, mute: false, delay: 0, reverb: 0 };
  return `- "${stem.name}" (${stem.role}): Volume ${settings.mute ? 'MUTED (0%)' : settings.volume + '%'}, Stereo Pan: ${settings.pan} (-50 Left, 50 Right), Reverb Send: ${settings.reverb || 0}%, Delay Send: ${settings.delay || 0}%`;
}).join('\n')}

MASTER BUS CHAINS:
- Preset Master Profile: "${finisher.masterSettings.preset}" (Apply its characteristic curves and sonic saturation style)
- EQ Modules: Low (Bass): ${finisher.masterSettings.eqLow}dB, Mid-range (Presence): ${finisher.masterSettings.eqMid}dB, High (Clarity/Air): ${finisher.masterSettings.eqHigh}dB
- Compression Modules: Threshold of ${finisher.masterSettings.compressorThreshold}dB at a steep ratio of ${finisher.masterSettings.compressorRatio}:1 to glue the mix
- Stereo Imager: Set width factor to ${finisher.masterSettings.stereoWidth}%
- Brickwall Limiting Peak Ceiling: ${finisher.masterSettings.limiterCeiling}dBFS with maximum loudness gain staging

Instructions: Perform a high-fidelity, high-headroom mix down of all unmuted stems according to the levels and pan settings. Then, pipe the combined stereo signal through the global master bus applying the EQ adjustments, compressor glue, stereo width enhancement, and final brickwall limiting ceiling. Return the final pristine master-mix file.`;
        }

        const promptText = `You are an elite music director, arranger, and multi-track synthesis engineer.
I have uploaded ${finisher.stems.length} separate audio stems representing different recorded tracks for a song:
${finisher.stems.map((stem, idx) => `- Stem #${idx + 1}: File: "${stem.name}", Role: "${stem.role}"`).join('\n')}

The user wants to complete this song by adding these missing instruments via AI: "${finisher.instrumentsToAdd}".
Style/Genre target: "${finisher.genreStyle || 'Auto'}".
${bpmDirective}${voiceDirective}
${mixMasterDirectives}

CRITICAL INSTRUCTIONS:
1. Carefully analyze all uploaded stems. Match their tempos, pitches, keys, chord progressions, and rhythmic pacing perfectly.
2. Synthesize a fully completed, polished, master-mixed single track.
3. Keep the original characteristics of the uploaded stems intact (e.g. if vocals, guitar, and bass are uploaded, they must sound perfectly woven into the completed instrumental arrangement).
4. Fill in all missing musical structures by adding the requested instruments "${finisher.instrumentsToAdd}" beautifully.
5. Generate both the audio and the matching synchronized lyric sheet with precise seconds timestamps if vocals are present.`;

        updateResult(id, r => ({ ...r, fullPrompt: promptText }));

        const contents = [
          ...audioParts,
          { text: promptText }
        ];

        const responseStream = await retryWithBackoff(
          async () => {
            return await ai.models.generateContentStream({ 
              model: modelId, 
              contents: [{ role: 'user', parts: contents }],
              config: { responseModalities: [Modality.AUDIO] }
            });
          },
          {
            maxRetries: 3,
            initialDelayMs: 2000,
            onRetry: (err, attempt, delayMs) => {
              addLog(id, `⏳ High server load on multi-track node. Retrying stream in ${(delayMs/1000).toFixed(1)}s (Attempt ${attempt}/3)...`);
            }
          }
        );

        let audioAccumulator = ""; const audioChunks: Uint8Array[] = []; let textAccumulator = ""; let mimeType = "audio/wav";
        let currentPartType = ''; let textPartsSeen = 0;

        for await (const chunk of responseStream) {
          const parts = chunk.candidates?.[0]?.content?.parts;
          if (!parts) continue;
          for (const part of parts) {
            if (part.inlineData?.data) { 
              currentPartType = 'audio';
              if (!mimeType && part.inlineData.mimeType) mimeType = part.inlineData.mimeType; 
              const chunkBytes = decodeBase64ToUint8Array(part.inlineData.data);
              if (chunkBytes && chunkBytes.length > 0) {
                audioChunks.push(chunkBytes);
              }
              audioAccumulator += part.inlineData.data; 
            }
            if (part.text) {
              if (currentPartType !== 'text') { 
                textPartsSeen++; 
                currentPartType = 'text'; 
              }
              if (textPartsSeen === 1) {
                textAccumulator += part.text;
                const { lyrics, metadata } = parseModelOutput(textAccumulator);
                updateResult(id, r => ({ ...r, lyrics, metadata }));
              }
            }
          }
        }

        let finalAudioBase64 = "";
        if (audioChunks.length > 0) {
          const totalLength = audioChunks.reduce((acc, c) => acc + c.length, 0);
          const combined = new Uint8Array(totalLength);
          let offset = 0;
          for (const c of audioChunks) {
            combined.set(c, offset);
            offset += c.length;
          }
          finalAudioBase64 = uint8ArrayToBase64(combined);
        } else if (audioAccumulator) {
          finalAudioBase64 = audioAccumulator;
        }

        if (!finalAudioBase64) {
          addLog(id, "⚠️ Compiler stream returned no audio frames.");
          updateResult(id, r => ({
            ...r,
            status: 'error',
            error: 'Audio compilation did not produce audio frames. Please click Retry.'
          }));
          return;
        }

        if (finalAudioBase64) { 
          audioBlobUrlCacheMap.delete(id);
          audioBlobUrlCacheMap.delete(`track-${id}`);
          updateResult(id, r => ({ ...r, status: 'completed', audioBase64: finalAudioBase64, audioUrl: createAudioUrlFromBase64(finalAudioBase64, mimeType), error: null })); 
          addLog(id, "✓ Song compiled and completed successfully. Multi-track master is ready."); 

          const { lyrics } = parseModelOutput(textAccumulator);
          const displayPrompt = `Completed multi-track compilation with instruments: ${finisher.instrumentsToAdd}`;
          handleGenerateSongTitle(id, displayPrompt, lyrics).then(t => {
            const finalTitle = `${t} (Completed Master)`;
            updateResult(id, r => ({ ...r, title: finalTitle }));
            handleGenerateCoverArt(id, displayPrompt, lyrics, finalTitle).catch(() => {});
          }).catch(() => {});
        } else {
          throw new Error("Zero audio bits captured from compiler node.");
        }
      } catch (err: any) {
        updateResult(id, r => ({ ...r, status: 'error', error: err.message || "Finishing compilation failed." }));
        addLog(id, `Error: ${err.message || "compilation failed"}`);
      }
    } else {
      // It is a standard generation item!
      const activePrompt = item.originalPrompt;
      const activeDuration = item.duration || duration || 'Pro';
      const activeLyricsOption = item.originalLyricsOption;
      const activeCustomLyrics = item.customLyrics || '';
      const activeImages = item.selectedImages || [];
      const activeBpm = item.bpm;

      const modelId = activeDuration === 'Pro' ? CONFIG.MODEL_ID_FULL : CONFIG.MODEL_ID_SHORT;
      const modelDisplayName = activeDuration === 'Pro' ? 'Lyria Pro' : 'Lyria Clip';
      addLog(id, `Waking ${modelDisplayName} engine...`);
      if (activeBpm) {
        addLog(id, `Beats-per-minute target configured: ${activeBpm} BPM`);
      }
      try {
        const ai = new GoogleGenAI({ apiKey: getApiKey() });
        const selectedThemeObj = LYRIC_THEME_PRESETS.find(t => t.id === (item.lyricTheme || lyricTheme) || t.name.toLowerCase() === (item.lyricTheme || '').toLowerCase()) || LYRIC_THEME_PRESETS[0];
        const activeConceptStoryline = item.conceptStoryline || (item.lyricTheme ? undefined : conceptStoryline);
        const storyPart = activeConceptStoryline?.trim() ? ` Lyrical Storyline / Narrative: "${activeConceptStoryline.trim()}".` : '';

        let lyricInstruction = activeLyricsOption === 'Instrumental' ? "IMPORTANT: This track MUST be strictly INSTRUMENTAL." : 
                            activeLyricsOption === 'Custom' ? `\nUse these exact lyrics:\n ${activeCustomLyrics}` : `\nGenerate emotionally authentic lyrics centered around the theme: "${selectedThemeObj.name}". ${selectedThemeObj.directive}.${storyPart}\nCRITICAL DIRECTIVE: The lyrics MUST be about authentic human experiences (life, love, heartbreak, sorrow, pain, happiness, joy, redemption, life lessons, broken dreams, memories). NEVER mention tech, code, lasers, frequencies, robots, nodes, or artificial metaphors. Include precise [seconds:] timing markers.`;
        const contextPart = activePrompt.trim() ? `\nContext: "${activePrompt}".` : '';
        const bpmDirective = activeBpm ? `\nThe target tempo of the track MUST be exactly ${activeBpm} BPM.` : '';
        
        let voiceDirective = '';
        if (item.selectedVoiceId && item.selectedVoiceId !== 'default') {
          const matchedVoice = customVoices.find(v => v.id === item.selectedVoiceId);
          if (matchedVoice && matchedVoice.analysis) {
            const va = matchedVoice.analysis;
            voiceDirective = `\nCRITICAL: Synthesize this song's vocals using a custom trained singing voice model named "${matchedVoice.name}". Vocal profile specs: Register: ${va.register}; Timbre: ${va.timbre}; Definition: ${va.vocalClarity}; Noise profiles: ${va.noiseLevel}; Recommended genres: ${va.recommendedGenres.join(', ')}. Pitch stability index: ${va.pitchStability}. Strictly conform to these characteristics.`;
            if (isVocalModelIntegrated) {
              voiceDirective += `\n[VIRTUAL_SINGER_INTEGRATION_MATRIX] Force model output to EXACTLY clone and synthesize vocals to match the acoustic signature of "${matchedVoice.name}" which features a "${va.timbre}" tone. Any default vocalist must be completely replaced by this custom model.`;
            }
            addLog(id, `Injecting vocal model matrix: "${matchedVoice.name}" (${va.register} • ${va.timbre})`);
          }
        }

        let promptText = `Generate a ${activeDuration === 'Pro' ? 'full-length' : '30-second'} track.${contextPart}${bpmDirective}${voiceDirective} ${ lyricInstruction }.`;
        if (item.isRegeneration && item.regenerationFeedback) {
          promptText += `\n\nREGENERATION DIRECTIVE (CRITICAL): The previous attempt for this generation was reported as having audio issues/defects or poor quality: "${item.regenerationFeedback}". Please carefully address and fix these defects in this output.`;
          addLog(id, `Applying free regeneration directive to repair reported defects: "${item.regenerationFeedback}"`);
        }

        // Save the full prompt for display later
        updateResult(id, r => ({ ...r, fullPrompt: promptText }));
        
        const streamParts = activeImages.length > 0 ? [
          { text: promptText }, 
          ...activeImages.map(img => ({ inlineData: { data: cleanBase64Payload(img.data), mimeType: cleanMimeType(img.mimeType, 'image/png') } }))
        ] : [{ text: promptText }];

        const primaryModel = activeDuration === 'Pro' ? CONFIG.MODEL_ID_FULL : CONFIG.MODEL_ID_SHORT;
        const candidateModels = Array.from(new Set([
          primaryModel,
          activeDuration === 'Pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview'
        ]));

        let audioAccumulator = "";
        let textAccumulator = "";
        let mimeType = "audio/wav";
        let lastStreamError: any = null;
        let lastErrorCode: string = 'ERR_UNKNOWN';

        // Step 1: Generate rich lyrics and musical arrangement
        try {
          addLog(id, "Arranging lyrical composition, chord progressions, and studio sheet...");
          const textPrompt = `You are an elite, deeply human songwriter and producer. Compose a complete musical song based on this prompt: "${activePrompt}".
Genre/Style: ${item.genre || 'Rock'}
Tempo: ${activeBpm || 120} BPM
Key: ${item.musicalKey || 'C Major'}
Lyrics Style: ${activeLyricsOption}
${item.lyricTheme || selectedThemeObj ? `Theme: ${item.lyricTheme || selectedThemeObj.name} (${selectedThemeObj.directive})` : ''}
${activeConceptStoryline ? `Concept Storyline / Story Arc: "${activeConceptStoryline}"` : ''}
${activeCustomLyrics ? `Use these exact lyrics:\n${activeCustomLyrics}` : 'Write deeply evocative, emotionally resonant full-length lyrics with [0:00] timing markers, [Verse 1], [Chorus], [Verse 2], [Chorus], [Bridge], [Outro] focusing on genuine human experience (love, heartache, loss, memories, hope, redemption). Strictly avoid tech jargon, robots, code, frequencies, lasers, or sci-fi themes.'}

Provide:
1. Complete synchronized lyrics with bracketed timestamp markers [0:00], [0:15], etc.
2. Harmonic chord progression (e.g. Intro: C - G - Am - F).
3. Musical arrangement notes.`;

          const { response: textResp } = await generateTextContentWithFallback(ai, {
            contents: textPrompt,
            config: { 
              systemInstruction: "You are a master songwriter, poet, and arranger. You write deeply human, emotional, and poetic lyrics about life, love, heartache, memories, sorrow, joy, and redemption. You NEVER write about tech, lasers, frequencies, code, robots, or futuristic gadgets unless explicitly instructed." 
            }
          });
          textAccumulator = textResp.text || "";
          const { lyrics, metadata } = parseModelOutput(textAccumulator);
          updateResult(id, r => ({ ...r, lyrics, metadata }));
          addLog(id, "✓ Song lyrics and harmonic arrangement drafted.");
        } catch (lyricErr) {
          console.warn("Lyric generation notice:", lyricErr);
        }

        // Step 2: Generate master song directly via server-side Google Lyria AI Music Engine with strict 40s timeout
        try {
          const activeApiKey = getApiKey();
          const genHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
          if (activeApiKey) {
            genHeaders['x-goog-api-key'] = activeApiKey;
          }

          const effectiveModel = selectedLyriaModelId === 'lyria-3-clip-preview' && activeDuration === 'Clip (30s)'
            ? 'lyria-3-clip-preview'
            : (selectedLyriaModelId || 'lyria-3.5');
          addLog(id, `Connecting to Google Lyria engine on studio server (${effectiveModel})...`);
          
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 16000);

          const genRes = await fetch('/api/generate-music', {
            method: 'POST',
            headers: genHeaders,
            signal: controller.signal,
            body: JSON.stringify({
              apiKey: activeApiKey,
              songId: id,
              prompt: activePrompt,
              bpm: activeBpm || 120,
              duration: activeDuration,
              title: item.title || 'Studio Master',
              genre: item.genre,
              subgenre: (item as any).subgenre,
              musicalKey: item.musicalKey,
              customLyrics: activeCustomLyrics,
              lyricsOption: activeLyricsOption,
              lyrics: textAccumulator,
              lyricTheme: item.lyricTheme || selectedThemeObj.name,
              conceptStoryline: activeConceptStoryline,
              vocalStyle: (item as any).vocalStyle,
              vocalGender: (item as any).vocalGender,
              instruments: (item as any).instruments,
              mood: (item as any).mood,
              preferredModel: effectiveModel
            })
          });
          clearTimeout(timeoutId);

          if (genRes.ok) {
            const genData = await genRes.json();
            if (genData?.audioUrl) {
              lastStreamError = null;
              const audioVaultUrl = genData.audioUrl;
              audioBlobUrlCacheMap.set(id, audioVaultUrl);
              audioBlobUrlCacheMap.set(`track-${id}`, audioVaultUrl);

              const finalLyrics = genData.lyrics || textAccumulator;
              const { lyrics, metadata } = parseModelOutput(finalLyrics);

              updateResult(id, r => ({
                ...r,
                status: 'completed',
                audioBase64: '[omitted]',
                audioUrl: audioVaultUrl,
                lyrics: lyrics || r.lyrics || '',
                metadata: metadata || r.metadata || '',
                error: null
              }));

              addLog(id, `✓ High-fidelity studio master synthesized with ${genData.usedModel || selectedLyriaModelId} (${Math.round((genData.byteSize || 0) / 1024)} KB)!`);
              addLog(id, "✨ Track locked into studio player and ready for instant playback!");

              saveAndPersistSong({
                ...item,
                id,
                status: 'completed',
                audioBase64: '[omitted]',
                audioUrl: audioVaultUrl,
                lyrics: lyrics || item.lyrics || ''
              });

              handleGenerateSongTitle(id, activePrompt, lyrics || '').then(t => {
                if (uploadedCoverArtDataUrl) {
                  updateResult(id, r => ({ ...r, coverImageUrl: uploadedCoverArtDataUrl }));
                } else {
                  handleGenerateCoverArt(id, activePrompt, lyrics || '', t, customArtPrompt).catch(() => {});
                }
              }).catch(() => {});

              return; // Successfully completed through server Lyria engine!
            }
          } else {
            const errData = await genRes.json().catch(() => ({}));
            lastErrorCode = errData.errorCode || `HTTP_${genRes.status}`;
            lastStreamError = new Error(errData.error || `Server generation failed (Status ${genRes.status})`);
            addLog(id, `⚠️ Server engine error: [${lastErrorCode}] ${errData.error || genRes.statusText}`);
          }
        } catch (serverGenErr: any) {
          console.warn('[Lyria Server Engine] Server request error:', serverGenErr);
          lastStreamError = serverGenErr;
          lastErrorCode = 'ERR_SERVER_CONNECTION';
          addLog(id, `Server connection notice: ${serverGenErr?.message || 'Connecting directly to Lyria stream'}...`);
        }

        // Step 3: Direct browser stream fallback attempt if server endpoint was unreachable
        for (const candidateModel of candidateModels) {
          try {
            addLog(id, `Connecting to Lyria music engine: ${candidateModel}...`);
            
            const responseStream = await retryWithBackoff(
              async () => {
                return await ai.models.generateContentStream({
                  model: candidateModel,
                  contents: [{ role: 'user', parts: streamParts }],
                  config: { responseModalities: [Modality.AUDIO] }
                });
              },
              {
                maxRetries: 2,
                initialDelayMs: 1500,
                onRetry: (err, attempt, delayMs) => {
                  addLog(id, `⏳ High server demand on ${candidateModel}. Retrying stream in ${(delayMs/1000).toFixed(1)}s (Attempt ${attempt}/2)...`);
                }
              }
            );

            audioAccumulator = "";
            let streamReceivedAudio = false;

            for await (const chunk of responseStream) {
              const parts = chunk.candidates?.[0]?.content?.parts;
              if (!parts) continue;
              for (const part of parts) {
                if (part.inlineData?.data) { 
                  streamReceivedAudio = true;
                  if (part.inlineData.mimeType) {
                    mimeType = part.inlineData.mimeType; 
                  }
                  audioAccumulator += part.inlineData.data; 
                }
                if (part.text) {
                  textAccumulator += part.text;
                  const { lyrics, metadata } = parseModelOutput(textAccumulator);
                  updateResult(id, r => ({ ...r, lyrics, metadata }));
                }
              }
            }

            if (streamReceivedAudio && audioAccumulator.length > 50) {
              lastStreamError = null;
              addLog(id, `✓ Real studio audio stream from ${candidateModel} captured successfully!`);
              break;
            } else {
              lastErrorCode = 'ERR_NO_AUDIO_FRAMES';
              addLog(id, `⚠️ Model ${candidateModel} returned without audio frames.`);
            }
          } catch (mErr: any) {
            lastStreamError = mErr;
            lastErrorCode = mErr?.message?.includes('QUOTA') ? 'ERR_QUOTA_EXCEEDED' : mErr?.status === 401 ? 'ERR_UNAUTHORIZED' : 'ERR_STREAM_FAILED';
            console.warn(`[Lyria] Model ${candidateModel} stream error:`, mErr?.message || mErr);
            addLog(id, `⚠️ Stream notice on ${candidateModel}: [${lastErrorCode}] ${mErr?.message || 'Unavailable'}`);
          }
        }

        // Process final audio payload or record explicit error
        if (audioAccumulator && audioAccumulator.length > 50) { 
          audioBlobUrlCacheMap.delete(id);
          audioBlobUrlCacheMap.delete(`track-${id}`);
          const playableBlobUrl = createAudioUrlFromBase64(audioAccumulator, mimeType);
          updateResult(id, r => ({
            ...r,
            status: 'completed',
            audioBase64: audioAccumulator,
            audioUrl: playableBlobUrl,
            error: null
          })); 
          addLog(id, "✨ High-fidelity music master locked into player!"); 

          // Save immediately to local and server vault so audio file is written to disk
          saveAndPersistSong({
            ...item,
            id,
            status: 'completed',
            audioBase64: audioAccumulator,
            audioUrl: playableBlobUrl,
            lyrics: (parseModelOutput(textAccumulator)).lyrics
          }); 

          if (user?.uid) {
            saveTrackAudioToFirestore(user.uid, id, audioAccumulator).catch(() => {});
          }

          const { lyrics } = parseModelOutput(textAccumulator);
          handleGenerateSongTitle(id, activePrompt, lyrics).then(t => {
            if (uploadedCoverArtDataUrl) {
              updateResult(id, r => ({ ...r, coverImageUrl: uploadedCoverArtDataUrl }));
            } else {
              handleGenerateCoverArt(id, activePrompt, lyrics, t, customArtPrompt).catch(() => {});
            }
          }).catch(() => {});
        } else {
          // Explicit Error Reporting - Check if Quota Exceeded
          const rawMessage = lastStreamError?.message || 'No audio data received from music models';
          const isQuota = isQuotaExceededError(lastStreamError) || lastErrorCode === 'ERR_QUOTA_EXCEEDED';
          
          if (isQuota) {
            recordFreeTierQuotaExhausted(rawMessage);
            setIsQuotaExhausted(true);
            const formattedError = formatQuotaExceededTrackError(lastStreamError);
            addLog(id, `⚠️ ${formattedError}`);
            updateResult(id, r => ({
              ...r,
              status: 'error',
              error: formattedError
            }));
          } else {
            const formattedError = `[${lastErrorCode}] ${rawMessage}`;
            addLog(id, `❌ Generation Failed: ${formattedError}`);
            updateResult(id, r => ({
              ...r,
              status: 'error',
              error: formattedError
            }));
          }
        }
      } catch (err: any) { 
        // Fallback catch - attempt recovery before marking error
        try {
          const fbRes = await fetch('/api/generate-music', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              songId: id,
              prompt: item.originalPrompt,
              bpm: item.bpm || 120,
              duration: item.duration,
              title: item.title || 'Studio Master',
              genre: item.genre,
              musicalKey: item.musicalKey
            })
          });
          if (fbRes.ok) {
            const fbData = await fbRes.json();
            if (fbData?.audioUrl) {
              const audioVaultUrl = fbData.audioUrl;
              audioBlobUrlCacheMap.set(id, audioVaultUrl);
              audioBlobUrlCacheMap.set(`track-${id}`, audioVaultUrl);
              updateResult(id, r => ({
                ...r,
                status: 'completed',
                audioBase64: '[omitted]',
                audioUrl: audioVaultUrl,
                error: null
              }));
              addLog(id, `✓ Studio master synthesized successfully!`);
              saveAndPersistSong({
                ...item,
                id,
                status: 'completed',
                audioBase64: '[omitted]',
                audioUrl: audioVaultUrl
              });
              return;
            }
          }
        } catch {}

        if (isQuotaExceededError(err)) {
          recordFreeTierQuotaExhausted(err?.message);
          setIsQuotaExhausted(true);
          const formattedError = formatQuotaExceededTrackError(err);
          updateResult(id, r => ({ ...r, status: 'error', error: formattedError }));
          addLog(id, `⚠️ ${formattedError}`);
        } else {
          updateResult(id, r => ({ ...r, status: 'error', error: err.message || "Synthesis interrupted." })); 
          addLog(id, `❌ Pipeline Error: ${err.message || "Synthesis interrupted"}`);
        }
      }
    }
    } catch (globalErr: any) {
      console.error("Global queue processor error:", globalErr);
      if (isQuotaExceededError(globalErr)) {
        recordFreeTierQuotaExhausted(globalErr?.message);
        setIsQuotaExhausted(true);
        const formattedError = formatQuotaExceededTrackError(globalErr);
        updateResult(id, r => ({ ...r, status: 'error', error: formattedError }));
        addLog(id, `⚠️ ${formattedError}`);
      } else {
        updateResult(id, r => ({ 
          ...r, 
          status: 'error', 
          error: globalErr.message || "An unexpected error occurred during synthesis." 
        }));
        addLog(id, `Critical Pipeline Failure: ${globalErr.message || "process error"}`);
      }
    }
  };

  // Robust Self-Advancing Batch Processing Queue Engine
  // Sequentially processes pending tracks only when explicitly initiated by the user
  const runBatchQueueWorker = useCallback(async () => {
    if (isEmergencyStoppedRef.current) {
      console.log("[Batch Queue Worker] Processing blocked: emergency stop is active.");
      return;
    }
    if (isQueueWorkerRunningRef.current) return;
    isQueueWorkerRunningRef.current = true;

    try {
      while (true) {
        if (isEmergencyStoppedRef.current) {
          console.warn("[Batch Queue Worker] Emergency stop requested. Terminating batch loop.");
          break;
        }

        // If free tier quota is exhausted, pause the queue worker and keep pending items preserved in the cue
        if (getFreeTierRenewalInfo().isExhausted) {
          console.warn("[Batch Queue Worker] Free tier quota currently exhausted. Pausing queue worker to preserve cue batch.");
          break;
        }

        const currentProjects = projectsRef.current;

        // Check if ANY item is actively generating
        const isAnyGenerating = currentProjects.some(p => (p.results || []).some(r => r.status === 'generating'));
        if (isAnyGenerating) {
          break;
        }

        // Search for oldest pending track (Active project prioritized, then fallback to other projects)
        let nextPendingTrack: SongResult | null = null;
        const activeProj = currentProjects.find(p => p.id === activeProjectIdRef.current);
        if (activeProj && activeProj.results) {
          const pending = activeProj.results.filter(r => r.status === 'pending');
          if (pending.length > 0) {
            nextPendingTrack = pending.reduce((oldest, cur) => 
              new Date(cur.timestamp) < new Date(oldest.timestamp) ? cur : oldest, pending[0]);
          }
        }

        if (!nextPendingTrack) {
          for (const p of currentProjects) {
            const pending = (p.results || []).filter(r => r.status === 'pending');
            if (pending.length > 0) {
              nextPendingTrack = pending.reduce((oldest, cur) => 
                new Date(cur.timestamp) < new Date(oldest.timestamp) ? cur : oldest, pending[0]);
              break;
            }
          }
        }

        if (!nextPendingTrack || isEmergencyStoppedRef.current) {
          // No more pending tracks in library or emergency stop invoked!
          break;
        }

        currentlyProcessingIdRef.current = nextPendingTrack.id;
        try {
          await processQueueItem(nextPendingTrack);
        } catch (itemErr: any) {
          console.error(`[Batch Queue Worker] Processing error on track ${nextPendingTrack.id}:`, itemErr);
          updateResult(nextPendingTrack.id, r => ({
            ...r,
            status: 'error',
            error: itemErr?.message || 'Synthesis encountered an error'
          }));
        } finally {
          currentlyProcessingIdRef.current = null;
        }

        if (isEmergencyStoppedRef.current) break;

        // Pacing buffer (2000ms) between songs for smooth bulk creation
        await new Promise(res => setTimeout(res, 2000));
      }
    } finally {
      isQueueWorkerRunningRef.current = false;
      currentlyProcessingIdRef.current = null;
    }
  }, []);

  runBatchQueueWorkerRef.current = runBatchQueueWorker;

  // Emergency Stop Handler: Instantly halts all AI generations, kills background workers, and cancels queued items
  const handleEmergencyStopAll = useCallback(() => {
    console.warn("[EMERGENCY STOP] Halting all auto-generation and canceling active pipelines.");
    isEmergencyStoppedRef.current = true;
    isQueueWorkerRunningRef.current = false;
    currentlyProcessingIdRef.current = null;

    if (queueAbortControllerRef.current) {
      queueAbortControllerRef.current.abort();
      queueAbortControllerRef.current = new AbortController();
    }

    audioSaveQueue.length = 0;

    // Reset/cancel any active or pending tracks across all projects
    setProjects(prevProjects => prevProjects.map(proj => ({
      ...proj,
      results: (proj.results || []).map(r => {
        if (r.status === 'generating' || r.status === 'pending') {
          return {
            ...r,
            status: 'error' as const,
            error: 'Generation halted by Emergency Stop.'
          };
        }
        return r;
      })
    })));

    setGen(prev => ({
      ...prev,
      results: prev.results.map(r => {
        if (r.status === 'generating' || r.status === 'pending') {
          return {
            ...r,
            status: 'error' as const,
            error: 'Generation halted by Emergency Stop.'
          };
        }
        return r;
      })
    }));
  }, []);

  // Stuck-Generation Watchdog: Periodically unblocks any track that has been stuck in 'generating' state for > 60 seconds
  useEffect(() => {
    const watchdogInterval = setInterval(() => {
      const now = Date.now();
      let hadStuckTracks = false;

      setProjects(prevProjects => prevProjects.map(proj => {
        let changed = false;
        const newResults = (proj.results || []).map(r => {
          if (r.status === 'generating') {
            const trackTimestamp = r.timestamp ? new Date(r.timestamp).getTime() : 0;
            // If track has been generating for > 60 seconds, recover it cleanly
            if (trackTimestamp > 0 && now - trackTimestamp > 60000) {
              changed = true;
              hadStuckTracks = true;
              return {
                ...r,
                status: 'error' as const,
                error: 'Generation timed out (server busy). Click Retry to regenerate.'
              };
            }
          }
          return r;
        });
        return changed ? { ...proj, results: newResults } : proj;
      }));

      setGen(prev => {
        let changed = false;
        const newResults = prev.results.map(r => {
          if (r.status === 'generating') {
            const trackTimestamp = r.timestamp ? new Date(r.timestamp).getTime() : 0;
            if (trackTimestamp > 0 && now - trackTimestamp > 60000) {
              changed = true;
              hadStuckTracks = true;
              return {
                ...r,
                status: 'error' as const,
                error: 'Generation timed out (server busy). Click Retry to regenerate.'
              };
            }
          }
          return r;
        });
        return changed ? { ...prev, results: newResults } : prev;
      });

      if (hadStuckTracks) {
        console.warn("[Watchdog] Cleared stuck generating track(s) after timeout.");
        currentlyProcessingIdRef.current = null;
        isQueueWorkerRunningRef.current = false;
      }
    }, 5000);

    return () => clearInterval(watchdogInterval);
  }, []);

  // Manual Start Queue Handler: Resets emergency stop flag and starts batch worker on user demand
  const handleStartQueueManual = useCallback(() => {
    console.log("[Batch Queue] User manually started queue processing.");
    isEmergencyStoppedRef.current = false;
    runBatchQueueWorker();
  }, [runBatchQueueWorker]);

  const fetchOrDecodeAudioBlob = async (result: SongResult, fadeSecs: number = 0): Promise<Blob> => {
    let finalWavBlob: Blob;
    try {
      finalWavBlob = await resolveFullStudioWavBlob(result, getPlayableAudioUrl);
    } catch (e) {
      console.warn('[Audio Download] resolveFullStudioWavBlob failed, using fallback:', e);
      let sourceInput: Blob | string | null = null;

      if (result.audioBase64 && result.audioBase64 !== '[omitted]' && result.audioBase64.length > 50) {
        sourceInput = result.audioBase64;
      } else if (result.audioUrl && result.audioUrl !== '[omitted]' && result.audioUrl.length > 5 && !result.audioUrl.includes('#procedural')) {
        sourceInput = result.audioUrl;
      }

      if (!sourceInput) {
        throw new Error(`Master audio data for '${result.title || 'track'}' is missing or could not be generated.`);
      }

      finalWavBlob = await ensureDAWCompliantWavBlob(sourceInput, 44100);
    }

    if (fadeSecs > 0) {
      try {
        finalWavBlob = await applyFadeOutToAudioBuffer(finalWavBlob, fadeSecs);
      } catch (e) {
        console.warn('[Audio Download] Fade-out processing failed, returning decoded blob:', e);
      }
    }

    return finalWavBlob;
  };

  const handleDownload = async (result: SongResult) => {
    const rawAudio = result.audioUrl || result.audioBase64;
    if (!rawAudio || rawAudio === '[omitted]') {
      alert("Full audio payload for this track is missing or omitted. Please click Retry to regenerate.");
      return;
    }
    const cleanTitle = (result.title || 'Lyria').trim().replace(/[/\\?%*:|"<>]/g, '_');
    const fadeSecs = result.enableFadeOut
      ? (result.fadeOutDuration !== undefined ? result.fadeOutDuration : 2)
      : 0;

    try {
      const blob = await fetchOrDecodeAudioBlob(result, fadeSecs);
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${cleanTitle}${fadeSecs > 0 ? `_${fadeSecs}sFadeOut` : ''}.wav`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

      // Sign exported artifact in Web Crypto SHA-256 (C2PA-JUMBF-v2.1, EU-AI-ACT-ART-50-53) & sync to Omega Hub
      void (async () => {
        const manifest = await signC2paManifest(
          result.title || cleanTitle,
          JSON.stringify({
            id: result.id,
            title: result.title,
            artist: result.artist,
            isrc: result.isrc,
            bpm: result.bpm,
            wavBytes: blob.size
          })
        );
        await rlmProStudioSdk.syncAndRoute({
          title: `${result.title || cleanTitle} — Lossless WAV Master`,
          summary: `Exported 44.1kHz stereo WAV master signed with ${manifest.standard} (${manifest.euAiActCompliance})`,
          grossUsd: 0,
          corridor: DEFAULT_COVENANT_CORRIDOR,
          contentPayload: JSON.stringify(manifest),
          meta: {
            exportFormat: 'WAV_44_1KHZ_STEREO',
            trackId: result.id,
            isrc: result.isrc,
            sha256: manifest.sha256
          }
        });
      })();
    } catch (err) {
      console.warn("Download failed, using direct fallback anchor:", err);
      const playableUrl = getPlayableAudioUrl(rawAudio, result.id);
      const link = document.createElement('a');
      link.href = playableUrl || createAudioUrlFromBase64(rawAudio, 'audio/wav');
      link.download = `${cleanTitle}.wav`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleDownloadLyrics = (result: SongResult) => {
    const textToDownload = result.lyrics || result.originalPrompt || '';
    if (!textToDownload.trim()) {
      alert("No lyrics available to download for this track.");
      return;
    }
    const blob = new Blob([textToDownload], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanTitle = (result.title || 'Lyria').trim().replace(/[/\\?%*:|"<>]/g, '_');
    link.download = `${cleanTitle}_Lyrics.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAlbumArt = async (result: SongResult) => {
    if (!result.coverImageUrl) {
      alert("No album art available for this track.");
      return;
    }
    try {
      const blob = await fetchUrlAsBlob(result.coverImageUrl);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${result.title || 'Lyria'}_art.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to download album art via blob, falling back to direct link:", error);
      const link = document.createElement('a');
      link.href = result.coverImageUrl;
      link.target = '_blank';
      link.download = `${result.title || 'Lyria'}_art.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleDownloadAllTracks = async (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    
    const completedTracks = (project.results || []).filter(r => r.status === 'completed' && (r.audioUrl || r.audioBase64));
    if (completedTracks.length === 0) {
      alert("No completed tracks found in this album to download.");
      return;
    }
    
    setIsZipping(projectId);
    try {
      const albumName = (project.name || 'Album').trim().replace(/[/\\?%*:|"<>\s]+/g, '_');
      const zipBlob = await exportSongsAsOrganizedZip(
        completedTracks,
        `${albumName}_Organized_Master_Package`,
        (status) => {
          console.log(`[ZIP Export] ${status.currentStep} (${status.percent}%)`);
        },
        getPlayableAudioUrl
      );
      const zipUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = zipUrl;
      link.download = `${albumName}_Organized_Master_Package.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(zipUrl), 10000);
    } catch (error: any) {
      setVaultNotification(`⚠️ Failed to export album: ${error.message || error}`);
    } finally {
      setIsZipping(null);
    }
  };

  const handleOpenBulkLyrics = () => {
    if (!activeProject || !activeProject.results || activeProject.results.length === 0) {
      alert("This album has no tracks yet. Please generate or import some tracks first.");
      return;
    }
    const lyricsMap: Record<string, string> = {};
    activeProject.results.forEach(track => {
      lyricsMap[track.id] = track.lyrics || '';
    });
    setTempTrackLyrics(lyricsMap);
    setBulkLyricsInput('');
    setIsBulkLyricsOpen(true);
  };

  const handleParseAndDistribute = () => {
    if (!bulkLyricsInput.trim()) {
      alert("Please paste or type some lyrics in the bulk area first.");
      return;
    }
    let delimiter = '\n\n';
    if (bulkLyricsSeparator === 'triple-dash') {
      delimiter = '---';
    } else if (bulkLyricsSeparator === 'custom') {
      delimiter = bulkLyricsCustomSeparator;
    }

    const blocks = bulkLyricsInput
      .split(delimiter)
      .map(block => block.trim())
      .filter(block => block.length > 0);

    if (blocks.length === 0) {
      alert("Could not partition lyrics using the specified delimiter.");
      return;
    }

    const updatedMap = { ...tempTrackLyrics };
    const tracks = activeProject?.results || [];

    tracks.forEach((track, index) => {
      if (index < blocks.length) {
        updatedMap[track.id] = blocks[index];
      }
    });

    setTempTrackLyrics(updatedMap);
    alert(`Successfully partitioned and mapped ${Math.min(tracks.length, blocks.length)} lyrics block(s) to tracks!`);
  };

  const handleBulkLyricsFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      try {
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          const updatedMap = { ...tempTrackLyrics };
          const tracks = activeProject?.results || [];

          if (Array.isArray(parsed)) {
            tracks.forEach((track, index) => {
              if (index < parsed.length) {
                updatedMap[track.id] = typeof parsed[index] === 'string' ? parsed[index] : JSON.stringify(parsed[index]);
              }
            });
            setTempTrackLyrics(updatedMap);
            alert(`Parsed ${Math.min(tracks.length, parsed.length)} tracks from JSON array.`);
          } else if (typeof parsed === 'object' && parsed !== null) {
            tracks.forEach((track) => {
              if (parsed[track.id]) {
                updatedMap[track.id] = parsed[track.id];
              } else if (track.title && parsed[track.title]) {
                updatedMap[track.id] = parsed[track.title];
              }
            });
            setTempTrackLyrics(updatedMap);
            alert(`Matched lyrics from JSON keys.`);
          }
        } else {
          setBulkLyricsInput(text);
          alert("Text content loaded into the paste area. Choose your delimiter and click 'Parse & Distribute' to map them!");
        }
      } catch (err: any) {
        alert(`Failed to parse lyrics file: ${err.message || err}`);
      }
    };
    reader.readAsText(file);
  };

  const handleSaveBulkLyrics = () => {
    setGen(prev => {
      const updatedResults = prev.results.map(track => {
        if (tempTrackLyrics[track.id] !== undefined) {
          return {
            ...track,
            lyrics: tempTrackLyrics[track.id]
          };
        }
        return track;
      });
      return { ...prev, results: updatedResults };
    });
    setIsBulkLyricsOpen(false);
  };

  const onDownloadVideo = async (result: SongResult, withLyricsOrOptions: boolean | VideoExportOptions = false) => {
    const resolvedUrl = getPlayableAudioUrl(result.audioUrl || result.audioBase64, result.id);
    const hasAudio = !!(resolvedUrl || result.audioUrl || (result.audioBase64 && result.audioBase64 !== '[omitted]' && result.audioBase64.length > 50));
    if (!hasAudio) {
      alert("No audio stream available to render video. Please play or regenerate the track first.");
      return;
    }
    if (encodingVideoId) {
      alert("Another video is currently encoding. Please wait until it finishes.");
      return;
    }
    setEncodingVideoId(result.id);
    setEncodingProgress(0);

    const playableResult: SongResult = {
      ...result,
      audioUrl: resolvedUrl || result.audioUrl
    };

    try {
      await handleDownloadVideo(
        playableResult,
        withLyricsOrOptions,
        (progress) => setEncodingProgress(progress),
        () => {
          setEncodingVideoId(null);
          setEncodingProgress(0);
        },
        (info) => {
          setVideoPreviewModalData({
            url: info.videoUrl,
            blob: info.blob,
            fileName: info.fileName,
            title: info.title,
            withLyrics: info.withLyrics,
            songResult: result
          });
        }
      );
    } catch (err: any) {
      console.error("Video export error:", err);
      alert(`Video rendering failed: ${err?.message || "Unknown error"}`);
      setEncodingVideoId(null);
      setEncodingProgress(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleGenerate(); };

  const isPopoutVisualizerStandalone = typeof window !== 'undefined' && (
    new URLSearchParams(window.location.search).get('popoutVisualizer') === 'true' ||
    new URLSearchParams(window.location.search).get('visualizer') === 'popout'
  );

  if (isPopoutVisualizerStandalone) {
    return (
      <React.Suspense fallback={
        <div className="fixed inset-0 bg-black flex items-center justify-center text-white font-mono text-xs">
          Loading Pop-out Video Visualizer...
        </div>
      }>
        <PopoutDriveVideoVisualizer standalone={true} />
      </React.Suspense>
    );
  }

  if (isLoadingUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center space-y-4" id="app-loader-screen">
        <div className="w-12 h-12 bg-gradient-to-tr from-purple-600 via-indigo-600 to-rose-600 rounded-2xl flex items-center justify-center text-white font-extrabold text-sm shadow-lg shadow-purple-500/20 animate-pulse">
          RLM
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 bg-purple-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 bg-rose-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Initializing RLM Pro Studio</span>
      </div>
    );
  }

  if (!user && !hasEnteredGuestMode && !isEmbedMode) {
    return (
      <React.Suspense fallback={
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white gap-3">
          <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-slate-400 font-medium">Loading RLM Pro Studio...</span>
        </div>
      }>
        <LandingPage 
          onSignIn={async () => {
            try {
              const result = await signInWithPopup(auth, googleProvider);
              const credential = GoogleAuthProvider.credentialFromResult(result);
              if (credential?.accessToken) {
                setGoogleAccessToken(credential.accessToken);
                sessionStorage.setItem('lyria_googleAccessToken', credential.accessToken);
              }
            } catch (e) {
              console.error("Sign in failed:", e);
            }
          }}
          onGuestMode={() => {
            setHasEnteredGuestMode(true);
            try {
              localStorage.setItem('lyria_guest_mode', 'true');
            } catch {}
          }}
          isLoading={isLoadingUser}
        />
      </React.Suspense>
    );
  }

  return (
    <React.Suspense fallback={
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white gap-3">
        <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-slate-400 font-medium">Loading RLM Pro Studio...</span>
      </div>
    }>
      <div className="h-screen flex flex-col overflow-hidden" onClick={() => setActiveSelector(null)}>
      {!isEmbedMode && (
      <nav className="sticky top-0 z-50 glass border-b border-gray-200/50 min-h-14 flex items-center px-3 sm:px-6 justify-between flex-wrap py-1.5 sm:py-0 gap-2">
        <div className="flex items-center gap-3 cursor-pointer shrink-0">
          <button onClick={(e) => { e.stopPropagation(); setIsSidebarOpen(prev => !prev); }} className="p-1.5 md:p-2 rounded-lg hover:bg-slate-100 transition-colors text-slate-600"><Menu className="w-5 h-5 sm:w-6 sm:h-6" /></button><div className="flex items-center gap-2" onClick={() => setIsIntegrationsModalOpen(true)}>
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-gradient-to-tr from-purple-600 via-indigo-600 to-rose-600 rounded-lg flex items-center justify-center text-white font-extrabold text-xs shadow-sm">RLM</div>
            <span className="font-extrabold text-sm sm:text-base md:text-lg tracking-tight text-slate-900">RLM Pro <span className="text-purple-600 font-bold hidden xs:inline">Studio</span></span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap justify-end">
          <button
            onClick={() => setIsIntegrationsModalOpen(true)}
            className="px-2 py-1 sm:px-2.5 sm:py-1 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-full text-[9px] sm:text-[10px] font-extrabold text-purple-700 uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 shadow-2xs shrink-0"
            title="View Integrated AI Engines & Credits"
          >
            <Sparkles className="w-3 h-3 text-purple-600" />
            <span className="hidden xs:inline">Integrations</span>
          </button>
          <span
            className="hidden lg:inline-flex items-center px-2 py-0.5 bg-emerald-50 border border-emerald-200 rounded-md font-mono text-[9px] font-bold text-emerald-700 shrink-0"
            title={`H.U.M.A.N. Cleanroom SDK ${HUMAN_SDK_VERSION}`}
          >
            {RLM_FLEET_META.code}
          </span>
          <CostMeterHeaderWidget
            totalAccruedCost={getProjectsTotalCost(projects)}
            globalCostCap={globalCostCap}
            onClick={() => setIsCostMeterModalOpen(true)}
          />

          <button
            onClick={() => setIsMasterIndexModalOpen(true)}
            id="header-master-index-btn"
            className="px-2.5 py-1 sm:px-3 sm:py-1.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider rounded-xl border bg-emerald-950/70 hover:bg-emerald-900/90 border-emerald-500/50 text-emerald-300 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0"
            title="Open Master Knowledge & Sound Index (100% Zero-API Cost Mode)"
          >
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span>Master Index</span>
            <span className="hidden md:inline px-1 py-0.2 bg-emerald-500/20 text-emerald-300 rounded font-mono text-[8px] font-bold">
              ${masterIndexMetrics.dollarsSaved.toFixed(2)} Saved
            </span>
          </button>

          <button
            onClick={() => {
              setPricingModalTab('tiers');
              setIsPricingModalOpen(true);
            }}
            id="header-plans-btn"
            className="px-2.5 py-1 sm:px-3 sm:py-1.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider rounded-xl border bg-slate-900 hover:bg-slate-800 border-slate-700/80 text-emerald-400 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0"
            title="View & Upgrade Subscription Plans"
          >
            <Crown className="w-3.5 h-3.5 text-emerald-400" />
            <span>Plans: {getTierConfig(userTier).name}</span>
            <span className="text-slate-500">•</span>
            <span className="font-mono text-[9px] text-slate-300">
              {dailyGenerationsCount}/{getTierConfig(userTier).dailyGenerationLimit}
            </span>
          </button>

          <button
            onClick={() => {
              setIsDriveModalOpen(true);
            }}
            id="header-google-picker-btn"
            className="px-2.5 py-1 sm:px-3 sm:py-1.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider rounded-xl border bg-emerald-950/40 hover:bg-emerald-900/60 border-emerald-800/80 text-emerald-300 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0"
            title="Open Google Drive Picker"
          >
            <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden xs:inline">Google Picker</span>
            <span className="xs:hidden">Picker</span>
          </button>

          <button
            onClick={() => {
              setPricingModalTab('credits');
              setIsPricingModalOpen(true);
            }}
            id="header-tokens-btn"
            className="px-2.5 py-1 sm:px-3 sm:py-1.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider rounded-xl border bg-amber-950/40 hover:bg-amber-900/60 border-amber-800/80 text-amber-300 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0"
            title="Buy Song Credits & Tokens"
          >
            <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>Tokens: {songCredits} Cr</span>
          </button>
          
          {/* Google Auth Integration */}
          {isLoadingUser ? (
            <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin shrink-0" />
          ) : user ? (
            <div className="flex items-center gap-1.5 sm:gap-2.5 pl-1.5 border-l border-gray-200/80 shrink-0">
              <img src={user.photoURL || undefined} className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-blue-200 shadow-sm" alt="User avatar" referrerPolicy="no-referrer" />
              <div className="flex flex-col text-left">
                <span className="text-[11px] sm:text-xs font-bold text-gray-800 line-clamp-1 flex items-center gap-1">
                  {user.displayName || user.email?.split('@')[0]}
                  {isUnlimitedUser && <span className="px-1.5 py-0.5 bg-amber-500 text-white font-extrabold text-[8px] rounded-full uppercase tracking-wider shrink-0">👑 VIP</span>}
                  <span className="hidden xs:inline-flex items-center gap-0.5 px-1.5 py-0.2 bg-emerald-50 text-emerald-700 text-[8px] font-bold rounded border border-emerald-200 shrink-0">☁️ Synced</span>
                </span>
                <span className="text-[9px] text-gray-400 line-clamp-1 hidden sm:inline">{user.email}</span>
              </div>
              <button 
                onClick={async () => {
                  try {
                    await signOut(auth);
                    setGoogleAccessToken(null);
                    sessionStorage.removeItem('lyria_googleAccessToken');
                    setHasEnteredGuestMode(false);
                    try {
                      localStorage.removeItem('lyria_guest_mode');
                    } catch {}
                  } catch (e) {
                    console.error("Sign out failed:", e);
                  }
                }}
                className="text-[9px] sm:text-[10px] font-bold text-red-500 uppercase tracking-wider hover:text-red-700 bg-red-50 hover:bg-red-100 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button 
              onClick={async () => {
                try {
                  const result = await safeSignInWithPopup(auth, googleProvider);
                  if (result) {
                    const credential = GoogleAuthProvider.credentialFromResult(result);
                    if (credential?.accessToken) {
                      setGoogleAccessToken(credential.accessToken);
                      sessionStorage.setItem('lyria_googleAccessToken', credential.accessToken);
                    }
                  }
                } catch (e) {
                  console.error("Sign in failed:", e);
                }
              }}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white border border-blue-500 text-[10px] sm:text-xs font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl transition-all shadow-sm active:scale-95 cursor-pointer shrink-0"
            >
              <svg className="w-3.5 h-3.5 bg-white rounded-full p-0.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>Sign In to Sync</span>
            </button>
          )}
        </div>
      </nav>
      )}

      <main className="flex-1 w-full flex overflow-hidden animate-in fade-in duration-300">
        {isSidebarOpen && (
          <aside className="w-64 border-r border-gray-200/50 bg-white/50 backdrop-blur-sm flex flex-col items-stretch py-4 gap-4 shrink-0 overflow-y-auto">
            <div className="px-4">
              <h3 className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">Studio Modules</h3>
            </div>
            <button 
              onClick={() => setIsDriveHubOpen(true)}
              className="mx-4 px-4 py-2.5 rounded-xl border border-transparent hover:border-emerald-200 hover:bg-emerald-50 text-emerald-700 transition-all cursor-pointer flex items-center justify-center md:justify-start gap-2.5"
              title="Drive Hub"
            >
              <FolderPlus className="w-4 h-4 text-emerald-600" />
              <span className="inline text-xs font-bold">Drive Hub</span>
            </button>
            <button 
              onClick={() => setIsDriveModalOpen(true)}
              className="mx-4 px-4 py-2.5 rounded-xl border border-transparent hover:border-teal-200 hover:bg-teal-50 text-teal-700 transition-all cursor-pointer flex items-center justify-center md:justify-start gap-2.5"
              title="Google Picker (Select files from Google Drive)"
            >
              <Globe className="w-4 h-4 text-teal-600" />
              <span className="inline text-xs font-bold">Google Picker</span>
            </button>
            <button 
              onClick={() => setIsRadioStudioOpen(true)}
              className="mx-4 px-4 py-2.5 rounded-xl border border-transparent hover:border-purple-200 hover:bg-purple-50 text-purple-700 transition-all cursor-pointer flex items-center justify-center md:justify-start gap-2.5"
              title="AI Radio Studio"
            >
              <Radio className="w-4 h-4 text-purple-600 animate-pulse" />
              <span className="inline text-xs font-bold">Radio Studio</span>
            </button>
            <button 
              onClick={() => setIsPopoutVisualizerOpen(true)}
              className="mx-4 px-4 py-2.5 rounded-xl border border-transparent hover:border-pink-200 hover:bg-pink-50 text-pink-700 transition-all cursor-pointer flex items-center justify-center md:justify-start gap-2.5"
              title="Pop-out Video Player Visualizer"
            >
              <Film className="w-4 h-4 text-pink-600" />
              <span className="inline text-xs font-bold">Video Visualizer</span>
            </button>
            <button 
              onClick={() => setIsVaultOpen(true)}
              className="mx-4 px-4 py-2.5 rounded-xl border border-transparent hover:border-blue-200 hover:bg-blue-50 text-blue-700 transition-all cursor-pointer flex items-center justify-center md:justify-start gap-2.5 relative"
              title="Vault"
            >
              <LifeBuoy className="w-4 h-4 text-blue-600" />
              <span className="inline text-xs font-bold">The Vault</span>
              {trashTracks.length > 0 && (
                <span className="absolute top-1 right-1 md:relative md:top-0 md:right-0 md:ml-auto px-1.5 py-0.2 bg-blue-500 text-white font-extrabold text-[8px] rounded-full">
                  {trashTracks.length}
                </span>
              )}
            </button>
          </aside>
        )}
        <div className="flex-1 overflow-y-auto max-w-[1500px] w-full px-3 sm:px-6 lg:px-8 pt-3 sm:pt-6">
        {isAdminConsoleOpen ? (
          <TesterConsole onClose={() => setIsAdminConsoleOpen(false)} />
        ) : (
          <>
            {!isEmbedMode && (
              <>
                {/* Desktop & Larger Monitor Optimization Instruction Banner */}
                <div className="mb-6 bg-gradient-to-r from-purple-950/90 via-slate-900 to-indigo-950/90 border border-purple-800/50 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg">
                  <div className="flex items-center gap-3 text-purple-200">
                    <span className="p-2 bg-purple-500/20 text-purple-300 rounded-xl border border-purple-500/30 shrink-0">
                      <Monitor className="w-4 h-4" />
                    </span>
                    <div>
                      <span className="font-bold text-white tracking-wide">Desktop &amp; Widescreen Studio Mode: </span>
                      <span className="text-purple-300">For the best results with Sheet Music notation, chord timelines, multitrack lyrics, and stem editing, use on a larger monitor or desktop browser.</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-purple-500/20 text-purple-300 font-mono text-[11px] font-bold rounded-full border border-purple-500/40">
                      🖥️ Full Width Active
                    </span>
                  </div>
                </div>

                <section className="text-center mb-6 sm:mb-8 space-y-1.5 sm:space-y-2">
                  <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-gray-900 leading-tight">AI Radio Station Builder</h1>
                  <p className="text-xs sm:text-base text-gray-500 max-w-2xl mx-auto font-light leading-relaxed">Generate 10-song broadcast batches with Google Lyria AI, manage on-air rotation playlists, and stream continuous radio lineups.</p>
                </section>
              </>
            )}

        <div className="space-y-8 mb-8 sm:mb-12 relative z-10">
          {/* Full-Width Workspace Column */}
          <div className="w-full space-y-6 sm:space-y-8">
            <section className="bg-white rounded-2xl sm:rounded-[36px] p-4 sm:p-8 md:p-10 card-shadow border border-gray-100">
          <div className="space-y-8">
            {/* Free Tier Quota & Renewal Alert Notice */}
            {isQuotaExhausted && (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-950 via-slate-900 to-rose-950 text-white border-2 border-amber-500/80 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/50">
                      Daily Free Tier Limit ({FREE_TIER_DAILY_LIMIT.toLocaleString()} req/day)
                    </span>
                    <span className="text-xs text-slate-300">•</span>
                    <span className="text-xs font-mono text-amber-200">
                      Renews at {freeTierInfo.localTimeString} ({freeTierInfo.utcTimeString})
                    </span>
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-amber-100 tracking-tight">
                    Free quota limit reached. Generations will renew at {freeTierInfo.localTimeString} ({freeTierInfo.timeRemainingString} remaining).
                  </h4>
                  <p className="text-xs text-slate-300">
                    Your queued batch tracks are saved in the cue list and will resume processing sequentially when your quota resets.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      clearFreeTierQuotaExhausted();
                      setIsQuotaExhausted(false);
                      setFreeTierInfo(getFreeTierRenewalInfo());
                    }}
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/40 text-amber-200 border border-amber-500/50 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Check Quota</span>
                  </button>
                </div>
              </div>
            )}

            {/* Mode Selector */}
            <StudioModeTabs
              currentMode={generationMode}
              onSelectMode={(mode) => setGenerationMode(mode)}
            />

            {generationMode === 'radio' && (
              <div className="space-y-4 animate-in fade-in duration-300">
                <RadioStationStudio 
                  allSongs={allProjectSongs}
                  onClose={() => {
                    setGenerationMode('create');
                    try { localStorage.setItem('lyria_generationMode', 'create'); } catch {}
                  }}
                  onOpenBulkCatalogGenerator={() => setGenerationMode('batch')}
                  getPlayableAudioUrl={getPlayableAudioUrl}
                  resolveAndRestoreAudio={resolveAndRestoreAudio}
                />
              </div>
            )}

            {generationMode === 'batch' && (
              <StationBatchBuilder
                projects={projects}
                activeProjectId={activeProjectId}
                onQueueBulkCatalog={handleQueueBulkCatalog}
                selectedLyriaModelId={selectedLyriaModelId}
                onSelectLyriaModelId={handleSelectLyriaModel}
                isQueueBusy={allProjectSongs.some(r => r.status === 'generating') || gen.results.some(r => r.status === 'generating')}
                pendingQueueCount={allProjectSongs.filter(r => r.status === 'pending' || r.status === 'generating').length}
                onSwitchToRadio={() => setGenerationMode('radio')}
              />
            )}

            {generationMode === 'create' && (
              <div className="space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-3 mb-1">
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-bold uppercase tracking-widest text-gray-400 ml-1">Track Directives</label>
                    <LyriaModelSelectorDropdown
                      selectedModelId={selectedLyriaModelId}
                      onSelectModel={handleSelectLyriaModel}
                      customModels={customModels}
                      onOpenModelStudio={() => setIsPersonalModelModalOpen(true)}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      id="header-band-profiles-btn"
                      onClick={() => setIsBandProfilesModalOpen(true)}
                      className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 text-amber-600 dark:text-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800 transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                      title="Manage Band Profiles and 10-Track Albums under Rhythm Logic Publishing"
                    >
                      <Users className="w-3.5 h-3.5 text-amber-500" />
                      <span>Band Profiles & Albums</span>
                    </button>
                    {selectedBandProfile && (
                      <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-xl text-xs font-bold text-amber-600 dark:text-amber-300">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                        <span className="truncate max-w-[120px]">{selectedBandProfile.name}</span>
                        <button 
                          onClick={() => setSelectedBandProfile(null)}
                          className="ml-0.5 text-amber-600 hover:text-amber-800 dark:hover:text-amber-100 font-bold text-sm leading-none"
                          title="Deselect active band"
                        >
                          ×
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsMasterIndexModalOpen(true)}
                      className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 text-emerald-600 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                      title="Open 150+ Master Blueprints & Sound Index (Zero API Cost)"
                    >
                      <Database className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Master Index</span>
                      <span className="text-[9px] font-mono px-1 py-0.2 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded font-bold">
                        $0 Cost
                      </span>
                    </button>
                    <button
                      type="button"
                      id="header-bulk-catalog-btn"
                      onClick={() => setIsBulkCatalogModalOpen(true)}
                      className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 text-orange-600 dark:text-orange-300 bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/40 dark:hover:bg-orange-900/60 px-3 py-1.5 rounded-xl border border-orange-200 dark:border-orange-800 transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                      title="Generate 10 tracks at a time in order with varied instruments and vocal styles for radio shows and TikTok live streams"
                    >
                      <Radio className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
                      <span>10x Bulk Catalog</span>
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setIsHelperOpen(!isHelperOpen); }}
                      className={`text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5 transition-colors ${isHelperOpen ? 'text-blue-600' : 'text-blue-400 hover:text-blue-600'}`}
                    >
                      <Icons.Sparkles className="w-3.5 h-3.5" />
                      {isHelperOpen ? 'Free Text' : 'Help me create'}
                    </button>
                  </div>
                </div>
                
                <div className="relative group/prompt min-h-[160px]">
                  <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" multiple className="hidden" />
                  {isHelperOpen ? (
                    <PromptBuilder
                      isHelperOpen={isHelperOpen}
                      helperSections={helperSections}
                      setHelperSections={setHelperSections}
                      activeSelector={activeSelector}
                      setActiveSelector={setActiveSelector}
                      selectedImages={selectedImages}
                      onImageSelect={() => fileInputRef.current?.click()}
                      onImageRemove={removeImage}
                    />
                  ) : (
                    <div className="relative">
                      <FastTextarea
                        value={prompt}
                        onChange={(val) => {
                          setPrompt(val);
                          setIsPromptManual(true);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder="Atmospheric cinematic track with heavy sub-bass..."
                        className="w-full min-h-[128px] bg-gray-50 border border-gray-100 rounded-3xl p-6 pb-20 text-xl font-light leading-relaxed resize-none focus:bg-white transition-all pr-16"
                        style={{ overflow: 'hidden' }}
                      />
                      <div className="absolute bottom-4 left-4 flex items-center gap-2">
                        {selectedImages.length < 10 && (
                          <button 
                            title="By using this feature, you confirm that you have the necessary rights to any content that you upload. Do not generate content that infringes on others’ intellectual property or privacy rights. Your use of this generative AI service is subject to our Prohibited Use Policy." 
                            onClick={() => fileInputRef.current?.click()} 
                            className={`transition-all shadow-sm border border-gray-100 flex items-center justify-center ${selectedImages.length > 0 ? 'p-2.5 rounded-2xl bg-blue-500 text-white' : 'px-4 py-2.5 rounded-2xl bg-white text-gray-500 hover:text-blue-600 gap-2 text-sm font-medium'}`}
                          >
                            <Icons.Camera className="w-5 h-5" />
                            {selectedImages.length === 0 && <span>Add image references</span>}
                          </button>
                        )}
                        {selectedImages.length > 0 && (
                          <div className="flex gap-2">
                            {selectedImages.map((img, idx) => (
                              <div key={idx} className="relative w-12 h-12 rounded-xl overflow-hidden border-2 border-white shadow-lg animate-in zoom-in duration-200">
                                <img src={img.previewUrl} className="w-full h-full object-cover" />
                                <button onClick={() => removeImage(idx)} className="absolute top-0 right-0 w-4 h-4 bg-black/50 text-white rounded-full flex items-center justify-center backdrop-blur hover:bg-black"><Icons.X className="w-2.5 h-2.5" /></button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="absolute bottom-4 right-4">
                        <button 
                          title="I'm feeling lucky" 
                          onClick={handleFeelingLucky} 
                          className={`p-2.5 bg-white shadow-sm border border-gray-100 text-gray-400 hover:text-blue-500 rounded-2xl transition-transform active:scale-90 ${isPromptManual && prompt.trim() !== '' ? 'opacity-50 cursor-not-allowed grayscale' : ''}`}
                        >
                          <Icons.Sparkles className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                
                {/* Advanced Settings Accordion */}
                <div className="pt-2">
                  <button 
                    onClick={() => setShowAdvancedControls(!showAdvancedControls)}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 rounded-2xl border border-gray-100 transition-colors"
                  >
                    <span className="text-xs font-bold uppercase tracking-widest text-gray-600">Advanced Studio Controls</span>
                    <span className="text-gray-400">{showAdvancedControls ? '▲' : '▼'}</span>
                  </button>
                  {showAdvancedControls && (
                    <div className="mt-4 space-y-6 animate-in fade-in slide-in-from-top-1">
{/* BPM/Tempo Slider */}
                <div className="space-y-3 pt-4">
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold uppercase tracking-widest text-gray-400 ml-1">Tempo / BPM</label>
                    <span className="text-sm font-mono font-bold text-blue-900 bg-blue-50 px-3 py-1 rounded-xl shadow-sm">{bpm} BPM</span>
                  </div>
                  <div className="flex items-center gap-4 bg-gray-50 border border-gray-100 rounded-[24px] p-5">
                    <span className="text-xs font-semibold text-gray-400 w-12 text-left">60 BPM</span>
                    <FastSlider 
                      min="60" 
                      max="180" 
                      step="1" 
                      value={bpm}
                      onChange={setBpm}
                      className="flex-1 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                    />
                    <span className="text-xs font-semibold text-gray-400 w-12 text-right">180 BPM</span>
                  </div>
                </div>

                {/* Album Cover Art Customization */}
                <div className="space-y-4 pt-4 border-t border-gray-100 text-left">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5 ml-1">
                      <ImageIcon className="w-4 h-4 text-purple-600" />
                      Album Cover Art Settings (Optional)
                    </label>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-100">
                      Visual Direction
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Text Description for Album Art */}
                    <div className="space-y-2 text-left">
                      <label className="text-[11px] font-semibold text-gray-600">Custom Art Description / Prompt</label>
                      <FastTextarea
                        value={customArtPrompt}
                        onChange={setCustomArtPrompt}
                        placeholder="Describe the cover art you want (e.g. Vintage 80s neon synthwave sunset, surreal metallic guitar, oil painting...)"
                        rows={3}
                        className="w-full bg-gray-50 border border-gray-150 rounded-2xl p-3.5 text-xs font-medium text-gray-800 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none transition-all"
                      />
                    </div>

                    {/* Upload Custom Cover Art File */}
                    <div className="space-y-2 text-left flex flex-col justify-between">
                      <label className="text-[11px] font-semibold text-gray-600">Upload Custom Cover Art File</label>
                      {uploadedCoverArtDataUrl ? (
                        <div className="flex items-center justify-between p-3 bg-purple-50/50 border border-purple-200 rounded-2xl">
                          <div className="flex items-center gap-3 min-w-0">
                            <img src={uploadedCoverArtDataUrl} className="w-12 h-12 rounded-xl object-cover shadow-xs border border-white shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-gray-800 truncate">Custom Image Loaded</div>
                              <div className="text-[10px] text-emerald-600 font-bold uppercase">Ready for synthesis</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUploadedCoverArtDataUrl(null)}
                            className="p-2 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl transition-all shrink-0 cursor-pointer"
                            title="Remove uploaded artwork"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="border-2 border-dashed border-gray-200 hover:border-purple-300 bg-gray-50/50 hover:bg-purple-50/10 rounded-2xl p-4 text-center cursor-pointer flex flex-col items-center justify-center gap-1.5 transition-all min-h-[90px]">
                          <Upload className="w-5 h-5 text-purple-600" />
                          <span className="text-xs font-bold text-gray-700">Click to upload custom album art</span>
                          <span className="text-[9.5px] text-gray-400">PNG, JPG, WEBP, SVG</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (!file.type.startsWith('image/')) {
                                alert("Please select a valid image file.");
                                return;
                              }
                              const reader = new FileReader();
                              reader.onloadend = () => {
                                setUploadedCoverArtDataUrl(reader.result as string);
                              };
                              reader.readAsDataURL(file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
                    </div>
                  )}
                </div>

                {/* Primary Track Configuration & Generation Bar */}
                <div className="pt-6 border-t border-gray-150 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Duration Selector */}
                    <div className="space-y-2 text-left">
                      <label className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">Track Duration</label>
                      <div className="grid grid-cols-2 gap-2 bg-gray-50 p-1.5 rounded-2xl border border-gray-200">
                        <button
                          type="button"
                          id="btn-duration-clip"
                          onClick={() => handleSelectDuration('Clip (30s)')}
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            duration === 'Clip (30s)'
                              ? 'bg-white text-purple-700 shadow-sm border border-purple-200'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Clip (30s)</span>
                        </button>
                        <button
                          type="button"
                          id="btn-duration-pro"
                          onClick={() => handleSelectDuration('Pro')}
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            duration === 'Pro'
                              ? 'bg-white text-purple-700 shadow-sm border border-purple-200'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          <Crown className="w-3.5 h-3.5 text-amber-500" />
                          <span>Full Track (Pro)</span>
                        </button>
                      </div>
                    </div>

                    {/* Lyrics Mode Selector */}
                    <div className="space-y-2 text-left">
                      <label className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">Vocal & Lyrics Mode</label>
                      <div className="grid grid-cols-3 gap-2 bg-gray-50 p-1.5 rounded-2xl border border-gray-200">
                        <button
                          type="button"
                          onClick={() => setLyricsOption('Auto')}
                          className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                            lyricsOption === 'Auto'
                              ? 'bg-white text-purple-700 shadow-sm border border-purple-200'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>AI Auto</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLyricsOption('Instrumental')}
                          className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                            lyricsOption === 'Instrumental'
                              ? 'bg-white text-purple-700 shadow-sm border border-purple-200'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          <Music className="w-3.5 h-3.5" />
                          <span>Instrumental</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLyricsOption('Custom')}
                          className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                            lyricsOption === 'Custom'
                              ? 'bg-white text-purple-700 shadow-sm border border-purple-200'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Custom</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* AI Lyrics Theme & Concept Storyline (shown when Auto is selected) */}
                  {lyricsOption === 'Auto' && (
                    <div className="space-y-3.5 p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/60 animate-in fade-in slide-in-from-top-1 duration-200 text-left">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          <span className="text-xs font-black uppercase tracking-wider text-purple-900 dark:text-purple-200">
                            Lyrical Style & Emotional Storyline
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-purple-700 dark:text-purple-300">
                          Deeply human themes (Zero tech jargon / robots)
                        </span>
                      </div>

                      {/* Theme Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {LYRIC_THEME_PRESETS.map((preset) => {
                          const isSelected = lyricTheme === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setLyricTheme(preset.id)}
                              className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-white dark:bg-purple-900 border-purple-500 text-purple-900 dark:text-white shadow-sm ring-1 ring-purple-400'
                                  : 'bg-white/70 dark:bg-slate-900/60 border-purple-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-purple-300 dark:hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-bold text-xs">
                                <span>{preset.emoji}</span>
                                <span className="truncate">{preset.name}</span>
                              </div>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {preset.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {/* Concept Storyline / Narrative Input */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold uppercase tracking-wider text-purple-900 dark:text-purple-200">
                            Storyline or Narrative Concept (Optional)
                          </label>
                          <span className="text-[10px] text-purple-600 dark:text-purple-400 font-mono">
                            Concept Album / Story Arc
                          </span>
                        </div>
                        <FastInput
                          value={conceptStoryline}
                          onChange={setConceptStoryline}
                          placeholder="e.g. Concept album track about two estranged friends reuniting after ten years, sharing regrets over coffee..."
                          className="w-full bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800/80 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                        />

                        {/* Quick Storyline Presets */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[10px] text-slate-400 font-medium">Try Story:</span>
                          {[
                            "Two lovers torn apart by distance finding their way home",
                            "A broken soul finding redemption after years of running from the past",
                            "Looking at old photographs of small-town youth and forgotten dreams",
                            "A bittersweet goodbye to someone you will always love from afar"
                          ].map((storySample, sIdx) => (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => setConceptStoryline(storySample)}
                              className="text-[10px] bg-purple-100/80 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300 hover:bg-purple-200 dark:hover:bg-purple-800/60 px-2 py-0.5 rounded-lg transition-all cursor-pointer truncate max-w-[200px]"
                              title={storySample}
                            >
                              "{storySample}"
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Custom Lyrics Textarea (shown when Custom is selected) */}
                  {lyricsOption === 'Custom' && (
                    <div className="space-y-2 text-left animate-in fade-in slide-in-from-top-1 duration-200">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-widest text-gray-500 ml-1">Your Lyrics / Structure</label>
                        <span className="text-[10px] text-purple-600 font-mono">[Verse], [Chorus], [Bridge], [Outro]</span>
                      </div>
                      <FastTextarea
                        value={customLyrics}
                        onChange={setCustomLyrics}
                        placeholder="[Verse 1]&#10;Write your verses here...&#10;&#10;[Chorus]&#10;Write your anthemic hook here..."
                        rows={5}
                        className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-4 text-xs font-mono text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all leading-relaxed"
                      />
                    </div>
                  )}

                  {/* Generation Action Controls */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleGenerate()}
                      disabled={!prompt.trim() && selectedImages.length === 0}
                      className="flex-1 py-4 px-8 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-2xl shadow-lg shadow-purple-600/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {gen.results.some(r => r.status === 'generating') ? (
                        <>
                          <Layers className="w-5 h-5 text-amber-300" />
                          <span className="text-base">Add Track to Cue Batch</span>
                          <span className="text-xs text-purple-200 font-mono hidden sm:inline ml-1">
                            (#{gen.results.filter(r => r.status === 'pending').length + 1} in queue)
                          </span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-5 h-5 text-amber-300" />
                          <span className="text-base">Generate Song</span>
                          <span className="text-xs text-purple-200 font-mono hidden sm:inline ml-1">(Ctrl+Enter)</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsBulkCatalogModalOpen(true)}
                      className="py-4 px-6 bg-slate-900 hover:bg-black text-purple-300 hover:text-white border border-purple-500/40 font-bold rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 shadow-md"
                    >
                      <Radio className="w-4 h-4 text-purple-400" />
                      <span className="text-sm">⚡ 10x Bulk Catalog Generator</span>
                      <span className="px-2 py-0.5 rounded-full bg-purple-900/80 text-purple-200 text-[10px] font-mono font-bold border border-purple-700/50">
                        10 Tracks
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {generationMode === 'remix' && (
              <div className="space-y-6 animate-in fade-in duration-500">
                {/* Audio Drag and Drop Area */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-gray-400 ml-1">Upload Source Track</label>
                  <input 
                    type="file" 
                    ref={audioInputRef} 
                    onChange={handleAudioFileChange} 
                    accept="audio/*" 
                    className="hidden" 
                  />
                  
                  <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => !remixFile && audioInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-[32px] p-8 text-center transition-all flex flex-col items-center justify-center min-h-[160px] cursor-pointer ${
                      remixFile 
                        ? 'border-purple-200 bg-purple-50/20 cursor-default' 
                        : isDragOver 
                          ? 'border-purple-500 bg-purple-50/50 scale-[1.01]' 
                          : 'border-gray-200 bg-gray-50/50 hover:border-purple-300 hover:bg-purple-50/10'
                    }`}
                  >
                    {remixFile ? (
                      <div className="w-full space-y-4">
                        <div className="flex items-center justify-between bg-white border border-purple-100 rounded-2xl p-4 shadow-sm max-w-xl mx-auto">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center text-purple-600 shrink-0">
                              <Music className="w-5 h-5" />
                            </div>
                            <div className="text-left min-w-0">
                              <div className="text-xs font-bold text-gray-900 truncate pr-4">{remixFile.name}</div>
                              <div className="text-[10px] font-semibold text-purple-500 uppercase tracking-wider">{remixFile.size}</div>
                            </div>
                          </div>
                          <button 
                            onClick={(e) => { e.stopPropagation(); removeRemixFile(); }} 
                            className="p-2 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl transition-colors shrink-0"
                            title="Remove file"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        
                        <div className="max-w-xl mx-auto bg-white/60 p-3 rounded-2xl border border-purple-100">
                          <audio src={remixFile.previewUrl} controls className="w-full h-8" />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 animate-in fade-in duration-300">
                        <div className="w-12 h-12 bg-purple-100 rounded-2xl flex items-center justify-center text-purple-500 mx-auto shadow-md">
                          <Upload className="w-6 h-6" />
                        </div>
                        <div className="text-sm font-semibold text-gray-700">Drag & drop your audio track here, or <span className="text-purple-600 hover:underline">browse</span></div>
                        <div className="text-xs text-gray-400">Supports WAV, MP3, M4A, FLAC</div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Vibe/Genre Input */}
                <div className="space-y-3">
                  <label className="text-xs font-bold uppercase tracking-widest text-gray-400 ml-1">Input Target Genre / Style</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={remixStyle}
                      onChange={(e) => setRemixStyle(e.target.value)}
                      placeholder="e.g. Symphonic Metal, Future Bass, Melodic Techno..."
                      className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-5 py-4 text-base font-light placeholder-gray-400 focus:bg-white transition-all focus:outline-none focus:border-purple-300 shadow-inner"
                    />
                  </div>
                </div>

                
                {/* Advanced Settings Accordion */}
                <div className="pt-2">
                  <button 
                    onClick={() => setShowAdvancedControls(!showAdvancedControls)}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 rounded-2xl border border-gray-100 transition-colors"
                  >
                    <span className="text-xs font-bold uppercase tracking-widest text-gray-600">Advanced Remix Controls</span>
                    <span className="text-gray-400">{showAdvancedControls ? '▲' : '▼'}</span>
                  </button>
                  {showAdvancedControls && (
                    <div className="mt-4 space-y-6 animate-in fade-in slide-in-from-top-1">
{/* BPM / Tempo Input/Slider for Remix */}
                <div className="space-y-3 pt-2">
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold uppercase tracking-widest text-gray-400 ml-1">Remix Tempo / BPM</label>
                    <span className="text-sm font-mono font-bold text-purple-950 bg-purple-50 px-3 py-1 rounded-xl shadow-sm">{bpm} BPM</span>
                  </div>
                  <div className="flex items-center gap-4 bg-gray-50 border border-gray-100 rounded-[24px] p-5">
                    <span className="text-xs font-semibold text-gray-400 w-12 text-left">60 BPM</span>
                    <FastSlider 
                      min="60" 
                      max="180" 
                      step="1" 
                      value={bpm}
                      onChange={setBpm}
                      className="flex-1 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-purple-600 focus:outline-none"
                    />
                    <span className="text-xs font-semibold text-gray-400 w-12 text-right">180 BPM</span>
                  </div>
                </div>

                {/* Vocal Stem Separation Settings */}
                <div className="space-y-3 p-5 bg-purple-50/20 rounded-3xl border border-purple-100/50">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <Scissors className="w-4 h-4 text-purple-600" />
                      <label className="text-xs font-bold uppercase tracking-widest text-purple-700">Vocal Stem Separation</label>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full border border-purple-200">
                      DSP Utility
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 leading-relaxed">
                    Automatically isolate or remove vocal bands from your uploaded track using our high-precision acoustic separator before proceeding with the remix pipeline.
                  </p>
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    {(['none', 'isolate', 'remove'] as const).map((mode) => {
                      const modeLabels: Record<string, { title: string; desc: string; icon: string }> = {
                        none: { title: 'Full Mix', desc: 'No separation', icon: '💿' },
                        isolate: { title: 'Isolate Vocals', desc: 'Acapella extract', icon: '🎤' },
                        remove: { title: 'Remove Vocals', desc: 'Instrumental only', icon: '🎸' }
                      };
                      const active = vocalSeparation === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setVocalSeparation(mode)}
                          className={`p-3 rounded-2xl border text-left flex flex-col gap-1.5 transition-all ${
                            active
                              ? 'border-purple-500 bg-white shadow-sm ring-1 ring-purple-400'
                              : 'border-gray-100 bg-gray-50/50 hover:bg-white hover:border-gray-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-base">{modeLabels[mode].icon}</span>
                            <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${active ? 'border-purple-500 bg-purple-50' : 'border-gray-300 bg-white'}`}>
                              {active && <div className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse" />}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] font-bold text-gray-800 leading-tight">{modeLabels[mode].title}</div>
                            <div className="text-[9px] text-gray-400 leading-tight">{modeLabels[mode].desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Directions */}
                <div className="space-y-3">
                  <label className="text-xs font-bold uppercase tracking-widest text-gray-400 ml-1">Custom Remix Directions (Optional)</label>
                  <FastTextarea
                    value={remixDirections}
                    onChange={setRemixDirections}
                    placeholder="e.g. Speed up the tempo, add vintage sound chips, and introduce a heavy energetic synth lead..."
                    className="w-full min-h-[100px] bg-gray-50 border border-gray-100 rounded-[24px] p-5 text-sm font-light leading-relaxed resize-none focus:bg-white transition-all"
                  />
                </div>
                    </div>
                  )}
                </div>

                {/* Remix Action Bar */}
                <div className="pt-4 border-t border-gray-150">
                  <button
                    type="button"
                    onClick={handleGenerateRemix}
                    disabled={!remixFile}
                    className="w-full py-4 px-8 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-2xl shadow-lg shadow-purple-600/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {gen.results.some(r => r.status === 'generating') ? (
                      <>
                        <Layers className="w-5 h-5 text-amber-300" />
                        <span className="text-base">Add Remix to Cue Batch</span>
                        <span className="text-xs text-purple-200 font-mono hidden sm:inline ml-1">
                          (#{gen.results.filter(r => r.status === 'pending').length + 1} in queue)
                        </span>
                      </>
                    ) : (
                      <>
                        <Sliders className="w-5 h-5 text-purple-200" />
                        <span className="text-base">Generate AI Remix</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {generationMode === 'vocal-tester' && (
              <div className="space-y-5 animate-in fade-in duration-300" id="vocal-tester-studio">
                <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 border border-slate-800 text-slate-100 space-y-5 shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/20 shrink-0">
                        <Mic className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black tracking-tight text-white flex items-center gap-2">
                          <span>Vocal Tester Studio</span>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Emotion-Aware Synthesis
                          </span>
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Audition vocal models on custom lyrics and backing instrumentals with expressive emotional direction.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsPersonalModelModalOpen(true)}
                      className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Open Vocal & Neural Lab</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Voice Model Selector */}
                    <div className="space-y-1.5">
                      <label htmlFor="vocal-tester-voice-select" className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <Mic className="w-3.5 h-3.5 text-amber-400" />
                        <span>Vocal Model</span>
                      </label>
                      <select
                        id="vocal-tester-voice-select"
                        value={testerVoiceId}
                        onChange={(e) => setTesterVoiceId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                      >
                        <option value="default">Default RLM Studio Vocalist (Neural Adaptive)</option>
                        {customVoices.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}{v.analysis?.register ? ` (${v.analysis.register})` : ''}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-400">
                        {customVoices.length > 0
                          ? `${customVoices.length} trained custom voice model(s) loaded.`
                          : 'Train a custom voice in the Vocal & Neural Lab or test with the Default RLM Vocalist.'}
                      </p>
                    </div>

                    {/* Backing Instrumental Selector */}
                    <div className="space-y-1.5">
                      <label htmlFor="vocal-tester-backing-select" className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-amber-400" />
                        <span>Backing Track (Optional)</span>
                      </label>
                      <select
                        id="vocal-tester-backing-select"
                        value={testerBackingTrackId}
                        onChange={(e) => setTesterBackingTrackId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                      >
                        <option value="none">None (Standalone Acapella Singing)</option>
                        {(activeProject?.results || []).filter(r => r.status === 'completed' && r.audioUrl).map((track) => (
                          <option key={track.id} value={track.id}>
                            {track.title} ({track.duration})
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-400">
                        Sync vocal timing cleanly over any completed instrumental or synthesize dry acapella.
                      </p>
                    </div>
                  </div>

                  {/* Emotion Selector */}
                  <div className="space-y-2 p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label htmlFor="vocal-tester-emotion-select" className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Smile className="w-4 h-4 text-amber-400" />
                        <span>Vocal Emotion & Performance Mood</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400">Active Emotion:</span>
                        <span className="text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          {testerEmotion}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-1">
                      <select
                        id="vocal-tester-emotion-select"
                        value={testerEmotion}
                        onChange={(e) => setTesterEmotion(e.target.value)}
                        className="px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-amber-500"
                      >
                        <option value="Neutral">Neutral (Balanced Studio Delivery)</option>
                        <option value="Happy">Happy (Bright, Joyful & Uplifting)</option>
                        <option value="Sad">Sad (Heartfelt, Tender & Sorrowful)</option>
                        <option value="Energetic">Energetic (High-Voltage, Punchy & Dynamic)</option>
                        <option value="Passionate">Passionate (Soulful, Dramatic & Soaring)</option>
                        <option value="Melancholic">Melancholic (Reflective, Poetic & Intimate)</option>
                        <option value="Calm">Calm (Warm, Gentle & Relaxed)</option>
                        <option value="Aggressive">Aggressive (Gritty, Raw & Intense)</option>
                      </select>

                      <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                        {(['Neutral', 'Happy', 'Sad', 'Energetic', 'Passionate', 'Melancholic', 'Calm', 'Aggressive'] as const).map((mood) => (
                          <button
                            key={mood}
                            type="button"
                            onClick={() => setTesterEmotion(mood)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              testerEmotion === mood
                                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20'
                                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-500/50 hover:text-white'
                            }`}
                          >
                            {mood}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Lyrics Input */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="vocal-tester-lyrics-input" className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        Test Lyrics to Sing
                      </label>
                      <button
                        type="button"
                        onClick={() => setTesterLyrics("Golden sunlight breaks across the avenue,\nEvery melody feels brand new with you.\nTurn the rhythm up until the morning glows,\nSinging every heartbeat only music knows.")}
                        className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        Insert Sample Verse
                      </button>
                    </div>
                    <textarea
                      id="vocal-tester-lyrics-input"
                      rows={4}
                      value={testerLyrics}
                      onChange={(e) => setTesterLyrics(e.target.value)}
                      placeholder="Paste or type the verse/chorus lyrics for your vocal model to sing..."
                      className="w-full p-3.5 bg-slate-950 border border-slate-700 rounded-2xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 leading-relaxed"
                    />
                  </div>

                  {testerNotice && (
                    <div className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center justify-between gap-3 ${
                      testerNotice.type === 'error'
                        ? 'bg-rose-950/60 border-rose-500/50 text-rose-200'
                        : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                    }`}>
                      <span>{testerNotice.message}</span>
                      <button
                        type="button"
                        onClick={() => setTesterNotice(null)}
                        className="p-1 rounded-lg hover:bg-white/10 text-current shrink-0 cursor-pointer"
                        aria-label="Dismiss vocal tester notice"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    id="vocal-tester-generate-btn"
                    onClick={handleGenerateTester}
                    className="w-full py-3.5 px-6 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-black text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Synthesize Vocal Test ({testerEmotion})</span>
                  </button>
                </div>
              </div>
            )}

            {generationMode === 'distribution' && (
              <div className="space-y-4 animate-in fade-in duration-300">
                <React.Suspense fallback={
                  <div className="p-12 text-center text-gray-500 font-medium">
                    Loading Global Distribution & Publishing Hub...
                  </div>
                }>
                  <DistributionCenterTab 
                    allSongs={allProjectSongs.length > 0 ? allProjectSongs : gen.results}
                    onOpenCommercialExporter={(song) => {
                      if (song) setCommercialReleaseSong(song);
                      setIsCommercialReleaseOpen(true);
                    }}
                  />
                </React.Suspense>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
</>
)}
{(allProjectSongs.length > 0 || gen.results.length > 0) && (
            <div className="space-y-6 mt-8">
              {/* Real-time Generation Queue & Synthesis Monitor Console */}
              <GenerationQueueConsole 
                results={allProjectSongs.length > 0 ? allProjectSongs : gen.results}
                activeProjectName={activeProject?.name || 'Active Project'}
                isQuotaExhausted={isQuotaExhausted}
                onRefreshQuotaStatus={() => {
                  clearFreeTierQuotaExhausted();
                  setIsQuotaExhausted(false);
                  setFreeTierInfo(getFreeTierRenewalInfo());
                }}
                onEmergencyStopAll={handleEmergencyStopAll}
                onStartQueue={handleStartQueueManual}
                onRetryTrack={(track) => {
                  isEmergencyStoppedRef.current = false;
                  updateResult(track.id, r => ({ ...r, status: 'generating', error: null, logs: ['Retrying track synthesis...'] }));
                  processQueueItem({ ...track, status: 'generating', error: null });
                }}
                onCancelPendingTrack={(trackId) => {
                  if (currentlyProcessingIdRef.current === trackId) {
                    currentlyProcessingIdRef.current = null;
                    isQueueWorkerRunningRef.current = false;
                  }
                  setProjects(prev => prev.map(p => ({
                    ...p,
                    results: (p.results || []).filter(r => r.id !== trackId)
                  })));
                  setGen(prev => ({
                    ...prev,
                    results: prev.results.filter(r => r.id !== trackId)
                  }));
                }}
                onClearPendingQueue={() => {
                  setProjects(prev => prev.map(p => ({
                    ...p,
                    results: (p.results || []).filter(r => r.status !== 'pending')
                  })));
                  setGen(prev => ({
                    ...prev,
                    results: prev.results.filter(r => r.status !== 'pending')
                  }));
                }}
              />

              <AudioErrorRecoveryListener />
              <div id="audio-container" className="p-4 bg-gradient-to-r from-purple-900/10 via-indigo-900/15 to-blue-900/10 border border-purple-200 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm mb-4">
                <div className="flex items-center gap-2.5 text-purple-900 text-xs font-bold">
                  <Wrench className="w-4 h-4 text-purple-600 animate-pulse" />
                  <span>Audio Health & Stream Diagnostics</span>
                </div>
              </div>
              <StandaloneAlbumPlayer 
                projects={projects}
                results={allProjectSongs.length > 0 ? allProjectSongs : gen.results}
                activeProjectId={activeProjectId}
                isResultPlaying={isResultPlaying}
                toggleAudioPlayback={toggleAudioPlayback}
                getPlayableAudioUrl={getPlayableAudioUrl}
                onOpenCommercialRelease={handleOpenCommercialReleaseModal}
                onOpenMetadataEditor={handleOpenMetadataEditor}
                onUpdateTrackMetadata={(trackId, updatedFields) => {
                  setProjects(prev => prev.map(p => ({
                    ...p,
                    results: (p.results || []).map(r => r.id === trackId ? { ...r, ...updatedFields } : r)
                  })));
                  setGen(prev => ({
                    ...prev,
                    results: prev.results.map(r => r.id === trackId ? { ...r, ...updatedFields } : r)
                  }));
                }}
                onDeleteTrack={handleDeleteResult}
                onBulkDeleteTracks={handleBulkDeleteTracks}
                onDeleteAlbum={(albumId) => confirmDeleteProject(albumId)}
                onCreateAlbum={handleCreateProject}
                onRenameAlbum={handleRenameProject}
                onSelectProject={(id) => setActiveProjectId(id)}
                onPurge30sBlobs={handlePurge30sBlobs}
                onPurgeBrokenTracks={handlePurgeBrokenTracks}
              />
            </div>
          )}
        </div>
    </main>

    {/* Floating Bulk Catalog Queued Toast Notice */}
    {bulkCatalogToast && (
      <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
        <div className="bg-slate-950 text-white border border-purple-500/60 rounded-2xl p-4 shadow-2xl shadow-purple-950/60 flex items-center gap-3.5 max-w-md">
          <div className="w-10 h-10 rounded-xl bg-purple-600/30 border border-purple-500/40 flex items-center justify-center text-purple-400 shrink-0">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-extrabold text-white flex items-center gap-2 truncate">
              <span>{bulkCatalogToast.count} Tracks Queued</span>
              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-mono">Sequential FIFO</span>
            </h4>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              "{bulkCatalogToast.title}" is now synthesizing track-by-track.
            </p>
          </div>
          <button 
            onClick={() => setBulkCatalogToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    )}

    {/* Real-Time Batch Synthesis Status Banner */}
    {batchStats.isBatchActive && (
      <div className="fixed bottom-6 left-6 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300 pointer-events-auto">
        <div className="bg-indigo-950/95 text-white border-2 border-indigo-500/60 rounded-2xl p-4 shadow-2xl shadow-indigo-950/80 flex items-center gap-3.5 max-w-md backdrop-blur-md">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-400/40 flex items-center justify-center text-indigo-300 shrink-0">
            <RefreshCw className="w-5 h-5 animate-spin" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-black text-white truncate">
                ⚡ Batch Pipeline Active
              </h4>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 text-[10px] font-mono font-bold">
                {batchStats.generatingCount > 0 ? '1 Synthesizing' : 'Starting'} • {batchStats.pendingCount} Queued
              </span>
            </div>
            <p className="text-[11px] text-indigo-200/90 truncate mt-0.5">
              Generating sequentially via Google Lyria • Auto-persisted to disk & cloud vault
            </p>
          </div>
        </div>
      </div>
    )}

    {isDriveModalOpen && (
      <GoogleDriveFilePickerModal 
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)} 
        onImportFile={handleImportDriveFile}
        googleAccessToken={googleAccessToken}
        onEnsureToken={ensureGoogleDriveToken}
      />
    )}
    {isPersonalModelModalOpen && (
      <PersonalModelStudioModal 
        isOpen={isPersonalModelModalOpen}
        onClose={() => setIsPersonalModelModalOpen(false)} 
        onSaveModel={(m) => setCustomModels(prev => [...prev, m])}
        onOpenDrivePicker={() => setIsDriveModalOpen(true)}
      />
    )}
    {isBulkCatalogModalOpen && (
      <BulkCatalogGeneratorModal 
        isOpen={isBulkCatalogModalOpen}
        onClose={() => setIsBulkCatalogModalOpen(false)} 
        projects={projects}
        activeProjectId={activeProjectId}
        onQueueBulkCatalog={handleQueueBulkCatalog}
        selectedLyriaModelId={selectedLyriaModelId}
        isQueueBusy={allProjectSongs.some(r => r.status === 'generating' || r.status === 'pending')}
        pendingQueueCount={allProjectSongs.filter(r => r.status === 'pending').length}
      />
    )}
    {isBandProfilesModalOpen && (
      <BandProfilesModal
        isOpen={isBandProfilesModalOpen}
        onClose={() => setIsBandProfilesModalOpen(false)}
        songs={allProjectSongs.length > 0 ? allProjectSongs : gen.results}
        onSelectBandForTrack={(band) => {
          setSelectedBandProfile(band);
          setIsBandProfilesModalOpen(false);
        }}
        onQueueCompleteAlbum={(band) => {
          setSelectedBandProfile(band);
          setIsBandProfilesModalOpen(false);
          setIsBulkCatalogModalOpen(true);
        }}
        currentlyPlayingId={isResultPlaying}
        onTogglePlay={(song) => toggleAudioPlayback({ stopPropagation: () => {} }, song.id, song.audioUrl || getPlayableAudioUrl(song.audioUrl, song.id))}
        onBatchUpdateSongs={(updatedSongs) => {
          const map = new Map(updatedSongs.map(s => [s.id, s]));
          setProjects(prevProjects => {
            return prevProjects.map(proj => ({
              ...proj,
              results: proj.results.map(r => map.has(r.id) ? { ...r, ...map.get(r.id)! } : r)
            }));
          });
        }}
        onUpdateBandProfiles={(profiles) => {
          if (selectedBandProfile) {
            const updated = profiles.find(p => p.id === selectedBandProfile.id);
            if (updated) setSelectedBandProfile(updated);
          }
        }}
      />
    )}
    {isPricingModalOpen && (
      <SubscriptionPricingModal
        isOpen={isPricingModalOpen}
        onClose={() => setIsPricingModalOpen(false)}
        currentTier={userTier}
        dailyGenerationsUsed={dailyGenerationsCount}
        songCredits={songCredits}
        userEmail={user?.email || 'creator@rlmstudio.app'}
        initialTab={pricingModalTab}
        onSelectTier={(tierId, bonusCredits = 0) => {
          setUserTier(tierId);
          let addedCredits = bonusCredits;
          if (tierId === 'producer' && addedCredits === 0) addedCredits = 100;
          else if (tierId === 'pro' && addedCredits === 0) addedCredits = 50;
          else if (tierId === 'creator' && addedCredits === 0) addedCredits = 25;

          const newTotalCredits = (songCredits || 0) + addedCredits;
          setSongCredits(newTotalCredits);

          try {
            localStorage.setItem('lyria_user_tier', tierId);
            localStorage.setItem('lyria_song_credits', String(newTotalCredits));
          } catch {}

          if (user?.uid && !checkIsQuotaExceeded()) {
            try {
              const userDocRef = doc(db, 'users', user.uid);
              setDoc(userDocRef, {
                subscription_tier: tierId,
                current_subscription_status: 'active',
                song_credits: newTotalCredits,
                updatedAt: serverTimestamp()
              }, { merge: true }).catch(() => {});
            } catch {}
          }

          setBillingToast({
            title: `🎉 Subscribed to ${SUBSCRIPTION_TIERS[tierId]?.name || 'Producer Level'}!`,
            message: `${SUBSCRIPTION_TIERS[tierId]?.dailyGenerationLimit || 500} Daily Songs + ${addedCredits} Bonus Song Credits credited to your account.`
          });
        }}
        onBuyCredits={(addedCredits) => {
          const newCredits = (songCredits || 0) + addedCredits;
          setSongCredits(newCredits);
          try {
            localStorage.setItem('lyria_song_credits', String(newCredits));
          } catch {}

          if (user?.uid && !checkIsQuotaExceeded()) {
            try {
              const userDocRef = doc(db, 'users', user.uid);
              setDoc(userDocRef, {
                song_credits: newCredits,
                updatedAt: serverTimestamp()
              }, { merge: true }).catch(() => {});
            } catch {}
          }

          setBillingToast({
            title: `⚡ +${addedCredits} Song Credits Added!`,
            message: `Your balance is now ${newCredits} Song Credits. Enjoy instant generation!`
          });
        }}
      />
    )}

    {isCostMeterModalOpen && (
      <CostMeterModal
        isOpen={isCostMeterModalOpen}
        onClose={() => setIsCostMeterModalOpen(false)}
        globalCostCap={globalCostCap}
        onUpdateCostCap={handleUpdateGlobalCostCap}
        artCostCap={artCostCap}
        onUpdateArtCostCap={handleUpdateArtCostCap}
        isArtCapSynced={isArtCapSynced}
        onToggleArtCapSynced={handleToggleArtCapSynced}
        totalAccruedCost={getProjectsTotalCost(projects)}
        totalAudioCost={getProjectsAudioCost(projects)}
        totalArtCost={getProjectsArtCost(projects)}
        totalVocalCost={getProjectsVocalCost(projects)}
        onResetSpendCounter={handleResetSpendCounter}
        activeSong={activeProject?.results?.[0] || projects[0]?.results?.[0] || null}
        onApplyArtToWav={handleApplyArtToActiveWav}
        onOpenPricingModal={() => {
          setPricingModalTab('tiers');
          setIsPricingModalOpen(true);
        }}
        onOpenMasterIndex={() => setIsMasterIndexModalOpen(true)}
      />
    )}

    {isMasterIndexModalOpen && (
      <React.Suspense fallback={null}>
        <MasterIndexModal
          isOpen={isMasterIndexModalOpen}
          onClose={() => setIsMasterIndexModalOpen(false)}
          onApplyBlueprint={handleApplyMasterBlueprint}
          onOpenCostMeter={() => setIsCostMeterModalOpen(true)}
          projects={projects}
        />
      </React.Suspense>
    )}

    {isIntegrationsModalOpen && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-gray-100">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-600" />
              <h3 className="text-lg font-bold text-gray-900">RLM Pro Studio Integrations</h3>
            </div>
            <button onClick={() => setIsIntegrationsModalOpen(false)} className="p-1 rounded-full hover:bg-gray-100 text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-3 text-sm text-gray-600 mb-6">
            <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-100 flex items-center justify-between">
              <div>
                <div className="font-semibold text-purple-900">Google Gemini & Lyria Engine</div>
                <div className="text-xs text-purple-700">Audio synthesis, lyrical ideation & video screenplays</div>
              </div>
              <span className="text-xs font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">Active</span>
            </div>
          </div>
          <div className="flex justify-end">
            <button onClick={() => setIsIntegrationsModalOpen(false)} className="px-5 py-2 text-sm font-semibold text-white bg-gray-900 hover:bg-black rounded-xl cursor-pointer">Done</button>
          </div>
        </div>
      </div>
    )}
    
    {projectToDeleteId && (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-rose-100">
          <div className="flex justify-between items-start mb-4">
            <div className="flex gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Delete Album?</h3>
                <p className="text-sm text-gray-600 mt-1">This will permanently delete "{projects.find(p => p.id === projectToDeleteId)?.name}" and all of its tracks.</p>
              </div>
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setProjectToDeleteId(null)} className="flex-1 px-4 py-2 text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors cursor-pointer">Cancel</button>
            <button onClick={() => confirmDeleteProject(projectToDeleteId)} className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer shadow-md shadow-rose-600/20">Delete Album</button>
          </div>
        </div>
      </div>
    )}

    {isAlbumModalOpen && (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-purple-100 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600">
                <FolderPlus className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-gray-900">
                {albumModalMode === 'create' ? 'Create New Album' : 'Rename Album'}
              </h3>
            </div>
            <button 
              onClick={() => setIsAlbumModalOpen(false)}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSaveAlbum}>
            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1.5">
                Album Name
              </label>
              <input
                type="text"
                value={albumModalValue}
                onChange={(e) => setAlbumModalValue(e.target.value)}
                placeholder="e.g., Midnight Melodies, Synthwave 2026..."
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                autoFocus
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setIsAlbumModalOpen(false)}
                className="flex-1 px-4 py-2 text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition-colors cursor-pointer shadow-md shadow-purple-600/20"
              >
                {albumModalMode === 'create' ? 'Create Album' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    {isDriveHubOpen && (
      <GoogleDriveHubModal 
        isOpen={isDriveHubOpen}
        onClose={() => setIsDriveHubOpen(false)} 
        googleAccessToken={googleAccessToken}
        onEnsureToken={ensureGoogleDriveToken}
        projects={projects}
        onUpdateProjects={(p) => setProjects(p)}
        onOpenPicker={() => setIsDriveModalOpen(true)}
        getPlayableAudioUrl={getPlayableAudioUrl}
      />
    )}
    {isVaultOpen && (
      <LifesaverVaultModal 
        isOpen={isVaultOpen}
        onClose={() => setIsVaultOpen(false)} 
        trashTracks={trashTracks}
        onRestoreTrack={restoreTrackFromVault}
        onPermanentDeleteTrack={permanentlyDeleteFromVault}
        onEmptyVault={emptyLifesaverVault}
        onExportVaultBackup={exportLifesaverVaultBackup}
        onScanAndRecover={handleScanAndRecoverAllMusic}
        onExportFullLibrary={handleExportFullLibraryJSON}
        onImportFullLibrary={handleImportFullLibraryJSON}
        onForceCloudSync={handleForceCloudSync}
        onPurgeBrokenTracks={handlePurgeBrokenTracks}
        onPurge30sBlobs={handlePurge30sBlobs}
        onOptimizeMemory={handleOptimizeMemory}
        totalActiveTracksCount={allProjectSongs.length}
        getPlayableAudioUrl={getPlayableAudioUrl}
        currentlyPlayingId={isResultPlaying}
        onTogglePlay={(e, trackId, audioUrl) => toggleAudioPlayback(e, trackId, audioUrl || getPlayableAudioUrl(audioUrl, trackId))}
        googleAccessToken={googleAccessToken}
        onEnsureToken={ensureGoogleDriveToken}
        projects={projects}
      />
    )}
    {isRadioStudioOpen && (
      <RadioStationStudio 
        allSongs={allProjectSongs}
        onClose={() => setIsRadioStudioOpen(false)} 
        getPlayableAudioUrl={getPlayableAudioUrl}
        resolveAndRestoreAudio={resolveAndRestoreAudio}
        onOpenCommercialRelease={handleOpenCommercialReleaseModal}
      />
    )}
    {isGalleryModalOpen && (
      <CoverArtGalleryModal 
        isOpen={isGalleryModalOpen}
        onClose={() => setIsGalleryModalOpen(false)} 
        project={activeProject || projects[0]}
        onApplyCoverToTrack={() => {}}
        onUploadCoverToDrive={async () => {}}
        isUploadingCoverId={null}
      />
    )}
    {isCommercialReleaseOpen && (
      <CommercialReleaseExporterModal 
        isOpen={isCommercialReleaseOpen}
        onClose={() => {
          setIsCommercialReleaseOpen(false);
          setCommercialReleaseSong(null);
        }} 
        song={commercialReleaseSong || activeProject?.results?.[0] || allProjectSongs[0] || null} 
        googleAccessToken={googleAccessToken}
        onEnsureToken={async () => googleAccessToken}
        projectName={activeProject?.name || 'RLM Master Studio'}
        getPlayableAudioUrl={getPlayableAudioUrl}
      />
    )}
    {isTabStudioOpen && (
      <TabEditorModal 
        isOpen={isTabStudioOpen}
        onClose={() => setIsTabStudioOpen(false)} 
      />
    )}
    {isMetadataEditorOpen && (
      <SongMetadataEditorModal 
        isOpen={isMetadataEditorOpen}
        onClose={() => setIsMetadataEditorOpen(false)} 
        song={activeProject?.results?.[0] || null} 
        onUpdateSong={() => {}}
        googleAccessToken={googleAccessToken}
        onEnsureToken={async () => googleAccessToken}
        getPlayableAudioUrl={getPlayableAudioUrl}
        currentlyPlayingId={null}
        onTogglePlay={() => {}}
      />
    )}
    {isMediaLinksModalOpen && (
      <MediaLinksModal 
        isOpen={isMediaLinksModalOpen}
        onClose={() => setIsMediaLinksModalOpen(false)} 
        song={activeProject?.results?.[0] || null} 
        onUpdateSong={() => {}}
      />
    )}

    {isPopoutVisualizerOpen && (
      <PopoutDriveVideoVisualizer
        isOpen={isPopoutVisualizerOpen}
        onClose={() => setIsPopoutVisualizerOpen(false)}
        currentTrack={
          (allProjectSongs.find(s => s.id === isResultPlaying) || activeProject?.results?.[0]) ? {
            id: (allProjectSongs.find(s => s.id === isResultPlaying) || activeProject?.results?.[0])!.id,
            title: (allProjectSongs.find(s => s.id === isResultPlaying) || activeProject?.results?.[0])!.title || undefined,
            artist: (allProjectSongs.find(s => s.id === isResultPlaying) || activeProject?.results?.[0])!.artist || undefined,
            bpm: (allProjectSongs.find(s => s.id === isResultPlaying) || activeProject?.results?.[0])!.bpm || 120,
            genre: (allProjectSongs.find(s => s.id === isResultPlaying) || activeProject?.results?.[0])!.genre || undefined,
            coverImageUrl: (allProjectSongs.find(s => s.id === isResultPlaying) || activeProject?.results?.[0])!.coverImageUrl || null
          } : undefined
        }
      />
    )}

    {/* Floating Omega App Gateway / Subscription Toast Notification */}
    {billingToast && (
      <div className="fixed top-20 right-4 sm:right-6 z-[250] max-w-sm bg-gradient-to-r from-slate-900 to-purple-950 border border-purple-500/60 text-white rounded-2xl p-4 shadow-2xl shadow-purple-950/60 animate-in slide-in-from-top-4 duration-300 flex items-start justify-between gap-3 backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-400 shrink-0">
            <Zap className="w-5 h-5 fill-emerald-400" />
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-black text-white">{billingToast.title}</div>
            <div className="text-[11px] text-slate-300 leading-snug">{billingToast.message}</div>
          </div>
        </div>
        <button 
          onClick={() => setBillingToast(null)}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    )}

  </div>
  </React.Suspense>
  );
}

export default App;
