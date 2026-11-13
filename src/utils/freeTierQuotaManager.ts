/**
 * Free Tier Quota & Renewal Manager
 * 
 * Manages Google AI Studio / Gemini Free Tier usage limits, automatic renewal calculation,
 * and user notifications when the free tier quota is exhausted.
 * 
 * Free Tier Specifications:
 * - Daily Limit: 1,500 requests / day (RPD)
 * - Rate Limit: 15 requests / minute (RPM)
 * - Renewal Cycle: Daily at 00:00:00 UTC (Midnight UTC)
 */

export interface FreeTierRenewalInfo {
  dailyLimit: number;
  perMinuteLimit: number;
  renewalDate: Date;
  localTimeString: string;
  localDateString: string;
  utcTimeString: string;
  timeRemainingString: string;
  hoursRemaining: number;
  minutesRemaining: number;
  secondsRemaining: number;
  isExhausted: boolean;
  exhaustedReason?: string;
  formattedMessage: string;
}

const STORAGE_KEY_EXHAUSTED = 'lyria_free_tier_exhausted_timestamp';
const STORAGE_KEY_REASON = 'lyria_free_tier_exhausted_reason';
export const FREE_TIER_DAILY_LIMIT = 1500;
export const FREE_TIER_PER_MINUTE_LIMIT = 15;

/**
 * Calculates the next 00:00:00 UTC renewal timestamp
 */
export function getNextUtcMidnight(): Date {
  const now = new Date();
  const nextUtc = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0, 0, 0, 0
  ));
  return nextUtc;
}

/**
 * Formats duration between now and target date into human readable string
 */
export function formatTimeRemaining(targetDate: Date): {
  timeRemainingString: string;
  hoursRemaining: number;
  minutesRemaining: number;
  secondsRemaining: number;
} {
  const now = new Date();
  const diffMs = Math.max(0, targetDate.getTime() - now.getTime());
  
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let timeRemainingString = '';
  if (hours > 0) {
    timeRemainingString = `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    timeRemainingString = `${minutes}m ${seconds}s`;
  } else {
    timeRemainingString = `${seconds}s`;
  }

  return {
    timeRemainingString,
    hoursRemaining: hours,
    minutesRemaining: minutes,
    secondsRemaining: seconds
  };
}

/**
 * Retrieves comprehensive information about the Free Tier status, limits, and renewal timing
 */
export function getFreeTierRenewalInfo(): FreeTierRenewalInfo {
  const renewalDate = getNextUtcMidnight();
  const remaining = formatTimeRemaining(renewalDate);

  // Format renewal in user's local timezone
  const localTimeString = renewalDate.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  });

  const localDateString = renewalDate.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  const utcTimeString = '00:00 UTC';

  let isExhausted = false;
  let exhaustedReason = '';

  try {
    const rawTimestamp = localStorage.getItem(STORAGE_KEY_EXHAUSTED);
    if (rawTimestamp) {
      const exhaustedTime = parseInt(rawTimestamp, 10);
      // Check if exhausted timestamp was before the current UTC day cycle
      // If the current time is past the renewal timestamp for when it was set, reset it
      const currentUtcDayStart = new Date(Date.UTC(
        new Date().getUTCFullYear(),
        new Date().getUTCMonth(),
        new Date().getUTCDate(),
        0, 0, 0, 0
      )).getTime();

      if (exhaustedTime >= currentUtcDayStart) {
        isExhausted = true;
        exhaustedReason = localStorage.getItem(STORAGE_KEY_REASON) || 'Daily quota limit reached';
      } else {
        // Quota has renewed!
        clearFreeTierQuotaExhausted();
      }
    }
  } catch {}

  const formattedMessage = `Free tier limit reached (${FREE_TIER_DAILY_LIMIT.toLocaleString()} requests/day limit). Please come back at ${localTimeString} (${utcTimeString} - in ${remaining.timeRemainingString}) when your free quota renews.`;

  return {
    dailyLimit: FREE_TIER_DAILY_LIMIT,
    perMinuteLimit: FREE_TIER_PER_MINUTE_LIMIT,
    renewalDate,
    localTimeString,
    localDateString,
    utcTimeString,
    timeRemainingString: remaining.timeRemainingString,
    hoursRemaining: remaining.hoursRemaining,
    minutesRemaining: remaining.minutesRemaining,
    secondsRemaining: remaining.secondsRemaining,
    isExhausted,
    exhaustedReason,
    formattedMessage
  };
}

/**
 * Records that the free tier quota has been reached
 */
export function recordFreeTierQuotaExhausted(reason?: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_EXHAUSTED, String(Date.now()));
    if (reason) {
      localStorage.setItem(STORAGE_KEY_REASON, reason);
    }
  } catch {}
}

/**
 * Clears the exhausted flag (e.g. after manual retry or daily renewal)
 */
export function clearFreeTierQuotaExhausted(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_EXHAUSTED);
    localStorage.removeItem(STORAGE_KEY_REASON);
  } catch {}
}

/**
 * Inspects any error from Gemini / generation API to determine if it is a 429 quota exhaustion
 */
export function isQuotaExceededError(error: any): boolean {
  if (!error) return false;
  const message = String(error?.message || error || '').toLowerCase();
  const status = error?.status || error?.statusCode || error?.code;

  return (
    status === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    message.includes('429') ||
    message.includes('quota') ||
    message.includes('resource_exhausted') ||
    message.includes('rate limit') ||
    message.includes('too many requests') ||
    message.includes('daily limit') ||
    message.includes('exceeded your current quota')
  );
}

/**
 * Formats track error with precise renewal time and daily limits
 */
export function formatQuotaExceededTrackError(originalError?: any): string {
  const info = getFreeTierRenewalInfo();
  return `⚠️ Free Tier Quota Limit Reached (${FREE_TIER_DAILY_LIMIT.toLocaleString()} requests/day limit). Generations will renew at ${info.localTimeString} (${info.utcTimeString} • in ${info.timeRemainingString}). Please come back at ${info.localTimeString} when free generation resumes.`;
}
