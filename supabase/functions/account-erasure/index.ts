// Stage 4 Edge Function: account-erasure (PROP-RET-01 Rev 8 Policy B + CR-RET-03/06)
// Endpoints under /account-erasure/*: POST /request, POST /receipt, POST /receipt/ack
import {
  createAdminWorkerClient,
  createUserClient,
  hmacSha256Hex,
  jsonResponse,
  parseVersionedKeyMap,
  redactLogMeta,
  requireEnv,
  resolveBrowserCorsHeaders,
  sha256Hex,
} from '../_shared/workerAuth.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isConfirmedGoTrueUserNotFound(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const rec = err as { status?: unknown; code?: unknown };
  return rec.status === 404 || rec.code === 'user_not_found';
}

async function verifyGoTrueUserAbsent(
  adminClient: ReturnType<typeof createAdminWorkerClient>,
  targetUid: string,
): Promise<{ confirmedAbsent: boolean; errorCode: string }> {
  try {
    const { data, error } = await adminClient.auth.admin.getUserById(targetUid);
    if (!error && data?.user) {
      return { confirmedAbsent: false, errorCode: 'GOTRUE_USER_STILL_EXISTS' };
    }
    if (isConfirmedGoTrueUserNotFound(error) && !data?.user) {
      return { confirmedAbsent: true, errorCode: '' };
    }
    return { confirmedAbsent: false, errorCode: 'GOTRUE_LOOKUP_RETRYABLE' };
  } catch {
    return { confirmedAbsent: false, errorCode: 'GOTRUE_LOOKUP_EXCEPTION' };
  }
}

