import { z } from 'zod';

const role = z.enum(['ADMIN', 'SUPERVISOR', 'MEMBER']);
const status = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'UNVERIFIED']);

const meta = z.object({ page: z.number(), total: z.number(), hasNext: z.boolean() }).passthrough();

export const adminUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role,
  status,
  phone: z.string().nullable(),
  groups: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  supervisedGroups: z.array(z.object({ id: z.string(), name: z.string() })),
});

export const adminUsersSchema = z.object({ users: z.array(adminUserSchema), meta });

export const userPatchedSchema = z.object({
  user: z.object({ id: z.string(), role: z.string(), status: z.string() }).passthrough(),
});

export const adminRoleRequestSchema = z.object({
  id: z.string(),
  requestedRole: z.enum(['SUPERVISOR', 'MEMBER']),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']),
  reason: z.string().nullable(),
  createdAt: z.string(),
  user: z.object({ id: z.string(), name: z.string(), email: z.string(), role: z.string(), status: z.string() }),
});

export const adminRoleRequestsSchema = z.object({
  requests: z.array(adminRoleRequestSchema),
  pendingCount: z.number(),
  canReview: z.boolean(),
});

export const roleDecisionSchema = z.object({ decided: z.boolean(), approved: z.boolean(), message: z.string() });

export const supervisorLimitsSchema = z.object({
  siteMax: z.number(),
  exceptions: z.number(),
  groups: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      maxSupervisors: z.number().nullable(),
      effectiveMax: z.number(),
      overridden: z.boolean(),
      used: z.number(),
      supervisors: z.array(z.object({ id: z.string(), name: z.string(), isPrimary: z.boolean() })),
    }),
  ),
  meta,
});

export const groupPatchedSchema = z.object({ group: z.object({}).passthrough() });

const permUser = z.object({ id: z.string(), name: z.string(), email: z.string(), role: z.string(), status: z.string() });
const permOverride = z.object({ permissionCode: z.string(), effect: z.enum(['ALLOW', 'DENY']) });

export const userPermissionsSchema = z.object({
  user: permUser,
  catalog: z.array(z.object({ code: z.string(), name: z.string(), description: z.string(), category: z.string() })),
  rolePermissions: z.array(z.string()),
  overrides: z.array(permOverride),
  effective: z.array(z.string()),
});

export const userPermissionsSavedSchema = z.object({
  user: permUser,
  rolePermissions: z.array(z.string()),
  overrides: z.array(permOverride),
  effective: z.array(z.string()),
});

export type Effect = 'ALLOW' | 'DENY';
export type AdminUser = z.infer<typeof adminUserSchema>;
export type AdminRoleRequest = z.infer<typeof adminRoleRequestSchema>;
export type LimitGroup = z.infer<typeof supervisorLimitsSchema>['groups'][number];
export type Role = z.infer<typeof role>;
export type UserStatus = z.infer<typeof status>;
