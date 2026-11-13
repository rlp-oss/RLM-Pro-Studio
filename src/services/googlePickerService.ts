/**
 * Google Picker API Integration Service
 * 
 * Provides official client-side Google Picker dialog for selecting audio, stems,
 * project archives, and media directly from Google Drive.
 * Complies with Google Workspace Integration requirements:
 * - Uses client-side token acquisition
 * - Correct ancestor origin resolution for iframe embedding
 * - Audio-specific and universal DocsView filters
 */

export interface GooglePickerDoc {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  url?: string;
  iconUrl?: string;
  lastEditedUtc?: number;
  description?: string;
}

export interface GooglePickerOptions {
  accessToken: string;
  title?: string;
  multiselect?: boolean;
  viewMode?: 'audio' | 'all' | 'folders';
  onPick: (docs: GooglePickerDoc[]) => void;
  onCancel?: () => void;
  onError?: (error: Error) => void;
}

declare global {
  interface Window {
    gapi?: any;
    google?: any;
  }
}

let isGapiLoadingPromise: Promise<void> | null = null;

/**
 * Loads the Google API client script (gapi) and initializes the 'picker' module.
 */
export const loadGooglePickerApi = (): Promise<void> => {
  if (typeof window === 'undefined') return Promise.resolve();

  // If already loaded and picker is available
  if (window.google?.picker && window.gapi) {
    return Promise.resolve();
  }

  if (isGapiLoadingPromise) {
    return isGapiLoadingPromise;
  }

  isGapiLoadingPromise = new Promise<void>((resolve, reject) => {
    // Check if gapi script tag is already in DOM
    const existingScript = document.getElementById('google-api-script');
    
    const onGapiReady = () => {
      if (!window.gapi) {
        reject(new Error('Google API client failed to initialize'));
        return;
      }
      window.gapi.load('picker', {
        callback: () => {
          if (window.google?.picker) {
            resolve();
          } else {
            reject(new Error('Google Picker API failed to mount'));
          }
        },
        onerror: () => {
          reject(new Error('Failed to load Google Picker component from Google API'));
        }
      });
    };

    if (!existingScript) {
      const script = document.createElement('script');
      script.id = 'google-api-script';
      script.src = 'https://apis.google.com/js/api.js';
      script.async = true;
      script.defer = true;
      script.onload = onGapiReady;
      script.onerror = () => reject(new Error('Network error loading https://apis.google.com/js/api.js'));
      document.head.appendChild(script);
    } else {
      // Script tag exists; wait or load
      if (window.gapi) {
        onGapiReady();
      } else {
        existingScript.addEventListener('load', onGapiReady);
        existingScript.addEventListener('error', () => reject(new Error('Failed to load Google API script')));
      }
    }
  });

  return isGapiLoadingPromise;
};

/**
 * Launch the official Google Picker UI modal.
 */
export const showGooglePicker = async (options: GooglePickerOptions): Promise<void> => {
  const {
    accessToken,
    title = 'Select Audio or Files from Google Drive',
    multiselect = false,
    viewMode = 'audio',
    onPick,
    onCancel,
    onError
  } = options;

  if (!accessToken) {
    const err = new Error('Google OAuth access token is required to open Google Picker');
    onError?.(err);
    throw err;
  }

  try {
    await loadGooglePickerApi();

    if (!window.google?.picker) {
      throw new Error('Google Picker library is not ready');
    }

    const { google } = window;

    // Resolve iframe ancestor origin for sandboxed/preview environments per official guidelines
    const pickerOrigin =
      window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
        ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
        : window.location.origin;

    const builder = new google.picker.PickerBuilder()
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setTitle(title);

    if (multiselect) {
      builder.enableFeature(google.picker.Feature.MULTISELECT_ENABLED);
    }

    // Configure appropriate Google Drive views
    if (viewMode === 'audio') {
      // Primary Audio View
      const audioView = new google.picker.DocsView(google.picker.ViewId.DOCS)
        .setIncludeFolders(true)
        .setMimeTypes('audio/*,audio/wav,audio/mpeg,audio/mp3,audio/flac,audio/aac,audio/ogg,audio/x-m4a,application/octet-stream,application/zip');
      builder.addView(audioView);

      // Also add Universal Docs View tab so user can browse all Drive folders/files if desired
      const allFilesView = new google.picker.DocsView(google.picker.ViewId.DOCS)
        .setIncludeFolders(true);
      builder.addView(allFilesView);
    } else {
      const docsView = new google.picker.DocsView(google.picker.ViewId.DOCS)
        .setIncludeFolders(true);
      builder.addView(docsView);
    }

    // Callback interaction handler
    builder.setCallback((data: any) => {
      if (!data) return;

      if (data.action === google.picker.Action.PICKED) {
        const pickedDocs: GooglePickerDoc[] = (data.docs || []).map((doc: any) => ({
          id: doc.id || doc[google.picker.Document.ID],
          name: doc.name || doc[google.picker.Document.NAME] || 'Untitled File',
          mimeType: doc.mimeType || doc[google.picker.Document.MIME_TYPE] || 'application/octet-stream',
          sizeBytes: doc.sizeBytes || doc[google.picker.Document.SIZE_BYTES],
          url: doc.url || doc[google.picker.Document.URL],
          iconUrl: doc.iconUrl || doc[google.picker.Document.ICON_URL],
          description: doc.description || doc[google.picker.Document.DESCRIPTION]
        }));
        onPick(pickedDocs);
      } else if (data.action === google.picker.Action.CANCEL) {
        onCancel?.();
      }
    });

    const picker = builder.build();
    picker.setVisible(true);
  } catch (err: any) {
    console.error('[GooglePicker] Failed to launch picker:', err);
    onError?.(err);
    throw err;
  }
};

/**
 * Downloads a picked Google Drive file content as base64 data URL.
 */
export const fetchDriveFileContentAsBase64 = async (
  fileId: string,
  accessToken: string
): Promise<{ base64: string; mimeType: string; arrayBuffer: ArrayBuffer }> => {
  const metadataRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,mimeType,size`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  let mimeType = 'audio/wav';
  if (metadataRes.ok) {
    const meta = await metadataRes.json();
    if (meta.mimeType) mimeType = meta.mimeType;
  }

  const mediaRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!mediaRes.ok) {
    throw new Error(`Failed to download file from Google Drive (${mediaRes.status}: ${mediaRes.statusText})`);
  }

  const arrayBuffer = await mediaRes.arrayBuffer();

  // Convert ArrayBuffer to base64
  let binary = '';
  const bytes = new Uint8Array(arrayBuffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);

  return {
    base64,
    mimeType,
    arrayBuffer
  };
};
