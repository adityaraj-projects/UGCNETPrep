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

  it('uses explicit notification and user-notification columns for admin and student reads', async () => {
    const {
      createPlatformNotification,
      listAllNotificationsAdmin,
      listStudentNotificationsWithReadState,
      updatePlatformNotification,
    } = await import('../notificationService');
    const selections: Array<{ table: string; columns: string }> = [];
    const filters: Array<{ table: string; column: string; value: unknown }> = [];
    const notification = {
      id: 'notif-1',
      exam_cycle_id: null,
      title: 'Schedule update',
      message: 'A schedule notice',
      category: 'exam_update',
      verification_status: 'educational_guidance',
      content_status: 'published',
      source_label: null,
      target_audience: 'all_students',
      scheduled_for: null,
      expires_at: null,
      created_at: '2026-12-19T00:00:00.000Z',
    };
    const userNotification = {
      id: 'user-notif-1',
      user_id: 'student-1',
      notification_id: 'notif-1',
      is_read: true,
      read_at: '2026-12-19T01:00:00.000Z',
      is_archived: false,
      created_at: '2026-12-19T00:00:00.000Z',
    };
    const rowsByTable: Record<string, unknown[]> = {
      notifications: [notification],
      user_notifications: [userNotification],
    };

    mockFrom.mockImplementation((table: string) => {
      const query: any = {
        select: (columns: string) => {
          selections.push({ table, columns });
          return query;
        },
        insert: () => query,
        update: () => query,
        eq: (column: string, value: unknown) => {
          filters.push({ table, column, value });
          return query;
        },
        or: () => query,
        order: () => query,
        range: () => query,
        abortSignal: () => query,
        single: () => Promise.resolve({ data: rowsByTable[table]?.[0] ?? null, error: null }),
        then: (resolve: (value: unknown) => void, reject?: (reason: unknown) => void) =>
          Promise.resolve({
            data: rowsByTable[table] ?? [],
            count: (rowsByTable[table] ?? []).length,
            error: null,
          }).then(resolve, reject),
      };
      return query;
    });

    const adminRows = await listAllNotificationsAdmin();
    const created = await createPlatformNotification({
      title: notification.title,
      message: notification.message,
      category: notification.category,
    });
    const updated = await updatePlatformNotification('notif-1', { content_status: 'archived' });
    const studentRows = await listStudentNotificationsWithReadState('student-1');

    expect(adminRows[0].title).toBe(notification.title);
    expect(created.id).toBe('notif-1');
    expect(updated.content_status).toBe('published');
    expect(studentRows).toMatchObject([
      { notification: { id: 'notif-1' }, isRead: true, readAt: userNotification.read_at },
    ]);

    const notificationSelections = selections.filter((item) => item.table === 'notifications');
    const userNotificationSelections = selections.filter(
      (item) => item.table === 'user_notifications',
    );
    expect(notificationSelections.map((item) => item.columns)).toContain(
      'id, exam_cycle_id, title, message, category, verification_status, content_status, source_label, target_audience, scheduled_for, expires_at',
    );
    expect(notificationSelections.map((item) => item.columns)).toContain(
      'id, title, message, category, verification_status, source_label, target_audience, content_status, scheduled_for, expires_at, created_at',
    );
    expect(userNotificationSelections.map((item) => item.columns)).toEqual([
      'id, notification_id, is_read, read_at, is_archived, created_at',
    ]);
    expect(selections.every(({ columns }) => columns !== '*' && !columns.includes('submitted_answer'))).toBe(
      true,
    );
    expect(filters).toContainEqual({
      table: 'user_notifications',
      column: 'user_id',
      value: 'student-1',
    });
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
