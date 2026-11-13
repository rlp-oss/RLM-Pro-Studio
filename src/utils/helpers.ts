/**
 * General Helpers
 *
 * This module contains general utility functions used across the application.
 *
 * Use Cases:
 * - Selecting random items from arrays for prompt generation.
 */
import { logFunctionCall } from './logger';

/**
 * Returns a random item from the provided array.
 * @param arr The array to select from.
 * @returns A random element from the array.
 */
export const getRandomItem = <T>(arr: T[]): T => {
  logFunctionCall('getRandomItem', { arrayLength: arr.length });
  return arr[Math.floor(Math.random() * arr.length)];
};

/**
 * Executes an async function with exponential backoff and jitter upon encountering
 * retriable errors like 503 (High Demand), 429 (Rate Limit / Quota), or transient network glitches.
 */
export async function retryWithBackoff<T>(
  fn: (attempt: number) => Promise<T>,
  options: {
    maxRetries?: number;
    initialDelayMs?: number;
    maxDelayMs?: number;
    onRetry?: (error: any, attempt: number, nextDelayMs: number) => void;
  } = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  const initialDelay = options.initialDelayMs ?? 1500;
  const maxDelay = options.maxDelayMs ?? 8000;

  let lastErr: any = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err: any) {
      lastErr = err;
      const errStr = String(err?.message || err || '');
      const isRetriable =
        attempt < maxRetries &&
        (errStr.includes('503') ||
         errStr.includes('429') ||
         errStr.includes('UNAVAILABLE') ||
         errStr.includes('RESOURCE_EXHAUSTED') ||
         errStr.toLowerCase().includes('high demand') ||
         errStr.toLowerCase().includes('rate limit') ||
         errStr.toLowerCase().includes('overloaded') ||
         errStr.toLowerCase().includes('temporarily') ||
         errStr.toLowerCase().includes('fetch failed'));

      if (!isRetriable) {
        throw err;
      }

      const exponentialDelay = initialDelay * Math.pow(2, attempt - 1);
      const jitter = Math.random() * 500;
      const delay = Math.min(maxDelay, exponentialDelay + jitter);

      if (options.onRetry) {
        options.onRetry(err, attempt, delay);
      }

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastErr;
}

/**
 * Formats raw error inputs (stringified JSON, nested objects, status codes)
 * into a clean, human-readable user error message.
 */
export const formatUserFriendlyError = (rawError: any): string => {
  if (!rawError) return "Synthesis interrupted or zero audio bits captured from model streams.";

  let str = typeof rawError === 'string' ? rawError : (rawError?.message || JSON.stringify(rawError));

  // Recursively unwrap nested stringified JSON error objects
  for (let i = 0; i < 4; i++) {
    if (typeof str === 'string' && (str.trim().startsWith('{') || str.trim().startsWith('{"error"'))) {
      try {
        const parsed = JSON.parse(str.trim());
        if (parsed.error) {
          if (typeof parsed.error === 'string') {
            str = parsed.error;
          } else if (parsed.error.message) {
            str = parsed.error.message;
          } else {
            str = JSON.stringify(parsed.error);
          }
        } else if (parsed.message) {
          str = parsed.message;
        } else {
          break;
        }
      } catch {
        break;
      }
    }
  }

  if (typeof str !== 'string') {
    str = String(str);
  }

  // Clean up common system error statuses and phrases
  if (str.includes("503") || str.includes("UNAVAILABLE") || str.toLowerCase().includes("high demand") || str.toLowerCase().includes("temporarily unavailable")) {
    return "The AI engine is currently experiencing high server demand. Spikes in demand are temporary — please click 'Retry In Place' in a moment to synthesize your track.";
  }

  if (str.includes("429") || str.includes("RESOURCE_EXHAUSTED") || str.toLowerCase().includes("quota")) {
    return "Rate limit or usage threshold reached for this API key. Please wait a few seconds or check your API key in settings.";
  }

  if (str.includes("404") || str.includes("NOT_FOUND") || str.toLowerCase().includes("no longer available")) {
    return "The selected model endpoint was updated or unavailable. The system has automatically updated to the newest engine.";
  }

  if (str.includes("API_KEY") || str.includes("403") || str.includes("UNAUTHENTICATED")) {
    return "API Key authentication issue. Please check your project API key settings or re-enter a valid key.";
  }

  // Unescape quotes and clean up raw markup/newlines
  let cleaned = str
    .replace(/\\"/g, '"')
    .replace(/\\n/g, ' ')
    .replace(/^["'\s]+|["'\s]+$/g, '')
    .trim();

  return cleaned || "Synthesis interrupted or model stream dropped. Please click 'Retry In Place'.";
};

/**
 * Safely fetches or converts any URL (data:, blob:, http:, https:) into a Blob object.
 * Converts data URLs directly using base64/binary decoding to prevent browser
 * `TypeError: Failed to construct 'Response': Response body object should not be disturbed or locked`
 * caused by invoking fetch on data URLs.
 */
export const fetchUrlAsBlob = async (url: string): Promise<Blob> => {
  if (!url) throw new Error("Empty URL provided to fetchUrlAsBlob");

  if (url.startsWith('data:')) {
    try {
      const commaIndex = url.indexOf(',');
      if (commaIndex === -1) {
        throw new Error("Invalid data URL structure");
      }
      const header = url.substring(0, commaIndex);
      const data = url.substring(commaIndex + 1);

      const mimeMatch = header.match(/data:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/png';
      const isBase64 = header.includes('base64');

      if (isBase64) {
        const cleanData = data.trim().replace(/[\r\n\s]/g, '');
        const bstr = atob(cleanData);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], { type: mime });
      } else {
        const decoded = decodeURIComponent(data);
        return new Blob([decoded], { type: mime });
      }
    } catch (err) {
      console.warn("Failed to parse data URL directly, falling back to XHR/fetch:", err);
    }
  }

  // Handle blob: URLs via XHR directly to avoid "Response body object should not be disturbed or locked" in browser sandboxes
  if (url.startsWith('blob:')) {
    try {
      return await new Promise<Blob>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url);
        xhr.responseType = 'blob';
        xhr.onload = () => {
          if (xhr.response) {
            resolve(xhr.response);
          } else {
            reject(new Error(`XHR returned empty response for ${url}`));
          }
        };
        xhr.onerror = () => reject(new Error(`XHR network error fetching blob URL ${url}`));
        xhr.send();
      });
    } catch (xhrErr) {
      console.warn("XHR fetch of blob URL failed, falling back to fetch:", xhrErr);
    }
  }

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Fetch failed with status ${response.status}`);
    }
    return await response.blob();
  } catch (fetchErr: any) {
    // If fetch throws "Response body object should not be disturbed or locked", fallback to XHR
    console.warn("fetchUrlAsBlob standard fetch failed, attempting XHR fallback:", fetchErr);
    return await new Promise<Blob>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.responseType = 'blob';
      xhr.onload = () => {
        if (xhr.response) {
          resolve(xhr.response);
        } else {
          reject(fetchErr);
        }
      };
      xhr.onerror = () => reject(fetchErr);
      xhr.send();
    });
  }
};

