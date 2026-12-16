import { describe, expect, it } from 'vitest';
import {
  examCycleSchema,
  examInformationSchema,
  examNotificationSchema,
  examSubjectSchema,
  officialSourceSchema,
  resetPasswordSchema,
  syllabusPaperSchema,
  syllabusSubtopicSchema,
  syllabusTopicSchema,
  syllabusUnitSchema,
} from '../validation';

describe('Phase 2 Zod validation schemas', () => {
  it('validates officialSourceSchema and rejects non-URL strings', () => {
    const valid = officialSourceSchema.safeParse({
      organization: 'NTA',
      title: 'UGC NET Portal',
      url: 'https://ugcnet.nta.ac.in/',
      document_type: 'Portal',
      notes: '',
    });
    expect(valid.success).toBe(true);

    const invalid = officialSourceSchema.safeParse({
      organization: 'NTA',
      title: 'UGC NET Portal',
      url: 'not-a-valid-url',
      document_type: 'Portal',
    });
    expect(invalid.success).toBe(false);
  });

  it('validates examCycleSchema, examInformationSchema, and examNotificationSchema', () => {
    const cycleId = '22222222-2222-4222-8222-222222222201';

    expect(
      examCycleSchema.safeParse({
        code: 'UGC-NET-2027',
        name: 'UGC NET & JRF 2027',
        exam_year: 2027,
        status: 'published',
        verification_status: 'pending_official_notification',
        is_dates_confirmed: false,
      }).success,
    ).toBe(true);

    expect(
      examInformationSchema.safeParse({
        exam_cycle_id: cycleId,
        category: 'overview',
        title: '2027 Overview',
        description: 'Official NTA bulletin awaited for 2027 cycle.',
        official_source_url: 'https://ugcnet.nta.ac.in/',
        source_organization: 'NTA',
        last_verified_date: '2026-12-16',
        verification_status: 'pending_official_notification',
        content_status: 'published',
      }).success,
    ).toBe(true);

    expect(
      examNotificationSchema.safeParse({
        exam_cycle_id: cycleId,
        title: 'Bulletin Tracker',
        summary: 'Monitoring official NTA portal for 2027 notice.',
        category: 'official_nta',
        last_verified_date: '2026-12-16',
        verification_status: 'pending_official_notification',
        content_status: 'published',
      }).success,
    ).toBe(true);
  });

  it('validates syllabus hierarchy schemas and enforces paper number 1 or 2', () => {
    const uuid = '33333333-3333-4333-8333-333333333301';

    expect(
      examSubjectSchema.safeParse({
        subject_code: 'P2-CS',
        name: 'Computer Science',
        paper_number: 3,
        status: 'draft',
      }).success,
    ).toBe(false);

    expect(
      syllabusPaperSchema.safeParse({
        exam_cycle_id: uuid,
        subject_id: uuid,
        paper_number: 2,
        code: 'P2-CS-2027',
        title: 'Paper 2 Computer Science',
        status: 'draft',
      }).success,
    ).toBe(true);

    expect(
      syllabusUnitSchema.safeParse({
        paper_id: uuid,
        unit_number: 1,
        title: 'Discrete Structures',
        estimated_hours: 12,
        difficulty_level: 'moderate',
        sort_order: 1,
        status: 'published',
      }).success,
    ).toBe(true);

    expect(
      syllabusTopicSchema.safeParse({
        unit_id: uuid,
        title: 'Propositional Logic',
        estimated_minutes: 90,
        difficulty_level: 'foundational',
        sort_order: 1,
        status: 'published',
      }).success,
    ).toBe(true);

    expect(
      syllabusSubtopicSchema.safeParse({
        topic_id: uuid,
        title: 'Truth Tables & Tautologies',
        estimated_minutes: 30,
        sort_order: 1,
        status: 'published',
      }).success,
    ).toBe(true);
  });

  it('validates resetPasswordSchema requirements', () => {
    expect(
      resetPasswordSchema.safeParse({
        password: 'NetPrep2027',
        confirmPassword: 'Mismatch1',
      }).success,
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: 'NetPrep2027',
        confirmPassword: 'NetPrep2027',
      }).success,
    ).toBe(true);
  });
});
