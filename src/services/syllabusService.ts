import { requireSupabase } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/types';

export type ExamSubjectRow = Database['public']['Tables']['exam_subjects']['Row'];
export type ExamSubjectInsert = Database['public']['Tables']['exam_subjects']['Insert'];
export type ExamSubjectUpdate = Database['public']['Tables']['exam_subjects']['Update'];
export type PaperRow = Database['public']['Tables']['papers']['Row'];
export type PaperInsert = Database['public']['Tables']['papers']['Insert'];
export type PaperUpdate = Database['public']['Tables']['papers']['Update'];
export type SyllabusUnitRow = Database['public']['Tables']['syllabus_units']['Row'];
export type SyllabusUnitInsert = Database['public']['Tables']['syllabus_units']['Insert'];
export type SyllabusUnitUpdate = Database['public']['Tables']['syllabus_units']['Update'];
export type SyllabusTopicRow = Database['public']['Tables']['syllabus_topics']['Row'];
export type SyllabusTopicInsert = Database['public']['Tables']['syllabus_topics']['Insert'];
export type SyllabusTopicUpdate = Database['public']['Tables']['syllabus_topics']['Update'];
export type SyllabusSubtopicRow = Database['public']['Tables']['syllabus_subtopics']['Row'];
export type SyllabusSubtopicInsert = Database['public']['Tables']['syllabus_subtopics']['Insert'];
export type SyllabusSubtopicUpdate = Database['public']['Tables']['syllabus_subtopics']['Update'];

