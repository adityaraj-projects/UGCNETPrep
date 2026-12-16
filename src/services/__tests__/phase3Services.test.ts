import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFrom = vi.fn();

vi.mock('../../lib/supabase/client', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
  requireSupabase: () => ({
    from: (...args: unknown[]) => mockFrom(...args),
  }),
}));

describe('Phase 3 Supabase services (mocked client)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates and lists eligibility criteria records', async () => {
    const { createEligibilityCriteria, listEligibilityCriteria } = await import('../examService');

    mockFrom.mockReturnValueOnce({
      insert: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: { id: 'elig-1', title: '2027 Eligibility Placeholder' },
              error: null,
            }),
        }),
      }),
    });

    const created = await createEligibilityCriteria({
      exam_cycle_id: 'cycle-1',
      criterion_type: 'education',
      title: '2027 Eligibility Placeholder',
      description: 'Awaiting NTA 2027 bulletin.',
    });
    expect(created.id).toBe('elig-1');

    mockFrom.mockReturnValueOnce({
      select: () => ({
        order: () =>
          Promise.resolve({
            data: [{ id: 'elig-1', title: '2027 Eligibility Placeholder' }],
            error: null,
          }),
      }),
    });
    const list = await listEligibilityCriteria();
    expect(list).toHaveLength(1);
  });

  it('persists student topic and subtopic progress scoped by user_id', async () => {
    const { upsertStudentTopicProgress, upsertStudentSubtopicProgress } = await import(
      '../studentProgressService'
    );

    const mockUpsert = vi.fn().mockReturnValue({
      select: () => ({
        single: () =>
          Promise.resolve({
            data: { id: 'prog-1', user_id: 'student-1', topic_id: 'topic-1', status: 'completed' },
            error: null,
          }),
      }),
    });
    mockFrom.mockReturnValue({ upsert: mockUpsert });

    const topicRes = await upsertStudentTopicProgress({
      userId: 'student-1',
      topicId: 'topic-1',
      status: 'completed',
      confidenceLevel: 5,
      isWeakFlagged: false,
    });
    expect(topicRes.status).toBe('completed');
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'student-1',
        topic_id: 'topic-1',
        status: 'completed',
        completion_pct: 100,
      }),
      { onConflict: 'user_id,topic_id' },
    );

    await upsertStudentSubtopicProgress({
      userId: 'student-1',
      subtopicId: 'sub-1',
      status: 'needs_revision',
    });
    expect(mockFrom).toHaveBeenCalledWith('student_subtopic_progress');
  });

  it('marks notifications as read per user in user_notifications', async () => {
    const { markNotificationRead } = await import('../notificationService');
    const mockUpsert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockReturnValue({ upsert: mockUpsert });

    await markNotificationRead('student-1', 'notif-1');
    expect(mockFrom).toHaveBeenCalledWith('user_notifications');
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'student-1',
        notification_id: 'notif-1',
        is_read: true,
      }),
      { onConflict: 'user_id,notification_id' },
    );
  });

  it('switches Paper 2 subject on profiles without touching student progress tables', async () => {
    const { updateOwnProfile } = await import('../profileService');
    mockFrom.mockReturnValue({
      update: () => ({
        eq: () => ({
          select: () => ({
            single: () =>
              Promise.resolve({
                data: {
                  id: 'student-1',
                  paper2_subject_id: 'subj-2',
                  paper2_subject_name: 'Economics',
                },
                error: null,
              }),
          }),
        }),
      }),
    });

    const updated = await updateOwnProfile('student-1', {
      paper2_subject_id: 'subj-2',
      paper2_subject_name: 'Economics',
    });
    expect(updated.paper2_subject_name).toBe('Economics');
    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith('profiles');
  });
});
