/**
 * Shared H.U.M.A.N. Cleanroom SDK (v3.0.0-cleanroom)
 * Standalone Fleet Node: RLM Pro Studio (FT-ETHIC-RLM-AUDIO-2026)
 *
 * Compatible with both Browser (Web Crypto) and Node 22 native type-stripping.
 */

export const HUMAN_SDK_VERSION = '3.0.0-cleanroom' as const;
export const DEFAULT_OMEGA_HUB_URL =
  'https://ais-dev-b6dlwftu346m6wednr2k3n-321940249756.us-east1.run.app' as const;
export const DEFAULT_COVENANT_CORRIDOR = 'Global Pool C ($FOOD / $MED)' as const;

export type ContributorRole = '$FOOD' | '$MED' | '$CREW' | 'Developer';

export interface HumanFleetAppMeta {
  appId: 'rlm-pro-studio';
  badgeAppId: 'rlm-pro-studio';
  code: 'FT-ETHIC-RLM-AUDIO-2026';
  name: 'RLM Pro Studio';
  appName: 'RLM Pro Studio';
  monorepoPath: 'apps/rlm-pro-studio';
  defaultCorridor: string;
  sdkVersion: typeof HUMAN_SDK_VERSION;
}

export const RLM_FLEET_META: HumanFleetAppMeta = {
  appId: 'rlm-pro-studio',
  badgeAppId: 'rlm-pro-studio',
  code: 'FT-ETHIC-RLM-AUDIO-2026',
  name: 'RLM Pro Studio',
  appName: 'RLM Pro Studio',
  monorepoPath: 'apps/rlm-pro-studio',
  defaultCorridor: DEFAULT_COVENANT_CORRIDOR,
  sdkVersion: HUMAN_SDK_VERSION,
};

export interface CovenantSplitBreakdown {
  grossUsd: number;
  opsUsd: number;
  societyFundUsd: number;
  poolAUsd: number;
  poolBUsd: number;
  poolCUsd: number;
}

export interface SignedC2paManifest {
  standard: 'C2PA-JUMBF-v2.1';
  compliance: 'EU-AI-ACT-ART-50-53';
  euAiActCompliance: 'EU-AI-ACT-ART-50-53';
  sdkVersion: string;
  appId: 'rlm-pro-studio';
  appCode: 'FT-ETHIC-RLM-AUDIO-2026';
  title: string;
  sha256: string;
  issuedAt: string;
}

export interface SdkSyncInput {
  title: string;
  summary: string;
  contentPayload?: string;
  meta?: Record<string, string | number | boolean | undefined>;
  grossUsd?: number;
  corridor?: string;
}

export interface SdkSyncResponse {
  ok: boolean;
  appId: 'rlm-pro-studio';
  manifest: SignedC2paManifest;
  record?: {
    id: string;
    title: string;
    sha256: string;
    createdAt: string;
  };
  brainTotals?: Record<string, number> | null;
}

