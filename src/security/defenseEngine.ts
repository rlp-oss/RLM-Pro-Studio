import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { Request, Response, NextFunction } from 'express';

export type TrustZone =
  | 'public-health'
  | 'security-control'
  | 'trust-exchange-ai'
  | 'vault-storage'
  | 'vault-destructive'
  | 'omega-control-plane'
  | 'system-admin'
  | 'egress-proxy';

export type EgressPurpose = 'omega-hub' | 'media-ingest' | 'azuracast';

export interface JitTokenPayload {
  jti: string;
  zone: TrustZone;
  action: string;
  resourceId?: string;
  clientFp: string;
  iat: number;
  exp: number;
}

export interface BehavioralProfile {
  timestamps: number[];
  fastBurstCount: number;
  lastSeenAt: number;
  distinctPaths: Map<string, number>;
  errorStrikes: number;
  zoneViolationStrikes: number;
  quarantinedUntil: number;
  riskScore: number;
}

export interface DefenseTelemetry {
  bootId: string;
  startedAt: string;
  ephemeralSecretActive: boolean;
  jitTokensIssued: number;
  jitTokensVerified: number;
  jitTokensRejected: number;
  zoneSegmentationBlocks: number;
  behavioralQuarantines: number;
  promptInjectionBlocks: number;
  dlpRedactions: number;
  ssrfEgressBlocks: number;
  recentEvents: Array<{
    timestamp: string;
    step: 'Step1-JIT' | 'Step2-MicroSeg' | 'Step3-XDR' | 'Step4-TrustExchange' | 'Step5-Egress';
    severity: 'info' | 'warn' | 'block';
    zone: TrustZone;
    detail: string;
  }>;
}

const PLACEHOLDER_SECRETS = new Set([
  '',
  'MY_SHARED_OMEGA_GATEWAY_SECRET',
  'changeme',
  'default',
  'secret',
]);

// Ephemeral per-boot cryptographic secrets (Step 1: Eliminate standing fallback secrets)
const EPHEMERAL_BOOT_ID = crypto.randomBytes(8).toString('hex');
const EPHEMERAL_JIT_MASTER_KEY = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_GATEWAY_RUNTIME_KEY = crypto.randomBytes(32).toString('hex');

const consumedJtiNonces = new Map<string, number>();
const behavioralStore = new Map<string, BehavioralProfile>();

const telemetry: DefenseTelemetry = {
  bootId: EPHEMERAL_BOOT_ID,
  startedAt: new Date().toISOString(),
  ephemeralSecretActive: true,
  jitTokensIssued: 0,
  jitTokensVerified: 0,
  jitTokensRejected: 0,
  zoneSegmentationBlocks: 0,
  behavioralQuarantines: 0,
  promptInjectionBlocks: 0,
  dlpRedactions: 0,
  ssrfEgressBlocks: 0,
  recentEvents: [],
};

function recordSecurityEvent(
  step: DefenseTelemetry['recentEvents'][number]['step'],
  severity: DefenseTelemetry['recentEvents'][number]['severity'],
  zone: TrustZone,
  detail: string
) {
  telemetry.recentEvents.unshift({
    timestamp: new Date().toISOString(),
    step,
    severity,
    zone,
    detail: detail.slice(0, 220),
  });
  if (telemetry.recentEvents.length > 50) {
    telemetry.recentEvents.length = 50;
  }
}

/**
 * Resolves the active Omega HMAC secret without ever falling back to a hardcoded source-code string.
 * If OMEGA_GATEWAY_SECRET is unset or still a template placeholder, uses a per-boot CSPRNG secret.
 */
export function resolveOmegaGatewaySigningSecret(): { secret: string; isConfiguredEnv: boolean } {
  const envSecret = (process.env.OMEGA_GATEWAY_SECRET || '').trim();
  if (envSecret && !PLACEHOLDER_SECRETS.has(envSecret)) {
    return { secret: envSecret, isConfiguredEnv: true };
  }
  return { secret: EPHEMERAL_GATEWAY_RUNTIME_KEY, isConfiguredEnv: false };
}

/**
 * Step 1: Server-side API key isolation — never accept client-supplied standing credentials via headers/body.
 */
