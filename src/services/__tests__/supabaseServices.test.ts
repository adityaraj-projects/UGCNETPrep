import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolvePrimaryRole } from '../profileService';

const mockSignUp = vi.fn();
const mockSignIn = vi.fn();
const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock('../../lib/supabase/client', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
  requireSupabase: () => ({
    auth: {
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
      resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
      updateUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
    },
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  }),
}));

describe('Phase 2 Supabase service layer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prioritizes highest RBAC role safely', () => {
    expect(resolvePrimaryRole(['student', 'admin'])).toBe('admin');
    expect(resolvePrimaryRole(['student', 'super_admin', 'admin'])).toBe('super_admin');
    expect(resolvePrimaryRole([])).toBe('student');
  });

  it('signUpStudent never passes role metadata from client', async () => {
    const { signUpStudent } = await import('../authService');
    mockSignUp.mockResolvedValue({ data: { user: { id: 'u1' }, session: null }, error: null });

    await signUpStudent({
      fullName: 'Priya Nair',
      email: 'PRIYA@EXAMPLE.COM',
      password: 'Password1',
      targetCycle: 'UGC NET / JRF 2027',
      paper2Subject: 'Commerce',
    });

    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'priya@example.com',
      password: 'Password1',
      options: {
        data: {
          full_name: 'Priya Nair',
          target_cycle: 'UGC NET / JRF 2027',
          paper2_subject: 'Commerce',
        },
      },
    });
    const metadata = mockSignUp.mock.calls[0][0].options.data;
    expect(metadata).not.toHaveProperty('role');
  });

  it('throws clear errors on failed Supabase queries', async () => {
    const { listExamCycles } = await import('../examService');
    mockFrom.mockReturnValue({
      select: () => ({
        order: () => Promise.resolve({ data: null, error: { message: 'RLS permission denied' } }),
      }),
    });

    await expect(listExamCycles()).rejects.toThrow('RLS permission denied');
  });

  it('invokes assign_user_role RPC for super_admin role assignments', async () => {
    const { assignUserRoleRpc } = await import('../adminService');
    mockRpc.mockResolvedValue({ error: null });

    await assignUserRoleRpc('user-123', 'admin');
    expect(mockRpc).toHaveBeenCalledWith('assign_user_role', {
      target_user_id: 'user-123',
      new_role: 'admin',
    });
  });

  it('propagates unauthorized RPC error when non-super-admin tries to assign role', async () => {
    const { assignUserRoleRpc } = await import('../adminService');
    mockRpc.mockResolvedValue({
      error: { message: 'Forbidden: only super_admin may assign roles' },
    });

    await expect(assignUserRoleRpc('user-123', 'super_admin')).rejects.toThrow(
      'Forbidden: only super_admin may assign roles',
    );
  });
});
