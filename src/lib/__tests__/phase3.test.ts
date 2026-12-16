import { describe, expect, it } from 'vitest';
import { calculateSyllabusAnalytics, calculateUnitCompletionPct } from '../progress';
import {
  eligibilityCriteriaSchema,
  examPatternSchema,
  platformNotificationSchema,
  syllabusImportSchema,
  topicProgressUpdateSchema,
} from '../validation';

describe('Phase 3 validation schemas and syllabus progress analytics', () => {
  const validCycleId = '22222222-2222-4222-8222-222222222201';

  it('validates eligibilityCriteriaSchema and rejects invalid official URLs', () => {
    expect(
      eligibilityCriteriaSchema.safeParse({
        exam_cycle_id: validCycleId,
        criterion_type: 'jrf_age',
        title: 'JRF Age Limit (Awaiting 2027 Bulletin)',
        description: 'Official age limit cut-off awaits NTA 2027 notification.',
        official_source_url: 'https://ugcnet.nta.ac.in/',
        source_organization: 'NTA',
        last_verified_date: '2026-12-16',
        verification_status: 'pending_official_notification',
        content_status: 'published',
      }).success,
    ).toBe(true);

    expect(
      eligibilityCriteriaSchema.safeParse({
        exam_cycle_id: validCycleId,
        criterion_type: 'jrf_age',
        title: 'Invalid URL',
        description: 'Official age limit cut-off awaits NTA 2027 notification.',
        official_source_url: 'invalid-url',
        source_organization: 'NTA',
        last_verified_date: '2026-12-16',
        verification_status: 'pending_official_notification',
        content_status: 'draft',
      }).success,
    ).toBe(false);
  });

  it('validates examPatternSchema with pending blank numeric fields and enforces paper bounds', () => {
    expect(
      examPatternSchema.safeParse({
        exam_cycle_id: validCycleId,
        paper_number: 0,
        title: '2027 Pattern Pending Bulletin',
        exam_mode: 'To be confirmed',
        duration_minutes: '',
        question_count: '',
        max_marks: '',
        positive_mark: '',
        negative_marking_enabled: false,
        negative_mark_value: 0,
        marking_scheme_summary: 'Pending official 2027 NTA bulletin.',
        official_source_url: 'https://ugcnet.nta.ac.in/',
        source_organization: 'NTA',
        last_verified_date: '2026-12-16',
        verification_status: 'pending_official_notification',
        content_status: 'published',
      }).success,
    ).toBe(true);

    expect(
      examPatternSchema.safeParse({
        exam_cycle_id: validCycleId,
        paper_number: 5,
        title: 'Invalid Paper Number',
        exam_mode: 'CBT',
        marking_scheme_summary: 'Invalid',
        official_source_url: 'https://ugcnet.nta.ac.in/',
        source_organization: 'NTA',
        last_verified_date: '2026-12-16',
        verification_status: 'pending_official_notification',
        content_status: 'draft',
      }).success,
    ).toBe(false);
  });

  it('validates platformNotificationSchema, syllabusImportSchema, and topicProgressUpdateSchema', () => {
    expect(
      platformNotificationSchema.safeParse({
        title: '2027 Bulletin Tracker',
        message: 'Monitoring official NTA portal.',
        category: 'official_nta',
        verification_status: 'pending_official_notification',
        content_status: 'published',
        target_audience: 'all_students',
      }).success,
    ).toBe(true);

    expect(
      syllabusImportSchema.safeParse({
        units: [
          {
            unit_number: 1,
            title: 'Teaching Aptitude',
            topics: [{ title: 'Levels of Teaching', subtopics: [{ title: 'Memory Level' }] }],
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      topicProgressUpdateSchema.safeParse({
        status: 'completed',
        personal_notes: 'Revised key definitions',
        confidence_level: 5,
        is_weak_flagged: false,
      }).success,
    ).toBe(true);
  });

  it('computes deterministic syllabus analytics separating Paper 1 and Paper 2', () => {
    const summary = calculateSyllabusAnalytics([
      {
        topicId: 't1',
        unitId: 'u1',
        paperNumber: 1,
        title: 'Topic 1',
        status: 'completed',
        isWeakFlagged: false,
        completedAt: '2026-12-15T10:00:00Z',
        lastRevisedAt: null,
      },
      {
        topicId: 't2',
        unitId: 'u1',
        paperNumber: 1,
        title: 'Topic 2',
        status: 'not_started',
        isWeakFlagged: false,
        completedAt: null,
        lastRevisedAt: null,
      },
      {
        topicId: 't3',
        unitId: 'u2',
        paperNumber: 2,
        title: 'Topic 3',
        status: 'needs_revision',
        isWeakFlagged: true,
        completedAt: null,
        lastRevisedAt: '2026-12-15T12:00:00Z',
      },
    ]);

    expect(summary.paper1CompletionPct).toBe(50);
    expect(summary.paper2CompletionPct).toBe(50);
    expect(summary.overallSyllabusPct).toBe(50);
    expect(summary.completedTopics).toBe(1);
    expect(summary.pendingTopics).toBe(1);
    expect(summary.needsRevisionTopics).toBe(1);
    expect(summary.weakTopicsCount).toBe(1);
    expect(summary.recentlyCompleted).toHaveLength(1);
    expect(calculateUnitCompletionPct([{ status: 'completed' }, { status: 'in_progress' }])).toBe(
      75,
    );
  });
});