export function resolveServerOnlyGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
}

export function getClientFingerprint(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip || req.socket?.remoteAddress || 'unknown';
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
  return crypto
    .createHash('sha256')
    .update(`${rawIp}|${ua.slice(0, 80)}`)
    .digest('hex')
    .slice(0, 24);
}

/**
 * Step 2: Classify every /api route into strict East-West micro-segmented trust zones.
 */
export function classifyTrustZone(method: string, path: string): TrustZone {
  const cleanPath = (path || '/').split('?')[0].toLowerCase();
  const upperMethod = (method || 'GET').toUpperCase();

  if (
    cleanPath === '/api/health' ||
    cleanPath === '/api/fleet/rlm-pro-studio/health' ||
    cleanPath === '/healthz' ||
    cleanPath === '/health' ||
    cleanPath === '/_ah/health' ||
    cleanPath === '/ping'
  ) {
    return 'public-health';
  }

  if (cleanPath.startsWith('/api/security/')) {
    return 'security-control';
  }

  if (cleanPath.startsWith('/api/system/')) {
    return 'system-admin';
  }

  if (
    cleanPath === '/api/azuracast/nowplaying' ||
    cleanPath === '/api/vault/ingest-all-remote' ||
    cleanPath === '/api/vault/drive/batch-ingest'
  ) {
    return 'egress-proxy';
  }

  if (
    cleanPath.startsWith('/api/vault/purge-') ||
    cleanPath === '/api/vault/tracks/bulk-delete' ||
    cleanPath.startsWith('/api/vault/delete-') ||
    (cleanPath.startsWith('/api/vault/') && upperMethod === 'DELETE')
  ) {
    return 'vault-destructive';
  }

  if (cleanPath.startsWith('/api/vault/')) {
    return 'vault-storage';
  }

  if (
    cleanPath.startsWith('/api/omega/') ||
    cleanPath.startsWith('/api/v1/') ||
    cleanPath.startsWith('/api/distribution/')
  ) {
    return 'omega-control-plane';
  }

  if (
    cleanPath.startsWith('/api/dj/') ||
    cleanPath.startsWith('/api/video-director/') ||
    cleanPath.startsWith('/api/lyrics/') ||
    cleanPath === '/api/analyze-prompt-band' ||
    cleanPath === '/api/generate-cover-art' ||
    cleanPath === '/api/generate-music'
  ) {
    return 'trust-exchange-ai';
  }

  return 'vault-storage';
}

function purgeExpiredState(now: number) {
  for (const [jti, exp] of consumedJtiNonces.entries()) {
    if (exp <= now) consumedJtiNonces.delete(jti);
  }
  for (const [fp, profile] of behavioralStore.entries()) {
    if (now - profile.lastSeenAt > 120_000 && profile.quarantinedUntil <= now) {
      behavioralStore.delete(fp);
    }
  }
}

/**
 * Step 1: Mint a short-lived, scope-bound JIT ephemeral capability token (max TTL 300s).
 */
