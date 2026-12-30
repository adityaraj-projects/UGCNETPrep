import { requireSupabase } from '../lib/supabase/client';
import type {
  AnswerReleasePolicyDb,
  ContentStatusDb,
  Database,
  Json,
  MockScheduleModeDb,
  MockTestModeDb,
} from '../lib/supabase/types';
import { SAFE_QUESTION_PUBLIC_COLS, type QuestionRow } from './pyqService';

function generateIdempotencyUuid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export type MockTestRow = Database['public']['Tables']['mock_tests']['Row'];
export type MockTestSectionRow = Database['public']['Tables']['mock_test_sections']['Row'];
export type MockTestQuestionRow = Database['public']['Tables']['mock_test_questions']['Row'];

export interface AdminMockTestBundle {
  mockTest: MockTestRow;
  sections: MockTestSectionRow[];
  questionLinks: MockTestQuestionRow[];
  questionsById: Map<string, Omit<QuestionRow, 'explanation'>>;
}

export interface StudentPublishedMockItem {
  mockTest: MockTestRow;
  sections: MockTestSectionRow[];
  questionCount: number;
}

export async function listAdminMockTests(): Promise<AdminMockTestBundle[]> {
  const client = requireSupabase();
  const [mocksRes, sectionsRes, linksRes] = await Promise.all([
    client.from('mock_tests').select('*').order('updated_at', { ascending: false }),
    client.from('mock_test_sections').select('*').order('sort_order', { ascending: true }),
    client.from('mock_test_questions').select('*').order('sort_order', { ascending: true }),
  ]);

  if (mocksRes.error) throw new Error(mocksRes.error.message);
  if (sectionsRes.error) throw new Error(sectionsRes.error.message);
  if (linksRes.error) throw new Error(linksRes.error.message);

  const qIds = Array.from(new Set((linksRes.data ?? []).map((l) => l.question_id)));
  const qMap = new Map<string, Omit<QuestionRow, 'explanation'>>();
  if (qIds.length > 0) {
    const { data: qData, error: qErr } = await client
      .from('questions')
      .select(SAFE_QUESTION_PUBLIC_COLS)
      .in('id', qIds);
    if (qErr) throw new Error(qErr.message);
    for (const q of qData ?? []) {
      qMap.set(q.id, q as unknown as Omit<QuestionRow, 'explanation'>);
    }
  }

  const secByMock = new Map<string, MockTestSectionRow[]>();
  for (const s of sectionsRes.data ?? []) {
    const arr = secByMock.get(s.mock_test_id) ?? [];
    arr.push(s);
    secByMock.set(s.mock_test_id, arr);
  }

  const linksByMock = new Map<string, MockTestQuestionRow[]>();
  for (const l of linksRes.data ?? []) {
    const arr = linksByMock.get(l.mock_test_id) ?? [];
    arr.push(l);
    linksByMock.set(l.mock_test_id, arr);
  }

  return (mocksRes.data ?? []).map((mockTest) => ({
    mockTest,
    sections: secByMock.get(mockTest.id) ?? [],
    questionLinks: linksByMock.get(mockTest.id) ?? [],
    questionsById: qMap,
  }));
}

export interface SaveMockTestPayload {
  exam_cycle_id: string;
  exam_pattern_id?: string | null;
  paper_id?: string | null;
  subject_id?: string | null;
  unit_id?: string | null;
  topic_id?: string | null;
  title: string;
  description?: string | null;
  instructions?: string | null;
  test_mode: MockTestModeDb;
  duration_minutes: number;
  total_marks: number;
  positive_mark: number;
  negative_mark: number;
  negative_marking_enabled: boolean;
  allow_section_switching: boolean;
  shuffle_questions: boolean;
  use_question_level_marking: boolean;
  schedule_mode: MockScheduleModeDb;
  available_from?: string | null;
  available_until?: string | null;
  answer_release_policy: AnswerReleasePolicyDb;
  answers_released_at?: string | null;
  max_attempts?: number | null;
  status: ContentStatusDb;
  created_by?: string | null;
}

