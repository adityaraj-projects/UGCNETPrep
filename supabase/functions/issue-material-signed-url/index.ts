// Stage 4 Edge Function: issue-material-signed-url (CRIT-03 / PROP-STG-01 STG-G02)
// Replaces direct client-side createSignedUrl() under dropped student storage policy.
import {
  createAdminWorkerClient,
  createUserClient,
  jsonResponse,
  redactLogMeta,
  resolveBrowserCorsHeaders,
} from '../_shared/workerAuth.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request): Promise<Response> => {
  const cors = resolveBrowserCorsHeaders(req);
  if (!cors.allowed) {
    return jsonResponse({ error: 'ORIGIN_NOT_ALLOWED' }, 403, cors.headers);
  }
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors.headers });
  }
  const reply = (body: unknown, status = 200) => jsonResponse(body, status, cors.headers);

  if (req.method !== 'POST') {
    return reply({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    return reply({ error: 'UNAUTHORIZED' }, 401);
  }
  const jwt = match[1];

  const userClient = createUserClient(jwt);
  const { data: userData, error: userErr } = await userClient.auth.getUser(jwt);
  if (userErr || !userData?.user) {
    return reply({ error: 'UNAUTHORIZED' }, 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return reply({ error: 'INVALID_JSON_BODY' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return reply({ error: 'INVALID_REQUEST_SHAPE' }, 400);
  }

  const keys = Object.keys(body as Record<string, unknown>);
  if (keys.some((k) => k !== 'materialId' && k !== 'expiresIn')) {
    return reply({ error: 'UNEXPECTED_REQUEST_FIELDS' }, 400);
  }

  const materialId = (body as { materialId?: unknown }).materialId;
  const expiresInRaw = (body as { expiresIn?: unknown }).expiresIn;

  if (typeof materialId !== 'string' || !UUID_RE.test(materialId)) {
    return reply({ error: 'INVALID_MATERIAL_ID' }, 400);
  }

  const adminClient = createAdminWorkerClient();

  // Verify caller profile is active & synced before minting URL
  const { data: profile, error: profErr } = await adminClient
    .from('profiles')
    .select('id, is_active, effective_account_state, desired_account_state, auth_sync_status')
    .eq('id', userData.user.id)
    .single();

  if (
    profErr ||
    !profile ||
    profile.is_active !== true ||
    profile.effective_account_state !== 'active' ||
    profile.desired_account_state !== 'active' ||
    profile.auth_sync_status !== 'synced'
  ) {
    return reply({ error: 'ACCOUNT_INACTIVE' }, 403);
  }

  // Verify study material exists, is published, visible, downloadable, and has safe storage_path.
  // Design note (B2-F04): Per migrations 0010_phase4_materials_youtube_pyq.sql and
  // 0011_phase4_rls_storage_rpc.sql (study_materials_published_read), study_materials has no
  // paid tier, course enrollment, or per-user ownership ACL; visibility IN ('public', 'authenticated')
  // intentionally grants download entitlement to every active, synced authenticated user while
  // blocking 'admin_only' and non-published items fail-closed.
  const { data: material, error: matErr } = await adminClient
    .from('study_materials')
    .select('id, status, visibility, is_downloadable, storage_path')
    .eq('id', materialId)
    .single();

  if (matErr || !material) {
    return reply({ error: 'MATERIAL_NOT_FOUND' }, 404);
  }

  const storagePath = material.storage_path;
  if (
    material.status !== 'published' ||
    (material.visibility !== 'public' && material.visibility !== 'authenticated') ||
    material.is_downloadable !== true ||
    typeof storagePath !== 'string' ||
    storagePath.trim().length === 0 ||
    storagePath.startsWith('/') ||
    storagePath.includes('..') ||
    storagePath.includes('\\') ||
    storagePath.includes('://')
  ) {
    return reply({ error: 'MATERIAL_NOT_AVAILABLE' }, 403);
  }

  // Server-enforced TTL cap (30s..300s hard ceiling per SEC03-F37 / STG-G02)
  const requestedTtl = typeof expiresInRaw === 'number' && Number.isFinite(expiresInRaw)
    ? Math.trunc(expiresInRaw)
    : 300;
  const safeTtlSeconds = Math.min(Math.max(requestedTtl, 30), 300);

  const { data: signed, error: signErr } = await adminClient.storage
    .from('study-materials')
    .createSignedUrl(storagePath, safeTtlSeconds);

  if (signErr || !signed?.signedUrl) {
    console.error(
      'material_sign_error',
      redactLogMeta({ materialId, userId: userData.user.id, message: signErr?.message ?? 'sign_failed' }),
    );
    return reply({ error: 'SIGNING_FAILED' }, 500);
  }

  return reply({
    signedUrl: signed.signedUrl,
    expiresInSeconds: safeTtlSeconds,
  });
});