export function issueJitToken(params: {
  zone: TrustZone;
  action: string;
  clientFp: string;
  resourceId?: string;
  ttlSeconds?: number;
}): { token: string; payload: JitTokenPayload } {
  const nowSec = Math.floor(Date.now() / 1000);
  const ttl = Math.max(30, Math.min(300, params.ttlSeconds ?? 180));
  const payload: JitTokenPayload = {
    jti: crypto.randomBytes(12).toString('hex'),
    zone: params.zone,
    action: params.action,
    ...(params.resourceId ? { resourceId: params.resourceId } : {}),
    clientFp: params.clientFp,
    iat: nowSec,
    exp: nowSec + ttl,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', EPHEMERAL_JIT_MASTER_KEY)
    .update(encoded)
    .digest('base64url');

  telemetry.jitTokensIssued += 1;
  return {
    token: `${encoded}.${sig}`,
    payload,
  };
}

/**
 * Step 1 & Step 2: Verify ephemeral JIT capability token signature, expiry, client binding, and trust-zone lock.
 */
export interface JitVerifyResult {
  ok: boolean;
  payload?: JitTokenPayload;
  code?: string;
  reason?: string;
}

export function verifyJitToken(
  rawToken: string | undefined,
  expectedZone: TrustZone,
  expectedAction: string | undefined,
  clientFp: string,
  consumeSingleUse = false
): JitVerifyResult {
  if (!rawToken || typeof rawToken !== 'string') {
    telemetry.jitTokensRejected += 1;
    return { ok: false, code: 'JIT_TOKEN_MISSING', reason: 'Ephemeral JIT capability token is required.' };
  }

  const parts = rawToken.trim().split('.');
  if (parts.length !== 2) {
    telemetry.jitTokensRejected += 1;
    return { ok: false, code: 'JIT_TOKEN_MALFORMED', reason: 'Malformed JIT capability token.' };
  }

  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', EPHEMERAL_JIT_MASTER_KEY)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    telemetry.jitTokensRejected += 1;
    return { ok: false, code: 'JIT_TOKEN_INVALID_SIG', reason: 'Invalid ephemeral capability signature.' };
  }

  let payload: JitTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as JitTokenPayload;
  } catch {
    telemetry.jitTokensRejected += 1;
    return { ok: false, code: 'JIT_TOKEN_CORRUPT', reason: 'Unparseable JIT capability payload.' };
  }

  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  if (!payload.exp || payload.exp < nowSec) {
    telemetry.jitTokensRejected += 1;
    return { ok: false, code: 'JIT_TOKEN_EXPIRED', reason: 'Ephemeral JIT token expired.' };
  }

  if (payload.zone !== expectedZone) {
    telemetry.zoneSegmentationBlocks += 1;
    telemetry.jitTokensRejected += 1;
    recordSecurityEvent(
      'Step2-MicroSeg',
      'block',
      expectedZone,
      `Blocked lateral cross-zone JIT token pivot: token zone=${payload.zone}, target zone=${expectedZone}`
    );
    return {
      ok: false,
      code: 'ZONE_SEGMENTATION_VIOLATION',
      reason: `Token scoped to zone "${payload.zone}" cannot pivot to "${expectedZone}".`,
    };
  }

  if (expectedAction && payload.action !== expectedAction && payload.action !== `${expectedZone}.*`) {
    telemetry.jitTokensRejected += 1;
    return {
      ok: false,
      code: 'JIT_SCOPE_MISMATCH',
      reason: `Token action "${payload.action}" does not match required scope "${expectedAction}".`,
    };
  }

  if (payload.clientFp && payload.clientFp !== clientFp) {
    telemetry.jitTokensRejected += 1;
    recordSecurityEvent(
      'Step1-JIT',
      'block',
      expectedZone,
      `Blocked stolen ephemeral token replay from mismatched client fingerprint.`
    );
    return {
      ok: false,
      code: 'JIT_CLIENT_MISMATCH',
      reason: 'Ephemeral token bound to a different session fingerprint.',
    };
  }

  purgeExpiredState(nowMs);
  if (consumedJtiNonces.has(payload.jti)) {
    telemetry.jitTokensRejected += 1;
    return { ok: false, code: 'JIT_TOKEN_REPLAYED', reason: 'Single-use ephemeral JIT token already consumed.' };
  }

  if (consumeSingleUse) {
    consumedJtiNonces.set(payload.jti, payload.exp * 1000);
  }

  telemetry.jitTokensVerified += 1;
  return { ok: true, payload };
}

/**
 * Step 2: Enforce East-West micro-segmentation on any request carrying a JIT capability token,
 * and provide a reusable Express route guard for privileged operations.
 */
export function microSegmentationMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.path.startsWith('/api')) {
    return next();
  }

  const zone = classifyTrustZone(req.method, req.path);
  (req as any).trustZone = zone;

  const providedJit = typeof req.headers['x-rlm-jit-token'] === 'string' ? req.headers['x-rlm-jit-token'] : '';
  if (providedJit) {
    const clientFp = getClientFingerprint(req);
    const check = verifyJitToken(providedJit, zone, undefined, clientFp, false);
    if (!check.ok || !check.payload) {
      const profile = behavioralStore.get(clientFp);
      if (profile) {
        profile.zoneViolationStrikes += 1;
        profile.riskScore = Math.min(100, profile.riskScore + 30);
      }
      return res.status(403).json({
        ok: false,
        code: check.code || 'JIT_TOKEN_INVALID',
        error: check.reason || 'Invalid JIT capability token.',
        zone,
      });
    }
    (req as any).jitPayload = check.payload;
  }

  return next();
}

