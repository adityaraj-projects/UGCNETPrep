-- NETPrep Migration 0007: Non-Fabricated Initial 2027 Reference Framework Seed
-- Strictly avoids inventing 2027 dates, eligibility rules, or cut-offs.

INSERT INTO public.official_sources (id, organization, title, url, document_type, notes)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'National Testing Agency (NTA)',
    'NTA UGC NET Official Examination Portal',
    'https://ugcnet.nta.ac.in/',
    'Official Portal',
    'Primary source for UGC NET & JRF bulletins, public notices, admit cards, answer keys, and results.'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'University Grants Commission (UGC)',
    'UGC NET Standardized Syllabus Portal',
    'https://www.ugcnetonline.in/syllabus-new.php',
    'Syllabus Repository',
    'Official source for Paper 1 and Paper 2 subject syllabi.'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.exam_cycles (
  id, code, name, exam_year, status, verification_status, is_dates_confirmed, official_source_id
)
VALUES (
  '22222222-2222-4222-8222-222222222201',
  'UGC-NET-2027',
  'UGC NET & JRF 2027',
  2027,
  'published',
  'pending_official_notification',
  FALSE,
  '11111111-1111-4111-8111-111111111101'
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.exam_subjects (
  id, subject_code, name, paper_number, is_default_paper1, is_configurable, description, status
)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    'P1-GEN',
    'General Paper on Teaching and Research Aptitude',
    1,
    TRUE,
    FALSE,
    'Mandatory Paper 1 across all UGC NET subjects.',
    'published'
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    'P2-CONFIG',
    'Configurable Paper 2 Subject',
    2,
    FALSE,
    TRUE,
    'Template Paper 2 subject configurable per student or Admin setting.',
    'published'
  )
ON CONFLICT (subject_code) DO NOTHING;

INSERT INTO public.papers (
  id, exam_cycle_id, subject_id, paper_number, code, title, description, status
)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '22222222-2222-4222-8222-222222222201',
    '33333333-3333-4333-8333-333333333301',
    1,
    'PAPER-1-2027',
    'Paper 1 — Teaching & Research Aptitude',
    'Standardized 10-unit general aptitude paper. Exam pattern rules await official 2027 NTA bulletin.',
    'published'
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    '22222222-2222-4222-8222-222222222201',
    '33333333-3333-4333-8333-333333333302',
    2,
    'PAPER-2-2027',
    'Paper 2 — Subject Specialization (Configurable)',
    'Subject-specific syllabus configured in Admin Settings.',
    'published'
  )
ON CONFLICT (exam_cycle_id, code) DO NOTHING;

INSERT INTO public.exam_information (
  id, exam_cycle_id, official_source_id, category, title, description,
  official_source_url, source_organization, publication_date, last_verified_date,
  verification_status, content_status
)
VALUES (
  '55555555-5555-4555-8555-555555555501',
  '22222222-2222-4222-8222-222222222201',
  '11111111-1111-4111-8111-111111111101',
  'overview',
  'UGC NET & JRF 2027 Pre-Bulletin Reference',
  'Official 2027 examination schedule, age thresholds, and cut-off rules have not been published yet. This record tracks official NTA announcements once released.',
  'https://ugcnet.nta.ac.in/',
  'National Testing Agency (NTA)',
  NULL,
  '2026-12-15',
  'pending_official_notification',
  'published'
)
ON CONFLICT (id) DO NOTHING;
