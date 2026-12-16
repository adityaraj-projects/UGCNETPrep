import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/types';
import { OFFICIAL_EXAM_RECORDS } from '../data/demo/officialExamFramework';
import type { OfficialExamRecord, VerificationStatus } from '../types/domain';

export type OfficialSourceRow = Database['public']['Tables']['official_sources']['Row'];
export type OfficialSourceInsert = Database['public']['Tables']['official_sources']['Insert'];
export type OfficialSourceUpdate = Database['public']['Tables']['official_sources']['Update'];
export type ExamCycleRow = Database['public']['Tables']['exam_cycles']['Row'];
export type ExamCycleInsert = Database['public']['Tables']['exam_cycles']['Insert'];
export type ExamCycleUpdate = Database['public']['Tables']['exam_cycles']['Update'];
export type ExamInformationRow = Database['public']['Tables']['exam_information']['Row'];
export type ExamInformationInsert = Database['public']['Tables']['exam_information']['Insert'];
export type ExamInformationUpdate = Database['public']['Tables']['exam_information']['Update'];
export type ExamNotificationRow = Database['public']['Tables']['exam_notifications']['Row'];
export type ExamNotificationInsert = Database['public']['Tables']['exam_notifications']['Insert'];
export type ExamNotificationUpdate = Database['public']['Tables']['exam_notifications']['Update'];
export type EligibilityCriteriaRow = Database['public']['Tables']['eligibility_criteria']['Row'];
export type EligibilityCriteriaInsert = Database['public']['Tables']['eligibility_criteria']['Insert'];
export type EligibilityCriteriaUpdate = Database['public']['Tables']['eligibility_criteria']['Update'];
export type ExamPatternRow = Database['public']['Tables']['exam_patterns']['Row'];
export type ExamPatternInsert = Database['public']['Tables']['exam_patterns']['Insert'];
export type ExamPatternUpdate = Database['public']['Tables']['exam_patterns']['Update'];

function mapVerificationStatus(status: string): VerificationStatus {
  if (status === 'pending_official_notification') return 'pending_official_notification';
  if (status === 'verified_official') return 'verified_official';
  if (status === 'under_review') return 'under_review';
  if (status === 'archived') return 'archived';
  return 'educational_guidance';
}

export async function listPublicExamInformation(): Promise<{
  records: OfficialExamRecord[];
  sourceMode: 'supabase' | 'demo_fallback';
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { records: OFFICIAL_EXAM_RECORDS, sourceMode: 'demo_fallback' };
  }

  const { data, error } = await supabase
    .from('exam_information')
    .select('*, exam_cycles(name)')
    .eq('content_status', 'published')
    .order('last_verified_date', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  if (!data || data.length === 0) {
    return { records: [], sourceMode: 'supabase' };
  }

  const mapped: OfficialExamRecord[] = data.map((row) => {
    const cycleRel = row.exam_cycles as unknown as { name?: string } | null;
    return {
      id: row.id,
      title: row.title,
      category: (row.category as OfficialExamRecord['category']) ?? 'overview',
      summary: row.description,
      details: [
        `Source Organization: ${row.source_organization}`,
        row.relevant_exam_date
          ? `Official Exam Date: ${row.relevant_exam_date}`
          : 'Official Exam Date: Pending official notification',
      ],
      sourceTitle: row.source_organization,
      sourceUrl: row.official_source_url,
      publicationDate: row.publication_date,
      lastVerifiedDate: row.last_verified_date,
      applicableCycle: cycleRel?.name ?? 'UGC NET / JRF 2027',
      verificationStatus: mapVerificationStatus(row.verification_status),
    };
  });

  return { records: mapped, sourceMode: 'supabase' };
}

