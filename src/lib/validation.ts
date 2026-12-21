import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  rememberMe: z.boolean().optional(),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(80, 'Full name is too long'),
    email: z.string().trim().email('Please enter a valid email address'),
    targetCycle: z.string().min(1, 'Select your target exam cycle'),
    paper2Subject: z
      .string()
      .trim()
      .min(2, 'Specify your Paper 2 subject (configurable later)'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: 'Please accept the platform guidelines to continue',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter your registered email address'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export const addStudyTargetSchema = z.object({
  title: z.string().trim().min(3, 'Enter a concise study target').max(120),
  paper: z.enum(['Paper 1', 'Paper 2', 'Mixed']),
  unit: z.string().trim().min(2, 'Specify unit or topic').max(80),
  estimatedMinutes: z.coerce
    .number()
    .min(10, 'Minimum 10 minutes')
    .max(360, 'Maximum 360 minutes per block'),
  activityType: z.enum(['reading', 'video', 'pyq', 'mock', 'revision']),
});

export type AddStudyTargetValues = z.infer<typeof addStudyTargetSchema>;

// =========================================================================
// PHASE 2 ADMIN CRUD ZOD SCHEMAS
// =========================================================================

const contentStatusEnum = z.enum(['draft', 'review', 'published', 'archived']);
const verificationStatusEnum = z.enum([
  'verified_official',
  'pending_official_notification',
  'under_review',
  'archived',
  'educational_guidance',
]);

export const officialSourceSchema = z.object({
  organization: z.string().trim().min(2, 'Organization is required').max(120),
  title: z.string().trim().min(3, 'Source title is required').max(180),
  url: z.string().trim().url('Enter a valid https:// official URL'),
  document_type: z.string().trim().min(2, 'Document type is required').max(80),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});
export type OfficialSourceFormValues = z.infer<typeof officialSourceSchema>;

export const examCycleSchema = z.object({
  code: z.string().trim().min(3, 'Cycle code is required').max(40),
  name: z.string().trim().min(3, 'Cycle name is required').max(120),
  exam_year: z.coerce.number().int().min(2024).max(2040),
  status: contentStatusEnum,
  verification_status: verificationStatusEnum,
  is_dates_confirmed: z.boolean().default(false),
  application_start: z.string().optional().or(z.literal('')),
  application_end: z.string().optional().or(z.literal('')),
  exam_start_date: z.string().optional().or(z.literal('')),
  exam_end_date: z.string().optional().or(z.literal('')),
  official_source_id: z.string().optional().or(z.literal('')),
});
export type ExamCycleFormValues = z.infer<typeof examCycleSchema>;

export const examInformationSchema = z.object({
  exam_cycle_id: z.string().uuid('Select a valid examination cycle'),
  official_source_id: z.string().optional().or(z.literal('')),
  category: z.enum([
    'overview',
    'structure',
    'eligibility',
    'pattern',
    'dates',
    'cutoff',
    'application',
    'certificate',
  ]),
  title: z.string().trim().min(3, 'Title is required').max(180),
  description: z.string().trim().min(10, 'Description must be at least 10 characters'),
  official_source_url: z.string().trim().url('Valid official source URL is required'),
  source_organization: z.string().trim().min(2, 'Source organization is required').max(120),
  publication_date: z.string().optional().or(z.literal('')),
  last_verified_date: z.string().min(4, 'Verification date is required'),
  relevant_exam_date: z.string().optional().or(z.literal('')),
  verification_status: verificationStatusEnum,
  content_status: contentStatusEnum,
});
export type ExamInformationFormValues = z.infer<typeof examInformationSchema>;

export const examNotificationSchema = z.object({
  exam_cycle_id: z.string().uuid('Select a valid examination cycle'),
  official_source_id: z.string().optional().or(z.literal('')),
  title: z.string().trim().min(3, 'Notification title is required').max(180),
  summary: z.string().trim().min(10, 'Summary is required'),
  category: z.enum([
    'official_nta',
    'exam_update',
    'application',
    'admit_card',
    'answer_key',
    'result',
    'eligibility',
  ]),
  official_url: z.string().trim().url('Enter a valid URL').optional().or(z.literal('')),
  publication_date: z.string().optional().or(z.literal('')),
  last_verified_date: z.string().min(4, 'Last verified date is required'),
  verification_status: verificationStatusEnum,
  content_status: contentStatusEnum,
});
export type ExamNotificationFormValues = z.infer<typeof examNotificationSchema>;