function toUtcIsoStamp(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const micros = `${pad(d.getUTCMilliseconds(), 3)}000`;
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${micros}Z`;
}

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

  const url = new URL(req.url);
  const subPath = url.pathname.replace(/^\/account-erasure/, '') || '/request';

  const adminClient = createAdminWorkerClient();

  if (subPath === '/request') {
    const authHeader = req.headers.get('authorization') ?? '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) return reply({ error: 'UNAUTHORIZED' }, 401);

    const userClient = createUserClient(match[1]);
    const { data: callerData, error: callerErr } = await userClient.auth.getUser(match[1]);
    if (callerErr || !callerData?.user) return reply({ error: 'UNAUTHORIZED' }, 401);

    let body: { erasureRequestKey?: unknown; targetUserId?: unknown; clientNonce?: unknown };
    try {
      body = await req.json();
    } catch {
      return reply({ error: 'INVALID_JSON' }, 400);
    }

    const reqKey = body.erasureRequestKey;
    const targetUid = body.targetUserId;
    const clientNonce = body.clientNonce;
    if (
      typeof reqKey !== 'string' || !UUID_RE.test(reqKey) ||
      typeof targetUid !== 'string' || !UUID_RE.test(targetUid) ||
      typeof clientNonce !== 'string' || clientNonce.length < 16
    ) {
      return reply({ error: 'INVALID_ERASURE_INPUT' }, 400);
    }

    let initiatedByKind: 'self_service_student' | 'super_admin_erasure';
    if (targetUid.toLowerCase() === callerData.user.id.toLowerCase()) {
      initiatedByKind = 'self_service_student';
    } else {
      const { data: roles } = await adminClient
        .from('user_roles')
        .select('role')
        .eq('user_id', callerData.user.id)
        .eq('role', 'super_admin');
      if (!roles || roles.length === 0) return reply({ error: 'FORBIDDEN' }, 403);
      initiatedByKind = 'super_admin_erasure';
    }

    const bindingKeys = parseVersionedKeyMap('NETPREP_ERASURE_BINDING_HMAC_KEYS');
    const receiptKeys = parseVersionedKeyMap('NETPREP_RECEIPT_SECRET_KEYS');
    const activeBindingVer = requireEnv('ACTIVE_BINDING_HMAC_KEY_VERSION');
    const activeReceiptVer = requireEnv('ACTIVE_RECEIPT_SECRET_KEY_VERSION');

    const { data: meta } = await adminClient.rpc('system_get_erasure_binding_meta', {
      p_erasure_request_key: reqKey,
    });

    const keyVerToUse = meta?.found ? String(meta.stored_key_ver) : activeBindingVer;
    const bindingSecret = bindingKeys[keyVerToUse];
    if (!bindingSecret) {
      return reply({ error: 'NP503_KEY_VERSION_UNAVAILABLE' }, 503);
    }
    if (meta?.found && meta.stored_initiated_by_kind !== initiatedByKind) {
      return reply({ error: 'NP409_ERASURE_BINDING_MISMATCH' }, 409);
    }

    const bindingHmac = await hmacSha256Hex(
      bindingSecret,
      `${reqKey.toLowerCase()}|${targetUid.toLowerCase()}|${initiatedByKind}`,
    );

    const receiptSecret = receiptKeys[activeReceiptVer];
    if (!receiptSecret) return reply({ error: 'NP503_RECEIPT_KEY_UNAVAILABLE' }, 503);

    const plannedLogId = meta?.found ? (meta.erasure_log_id as string) : crypto.randomUUID();
    const plannedTs = meta?.found ? toUtcIsoStamp(meta.initiated_at as string) : toUtcIsoStamp(new Date());
    const saltHex = await hmacSha256Hex(
      receiptSecret,
      `receipt-salt-v1|${reqKey.toLowerCase()}|${plannedLogId.toLowerCase()}|${plannedTs}`,
    );
    const receiptSha = await sha256Hex(`${saltHex}|${plannedLogId.toLowerCase()}|${plannedTs}`);
    const proofSha = await sha256Hex(`${reqKey.toLowerCase()}|${clientNonce}`);
    const workerClaim = crypto.randomUUID();

    const { data: began, error: beginErr } = await adminClient.rpc('system_begin_or_resume_erasure', {
      p_erasure_request_key: reqKey,
      p_target_user_id: targetUid,
      p_caller_initiated_by_kind: initiatedByKind,
      p_binding_hmac_key_version: Number(keyVerToUse),
      p_request_binding_hmac_sha256: bindingHmac,
      p_receipt_secret_key_version: Number(activeReceiptVer),
      p_erasure_receipt_sha256: receiptSha,
      p_caller_proof_sha256: proofSha,
      p_worker_claim_token: workerClaim,
      p_erasure_log_id: plannedLogId,
      p_initiated_at: plannedTs,
    });
    if (beginErr || !began) {
      const status = beginErr?.message?.includes('NP409') ? 409 : 400;
      return reply({ error: status === 409 ? 'NP409_ERASURE_BINDING_MISMATCH' : 'BEGIN_FAILED' }, status);
    }

    const logId = began.erasure_log_id as string;
    if (began.erasure_state === 'auth_deleted') {
      return reply({ completed: true, erasure_log_id: logId, erasure_state: 'auth_deleted' });
    }

    // Phase 1: Ban + global signOut
    if (began.erasure_state === 'freezing_initiated' || began.erasure_state === 'phase1_auth_banned') {
      const { error: banErr } = await adminClient.auth.admin.updateUserById(targetUid, { ban_duration: '876000h' });
      if (banErr) return reply({ error: 'PHASE1_BAN_FAILED' }, 503);
      const { error: signErr } = await adminClient.auth.admin.signOut(targetUid, 'global');
      const { error: confErr } = await adminClient.rpc('system_confirm_phase1_auth_ban', {
        p_erasure_log_id: logId,
        p_worker_claim_token: workerClaim,
        p_ban_confirmed: true,
        p_signout_confirmed: !signErr,
      });
      if (confErr) return reply({ error: 'NP409_STALE_OR_EXPIRED_CLAIM' }, 409);
      if (signErr) return reply({ error: 'PHASE1_SIGNOUT_RETRY_REQUIRED' }, 503);
    }

    // Phase 2: Atomic 33-table DB purge
    const { error: purgeErr } = await adminClient.rpc('system_execute_policy_b_db_purge', {
      p_erasure_log_id: logId,
      p_worker_claim_token: workerClaim,
    });
    if (purgeErr) {
      console.error('erasure_phase2_failed', redactLogMeta({ erasureLogId: logId, message: purgeErr.message }));
      const status = purgeErr.message.includes('NP409') ? 409 : 500;
      return reply({ error: status === 409 ? 'NP409_STALE_OR_EXPIRED_CLAIM' : 'PHASE2_PURGE_FAILED' }, status);
    }

    // Phase 3: Delete GoTrue auth user cleanly (with explicit 404-verified recovery on retry)
    let deletedConfirmed = false;
    let authErrorCode: string | null = null;
    let delErr: unknown = null;

    try {
      const res = await adminClient.auth.admin.deleteUser(targetUid);
      delErr = res.error ?? null;
    } catch (err) {
      delErr = err;
    }

    if (!delErr) {
      deletedConfirmed = true;
    } else {
      const delStatus = typeof delErr === 'object' && delErr !== null ? (delErr as { status?: unknown }).status : undefined;
      if (isConfirmedGoTrueUserNotFound(delErr)) {
        // Confirm absence with getUserById before treating an already-deleted user as finalized (B2-F01)
        const verification = await verifyGoTrueUserAbsent(adminClient, targetUid);
        deletedConfirmed = verification.confirmedAbsent;
        authErrorCode = verification.confirmedAbsent ? null : verification.errorCode;
      } else if (delStatus !== 401 && delStatus !== 403) {
        // Reconcile only if GoTrue explicitly confirms 404/user_not_found; arbitrary/5xx errors stay retryable
        const verification = await verifyGoTrueUserAbsent(adminClient, targetUid);
        deletedConfirmed = verification.confirmedAbsent;
        authErrorCode = verification.confirmedAbsent ? null : 'GOTRUE_5XX';
      } else {
        authErrorCode = 'GOTRUE_AUTH_CONFIG';
      }
    }

    const { data: fin, error: finErr } = await adminClient.rpc('system_finalize_auth_deleted', {
      p_erasure_log_id: logId,
      p_worker_claim_token: workerClaim,
      p_deleted: deletedConfirmed,
      p_error_code: authErrorCode,
    });
    if (finErr) return reply({ error: 'NP409_STALE_OR_EXPIRED_CLAIM' }, 409);
    if (!deletedConfirmed) {
      console.warn(
        'erasure_phase3_retryable',
        redactLogMeta({ erasureLogId: logId, authErrorCode }),
      );
      return reply({ error: 'GOTRUE_DELETE_RETRYABLE', state: fin }, 503);
    }

    return reply({ completed: true, erasure_log_id: logId, erasure_state: 'auth_deleted' });
  }

  if (subPath === '/receipt') {
    let body: { erasureRequestKey?: unknown; clientNonce?: unknown };
    try {
      body = await req.json();
    } catch {
      return reply({ error: 'INVALID_JSON' }, 400);
    }
    if (typeof body.erasureRequestKey !== 'string' || typeof body.clientNonce !== 'string') {
      return reply({ error: 'INVALID_RECEIPT_REQUEST' }, 400);
    }

    const proofSha = await sha256Hex(`${body.erasureRequestKey.toLowerCase()}|${body.clientNonce}`);
    const claimToken = crypto.randomUUID();
    const { data: claimed, error: claimErr } = await adminClient.rpc('system_claim_erasure_receipt', {
      p_erasure_request_key: body.erasureRequestKey,
      p_incoming_proof_sha256: proofSha,
      p_receipt_claim_token: claimToken,
    });
    if (claimErr || !claimed) {
      return reply({ error: '409_RECEIPT_CLAIM_CONFLICT' }, 409);
    }

    const receiptKeys = parseVersionedKeyMap('NETPREP_RECEIPT_SECRET_KEYS');
    const sec = receiptKeys[String(claimed.receipt_secret_key_version)];
    if (!sec) return reply({ error: 'NP503_RECEIPT_KEY_UNAVAILABLE' }, 503);

    const utcTs = toUtcIsoStamp(claimed.initiated_at as string);
    const logIdStr = String(claimed.erasure_log_id).toLowerCase();
    const saltHex = await hmacSha256Hex(
      sec,
      `receipt-salt-v1|${body.erasureRequestKey.toLowerCase()}|${logIdStr}|${utcTs}`,
    );
    return reply({
      erasure_log_id: claimed.erasure_log_id,
      erasure_salt_hex: saltHex,
      utc_ts: utcTs,
      erasure_receipt_sha256: claimed.erasure_receipt_sha256,
      receipt_claim_token: claimed.receipt_claim_token,
    });
  }

  if (subPath === '/receipt/ack') {
    let body: { erasureRequestKey?: unknown; clientNonce?: unknown; receiptClaimToken?: unknown };
    try {
      body = await req.json();
    } catch {
      return reply({ error: 'INVALID_JSON' }, 400);
    }
    if (
      typeof body.erasureRequestKey !== 'string' ||
      typeof body.clientNonce !== 'string' ||
      typeof body.receiptClaimToken !== 'string' ||
      !UUID_RE.test(body.receiptClaimToken)
    ) {
      return reply({ error: 'INVALID_ACK_REQUEST' }, 400);
    }

    const proofSha = await sha256Hex(`${body.erasureRequestKey.toLowerCase()}|${body.clientNonce}`);
    const { data: acked, error: ackErr } = await adminClient.rpc('system_confirm_erasure_receipt_delivered', {
      p_erasure_request_key: body.erasureRequestKey,
      p_incoming_proof_sha256: proofSha,
      p_receipt_claim_token: body.receiptClaimToken,
    });
    if (ackErr || !acked) {
      return reply({ error: '409_STALE_OR_EXPIRED_CLAIM' }, 409);
    }
    return reply(acked);
  }

  return reply({ error: 'NOT_FOUND' }, 404);
});