// --- 1. Official Sources CRUD ---
export async function listOfficialSources(): Promise<OfficialSourceRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('official_sources')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createOfficialSource(payload: OfficialSourceInsert): Promise<OfficialSourceRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('official_sources')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateOfficialSource(
  id: string,
  payload: OfficialSourceUpdate,
): Promise<OfficialSourceRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('official_sources')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteOfficialSource(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('official_sources').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 2. Exam Cycles CRUD ---
export async function listExamCycles(): Promise<ExamCycleRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_cycles')
    .select('*')
    .order('exam_year', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createExamCycle(payload: ExamCycleInsert): Promise<ExamCycleRow> {
  const client = requireSupabase();
  const { data, error } = await client.from('exam_cycles').insert(payload).select('*').single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateExamCycle(
  id: string,
  payload: ExamCycleUpdate,
): Promise<ExamCycleRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_cycles')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteExamCycle(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('exam_cycles').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 3. Exam Information CRUD ---
export async function listExamInformation(): Promise<ExamInformationRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_information')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createExamInformation(
  payload: ExamInformationInsert,
): Promise<ExamInformationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_information')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateExamInformation(
  id: string,
  payload: ExamInformationUpdate,
): Promise<ExamInformationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_information')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteExamInformation(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('exam_information').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 4. Exam Notifications CRUD ---
export async function listExamNotifications(): Promise<ExamNotificationRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_notifications')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createExamNotification(
  payload: ExamNotificationInsert,
): Promise<ExamNotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_notifications')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateExamNotification(
  id: string,
  payload: ExamNotificationUpdate,
): Promise<ExamNotificationRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_notifications')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteExamNotification(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('exam_notifications').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 5. Eligibility Criteria CRUD ---
export async function listEligibilityCriteria(): Promise<EligibilityCriteriaRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('eligibility_criteria')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createEligibilityCriteria(
  payload: EligibilityCriteriaInsert,
): Promise<EligibilityCriteriaRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('eligibility_criteria')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateEligibilityCriteria(
  id: string,
  payload: EligibilityCriteriaUpdate,
): Promise<EligibilityCriteriaRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('eligibility_criteria')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteEligibilityCriteria(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('eligibility_criteria').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 6. Examination Patterns CRUD ---
export async function listExamPatterns(): Promise<ExamPatternRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_patterns')
    .select('*')
    .order('paper_number', { ascending: true })
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createExamPattern(payload: ExamPatternInsert): Promise<ExamPatternRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_patterns')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateExamPattern(
  id: string,
  payload: ExamPatternUpdate,
): Promise<ExamPatternRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('exam_patterns')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteExamPattern(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('exam_patterns').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- 7. Unified Public / Student Examination Information Portal Loader ---
export interface ExaminationPortalData {
  sourceMode: 'supabase' | 'demo_fallback';
  cycles: ExamCycleRow[];
  information: OfficialExamRecord[];
  eligibility: EligibilityCriteriaRow[];
  patterns: ExamPatternRow[];
  notifications: ExamNotificationRow[];
}

export async function fetchPublicExaminationPortalData(): Promise<ExaminationPortalData> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      sourceMode: 'demo_fallback',
      cycles: [],
      information: OFFICIAL_EXAM_RECORDS,
      eligibility: [],
      patterns: [],
      notifications: [],
    };
  }

  const [cyclesRes, infoRes, eligRes, patternsRes, notifsRes] = await Promise.all([
    supabase
      .from('exam_cycles')
      .select('*')
      .eq('status', 'published')
      .order('exam_year', { ascending: false }),
    supabase
      .from('exam_information')
      .select('*, exam_cycles(name)')
      .eq('content_status', 'published')
      .order('last_verified_date', { ascending: false }),
    supabase
      .from('eligibility_criteria')
      .select('*')
      .eq('content_status', 'published')
      .order('last_verified_date', { ascending: false }),
    supabase
      .from('exam_patterns')
      .select('*')
      .eq('content_status', 'published')
      .order('paper_number', { ascending: true }),
    supabase
      .from('exam_notifications')
      .select('*')
      .eq('content_status', 'published')
      .order('last_verified_date', { ascending: false }),
  ]);

  if (cyclesRes.error) throw new Error(cyclesRes.error.message);
  if (infoRes.error) throw new Error(infoRes.error.message);
  if (eligRes.error) throw new Error(eligRes.error.message);
  if (patternsRes.error) throw new Error(patternsRes.error.message);
  if (notifsRes.error) throw new Error(notifsRes.error.message);

  const mappedInfo: OfficialExamRecord[] = (infoRes.data ?? []).map((row) => {
    const cycleRel = row.exam_cycles as unknown as { name?: string } | null;
    return {
      id: row.id,
      title: row.title,
      category: (row.category as OfficialExamRecord['category']) ?? 'overview',
      summary: row.description,
      details: [
        `Source Organization: ${row.source_organization}`,
        row.relevant_exam_date
          ? `Official Exam Date: ${row.relevant_exam_date}`
          : 'Official Exam Date: Pending official notification',
      ],
      sourceTitle: row.source_organization,
      sourceUrl: row.official_source_url,
      publicationDate: row.publication_date,
      lastVerifiedDate: row.last_verified_date,
      applicableCycle: cycleRel?.name ?? 'UGC NET / JRF 2027',
      verificationStatus: mapVerificationStatus(row.verification_status),
    };
  });

  return {
    sourceMode: 'supabase',
    cycles: cyclesRes.data ?? [],
    information: mappedInfo,
    eligibility: eligRes.data ?? [],
    patterns: patternsRes.data ?? [],
    notifications: notifsRes.data ?? [],
  };
}
