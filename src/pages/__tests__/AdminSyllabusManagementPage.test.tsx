import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminSyllabusManagementPage } from '../admin/AdminSyllabusManagementPage';
import type { PaperRow } from '../../services/syllabusService';

const mocks = vi.hoisted(() => ({
  listExamCycles: vi.fn(),
  listExamSubjects: vi.fn(),
  listPapers: vi.fn(),
  listSyllabusUnits: vi.fn(),
  listSyllabusTopics: vi.fn(),
  listSyllabusSubtopics: vi.fn(),
  createPaper: vi.fn(),
  updatePaper: vi.fn(),
  logAdminActivity: vi.fn(),
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    isSupabaseReady: true,
    user: {
      id: 'admin-1',
      email: 'admin@test.local',
      fullName: 'Test Admin',
      role: 'admin',
      isDemo: false,
    },
  }),
}));

vi.mock('../../services/adminService', () => ({
  logAdminActivity: (...args: unknown[]) => mocks.logAdminActivity(...args),
}));

vi.mock('../../services/examService', () => ({
  listExamCycles: (...args: unknown[]) => mocks.listExamCycles(...args),
}));

vi.mock('../../services/syllabusService', () => ({
  createExamSubject: vi.fn(),
  createPaper: (...args: unknown[]) => mocks.createPaper(...args),
  createSyllabusSubtopic: vi.fn(),
  createSyllabusTopic: vi.fn(),
  createSyllabusUnit: vi.fn(),
  deleteExamSubject: vi.fn(),
  deletePaper: vi.fn(),
  deleteSyllabusSubtopic: vi.fn(),
  deleteSyllabusTopic: vi.fn(),
  deleteSyllabusUnit: vi.fn(),
  exportPaperSyllabusJson: vi.fn(),
  importPaperSyllabusJson: vi.fn(),
  listExamSubjects: (...args: unknown[]) => mocks.listExamSubjects(...args),
  listPapers: (...args: unknown[]) => mocks.listPapers(...args),
  listSyllabusSubtopics: (...args: unknown[]) => mocks.listSyllabusSubtopics(...args),
  listSyllabusTopics: (...args: unknown[]) => mocks.listSyllabusTopics(...args),
  listSyllabusUnits: (...args: unknown[]) => mocks.listSyllabusUnits(...args),
  swapSyllabusOrder: vi.fn(),
  updateExamSubject: vi.fn(),
  updatePaper: (...args: unknown[]) => mocks.updatePaper(...args),
  updateSyllabusSubtopic: vi.fn(),
  updateSyllabusTopic: vi.fn(),
  updateSyllabusUnit: vi.fn(),
}));

const cycleId = '00000000-0000-4000-8000-000000000001';
const subjectId = '00000000-0000-4000-8000-000000000002';
const paperId = '00000000-0000-4000-8000-000000000003';

function makePaper(paperNumber: number | null | undefined): PaperRow {
  return {
    id: paperId,
    exam_cycle_id: cycleId,
    subject_id: subjectId,
    paper_number: paperNumber,
    code: 'NET-TEST-PAPER',
    title: 'Existing test paper',
    description: null,
    status: 'published',
    created_by: null,
    created_at: '',
    updated_at: '',
  } as unknown as PaperRow;
}

function renderAdminPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AdminSyllabusManagementPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function openPaperEditor(paper: PaperRow) {
  mocks.listPapers.mockResolvedValue([paper]);
  renderAdminPage();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('tab', { name: /Papers/ }));
  await user.click(await screen.findByRole('button', { name: 'Edit paper' }));
  return { user, dialog: screen.getByRole('dialog') };
}

describe('Admin syllabus paper mapping preservation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listExamCycles.mockResolvedValue([{ id: cycleId, name: 'NET 2026' }]);
    mocks.listExamSubjects.mockResolvedValue([{ id: subjectId, name: 'General Paper' }]);
    mocks.listSyllabusUnits.mockResolvedValue([]);
    mocks.listSyllabusTopics.mockResolvedValue([]);
    mocks.listSyllabusSubtopics.mockResolvedValue([]);
    mocks.updatePaper.mockImplementation(async (id: string, payload: Record<string, unknown>) => ({
      ...makePaper(typeof payload.paper_number === 'number' ? payload.paper_number : 1),
      id,
      ...payload,
    }));
    mocks.createPaper.mockImplementation(async (payload: Record<string, unknown>) => ({
      ...makePaper(Number(payload.paper_number)),
      ...payload,
    }));
    mocks.logAdminActivity.mockResolvedValue(undefined);
  });

  it.each([1, 2])('keeps an existing Paper %i mapping when saving an unrelated field', async (paperNumber) => {
    const { user, dialog } = await openPaperEditor(makePaper(paperNumber));
    const title = within(dialog).getByDisplayValue('Existing test paper');
    await user.clear(title);
    await user.type(title, 'Updated title');
    await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

    await waitFor(() => {
      expect(mocks.updatePaper).toHaveBeenCalledWith(
        paperId,
        expect.objectContaining({ title: 'Updated title', paper_number: paperNumber }),
      );
    });
  });

  it.each([null, undefined, 9])(
    'preserves existing unresolved mapping %s when saving an unrelated field',
    async (paperNumber) => {
      const { user, dialog } = await openPaperEditor(makePaper(paperNumber));
      expect(within(dialog).getByRole('combobox', { name: 'Paper Number' })).toHaveValue(
        'unresolved',
      );
      const title = within(dialog).getByDisplayValue('Existing test paper');
      await user.clear(title);
      await user.type(title, 'Updated title');
      await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

      await waitFor(() => expect(mocks.updatePaper).toHaveBeenCalledTimes(1));
      const [, payload] = mocks.updatePaper.mock.calls[0] as [string, Record<string, unknown>];
      expect(payload).toMatchObject({ title: 'Updated title' });
      expect(payload).not.toHaveProperty('paper_number');
    },
  );

  it.each([1, 2])(
    'persists an explicit Paper %i selection for an unresolved existing record',
    async (paperNumber) => {
      const { user, dialog } = await openPaperEditor(makePaper(null));
      await user.selectOptions(
        within(dialog).getByRole('combobox', { name: 'Paper Number' }),
        String(paperNumber),
      );
      await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

      await waitFor(() => {
        expect(mocks.updatePaper).toHaveBeenCalledWith(
          paperId,
          expect.objectContaining({ paper_number: paperNumber }),
        );
      });
    },
  );

  it('defaults new paper creation to Paper 1', async () => {
    mocks.listPapers.mockResolvedValue([]);
    renderAdminPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: /Papers/ }));
    await user.click(screen.getByRole('button', { name: 'Add paper' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('combobox', { name: 'Paper Number' })).toHaveValue('1');
    await user.type(within(dialog).getByPlaceholderText('PAPER-2-COM-2027'), 'NEW-PAPER');
    await user.type(within(dialog).getAllByRole('textbox')[1], 'New paper title');
    await user.click(within(dialog).getByRole('button', { name: 'Save Paper' }));

    await waitFor(() => {
      expect(mocks.createPaper).toHaveBeenCalledWith(
        expect.objectContaining({ paper_number: 1, code: 'NEW-PAPER', title: 'New paper title' }),
      );
    });
  });
});
