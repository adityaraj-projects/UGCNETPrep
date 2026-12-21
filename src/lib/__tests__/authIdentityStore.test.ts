import { describe, expect, it, vi } from 'vitest';
import {
  AuthAbortError,
  AuthTimeoutError,
  createAuthIdentityCoordinator,
  withBoundedAuthTimeout,
} from '../authIdentityStore';

describe('AuthIdentityCoordinator & withBoundedAuthTimeout (Phase 7.0)', () => {
  it('T0 & R7-01: commits unauthenticated restore without bumping generation/epoch and stays idempotent', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
    expect(coord.getSnapshot().authLoading).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(true);

    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
    const afterFirst = coord.getSnapshot();
    expect(afterFirst.authLoading).toBe(false);
    expect(afterFirst.currentIdentityKey).toBe('unknown');
    expect(afterFirst.settledIdentityKey).toBe('unknown');
    expect(afterFirst.authGeneration).toBe(0);
    expect(afterFirst.mutationEpoch).toBe(0);
    expect(afterFirst.barrierCommittedForGen).toBe(0);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // Idempotent repeat call keeps same snapshot counters
    coord.commitUnauthenticatedRestore({ hasDemoSession: false });
    expect(coord.getSnapshot().authGeneration).toBe(0);
    expect(coord.getSnapshot().mutationEpoch).toBe(0);
  });

  it('T3: locks barrier across rapid A -> B -> A and A -> logout -> A until latest UI generation commits', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });

    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // Rapid switch A -> B -> A before React commits B
    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
    const genA2 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');

    // Even though identity key is back to live:user-a, barrier remains locked until genA2 settles + commits!
    expect(coord.getSnapshot().currentIdentityKey).toBe('live:user-a');
    expect(coord.isAuthBarrierLocked()).toBe(true);

    // Stale commit from genB is rejected
    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(false);
    expect(coord.commitAuthenticatedUser('user-b', genA2.mutationEpoch)).toBe(false);
    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(false);
    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(false);

    // Even after genA2 profile commits and cache settles, delayed React UI commit still locks barrier
    expect(coord.commitAuthenticatedUser('user-a', genA2.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA2.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(true);

    // Once useLayoutEffect marks genA2 committed in DOM, barrier unlocks
    expect(coord.markBarrierUiCommitted(genA2.authGeneration)).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // A -> logout -> A
    coord.beginAuthTransitionEpoch('unknown', null);
    expect(coord.isAuthBarrierLocked()).toBe(true);
    const genA3 = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
    expect(coord.commitAuthenticatedUser('user-a', genA3.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA3.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.markBarrierUiCommitted(genA3.authGeneration)).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(false);
  });

  it('R7-02 & P70-R8-01: keeps same-user TOKEN_REFRESHED lightweight and handles conflicting boot TOKEN_REFRESHED vs restoreSession', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });

    // Boot-time TOKEN_REFRESHED for user B before restoreSession completes
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('recorded_boot');
    expect(coord.getSnapshot().bootTokenRefreshedUserId).toBe('user-b');

    // restoreSession returns conflicting stale A -> begins reconciliation for B
    const recon = coord.beginBootConflictReconciliation('user-b');
    expect(coord.getSnapshot().inFlightBootReconciliation).toEqual({
      userId: 'user-b',
      reconEpoch: recon.reconEpoch,
    });

    // Commit B cleanly
    expect(coord.commitAuthenticatedUser('user-b', recon.reconEpoch)).toBe(true);
    expect(coord.markTransitionSettled(recon.authGeneration, 'live:user-b')).toBe(true);
    expect(coord.markBarrierUiCommitted(recon.authGeneration)).toBe(true);

    // Same-user TOKEN_REFRESHED for B does NOT advance generation/epoch or lock barrier
    const prevGen = coord.getSnapshot().authGeneration;
    const prevEpoch = coord.getSnapshot().mutationEpoch;
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
    expect(coord.getSnapshot().authGeneration).toBe(prevGen);
    expect(coord.getSnapshot().mutationEpoch).toBe(prevEpoch);
    expect(coord.isAuthBarrierLocked()).toBe(false);
  });

  it('P70-R9-01 failClosedBootOperation clears in-flight reconciliation and locks to unavailable without overwriting newer epoch', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });
    const recon = coord.beginBootConflictReconciliation('user-b');

    // Stale epoch cannot fail-close
    expect(coord.failClosedBootOperation(recon.reconEpoch - 1)).toBe(false);

    // Active recon epoch transitions cleanly to unavailable
    expect(coord.failClosedBootOperation(recon.reconEpoch)).toBe(true);
    expect(coord.getSnapshot().currentIdentityKey).toBe('unavailable');
    expect(coord.getSnapshot().authLoading).toBe(false);
    expect(coord.getSnapshot().inFlightBootReconciliation).toBeNull();
  });

  it('P70-R10-01 & P70-R10-02: withBoundedAuthTimeout handles already-aborted signal, sync throw, async rejection, and timeout uniformly', async () => {
    // 1. Already aborted signal never calls lazy operation
    const preAborted = new AbortController();
    preAborted.abort();
    const neverCalled = vi.fn(async () => 'ok');
    await expect(
      withBoundedAuthTimeout('getCurrentSession', neverCalled, 100, preAborted.signal),
    ).rejects.toBeInstanceOf(AuthAbortError);
    expect(neverCalled).not.toHaveBeenCalled();

    // 2. Synchronous throw inside lazy callback converts to rejected promise cleanly
    await expect(
      withBoundedAuthTimeout(
        'syncThrowOp',
        () => {
          throw new Error('sync boom');
        },
        100,
      ),
    ).rejects.toThrow('sync boom');

    // 3. Async rejection
    await expect(
      withBoundedAuthTimeout(
        'asyncRejectOp',
        async () => {
          throw new Error('async boom');
        },
        100,
      ),
    ).rejects.toThrow('async boom');

    // 4. Timeout
    await expect(
      withBoundedAuthTimeout('hangingOp', () => new Promise(() => {}), 25),
    ).rejects.toBeInstanceOf(AuthTimeoutError);

    // 5. Mid-flight abort
    const midAbort = new AbortController();
    const pending = withBoundedAuthTimeout('midAbortOp', () => new Promise(() => {}), 5000, midAbort.signal);
    midAbort.abort();
    await expect(pending).rejects.toBeInstanceOf(AuthAbortError);
  });

  it('P70-IR-01: enforces synchronous barrier and epoch guards on queries, mutations, late async results & boot aborts', async () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });

    const bootController = new AbortController();
    coord.registerBootAbortController(bootController);

    // Query/mutation rejected synchronously while barrier is locked
    const blockedFetcher = vi.fn(async () => 'secret');
    const epoch0 = coord.getMutationEpoch();
    await expect(coord.runBarrierGuardedQuery('user-a', epoch0, blockedFetcher)).rejects.toBeInstanceOf(
      AuthAbortError,
    );
    expect(blockedFetcher).not.toHaveBeenCalled();
    expect(coord.canDispatchProtectedMutation('user-a', epoch0)).toBe(false);

    // Transition to User A -> settle -> unlock
    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
    expect(bootController.signal.aborted).toBe(true);
    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);
    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(true);

    // Simulate in-flight async work started by User A before switching to User B (before React rerenders!)
    let resolveUserAFetch!: (val: string) => void;
    const stalePromise = coord.runBarrierGuardedQuery(
      'user-a',
      genA.mutationEpoch,
      () =>
        new Promise<string>((resolve) => {
          resolveUserAFetch = resolve;
        }),
    );

    // Sign-out followed by User B sign-in synchronously before User A's response resolves
    coord.beginAuthTransitionEpoch('unknown', null);
    const genB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
    expect(coord.commitAuthenticatedUser('user-b', genB.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genB.authGeneration, 'live:user-b')).toBe(true);
    expect(coord.markBarrierUiCommitted(genB.authGeneration)).toBe(true);

    // Old User A handler/mutation epoch cannot dispatch under User B
    expect(coord.canDispatchProtectedMutation('user-a', genA.mutationEpoch)).toBe(false);

    // Late resolution for User A must reject rather than commit under User B
    resolveUserAFetch('stale-user-a-data');
    await expect(stalePromise).rejects.toBeInstanceOf(AuthAbortError);
  });

  it('P70-IR-01 follow-up: distinguishes pending/settled/boot TOKEN_REFRESHED users and enforces expected user identity on commitAuthenticatedUser', () => {
    const coord = createAuthIdentityCoordinator();
    coord.initialize({ isSupabaseConfigured: true, hasDemoSession: false });

    // Mismatched user cannot commit in uninitialized / unknown state even using current epoch
    expect(coord.commitAuthenticatedUser('user-a', coord.getSnapshot().mutationEpoch)).toBe(false);

    // 1. Initial boot with no pending user, then TOKEN_REFRESHED arrives for B -> 'recorded_boot', reconciles cleanly
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('recorded_boot');
    expect(coord.getSnapshot().bootTokenRefreshedUserId).toBe('user-b');
    const reconB = coord.beginBootConflictReconciliation('user-b');
    const reconAbort = new AbortController();
    coord.registerBootAbortController(reconAbort);

    // 2. B is pending (recon in flight), then TOKEN_REFRESHED arrives for B -> 'same_user', no generation/epoch bump
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
    expect(coord.getSnapshot().authGeneration).toBe(reconB.authGeneration);
    expect(coord.getSnapshot().mutationEpoch).toBe(reconB.mutationEpoch);
    expect(reconAbort.signal.aborted).toBe(false);

    // 3. B is pending (currentLiveUserId === null, pendingAuthUserId === 'user-b'), then TOKEN_REFRESHED arrives for C
    //    -> must abort B's controller, advance generation/epoch, switch pending to C, and reject B's old commit
    expect(coord.recordBootTokenRefreshed('user-c')).toBe('switched_user');
    const afterC = coord.getSnapshot();
    expect(reconAbort.signal.aborted).toBe(true);
    expect(afterC.authGeneration).toBe(reconB.authGeneration + 1);
    expect(afterC.mutationEpoch).toBe(reconB.mutationEpoch + 1);
    expect(afterC.currentIdentityKey).toBe('live:user-c');
    expect(afterC.pendingAuthUserId).toBe('user-c');
    expect(afterC.inFlightBootReconciliation).toBeNull();
    expect(coord.isAuthBarrierLocked()).toBe(true);

    // B's old commit (old epoch) AND mismatched user commit using C's current epoch are BOTH rejected
    expect(coord.commitAuthenticatedUser('user-b', reconB.mutationEpoch)).toBe(false);
    expect(coord.commitAuthenticatedUser('user-b', afterC.mutationEpoch)).toBe(false);
    expect(coord.commitAuthenticatedUser('user-a', afterC.mutationEpoch)).toBe(false);

    // Same-pending B check also holds when B enters pending via beginAuthTransitionEpoch (without recon)
    const pendingB = coord.beginAuthTransitionEpoch('live:user-b', 'user-b');
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('same_user');
    expect(coord.getSnapshot().authGeneration).toBe(pendingB.authGeneration);
    expect(coord.getSnapshot().mutationEpoch).toBe(pendingB.mutationEpoch);

    // Pending B interrupted by TOKEN_REFRESHED(C) advances epoch and rejects B's stale commit & C's mismatched user commit
    expect(coord.recordBootTokenRefreshed('user-c')).toBe('switched_user');
    const switchedC = coord.getSnapshot();
    expect(switchedC.authGeneration).toBe(pendingB.authGeneration + 1);
    expect(switchedC.mutationEpoch).toBe(pendingB.mutationEpoch + 1);
    expect(coord.commitAuthenticatedUser('user-b', pendingB.mutationEpoch)).toBe(false);
    expect(coord.commitAuthenticatedUser('user-b', switchedC.mutationEpoch)).toBe(false);

    // Commit C cleanly -> settle -> unlock
    expect(coord.commitAuthenticatedUser('user-c', switchedC.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(switchedC.authGeneration, 'live:user-c')).toBe(true);
    expect(coord.markBarrierUiCommitted(switchedC.authGeneration)).toBe(true);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // 4. Transition cleanly to A, settle A, then TOKEN_REFRESHED arrives for A -> lightweight 'same_user'
    const genA = coord.beginAuthTransitionEpoch('live:user-a', 'user-a');
    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
    expect(coord.markTransitionSettled(genA.authGeneration, 'live:user-a')).toBe(true);
    expect(coord.markBarrierUiCommitted(genA.authGeneration)).toBe(true);

    expect(coord.recordBootTokenRefreshed('user-a')).toBe('same_user');
    expect(coord.getSnapshot().authGeneration).toBe(genA.authGeneration);
    expect(coord.getSnapshot().mutationEpoch).toBe(genA.mutationEpoch);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // 5. Legitimate same-user USER_UPDATED (currentLiveUserId === 'user-a', pendingAuthUserId === null) commits at current epoch
    expect(coord.commitAuthenticatedUser('user-a', genA.mutationEpoch)).toBe(true);
    // Mismatched user still cannot commit with A's settled epoch
    expect(coord.commitAuthenticatedUser('user-b', genA.mutationEpoch)).toBe(false);
    expect(coord.isAuthBarrierLocked()).toBe(false);

    // 6. Settled A receives TOKEN_REFRESHED for B -> switches to B and rejects A commit under B's epoch
    expect(coord.recordBootTokenRefreshed('user-b')).toBe('switched_user');
    const switchedB = coord.getSnapshot();
    expect(switchedB.authGeneration).toBe(genA.authGeneration + 1);
    expect(switchedB.pendingAuthUserId).toBe('user-b');
    expect(coord.commitAuthenticatedUser('user-a', switchedB.mutationEpoch)).toBe(false);
    expect(coord.isAuthBarrierLocked()).toBe(true);
  });
});