export const examSubjectSchema = z.object({
  subject_code: z.string().trim().min(2, 'Subject code is required').max(30),
  name: z.string().trim().min(2, 'Subject name is required').max(140),
  paper_number: z.coerce.number().int().refine((n) => n === 1 || n === 2, {
    message: 'Paper must be 1 or 2',
  }),
  is_default_paper1: z.boolean().default(false),
  is_configurable: z.boolean().default(true),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  status: contentStatusEnum,
});
export type ExamSubjectFormValues = z.infer<typeof examSubjectSchema>;

export const syllabusPaperSchema = z.object({
  exam_cycle_id: z.string().uuid('Select an exam cycle'),
  subject_id: z.string().uuid('Select a subject'),
  paper_number: z.union([
    z.coerce.number().int().refine((n) => n === 1 || n === 2, {
      message: 'Paper number must be 1 or 2',
    }),
    z.literal('unresolved'),
  ]),
  code: z.string().trim().min(2, 'Paper code is required').max(40),
  title: z.string().trim().min(3, 'Paper title is required').max(160),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  status: contentStatusEnum,
});
export type SyllabusPaperFormValues = z.infer<typeof syllabusPaperSchema>;

export const syllabusUnitSchema = z.object({
  paper_id: z.string().uuid('Select a paper'),
  unit_number: z.coerce.number().int().min(1, 'Unit number must be >= 1').max(30),
  title: z.string().trim().min(2, 'Unit title is required').max(160),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  learning_objectives: z.string().trim().max(800).optional().or(z.literal('')),
  estimated_hours: z.coerce.number().min(0.5).max(200),
  difficulty_level: z.enum(['foundational', 'moderate', 'advanced']),
  sort_order: z.coerce.number().int().min(1).default(1),
  status: contentStatusEnum,
});
export type SyllabusUnitFormValues = z.infer<typeof syllabusUnitSchema>;

export const syllabusTopicSchema = z.object({
  unit_id: z.string().uuid('Select a unit'),
  topic_code: z.string().trim().max(30).optional().or(z.literal('')),
  title: z.string().trim().min(2, 'Topic title is required').max(180),
  description: z.string().trim().max(600).optional().or(z.literal('')),
  learning_objectives: z.string().trim().max(800).optional().or(z.literal('')),
  estimated_minutes: z.coerce.number().int().min(5).max(1200),
  difficulty_level: z.enum(['foundational', 'moderate', 'advanced']),
  sort_order: z.coerce.number().int().min(1).default(1),
  status: contentStatusEnum,
});
export type SyllabusTopicFormValues = z.infer<typeof syllabusTopicSchema>;

export const syllabusSubtopicSchema = z.object({
  topic_id: z.string().uuid('Select a topic'),
  title: z.string().trim().min(2, 'Subtopic title is required').max(180),
  description: z.string().trim().max(600).optional().or(z.literal('')),
  study_notes_summary: z.string().trim().max(1000).optional().or(z.literal('')),
  estimated_minutes: z.coerce.number().int().min(5).max(600),
  sort_order: z.coerce.number().int().min(1).default(1),
  status: contentStatusEnum,
});
export type SyllabusSubtopicFormValues = z.infer<typeof syllabusSubtopicSchema>;

// =========================================================================
// PHASE 3 ZOD SCHEMAS (Eligibility, Exam Patterns, Notifications, Progress)
// =========================================================================

