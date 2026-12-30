#!/usr/bin/env node
// Signed internal worker dispatch client matching supabase/functions/_shared/workerAuth.ts
// (PROP-WRK-01 Rev 4 Sec 4.2 — 7-line UTF-8 LF HMAC-SHA256 canonical request).
// Invoked strictly by an external trusted scheduler (never browser JS or PostgreSQL).

import { createHash, createHmac, randomUUID } from 'node:crypto';

const TARGET_WORKERS = new Set(['auth-sync-worker', 'storage-cleanup-worker']);

async function main() {
  const workerName = process.argv[2] ?? '';
  if (!TARGET_WORKERS.has(workerName)) {
    throw new Error(`Unsupported worker target "${workerName}".`);
  }

  const supabaseUrl = (process.env.SUPABASE_URL ?? '').replace(/\/+$/, '');
  const keyVer = (process.env.ACTIVE_DISPATCH_KEY_VERSION ?? '').trim();
  const keysJson = process.env.NETPREP_INTERNAL_DISPATCH_HMAC_KEYS ?? '';

  if (!supabaseUrl || !keyVer || !keysJson) {
    throw new Error(
      'Missing required SUPABASE_URL, ACTIVE_DISPATCH_KEY_VERSION, or NETPREP_INTERNAL_DISPATCH_HMAC_KEYS.',
    );
  }

  const keyMap = JSON.parse(keysJson);
  const secret = keyMap?.[keyVer];
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error(`Dispatch HMAC key missing or < 32 chars for version "${keyVer}".`);
  }

  const endpointUrl = new URL(`${supabaseUrl}/functions/v1/${workerName}`);
  if (endpointUrl.search !== '') {
    throw new Error('Internal dispatch URL must contain zero query parameters.');
  }

  const rawBody = '{}';
  const bodySha256 = createHash('sha256').update(rawBody, 'utf8').digest('hex');
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomUUID().toLowerCase();

  const canonicalPreimage = [
    keyVer,
    'POST',
    endpointUrl.pathname,
    '',
    timestamp,
    nonce,
    bodySha256,
  ].join('\n');

  const signature = createHmac('sha256', secret)
    .update(canonicalPreimage, 'utf8')
    .digest('hex');

  const response = await fetch(endpointUrl.toString(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Netprep-Key-Version': keyVer,
      'X-Netprep-Timestamp': timestamp,
      'X-Netprep-Nonce': nonce,
      'X-Netprep-Signature': signature,
    },
    body: rawBody,
  });

  const payload = await response.json().catch(() => ({}));
  console.log(
    JSON.stringify({
      worker: workerName,
      status: response.status,
      processed: payload?.processed ?? 0,
      attempted: payload?.attempted ?? 0,
      stale: payload?.stale ?? 0,
      failed: payload?.failed ?? 0,
    }),
  );

  if (!response.ok || (typeof payload?.failed === 'number' && payload.failed > 0)) {
    throw new Error(`Worker dispatch "${workerName}" failed with status=${response.status}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
