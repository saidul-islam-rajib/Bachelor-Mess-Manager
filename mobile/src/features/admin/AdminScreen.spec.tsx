import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/core/providers/auth';
import { en } from '@/core/i18n/en';
import { AdminScreen } from './AdminScreen';

const mockRole = { current: 'ADMIN' };

jest.mock('@/core/storage', () => {
  const mem = new Map<string, string>([['auth.token', 'tok']]);
  return {
    STORAGE_KEYS: { token: 'auth.token', apiUrl: 'server.url', user: 'auth.user' },
    storage: {
      get: async (k: string) =>
        k === 'auth.user'
          ? JSON.stringify({ id: 'a1', name: 'Boss', email: 'b@x.com', role: mockRole.current })
          : (mem.get(k) ?? null),
      set: async (k: string, v: string) => void mem.set(k, v),
      remove: async (k: string) => void mem.delete(k),
    },
  };
});

const ok = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status < 400, status, headers: { get: () => null }, json: async () => body } as unknown as Response);

const meta = { page: 1, pageSize: 50, total: 1, totalPages: 1, hasPrevious: false, hasNext: false, from: 1, to: 1 };
const requestRow = {
  id: 'r1', requestedRole: 'SUPERVISOR', status: 'PENDING', reason: 'I run it', decisionNote: null,
  createdAt: '2026-11-20T10:00:00.000Z', user: { id: 'u2', name: 'Rafi', email: 'r@x.com', role: 'MEMBER', status: 'APPROVED' },
};
const limits = {
  siteMax: 2, exceptions: 0, meta,
  groups: [{ id: 'g1', name: 'Mess One', status: 'ACTIVE', maxSupervisors: null, effectiveMax: 2, overridden: false, used: 1, canAddMore: true, supervisors: [{ id: 'u3', name: 'Sup', isPrimary: true }] }],
};

const renderScreen = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <AdminScreen />
      </AuthProvider>
    </QueryClientProvider>,
  );
};

describe('AdminScreen', () => {
  afterEach(() => jest.restoreAllMocks());

  it('approves a role request', async () => {
    const spy = jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/api/role-requests/r1') && init?.method === 'PATCH') {
        return ok({ decided: true, approved: true, message: 'ok' });
      }
      if (url.includes('/api/role-requests')) return ok({ requests: [requestRow], meta, pendingCount: 1, canReview: true, policy: { autoApproveSupervisor: false, allowSelfRoleSwitch: false } });
      return ok({}, 404);
    });
    await renderScreen();
    expect(await screen.findByText('Rafi asks to become SUPERVISOR')).toBeTruthy();
    await fireEvent.press(screen.getByText(en.admin.approve));
    await waitFor(() => {
      const call = spy.mock.calls.find(([u, i]) => String(u).endsWith('/api/role-requests/r1') && i?.method === 'PATCH');
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ approve: true });
    });
  });

  it('saves a supervisor cap for a group', async () => {
    const spy = jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/api/groups/g1') && init?.method === 'PATCH') return ok({ group: { id: 'g1' } });
      if (url.includes('/api/admin/supervisor-limits')) return ok(limits);
      if (url.includes('/api/role-requests')) return ok({ requests: [], meta, pendingCount: 0, canReview: true, policy: { autoApproveSupervisor: false, allowSelfRoleSwitch: false } });
      return ok({}, 404);
    });
    await renderScreen();
    await fireEvent.press(await screen.findByText(en.admin.limits));
    const input = await screen.findByLabelText(`${en.admin.capLabel} Mess One`);
    await fireEvent.changeText(input, '3');
    await fireEvent.press(screen.getByText(en.admin.saveCap));
    await waitFor(() => {
      const call = spy.mock.calls.find(([u, i]) => String(u).endsWith('/api/groups/g1') && i?.method === 'PATCH');
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ maxSupervisors: 3 });
    });
  });

  it('saves a permission override', async () => {
    const perms = {
      user: { id: 'u2', name: 'Rafi', email: 'r@x.com', role: 'MEMBER', status: 'APPROVED' },
      catalog: [{ code: 'bill.manage', name: 'Manage bills', description: 'Edit bills', category: 'Bills' }],
      rolePermissions: [],
      overrides: [],
      effective: [],
    };
    const spy = jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/api/users/u2/permissions') && init?.method === 'PUT') {
        return ok({ ...perms, overrides: [{ permissionCode: 'bill.manage', effect: 'ALLOW' }], effective: ['bill.manage'] });
      }
      if (url.endsWith('/api/users/u2/permissions')) return ok(perms);
      if (url.includes('/api/users?')) {
        return ok({ users: [{ id: 'u2', name: 'Rafi', email: 'r@x.com', role: 'MEMBER', status: 'APPROVED', phone: null, groups: [], supervisedGroups: [] }], meta });
      }
      if (url.includes('/api/role-requests')) return ok({ requests: [], meta, pendingCount: 0, canReview: true });
      return ok({}, 404);
    });
    await renderScreen();
    await fireEvent.press(await screen.findByText(en.admin.users));
    await fireEvent.press(await screen.findByText(en.admin.permissions));
    await fireEvent.press(await screen.findByLabelText(`Manage bills ${en.admin.permissionAllow}`));
    await fireEvent.press(screen.getByText(en.admin.savePermissions));
    await waitFor(() => {
      const call = spy.mock.calls.find(([u, i]) => String(u).endsWith('/api/users/u2/permissions') && i?.method === 'PUT');
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ overrides: { 'bill.manage': 'ALLOW' } });
    });
  });

  it('turns away non-admins without calling the API', async () => {
    mockRole.current = 'MEMBER';
    const spy = jest.spyOn(globalThis, 'fetch').mockImplementation(() => ok({}, 404));
    await renderScreen();
    expect(await screen.findByText(en.admin.adminOnly)).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
    mockRole.current = 'ADMIN';
  });
});
