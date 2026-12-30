// Stage 4 Edge Function: storage-cleanup-worker (B3-F01 + PROP-WRK-01 Rev 4)
// Internal signed-dispatch worker reclaiming abandoned study_material_storage_cleanup_queue jobs
// when client sessions disappear after DB deletion and before Storage object removal finishes.
import {
  createAdminWorkerClient,
  jsonResponse,
  redactLogMeta,
  verifyInternalDispatch,
} from '../_shared/workerAuth.ts';

function isSafeStudyMaterialPath(bucketId: unknown, storagePath: unknown): storagePath is string {
  if (bucketId !== 'study-materials') return false;
  if (typeof storagePath !== 'string') return false;
  const trimmed = storagePath.trim();
  if (trimmed.length === 0) return false;
  if (
    trimmed.startsWith('/') ||
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    trimmed.includes('://')
  ) {
    return false;
  }
  return true;
}

function isConfirmedStorageObjectNotFound(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const rec = err as { statusCode?: unknown; status?: unknown };
  return rec.statusCode === 404 || rec.statusCode === '404' || rec.status === 404;
}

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
  const { data: claimed, error: claimErr } = await adminClient.rpc(
    'system_claim_material_storage_cleanups',
    {
      p_worker_claim_token: workerClaimToken,
      p_lease_seconds: 60,
      p_batch_limit: 20,
    },
  );

  if (claimErr) {
    console.error(
      'storage_cleanup_claim_failed',
      redactLogMeta({ message: claimErr.message }),
    );
    return jsonResponse({ error: 'CLEANUP_CLAIM_FAILED' }, 500);
  }

  const rows = Array.isArray(claimed) ? claimed : [];
  const results: Array<{
    queue_id: string;
    outcome: string;
    applied: boolean;
    stale?: boolean;
    already_completed?: boolean;
    final_status?: string;
    confirm_error?: string;
  }> = [];
  let confirmFailures = 0;

  for (const row of rows as Array<{
    queue_id: string;
    material_id: string;
    bucket_id: string;
    storage_path: string;
    attempt_count: number;
    max_attempts: number;
  }>) {
    let outcome: 'completed' | 'retry_scheduled' | 'dead_lettered' = 'completed';
    let errorSummary: string | null = null;

    if (!isSafeStudyMaterialPath(row.bucket_id, row.storage_path)) {
      outcome = 'dead_lettered';
      errorSummary = 'INVALID_BUCKET_OR_STORAGE_PATH';
    } else {
      try {
        const { error: rmErr } = await adminClient.storage
          .from('study-materials')
          .remove([row.storage_path]);

        if (rmErr && !isConfirmedStorageObjectNotFound(rmErr)) {
          outcome = 'retry_scheduled';
          errorSummary = (rmErr.message || 'STORAGE_REMOVE_FAILED').slice(0, 180);
        }
      } catch (err) {
        outcome = 'retry_scheduled';
        errorSummary = (err instanceof Error ? err.message : 'unexpected_storage_error').slice(
          0,
          180,
        );
      }
    }

    const { data: confirmData, error: confirmErr } = await adminClient.rpc(
      'system_confirm_material_storage_cleanup',
      {
        p_queue_id: row.queue_id,
        p_worker_claim_token: workerClaimToken,
        p_outcome: outcome,
        p_error_summary: errorSummary,
      },
    );

    if (confirmErr) {
      confirmFailures += 1;
      console.error(
        'storage_cleanup_confirm_failed',
        redactLogMeta({ queueId: row.queue_id, outcome, message: confirmErr.message }),
      );
      results.push({
        queue_id: row.queue_id,
        outcome,
        applied: false,
        confirm_error: 'CONFIRM_RPC_FAILED',
      });
      continue;
    }

    const payload = (confirmData && typeof confirmData === 'object' ? confirmData : null) as {
      applied?: boolean;
      stale?: boolean;
      already_completed?: boolean;
      final_status?: string;
    } | null;

    if (payload?.applied === true) {
      results.push({
        queue_id: row.queue_id,
        outcome,
        applied: true,
        final_status: payload.final_status,
      });
    } else if (payload?.stale === true) {
      console.warn('storage_cleanup_confirm_stale', redactLogMeta({ queueId: row.queue_id }));
      results.push({
        queue_id: row.queue_id,
        outcome,
        applied: false,
        stale: true,
      });
    } else if (payload?.already_completed === true) {
      results.push({
        queue_id: row.queue_id,
        outcome,
        applied: false,
        already_completed: true,
      });
    } else {
      confirmFailures += 1;
      console.error(
        'storage_cleanup_confirm_unexpected',
        redactLogMeta({ queueId: row.queue_id }),
      );
      results.push({
        queue_id: row.queue_id,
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
