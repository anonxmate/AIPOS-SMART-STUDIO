import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Loader2, MailPlus, ShieldCheck, UserMinus } from 'lucide-react';
import type { ProjectSummary } from '../../types/aipos';
import { membersApi, type Member, type PendingInvitation } from '../../lib/membersApi';
import { useSession } from '../auth/AuthGate';
import { ConfirmDialog, PageHeader, SectionCard, StatusText } from '../ui/Primitives';

interface RoleOption {
  id: string;
  label: string;
}

const inputClass =
  'w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#0A0A0A] outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-[#2A2A2A] dark:bg-[#0A0A0A] dark:text-[#F5F5F5]';
const smallButton =
  'inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] px-2.5 py-1.5 text-xs font-medium text-[#0A0A0A] transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50 dark:border-[#2A2A2A] dark:text-[#F5F5F5] dark:hover:bg-[#1A1A1A]';
const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60';

function errorText(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong.';
}

function ProjectPicker({
  projects,
  selected,
  onChange,
  idPrefix,
}: {
  projects: ProjectSummary[];
  selected: string[];
  onChange: (ids: string[]) => void;
  idPrefix: string;
}) {
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((p) => p !== id) : [...selected, id]);
  return (
    <fieldset className="grid max-h-48 gap-1 overflow-y-auto rounded-md border border-[#E4E4E7] p-2 dark:border-[#2A2A2A] sm:grid-cols-2">
      <legend className="sr-only">Projects</legend>
      {projects.map((p) => (
        <label key={p.id} htmlFor={`${idPrefix}-${p.id}`} className="flex items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-slate-50 dark:hover:bg-[#1A1A1A]">
          <input id={`${idPrefix}-${p.id}`} type="checkbox" aria-label={`${p.code} ${p.title}`} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
          <span className="font-mono text-slate-500">{p.code}</span>
          <span className="truncate">{p.title}</span>
        </label>
      ))}
    </fieldset>
  );
}

