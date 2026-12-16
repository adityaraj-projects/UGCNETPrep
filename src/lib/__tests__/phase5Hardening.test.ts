import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearLocalDrafts,
  getUnsyncedLocalDrafts,
  isTransientNetworkError,
  markLocalDraftSynced,
  readLocalDrafts,
  writeLocalDraftEntry,
} from '../practiceDraftSync';
import { parseAndValidateBankBulk } from '../pyqImport';
import { evaluateQuestionResponse } from '../questionEvaluation';

describe('Phase 5 Hardening: Evaluation Parity, Boundaries & Numeric Safety (ISSUE-4, 5, 6, 7)', () => {
  it('ISSUE-4: trims and uppercases labels, pairs, and sequence fallback uniformly', () => {
    const seqFallback = evaluateQuestionResponse(
      {
        questionType: 'sequence_ordering',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [' C ', 'a', 'B'],
        structuredAnswer: {},
      },
      { sequence: ['c', ' A ', 'b '] },
    );
    expect(seqFallback).toMatchObject({ isCorrect: true, marksAwarded: 2 });

    const trimmedPairs = evaluateQuestionResponse(
      {
        questionType: 'match_following',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: { pairs: { ' a ': ' i ', B: 'ii' } },
      },
      { pairs: { A: 'I', ' b': 'II ' } },
    );
    expect(trimmedPairs).toMatchObject({ isCorrect: true, marksAwarded: 2 });
  });

  it('ISSUE-5: rejects missing or empty authoritative answer keys cleanly', () => {
    const missingSingle = evaluateQuestionResponse(
      {
        questionType: 'single_correct',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: {},
      },
      { selected_labels: [] },
    );
    expect(missingSingle).toMatchObject({ isCorrect: false, marksAwarded: 0 });

    const missingMatch = evaluateQuestionResponse(
      {
        questionType: 'match_following',
        marks: 2,
        negativeMarks: 0.5,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0,
        correctOptionLabels: [],
        structuredAnswer: { pairs: {} },
      },
      { pairs: {} },
    );
    expect(missingMatch).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });
  });

  it('ISSUE-6: handles malformed strings, NaN, Infinity, and overflow numbers safely', () => {
    const cfg = {
      questionType: 'numerical' as const,
      marks: 2,
      negativeMarks: 0.5,
      evaluationMode: 'all_or_nothing' as const,
      numericalTolerance: 0.1,
      correctOptionLabels: [],
      structuredAnswer: { value: 12.5 },
    };

    for (const bad of ['abc', 'NaN', 'Infinity', '-Infinity', '1e30', '12..5', '', null]) {
      const res = evaluateQuestionResponse(cfg, { value: bad });
      expect(res).toMatchObject({ isCorrect: false, marksAwarded: -0.5 });
    }
  });

  it('ISSUE-7: matches PostgreSQL decimal arithmetic across IEEE-754 boundary limits', () => {
    // 1.3 - 1.1 in IEEE-754 float is 0.20000000000000018 > 0.2! Scaled decimal must pass.
    const ieeeBoundary = evaluateQuestionResponse(
      {
        questionType: 'numerical',
        marks: 2,
        negativeMarks: 0,
        evaluationMode: 'all_or_nothing',
        numericalTolerance: 0.2,
        correctOptionLabels: [],
        structuredAnswer: { value: 1.1 },
      },
      { value: 1.3 },
    );
    expect(ieeeBoundary).toMatchObject({ isCorrect: true, marksAwarded: 2 });
  });
});

describe('Phase 5 Hardening: Autosave Draft Sync & Generalized Bulk Import (ISSUE-8, 13)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('ISSUE-8: prevents stale RPC resolutions from clearing newer edits and preserves unsynced drafts', () => {
    const key = 'netprep_practice_draft_sess-test';

    writeLocalDraftEntry(key, 'q1', {
      answer: { selected_labels: ['A'] },
      isAnswered: true,
      isMarkedForReview: false,
      seq: 1,
      updatedAt: 1000,
      synced: false,
    });
    writeLocalDraftEntry(key, 'q2', {
      answer: { selected_labels: ['B'] },
      isAnswered: true,
      isMarkedForReview: true,
      seq: 1,
      updatedAt: 1005,
      synced: false,
    });

    // Student changes q1 quickly before seq=1 RPC returns
    writeLocalDraftEntry(key, 'q1', {
      answer: { selected_labels: ['C'] },
      isAnswered: true,
      isMarkedForReview: false,
      seq: 2,
      updatedAt: 1010,
      synced: false,
    });

    // Older RPC seq=1 returns -> must NOT mark q1 synced!
    const oldCleared = markLocalDraftSynced(key, 'q1', 1);
    expect(oldCleared).toBe(false);
    expect(getUnsyncedLocalDrafts(key).map((d) => d.questionId)).toEqual(['q1', 'q2']);

    // Newer RPC seq=2 returns -> marks q1 synced while q2 stays queued
    const newCleared = markLocalDraftSynced(key, 'q1', 2);
    expect(newCleared).toBe(true);
    expect(getUnsyncedLocalDrafts(key).map((d) => d.questionId)).toEqual(['q2']);
    expect(readLocalDrafts(key).q1.answer).toEqual({ selected_labels: ['C'] });

    clearLocalDrafts(key);
    expect(getUnsyncedLocalDrafts(key)).toEqual([]);

    expect(isTransientNetworkError('TypeError: Failed to fetch')).toBe(true);
    expect(isTransientNetworkError('Timed practice session has expired')).toBe(false);
  });

  it('ISSUE-13: bulk import validates non-PYQ questions without hardcoded 2024 year & detects cross-year duplicates', () => {
    const existing = new Set(['what is construct validity in research?']);
    const payload = JSON.stringify([
      {
        stem: 'What is construct validity in research?',
        question_type: 'single_correct',
        exam_year: 2026,
        difficulty_level: 'advanced_jrf',
        options: [
          { option_label: 'A', option_text: 'Measure matches theoretical construct' },
          { option_label: 'B', option_text: 'Sample size sufficiency' },
        ],
        correct_option_labels: ['A'],
      },
      {
        stem: 'General verified practice item without an exam_year field',
        question_type: 'multiple_correct',
        difficulty_level: 'advanced_jrf',
        evaluation_mode: 'partial_credit',
        options: [
          { option_label: 'A', option_text: 'Snowball sampling' },
          { option_label: 'B', option_text: 'Purposive sampling' },
          { option_label: 'C', option_text: 'Simple random sampling' },
        ],
        correct_option_labels: ['A', 'B'],
      },
    ]);

    const res = parseAndValidateBankBulk({
      rawText: payload,
      format: 'json',
      sourceType: 'verified_practice',
      existingStemKeys: existing,
    });

    expect(res.parseError).toBeNull();
    expect(res.rows[0].status).toBe('duplicate');
    expect(res.rows[1].status).toBe('valid');
    expect(res.rows[1].parsed?.difficulty_level).toBe('advanced_jrf');
  });
});
