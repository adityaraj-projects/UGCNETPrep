// Stage 4 Edge Function: initial-sync-reconciler (HIGH-04 + PROP-WRK-01 Rev 4)
// Reconciles pre-lockdown 'unverified' profiles cleanly against deployed GoTrue user status.
import {
  createAdminWorkerClient,
  jsonResponse,
  redactLogMeta,
  verifyInternalDispatch,
} from '../_shared/workerAuth.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const adminClient = createAdminWorkerClient();
  const dispatch = await verifyInternalDispatch(req, adminClient);
  if (!dispatch.ok) {
    return dispatch.response!;
  }

  let parsed: { targetUserId?: unknown };
  try {
    parsed = JSON.parse(dispatch.rawBody || '{}');
  } catch {
    return jsonResponse({ error: 'INVALID_JSON' }, 400);
  }

  if (typeof parsed.targetUserId !== 'string' || !UUID_RE.test(parsed.targetUserId)) {
    return jsonResponse({ error: 'INVALID_TARGET_USER_ID' }, 400);
  }

  const { data: authUserRes, error: authErr } = await adminClient.auth.admin.getUserById(parsed.targetUserId);
  if (authErr || !authUserRes?.user) {
    console.warn('reconciler_user_lookup_failed', redactLogMeta({ targetUserId: parsed.targetUserId }));
    return jsonResponse({ error: 'GOTRUE_USER_NOT_FOUND' }, 404);
  }

  const bannedUntil = (authUserRes.user as { banned_until?: string | null }).banned_until;
  const isBanned = Boolean(bannedUntil && Date.parse(bannedUntil) > Date.now());
  const batchToken = crypto.randomUUID();

  const { data: reconciled, error: recErr } = await adminClient.rpc('system_reconcile_initial_profile_sync', {
    p_target_user_id: parsed.targetUserId,
    p_reconcile_batch_token: batchToken,
    p_gotrue_is_banned: isBanned,
  });

  if (recErr) {
    console.error(
      'reconciler_rpc_failed',
      redactLogMeta({ targetUserId: parsed.targetUserId, code: recErr.code, message: recErr.message }),
    );
    if (recErr.code === '42501') {
      return jsonResponse({ error: 'RECONCILE_FORBIDDEN' }, 403);
    }
    if (recErr.code === 'NP400') {
      return jsonResponse({ error: 'INVALID_RECONCILE_REQUEST' }, 400);
    }
    return jsonResponse({ error: 'RECONCILE_CONFLICT' }, 409);
  }

  return jsonResponse({ reconciled });
});