export async function adminSaveMockBundleRpc(params: {
  mockId?: string | null;
  mockMeta: Omit<SaveMockTestPayload, 'created_by'>;
  sections: SaveMockStructureSectionInput[];
  idempotencyKey?: string;
}): Promise<MockTestRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_save_mock_bundle', {
    p_mock_id: params.mockId ?? null,
    p_mock_meta: params.mockMeta as unknown as Json,
    p_sections: params.sections.map((s, idx) => ({
      paper_id: s.paper_id ?? null,
      paper_number: s.paper_number ?? null,
      title: s.title,
      instructions: s.instructions ?? null,
      sort_order: s.sort_order ?? idx + 1,
      positive_mark: s.positive_mark ?? null,
      negative_mark: s.negative_mark ?? null,
      questionIds: s.questionIds,
    })) as unknown as Json,
    p_idempotency_key: params.idempotencyKey ?? generateIdempotencyUuid(),
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateMockTestMetadataStatus(
  mockTestId: string,
  updates: {
    status?: ContentStatusDb;
    answer_release_policy?: AnswerReleasePolicyDb;
    answers_released_at?: string | null;
  },
): Promise<MockTestRow> {
  const client = requireSupabase();
  let latestRow: MockTestRow | null = null;

  if (updates.status) {
    const { data, error } = await client.rpc('admin_set_mock_status', {
      p_mock_id: mockTestId,
      p_new_status: updates.status,
      p_idempotency_key: generateIdempotencyUuid(),
    });
    if (error) throw new Error(error.message);
    latestRow = data;
  }

  if (updates.answer_release_policy !== undefined || updates.answers_released_at !== undefined) {
    const { data, error } = await client.rpc('admin_release_mock_answers', {
      p_mock_id: mockTestId,
      p_answer_release_policy: updates.answer_release_policy ?? null,
      p_answers_released_at: updates.answers_released_at ?? null,
      p_clear_released_at: updates.answers_released_at === null,
      p_idempotency_key: generateIdempotencyUuid(),
    });
    if (error) throw new Error(error.message);
    latestRow = data;
  }

  if (!latestRow) {
    throw new Error('At least one metadata status or answer release field is required.');
  }
  return latestRow;
}

export async function deleteMockTest(mockTestId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_archive_mock', {
    p_mock_id: mockTestId,
    p_idempotency_key: generateIdempotencyUuid(),
  });
  if (error) throw new Error(error.message);
}

export async function cloneMockTestRpc(
  mockTestId: string,
  newTitle?: string | null,
): Promise<MockTestRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('clone_mock_test', {
    p_mock_test_id: mockTestId,
    p_new_title: newTitle ?? null,
  });
  if (error) throw new Error(error.message);
  return data;
}

export interface SaveMockStructureSectionInput {
  id?: string;
  paper_id?: string | null;
  paper_number?: number | null;
  title: string;
  instructions?: string | null;
  sort_order: number;
  positive_mark?: number | null;
  negative_mark?: number | null;
  questionIds: string[];
}

export async function listStudentPublishedMocks(
  paper2SubjectId?: string | null,
): Promise<StudentPublishedMockItem[]> {
  const client = requireSupabase();
  const { data: mocks, error: mErr } = await client
    .from('mock_tests')
    .select('*')
    .eq('status', 'published')
    .is('owner_id', null)
    .order('created_at', { ascending: false });
  if (mErr) throw new Error(mErr.message);

  // Filter Paper 2 mocks to configured subject while always keeping Paper 1 / unassigned mocks
  const filteredMocks = (mocks ?? []).filter((m) => {
    if (!m.subject_id) return true;
    if (!paper2SubjectId) return true;
    return m.subject_id === paper2SubjectId;
  });

  const mockIds = filteredMocks.map((m) => m.id);
  if (mockIds.length === 0) return [];

  const [secRes, countRes] = await Promise.all([
    client
      .from('mock_test_sections')
      .select('*')
      .in('mock_test_id', mockIds)
      .order('sort_order', { ascending: true }),
    client.from('mock_test_questions').select('mock_test_id, id').in('mock_test_id', mockIds),
  ]);

  if (secRes.error) throw new Error(secRes.error.message);

  const secByMock = new Map<string, MockTestSectionRow[]>();
  for (const s of secRes.data ?? []) {
    const arr = secByMock.get(s.mock_test_id) ?? [];
    arr.push(s);
    secByMock.set(s.mock_test_id, arr);
  }

  const countByMock = new Map<string, number>();
  for (const row of countRes.data ?? []) {
    countByMock.set(row.mock_test_id, (countByMock.get(row.mock_test_id) ?? 0) + 1);
  }

  return filteredMocks.map((mockTest) => {
    const sections = secByMock.get(mockTest.id) ?? [];
    const fallbackSecTotal = sections.reduce((sum, s) => sum + s.question_count, 0);
    return {
      mockTest,
      sections,
      questionCount: countByMock.get(mockTest.id) ?? fallbackSecTotal,
    };
  });
}
