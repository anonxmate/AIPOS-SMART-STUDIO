import { request } from './api';

/** Owner-only people management API (server/routes/admin.ts). */

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  projectIds: string[];
  mfaEnrolled: boolean;
  joinedAt: string;
}

export interface PendingInvitation {
  id: string;
  email: string;
  role: string;
  roleLabel: string;
  projectIds: string[];
  expiresAt: string;
  createdAt: string;
}

export type InviteResult =
  | { restored?: false; id: string; link: string; expiresAt: string; invitations: PendingInvitation[] }
  /** The email belonged to a removed member: access was restored without a link. */
  | { restored: true; members: Member[] };

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const membersApi = {
  listMembers: () => request<{ members: Member[]; assignableRoles: { id: string; label: string }[] }>('/api/admin/members'),
  updateMember: (userId: string, change: { role?: string; projectIds?: string[] }) =>
    request<{ members: Member[] }>(`/api/admin/members/${encodeURIComponent(userId)}`, json('PATCH', change)),
  removeMember: (userId: string) =>
    request<{ members: Member[] }>(`/api/admin/members/${encodeURIComponent(userId)}/remove`, json('POST')),
  listInvitations: () => request<{ invitations: PendingInvitation[] }>('/api/admin/invitations'),
  invite: (input: { email: string; role: string; projectIds: string[] }) =>
    request<InviteResult>('/api/admin/invitations', json('POST', input)),
  revokeInvitation: (id: string) =>
    request<{ invitations: PendingInvitation[] }>(`/api/admin/invitations/${encodeURIComponent(id)}/revoke`, json('POST')),
};
