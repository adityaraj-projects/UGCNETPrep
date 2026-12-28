// Shared Edge security primitives: Two-Client isolation, CORS-independent internal
// dispatch verification (PROP-WRK-01 Rev 4 Sec 4.2), WebCrypto HMAC, & log redaction.
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KEY_VER_RE = /^[0-9a-z_-]{1,20}$/;
const UNIX_TS_RE = /^[0-9]{10,12}$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

export function requireEnv(name: string): string {
  const val = Deno.env.get(name);
  if (!val || val.trim().length === 0) {
    throw new Error(`Missing required Edge env secret: ${name}`);
  }
  return val;
}

export function createUserClient(bearerJwt: string): SupabaseClient {
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${bearerJwt}` } },
  });
}

export function createAdminWorkerClient(): SupabaseClient {
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(extraHeaders ?? {}),
    },
  });
}

function getAllowedBrowserOrigins(): Set<string> {
  const allowed = new Set<string>([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  const extraRaw = Deno.env.get('NETPREP_ALLOWED_ORIGINS') ?? '';
  for (const entry of extraRaw.split(',')) {
    const trimmed = entry.trim().replace(/\/+$/, '');
    if (trimmed) allowed.add(trimmed);
  }
  const siteUrl = Deno.env.get('SITE_URL')?.trim().replace(/\/+$/, '');
  if (siteUrl) allowed.add(siteUrl);
  return allowed;
}

export function resolveBrowserCorsHeaders(req: Request): {
  allowed: boolean;
  headers: Record<string, string>;
} {
  const origin = req.headers.get('origin')?.trim().replace(/\/+$/, '');
  if (!origin) {
    return { allowed: true, headers: {} };
  }
  const allowlist = getAllowedBrowserOrigins();
  if (!allowlist.has(origin)) {
    return { allowed: false, headers: { Vary: 'Origin' } };
  }
  return {
    allowed: true,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      Vary: 'Origin',
    },
  };
}

export function redactLogMeta(input: Record<string, unknown>): Record<string, unknown> {
  const sensitive = new Set([
    'authorization',
    'apikey',
    'x-netprep-signature',
    'x-netprep-nonce',
    'signedurl',
    'erasure_salt_hex',
    'client_nonce',
    'supabase_service_role_key',
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (sensitive.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmacSha256Hex(secretHexOrRaw: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secretHexOrRaw),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (!SHA256_HEX_RE.test(a) || !SHA256_HEX_RE.test(b)) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function parseVersionedKeyMap(envName: string): Record<string, string> {
  const raw = requireEnv(envName);
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${envName} must be a JSON object`);
  }
  const map: Record<string, string> = {};
  for (const [ver, secret] of Object.entries(parsed)) {
    if (typeof secret === 'string' && secret.length >= 32) {
      map[ver] = secret;
    }
  }
  return map;
}

export interface DispatchVerificationResult {
  ok: boolean;
  response?: Response;
  rawBody?: string;
}