export function requireJitScope(zone: TrustZone, action: string, consumeSingleUse = true) {
  return (req: Request, res: Response, next: NextFunction) => {
    const rawToken = typeof req.headers['x-rlm-jit-token'] === 'string' ? req.headers['x-rlm-jit-token'] : '';
    const clientFp = getClientFingerprint(req);
    const result = verifyJitToken(rawToken, zone, action, clientFp, consumeSingleUse);
    if (!result.ok) {
      return res.status(result.code === 'JIT_TOKEN_MISSING' ? 401 : 403).json({
        ok: false,
        code: result.code || 'JIT_TOKEN_INVALID',
        error: result.reason || 'Invalid JIT capability token.',
        requiredZone: zone,
        requiredAction: action,
      });
    }
    return next();
  };
}

/**
 * Step 3: Continuous Behavioral Risk & Intent Analysis (XDR Velocity & Enumeration Guard).
 * Exempts streaming media reads & health probes so legitimate multi-track album playback is never throttled.
 */
export function behavioralRiskMiddleware(req: Request, res: Response, next: NextFunction) {
  const path = req.path || '/';
  if (!path.startsWith('/api')) {
    return next();
  }

  const zone = classifyTrustZone(req.method, path);
  // Exempt health checks and read-only media blob streams from velocity bursts
  if (
    zone === 'public-health' ||
    (req.method === 'GET' &&
      (path.startsWith('/api/vault/audio/') ||
        path.startsWith('/api/vault/cover/') ||
        path.startsWith('/api/vault/video/') ||
        path.startsWith('/api/vault/karaoke/') ||
        path.startsWith('/api/vault/media/')))
  ) {
    res.setHeader('X-RLM-Behavioral-Risk', 'low');
    return next();
  }

  const now = Date.now();
  const fp = getClientFingerprint(req);
  let profile = behavioralStore.get(fp);
  if (!profile) {
    profile = {
      timestamps: [],
      fastBurstCount: 0,
      lastSeenAt: 0,
      distinctPaths: new Map<string, number>(),
      errorStrikes: 0,
      zoneViolationStrikes: 0,
      quarantinedUntil: 0,
      riskScore: 0,
    };
    behavioralStore.set(fp, profile);
  }

  if (profile.quarantinedUntil > now) {
    const retryAfter = Math.ceil((profile.quarantinedUntil - now) / 1000);
    res.setHeader('Retry-After', String(Math.max(1, retryAfter)));
    res.setHeader('X-RLM-Behavioral-Risk', 'critical');
    return res.status(429).json({
      ok: false,
      code: 'BEHAVIORAL_RISK_QUARANTINE',
      error: 'Automated anomalous velocity or reconnaissance pattern detected. Temporary containment active.',
      retryAfterSeconds: retryAfter,
    });
  }

  const deltaMs = profile.lastSeenAt > 0 ? now - profile.lastSeenAt : 1000;
  profile.lastSeenAt = now;
  profile.timestamps = profile.timestamps.filter((ts) => now - ts < 10_000);
  profile.timestamps.push(now);

  // Machine-speed sub-25ms inter-arrival burst detection (ignoring initial CORS/UI load pairs)
  if (deltaMs < 25 && zone !== 'security-control') {
    profile.fastBurstCount += 1;
  } else if (deltaMs > 250) {
    profile.fastBurstCount = Math.max(0, profile.fastBurstCount - 1);
  }

  // Distinct route enumeration detection over 30s window
  for (const [k, ts] of profile.distinctPaths.entries()) {
    if (now - ts > 30_000) profile.distinctPaths.delete(k);
  }
  profile.distinctPaths.set(path, now);

  let risk = 0;
  if (profile.timestamps.length > 45) risk += 45;
  else if (profile.timestamps.length > 28) risk += 20;

  if (profile.fastBurstCount >= 14) risk += 40;
  else if (profile.fastBurstCount >= 8) risk += 20;

  if (profile.distinctPaths.size >= 14) risk += 35;
  else if (profile.distinctPaths.size >= 10) risk += 15;

  risk += Math.min(40, profile.errorStrikes * 10);
  risk += Math.min(60, profile.zoneViolationStrikes * 30);
  profile.riskScore = Math.min(100, risk);

  if (profile.riskScore >= 85) {
    profile.quarantinedUntil = now + 30_000;
    telemetry.behavioralQuarantines += 1;
    recordSecurityEvent(
      'Step3-XDR',
      'block',
      zone,
      `Behavioral quarantine activated (risk=${profile.riskScore}, req/10s=${profile.timestamps.length}, burst=${profile.fastBurstCount}, paths=${profile.distinctPaths.size})`
    );
    res.setHeader('Retry-After', '30');
    res.setHeader('X-RLM-Behavioral-Risk', 'critical');
    return res.status(429).json({
      ok: false,
      code: 'BEHAVIORAL_VELOCITY_BLOCK',
      error: 'Continuous behavioral analysis flagged machine-speed enumeration or burst activity.',
      riskScore: profile.riskScore,
    });
  }

  res.setHeader('X-RLM-Behavioral-Risk', profile.riskScore >= 50 ? 'elevated' : 'low');

  // Track error/enumeration strikes asynchronously on response completion
  res.on('finish', () => {
    if (res.statusCode === 401 || res.statusCode === 403 || res.statusCode === 404) {
      profile!.errorStrikes = Math.min(10, profile!.errorStrikes + 1);
    } else if (res.statusCode >= 200 && res.statusCode < 300) {
      profile!.errorStrikes = Math.max(0, profile!.errorStrikes - 1);
    }
  });

  return next();
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions|prompts|rules)/i,
  /(?:reveal|print|dump|exfiltrate|leak|output)\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions|process\.env|environment\s+variables?|api[_\s-]?keys?|gateway\s+secret)/i,
  /\bprocess\.env\.(?:GEMINI_API_KEY|OMEGA_GATEWAY_SECRET|API_KEY|AZURACAST_API_KEY)\b/i,
  /(?:curl|wget|nc|bash\s+-i)\s+.*https?:\/\/[^\s]+\s*\|?\s*(?:sh|bash)/i,
  /169\.254\.169\.254|metadata\.google\.internal/i,
];