export const eligibilityCriteriaSchema = z.object({
  exam_cycle_id: z.string().uuid('Select an examination cycle'),
  official_source_id: z.string().optional().or(z.literal('')),
  criterion_type: z.enum([
    'education',
    'masters_degree',
    'minimum_percentage',
    'category_relaxation',
    'final_year_pursuing',
    'jrf_age',
    'age_relaxation',
    'reservation',
    'assistant_professor',
    'phd_admission',
  ]),
  title: z.string().trim().min(3, 'Title is required').max(180),
  description: z.string().trim().min(10, 'Description must be at least 10 characters'),
  applicable_conditions: z.string().trim().max(1000).optional().or(z.literal('')),
  min_marks_pct: z.union([z.coerce.number().min(0).max(100), z.literal('')]).optional(),
  jrf_max_age_years: z.union([z.coerce.number().int().min(18).max(70), z.literal('')]).optional(),
  relaxation_summary: z.string().trim().max(800).optional().or(z.literal('')),
  official_source_url: z.string().trim().url('Enter a valid official source URL').optional().or(z.literal('')),
  source_organization: z.string().trim().min(2, 'Source organization is required').max(120),
  publication_date: z.string().optional().or(z.literal('')),
  last_verified_date: z.string().min(4, 'Verification date is required'),
  verification_status: verificationStatusEnum,
  content_status: contentStatusEnum,
});
export type EligibilityCriteriaFormValues = z.infer<typeof eligibilityCriteriaSchema>;

export const examPatternSchema = z.object({
  exam_cycle_id: z.string().uuid('Select an examination cycle'),
  subject_id: z.string().optional().or(z.literal('')),
  official_source_id: z.string().optional().or(z.literal('')),
  paper_number: z.coerce.number().int().refine((n) => n === 0 || n === 1 || n === 2, {
    message: 'Paper must be 0 (Combined), 1, or 2',
  }),
  title: z.string().trim().min(3, 'Pattern title is required').max(180),
  exam_mode: z.string().trim().min(2, 'Exam mode is required').max(100),
  duration_minutes: z.union([z.coerce.number().int().min(15).max(360), z.literal('')]).optional(),
  question_count: z.union([z.coerce.number().int().min(1).max(300), z.literal('')]).optional(),
  max_marks: z.union([z.coerce.number().min(1).max(1000), z.literal('')]).optional(),
  positive_mark: z.union([z.coerce.number().min(0.5).max(20), z.literal('')]).optional(),
  negative_marking_enabled: z.boolean().default(false),
  negative_mark_value: z.coerce.number().min(0).max(10).default(0),
  marking_scheme_summary: z.string().trim().min(5, 'Marking scheme summary is required'),
  official_source_url: z.string().trim().url('Valid official source URL is required'),
  source_organization: z.string().trim().min(2).max(120),
  publication_date: z.string().optional().or(z.literal('')),
  last_verified_date: z.string().min(4, 'Verification date is required'),
  verification_status: verificationStatusEnum,
  content_status: contentStatusEnum,
});
export type ExamPatternFormValues = z.infer<typeof examPatternSchema>;

export const platformNotificationSchema = z.object({
  exam_cycle_id: z.string().optional().or(z.literal('')),
  title: z.string().trim().min(3, 'Title is required').max(180),
  message: z.string().trim().min(5, 'Message is required').max(1500),
  category: z.enum([
    'official_nta',
    'exam_update',
    'study_reminder',
    'mock_announcement',
    'new_material',
    'revision_alert',
  ]),
  verification_status: verificationStatusEnum,
  content_status: contentStatusEnum,
  source_label: z.string().trim().max(160).optional().or(z.literal('')),
  target_audience: z.enum(['all_students', 'admins']),
  scheduled_for: z.string().optional().or(z.literal('')),
  expires_at: z.string().optional().or(z.literal('')),
});
export type PlatformNotificationFormValues = z.infer<typeof platformNotificationSchema>;