export async function verifyInternalDispatch(
  req: Request,
  adminClient: SupabaseClient,
): Promise<DispatchVerificationResult> {
  // 1. CORS-independent browser-origin & preflight rejection (PROP-WRK-01 Rev 4 Sec 4.2 #1)
  if (
    req.method === 'OPTIONS' ||
    req.headers.has('origin') ||
    req.headers.has('referer') ||
    req.headers.has('sec-fetch-site') ||
    req.headers.has('sec-fetch-mode') ||
    req.headers.has('sec-fetch-dest')
  ) {
    return {
      ok: false,
      response: jsonResponse({ error: 'BROWSER_ORIGIN_FORBIDDEN' }, 403),
    };
  }

  // 2. Strict pathname & query-parameter ban (PROP-WRK-01 Rev 4 Sec 4.2 #1, #3)
  const url = new URL(req.url);
  if (url.search !== '') {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_QUERY_FORBIDDEN' }, 400),
    };
  }
  const pathname = url.pathname;
  if (
    !pathname.startsWith('/') ||
    pathname.includes('..') ||
    pathname.toLowerCase().includes('%2e') ||
    pathname.includes('//') ||
    pathname.includes('\0')
  ) {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_PATH_INVALID' }, 400),
    };
  }

  // 3. Header validation & timestamp skew (<= 300s)
  const keyVer = req.headers.get('x-netprep-key-version') ?? '';
  const tsStr = req.headers.get('x-netprep-timestamp') ?? '';
  const nonceRaw = req.headers.get('x-netprep-nonce') ?? '';
  const sig = req.headers.get('x-netprep-signature') ?? '';

  if (
    !KEY_VER_RE.test(keyVer) ||
    !UNIX_TS_RE.test(tsStr) ||
    !UUID_V4_RE.test(nonceRaw) ||
    !SHA256_HEX_RE.test(sig)
  ) {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_HEADER_INVALID' }, 401),
    };
  }

  const reqTs = Number.parseInt(tsStr, 10);
  const nowUnix = Math.floor(Date.now() / 1000);
  if (Math.abs(nowUnix - reqTs) > 300) {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_TIMESTAMP_EXPIRED' }, 401),
    };
  }

  // 4. Key version lookup (never fall back to other versions!)
  const keyMap = parseVersionedKeyMap('NETPREP_INTERNAL_DISPATCH_HMAC_KEYS');
  const secret = keyMap[keyVer];
  if (!secret) {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_KEY_VERSION_UNAVAILABLE' }, 503),
    };
  }

  // 5. Canonical 7-line UTF-8 LF (0x0A) preimage & constant-time HMAC verification
  const rawBody = await req.text();
  const bodyHash = await sha256Hex(rawBody);
  const canonical = [
    keyVer,
    req.method.toUpperCase(),
    pathname,
    '', // canonical_query strictly empty
    tsStr,
    nonceRaw.toLowerCase(),
    bodyHash,
  ].join('\n');

  const expectedSig = await hmacSha256Hex(secret, canonical);
  if (!timingSafeEqualHex(sig, expectedSig)) {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_SIGNATURE_INVALID' }, 401),
    };
  }

  // 6. Atomic single-use nonce claim BEFORE running worker business logic
  const nonceSha = await sha256Hex(`${keyVer}|${nonceRaw.toLowerCase()}`);
  const expiresAtIso = new Date((reqTs + 900) * 1000).toISOString();
  const reqTsIso = new Date(reqTs * 1000).toISOString();

  const { data: inserted, error: nonceErr } = await adminClient
    .from('edge_dispatch_nonces')
    .upsert(
      {
        nonce_sha256: nonceSha,
        key_version: keyVer,
        endpoint_path: pathname,
        request_ts: reqTsIso,
        expires_at: expiresAtIso,
      },
      { onConflict: 'nonce_sha256', ignoreDuplicates: true },
    )
    .select('nonce_sha256');

  if (nonceErr) {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_NONCE_STORE_ERROR' }, 503),
    };
  }
  if (!inserted || inserted.length === 0) {
    return {
      ok: false,
      response: jsonResponse({ error: 'DISPATCH_REPLAY_REJECTED' }, 409),
    };
  }

  // 7. Post-commit non-bypassing expired nonce cleanup (strictly expires_at < now)
  try {
    const { data: expiredRows } = await adminClient
      .from('edge_dispatch_nonces')
      .select('nonce_sha256')
      .lt('expires_at', new Date().toISOString())
      .limit(500);
    const expiredHashes = (expiredRows ?? [])
      .map((r: { nonce_sha256?: string }) => r.nonce_sha256)
      .filter((h): h is string => typeof h === 'string' && h.length === 64);
    if (expiredHashes.length > 0) {
      await adminClient
        .from('edge_dispatch_nonces')
        .delete()
        .in('nonce_sha256', expiredHashes);
    }
  } catch (cleanupErr) {
    console.warn(
      'nonce_cleanup_warning',
      redactLogMeta({ endpoint_path: pathname, reason: cleanupErr instanceof Error ? cleanupErr.message : 'unknown' }),
    );
  }

  return { ok: true, rawBody };
}