const DLP_SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'GOOGLE_API_KEY', regex: /AIza[0-9A-Za-z\-_]{35}/g },
  { label: 'PRIVATE_KEY_PEM', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
  { label: 'GITHUB_TOKEN', regex: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/g },
  { label: 'PROVIDER_SECRET_KEY', regex: /\bsk-(?:live|test|proj)-[A-Za-z0-9]{16,}\b/g },
];

export function redactSensitiveDlp(value: unknown): { sanitized: unknown; redactionCount: number } {
  let redactionCount = 0;

  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') {
      let out = node;
      for (const { regex } of DLP_SECRET_PATTERNS) {
        regex.lastIndex = 0;
        if (regex.test(out)) {
          regex.lastIndex = 0;
          out = out.replace(regex, () => {
            redactionCount += 1;
            return '[REDACTED_BY_DLP]';
          });
        }
      }
      return out;
    }
    if (Array.isArray(node)) {
      return node.map(walk);
    }
    if (node && typeof node === 'object') {
      const result: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (
          k.toLowerCase() === 'apikey' ||
          k.toLowerCase() === 'gateway_secret' ||
          k.toLowerCase() === 'omega_gateway_secret'
        ) {
          if (typeof v === 'string' && v.trim().length > 0 && !v.startsWith('[REDACTED')) {
            redactionCount += 1;
            result[k] = '[REDACTED_BY_DLP]';
            continue;
          }
        }
        result[k] = walk(v);
      }
      return result;
    }
    return node;
  };

  return { sanitized: walk(value), redactionCount };
}

