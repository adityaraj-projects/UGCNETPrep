import type { OfficialExamRecord } from '../../types/domain';

/**
 * Official UGC NET / NTA reference framework & verification placeholders.
 * IMPORTANT: No 2027 cycle dates, age limits, cutoffs, or announcements are fabricated.
 * Cycle-specific fields remain explicitly marked as "pending_official_2027_bulletin"
 * until verified against an official NTA Information Bulletin in Phase 2/3.
 */
export const OFFICIAL_EXAM_RECORDS: OfficialExamRecord[] = [
  {
    id: 'ugc-net-overview',
    title: 'UGC NET & JRF Examination Overview',
    category: 'overview',
    summary:
      'National-level eligibility test conducted by the National Testing Agency (NTA) on behalf of UGC for Junior Research Fellowship (JRF), Assistant Professor eligibility, and PhD admission categories as defined in official NTA bulletins.',
    details: [
      'Conducting Body: National Testing Agency (NTA) on behalf of University Grants Commission (UGC).',
      'Two-paper single-session structure covering General Aptitude (Paper 1) and Subject Specialization (Paper 2).',
      'Exact 2027 cycle modality, categories, and rule updates will be synced directly from the official NTA Information Bulletin upon release.',
    ],
    sourceTitle: 'NTA UGC NET Official Portal',
    sourceUrl: 'https://ugcnet.nta.ac.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-15',
    applicableCycle: 'UGC NET / JRF 2027 (Pre-Bulletin Reference)',
    verificationStatus: 'pending_official_2027_bulletin',
  },
  {
    id: 'ugc-net-paper-structure',
    title: 'Two-Paper Architecture (Paper 1 & Paper 2)',
    category: 'structure',
    summary:
      'Paper 1 evaluates Teaching and Research Aptitude across 10 standardized units; Paper 2 evaluates deep domain mastery in the candidate’s chosen UGC NET subject.',
    details: [
      'Paper 1: General Paper on Teaching and Research Aptitude (Common across subjects).',
      'Paper 2: Subject-specific syllabus configured per candidate subject.',
      'Question counts, duration, and marking scheme per 2027 bulletin are stored as configurable Exam Pattern rules (never hardcoded as permanent constants).',
    ],
    sourceTitle: 'UGC NET Syllabus & Examination Structure',
    sourceUrl: 'https://www.ugcnetonline.in/syllabus-new.php',
    publicationDate: null,
    lastVerifiedDate: '2026-12-15',
    applicableCycle: 'UGC NET / JRF 2027',
    verificationStatus: 'pending_official_2027_bulletin',
  },
  {
    id: 'ugc-net-eligibility-policy',
    title: 'Eligibility, JRF Age Criteria & Relaxations',
    category: 'eligibility',
    summary:
      'Educational qualification requirements, JRF upper age limits, category-wise relaxations, and reservation norms are governed strictly by the official cycle Information Bulletin.',
    details: [
      '2027 cycle age cut-off date, percentage thresholds, and reservation norms: Pending Official NTA 2027 Information Bulletin.',
      'Admins record exact bulletin citations (Source URL, Publication Date, Verification Status) before publishing eligibility guidance to students.',
    ],
    sourceTitle: 'NTA Information Bulletin Repository',
    sourceUrl: 'https://ugcnet.nta.ac.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-15',
    applicableCycle: 'UGC NET / JRF 2027',
    verificationStatus: 'pending_official_2027_bulletin',
  },
  {
    id: 'ugc-net-dates-cutoffs',
    title: '2027 Schedule, Admit Card, Answer Key & Cut-offs',
    category: 'dates',
    summary:
      'Official application windows, correction dates, exam schedule, provisional answer key challenge periods, results, and subject-wise cut-offs.',
    details: [
      'All 2027 schedule milestones are currently awaiting official NTA notification.',
      'NETPrep countdown targets default to student-configured preparation milestones until official exam dates are published and verified.',
    ],
    sourceTitle: 'NTA Public Notices — UGC NET',
    sourceUrl: 'https://ugcnet.nta.ac.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-15',
    applicableCycle: 'UGC NET / JRF 2027',
    verificationStatus: 'pending_official_2027_bulletin',
  },
];
