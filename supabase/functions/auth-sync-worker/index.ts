// Stage 4 Edge Function: auth-sync-worker (V1-SEC-03 + PROP-WRK-01 Rev 4)
// Internal signed-dispatch endpoint processing account_auth_outbox ban/unban via GoTrue Admin API.
import {
  createAdminWorkerClient,
  jsonResponse,
  redactLogMeta,
  verifyInternalDispatch,
} from '../_shared/workerAuth.ts';

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const adminClient = createAdminWorkerClient();
  const dispatch = await verifyInternalDispatch(req, adminClient);
  if (!dispatch.ok) {
    return dispatch.response!;
  }

  const workerClaimToken = crypto.randomUUID();
  const { data: claimed, error: claimErr } = await adminClient.rpc('system_claim_auth_outbox_events', {
    p_worker_claim_token: workerClaimToken,
    p_lease_seconds: 60,
    p_batch_limit: 10,
  });

  if (claimErr) {
    console.error('auth_sync_claim_failed', redactLogMeta({ message: claimErr.message }));
    return jsonResponse({ error: 'OUTBOX_CLAIM_FAILED' }, 500);
  }

  const rows = Array.isArray(claimed) ? claimed : [];
  const results: Array<{
    outbox_id: string;
    outcome: string;
    applied: boolean;
    stale?: boolean;
    superseded?: boolean;
    confirm_error?: string;
  }> = [];
  let confirmFailures = 0;

  for (const row of rows as Array<{
    outbox_id: string;
    target_user_id: string;
    action: 'ban' | 'unban';
    lock_fencing_epoch: number;
  }>) {
    let outcome: 'confirmed' | 'retry_scheduled' | 'dead_lettered' = 'confirmed';
    let errorSummary: string | null = null;

    try {
      if (row.action === 'ban') {
        const { error: banErr } = await adminClient.auth.admin.updateUserById(row.target_user_id, {
          ban_duration: '876000h', // ~100y GoTrue ban per STG-G03
        });
        if (banErr) {
          outcome = 'retry_scheduled';
          errorSummary = banErr.message.slice(0, 180);
        } else {
          // Best-effort global session revocation after GoTrue ban succeeds
          await adminClient.auth.admin.signOut(row.target_user_id, 'global').catch(() => {});
        }
      } else {
        const { error: unbanErr } = await adminClient.auth.admin.updateUserById(row.target_user_id, {
          ban_duration: 'none',
        });
        if (unbanErr) {
          outcome = 'retry_scheduled';
          errorSummary = unbanErr.message.slice(0, 180);
        }
      }
    } catch (err) {
      outcome = 'retry_scheduled';
      errorSummary = (err instanceof Error ? err.message : 'unexpected_error').slice(0, 180);
    }

    const { data: confirmData, error: confirmErr } = await adminClient.rpc('system_confirm_account_auth_sync', {
      p_outbox_id: row.outbox_id,
      p_worker_claim_token: workerClaimToken,
      p_fencing_epoch: row.lock_fencing_epoch,
      p_outcome: outcome,
      p_error_summary: errorSummary,
    });

    if (confirmErr) {
      confirmFailures += 1;
      console.error(
        'auth_sync_confirm_rpc_failed',
        redactLogMeta({ outboxId: row.outbox_id, outcome, message: confirmErr.message }),
      );
      results.push({
        outbox_id: row.outbox_id,
        outcome,
        applied: false,
        confirm_error: 'CONFIRM_RPC_FAILED',
      });
      continue;
    }

    const payload = (confirmData && typeof confirmData === 'object' ? confirmData : null) as {
      applied?: boolean;
      stale?: boolean;
      superseded_version?: boolean;
    } | null;

    if (payload?.applied === true) {
      results.push({ outbox_id: row.outbox_id, outcome, applied: true });
    } else if (payload?.stale === true) {
      console.warn('auth_sync_confirm_stale_ignored', redactLogMeta({ outboxId: row.outbox_id }));
      results.push({ outbox_id: row.outbox_id, outcome, applied: false, stale: true });
    } else if (payload?.superseded_version === true) {
      results.push({ outbox_id: row.outbox_id, outcome, applied: false, superseded: true });
    } else {
      confirmFailures += 1;
      console.error('auth_sync_confirm_unexpected_payload', redactLogMeta({ outboxId: row.outbox_id }));
      results.push({
        outbox_id: row.outbox_id,
        outcome,
        applied: false,
        confirm_error: 'UNEXPECTED_CONFIRM_RESPONSE',
      });
    }
  }

  const processedCount = results.filter((item) => item.applied).length;
  const staleCount = results.filter((item) => item.stale).length;

  return jsonResponse(
    {
      processed: processedCount,
      attempted: results.length,
      stale: staleCount,
      failed: confirmFailures,
      results,
    },
    confirmFailures > 0 ? 500 : 200,
  );
});