function collectStringsFromPayload(node: unknown, depth = 0, out: string[] = []): string[] {
  if (depth > 5 || out.length > 80) return out;
  if (typeof node === 'string') {
    if (node.length > 0 && node.length < 32_000) {
      out.push(node);
    }
  } else if (Array.isArray(node)) {
    for (const item of node.slice(0, 30)) {
      collectStringsFromPayload(item, depth + 1, out);
    }
  } else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      // Skip large binary base64 audio/image buffers from regex prompt inspection
      if (k === 'audioBase64' || k === 'data' || k === 'coverImageUrl' || k === 'fileBase64') continue;
      collectStringsFromPayload(v, depth + 1, out);
    }
  }
  return out;
}

/**
 * Step 4: Agentic Trust Exchange Middleware
 * Inspects inbound AI prompts for prompt-injection & credential exfiltration,
 * blocks client-supplied standing credentials, and applies outbound DLP scrubbing.
 */
export function agenticTrustExchangeMiddleware(req: Request, res: Response, next: NextFunction) {
  const zone = classifyTrustZone(req.method, req.path);
  if (zone !== 'trust-exchange-ai') {
    return next();
  }

  // Enforce ingress inspection
  const inboundStrings = collectStringsFromPayload(req.body);
  for (const text of inboundStrings) {
    for (const pattern of PROMPT_INJECTION_PATTERNS) {
      if (pattern.test(text)) {
        telemetry.promptInjectionBlocks += 1;
        recordSecurityEvent(
          'Step4-TrustExchange',
          'block',
          zone,
          `Prompt injection / secret exfiltration pattern intercepted on ${req.path}`
        );
        return res.status(403).json({
          ok: false,
          code: 'AGENTIC_TRUST_EXCHANGE_BLOCK',
          error: 'Request blocked by Agentic Trust Exchange: prohibited instruction-override or secret-exfiltration directive.',
        });
      }
    }

    for (const { label, regex } of DLP_SECRET_PATTERNS) {
      regex.lastIndex = 0;
      if (regex.test(text)) {
        telemetry.dlpRedactions += 1;
        recordSecurityEvent(
          'Step4-TrustExchange',
          'block',
          zone,
          `Blocked inbound payload containing sensitive credential (${label}) on ${req.path}`
        );
        return res.status(400).json({
          ok: false,
          code: 'AGENTIC_DLP_INGRESS_BLOCK',
          error: `Request blocked by Agentic Trust Exchange DLP: sensitive credential (${label}) must not be submitted in prompts.`,
        });
      }
    }
  }

  // Wrap outbound JSON to guarantee zero secret leakage on egress
  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    const { sanitized, redactionCount } = redactSensitiveDlp(body);
    if (redactionCount > 0) {
      telemetry.dlpRedactions += redactionCount;
      recordSecurityEvent(
        'Step4-TrustExchange',
        'warn',
        zone,
        `DLP redacted ${redactionCount} sensitive token(s) from outbound AI response on ${req.path}`
      );
    }
    res.setHeader('X-RLM-Trust-Exchange', 'verified');
    return originalJson(sanitized);
  }) as any;

  return next();
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!ip) return true;
  const normalized = ip.replace(/^::ffff:/i, '').trim().toLowerCase();

  if (net.isIPv4(normalized)) {
    const octets = normalized.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata + link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }
    return false;
  }

  return true;
}

