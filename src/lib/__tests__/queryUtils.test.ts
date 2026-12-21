import { describe, expect, it, vi } from 'vitest';
import { fetchAllPaginatedRows, runChunkedInQuery } from '../supabase/queryUtils';

describe('queryUtils (Phase 7.0 chunking, pagination, fail-closed & abort guards)', () => {
  it('runChunkedInQuery deduplicates IDs, chunks safely, and preserves chunk output order', async () => {
    const calls: string[][] = [];
    const results = await runChunkedInQuery(
      ['a', 'b', 'a', 'c', 'd', 'e', 'c'],
      async (chunk) => {
        calls.push(chunk);
        return chunk.map((id) => ({ id }));
      },
      { chunkSize: 2, concurrency: 2 },
    );

    expect(calls).toEqual([['a', 'b'], ['c', 'd'], ['e']]);
    expect(results.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('R5-09: runChunkedInQuery immediately rejects on already-aborted signal without invoking fetcher', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetcher = vi.fn(async (chunk: string[]) => chunk);

    await expect(
      runChunkedInQuery(['id-1', 'id-2'], fetcher, { signal: controller.signal }),
    ).rejects.toThrow(/aborted/i);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('R5-09: runChunkedInQuery stops queued chunks when aborted mid-execution', async () => {
    const controller = new AbortController();
    const fetcher = vi.fn(async (chunk: string[]) => {
      controller.abort();
      return chunk;
    });

    await expect(
      runChunkedInQuery(['1', '2', '3', '4', '5', '6'], fetcher, {
        chunkSize: 2,
        concurrency: 1,
        signal: controller.signal,
      }),
    ).rejects.toThrow(/aborted/i);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('P70-R6-02: fetchAllPaginatedRows fails closed when total count is null', async () => {
    await expect(
      fetchAllPaginatedRows(async () => ({
        rows: [{ id: 'n1' }],
        count: null,
      })),
    ).rejects.toThrow(/total count missing/i);
  });

  it('P70-R6-04: fetchAllPaginatedRows enforces explicit 20,000-row cap', async () => {
    await expect(
      fetchAllPaginatedRows(async () => ({
        rows: [{ id: 'n1' }],
        count: 20_001,
      })),
    ).rejects.toThrow(/exceeds safe pagination ceiling/i);
  });

  it('P70-R6-03: fetchAllPaginatedRows performs one clean restart on count drift or duplicate row IDs, then fails closed if drift persists', async () => {
    let attempt = 0;
    const recovered = await fetchAllPaginatedRows(
      async (offset) => {
        if (attempt === 0 && offset === 2) {
          attempt += 1;
          return { rows: [{ id: '3' }], count: 4 }; // shifted from 3 -> 4
        }
        if (attempt === 0) {
          return { rows: [{ id: '1' }, { id: '2' }], count: 3 };
        }
        // Clean retry with stable count = 4
        return offset === 0
          ? { rows: [{ id: '0' }, { id: '1' }], count: 4 }
          : { rows: [{ id: '2' }, { id: '3' }], count: 4 };
      },
      { pageSize: 2 },
    );
    expect(recovered.map((r) => r.id)).toEqual(['0', '1', '2', '3']);

    // Persistent drift fails closed after 1 retry
    await expect(
      fetchAllPaginatedRows(
        async (offset) =>
          offset === 0
            ? { rows: [{ id: '1' }], count: 2 }
            : { rows: [{ id: '1' }], count: 2 }, // duplicate row across offset pages
        { pageSize: 1 },
      ),
    ).rejects.toThrow(/shifted across retry/i);
  });

  it('P70-IR-02: handles zero-row dataset, short intermediate page, premature empty page, and exact 20,000 ceiling cleanly', async () => {
    // 1. Zero-row dataset
    const empty = await fetchAllPaginatedRows(async () => ({ rows: [], count: 0 }), {
      pageSize: 200,
    });
    expect(empty).toEqual([]);

    // 2. Short intermediate page recovers cleanly on single bounded restart
    let shortAttempts = 0;
    const recoveredShort = await fetchAllPaginatedRows(
      async (offset) => {
        if (offset === 0 && shortAttempts === 0) {
          shortAttempts += 1;
          return { rows: [{ id: '1' }], count: 3 }; // short page (< pageSize 2) before expected count 3
        }
        if (offset === 0) {
          return { rows: [{ id: '1' }, { id: '2' }], count: 3 };
        }
        return { rows: [{ id: '3' }], count: 3 };
      },
      { pageSize: 2 },
    );
    expect(recoveredShort.map((r) => r.id)).toEqual(['1', '2', '3']);

    // 3. Persistent short intermediate page fails closed after 1 bounded restart
    await expect(
      fetchAllPaginatedRows(
        async () => ({ rows: [{ id: 'only-one' }], count: 5 }),
        { pageSize: 3 },
      ),
    ).rejects.toThrow(/shifted across retry/i);

    // 4. Premature empty page before expected total fails closed after 1 bounded restart
    await expect(
      fetchAllPaginatedRows(
        async (offset) =>
          offset === 0
            ? { rows: [{ id: '1' }, { id: '2' }], count: 4 }
            : { rows: [], count: 4 },
        { pageSize: 2 },
      ),
    ).rejects.toThrow(/shifted across retry/i);

    // 5. Exact 20,000-row ceiling succeeds (100 pages x 200 rows)
    let calls = 0;
    const fullCap = await fetchAllPaginatedRows(
      async (offset, limit) => {
        calls += 1;
        const rows = Array.from({ length: Math.min(limit, 20_000 - offset) }, (_, i) => ({
          id: `row-${offset + i}`,
        }));
        return { rows, count: 20_000 };
      },
      { pageSize: 200, maxPages: 100 },
    );
    expect(calls).toBe(100);
    expect(fullCap).toHaveLength(20_000);
  });

  it('P70-IR-02 strict identity: rejects when all rows or any single row has missing/invalid identity', async () => {
    // 1. All rows missing identity (must NOT fail open via seenIds.size === 0)
    await expect(
      fetchAllPaginatedRows(
        async () => ({
          rows: [{ label: 'a' }, { label: 'b' }],
          count: 2,
        }),
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/missing a valid identity/i);

    // 2. All rows have empty/whitespace or custom-null identities
    await expect(
      fetchAllPaginatedRows(
        async () => ({
          rows: [{ id: '' }, { id: '   ' }],
          count: 2,
        }),
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/missing a valid identity/i);

    await expect(
      fetchAllPaginatedRows(
        async () => ({
          rows: [{ question_id: undefined as unknown as string }, { question_id: '' }],
          count: 2,
        }),
        {
          pageSize: 10,
          getRowIdentity: (row) => row.question_id,
        },
      ),
    ).rejects.toThrow(/missing a valid identity/i);

    // 3. One row on a later page missing its identity fails closed without returning partial data
    await expect(
      fetchAllPaginatedRows(
        async (offset) =>
          offset === 0
            ? { rows: [{ id: 'r1' }, { id: 'r2' }], count: 3 }
            : { rows: [{ id: '' }], count: 3 },
        { pageSize: 2 },
      ),
    ).rejects.toThrow(/missing a valid identity/i);
  });

  it('P70-IR-02 strict identity: rejects duplicate identities, empty results for non-zero count, and verifies custom getRowIdentity + bounded restart', async () => {
    // 1. Duplicate identities within the same page trigger bounded restart and fail closed if persistent
    let intraPageCalls = 0;
    await expect(
      fetchAllPaginatedRows(
        async () => {
          intraPageCalls += 1;
          return {
            rows: [{ id: 'dup-1' }, { id: 'dup-1' }],
            count: 2,
          };
        },
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/shifted across retry/i);
    expect(intraPageCalls).toBe(2);

    // 2. Empty page at offset 0 with non-zero expected count retries once then fails closed
    let emptyNonZeroCalls = 0;
    await expect(
      fetchAllPaginatedRows(
        async () => {
          emptyNonZeroCalls += 1;
          return { rows: [], count: 4 };
        },
        { pageSize: 10 },
      ),
    ).rejects.toThrow(/shifted across retry/i);
    expect(emptyNonZeroCalls).toBe(2);

    // 3. Transient offset-shift duplicate recovers cleanly on the single bounded restart
    let driftPass = 0;
    const recoveredWithCustomId = await fetchAllPaginatedRows(
      async (offset) => {
        if (driftPass === 0 && offset === 0) {
          return { rows: [{ question_id: 'q1' }, { question_id: 'q2' }], count: 3 };
        }
        if (driftPass === 0 && offset === 2) {
          driftPass += 1;
          return { rows: [{ question_id: 'q2' }], count: 3 }; // shifted duplicate q2
        }
        // Clean retry pass
        return offset === 0
          ? { rows: [{ question_id: 'q1' }, { question_id: 'q2' }], count: 3 }
          : { rows: [{ question_id: 'q3' }], count: 3 };
      },
      {
        pageSize: 2,
        getRowIdentity: (row) => row.question_id,
      },
    );
    expect(recoveredWithCustomId.map((r) => r.question_id)).toEqual(['q1', 'q2', 'q3']);
  });
});
