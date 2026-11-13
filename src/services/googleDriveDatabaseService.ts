/**
 * Google Drive Database Sync Service
 * 
 * Manages storing and retrieving full application state (user profile, audio tracks, stems, settings)
 * directly in the user's isolated Google Drive Application Data folder ('appDataFolder').
 * 
 * Benefits:
 * - Bypasses shared backend database write limits and daily quotas completely.
 * - Stores state securely in the user's personal Google Drive account.
 * - Invisible to normal Drive UI to prevent accidental modification or deletion.
 */

const APP_DATA_FILENAME = 'rlm_studio_appdata.json';

export interface DriveDatabaseStatus {
  fileId?: string;
  lastSyncedAt?: string;
  sizeBytes?: number;
  isSyncing: boolean;
  error?: string | null;
}

/**
 * Find existing application data file in Google Drive appDataFolder
 */
async function findAppDataFileId(accessToken: string): Promise<string | null> {
  try {
    const query = encodeURIComponent(`name='${APP_DATA_FILENAME}' and trashed=false`);
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime,size)`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json'
        }
      }
    );

    if (!res.ok) {
      console.warn('[Google Drive Database] Search request failed:', res.status, res.statusText);
      return null;
    }

    const data = await res.json();
    if (data.files && data.files.length > 0) {
      return data.files[0].id;
    }
    return null;
  } catch (err) {
    console.error('[Google Drive Database] Error searching appDataFolder:', err);
    return null;
  }
}

/**
 * Save / Update full app data to user's Google Drive appDataFolder
 */
export async function saveAppDataToDrive(accessToken: string, appData: any): Promise<{ success: boolean; fileId?: string; error?: string }> {
  try {
    const existingFileId = await findAppDataFileId(accessToken);
    const jsonString = JSON.stringify(appData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });

    if (existingFileId) {
      // Try to update existing file
      try {
        const updateRes = await fetch(
          `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json'
            },
            body: blob
          }
        );

        if (updateRes.ok) {
          const updatedFile = await updateRes.json();
          return { success: true, fileId: updatedFile.id || existingFileId };
        }
        console.warn(`[Google Drive Database] PATCH existing appdata (${existingFileId}) failed with status ${updateRes.status}. Falling back to POST create.`);
      } catch (patchErr) {
        console.warn('[Google Drive Database] PATCH exception, falling back to POST create:', patchErr);
      }
    }

    // Create new file in appDataFolder using multipart upload
      const metadata = {
        name: APP_DATA_FILENAME,
        parents: ['appDataFolder'],
        mimeType: 'application/json'
      };

      const formData = new FormData();
      formData.append(
        'metadata',
        new Blob([JSON.stringify(metadata)], { type: 'application/json' })
      );
      formData.append('file', blob);

      const createRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`
          },
          body: formData
        }
      );

      if (!createRes.ok) {
        const errText = await createRes.text().catch(() => '');
        throw new Error(`Drive file creation failed (${createRes.status}): ${errText || createRes.statusText}`);
      }

      const createdFile = await createRes.json();
      return { success: true, fileId: createdFile.id };
  } catch (err: any) {
    console.error('[Google Drive Database] Save error:', err);
    return { success: false, error: err.message || 'Failed to save to Google Drive' };
  }
}

/**
 * Load app data from user's Google Drive appDataFolder
 */
export async function loadAppDataFromDrive(accessToken: string): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const fileId = await findAppDataFileId(accessToken);
    if (!fileId) {
      return { success: false, error: 'No database backup found in Google Drive appDataFolder.' };
    }

    const downloadRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json'
        }
      }
    );

    if (!downloadRes.ok) {
      const errText = await downloadRes.text().catch(() => '');
      throw new Error(`Failed to read database file (${downloadRes.status}): ${errText}`);
    }

    const parsedData = await downloadRes.json();
    return { success: true, data: parsedData };
  } catch (err: any) {
    console.error('[Google Drive Database] Load error:', err);
    return { success: false, error: err.message || 'Failed to load from Google Drive' };
  }
}
