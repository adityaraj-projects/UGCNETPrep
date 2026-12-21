export const DEFAULT_IN_CHUNK_SIZE = 100;
export const DEFAULT_IN_CONCURRENCY = 3;
export const DEFAULT_PAGE_SIZE = 200;
export const DEFAULT_MAX_PAGES = 100;
export const MAX_PAGINATED_ROWS = 20_000;

function createAbortError(message = 'Query operation aborted.'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

export async function runChunkedInQuery<T>(
  ids: readonly string[],
  fetcher: (chunk: string[], signal?: AbortSignal) => Promise<T[]>,
  options?: {
    chunkSize?: number;
    concurrency?: number;
    signal?: AbortSignal;
  },
): Promise<T[]> {
  const signal = options?.signal;
  if (signal?.aborted) {
    throw createAbortError('Chunked query aborted before execution.');
  }

  const chunkSize = Math.max(1, options?.chunkSize ?? DEFAULT_IN_CHUNK_SIZE);
  const concurrency = Math.max(1, options?.concurrency ?? DEFAULT_IN_CONCURRENCY);

  const uniqueIds: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    uniqueIds.push(id);
  }

  if (uniqueIds.length === 0) {
    return [];
  }

  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    chunks.push(uniqueIds.slice(i, i + chunkSize));
  }

  let cursor = 0;
  const resultsByChunk: T[][] = new Array(chunks.length);
  let abortError: Error | null = null;
  let firstWorkerError: unknown = null;

  const onAbort = () => {
    if (!abortError) {
      abortError = createAbortError('Chunked query aborted during execution.');
    }
  };

  signal?.addEventListener('abort', onAbort, { once: true });

  const workerCount = Math.min(concurrency, chunks.length);
  const workers: Promise<void>[] = [];

  for (let w = 0; w < workerCount; w += 1) {
    workers.push(
      (async () => {
        while (true) {
          if (signal?.aborted || abortError || firstWorkerError) {
            return;
          }
          const idx = cursor;
          cursor += 1;
          if (idx >= chunks.length) {
            return;
          }
          try {
            const rows = await fetcher(chunks[idx], signal);
            resultsByChunk[idx] = rows;
          } catch (err) {
            if (!firstWorkerError) {
              firstWorkerError = err;
            }
            return;
          }
        }
      })(),
    );
  }

  try {
    // Observe every active worker promise cleanly even when another fails or aborts.
    await Promise.allSettled(workers);
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }

  if (signal?.aborted || abortError) {
    throw abortError ?? createAbortError('Chunked query aborted.');
  }
  if (firstWorkerError) {
    throw firstWorkerError;
  }

  return resultsByChunk.flat();
}

export interface PaginatedPageResult<T> {
  rows: T[];
  count: number | null;
}

export async function fetchAllPaginatedRows<T>(
  fetchPage: (
    offset: number,
    limit: number,
    signal?: AbortSignal,
  ) => Promise<PaginatedPageResult<T>>,
  options?: {
    pageSize?: number;
    maxPages?: number;
    maxRows?: number;
    getRowIdentity?: (row: T) => string | null | undefined;
    signal?: AbortSignal;
  },
): Promise<T[]> {
  const signal = options?.signal;
  const pageSize = Math.max(1, options?.pageSize ?? DEFAULT_PAGE_SIZE);
  const maxPages = Math.max(1, options?.maxPages ?? DEFAULT_MAX_PAGES);
  const maxRows = Math.max(1, Math.min(MAX_PAGINATED_ROWS, options?.maxRows ?? MAX_PAGINATED_ROWS));
  const getRowIdentity =
    options?.getRowIdentity ??
    ((row: T) => {
      if (row && typeof row === 'object' && 'id' in row) {
        const val = (row as { id?: unknown }).id;
        return typeof val === 'string' && val.trim().length > 0 ? val : null;
      }
      return null;
    });

  const runSinglePass = async (): Promise<{ rows: T[]; snapshotDrift: boolean }> => {
    if (signal?.aborted) {
      throw createAbortError('Paginated fetch aborted before execution.');
    }

    const collected: T[] = [];
    const seenIds = new Set<string>();
    let expectedTotalCount: number | null = null;
    let offset = 0;

    for (let page = 0; page < maxPages; page += 1) {
      if (signal?.aborted) {
        throw createAbortError('Paginated fetch aborted between pages.');
      }

      const { rows, count } = await fetchPage(offset, pageSize, signal);

      // P70-R6-02: Unknown total count MUST fail closed.
      if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
        throw new Error('Pagination total count missing or invalid; failing closed.');
      }

      // P70-R6-04: Enforce explicit 20,000-row cap.
      if (count > maxRows) {
        throw new Error(
          `Dataset exceeds safe pagination ceiling (${count} > ${maxRows} rows).`,
        );
      }

      if (expectedTotalCount === null) {
        expectedTotalCount = count;
      } else if (count !== expectedTotalCount) {
        // P70-R6-03: Concurrent insertion/deletion shifted offset snapshot.
        return { rows: [], snapshotDrift: true };
      }

      // Zero-row dataset is valid ONLY at offset 0 with empty rows.
      if (expectedTotalCount === 0) {
        if (offset === 0 && rows.length === 0) {
          return { rows: [], snapshotDrift: false };
        }
        return { rows: [], snapshotDrift: true };
      }

      // P70-IR-02: A premature empty page before reaching expectedTotalCount is snapshot drift.
      if (rows.length === 0 && collected.length < expectedTotalCount) {
        return { rows: [], snapshotDrift: true };
      }

      for (const row of rows) {
        const rawId = getRowIdentity(row);
        if (typeof rawId !== 'string' || rawId.trim().length === 0) {
          // P70-IR-02: Missing or invalid row identity must fail closed and never bypass validation.
          throw new Error('Paginated row is missing a valid identity; failing closed.');
        }
        if (seenIds.has(rawId)) {
          // Duplicate identity within a page or across offset pages indicates snapshot drift / duplicate projection.
          return { rows: [], snapshotDrift: true };
        }
        seenIds.add(rawId);
        collected.push(row);
      }

      if (collected.length > maxRows) {
        throw new Error(
          `Paginated response exceeded safe ceiling (${collected.length} > ${maxRows} rows).`,
        );
      }

      if (collected.length > expectedTotalCount) {
        return { rows: [], snapshotDrift: true };
      }

      // P70-IR-02: Return complete ONLY when both collected row count and unique identity count strictly equal expectedTotalCount.
      if (collected.length === expectedTotalCount) {
        if (seenIds.size !== expectedTotalCount) {
          return { rows: [], snapshotDrift: true };
        }
        return { rows: collected, snapshotDrift: false };
      }

      // P70-IR-02: Short intermediate page before expectedTotalCount is reached indicates drift.
      if (rows.length < pageSize) {
        return { rows: [], snapshotDrift: true };
      }

      offset += rows.length;
    }

    throw new Error(`Pagination exceeded maximum safe page limit (${maxPages} pages).`);
  };

  // Initial pass + at most one clean restart on snapshot drift (P70-R6-03).
  const firstAttempt = await runSinglePass();
  if (!firstAttempt.snapshotDrift) {
    return firstAttempt.rows;
  }

  const secondAttempt = await runSinglePass();
  if (secondAttempt.snapshotDrift) {
    throw new Error('Paginated dataset shifted across retry; failing closed.');
  }
  return secondAttempt.rows;
}