// --- 5. Exam Subjects CRUD ---
export async function listExamSubjects(): Promise<ExamSubjectRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_subjects')
    .select('*')
    .order('paper_number', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createExamSubject(payload: ExamSubjectInsert): Promise<ExamSubjectRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_subjects')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateExamSubject(
  id: string,
  payload: ExamSubjectUpdate,
): Promise<ExamSubjectRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_subjects')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteExamSubject(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('exam_subjects').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 6. Papers CRUD ---
export async function listPapers(): Promise<PaperRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('papers')
    .select('*')
    .order('paper_number', { ascending: true })
    .order('code', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createPaper(payload: PaperInsert): Promise<PaperRow> {
  const client = requireSupabase();
  const { data, error } = await client.from('papers').insert(payload).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updatePaper(id: string, payload: PaperUpdate): Promise<PaperRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('papers')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deletePaper(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('papers').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 7. Syllabus Units CRUD ---
export async function listSyllabusUnits(paperId?: string): Promise<SyllabusUnitRow[]> {
  const client = requireSupabase();
  let query = client
    .from('syllabus_units')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('unit_number', { ascending: true });
  if (paperId) {
    query = query.eq('paper_id', paperId);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createSyllabusUnit(payload: SyllabusUnitInsert): Promise<SyllabusUnitRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('syllabus_units')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateSyllabusUnit(
  id: string,
  payload: SyllabusUnitUpdate,
): Promise<SyllabusUnitRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('syllabus_units')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteSyllabusUnit(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('syllabus_units').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 8. Syllabus Topics CRUD ---
export async function listSyllabusTopics(unitId?: string): Promise<SyllabusTopicRow[]> {
  const client = requireSupabase();
  let query = client
    .from('syllabus_topics')
    .select('*')
    .order('sort_order', { ascending: true });
  if (unitId) {
    query = query.eq('unit_id', unitId);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createSyllabusTopic(payload: SyllabusTopicInsert): Promise<SyllabusTopicRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('syllabus_topics')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateSyllabusTopic(
  id: string,
  payload: SyllabusTopicUpdate,
): Promise<SyllabusTopicRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('syllabus_topics')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteSyllabusTopic(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('syllabus_topics').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 9. Syllabus Subtopics CRUD ---
export async function listSyllabusSubtopics(topicId?: string): Promise<SyllabusSubtopicRow[]> {
  const client = requireSupabase();
  let query = client
    .from('syllabus_subtopics')
    .select('*')
    .order('sort_order', { ascending: true });
  if (topicId) {
    query = query.eq('topic_id', topicId);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createSyllabusSubtopic(
  payload: SyllabusSubtopicInsert,
): Promise<SyllabusSubtopicRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('syllabus_subtopics')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateSyllabusSubtopic(
  id: string,
  payload: SyllabusSubtopicUpdate,
): Promise<SyllabusSubtopicRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('syllabus_subtopics')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteSyllabusSubtopic(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('syllabus_subtopics').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 10. Reorder, Export, Duplicate-Safe Import & Student Syllabus Tree ---
export async function swapSyllabusOrder(
  table: 'syllabus_units' | 'syllabus_topics' | 'syllabus_subtopics',
  first: { id: string; sort_order: number },
  second: { id: string; sort_order: number },
): Promise<void> {
  const client = requireSupabase();
  const [resA, resB] = await Promise.all([
    client.from(table).update({ sort_order: second.sort_order }).eq('id', first.id),
    client.from(table).update({ sort_order: first.sort_order }).eq('id', second.id),
  ]);
  if (resA.error) throw new Error(resA.error.message);
  if (resB.error) throw new Error(resB.error.message);
}

export interface SyllabusExportPayload {
  paper: PaperRow;
  units: (SyllabusUnitRow & {
    topics: (SyllabusTopicRow & {
      subtopics: SyllabusSubtopicRow[];
    })[];
  })[];
}

export async function exportPaperSyllabusJson(paperId: string): Promise<SyllabusExportPayload> {
  const client = requireSupabase();
  const [paperRes, unitsRes] = await Promise.all([
    client.from('papers').select('*').eq('id', paperId).single(),
    client
      .from('syllabus_units')
      .select('*')
      .eq('paper_id', paperId)
      .order('sort_order', { ascending: true }),
  ]);
  if (paperRes.error) throw new Error(paperRes.error.message);
  if (unitsRes.error) throw new Error(unitsRes.error.message);

  const units = unitsRes.data ?? [];
  const unitIds = units.map((u) => u.id);

  const topics =
    unitIds.length > 0
      ? ((
          await client
            .from('syllabus_topics')
            .select('*')
            .in('unit_id', unitIds)
            .order('sort_order', { ascending: true })
        ).data ?? [])
      : [];

  const topicIds = topics.map((t) => t.id);
  const subtopics =
    topicIds.length > 0
      ? ((
          await client
            .from('syllabus_subtopics')
            .select('*')
            .in('topic_id', topicIds)
            .order('sort_order', { ascending: true })
        ).data ?? [])
      : [];

  return {
    paper: paperRes.data,
    units: units.map((unit) => ({
      ...unit,
      topics: topics
        .filter((t) => t.unit_id === unit.id)
        .map((topic) => ({
          ...topic,
          subtopics: subtopics.filter((s) => s.topic_id === topic.id),
        })),
    })),
  };
}

export interface ImportSyllabusInput {
  units: {
    unit_number: number;
    title: string;
    description?: string | null;
    estimated_hours?: number;
    difficulty_level?: 'foundational' | 'moderate' | 'advanced';
    topics?: {
      topic_code?: string | null;
      title: string;
      description?: string | null;
      estimated_minutes?: number;
      difficulty_level?: 'foundational' | 'moderate' | 'advanced';
      subtopics?: {
        title: string;
        description?: string | null;
        estimated_minutes?: number;
      }[];
    }[];
  }[];
}

export async function importPaperSyllabusJson(
  paperId: string,
  payload: ImportSyllabusInput,
  createdBy: string | null,
): Promise<{ unitsCreated: number; topicsCreated: number; subtopicsCreated: number; skippedDuplicates: number }> {
  requireSupabase();
  let unitsCreated = 0;
  let topicsCreated = 0;
  let subtopicsCreated = 0;
  let skippedDuplicates = 0;

  const existingUnits = await listSyllabusUnits(paperId);
  const unitByNumber = new Map(existingUnits.map((u) => [u.unit_number, u]));

  for (const unitInput of payload.units) {
    let unitRow = unitByNumber.get(unitInput.unit_number);
    if (!unitRow) {
      unitRow = await createSyllabusUnit({
        paper_id: paperId,
        unit_number: unitInput.unit_number,
        title: unitInput.title,
        description: unitInput.description ?? null,
        estimated_hours: unitInput.estimated_hours ?? 10,
        difficulty_level: unitInput.difficulty_level ?? 'moderate',
        sort_order: unitInput.unit_number,
        status: 'draft',
        created_by: createdBy,
      });
      unitByNumber.set(unitInput.unit_number, unitRow);
      unitsCreated += 1;
    } else {
      skippedDuplicates += 1;
    }

    const existingTopics = await listSyllabusTopics(unitRow.id);
    const topicByTitle = new Map(
      existingTopics.map((t) => [t.title.trim().toLowerCase(), t]),
    );

    let topicIdx = existingTopics.length;
    for (const topicInput of unitInput.topics ?? []) {
      const normalizedTopicKey = topicInput.title.trim().toLowerCase();
      let topicRow = topicByTitle.get(normalizedTopicKey);
      if (!topicRow) {
        topicIdx += 1;
        topicRow = await createSyllabusTopic({
          unit_id: unitRow.id,
          topic_code: topicInput.topic_code ?? null,
          title: topicInput.title,
          description: topicInput.description ?? null,
          estimated_minutes: topicInput.estimated_minutes ?? 60,
          difficulty_level: topicInput.difficulty_level ?? 'moderate',
          sort_order: topicIdx,
          status: 'draft',
          created_by: createdBy,
        });
        topicByTitle.set(normalizedTopicKey, topicRow);
        topicsCreated += 1;
      } else {
        skippedDuplicates += 1;
      }

      const existingSubtopics = await listSyllabusSubtopics(topicRow.id);
      const subtopicSet = new Set(existingSubtopics.map((s) => s.title.trim().toLowerCase()));
      let subIdx = existingSubtopics.length;

      for (const subInput of topicInput.subtopics ?? []) {
        const normalizedSubKey = subInput.title.trim().toLowerCase();
        if (subtopicSet.has(normalizedSubKey)) {
          skippedDuplicates += 1;
          continue;
        }
        subIdx += 1;
        await createSyllabusSubtopic({
          topic_id: topicRow.id,
          title: subInput.title,
          description: subInput.description ?? null,
          estimated_minutes: subInput.estimated_minutes ?? 25,
          sort_order: subIdx,
          status: 'draft',
          created_by: createdBy,
        });
        subtopicSet.add(normalizedSubKey);
        subtopicsCreated += 1;
      }
    }
  }

  return { unitsCreated, topicsCreated, subtopicsCreated, skippedDuplicates };
}

export async function listPublishedPaper2Subjects(): Promise<ExamSubjectRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_subjects')
    .select('*')
    .eq('paper_number', 2)
    .eq('status', 'published')
    .order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export interface StudentSyllabusTreeData {
  papers: PaperRow[];
  units: SyllabusUnitRow[];
  topics: SyllabusTopicRow[];
  subtopics: SyllabusSubtopicRow[];
}

export async function fetchStudentSyllabusTree(
  paper2SubjectId?: string | null,
): Promise<StudentSyllabusTreeData> {
  const client = requireSupabase();
  const { data: publishedPapers, error: papersErr } = await client
    .from('papers')
    .select('*')
    .eq('status', 'published')
    .order('paper_number', { ascending: true });
  if (papersErr) throw new Error(papersErr.message);

  const papers = (publishedPapers ?? []).filter((paper) => {
    if (paper.paper_number === 1) return true;
    if (paper2SubjectId) return paper.subject_id === paper2SubjectId;
    return true;
  });

  const paperIds = papers.map((p) => p.id);
  if (paperIds.length === 0) {
    return { papers: [], units: [], topics: [], subtopics: [] };
  }

  const { data: units, error: unitsErr } = await client
    .from('syllabus_units')
    .select('*')
    .in('paper_id', paperIds)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('unit_number', { ascending: true });
  if (unitsErr) throw new Error(unitsErr.message);

  const unitIds = (units ?? []).map((u) => u.id);
  if (unitIds.length === 0) {
    return { papers, units: [], topics: [], subtopics: [] };
  }

  const { data: topics, error: topicsErr } = await client
    .from('syllabus_topics')
    .select('*')
    .in('unit_id', unitIds)
    .eq('status', 'published')
    .order('sort_order', { ascending: true });
  if (topicsErr) throw new Error(topicsErr.message);

  const topicIds = (topics ?? []).map((t) => t.id);
  const subtopics =
    topicIds.length > 0
      ? ((
          await client
            .from('syllabus_subtopics')
            .select('*')
            .in('topic_id', topicIds)
            .eq('status', 'published')
            .order('sort_order', { ascending: true })
        ).data ?? [])
      : [];

  return {
    papers,
    units: units ?? [],
    topics: topics ?? [],
    subtopics,
  };
}
