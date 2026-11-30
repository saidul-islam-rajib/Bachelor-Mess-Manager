import { request } from '@/core/api/client';
import {
  adminRoleRequestsSchema,
  adminUsersSchema,
  groupPatchedSchema,
  roleDecisionSchema,
  supervisorLimitsSchema,
  userPermissionsSavedSchema,
  userPermissionsSchema,
  userPatchedSchema,
  type Effect,
  type Role,
  type UserStatus,
} from './schemas';

export const ADMIN_USERS_KEY = ['admin', 'users'] as const;
export const ADMIN_REQUESTS_KEY = ['admin', 'role-requests'] as const;
export const ADMIN_LIMITS_KEY = ['admin', 'supervisor-limits'] as const;

export const fetchUsers = (search: string) =>
  request(`/api/users?pageSize=50${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}`, adminUsersSchema);

export const patchUser = (id: string, body: { role?: Role; status?: UserStatus }) =>
  request(`/api/users/${id}`, userPatchedSchema, { method: 'PATCH', body });

export const fetchPendingRequests = () => request('/api/role-requests?status=PENDING', adminRoleRequestsSchema);

export const decideRequest = (id: string, approve: boolean) =>
  request(`/api/role-requests/${id}`, roleDecisionSchema, { method: 'PATCH', body: { approve } });

export const fetchLimits = () => request('/api/admin/supervisor-limits?pageSize=50', supervisorLimitsSchema);

export const setGroupCap = (groupId: string, maxSupervisors: number | null) =>
  request(`/api/groups/${groupId}`, groupPatchedSchema, { method: 'PATCH', body: { maxSupervisors } });

export const permissionsKey = (id: string) => ['admin', 'permissions', id] as const;

export const fetchPermissions = (id: string) => request(`/api/users/${id}/permissions`, userPermissionsSchema);

export const savePermissions = (id: string, overrides: Record<string, Effect | null>) =>
  request(`/api/users/${id}/permissions`, userPermissionsSavedSchema, { method: 'PUT', body: { overrides } });
