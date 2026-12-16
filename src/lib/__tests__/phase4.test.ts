import { describe, expect, it } from 'vitest';
import { computePyqAnalytics } from '../../services/pyqAnalyticsService';
import { parseAndValidatePyqBulk } from '../pyqImport';
import { MAX_MATERIAL_FILE_BYTES, validateMaterialFile } from '../validation';
import { parseYouTubeUrl } from '../youtube';

describe('Phase 4 validators, YouTube parser, PYQ bulk import, and PYQ analytics', () => {
  it('validates study material upload file types and size limits', () => {
    const validPdf = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    expect(validateMaterialFile(validPdf).valid).toBe(true);

    const invalidExe = new File(['bad'], 'malware.exe', { type: 'application/x-msdownload' });
    expect(validateMaterialFile(invalidExe).valid).toBe(false);

    const hugeFile = new File([new Uint8Array(10)], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(hugeFile, 'size', { value: MAX_MATERIAL_FILE_BYTES + 1 });
    expect(validateMaterialFile(hugeFile).valid).toBe(false);
  });

  it('validates official YouTube URLs and extracts video & playlist IDs safely', () => {
    const watch = parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890');
    expect(watch.isValid).toBe(true);
    expect(watch.videoId).toBe('dQw4w9WgXcQ');
    expect(watch.playlistId).toBe('PL1234567890');
    expect(watch.embedUrl).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

    const short = parseYouTubeUrl('https://youtu.be/dQw4w9WgXcQ');
    expect(short.isValid).toBe(true);
    expect(short.videoId).toBe('dQw4w9WgXcQ');

    const evil = parseYouTubeUrl('https://evil.example.com/watch?v=dQw4w9WgXcQ');
    expect(evil.isValid).toBe(false);
  });

  it('parses JSON and CSV PYQ bulk imports, flagging invalid and duplicate records explicitly', () => {
    const existing = new Set(['2024::what is inductive reasoning?']);

    const jsonPayload = JSON.stringify([
      {
        stem: 'What is inductive reasoning?',
        question_type: 'single_correct',
        exam_year: 2024,
        options: [
          { option_label: 'A', option_text: 'Particular to general' },
          { option_label: 'B', option_text: 'General to particular' },
        ],
        correct_option_labels: ['A'],
      },
      {
        stem: 'Valid new Paper 1 PYQ on research sampling?',
        question_type: 'single_correct',
        exam_year: 2023,
        options: [
          { option_label: 'A', option_text: 'Stratified' },
          { option_label: 'B', option_text: 'Convenience' },
        ],
        correct_option_labels: ['A'],
      },
      {
        stem: 'Bad',
        question_type: 'single_correct',
        exam_year: 2023,
        options: [],
        correct_option_labels: [],
      },
    ]);

    const jsonPreview = parseAndValidatePyqBulk(jsonPayload, 'json', existing);
    expect(jsonPreview.parseError).toBeNull();
    expect(jsonPreview.rows[0].status).toBe('duplicate');
    expect(jsonPreview.rows[1].status).toBe('valid');
    expect(jsonPreview.rows[2].status).toBe('invalid');

    const csvPayload = [
      'stem,question_type,exam_year,shift_label,option_a,option_b,correct_option_labels',
      '"Which teaching level emphasizes critical reflection?",single_correct,2022,Shift 1,Memory,Reflective,B',
    ].join('\n');
    const csvPreview = parseAndValidatePyqBulk(csvPayload, 'csv', existing);
    expect(csvPreview.rows).toHaveLength(1);
    expect(csvPreview.rows[0].status).toBe('valid');
  });

  it('computes dedicated PYQ analytics separate from mock tests', () => {
    const summary = computePyqAnalytics({
      pyqs: [
        {
          question: {
            id: 'q1',
            question_bank_id: null,
            exam_cycle_id: null,
            paper_id: 'p1',
            subject_id: null,
            unit_id: 'u1',
            topic_id: 't1',
            subtopic_id: null,
            question_type: 'single_correct',
            source_type: 'official_pyq',
            stem: 'Q1',
            secondary_stem: null,
            passage_text: null,
            difficulty_level: 'moderate',
            marks: 2,
            negative_marks: 0,
            evaluation_mode: 'all_or_nothing',
            numerical_tolerance: 0,
            language: 'English',
            source_reference: null,
            verification_status: 'verified_official',
            status: 'published',
            duplicated_from_id: null,
            created_by: null,
            created_at: '',
            updated_at: '',
          },
          options: [],
          pyq: {
            id: 'pyq1',
            question_id: 'q1',
            exam_cycle_id: null,
            exam_year: 2024,
            shift_label: 'Shift 1',
            question_paper_code: null,
            official_question_number: null,
            created_at: '',
            updated_at: '',
          },
        },
        {
          question: {
            id: 'q2',
            question_bank_id: null,
            exam_cycle_id: null,
            paper_id: 'p1',
            subject_id: null,
            unit_id: 'u1',
            topic_id: 't2',
            subtopic_id: null,
            question_type: 'single_correct',
            source_type: 'official_pyq',
            stem: 'Q2',
            secondary_stem: null,
            passage_text: null,
            difficulty_level: 'moderate',
            marks: 2,
            negative_marks: 0,
            evaluation_mode: 'all_or_nothing',
            numerical_tolerance: 0,
            language: 'English',
            source_reference: null,
            verification_status: 'verified_official',
            status: 'published',
            duplicated_from_id: null,
            created_by: null,
            created_at: '',
            updated_at: '',
          },
          options: [],
          pyq: {
            id: 'pyq2',
            question_id: 'q2',
            exam_cycle_id: null,
            exam_year: 2024,
            shift_label: 'Shift 1',
            question_paper_code: null,
            official_question_number: null,
            created_at: '',
            updated_at: '',
          },
        },
      ],
      attempts: [
        {
          id: 'a1',
          user_id: 's1',
          question_id: 'q1',
          submitted_answer: { selected_labels: ['A'] },
          is_correct: true,
          marks_awarded: 2,
          time_spent_seconds: 25,
          attempted_at: '2026-12-16T08:00:00Z',
          created_at: '',
          updated_at: '',
        },
        {
          id: 'a2',
          user_id: 's1',
          question_id: 'q2',
          submitted_answer: { selected_labels: ['B'] },
          is_correct: false,
          marks_awarded: 0,
          time_spent_seconds: 30,
          attempted_at: '2026-12-16T08:02:00Z',
          created_at: '',
          updated_at: '',
        },
      ],
      topicTitles: new Map([
        ['t1', 'Teaching Levels'],
        ['t2', 'Indian Logic'],
      ]),
    });

    expect(summary.attemptedQuestions).toBe(2);
    expect(summary.correctCount).toBe(1);
    expect(summary.incorrectCount).toBe(1);
    expect(summary.accuracyPct).toBe(50);
    expect(summary.weakTopics).toHaveLength(1);
    expect(summary.weakTopics[0].label).toBe('Indian Logic');
  });
});