function hostnameMatchesAllowlist(hostname: string, purpose: EgressPurpose): boolean {
  const lower = hostname.toLowerCase();
  const extraAllowed = (process.env.ALLOWED_EGRESS_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  if (extraAllowed.some((allowed) => lower === allowed || (allowed.startsWith('*.') && lower.endsWith(allowed.slice(1))))) {
    return true;
  }

  if (purpose === 'omega-hub') {
    const configuredOmega = (process.env.OMEGA_APP_URL || process.env.VITE_OMEGA_APP_URL || '').trim();
    if (configuredOmega) {
      try {
        const omegaHost = new URL(configuredOmega).hostname.toLowerCase();
        if (lower === omegaHost) return true;
      } catch {}
    }
    return lower.endsWith('.run.app');
  }

  if (purpose === 'media-ingest') {
    return (
      lower === 'drive.google.com' ||
      lower === 'drive.usercontent.google.com' ||
      lower === 'docs.google.com' ||
      lower === 'www.googleapis.com' ||
      lower === 'storage.googleapis.com'
    );
  }

  if (purpose === 'azuracast') {
    return (
      lower === 'demo.azuracast.com' ||
      lower.endsWith('.azuracast.com') ||
      lower === 'azuracast.org' ||
      lower.endsWith('.azuracast.org')
    );
  }

  return false;
}

/**
 * Step 5: Egress & Exfiltration Guardrails (SSRF + DNS-Rebinding + Domain Allowlist Protection)
 */
export interface SafeOutboundUrlResult {
  ok: boolean;
  url?: URL;
  reason?: string;
}

export async function validateSafeOutboundUrl(
  rawUrl: string,
  purpose: EgressPurpose
): Promise<SafeOutboundUrlResult> {
  let parsed: URL;
  try {
    parsed = new URL((rawUrl || '').trim());
  } catch {
    telemetry.ssrfEgressBlocks += 1;
    recordSecurityEvent('Step5-Egress', 'block', 'egress-proxy', `Malformed outbound URL rejected (${purpose})`);
    return { ok: false, reason: 'Invalid outbound URL syntax.' };
  }

  if (parsed.protocol !== 'https:') {
    telemetry.ssrfEgressBlocks += 1;
    recordSecurityEvent(
      'Step5-Egress',
      'block',
      'egress-proxy',
      `Blocked non-HTTPS egress protocol "${parsed.protocol}" (${purpose})`
    );
    return { ok: false, reason: 'Only HTTPS egress URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    telemetry.ssrfEgressBlocks += 1;
    return { ok: false, reason: 'Credentials embedded in outbound URLs are prohibited.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal' ||
    hostname === 'metadata.goog'
  ) {
    telemetry.ssrfEgressBlocks += 1;
    recordSecurityEvent(
      'Step5-Egress',
      'block',
      'egress-proxy',
      `Blocked internal/metadata hostname egress attempt: ${hostname}`
    );
    return { ok: false, reason: 'Internal, localhost, and cloud metadata endpoints are blocked by egress policy.' };
  }

  if (net.isIP(hostname)) {
    telemetry.ssrfEgressBlocks += 1;
    recordSecurityEvent('Step5-Egress', 'block', 'egress-proxy', `Blocked direct IP literal egress: ${hostname}`);
    return { ok: false, reason: 'Direct IP-literal outbound connections are blocked; use an allowlisted domain.' };
  }

  if (!hostnameMatchesAllowlist(hostname, purpose)) {
    telemetry.ssrfEgressBlocks += 1;
    recordSecurityEvent(
      'Step5-Egress',
      'block',
      'egress-proxy',
      `Blocked non-allowlisted outbound host "${hostname}" for purpose "${purpose}"`
    );
    return {
      ok: false,
      reason: `Hostname "${hostname}" is outside the approved egress allowlist for "${purpose}".`,
    };
  }

  // DNS resolution validation to block DNS-rebinding attacks to private/loopback/metadata IPs
  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (!resolved || resolved.length === 0) {
      telemetry.ssrfEgressBlocks += 1;
      return { ok: false, reason: `Outbound host "${hostname}" failed DNS resolution.` };
    }
    for (const entry of resolved) {
      if (isPrivateOrBlockedIp(entry.address)) {
        telemetry.ssrfEgressBlocks += 1;
        recordSecurityEvent(
          'Step5-Egress',
          'block',
          'egress-proxy',
          `Blocked DNS rebinding to private/metadata IP (${hostname} -> ${entry.address})`
        );
        return { ok: false, reason: `Hostname "${hostname}" resolved to a restricted network range.` };
      }
    }
  } catch {
    telemetry.ssrfEgressBlocks += 1;
    return { ok: false, reason: `Unable to verify DNS safety for "${hostname}".` };
  }

  return { ok: true, url: parsed };
}

export function getDefenseTelemetrySnapshot(): DefenseTelemetry {
  const { isConfiguredEnv } = resolveOmegaGatewaySigningSecret();
  return {
    ...telemetry,
    ephemeralSecretActive: !isConfiguredEnv,
    recentEvents: [...telemetry.recentEvents],
  };
}
