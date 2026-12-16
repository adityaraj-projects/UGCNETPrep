import type { SubmittedResponsePayload } from './questionEvaluation';

export interface LocalDraftEntry {
  answer: SubmittedResponsePayload;
  isAnswered: boolean;
  isMarkedForReview: boolean;
  seq: number;
  updatedAt: number;
  synced: boolean;
}

export function readLocalDrafts(storageKey: string): Record<string, LocalDraftEntry> {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalDraftEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeLocalDraftEntry(
  storageKey: string,
  questionId: string,
  entry: LocalDraftEntry,
): void {
  try {
    const existing = readLocalDrafts(storageKey);
    existing[questionId] = entry;
    window.localStorage.setItem(storageKey, JSON.stringify(existing));
  } catch {
    // Ignore storage quota exceptions
  }
}

/**
 * Marks a draft synced ONLY if no newer local edit sequence has been recorded while the network request was in flight.
 * Prevents older network responses from erasing or overriding newer student edits (ISSUE-8).
 */
export function markLocalDraftSynced(
  storageKey: string,
  questionId: string,
  syncedSeq: number,
): boolean {
  try {
    const existing = readLocalDrafts(storageKey);
    const current = existing[questionId];
    if (!current || current.seq !== syncedSeq) {
      return false;
    }
    existing[questionId] = { ...current, synced: true };
    window.localStorage.setItem(storageKey, JSON.stringify(existing));
    return true;
  } catch {
    return false;
  }
}

export function getUnsyncedLocalDrafts(
  storageKey: string,
): Array<{ questionId: string; entry: LocalDraftEntry }> {
  const all = readLocalDrafts(storageKey);
  return Object.entries(all)
    .filter(([, entry]) => entry && !entry.synced)
    .map(([questionId, entry]) => ({ questionId, entry }));
}

export function clearLocalDrafts(storageKey: string): void {
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Distinguishes transient connectivity issues from deterministic server rejections
 * (e.g. timed session expired, access denied, invalid state).
 */
export function isTransientNetworkError(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes('network') ||
    m.includes('failed to fetch') ||
    m.includes('fetch') ||
    m.includes('timeout') ||
    m.includes('offline') ||
    m.includes('load failed') ||
    m.includes('err_internet')
  );
}