function InviteForm({
  roles,
  projects,
  onCreated,
  onRestored,
}: {
  roles: RoleOption[];
  projects: ProjectSummary[];
  onCreated: (invitations: PendingInvitation[]) => void;
  onRestored: (members: Member[]) => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await membersApi.invite({ email: email.trim(), role, projectIds });
      setCopied(false);
      if (result.restored) {
        setLink(null);
        setNotice(`${email.trim()} had an account from before. Their access is restored; they sign in with their existing password.`);
        onRestored(result.members);
      } else {
        setNotice(null);
        setLink({ url: result.link, expiresAt: result.expiresAt });
        onCreated(result.invitations);
      }
      setEmail('');
      setProjectIds([]);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      setError('Could not copy. Select the link and copy it by hand.');
    }
  }

  return (
    <SectionCard
      title="Invite someone"
      meta="Creates a one-time link valid for 7 days. AIPOS does not send email yet: share the link yourself through a private channel."
    >
      <form className="grid gap-4 lg:grid-cols-[1fr_220px]" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="invite-email" className="mb-1 block text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
            Email
          </label>
          <input id="invite-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="invite-role" className="mb-1 block text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
            Role
          </label>
          <select id="invite-role" className={inputClass} value={role} onChange={(e) => setRole(e.target.value)}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <p className="mb-1 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">Projects they can open ({projectIds.length} selected)</p>
          <ProjectPicker projects={projects} selected={projectIds} onChange={setProjectIds} idPrefix="invite-project" />
        </div>
        {error && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-400 lg:col-span-2">
            {error}
          </p>
        )}
        <div className="lg:col-span-2">
          <button type="submit" className={primaryButton} disabled={busy || !email.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MailPlus className="h-4 w-4" aria-hidden="true" />}
            Create invitation link
          </button>
        </div>
      </form>

      {notice && (
        <p role="status" className="mt-4 text-sm text-emerald-700 dark:text-emerald-400">
          {notice}
        </p>
      )}
      {link && (
        <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950/40" role="status">
          <p className="text-xs font-semibold text-blue-900 dark:text-blue-200">
            Invitation link — shown only now. Expires {new Date(link.expiresAt).toLocaleString()}.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 select-all break-all rounded bg-white px-2 py-1.5 text-xs dark:bg-[#0A0A0A]">{link.url}</code>
            <button type="button" className={smallButton} onClick={() => void copyLink()}>
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}

function MemberRow({
  member,
  isSelf,
  roles,
  projects,
  onChanged,
  onRemove,
}: {
  member: Member;
  isSelf: boolean;
  roles: RoleOption[];
  projects: ProjectSummary[];
  onChanged: (members: Member[]) => void;
  onRemove: (member: Member) => void;
}) {
  const [editingProjects, setEditingProjects] = useState(false);
  const [draft, setDraft] = useState<string[]>(member.projectIds);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = isSelf || member.role === 'owner';
  const projectCodes = member.projectIds.map((id) => projects.find((p) => p.id === id)?.code ?? id);

  async function save(change: { role?: string; projectIds?: string[] }) {
    setError(null);
    setBusy(true);
    try {
      const result = await membersApi.updateMember(member.userId, change);
      onChanged(result.members);
      setEditingProjects(false);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr className="align-top">
      <td className="py-3 pr-4">
        <p className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
          {member.name} {isSelf && <span className="text-xs font-normal text-slate-500">(you)</span>}
        </p>
        <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">{member.email}</p>
      </td>
      <td className="py-3 pr-4">
        {locked ? (
          <span>{member.roleLabel}</span>
        ) : (
          <select
            aria-label={`Role for ${member.name}`}
            className={inputClass}
            value={member.role}
            disabled={busy}
            onChange={(e) => void save({ role: e.target.value })}
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        )}
      </td>
      <td className="py-3 pr-4">
        {member.role === 'owner' ? (
          <span className="text-xs text-slate-500">All projects</span>
        ) : editingProjects ? (
          <div className="space-y-2">
            <ProjectPicker projects={projects} selected={draft} onChange={setDraft} idPrefix={`member-${member.userId}`} />
            <div className="flex gap-2">
              <button type="button" className={smallButton} disabled={busy} onClick={() => void save({ projectIds: draft })}>
                Save
              </button>
              <button type="button" className={smallButton} onClick={() => setEditingProjects(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs">{projectCodes.length ? projectCodes.join(', ') : 'None'}</span>
            <button
              type="button"
              className={smallButton}
              onClick={() => {
                setDraft(member.projectIds);
                setEditingProjects(true);
              }}
            >
              Edit
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
            {error}
          </p>
        )}
      </td>
      <td className="py-3 pr-4">
        {member.mfaEnrolled ? <StatusText tone="green" label="On" /> : <StatusText tone="slate" label="Off" />}
      </td>
      <td className="py-3 text-right">
        {!locked && (
          <button type="button" className={smallButton} onClick={() => onRemove(member)}>
            <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
            Remove
          </button>
        )}
      </td>
    </tr>
  );
}

/** Owner-only: invite people, set roles and project access, remove members. */
export function PeopleAccessScreen({ projects }: { projects: ProjectSummary[] }) {
  const { user } = useSession();
  const [members, setMembers] = useState<Member[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [invitations, setInvitations] = useState<PendingInvitation[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingRemoval, setPendingRemoval] = useState<Member | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<PendingInvitation | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [m, i] = await Promise.all([membersApi.listMembers(), membersApi.listInvitations()]);
      setMembers(m.members);
      setRoles(m.assignableRoles);
      setInvitations(i.invitations);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmRemoval() {
    if (!pendingRemoval) return;
    const target = pendingRemoval;
    setPendingRemoval(null);
    setActionError(null);
    try {
      setMembers((await membersApi.removeMember(target.userId)).members);
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  async function confirmRevoke() {
    if (!pendingRevoke) return;
    const target = pendingRevoke;
    setPendingRevoke(null);
    setActionError(null);
    try {
      setInvitations((await membersApi.revokeInvitation(target.id)).invitations);
    } catch (err) {
      setActionError(errorText(err));
    }
  }

  const ownerWithoutMfa = members.some((m) => m.role === 'owner' && !m.mfaEnrolled);

  return (
    <div className="space-y-6">
      <PageHeader
        title="People & Access"
        subtitle="Invite team members, choose their role and the projects they can open. Changes apply on their next request and every change is written to the audit log."
        maturity="Implemented"
      />

      {loadError && (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          Could not load members: {loadError}{' '}
          <button type="button" className="underline" onClick={() => void load()}>
            Try again
          </button>
        </p>
      )}
      {actionError && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">
          {actionError}
        </p>
      )}

      {roles.length > 0 && <InviteForm roles={roles} projects={projects} onCreated={setInvitations} onRestored={setMembers} />}

      <SectionCard title="Pending invitations" meta="Links not yet used. Revoking makes a link stop working immediately.">
        {invitations.length === 0 ? (
          <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">No pending invitations.</p>
        ) : (
          <ul className="divide-y divide-[#E4E4E7]/70 dark:divide-[#2A2A2A]">
            {invitations.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{inv.email}</p>
                  <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    {inv.roleLabel} · {inv.projectIds.length} project(s) · expires {new Date(inv.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <button type="button" className={smallButton} onClick={() => setPendingRevoke(inv)}>
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Members"
        meta="The Owner sees every project. Other roles see only the projects assigned here."
        action={
          ownerWithoutMfa ? (
            <StatusText tone="amber" label="Owner two-step sign-in is off" />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Owner protected by two-step sign-in
            </span>
          )
        }
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-label="Loading members" />
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E4E7] text-xs text-[#52525B] dark:border-[#2A2A2A] dark:text-[#A1A1AA]">
                  <th className="py-2 pr-4 font-medium">Person</th>
                  <th className="w-56 py-2 pr-4 font-medium">Role</th>
                  <th className="py-2 pr-4 font-medium">Projects</th>
                  <th className="py-2 pr-4 font-medium">
                    Two-step sign-in
                  </th>
                  <th className="py-2 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-[#2A2A2A]">
                {members.map((m) => (
                  <MemberRow
                    key={m.userId}
                    member={m}
                    isSelf={m.userId === user.id}
                    roles={roles}
                    projects={projects}
                    onChanged={setMembers}
                    onRemove={setPendingRemoval}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <ConfirmDialog
        open={pendingRemoval !== null}
        title="Remove this member?"
        message={`${pendingRemoval?.name ?? ''} loses access to the workspace and is signed out everywhere. Their past actions stay in the audit log. You can invite them again later.`}
        confirmLabel="Remove member"
        danger
        onConfirm={() => void confirmRemoval()}
        onCancel={() => setPendingRemoval(null)}
      />
      <ConfirmDialog
        open={pendingRevoke !== null}
        title="Revoke this invitation?"
        message={`The link for ${pendingRevoke?.email ?? ''} will stop working.`}
        confirmLabel="Revoke link"
        danger
        onConfirm={() => void confirmRevoke()}
        onCancel={() => setPendingRevoke(null)}
      />
    </div>
  );
}