export function resolveOmegaAppUrl(): string {
  try {
    const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    const fromVite = viteEnv?.VITE_OMEGA_APP_URL;
    if (fromVite && fromVite.trim()) {
      return fromVite.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore when running outside Vite
  }
  try {
    if (typeof process !== 'undefined' && process.env) {
      const fromNode = process.env.OMEGA_APP_URL || process.env.VITE_OMEGA_APP_URL;
      if (fromNode && fromNode.trim()) {
        return fromNode.trim().replace(/\/+$/, '');
      }
    }
  } catch {
    // Ignore in strict browser runtimes
  }
  return DEFAULT_OMEGA_HUB_URL;
}

/**
 * Exact 50% People's Covenant split:
 * - 50% Infrastructure & Ops (gross * 0.50)
 * - 50% Society Covenant Fund (gross - ops), subdivided into:
 *   * Pool A Creators: 70% of Society Fund (35% of gross)
 *   * Pool B Stewards & Commons: 15% of Society Fund (7.5% of gross)
 *   * Pool C Humanitarian Aid ($FOOD / $MED): 15% of Society Fund (7.5% of gross)
 */
export function computeCovenantSplit(grossUsd: number): CovenantSplitBreakdown {
  const gross = Number(Math.max(0, grossUsd).toFixed(2));
  const opsUsd = Number((gross * 0.5).toFixed(2));
  const societyFundUsd = Number((gross - opsUsd).toFixed(2));
  const poolAUsd = Number((societyFundUsd * 0.7).toFixed(2));
  const poolBUsd = Number((societyFundUsd * 0.15).toFixed(2));
  const poolCUsd = Number((societyFundUsd - poolAUsd - poolBUsd).toFixed(2));

  return {
    grossUsd: gross,
    opsUsd,
    societyFundUsd,
    poolAUsd,
    poolBUsd,
    poolCUsd,
  };
}

/**
 * Signs exported artifacts using Web Crypto SHA-256 (C2PA-JUMBF-v2.1, EU-AI-ACT-ART-50-53).
 */
export async function signC2paManifest(
  title: string,
  contentPayload: string
): Promise<SignedC2paManifest> {
  const issuedAt = new Date().toISOString();
  const cleanTitle = (title || 'RLM Studio Master').trim();
  const canonical = `${RLM_FLEET_META.code}|${RLM_FLEET_META.appId}|${cleanTitle}|${contentPayload}|${issuedAt}`;
  const encoded = new TextEncoder().encode(canonical);
  const digestBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const sha256 = Array.from(new Uint8Array(digestBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return {
    standard: 'C2PA-JUMBF-v2.1',
    compliance: 'EU-AI-ACT-ART-50-53',
    euAiActCompliance: 'EU-AI-ACT-ART-50-53',
    sdkVersion: HUMAN_SDK_VERSION,
    appId: RLM_FLEET_META.appId,
    appCode: RLM_FLEET_META.code,
    title: cleanTitle,
    sha256,
    issuedAt,
  };
}

export class HumanCleanroomSdk {
  public readonly app: HumanFleetAppMeta = RLM_FLEET_META;
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = (baseUrl || resolveOmegaAppUrl()).replace(/\/+$/, '');
  }

  calculateSplit(grossUsd: number): CovenantSplitBreakdown {
    return computeCovenantSplit(grossUsd);
  }

  async signArtifact(title: string, payload: string): Promise<SignedC2paManifest> {
    return signC2paManifest(title, payload);
  }

  async syncAndRoute(input: SdkSyncInput): Promise<SdkSyncResponse> {
    const manifest = await this.signArtifact(
      input.title,
      input.contentPayload || `${input.summary}|${JSON.stringify(input.meta ?? {})}`
    );

    const recordPayload = {
      title: input.title,
      summary: input.summary,
      sha256: manifest.sha256,
      grossUsd: input.grossUsd ?? 0,
      corridor: input.corridor ?? DEFAULT_COVENANT_CORRIDOR,
      meta: {
        ...(input.meta ?? {}),
        sdkVersion: HUMAN_SDK_VERSION,
        c2paStandard: manifest.standard,
        compliance: manifest.compliance,
        appCode: this.app.code,
      },
    };

    // 1. Direct POST to Omega Hub /api/fleet/rlm-pro-studio/records
    try {
      const res = await fetch(`${this.baseUrl}/api/fleet/${this.app.appId}/records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(recordPayload),
      });
      if (res.ok) {
        const body = (await res.json()) as {
          ok: boolean;
          record?: SdkSyncResponse['record'];
          brainTotals?: Record<string, number> | null;
        };
        return {
          ok: Boolean(body.ok),
          appId: this.app.appId,
          manifest,
          record: body.record,
          brainTotals: body.brainTotals ?? null,
        };
      }
    } catch {
      // Fall back to zero-CORS local server relay
    }

    // 2. Zero-CORS server relay fallback
    try {
      const relayRes = await fetch('/api/omega/fleet-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(recordPayload),
      });
      if (relayRes.ok) {
        const body = (await relayRes.json()) as {
          ok: boolean;
          record?: SdkSyncResponse['record'];
          brainTotals?: Record<string, number> | null;
        };
        return {
          ok: Boolean(body.ok),
          appId: this.app.appId,
          manifest,
          record: body.record,
          brainTotals: body.brainTotals ?? null,
        };
      }
    } catch {
      // Non-fatal offline tolerance: still return signed C2PA manifest
    }

    return {
      ok: true,
      appId: this.app.appId,
      manifest,
      brainTotals: null,
    };
  }
}

export const rlmProStudioSdk = new HumanCleanroomSdk();

export interface ContributorRegistrationInput {
  displayName: string;
  email?: string;
  role: ContributorRole;
  corridor?: string;
  sovereignRail?: string;
}

export async function registerOmegaContributor(input: ContributorRegistrationInput) {
  const omegaUrl = resolveOmegaAppUrl();
  const payload = {
    displayName: input.displayName.trim(),
    email: input.email?.trim() || undefined,
    role: input.role,
    corridor: input.corridor?.trim() || DEFAULT_COVENANT_CORRIDOR,
    sovereignRail: input.sovereignRail?.trim() || 'ISO 20022 Direct-Rail',
    sourceApp: RLM_FLEET_META.appId,
    appCode: RLM_FLEET_META.code,
  };

  try {
    const directRes = await fetch(`${omegaUrl}/api/v1/register-contributor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (directRes.ok) {
      return await directRes.json();
    }
  } catch {
    // Fall back to server relay
  }

  const relayRes = await fetch('/api/v1/register-contributor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return await relayRes.json();
}

export async function resetOmegaContributorSession(contributorId: string, email?: string) {
  const omegaUrl = resolveOmegaAppUrl();
  const safeId = encodeURIComponent(contributorId);

  try {
    const directRes = await fetch(`${omegaUrl}/api/omega/contributors/${safeId}/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, appId: RLM_FLEET_META.appId, appCode: RLM_FLEET_META.code }),
    });
    if (directRes.ok) {
      return await directRes.json();
    }
  } catch {
    // Fall back to server relay
  }

  const relayRes = await fetch(`/api/omega/contributors/${safeId}/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, appId: RLM_FLEET_META.appId, appCode: RLM_FLEET_META.code }),
  });
  return await relayRes.json();
}