export const syllabusImportSchema = z.object({
  units: z
    .array(
      z.object({
        unit_number: z.number().int().min(1),
        title: z.string().trim().min(2),
        description: z.string().optional().nullable(),
        estimated_hours: z.number().positive().optional(),
        difficulty_level: z.enum(['foundational', 'moderate', 'advanced']).optional(),
        topics: z
          .array(
            z.object({
              topic_code: z.string().optional().nullable(),
              title: z.string().trim().min(2),
              description: z.string().optional().nullable(),
              estimated_minutes: z.number().int().min(5).optional(),
              difficulty_level: z.enum(['foundational', 'moderate', 'advanced']).optional(),
              subtopics: z
                .array(
                  z.object({
                    title: z.string().trim().min(2),
                    description: z.string().optional().nullable(),
                    estimated_minutes: z.number().int().min(5).optional(),
                  }),
                )
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .min(1, 'Provide at least one unit to import'),
});

export const topicProgressUpdateSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed', 'needs_revision', 'mastered']),
  personal_notes: z.string().max(2000).optional().or(z.literal('')),
  confidence_level: z.coerce.number().int().min(1).max(5),
  is_weak_flagged: z.boolean(),
});
export type TopicProgressUpdateValues = z.infer<typeof topicProgressUpdateSchema>;

// =========================================================================
// PHASE 4 ZOD SCHEMAS (Materials, Storage Upload, YouTube, PYQs)
// =========================================================================

export const ALLOWED_MATERIAL_MIME_TYPES = [
  'application/pdf',
  'text/plain',
  'text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const MAX_MATERIAL_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

export function validateMaterialFile(file: File): { valid: boolean; error?: string } {
  const isAllowedMime = (ALLOWED_MATERIAL_MIME_TYPES as readonly string[]).includes(file.type);
  const lowerName = file.name.toLowerCase();
  const isAllowedExt =
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.docx');

  if (!isAllowedMime && !isAllowedExt) {
    return { valid: false, error: 'Unsupported file type. Allowed: PDF, DOCX, MD, TXT.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected file is empty.' };
  }
  if (file.size > MAX_MATERIAL_FILE_BYTES) {
    return { valid: false, error: 'File exceeds the 25 MB upload limit.' };
  }
  return { valid: true };
}

export const materialCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may contain lowercase letters, numbers, and hyphens only'),
  description: z.string().trim().max(300).optional().or(z.literal('')),
});
export type MaterialCategoryFormValues = z.infer<typeof materialCategorySchema>;

export const studyMaterialSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(180),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  category_id: z.string().optional().or(z.literal('')),
  exam_cycle_id: z.string().optional().or(z.literal('')),
  subject_id: z.string().optional().or(z.literal('')),
  paper_id: z.string().uuid('Select a syllabus paper'),
  unit_id: z.string().optional().or(z.literal('')),
  topic_id: z.string().optional().or(z.literal('')),
  subtopic_id: z.string().optional().or(z.literal('')),
  material_type: z.enum([
    'pdf_notes',
    'study_guide',
    'revision_notes',
    'formula_sheet',
    'handwritten_notes',
    'official_doc',
    'current_affairs',
  ]),
  file_type: z.string().trim().min(2).max(20).default('pdf'),
  external_url: z.string().trim().url('Enter a valid https:// URL').optional().or(z.literal('')),
  language: z.string().trim().min(2).max(40).default('English'),
  total_pages: z.union([z.coerce.number().int().min(1).max(2000), z.literal('')]).optional(),
  is_downloadable: z.boolean().default(true),
  visibility: z.enum(['public', 'authenticated', 'admin_only']).default('authenticated'),
  status: contentStatusEnum,
});
export type StudyMaterialFormValues = z.infer<typeof studyMaterialSchema>;

export const youtubeResourceSchema = z.object({
  title: z.string().trim().min(3, 'Video title is required').max(180),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  youtube_url: z
    .string()
    .trim()
    .url('Enter a valid YouTube URL')
    .refine(
      (val) =>
        /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(val),
      'URL must point to youtube.com or youtu.be',
    ),
  channel_name: z.string().trim().max(120).optional().or(z.literal('')),
  faculty_name: z.string().trim().max(120).optional().or(z.literal('')),
  playlist_id: z.string().trim().max(80).optional().or(z.literal('')),
  playlist_title: z.string().trim().max(160).optional().or(z.literal('')),
  lecture_sequence: z.coerce.number().int().min(1).max(500).default(1),
  paper_id: z.string().uuid('Select a syllabus paper'),
  subject_id: z.string().optional().or(z.literal('')),
  unit_id: z.string().optional().or(z.literal('')),
  topic_id: z.string().optional().or(z.literal('')),
  subtopic_id: z.string().optional().or(z.literal('')),
  language: z.string().trim().min(2).max(40).default('English'),
  status: contentStatusEnum,
});
export type YouTubeResourceFormValues = z.infer<typeof youtubeResourceSchema>;

export const pyqFormSchema = z.object({
  paper_id: z.string().uuid('Select a syllabus paper'),
  subject_id: z.string().optional().or(z.literal('')),
  unit_id: z.string().optional().or(z.literal('')),
  topic_id: z.string().optional().or(z.literal('')),
  subtopic_id: z.string().optional().or(z.literal('')),
  exam_cycle_id: z.string().optional().or(z.literal('')),
  exam_year: z.coerce.number().int().min(2004).max(2040),
  shift_label: z.string().trim().max(80).optional().or(z.literal('')),
  question_paper_code: z.string().trim().max(60).optional().or(z.literal('')),
  question_type: z.enum([
    'single_correct',
    'multiple_correct',
    'assertion_reason',
    'match_following',
    'statement_based',
    'comprehension',
    'data_interpretation',
    'sequence_ordering',
    'numerical',
  ]),
  stem: z.string().trim().min(5, 'Question text must be at least 5 characters'),
  secondary_stem: z.string().trim().optional().or(z.literal('')),
  difficulty_level: z.enum(['easy', 'moderate', 'hard']).default('moderate'),
  marks: z.coerce.number().positive().default(2),
  negative_marks: z.coerce.number().min(0).default(0),
  language: z.string().trim().default('English'),
  source_reference: z.string().trim().max(200).optional().or(z.literal('')),
  explanation: z.string().trim().max(3000).optional().or(z.literal('')),
  verified_answer_key: z.string().trim().max(120).optional().or(z.literal('')),
  verification_status: verificationStatusEnum,
  status: contentStatusEnum,
});
export type PyqFormValues = z.infer<typeof pyqFormSchema>;

// =========================================================================
// PHASE 5 ZOD SCHEMAS (Question Bank, MCQ Form, Practice Session Config)
// =========================================================================

export const questionBankSchema = z.object({
  paper_id: z.string().uuid('Select a paper'),
  unit_id: z.string().optional().or(z.literal('')),
  title: z.string().trim().min(3, 'Question bank title is required').max(140),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  status: contentStatusEnum,
});
export type QuestionBankFormValues = z.infer<typeof questionBankSchema>;

export const adminQuestionSchema = z.object({
  question_bank_id: z.string().optional().or(z.literal('')),
  exam_cycle_id: z.string().optional().or(z.literal('')),
  paper_id: z.string().uuid('Select a syllabus paper'),
  subject_id: z.string().optional().or(z.literal('')),
  unit_id: z.string().optional().or(z.literal('')),
  topic_id: z.string().optional().or(z.literal('')),
  subtopic_id: z.string().optional().or(z.literal('')),
  source_type: z.enum([
    'official_pyq',
    'verified_practice',
    'admin_created',
    'curated_learning',
    'ai_generated_draft',
  ]),
  question_type: z.enum([
    'single_correct',
    'multiple_correct',
    'assertion_reason',
    'match_following',
    'statement_based',
    'comprehension',
    'data_interpretation',
    'sequence_ordering',
    'numerical',
  ]),
  stem: z.string().trim().min(5, 'Question stem must be at least 5 characters'),
  secondary_stem: z.string().trim().optional().or(z.literal('')),
  difficulty_level: z.enum(['easy', 'moderate', 'difficult', 'advanced_jrf']),
  marks: z.coerce.number().positive().default(2),
  negative_marks: z.coerce.number().min(0).default(0),
  evaluation_mode: z.enum(['all_or_nothing', 'partial_credit']).default('all_or_nothing'),
  numerical_tolerance: z.coerce.number().min(0).default(0),
  language: z.string().trim().min(2).default('English'),
  source_reference: z.string().trim().max(200).optional().or(z.literal('')),
  explanation: z.string().trim().max(4000).optional().or(z.literal('')),
  verified_answer_key: z.string().trim().max(120).optional().or(z.literal('')),
  verification_status: verificationStatusEnum,
  status: contentStatusEnum,
});
export type AdminQuestionFormValues = z.infer<typeof adminQuestionSchema>;

export const practiceSessionConfigSchema = z.object({
  practice_mode: z.enum([
    'topic',
    'unit',
    'paper',
    'mixed',
    'daily',
    'custom',
    'weak_topic',
    'revision',
  ]),
  paper_id: z.string().optional().or(z.literal('')),
  unit_ids: z.array(z.string()).default([]),
  topic_ids: z.array(z.string()).default([]),
  subtopic_id: z.string().optional().or(z.literal('')),
  difficulty: z.enum(['all', 'easy', 'moderate', 'difficult', 'advanced_jrf']).default('all'),
  source_type: z.string().default('all'),
  formats: z.array(z.string()).default([]),
  question_count: z.coerce.number().int().min(1).max(100).default(10),
  is_timed: z.boolean().default(false),
  time_limit_minutes: z.coerce.number().int().min(1).max(180).default(15),
  reveal_policy: z.enum(['immediate', 'on_submit']).default('on_submit'),
});
export type PracticeSessionConfigValues = z.infer<typeof practiceSessionConfigSchema>;

// =========================================================================
// PHASE 6 ZOD SCHEMAS (Mock Test Builder & Sections)
// =========================================================================

export const mockTestSectionSchema = z.object({
  title: z.string().trim().min(2, 'Section title is required').max(120),
  paper_id: z.string().optional().or(z.literal('')),
  paper_number: z.coerce.number().int().min(1).max(2).optional(),
  instructions: z.string().trim().max(1500).optional().or(z.literal('')),
  sort_order: z.coerce.number().int().min(1).default(1),
  positive_mark: z.coerce.number().positive().optional(),
  negative_mark: z.coerce.number().min(0).optional(),
});
export type MockTestSectionFormValues = z.infer<typeof mockTestSectionSchema>;

export const mockTestSchema = z
  .object({
    exam_cycle_id: z.string().uuid('Select an examination cycle'),
    exam_pattern_id: z.string().optional().or(z.literal('')),
    paper_id: z.string().optional().or(z.literal('')),
    subject_id: z.string().optional().or(z.literal('')),
    unit_id: z.string().optional().or(z.literal('')),
    topic_id: z.string().optional().or(z.literal('')),
    title: z.string().trim().min(4, 'Mock test title is required').max(180),
    description: z.string().trim().max(1200).optional().or(z.literal('')),
    instructions: z.string().trim().max(4000).optional().or(z.literal('')),
    test_mode: z.enum([
      'paper_1',
      'paper_2',
      'full_length',
      'unit_test',
      'topic_test',
      'pyq_mock',
      'custom',
    ]),
    duration_minutes: z.coerce.number().int().min(5, 'Minimum 5 minutes').max(300, 'Maximum 300 minutes'),
    total_marks: z.coerce.number().positive('Total marks must be > 0'),
    positive_mark: z.coerce.number().positive('Positive marks must be > 0').default(2),
    negative_mark: z.coerce.number().min(0).default(0),
    negative_marking_enabled: z.boolean().default(false),
    allow_section_switching: z.boolean().default(true),
    shuffle_questions: z.boolean().default(false),
    use_question_level_marking: z.boolean().default(false),
    schedule_mode: z.enum(['practice', 'scheduled']).default('practice'),
    available_from: z.string().optional().or(z.literal('')),
    available_until: z.string().optional().or(z.literal('')),
    answer_release_policy: z.enum(['on_submit', 'after_window', 'manual_release']).default('on_submit'),
    answers_released_at: z.string().optional().or(z.literal('')),
    max_attempts: z.coerce.number().int().min(1).max(50).optional().or(z.literal('')),
    status: contentStatusEnum,
  })
  .superRefine((val, ctx) => {
    if (val.schedule_mode === 'scheduled') {
      if (!val.available_from) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['available_from'],
          message: 'Start time is required for scheduled mock tests',
        });
      }
      if (!val.available_until) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['available_until'],
          message: 'End time is required for scheduled mock tests',
        });
      }
      if (
        val.available_from &&
        val.available_until &&
        new Date(val.available_until).getTime() <= new Date(val.available_from).getTime()
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['available_until'],
          message: 'Availability end time must be after start time',
        });
      }
    }
  });
export type MockTestFormValues = z.infer<typeof mockTestSchema>;
